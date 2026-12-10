window.GameModules = window.GameModules || {};
window.GameModules.dots = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(15, Math.max(1, api.startLevel || 1));
    this.scores = new Array(0, 0);
    this.lastSync = 0;

    api.stage.innerHTML = `<canvas id="race3dCanvas" width="340" height="415" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    if (api.mode === 'offline_p2') {
      api.controls.innerHTML =
        '<div style="display:grid; grid-template-columns:1fr 1fr 1fr 1fr; gap:8px;">' +
          '<button class="pad-btn" style="height:52px;" onpointerdown="GameModules.dots.steer(0,-1)">🔵 ◀</button>' +
          '<button class="pad-btn" style="height:52px;" onpointerdown="GameModules.dots.steer(0,1)">🔵 ▶</button>' +
          '<button class="pad-btn" style="height:52px;" onpointerdown="GameModules.dots.steer(1,-1)">🔴 ◀</button>' +
          '<button class="pad-btn" style="height:52px;" onpointerdown="GameModules.dots.steer(1,1)">🔴 ▶</button>' +
        '</div>';
    } else {
      const slot = this.isOnline ? this.mySlot : 0;
      api.controls.innerHTML =
        '<div style="display:grid; grid-template-columns:1fr 1.25fr 1fr; gap:10px;">' +
          `<button class="pad-btn" style="height:54px; font-size:22px;" onpointerdown="GameModules.dots.steer(${slot},-1)">◀ LEFT</button>` +
          `<button class="fire-btn" style="height:54px; border-radius:14px; font-size:15px;" onpointerdown="GameModules.dots.boost(${slot})">🔥 NITRO</button>` +
          `<button class="pad-btn" style="height:54px; font-size:22px;" onpointerdown="GameModules.dots.steer(${slot},1)">RIGHT ▶</button>` +
        '</div>';
    }

    this.canvas = document.getElementById('race3dCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.setupRace();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupRace() {
    this.roadOffset = 0;
    this.speed = 5.6 + this.level * 0.35;
    this.targetDist = 1400 + this.level * 320;
    this.cars = new Array(
      { lane: 1, x: 142, dist: 0, nitro: 0, color: '#38bdf8', label: 'P1' },
      { lane: 2, x: 198, dist: 0, nitro: 0, color: '#f43f5e', label: 'P2' }
    );
    this.traffic = new Array();
    this.boostPads = new Array();
    this.coins = new Array();
    this.sirenFlash = 0;
    this.tick = 0;
    this.updateHUD();
  },
  steer(slot, dir, fromRemote = false) {
    if (window.isGamePaused) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    const c = this.cars.at(slot);
    if (!c) return;
    SFX.click();
    c.lane = Math.max(0, Math.min(3, c.lane + dir));
    if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'lane', slot, lane: c.lane });
  },
  boost(slot, fromRemote = false) {
    if (window.isGamePaused) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    const c = this.cars.at(slot);
    if (c && c.nitro <= 0) {
      SFX.move();
      c.nitro = 50;
      if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'boost', slot });
    }
  },
  updateHUD() {
    const c0 = this.cars.at(0), c1 = this.cars.at(1);
    if (this.isOnline) {
      this.api.setTurn('🚨 Online Police Chase', '#dc2626');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `P1: ${this.scores.at(0)}m | P2: ${this.scores.at(1)}m`);
    } else if (this.is2P) {
      this.api.setTurn(`Escape ${this.targetDist}m`, '#dc2626');
      this.api.updateScore(Math.floor(c0.dist), Math.floor(c1.dist), `🔵 ${Math.floor(c0.dist)}m | 🔴 ${Math.floor(c1.dist)}m`);
    } else {
      this.api.setTurn(`🚨 Highway ${this.level}/15`, '#dc2626');
      this.api.updateScore(Math.floor(c0.dist), 0, `Escape: ${Math.floor(c0.dist)}/${this.targetDist}m`);
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'lane') this.cars.at(st.slot).lane = st.lane;
    else if (st.type === 'boost') this.cars.at(st.slot).nitro = 50;
    else if (st.type === 'sync' && this.mySlot === 1) {
      if (Array.isArray(st.scores)) this.scores = st.scores;
      if (Array.isArray(st.traffic)) this.traffic = st.traffic;
      if (Array.isArray(st.boostPads)) this.boostPads = st.boostPads;
      if (typeof st.c0Lane === 'number') this.cars.at(0).lane = st.c0Lane;
      this.updateHUD();
    }
  },
  loop() {
    if (!this.canvas) return;
    const now = performance.now();
    const laneX = new Array(88, 142, 198, 252);
    if (!window.isGamePaused) {
      this.tick++;
      this.sirenFlash = Math.floor(this.tick / 8) % 2;
      this.roadOffset = (this.roadOffset + this.speed * 1.7) % 40;

      this.cars.forEach((c, idx) => {
        c.x += (laneX.at(c.lane) - c.x) * 0.26;
        const spd = this.speed + (c.nitro > 0 ? 5.2 : 0);
        if (c.nitro > 0) c.nitro--;
        c.dist += spd * 0.45;
        this.scores.splice(idx, 1, Math.floor(c.dist));
      });

      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        // বাংলাদেশি পুলিশ গাড়ি ও সাধারণ গাড়ি স্পন
        if (this.tick % Math.max(25, 46 - this.level) === 0) {
          const ln = Math.floor(Math.random() * 4);
          const isPolice = Math.random() < 0.55;
          const cols = new Array('#eab308', '#10b981', '#a855f7', '#f97316');
          this.traffic.push({ lane: ln, z: 0.05, isPolice, color: isPolice ? '#1e3a8a' : cols.at(ln) });
        }
        // রাস্তায় স্পিড বুস্ট প্যাড (⚡) ও গোল্ড কয়েন স্পন
        if (this.tick % 52 === 0) {
          this.boostPads.push({ lane: Math.floor(Math.random() * 4), z: 0.05 });
        }
        if (this.tick % 36 === 0) {
          this.coins.push({ lane: Math.floor(Math.random() * 4), z: 0.05 });
        }

        if (!this.is2P) {
          const bot = this.cars.at(1);
          const danger = this.traffic.find((t) => t.lane === bot.lane && t.z > 0.52 && t.z < 0.88);
          if (danger) bot.lane = (bot.lane + 1) % 4;
        }

        // স্পিড বুস্ট প্যাড চেক
        for (let i = this.boostPads.length - 1; i >= 0; i--) {
          const bp = this.boostPads.at(i);
          bp.z += 0.015 + this.level * 0.0008;
          if (bp.z > 1.12) { this.boostPads.splice(i, 1); continue; }
          if (bp.z > 0.84 && bp.z < 0.98) {
            this.cars.forEach((c, idx) => {
              if (!this.is2P && idx === 1) return;
              if (c.lane === bp.lane) {
                SFX.goal();
                c.nitro = 55;
                c.dist += 45;
                Core.spawnParticles(this.particles, c.x, 360, '#fde047', 14);
                this.boostPads.splice(i, 1);
                if (!this.is2P) Core.toast('⚡ SPEED BOOST! সুপার স্পিড!');
              }
            });
          }
        }

        // পুলিশ ও ট্রাফিক ধাক্কা চেক
        for (let i = this.traffic.length - 1; i >= 0; i--) {
          const tr = this.traffic.at(i);
          tr.z += (tr.isPolice ? 0.0165 : 0.0135) + this.level * 0.0008;
          if (tr.z > 1.15) { this.traffic.splice(i, 1); continue; }
          if (tr.z > 0.84 && tr.z < 0.98) {
            this.cars.forEach((c, idx) => {
              if (!this.is2P && idx === 1) return;
              if (c.lane === tr.lane) {
                SFX.capture();
                Core.spawnParticles(this.particles, c.x, 355, tr.isPolice ? '#3b82f6' : '#ef4444', 22);
                const pen = tr.isPolice ? 140 : 80;
                c.dist = Math.max(0, c.dist - pen);
                c.nitro = 0;
                this.traffic.splice(i, 1);
                if (!this.is2P) Core.toast(tr.isPolice ? '🚨 BD POLICE ধাক্কা! -140m' : '💥 গাড়িতে ধাক্কা! -80m');
              }
            });
          }
        }

        for (let i = this.coins.length - 1; i >= 0; i--) {
          const cn = this.coins.at(i);
          cn.z += 0.015;
          if (cn.z > 1.1) { this.coins.splice(i, 1); continue; }
          if (cn.z > 0.85 && cn.z < 0.98 && this.cars.at(0).lane === cn.lane) {
            SFX.coin(); this.cars.at(0).dist += 60; this.coins.splice(i, 1);
          }
        }

        if (!this.isOnline) {
          const c0 = this.cars.at(0), c1 = this.cars.at(1);
          if (c0.dist >= this.targetDist || (this.is2P && c1.dist >= this.targetDist)) {
            SFX.win();
            if (!this.is2P && this.level < 15) {
              this.api.unlockLevel(this.level + 1);
              Core.toast(`🏆 Highway ${this.level} Escaped!`);
              this.level++; this.setupRace();
            } else {
              cancelAnimationFrame(this.raf);
              return this.api.onWin(c0.dist >= c1.dist ? '🔵 P1 (Highway Escape King!)' : '🔴 P2 (Highway Escape King!)');
            }
          }
        }
        this.updateHUD();
        if (this.isOnline && now - this.lastSync > 45) {
          this.lastSync = now;
          this.api.syncMove({ type: 'sync', scores: this.scores, c0Lane: this.cars.at(0).lane, traffic: this.traffic, boostPads: this.boostPads });
        }
      }
    }

    const ctx = this.ctx;
    // বাংলাদেশি হাইওয়ে আকাশ ও সবুজ মাঠ
    const sky = ctx.createLinearGradient(0, 0, 0, 120);
    sky.addColorStop(0, '#0284c7'); sky.addColorStop(1, '#7dd3fc');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 340, 120);
    ctx.fillStyle = '#15803d'; ctx.fillRect(0, 115, 340, 300);

    // 3D হাইওয়ে পিচঢালা রাস্তা
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.moveTo(125, 115); ctx.lineTo(215, 115); ctx.lineTo(325, 415); ctx.lineTo(15, 415); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 4; ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
    ctx.setLineDash(new Array(14, 14)); ctx.lineDashOffset = -this.roadOffset;
    new Array(0.25, 0.5, 0.75).forEach((r) => {
      ctx.beginPath(); ctx.moveTo(125 + 90 * r, 115); ctx.lineTo(15 + 310 * r, 415); ctx.stroke();
    });
    ctx.setLineDash(new Array());

    const projX = (lane, z) => (136 + lane * 22) + (laneX.at(lane) - (136 + lane * 22)) * z;

    // স্পিড বুস্ট প্যাড (⚡)
    this.boostPads.forEach((bp) => {
      const y = 115 + bp.z * 300, x = projX(bp.lane, bp.z), sc = 0.3 + bp.z * 0.75;
      ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
      ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.roundRect(-18, -12, 36, 24, 5); ctx.fill();
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#fde047'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('⚡⚡', 0, 5);
      ctx.restore();
    });

    this.coins.forEach((cn) => {
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(projX(cn.lane, cn.z), 115 + cn.z * 300, 4 + cn.z * 8, 0, Math.PI * 2); ctx.fill();
    });

    // BD POLICE ও সাধারণ গাড়ি আঁকা
    this.traffic.forEach((tr) => {
      const sc = 0.28 + tr.z * 0.75;
      ctx.save(); ctx.translate(projX(tr.lane, tr.z), 115 + tr.z * 300); ctx.scale(sc, sc);
      ctx.fillStyle = tr.color; ctx.beginPath(); ctx.roundRect(-21, -28, 42, 48, 8); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = '#0f172a'; ctx.fillRect(-15, -18, 30, 13);
      if (tr.isPolice) {
        // লাল-নীল পুলিশ সাইরেন লাইট ও BD POLICE ব্যাজ
        ctx.fillStyle = this.sirenFlash === 0 ? '#ef4444' : '#38bdf8';
        ctx.fillRect(-14, -4, 13, 6);
        ctx.fillStyle = this.sirenFlash === 0 ? '#38bdf8' : '#ef4444';
        ctx.fillRect(1, -4, 13, 6);
        ctx.fillStyle = '#fde047'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('BD POLICE', 0, 14);
      }
      ctx.restore();
    });

    // প্লেয়ার গাড়ি + পেছনে ধাওয়া করা পুলিশের সাইরেন আভা
    const drawCar = (c, yPos) => {
      ctx.save(); ctx.translate(c.x, yPos);
      if (c.nitro > 0) {
        ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.moveTo(-12, 24); ctx.lineTo(0, 48); ctx.lineTo(12, 24); ctx.fill();
      }
      ctx.fillStyle = c.color; ctx.beginPath(); ctx.roundRect(-20, -26, 40, 50, 9); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#0f172a'; ctx.fillRect(-15, -14, 30, 16);
      ctx.fillStyle = '#fde047'; ctx.fillRect(-16, -26, 9, 5); ctx.fillRect(7, -26, 9, 5);
      ctx.restore();
    };
    if (this.is2P || !this.isOnline) drawCar(this.cars.at(1), 315);
    drawCar(this.cars.at(0), 368);

    // নিচে ধাওয়া করা বাংলাদেশি পুলিশ টহল কার (Siren Chase)
    const chaseX = this.cars.at(0).x;
    ctx.save(); ctx.translate(chaseX, 408);
    ctx.fillStyle = '#1e3a8a'; ctx.fillRect(-20, -10, 40, 16);
    ctx.fillStyle = this.sirenFlash === 0 ? '#ef4444' : '#38bdf8'; ctx.fillRect(-14, -12, 13, 5);
    ctx.fillStyle = this.sirenFlash === 0 ? '#38bdf8' : '#ef4444'; ctx.fillRect(1, -12, 13, 5);
    ctx.restore();

    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
    const ctx = this.ctx;
    const laneX = new Array(95, 170, 245);
    // চট্টগ্রাম শহরের আকাশ ও পাহাড় ব্যাকগ্রাউন্ড
    const sky = ctx.createLinearGradient(0, 0, 0, 120);
    sky.addColorStop(0, '#0284c7'); sky.addColorStop(1, '#bae6fd');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 340, 120);

    // দূরের পাহাড় ও চট্টগ্রামের ভবন
    ctx.fillStyle = '#065f46';
    ctx.beginPath(); ctx.moveTo(0, 115); ctx.lineTo(65, 68); ctx.lineTo(135, 115); ctx.lineTo(220, 62); ctx.lineTo(340, 115); ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(18, 76, 22, 39); ctx.fillRect(285, 72, 26, 43); ctx.fillRect(314, 82, 18, 33);

    // চট্টগ্রাম হাইওয়ে গেট সাইনবোর্ড
    ctx.fillStyle = '#064e3b'; ctx.fillRect(92, 46, 156, 24);
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2; ctx.strokeRect(92, 46, 156, 24);
    ctx.fillStyle = '#fde047'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('🇧🇩 CHATTOGRAM • চট্টগ্রাম', 170, 62);

    // সবুজ মাঠ ও ৩-লেন হাইওয়ে ট্র্যাক
    ctx.fillStyle = '#15803d'; ctx.fillRect(0, 115, 340, 300);
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.moveTo(122, 115); ctx.lineTo(218, 115); ctx.lineTo(325, 415); ctx.lineTo(15, 415); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 4; ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2;
    ctx.setLineDash(new Array(14, 14)); ctx.lineDashOffset = -this.roadOffset;
    new Array(0.33, 0.67).forEach((r) => {
      ctx.beginPath(); ctx.moveTo(122 + 96 * r, 115); ctx.lineTo(15 + 310 * r, 415); ctx.stroke();
    });
    ctx.setLineDash(new Array());

    const projX = (lane, z) => (138 + lane * 32) + (laneX.at(lane) - (138 + lane * 32)) * z;

    // গোল্ড কয়েন
    this.coins.forEach((cn) => {
      const y = 115 + cn.z * 295, x = projX(cn.lane, cn.z), rad = 4 + cn.z * 8;
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.5; ctx.stroke();
    });

    // বাধা ও শত্রু গার্ড
    this.obstacles.forEach((ob) => {
      const y = 115 + ob.z * 295, x = projX(ob.lane, ob.z), sc = 0.3 + ob.z * 0.78;
      ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
      if (ob.kind === 'low') {
        // নিচু ব্যারিকেড (Jump)
        ctx.fillStyle = '#f97316'; ctx.fillRect(-26, -14, 52, 18);
        ctx.fillStyle = '#fde047'; ctx.fillRect(-22, -10, 44, 5);
      } else if (ob.kind === 'high') {
        // উঁচু ওভারহেড বোর্ড (Slide)
        ctx.fillStyle = '#475569'; ctx.fillRect(-28, -54, 5, 58); ctx.fillRect(23, -54, 5, 58);
        ctx.fillStyle = '#dc2626'; ctx.fillRect(-28, -54, 56, 24);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('SLIDE ⬇️', 0, -39);
      } else {
        // শত্রু রোবট গার্ড (Shoot)
        ctx.fillStyle = '#991b1b'; ctx.beginPath(); ctx.arc(0, -28, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ef4444'; ctx.fillRect(-14, -16, 28, 24);
        ctx.fillStyle = '#fde047'; ctx.fillRect(-7, -31, 5, 4); ctx.fillRect(2, -31, 5, 4);
      }
      ctx.restore();
    });

    // বুলেট
    ctx.fillStyle = '#fde047';
    this.bullets.forEach((bl) => {
      ctx.beginPath(); ctx.arc(projX(bl.lane, bl.z), 115 + bl.z * 295, 5, 0, Math.PI * 2); ctx.fill();
    });

    // বাংলাদেশি পতাকা হাতে ও পিঠে বন্দুক নিয়ে দৌড়ানো অবতার
    const drawRunner = (r, baseY) => {
      const y = baseY - r.jumpZ;
      const isSlide = r.slideT > 0;
      const runBob = Math.sin(this.tick * 0.35) * 3;
      ctx.save();
      ctx.translate(r.x, y + (isSlide ? 12 : runBob));
      if (isSlide) ctx.scale(1.15, 0.55);

      // পিঠে ঝোলানো বন্দুক (Rifle)
      ctx.save(); ctx.rotate(-0.45);
      ctx.fillStyle = '#1e293b'; ctx.fillRect(-22, -26, 8, 34);
      ctx.fillStyle = '#94a3b8'; ctx.fillRect(-20, -34, 4, 10);
      ctx.restore();

      // অবতার শরীর ও মাথা
      ctx.fillStyle = r.col; ctx.beginPath(); ctx.roundRect(-13, -18, 26, 26, 7); ctx.fill();
      ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(0, -28, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#064e3b'; ctx.fillRect(-10, -35, 20, 6);

      // ডান হাতে ওড়া বাংলাদেশের পতাকা (🇧🇩)
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(14, -6); ctx.lineTo(24, -46); ctx.stroke();
      const wave = Math.sin(this.tick * 0.25) * 2.5;
      ctx.fillStyle = '#006a4e'; ctx.fillRect(24, -46, 26, 16);
      ctx.fillStyle = '#f42a41'; ctx.beginPath(); ctx.arc(36, -38 + wave * 0.3, 5, 0, Math.PI * 2); ctx.fill();

      ctx.restore();
    };

    if (this.is2P) drawRunner(this.runners.at(1), 332);
    drawRunner(this.runners.at(0), 376);

    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
