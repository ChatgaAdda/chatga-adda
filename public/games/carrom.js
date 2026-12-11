window.GameModules = window.GameModules || {};
window.GameModules.carrom = {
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

    this.setupLevel(this.level);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  makePlatform(py, stepIdx) {
    // প্রতি ২টি ধাপে অন্তত ১টি নিরাপদ সবুজ/স্প্রিং প্ল্যাটফর্ম বাধ্যতামূলক (কখনোই রাস্তা আটকাবে না)
    let tp = 'solid';
    if (stepIdx % 2 === 1) {
      tp = Math.random() < 0.25 ? 'spring' : (this.level >= 2 && Math.random() < 0.35 ? 'move' : 'solid');
    } else if (stepIdx > 2) {
      const rnd = Math.random();
      if (rnd < 0.22 && this.level >= 2) tp = 'blocker';
      else if (rnd < 0.45) tp = 'fragile';
      else if (rnd < 0.65) tp = 'spring';
      else if (rnd < 0.82 && this.level >= 2) tp = 'move';
    }
    const px = 22 + Math.random() * 204;
    return {
      x: px, y: py, w: 84, h: 14,
      vx: tp === 'move' ? (1.4 + this.level * 0.08) : 0,
      type: tp,
      broken: false,
      hasEgg: (tp === 'solid' || tp === 'move') && Math.random() < 0.42
    };
  },
  setupLevel(lvl) {
    this.level = Math.min(15, Math.max(1, lvl));
    this.platStep = 0;
    this.targetHeight = 165 + this.level * 55;
    this.chicks = new Array(
      { x: 115, y: 340, vy: -10.4, alive: true, maxH: 0, bonus: 0, icon: '🐥' },
      { x: 215, y: 340, vy: -10.4, alive: true, maxH: 0, bonus: 0, icon: '🐓' }
    );
    this.plats = new Array({ x: 55, y: 382, w: 220, h: 14, vx: 0, type: 'solid', broken: false, hasEgg: false });
    for (let i = 1; i <= 14; i++) {
      this.platStep++;
      this.plats.push(this.makePlatform(382 - i * 44, this.platStep));
    }
    this.eagles = new Array();
    if (this.level >= 3 || this.is2P) {
      this.eagles.push({ x: 45, y: 110, vx: 1.7 + this.level * 0.08 });
    }
    this.updateHUD();
  },
  nudge(slot, dir) {
    if (window.isGamePaused) return;
    const c = this.chicks.at(slot);
    if (c) c.x = Math.max(20, Math.min(310, c.x + dir * 26));
  },
  updateHUD() {
    if (this.is2P || this.isBot) {
      this.api.setTurn(this.isOnline ? 'Online Chicken Jump' : (this.isBot ? 'You vs Smart Bot' : 'Chicken Jump 1v1'), '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🐥 ${this.scores.at(0)}m | 🐓 ${this.isBot ? 'Bot' : 'P2'}: ${this.scores.at(1)}m`);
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
      if (this.keys.l) myC.x = Math.max(20, myC.x - 5.2);
      if (this.keys.r) myC.x = Math.min(310, myC.x + 5.2);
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

        if (this.isBot) {
          const bot = this.chicks.at(1);
          if (bot.alive) {
            const targetPl = this.plats.find((p) => !p.broken && p.type !== 'blocker' && p.y > bot.y && p.y < bot.y + 95)
              || this.plats.find((p) => !p.broken && p.type !== 'blocker' && p.y < bot.y);
            if (targetPl) {
              const tx = targetPl.x + targetPl.w / 2;
              bot.x += Math.sign(tx - bot.x) * Math.min(4.2, Math.abs(tx - bot.x));
            }
          }
        }

        const count = (this.is2P || this.isBot) ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const c = this.chicks.at(i);
          if (!c.alive) continue;
          const prevY = c.y;
          c.vy += 0.33;
          c.y += c.vy;

          for (let eIdx = this.eagles.length - 1; eIdx >= 0; eIdx--) {
            const eg = this.eagles.at(eIdx);
            if (Math.hypot(c.x - eg.x, c.y - eg.y) < 20) {
              if (c.vy > 0 && prevY < eg.y) {
                c.vy = -13.0;
                c.bonus += 100;
                SFX.goal();
                Core.spawnParticles(this.particles, eg.x, eg.y, '#fde047', 16);
                eg.y = -200; eg.x = 40 + Math.random() * 240;
              } else {
                c.alive = false;
                SFX.capture();
                Core.spawnParticles(this.particles, c.x, c.y, '#ef4444', 18);
              }
            }
          }

          for (const p of this.plats) {
            if (p.broken) continue;

            if (p.hasEgg && Math.hypot(c.x - (p.x + p.w / 2), c.y - (p.y - 12)) < 22) {
              p.hasEgg = false;
              c.bonus += 80;
              SFX.coin();
              Core.spawnParticles(this.particles, p.x + p.w / 2, p.y - 12, '#fde047', 12);
            }

            const overlapX = (c.x + 13 > p.x) && (c.x - 13 < p.x + p.w);
            if (!overlapX) continue;

            if (p.type === 'blocker' && c.vy < 0 && prevY - 12 >= p.y + p.h && c.y - 12 <= p.y + p.h) {
              c.y = p.y + p.h + 12;
              c.vy = 2.2;
              SFX.capture();
              Core.spawnParticles(this.particles, c.x, p.y + p.h, '#ef4444', 8);
              break;
            }

            if (c.vy > 0 && prevY + 13 <= p.y + 5 && c.y + 13 >= p.y) {
              if (p.type === 'blocker') {
                c.alive = false;
                SFX.capture();
                Core.spawnParticles(this.particles, c.x, p.y, '#ef4444', 18);
              } else if (p.type === 'spring') {
                c.y = p.y - 13;
                c.vy = -15.4;
                SFX.goal();
                Core.spawnParticles(this.particles, c.x, p.y, '#fde047', 14);
              } else if (p.type === 'fragile') {
                c.y = p.y - 13;
                c.vy = -10.2;
                p.broken = true;
                SFX.click();
                Core.spawnParticles(this.particles, p.x + p.w / 2, p.y, '#e2e8f0', 12);
              } else {
                c.y = p.y - 13;
                c.vy = -10.4;
                SFX.move();
              }
              break;
            }
          }

          this.scores.splice(i, 1, Math.floor((c.maxH + c.bonus) / 4));
          if (c.y > 425) { c.alive = false; SFX.capture(); }
        }

        const leadY = Math.min(
          this.chicks.at(0).alive ? this.chicks.at(0).y : 999,
          ((this.is2P || this.isBot) && this.chicks.at(1).alive) ? this.chicks.at(1).y : 999
        );
        if (leadY < 165) {
          const shift = 165 - leadY;
          this.chicks.forEach((c) => { if (c.alive) { c.y += shift; c.maxH += shift; } });
          this.plats.forEach((p) => { p.y += shift; });
          this.eagles.forEach((eg) => {
            eg.y += shift;
            if (eg.y > 430) { eg.y = -110 - Math.random() * 120; eg.x = 35 + Math.random() * 250; }
          });
        }
        this.updateHUD();

        while (this.plats.length > 0 && this.plats.at(0).y > 425) {
          this.plats.shift();
          const topPl = this.plats.at(this.plats.length - 1);
          this.platStep++;
          this.plats.push(this.makePlatform(topPl.y - 44, this.platStep));
        }

        if (!this.is2P && !this.isBot) {
          if (!this.chicks.at(0).alive) {
            Core.toast('💥 আউট হয়েছেন! আবার চেষ্টা করুন');
            this.scores.splice(0, 1, 0);
            this.setupLevel(this.level);
          } else if (this.scores.at(0) >= this.targetHeight) {
            SFX.win();
            if (this.level < 15) {
              this.api.unlockLevel(this.level + 1);
              Core.toast(`🎉 Sky Stage ${this.level} Cleared!`);
              this.setupLevel(this.level + 1);
            } else {
              cancelAnimationFrame(this.raf);
              return this.api.onWin('P1 (Chicken Sky Master - 15 Levels!)');
            }
          }
        } else if (!this.chicks.at(0).alive && !this.chicks.at(1).alive) {
          if (this.isOnline) { Core.toast('🐥 নতুন রাউন্ড শুরু হচ্ছে...'); this.setupLevel(this.level); }
          else {
            SFX.win(); cancelAnimationFrame(this.raf);
            return this.api.onWin(this.scores.at(0) >= this.scores.at(1) ? (this.isBot ? 'You (Chicken King!)' : '🔵 P1 (Chicken King!)') : (this.isBot ? 'Bot AI' : '🔴 P2 (Chicken King!)'));
          }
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

    const drawCount = (this.is2P || this.isBot) ? 2 : 1;
    for (let i = 0; i < drawCount; i++) {
      const c = this.chicks.at(i);
      if (c.alive) ctx.fillText(c.icon, c.x, c.y);
    }

    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
