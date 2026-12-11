window.GameModules = window.GameModules || {};
window.GameModules.carrom = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.isBot = api.mode === 'offline_bot';
    this.mySlot = api.mySlot || 0;
    this.scores = new Array(0, 0);
    this.lastSync = 0;

    api.stage.innerHTML = `<canvas id="chkCanvas" width="355" height="465" style="width:100%; max-width:375px; height:auto; border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    if (api.mode === 'offline_p2') {
      api.controls.innerHTML =
        '<div style="display:grid; grid-template-columns:1fr 1fr 12px 1fr 1fr; gap:6px; align-items:center;">' +
          '<button class="pad-btn" style="height:52px; font-size:20px; border-color:#38bdf8;" onpointerdown="GameModules.carrom.p2Keys.l0=true" onpointerup="GameModules.carrom.p2Keys.l0=false" onpointerleave="GameModules.carrom.p2Keys.l0=false">🐥◀</button>' +
          '<button class="pad-btn" style="height:52px; font-size:20px; border-color:#38bdf8;" onpointerdown="GameModules.carrom.p2Keys.r0=true" onpointerup="GameModules.carrom.p2Keys.r0=false" onpointerleave="GameModules.carrom.p2Keys.r0=false">▶🐥</button>' +
          '<div style="height:36px; width:2px; background:#f59e0b; margin:0 auto;"></div>' +
          '<button class="pad-btn" style="height:52px; font-size:20px; border-color:#f43f5e;" onpointerdown="GameModules.carrom.p2Keys.l1=true" onpointerup="GameModules.carrom.p2Keys.l1=false" onpointerleave="GameModules.carrom.p2Keys.l1=false">🐓◀</button>' +
          '<button class="pad-btn" style="height:52px; font-size:20px; border-color:#f43f5e;" onpointerdown="GameModules.carrom.p2Keys.r1=true" onpointerup="GameModules.carrom.p2Keys.r1=false" onpointerleave="GameModules.carrom.p2Keys.r1=false">▶🐓</button>' +
        '</div>';
    } else {
      api.controls.innerHTML =
        '<div style="display:flex; justify-content:space-between; gap:36px; padding:0 8px;">' +
          '<button class="pad-btn" style="flex:1; height:54px; font-size:22px;" onpointerdown="GameModules.carrom.keys.l=true" onpointerup="GameModules.carrom.keys.l=false" onpointerleave="GameModules.carrom.keys.l=false">◀ LEFT</button>' +
          '<button class="pad-btn" style="flex:1; height:54px; font-size:22px;" onpointerdown="GameModules.carrom.keys.r=true" onpointerup="GameModules.carrom.keys.r=false" onpointerleave="GameModules.carrom.keys.r=false">RIGHT ▶</button>' +
        '</div>';
    }

    this.canvas = document.getElementById('chkCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.keys = { l: false, r: false };
    this.p2Keys = { l0: false, r0: false, l1: false, r1: false };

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

    this.setupSky();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  getDifficulty() {
    const topMeters = Math.max(this.scores.at(0) || 0, this.scores.at(1) || 0);
    return Math.min(10, Math.floor(topMeters / 400));
  },
  makeRow(py, rowNum) {
    const diff = this.getDifficulty();
    const rnd = Math.random();
    let tp = 'solid';
    if (rowNum > 3 && this.lastRowType !== 'blocker') {
      const redChance = Math.min(0.24, 0.10 + diff * 0.015);
      if (rnd < redChance) tp = 'blocker';
      else if (rnd < redChance + 0.22) tp = 'fragile';
      else if (rnd < redChance + 0.42) tp = 'spring';
      else if (rnd < redChance + 0.66) tp = 'move';
    } else if (rowNum > 1) {
      if (rnd < 0.25) tp = 'spring';
      else if (rnd < 0.52) tp = 'move';
    }
    this.lastRowType = tp;

    const platW = Math.max(62, 80 - diff * 1.5);
    const moveSpd = 1.4 + diff * 0.22;

    if (tp === 'blocker') {
      const redLeft = Math.random() < 0.5;
      const redX = redLeft ? 20 : (335 - platW);
      const greenX = redLeft ? (165 + Math.random() * 85) : (25 + Math.random() * 85);
      this.plats.push({ x: redX, y: py, w: platW, h: 14, vx: 0, type: 'blocker', broken: false, hasEgg: false });
      this.plats.push({ x: greenX, y: py - 4, w: platW, h: 14, vx: 0, type: 'solid', broken: false, hasEgg: Math.random() < 0.4 });
    } else {
      const px = 22 + Math.random() * (310 - platW);
      this.plats.push({
        x: px, y: py, w: platW, h: 14,
        vx: tp === 'move' ? moveSpd : 0,
        type: tp, broken: false,
        hasEgg: (tp === 'solid' || tp === 'move') && Math.random() < 0.35
      });
    }
  },
  setupSky() {
    this.rowNum = 0;
    this.lastRowType = 'solid';
    this.scores = new Array(0, 0);
    this.chicks = new Array(
      { x: 115, y: 385, vy: -10.2, alive: true, worldY: 385, minWorldY: 385, bonus: 0, icon: '🐥' },
      { x: 240, y: 385, vy: -10.2, alive: true, worldY: 385, minWorldY: 385, bonus: 0, icon: '🐓' }
    );
    this.plats = new Array({ x: 55, y: 428, w: 245, h: 15, vx: 0, type: 'solid', broken: false, hasEgg: false });
    for (let i = 1; i <= 10; i++) {
      this.rowNum++;
      this.makeRow(428 - i * 56, this.rowNum);
    }
    this.eagle = { x: 45, y: -260, vx: 1.9 };
    this.updateHUD();
  },
  updateHUD() {
    const diff = this.getDifficulty();
    if (this.isOnline) {
      this.api.setTurn('Online Endless Race', '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🐥 ${this.scores.at(0)}m | 🐓 ${this.scores.at(1)}m`);
    } else if (this.is2P) {
      this.api.setTurn('2P Split Sky Duel', '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🐥 ${this.scores.at(0)}m | 🐓 ${this.scores.at(1)}m`);
    } else if (this.isBot) {
      const botTxt = this.chicks.at(1).alive ? `${this.scores.at(1)}m` : 'Out';
      this.api.setTurn(`Danger +${diff}`, '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🐥 ${this.scores.at(0)}m • 🤖 ${botTxt}`);
    } else {
      this.api.setTurn(`Endless • Risk +${diff}`, '#d97706');
      this.api.updateScore(this.scores.at(0), 0, `Distance: ${this.scores.at(0)}m`);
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
      if (this.api.mode === 'offline_p2') {
        if (this.p2Keys.l0) this.chicks.at(0).x = Math.max(20, this.chicks.at(0).x - 5.2);
        if (this.p2Keys.r0) this.chicks.at(0).x = Math.min(335, this.chicks.at(0).x + 5.2);
        if (this.p2Keys.l1) this.chicks.at(1).x = Math.max(20, this.chicks.at(1).x - 5.2);
        if (this.p2Keys.r1) this.chicks.at(1).x = Math.min(335, this.chicks.at(1).x + 5.2);
      } else {
        const slot = this.isOnline ? this.mySlot : 0;
        const myC = this.chicks.at(slot);
        if (this.keys.l) myC.x = Math.max(20, myC.x - 5.2);
        if (this.keys.r) myC.x = Math.min(335, myC.x + 5.2);
        if (this.isOnline && this.mySlot === 1 && (this.keys.l || this.keys.r) && now - this.lastSync > 35) {
          this.lastSync = now;
          this.api.syncMove({ type: 'pos', x: Math.round(myC.x) });
        }
      }

      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        const diff = this.getDifficulty();
        this.plats.forEach((p) => {
          if (p.vx) { p.x += p.vx; if (p.x < 10 || p.x + p.w > 345) p.vx *= -1; }
        });
        if (this.eagle && diff >= 1) {
          this.eagle.x += this.eagle.vx;
          if (this.eagle.x < 24 || this.eagle.x > 331) this.eagle.vx *= -1;
        }

        if (this.isBot) {
          const bot = this.chicks.at(1);
          const botSafe = this.scores.at(1) < 1200;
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
              const botSpd = botSafe ? 5.4 : 2.9;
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
          const botProtected = this.isBot && i === 1 && this.scores.at(1) < 1200;

          if (this.eagle && diff >= 1 && Math.hypot(c.x - this.eagle.x, c.y - this.eagle.y) < 20) {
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
              } else if (p.type === 'spring') {
                c.y = p.y - 13; c.vy = -14.8; SFX.goal();
              } else if (p.type === 'fragile') {
                c.y = p.y - 13; c.vy = -10.0;
                // বট বা অনলাইনে সাদা সিঁড়ি ভাঙবে না, কেবল সোলো প্লেয়ার নিজে পা দিলে ভাঙবে
                if (!this.isOnline && !(this.isBot && i === 1)) {
                  p.broken = true;
                  SFX.click();
                } else {
                  SFX.move();
                }
              } else {
                c.y = p.y - 13; c.vy = -10.2; SFX.move();
              }
              break;
            }
          }

          this.scores.splice(i, 1, Math.max(0, Math.floor((385 - c.minWorldY + c.bonus) / 4)));
          if (c.y > 475) {
            c.alive = false;
            SFX.capture();
            if (this.isBot && i === 1) Core.toast('🤖 বট পড়ে গেছে! আপনি নিজের রেকর্ড বাড়াতে খেলতে থাকুন');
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
            if (this.eagle.y > 490) this.eagle.y = -320 - Math.random() * 180;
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

        if (this.isBot) {
          if (!p0.alive) {
            SFX.capture(); cancelAnimationFrame(this.raf);
            return this.api.onWin(`🐓 Smart Bot (আপনি: ${this.scores.at(0)}m | Bot: ${this.scores.at(1)}m)`);
          }
        } else if (!this.is2P) {
          if (!p0.alive) {
            SFX.capture(); cancelAnimationFrame(this.raf);
            return this.api.onWin(`🐥 P1 (মোট দূরত্ব: ${this.scores.at(0)}m!)`);
          }
        } else {
          if (!p0.alive || !p1.alive) {
            const resTxt = `🐥 P1: ${this.scores.at(0)}m | 🐓 P2: ${this.scores.at(1)}m`;
            if (this.isOnline) {
              Core.toast(`🏁 রাউন্ড শেষ! (${resTxt}) • নতুন রাউন্ড...`);
              this.setupSky();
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

    // Offline 2P মোডে মাঝখানে হালকা ডিভাইডার লাইন যাতে দুজন নিজ নিজ পাশে খেলতে পারে
    if (this.api.mode === 'offline_p2') {
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.35)';
      ctx.setLineDash(new Array(6, 6));
      ctx.beginPath(); ctx.moveTo(177.5, 0); ctx.lineTo(177.5, 465); ctx.stroke();
      ctx.setLineDash(new Array());
    }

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
    if (this.eagle && this.eagle.y > -30 && this.getDifficulty() >= 1) {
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
