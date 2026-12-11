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
      api.controls.innerHTML = '<div style="text-align:center; color:#fde047; font-size:12.5px; font-weight:800;">🐥 বাম পাশে আঙুল ছুঁয়ে P1 • ডান পাশে আঙুল ছুঁয়ে P2 🐓</div>';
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

    const handleTouch = (e) => {
      e.preventDefault();
      if (window.isGamePaused) return;
      const r = this.canvas.getBoundingClientRect();
      const touches = e.touches ? Array.from(e.touches) : new Array(e);
      touches.forEach((t) => {
        const x = (t.clientX - r.left) * (330 / r.width);
        if (api.mode === 'offline_p2') {
          const slot = x < 165 ? 0 : 1;
          this.chicks.at(slot).x = Math.max(20, Math.min(310, x));
        } else {
          const slot = this.isOnline ? this.mySlot : 0;
          this.chicks.at(slot).x = Math.max(20, Math.min(310, x));
          if (this.isOnline && this.mySlot === 1 && performance.now() - this.lastSync > 35) {
            this.lastSync = performance.now();
            this.api.syncMove({ type: 'pos', x: Math.round(this.chicks.at(1).x) });
          }
        }
      });
    };

    this.canvas.addEventListener('touchstart', handleTouch, { passive: false });
    this.canvas.addEventListener('touchmove', handleTouch, { passive: false });
    this.canvas.addEventListener('pointermove', (e) => { if (e.buttons === 1) handleTouch(e); });

    this.setupLevel(this.level);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  makeRow(py, rowNum) {
    const rnd = Math.random();
    let tp = 'solid';
    if (rowNum > 2) {
      if (this.level >= 3 && rnd < 0.20) tp = 'blocker';
      else if (this.level >= 6 && rnd < 0.36) tp = 'fragile';
      else if (this.level >= 3 && rnd < 0.54) tp = 'spring';
      else if (this.level >= 2 && rnd < 0.72) tp = 'move';
    }
    const px = 22 + Math.random() * 214;
    this.plats.push({
      x: px, y: py, w: 72, h: 13,
      vx: tp === 'move' ? (1.5 + this.level * 0.08) : 0,
      type: tp, broken: false,
      hasEgg: (tp === 'solid' || tp === 'move') && Math.random() < 0.32
    });
    // লাল সিঁড়ি থাকলে কেবল পাশে ওঠার জন্য ১টি নিরাপদ সবুজ সিঁড়ি থাকবে
    if (tp === 'blocker') {
      const safeX = px > 145 ? (22 + Math.random() * 65) : (175 + Math.random() * 65);
      this.plats.push({ x: safeX, y: py - 10, w: 70, h: 13, vx: 0, type: 'solid', broken: false, hasEgg: false });
    }
  },
  setupLevel(lvl) {
    this.level = Math.min(15, Math.max(1, lvl));
    this.rowNum = 0;
    this.targetHeight = 250 + this.level * 80;
    this.chicks = new Array(
      { x: 115, y: 340, vy: -9.8, alive: true, worldY: 340, minWorldY: 340, bonus: 0, icon: '🐥' },
      { x: 215, y: 340, vy: -9.8, alive: true, worldY: 340, minWorldY: 340, bonus: 0, icon: '🐓' }
    );
    this.plats = new Array({ x: 65, y: 382, w: 200, h: 14, vx: 0, type: 'solid', broken: false, hasEgg: false });
    for (let i = 1; i <= 9; i++) {
      this.rowNum++;
      this.makeRow(382 - i * 54, this.rowNum);
    }
    this.eagle = (this.level >= 11 || this.is2P) ? { x: 45, y: -140, vx: 1.8 } : null;
    this.updateHUD();
  },
  updateHUD() {
    if (this.is2P || this.isBot) {
      this.api.setTurn(this.isOnline ? 'Online Sky Race' : (this.isBot ? 'You vs Smart Bot' : 'Chicken Jump 1v1'), '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🐥 ${this.scores.at(0)}m | 🐓 ${this.isBot ? 'Bot' : 'P2'}: ${this.scores.at(1)}m`);
    } else {
      const stageTag = this.level <= 2 ? 'Basic' : (this.level <= 5 ? 'Red & Spring' : (this.level <= 10 ? 'Cloud' : 'Eagle'));
      this.api.setTurn(`Lvl ${this.level}/15 (${stageTag})`, '#d97706');
      this.api.updateScore(this.scores.at(0), 0, `Height: ${this.scores.at(0)}/${this.targetHeight}m`);
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'pos' && this.mySlot === 0) this.chicks.at(1).x = st.x;
    else if (st.type === 'sync' && this.mySlot === 1) {
      if (Array.isArray(st.scores)) this.scores = st.scores;
      if (Array.isArray(st.plats)) this.plats = st.plats;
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
        if (this.eagle) {
          this.eagle.x += this.eagle.vx;
          if (this.eagle.x < 24 || this.eagle.x > 306) this.eagle.vx *= -1;
        }

        if (this.isBot) {
          const p0 = this.chicks.at(0), bot = this.chicks.at(1);
          if (bot.alive) {
            const bestPl = this.plats.find((p) => !p.broken && p.type !== 'blocker' && p.y >= bot.y - 10 && p.y <= bot.y + 110)
              || this.plats.find((p) => !p.broken && p.type !== 'blocker' && p.y < bot.y);
            if (bestPl) {
              const tx = bestPl.x + bestPl.w / 2;
              const spd = (bot.y > p0.y + 30) ? 4.3 : 2.9;
              bot.x += Math.sign(tx - bot.x) * Math.min(spd, Math.abs(tx - bot.x));
            }
          }
        }

        const count = (this.is2P || this.isBot) ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const c = this.chicks.at(i);
          if (!c.alive) continue;
          const prevY = c.y;
          c.vy += 0.34;
          c.y += c.vy;
          c.worldY += c.vy;
          if (c.worldY < c.minWorldY) c.minWorldY = c.worldY;

          if (this.eagle && Math.hypot(c.x - this.eagle.x, c.y - this.eagle.y) < 20) {
            if (c.vy > 0 && prevY < this.eagle.y) {
              c.vy = -12.5; c.bonus += 80; SFX.goal();
              this.eagle.y = -320;
            } else {
              c.alive = false; SFX.capture();
            }
          }

          for (const p of this.plats) {
            if (p.broken) continue;
            if (p.hasEgg && Math.hypot(c.x - (p.x + p.w / 2), c.y - (p.y - 12)) < 20) {
              p.hasEgg = false; c.bonus += 60; SFX.coin();
            }
            const overlapX = (c.x + 12 > p.x) && (c.x - 12 < p.x + p.w);
            if (!overlapX) continue;

            if (p.type === 'blocker' && c.vy < 0 && prevY - 12 >= p.y + p.h && c.y - 12 <= p.y + p.h) {
              c.y = p.y + p.h + 12; c.vy = 2.2; SFX.capture(); break;
            }
            if (c.vy > 0 && prevY + 13 <= p.y + 5 && c.y + 13 >= p.y) {
              if (p.type === 'blocker') { c.alive = false; SFX.capture(); }
              else if (p.type === 'spring') { c.y = p.y - 13; c.vy = -14.2; SFX.goal(); }
              else if (p.type === 'fragile') { c.y = p.y - 13; c.vy = -9.6; p.broken = true; SFX.click(); }
              else { c.y = p.y - 13; c.vy = -9.8; SFX.move(); }
              break;
            }
          }

          this.scores.splice(i, 1, Math.max(0, Math.floor((340 - c.minWorldY + c.bonus) / 4)));
          if (c.y > 425) { c.alive = false; SFX.capture(); }
        }

        const p0 = this.chicks.at(0), p1 = this.chicks.at(1);
        const focusY = p0.alive ? p0.y : (((this.is2P || this.isBot) && p1.alive) ? p1.y : 999);
        if (focusY < 175) {
          const shift = 175 - focusY;
          this.chicks.forEach((c) => { if (c.alive) c.y += shift; });
          this.plats.forEach((p) => { p.y += shift; });
          if (this.eagle) {
            this.eagle.y += shift;
            if (this.eagle.y > 450) this.eagle.y = -320 - Math.random() * 180;
          }
        }
        this.updateHUD();

        while (this.plats.length > 0 && this.plats.at(0).y > 425) {
          this.plats.shift();
          if (this.plats.length > 0) {
            const topPl = this.plats.at(this.plats.length - 1);
            this.rowNum++;
            this.makeRow(topPl.y - 54, this.rowNum);
          }
        }

        if (!this.is2P && !this.isBot) {
          if (!p0.alive) {
            Core.toast('💥 আউট হয়েছেন! আবার চেষ্টা করুন');
            this.scores.splice(0, 1, 0);
            this.setupLevel(this.level);
          } else if (this.scores.at(0) >= this.targetHeight) {
            SFX.win();
            if (this.level < 15) {
              this.api.unlockLevel(this.level + 1);
              Core.toast(`🎉 Stage ${this.level} Cleared!`);
              this.setupLevel(this.level + 1);
            } else {
              cancelAnimationFrame(this.raf);
              return this.api.onWin('P1 (Chicken Sky Master - 15 Levels!)');
            }
          }
        } else if (!p0.alive && !p1.alive) {
          if (this.isOnline) { Core.toast('🐥 নতুন রাউন্ড শুরু হচ্ছে...'); this.setupLevel(this.level); }
          else {
            SFX.win(); cancelAnimationFrame(this.raf);
            return this.api.onWin(this.scores.at(0) >= this.scores.at(1) ? (this.isBot ? '🐥 You (Winner!)' : '🐥 P1 (Winner!)') : (this.isBot ? '🐓 Smart Bot' : '🐓 P2 (Winner!)'));
          }
        }

        if (this.isOnline && now - this.lastSync > 45) {
          this.lastSync = now;
          this.api.syncMove({ type: 'sync', scores: this.scores, plats: this.plats, c0: p0 });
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
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.strokeStyle = p.type === 'blocker' ? '#fde047' : '#0f172a'; ctx.lineWidth = 1.5; ctx.strokeRect(p.x, p.y, p.w, p.h);
      if (p.hasEgg) {
        ctx.font = '16px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('🥚', p.x + p.w / 2, p.y - 10);
      }
    });

    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (this.eagle && this.eagle.y > -30) {
      ctx.font = '24px sans-serif';
      ctx.fillText('🦅', this.eagle.x, this.eagle.y);
    }

    ctx.font = '28px sans-serif';
    const drawCount = (this.is2P || this.isBot) ? 2 : 1;
    for (let i = 0; i < drawCount; i++) {
      const c = this.chicks.at(i);
      if (c.alive) ctx.fillText(c.icon, c.x, c.y);
    }

    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};

