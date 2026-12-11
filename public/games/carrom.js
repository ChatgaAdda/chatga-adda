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

    api.stage.innerHTML = `<canvas id="chkCanvas" width="355" height="465" style="width:100%; max-width:375px; height:auto; border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    if (api.mode === 'offline_p2') {
      api.controls.innerHTML = '<div style="text-align:center; color:#fde047; font-size:12.5px; font-weight:800;">🐥 বাম পাশে আঙুল ছুঁয়ে P1 • ডান পাশে আঙুল ছুঁয়ে P2 🐓 (শেষ পর্যন্ত টিকে থাকুন!)</div>';
    } else {
      api.controls.innerHTML =
        '<div style="display:flex; justify-content:center; gap:8px; max-width:260px; margin:0 auto;">' +
          '<button class="pad-btn" style="flex:1; height:52px; font-size:20px;" onpointerdown="GameModules.carrom.keys.l=true" onpointerup="GameModules.carrom.keys.l=false" onpointerleave="GameModules.carrom.keys.l=false">◀ LEFT</button>' +
          '<button class="pad-btn" style="flex:1; height:52px; font-size:20px;" onpointerdown="GameModules.carrom.keys.r=true" onpointerup="GameModules.carrom.keys.r=false" onpointerleave="GameModules.carrom.keys.r=false">RIGHT ▶</button>' +
        '</div>';
    }

    this.canvas = document.getElementById('chkCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.keys = { l: false, r: false };

    const handleTouch = (e) => {
      e.preventDefault();
      if (window.isGamePaused) return;
      const r = this.canvas.getBoundingClientRect();
      const touches = e.touches ? Array.from(e.touches) : new Array(e);
      touches.forEach((t) => {
        const x = (t.clientX - r.left) * (355 / r.width);
        if (api.mode === 'offline_p2') {
          const slot = x < 177.5 ? 0 : 1;
          this.chicks.at(slot).x = Math.max(20, Math.min(335, x));
        } else {
          const slot = this.isOnline ? this.mySlot : 0;
          this.chicks.at(slot).x = Math.max(20, Math.min(335, x));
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
    if (rowNum > 3 && this.lastRowType !== 'blocker') {
      if (rnd < 0.12) tp = 'blocker';
      else if (rnd < 0.32) tp = 'fragile';
      else if (rnd < 0.52) tp = 'spring';
      else if (rnd < 0.72) tp = 'move';
    } else if (rowNum > 1) {
      if (rnd < 0.25) tp = 'spring';
      else if (rnd < 0.50) tp = 'move';
    }
    this.lastRowType = tp;

    if (tp === 'blocker') {
      const redLeft = Math.random() < 0.5;
      const redX = redLeft ? 20 : 258;
      const greenX = redLeft ? (160 + Math.random() * 90) : (25 + Math.random() * 90);
      this.plats.push({ x: redX, y: py, w: 76, h: 14, vx: 0, type: 'blocker', broken: false, hasEgg: false });
      this.plats.push({ x: greenX, y: py - 4, w: 78, h: 14, vx: 0, type: 'solid', broken: false, hasEgg: Math.random() < 0.4 });
    } else {
      const px = 22 + Math.random() * 235;
      this.plats.push({
        x: px, y: py, w: 78, h: 14,
        vx: tp === 'move' ? (1.4 + this.level * 0.08) : 0,
        type: tp, broken: false,
        hasEgg: (tp === 'solid' || tp === 'move') && Math.random() < 0.35
      });
    }
  },
  setupLevel(lvl) {
    this.level = Math.min(15, Math.max(1, lvl));
    this.rowNum = 0;
    this.lastRowType = 'solid';
    // Level 1 = 1000m, Level 2 = 1400m, Level 3 = 1800m ...
    this.targetHeight = 600 + this.level * 400;
    this.scores = new Array(0, 0);
    this.chicks = new Array(
      { x: 125, y: 385, vy: -10.2, alive: true, worldY: 385, minWorldY: 385, bonus: 0, icon: '🐥' },
      { x: 230, y: 385, vy: -10.2, alive: true, worldY: 385, minWorldY: 385, bonus: 0, icon: '🐓' }
    );
    this.plats = new Array({ x: 65, y: 428, w: 225, h: 15, vx: 0, type: 'solid', broken: false, hasEgg: false });
    for (let i = 1; i <= 10; i++) {
      this.rowNum++;
      this.makeRow(428 - i * 56, this.rowNum);
    }
    this.eagle = (this.level >= 5 || this.is2P) ? { x: 45, y: -180, vx: 1.8 } : null;
    this.updateHUD();
  },
  updateHUD() {
    if (this.isOnline) {
      this.api.setTurn('Online Survival Race', '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🐥 ${this.scores.at(0)}m | 🐓 ${this.scores.at(1)}m`);
    } else if (this.is2P) {
      this.api.setTurn('Survival 1v1', '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🐥 ${this.scores.at(0)}m | 🐓 ${this.scores.at(1)}m`);
    } else if (this.isBot) {
      const botTxt = this.chicks.at(1).alive ? `${this.scores.at(1)}m` : 'Out';
      this.api.setTurn(`Lvl ${this.level}/15 • Goal ${this.targetHeight}m`, '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🐥 ${this.scores.at(0)}/${this.targetHeight}m • 🤖 ${botTxt}`);
    } else {
      this.api.setTurn(`Lvl ${this.level}/15 • Goal ${this.targetHeight}m`, '#d97706');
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
  advanceLevel() {
    SFX.win();
    if (this.level < 15) {
      this.api.unlockLevel(this.level + 1);
      Core.toast(`🎉 Level ${this.level} (${this.targetHeight}m) সম্পন্ন! শুরু হচ্ছে Level ${this.level + 1}...`);
      this.setupLevel(this.level + 1);
    } else {
      cancelAnimationFrame(this.raf);
      this.api.onWin(`🐥 P1 (${this.scores.at(0)}m - Chicken Sky Master!)`);
    }
  },
  loop() {
    if (!this.canvas) return;
    const now = performance.now();
    if (!window.isGamePaused) {
      const slot = this.isOnline ? this.mySlot : 0;
      const myC = this.chicks.at(slot);
      if (this.keys.l) myC.x = Math.max(20, myC.x - 5.2);
      if (this.keys.r) myC.x = Math.min(335, myC.x + 5.2);
      if (this.isOnline && this.mySlot === 1 && (this.keys.l || this.keys.r) && now - this.lastSync > 35) {
        this.lastSync = now;
        this.api.syncMove({ type: 'pos', x: Math.round(myC.x) });
      }

      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        this.plats.forEach((p) => {
          if (p.vx) { p.x += p.vx; if (p.x < 10 || p.x + p.w > 345) p.vx *= -1; }
        });
        if (this.eagle) {
          this.eagle.x += this.eagle.vx;
          if (this.eagle.x < 24 || this.eagle.x > 331) this.eagle.vx *= -1;
        }

        if (this.isBot) {
          const bot = this.chicks.at(1);
          const botSafe = this.scores.at(1) < 900;
          if (bot.alive) {
            const safePlats = this.plats.filter((p) => !p.broken && p.type !== 'blocker');
            let targetPl = null;
            if (bot.vy > 0) {
              targetPl = safePlats.filter((p) => p.y >= bot.y + 8 && p.y <= bot.y + 135)
                .sort((a, b) => Math.abs((a.x + a.w / 2) - bot.x) - Math.abs((b.x + b.w / 2) - bot.x)).at(0);
            }
            if (!targetPl) {
              targetPl = safePlats.filter((p) => p.y < bot.y && p.y >= bot.y - 130)
                .sort((a, b) => b.y - a.y).at(0);
            }
            if (targetPl) {
              const tx = targetPl.x + targetPl.w / 2;
              const botSpd = botSafe ? 5.4 : 2.8;
              bot.x += Math.sign(tx - bot.x) * Math.min(botSpd, Math.abs(tx - bot.x));
            }
            if (botSafe && bot.y > 440) {
              const rescue = safePlats.sort((a, b) => b.y - a.y).at(0);
              if (rescue) { bot.x = rescue.x + rescue.w / 2; bot.y = rescue.y - 14; bot.vy = -10.5; }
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
          const botProtected = this.isBot && i === 1 && this.scores.at(1) < 900;

          if (this.eagle && Math.hypot(c.x - this.eagle.x, c.y - this.eagle.y) < 20) {
            if (c.vy > 0 && prevY < this.eagle.y) {
              c.vy = -12.8; c.bonus += 100; SFX.goal();
              this.eagle.y = -340;
            } else if (!botProtected) {
              c.alive = false; SFX.capture();
            }
          }

          for (const p of this.plats) {
            if (p.broken) continue;
            if (p.hasEgg && Math.hypot(c.x - (p.x + p.w / 2), c.y - (p.y - 12)) < 20) {
              p.hasEgg = false; c.bonus += 80; SFX.coin();
            }
            const overlapX = (c.x + 12 > p.x) && (c.x - 12 < p.x + p.w);
            if (!overlapX) continue;

            if (p.type === 'blocker' && c.vy < 0 && prevY - 12 >= p.y + p.h && c.y - 12 <= p.y + p.h) {
              c.y = p.y + p.h + 12; c.vy = 2.2; SFX.capture(); break;
            }
            if (c.vy > 0 && prevY + 13 <= p.y + 5 && c.y + 13 >= p.y) {
              if (p.type === 'blocker') {
                if (!botProtected) { c.alive = false; SFX.capture(); }
              } else if (p.type === 'spring') { c.y = p.y - 13; c.vy = -14.8; SFX.goal(); }
              else if (p.type === 'fragile') { c.y = p.y - 13; c.vy = -10.0; p.broken = true; SFX.click(); }
              else { c.y = p.y - 13; c.vy = -10.2; SFX.move(); }
              break;
            }
          }

          this.scores.splice(i, 1, Math.max(0, Math.floor((385 - c.minWorldY + c.bonus) / 4)));
          if (c.y > 475) {
            c.alive = false;
            SFX.capture();
            if (this.isBot && i === 1) Core.toast('🤖 বট নিচে পড়ে গেছে! আপনি লেভেল শেষ করতে খেলতে থাকুন');
          }
        }

        const p0 = this.chicks.at(0), p1 = this.chicks.at(1);
        const focusY = p0.alive ? p0.y : ((this.is2P && p1.alive) ? p1.y : 999);
        if (focusY < 195) {
          const shift = 195 - focusY;
          this.chicks.forEach((c) => { if (c.alive) c.y += shift; });
          this.plats.forEach((p) => { p.y += shift; });
          if (this.eagle) {
            this.eagle.y += shift;
            if (this.eagle.y > 490) this.eagle.y = -340 - Math.random() * 180;
          }
        }
        this.updateHUD();

        while (this.plats.length > 0 && this.plats.at(0).y > 475) {
          this.plats.shift();
          if (this.plats.length > 0) {
            const topPl = this.plats.at(this.plats.length - 1);
            this.rowNum++;
            this.makeRow(topPl.y - 56, this.rowNum);
          }
        }

        // বট, সোলো ও Friendly Offline/Online 2P এর ফাইনাল রুল
        if (this.isBot) {
          if (!p0.alive) {
            SFX.capture(); cancelAnimationFrame(this.raf);
            return this.api.onWin(`🐓 Smart Bot (You: ${this.scores.at(0)}m | Bot: ${this.scores.at(1)}m)`);
          }
          if (this.scores.at(0) >= this.targetHeight) return this.advanceLevel();
        } else if (!this.is2P) {
          if (!p0.alive) {
            Core.toast(`💥 ${this.scores.at(0)}m-এ আউট হয়েছেন! আবার চেষ্টা করুন`);
            this.setupLevel(this.level);
          } else if (this.scores.at(0) >= this.targetHeight) return this.advanceLevel();
        } else {
          // Friendly Offline 2P & Online 1v1: যতক্ষণ না একজন নিচে পড়ে, ততক্ষণ খেলা চলতেই থাকবে
          if (!p0.alive || !p1.alive) {
            const resTxt = `🐥 P1: ${this.scores.at(0)}m | 🐓 P2: ${this.scores.at(1)}m`;
            if (this.isOnline) {
              Core.toast(`🏁 রাউন্ড শেষ! (${resTxt}) • নতুন রাউন্ড...`);
              this.setupLevel(this.level);
            } else {
              SFX.win(); cancelAnimationFrame(this.raf);
              const winName = p0.alive ? `🐥 P1 জয়ী! (${resTxt})` : `🐓 P2 জয়ী! (${resTxt})`;
              return this.api.onWin(winName);
            }
          }
        }

        if (this.isOnline && now - this.lastSync > 45) {
          this.lastSync = now;
          this.api.syncMove({ type: 'sync', scores: this.scores, plats: this.plats, c0: p0 });
        }
      }
    }

    const ctx = this.ctx;
    const sky = ctx.createLinearGradient(0, 0, 0, 465);
    sky.addColorStop(0, '#0284c7'); sky.addColorStop(1, '#bae6fd');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 355, 465);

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
