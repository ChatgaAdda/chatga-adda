window.GameModules = window.GameModules || {};
window.GameModules.carrom = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(15, Math.max(1, api.startLevel || 1));
    this.scores = new Array(0, 0);
    this.lastSync = 0;

    api.stage.innerHTML = `<canvas id="chkCanvas" width="330" height="415" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    if (api.mode === 'offline_p2') {
      api.controls.innerHTML =
        '<div style="display:grid; grid-template-columns:1fr 1fr 1fr 1fr; gap:6px;">' +
          '<button class="pad-btn" style="height:52px;" onpointerdown="GameModules.carrom.nudge(0,-1)">🐥 ◀</button>' +
          '<button class="pad-btn" style="height:52px;" onpointerdown="GameModules.carrom.nudge(0,1)">🐥 ▶</button>' +
          '<button class="pad-btn" style="height:52px;" onpointerdown="GameModules.carrom.nudge(1,-1)">🐓 ◀</button>' +
          '<button class="pad-btn" style="height:52px;" onpointerdown="GameModules.carrom.nudge(1,1)">🐓 ▶</button>' +
        '</div>';
    } else {
      api.controls.innerHTML =
        '<div style="display:grid; grid-template-columns:1fr 1fr; gap:14px;">' +
          '<button class="pad-btn" style="height:54px; font-size:24px;" onpointerdown="GameModules.carrom.keys.l=true" onpointerup="GameModules.carrom.keys.l=false" onpointerleave="GameModules.carrom.keys.l=false">◀ LEFT</button>' +
          '<button class="pad-btn" style="height:54px; font-size:24px;" onpointerdown="GameModules.carrom.keys.r=true" onpointerup="GameModules.carrom.keys.r=false" onpointerleave="GameModules.carrom.keys.r=false">RIGHT ▶</button>' +
        '</div>';
    }

    this.canvas = document.getElementById('chkCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.keys = { l: false, r: false };
    this.particles = new Array();

    this.canvas.addEventListener('pointermove', (e) => {
      if (window.isGamePaused) return;
      const r = this.canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) * (330 / r.width);
      const slot = this.isOnline ? this.mySlot : 0;
      this.chicks.at(slot).x = Math.max(20, Math.min(310, x));
    });

    this.setupSky();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  makePlatform(py, allowHazard = true) {
    const rnd = Math.random();
    let tp = 'solid';
    if (allowHazard) {
      if (rnd < 0.16) tp = 'blocker';      // লাল কাঁটাযুক্ত সলিড ওয়াল (নিচ ও উপর উভয় দিক থেকেই বাধা)
      else if (rnd < 0.34) tp = 'fragile'; // সাদা মেঘ (একবার পা দিলে ভেঙে যাবে)
      else if (rnd < 0.52) tp = 'spring';  // হলুদ স্প্রিং প্যাড (সুপার হাই জাম্প)
      else if (rnd < 0.72) tp = 'move';    // নীল চলমান প্ল্যাটফর্ম
    }
    const px = 22 + Math.random() * 212;
    return {
      x: px, y: py, w: 72, h: 14,
      vx: tp === 'move' ? (1.7 + this.level * 0.1) : 0,
      type: tp,
      broken: false,
      hasEgg: (tp === 'solid' || tp === 'move') && Math.random() < 0.35
    };
  },
  setupSky() {
    this.targetHeight = 650 + this.level * 180;
    this.chicks = new Array(
      { x: 115, y: 340, vy: -9.8, alive: true, maxH: 0, bonus: 0, icon: '🐥' },
      { x: 215, y: 340, vy: -9.8, alive: true, maxH: 0, bonus: 0, icon: '🐓' }
    );
    this.plats = new Array({ x: 65, y: 382, w: 200, h: 14, vx: 0, type: 'solid', broken: false, hasEgg: false });
    for (let i = 1; i <= 14; i++) {
      this.plats.push(this.makePlatform(382 - i * 48, i > 2));
    }
    this.eagles = new Array();
    if (this.level >= 2 || this.is2P) {
      this.eagles.push({ x: 40, y: 120, vx: 2.1 + this.level * 0.12 });
    }
    this.updateHUD();
  },
  nudge(slot, dir) {
    if (window.isGamePaused) return;
    const c = this.chicks.at(slot);
    if (c) c.x = Math.max(20, Math.min(310, c.x + dir * 24));
  },
  updateHUD() {
    if (this.is2P) {
      this.api.setTurn(this.isOnline ? 'Online Chicken Jump' : 'Chicken Jump 1v1', '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🐥 P1: ${this.scores.at(0)}m | 🐓 P2: ${this.scores.at(1)}m`);
    } else {
      this.api.setTurn(`Sky ${this.level}/15`, '#d97706');
      this.api.updateScore(this.scores.at(0), 0, `Height: ${this.scores.at(0)}/${this.targetHeight}m`);
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'pos' && this.mySlot === 0) this.chicks.at(1).x = st.x;
    else if (st.type === 'sync' && this.mySlot === 1) {
      if (Array.isArray(st.scores)) this.scores = st.scores;
      if (Array.isArray(st.plats)) this.plats = st.plats;
      if (Array.isArray(st.eagles)) this.eagles = st.eagles;
      if (st.c0) Object.assign(this.chicks.at(0), st.c0);
      this.updateHUD();
    }
  },
  loop() {
    if (!this.canvas) return;
    const now = performance.now();
    if (!window.isGamePaused) {
      const slot = this.isOnline ? this.mySlot : 0;
      const myC = this.chicks.at(slot);
      if (this.keys.l) myC.x = Math.max(20, myC.x - 4.9);
      if (this.keys.r) myC.x = Math.min(310, myC.x + 4.9);
      if (this.isOnline && this.mySlot === 1 && (this.keys.l || this.keys.r) && now - this.lastSync > 35) {
        this.lastSync = now;
        this.api.syncMove({ type: 'pos', x: Math.round(myC.x) });
      }

      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        this.plats.forEach((p) => {
          if (p.vx) { p.x += p.vx; if (p.x < 10 || p.x + p.w > 320) p.vx *= -1; }
        });
        this.eagles.forEach((eg) => {
          eg.x += eg.vx;
          if (eg.x < 24 || eg.x > 306) eg.vx *= -1;
        });

        const count = this.is2P ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const c = this.chicks.at(i);
          if (!c.alive) continue;
          const prevY = c.y;
          c.vy += 0.34;
          c.y += c.vy;

          // উড়ন্ত ঈগলের সাথে ধাক্কা (শুধু নিচে নামার সময় পা দিয়ে ঈগলের মাথায় মারলে ঈগল হারবে +30m, নাহলে আউট)
          for (let eIdx = this.eagles.length - 1; eIdx >= 0; eIdx--) {
            const eg = this.eagles.at(eIdx);
            if (Math.hypot(c.x - eg.x, c.y - eg.y) < 22) {
              if (c.vy > 0 && prevY < eg.y) {
                c.vy = -12.5;
                c.bonus += 120;
                SFX.goal();
                Core.spawnParticles(this.particles, eg.x, eg.y, '#fde047', 18);
                eg.y = -180; eg.x = 40 + Math.random() * 240;
              } else {
                c.alive = false;
                SFX.capture();
                Core.spawnParticles(this.particles, c.x, c.y, '#ef4444', 20);
              }
            }
          }

          for (const p of this.plats) {
            if (p.broken) continue;

            // গোল্ডেন ডিম সংগ্রহ (+25m বোনাস)
            if (p.hasEgg && Math.hypot(c.x - (p.x + p.w / 2), c.y - (p.y - 12)) < 20) {
              p.hasEgg = false;
              c.bonus += 100;
              SFX.coin();
              Core.spawnParticles(this.particles, p.x + p.w / 2, p.y - 12, '#fde047', 12);
            }

            const overlapX = (c.x + 12 > p.x) && (c.x - 12 < p.x + p.w);
            if (!overlapX) continue;

            // নিচ থেকে লাল কাঁটা ওয়ালে মাথা ধাক্কা খেলে বাধা পাবে
            if (p.type === 'blocker' && c.vy < 0 && prevY - 12 >= p.y + p.h && c.y - 12 <= p.y + p.h) {
              c.y = p.y + p.h + 12;
              c.vy = 2.4;
              SFX.capture();
              Core.spawnParticles(this.particles, c.x, p.y + p.h, '#ef4444', 8);
              break;
            }

            // ওপর থেকে প্ল্যাটফর্মে পা পড়লে
            if (c.vy > 0 && prevY + 13 <= p.y + 4 && c.y + 13 >= p.y) {
              if (p.type === 'blocker') {
                c.alive = false;
                SFX.capture();
                Core.spawnParticles(this.particles, c.x, p.y, '#ef4444', 18);
              } else if (p.type === 'spring') {
                c.y = p.y - 13;
                c.vy = -14.8;
                SFX.goal();
                Core.spawnParticles(this.particles, c.x, p.y, '#fde047', 14);
              } else if (p.type === 'fragile') {
                c.y = p.y - 13;
                c.vy = -9.6;
                p.broken = true;
                SFX.click();
                Core.spawnParticles(this.particles, p.x + p.w / 2, p.y, '#e2e8f0', 12);
              } else {
                c.y = p.y - 13;
                c.vy = -9.8;
                SFX.move();
              }
              break;
            }
          }

          this.scores.splice(i, 1, Math.floor((c.maxH + c.bonus) / 4));
          if (c.y > 425) { c.alive = false; SFX.capture(); }
        }

        const leadY = Math.min(this.chicks.at(0).y, this.is2P ? this.chicks.at(1).y : 999);
        if (leadY < 165) {
          const shift = 165 - leadY;
          this.chicks.forEach((c) => { if (c.alive) { c.y += shift; c.maxH += shift; } });
          this.plats.forEach((p) => { p.y += shift; });
          this.eagles.forEach((eg) => {
            eg.y += shift;
            if (eg.y > 430) { eg.y = -90 - Math.random() * 120; eg.x = 35 + Math.random() * 250; }
          });
        }
        this.updateHUD();

        while (this.plats.length > 0 && this.plats.at(0).y > 425) {
          this.plats.shift();
          const topY = this.plats.at(this.plats.length - 1).y;
          this.plats.push(this.makePlatform(topY - 48, true));
        }

        if (!this.is2P) {
          if (!this.chicks.at(0).alive) {
            Core.toast('💥 আউট হয়েছেন! আবার চেষ্টা করুন');
            this.scores.splice(0, 1, 0);
            this.setupSky();
          } else if (this.scores.at(0) >= this.targetHeight) {
            SFX.win();
            if (this.level < 15) {
              this.api.unlockLevel(this.level + 1);
              Core.toast(`🎉 Sky Stage ${this.level} Cleared!`);
              this.level++; this.setupSky();
            } else {
              cancelAnimationFrame(this.raf);
              return this.api.onWin('P1 (Chicken Sky Master - 15 Levels!)');
            }
          }
        } else if (!this.chicks.at(0).alive && !this.chicks.at(1).alive) {
          if (this.isOnline) { Core.toast('🐥 নতুন রাউন্ড শুরু হচ্ছে...'); this.setupSky(); }
          else { SFX.win(); cancelAnimationFrame(this.raf); return this.api.onWin(this.scores.at(0) >= this.scores.at(1) ? '🔵 P1 (Chicken King!)' : '🔴 P2 (Chicken King!)'); }
        }

        if (this.isOnline && now - this.lastSync > 35) {
          this.lastSync = now;
          this.api.syncMove({ type: 'sync', scores: this.scores, plats: this.plats, eagles: this.eagles, c0: this.chicks.at(0) });
        }
      }
    }

    const ctx = this.ctx;
    const sky = ctx.createLinearGradient(0, 0, 0, 415);
    sky.addColorStop(0, '#0284c7'); sky.addColorStop(1, '#bae6fd');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 330, 415);

    this.plats.forEach((p) => {
      if (p.broken) return;
      ctx.fillStyle = p.type === 'blocker' ? '#dc2626' : (p.type === 'spring' ? '#fde047' : (p.type === 'fragile' ? '#f8fafc' : (p.type === 'move' ? '#38bdf8' : '#10b981')));
      ctx.beginPath(); ctx.roundRect(p.x, p.y, p.w, p.h, 5); ctx.fill();
      ctx.strokeStyle = p.type === 'blocker' ? '#fde047' : '#0f172a'; ctx.lineWidth = 1.5; ctx.stroke();
      if (p.hasEgg) {
        ctx.font = '16px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('🥚', p.x + p.w / 2, p.y - 10);
      }
    });

    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '26px sans-serif';
    this.eagles.forEach((eg) => ctx.fillText('🦅', eg.x, eg.y));

    const drawCount = this.is2P ? 2 : 1;
    for (let i = 0; i < drawCount; i++) {
      const c = this.chicks.at(i);
      if (c.alive) ctx.fillText(c.icon, c.x, c.y);
    }

    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
