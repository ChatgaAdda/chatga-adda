window.GameModules = window.GameModules || {};
window.GameModules.dots = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.isBot = api.mode === 'offline_bot';
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(15, Math.max(1, api.startLevel || 1));
    this.scores = new Array(0, 0);
    this.lastSync = 0;

    api.stage.innerHTML = `<canvas id="ctgRunCanvas" width="340" height="415" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    const slot = this.isOnline ? this.mySlot : 0;
    api.controls.innerHTML =
      '<div style="display:grid; grid-template-columns:1fr 1fr 1fr 1fr 1.2fr; gap:6px;">' +
        `<button class="pad-btn" style="height:52px; font-size:20px;" onpointerdown="GameModules.dots.moveLane(${slot},-1)">◀</button>` +
        `<button class="pad-btn" style="height:52px; font-size:18px;" onpointerdown="GameModules.dots.jump(${slot})">⬆️</button>` +
        `<button class="pad-btn" style="height:52px; font-size:18px;" onpointerdown="GameModules.dots.slide(${slot})">⬇️</button>` +
        `<button class="pad-btn" style="height:52px; font-size:20px;" onpointerdown="GameModules.dots.moveLane(${slot},1)">▶</button>` +
        `<button class="fire-btn" style="height:52px; border-radius:12px; font-size:14px;" onpointerdown="GameModules.dots.shoot(${slot})">🔫 FIRE</button>` +
      '</div>';

    this.canvas = document.getElementById('ctgRunCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();

    let sx = 0, sy = 0;
    this.canvas.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
    this.canvas.addEventListener('pointerup', (e) => {
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.hypot(dx, dy) < 18) { this.shoot(slot); return; }
      if (Math.abs(dx) > Math.abs(dy)) this.moveLane(slot, dx > 0 ? 1 : -1);
      else if (dy < 0) this.jump(slot);
      else this.slide(slot);
    });

    this.setupLevel(this.level);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupLevel(lvl) {
    this.level = Math.min(15, Math.max(1, lvl));
    this.roadOffset = 0;
    this.speed = 5.6 + this.level * 0.32;
    this.targetCoins = 12 + this.level * 3;
    this.timeLeft = 50 + this.level * 3;
    this.bearDist = 38; // ভালুক কতটা দূরে আছে (০ হলে ধরে ফেলবে!)
    this.runners = new Array(
      { lane: 1, x: 170, jumpZ: 0, vz: 0, slideT: 0, ropeT: 0, coins: 0, dist: 0, col: '#10b981' },
      { lane: 2, x: 245, jumpZ: 0, vz: 0, slideT: 0, ropeT: 0, coins: 0, dist: 0, col: '#38bdf8' }
    );
    this.obstacles = new Array();
    this.coins = new Array();
    this.bullets = new Array();
    this.tick = 0;
    this.updateHUD();
  },
  moveLane(slot, dir, fromRemote = false) {
    if (window.isGamePaused) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    const r = this.runners.at(slot);
    if (!r || r.ropeT > 0) return;
    SFX.click();
    r.lane = Math.max(0, Math.min(2, r.lane + dir));
    if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'lane', slot, lane: r.lane });
  },
  jump(slot, fromRemote = false) {
    if (window.isGamePaused) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    const r = this.runners.at(slot);
    if (r && r.jumpZ === 0 && r.ropeT === 0) {
      SFX.move(); r.vz = 12.2; r.slideT = 0;
      if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'jump', slot });
    }
  },
  slide(slot, fromRemote = false) {
    if (window.isGamePaused) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    const r = this.runners.at(slot);
    if (r && r.ropeT === 0) {
      SFX.click(); r.slideT = 34; r.jumpZ = 0; r.vz = 0;
      if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'slide', slot });
    }
  },
  shoot(slot, fromRemote = false) {
    if (window.isGamePaused) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    const r = this.runners.at(slot);
    if (!r) return;
    SFX.move();
    this.bullets.push({ lane: r.lane, z: 0.88, owner: slot });
    if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'shoot', slot, lane: r.lane });
  },
  updateHUD() {
    const r0 = this.runners.at(0);
    if (this.isOnline) {
      this.api.setTurn('🐻 Online Temple Run', '#991b1b');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `P1: ${this.scores.at(0)} | P2: ${this.scores.at(1)}`);
    } else if (this.is2P || this.isBot) {
      this.api.setTurn(`⏱ ${this.timeLeft}s`, '#991b1b');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 ${this.scores.at(0)} | 🔴 ${this.isBot ? 'Bot' : 'P2'}: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`Lvl ${this.level}/15 • ⏱${this.timeLeft}s`, '#991b1b');
      this.api.updateScore(r0.coins, 0, `🪙 ${r0.coins}/${this.targetCoins} • 🐻${Math.max(0, Math.round(this.bearDist))}m`);
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'lane') this.runners.at(st.slot).lane = st.lane;
    else if (st.type === 'jump') this.jump(st.slot, true);
    else if (st.type === 'slide') this.slide(st.slot, true);
    else if (st.type === 'shoot') this.bullets.push({ lane: st.lane, z: 0.88, owner: st.slot });
    else if (st.type === 'sync' && this.mySlot === 1) {
      if (Array.isArray(st.scores)) this.scores = st.scores;
      if (Array.isArray(st.obstacles)) this.obstacles = st.obstacles;
      if (Array.isArray(st.coins)) this.coins = st.coins;
      if (typeof st.r0Lane === 'number') this.runners.at(0).lane = st.r0Lane;
      this.updateHUD();
    }
  },
  loop() {
    if (!this.canvas) return;
    const now = performance.now();
    const laneX = new Array(95, 170, 245);
    if (!window.isGamePaused) {
      this.tick++;
      this.roadOffset = (this.roadOffset + this.speed * 1.65) % 40;

      if (!this.isOnline && this.tick % 60 === 0) {
        this.timeLeft--;
        if (this.bearDist < 42) this.bearDist += 0.6;
        if (this.timeLeft <= 0) {
          if (this.is2P || this.isBot) {
            cancelAnimationFrame(this.raf);
            return this.api.onWin(this.scores.at(0) >= this.scores.at(1) ? (this.isBot ? 'You (Temple Jungle Hero!)' : '🔵 P1 Winner!') : (this.isBot ? 'Bot AI' : '🔴 P2 Winner!'));
          }
          SFX.capture(); Core.toast('⏰ সময় শেষ! আবার দৌড়ান');
          this.setupLevel(this.level); return;
        }
      }

      this.runners.forEach((r, idx) => {
        r.x += (laneX.at(r.lane) - r.x) * 0.28;
        if (r.ropeT > 0) {
          r.ropeT--;
          r.jumpZ = 48 + Math.sin(this.tick * 0.25) * 6;
          if (r.ropeT === 0) { r.jumpZ = 18; r.vz = 4; }
        } else if (r.jumpZ > 0 || r.vz !== 0) {
          r.jumpZ += r.vz; r.vz -= 0.72;
          if (r.jumpZ <= 0) { r.jumpZ = 0; r.vz = 0; }
        }
        if (r.slideT > 0) r.slideT--;
        r.dist += this.speed * 0.22;
        this.scores.splice(idx, 1, Math.floor(r.dist + r.coins * 25));
      });

      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        if (this.tick % Math.max(24, 46 - this.level) === 0) {
          const ln = Math.floor(Math.random() * 3);
          const kinds = new Array('rock', 'tree', 'enemy', 'snake', 'rope_river');
          const kd = kinds.at(Math.floor(Math.random() * kinds.length));
          this.obstacles.push({ lane: ln, z: 0.05, kind: kd });
        }
        if (this.tick % 22 === 0) {
          this.coins.push({ lane: Math.floor(Math.random() * 3), z: 0.05 });
        }

        if (this.isBot) {
          const bot = this.runners.at(1);
          const ob = this.obstacles.find((o) => o.lane === bot.lane && o.z > 0.62 && o.z < 0.85);
          if (ob) {
            if (ob.kind === 'rock' || ob.kind === 'rope_river') this.jump(1, true);
            else if (ob.kind === 'tree') this.slide(1, true);
            else this.shoot(1, true);
          }
        }

        for (let b = this.bullets.length - 1; b >= 0; b--) {
          const bl = this.bullets.at(b);
          bl.z -= 0.048;
          if (bl.z < 0.05) { this.bullets.splice(b, 1); continue; }
          for (let o = this.obstacles.length - 1; o >= 0; o--) {
            const ob = this.obstacles.at(o);
            if ((ob.kind === 'enemy' || ob.kind === 'snake') && ob.lane === bl.lane && Math.abs(ob.z - bl.z) < 0.09) {
              SFX.goal();
              Core.spawnParticles(this.particles, laneX.at(ob.lane), 115 + ob.z * 290, '#fde047', 18);
              this.runners.at(bl.owner).coins += 2;
              this.obstacles.splice(o, 1);
              this.bullets.splice(b, 1);
              break;
            }
          }
        }

        const runnerCount = (this.is2P || this.isBot) ? 2 : 1;
        for (let i = this.coins.length - 1; i >= 0; i--) {
          const cn = this.coins.at(i);
          cn.z += 0.016 + this.level * 0.0008;
          if (cn.z > 1.1) { this.coins.splice(i, 1); continue; }
          if (cn.z > 0.84 && cn.z < 0.96) {
            for (let idx = 0; idx < runnerCount; idx++) {
              const r = this.runners.at(idx);
              if (r.lane === cn.lane) {
                SFX.coin(); r.coins++;
                Core.spawnParticles(this.particles, r.x, 345, '#fde047', 8);
                this.coins.splice(i, 1); break;
              }
            }
          }
        }

        for (let i = this.obstacles.length - 1; i >= 0; i--) {
          const ob = this.obstacles.at(i);
          ob.z += 0.016 + this.level * 0.0008;
          if (ob.z > 1.12) { this.obstacles.splice(i, 1); continue; }
          if (ob.z > 0.84 && ob.z < 0.95) {
            for (let idx = 0; idx < runnerCount; idx++) {
              const r = this.runners.at(idx);
              if (ob.kind === 'rope_river') {
                // দড়ি ঝুলে নদী পার হওয়া (Jump করলে দড়ি ধরে ফেলবে!)
                if (r.lane === ob.lane && r.jumpZ > 15 && r.ropeT === 0) {
                  r.ropeT = 36; r.coins += 2; SFX.goal();
                  Core.spawnParticles(this.particles, r.x, 310, '#38bdf8', 12);
                  if (idx === 0 && !this.isOnline) Core.toast('🪢 দড়ি ধরে নদী পার হচ্ছেন! +2 Coins');
                  continue;
                }
                if (r.ropeT > 0) continue;
              } else if (r.lane !== ob.lane) continue;

              const dodged = (ob.kind === 'rock' && r.jumpZ > 24) || (ob.kind === 'tree' && r.slideT > 0);
              if (!dodged) {
                SFX.capture();
                Core.spawnParticles(this.particles, r.x, 355, '#ef4444', 20);
                r.coins = Math.max(0, r.coins - 2);
                this.obstacles.splice(i, 1);
                if (idx === 0 && !this.is2P && !this.isBot && !this.isOnline) {
                  this.bearDist -= 16;
                  if (this.bearDist <= 0) {
                    Core.toast('🐻 ভালুক আপনাকে ধরে ফেলেছে! আবার চেষ্টা করুন');
                    this.setupLevel(this.level); return;
                  }
                  Core.toast('🐻 সাবধান! ভালুক কাছে চলে এসেছে!');
                }
                break;
              }
            }
          }
        }

        if (!this.isOnline && !this.is2P && !this.isBot && this.runners.at(0).coins >= this.targetCoins) {
          SFX.win();
          if (this.level < 15) {
            this.api.unlockLevel(this.level + 1);
            Core.toast(`🎉 Temple Stage ${this.level} Cleared!`);
            this.setupLevel(this.level + 1); return;
          }
          cancelAnimationFrame(this.raf);
          return this.api.onWin('P1 (Chattogram Temple Run Master - 15 Levels!)');
        }
        this.updateHUD();
        if (this.isOnline && now - this.lastSync > 45) {
          this.lastSync = now;
          this.api.syncMove({ type: 'sync', scores: this.scores, r0Lane: this.runners.at(0).lane, obstacles: this.obstacles, coins: this.coins });
        }
      }
    }
    const ctx = this.ctx;
    // পাহাড় ও জঙ্গলের সোনালী আকাশ
    const sky = ctx.createLinearGradient(0, 0, 0, 120);
    sky.addColorStop(0, '#064e3b'); sky.addColorStop(1, '#fde68a');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 340, 120);

    // দূরের সবুজ পাহাড় ও জঙ্গল গাছপালা
    ctx.fillStyle = '#065f46';
    ctx.beginPath(); ctx.moveTo(0, 115); ctx.lineTo(55, 58); ctx.lineTo(125, 115); ctx.lineTo(205, 52); ctx.lineTo(285, 115); ctx.lineTo(340, 66); ctx.lineTo(340, 115); ctx.fill();

    // চট্টগ্রাম জঙ্গল টেম্পল ব্যানার
    ctx.fillStyle = '#78350f'; ctx.fillRect(78, 44, 184, 24);
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2; ctx.strokeRect(78, 44, 184, 24);
    ctx.fillStyle = '#fde047'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('🇧🇩 CHATTOGRAM JUNGLE RUN', 170, 60);

    // ঘন জঙ্গল ও পাথুরে মন্দিরের পথ
    ctx.fillStyle = '#14532d'; ctx.fillRect(0, 115, 340, 300);
    ctx.fillStyle = '#44403c';
    ctx.beginPath(); ctx.moveTo(122, 115); ctx.lineTo(218, 115); ctx.lineTo(325, 415); ctx.lineTo(15, 415); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#d97706'; ctx.lineWidth = 4; ctx.stroke();

    // পাথরের টাইলস লাইন
    ctx.strokeStyle = 'rgba(253,224,71,0.32)'; ctx.lineWidth = 2;
    ctx.setLineDash(new Array(12, 16)); ctx.lineDashOffset = -this.roadOffset;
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

    // জঙ্গল বাধা, নদী-দড়ি, সাপ ও শত্রু
    this.obstacles.forEach((ob) => {
      const y = 115 + ob.z * 295, x = projX(ob.lane, ob.z), sc = 0.3 + ob.z * 0.78;
      ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
      if (ob.kind === 'rope_river') {
        // গভীর নদী ও ওপর থেকে ঝুলন্ত দড়ি (Jump করে ধরতে হবে)
        ctx.fillStyle = '#0284c7'; ctx.fillRect(-95, -10, 190, 22);
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(0, -85); ctx.lineTo(Math.sin(this.tick * 0.15) * 14, -12); ctx.stroke();
        ctx.fillStyle = '#fde047'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🪢 JUMP ROPE', 0, -22);
      } else if (ob.kind === 'rock') {
        // বড় পাথর ও আগুন (Jump)
        ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.arc(0, -6, 22, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(0, -14, 10, 0, Math.PI * 2); ctx.fill();
      } else if (ob.kind === 'tree') {
        // নিচু গাছের গুঁড়ি (Slide)
        ctx.fillStyle = '#451a03'; ctx.fillRect(-28, -54, 5, 58); ctx.fillRect(23, -54, 5, 58);
        ctx.fillStyle = '#713f12'; ctx.fillRect(-30, -52, 60, 22);
        ctx.fillStyle = '#fde047'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('SLIDE ⬇️', 0, -37);
      } else if (ob.kind === 'snake') {
        // জঙ্গল অজগর সাপ (Shoot)
        ctx.font = '32px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🐍', 0, -6);
      } else {
        // জঙ্গল রাক্ষস গার্ড (Shoot)
        ctx.font = '34px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('👹', 0, -6);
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

      if (r.ropeT > 0) {
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, -28); ctx.lineTo(0, -85); ctx.stroke();
      }

      ctx.save(); ctx.rotate(-0.45);
      ctx.fillStyle = '#1e293b'; ctx.fillRect(-22, -26, 8, 34);
      ctx.fillStyle = '#94a3b8'; ctx.fillRect(-20, -34, 4, 10);
      ctx.restore();

      ctx.fillStyle = r.col; ctx.beginPath(); ctx.roundRect(-13, -18, 26, 26, 7); ctx.fill();
      ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(0, -28, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#064e3b'; ctx.fillRect(-10, -35, 20, 6);

      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(14, -6); ctx.lineTo(24, -46); ctx.stroke();
      const wave = Math.sin(this.tick * 0.25) * 2.5;
      ctx.fillStyle = '#006a4e'; ctx.fillRect(24, -46, 26, 16);
      ctx.fillStyle = '#f42a41'; ctx.beginPath(); ctx.arc(36, -38 + wave * 0.3, 5, 0, Math.PI * 2); ctx.fill();

      ctx.restore();
    };

    if (this.is2P || this.isBot) drawRunner(this.runners.at(1), 332);
    drawRunner(this.runners.at(0), 376);

    // পেছনে তাড়া করা হিংস্র ভালুক (Grizzly Bear Chase)
    if (!this.is2P && !this.isBot && !this.isOnline) {
      const bearY = 382 + Math.max(0, this.bearDist * 0.85);
      ctx.font = '36px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('🐻', this.runners.at(0).x, Math.min(410, bearY));
    }

    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
