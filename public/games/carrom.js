window.GameModules = window.GameModules || {};
window.GameModules.carrom = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.isPass2P = api.mode === 'offline_p2';
    this.isBot = api.mode === 'offline_bot';
    this.mySlot = api.mySlot || 0;
    this.p2Turn = 0;
    this.p2Names = new Array('Saikat', 'Bijoy');
    this.scores = new Array(0, 0);
    this.lastSync = 0;

    api.stage.innerHTML = `<canvas id="chkCanvas" width="355" height="465" style="width:100%; max-width:375px; height:auto; border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    api.controls.innerHTML =
      '<div style="display:flex; justify-content:space-between; gap:24px; padding:0 6px;">' +
        '<button class="pad-btn" style="flex:1; height:58px; font-size:22px;" onpointerdown="GameModules.carrom.keys.l=true" onpointerup="GameModules.carrom.keys.l=false" onpointerleave="GameModules.carrom.keys.l=false" onpointercancel="GameModules.carrom.keys.l=false">◀ LEFT</button>' +
        '<button class="pad-btn" style="flex:1; height:58px; font-size:22px;" onpointerdown="GameModules.carrom.keys.r=true" onpointerup="GameModules.carrom.keys.r=false" onpointerleave="GameModules.carrom.keys.r=false" onpointercancel="GameModules.carrom.keys.r=false">RIGHT ▶</button>' +
      '</div>';

    this.canvas = document.getElementById('chkCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.keys = { l: false, r: false };

    const handleTouch = (e) => {
      e.preventDefault();
      if (window.isGamePaused) return;
      const r = this.canvas.getBoundingClientRect();
      const t = e.touches ? e.touches.item(0) : e;
      const x = (t.clientX - r.left) * (355 / r.width);
      const activeIdx = this.isPass2P ? this.p2Turn : (this.isOnline ? this.mySlot : 0);
      this.chicks.at(activeIdx).x = Math.max(20, Math.min(335, x));
      if (this.isOnline && this.mySlot === 1 && performance.now() - this.lastSync > 30) {
        this.lastSync = performance.now();
        this.api.syncMove({ type: 'pos', x: Math.round(this.chicks.at(1).x) });
      }
    };

    this.canvas.addEventListener('touchstart', handleTouch, { passive: false });
    this.canvas.addEventListener('touchmove', handleTouch, { passive: false });
    this.canvas.addEventListener('pointermove', (e) => { if (e.buttons === 1) handleTouch(e); });

    this.setupSky(true);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  getDifficulty() {
    const curScore = this.isPass2P ? this.scores.at(this.p2Turn) : Math.max(this.scores.at(0) || 0, this.scores.at(1) || 0);
    return Math.min(10, Math.floor(curScore / 400));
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
  setupSky(resetAll = true) {
    this.rowNum = 0;
    this.lastRowType = 'solid';
    if (resetAll) {
      this.p2Turn = 0;
      this.scores = new Array(0, 0);
    } else {
      this.scores.splice(this.p2Turn, 1, 0);
    }
    this.chicks = new Array(
      { x: 177.5, y: 360, vy: -10.5, alive: true, worldY: 360, minWorldY: 360, bonus: 0, icon: '🐥' },
      { x: 177.5, y: 360, vy: -10.5, alive: true, worldY: 360, minWorldY: 360, bonus: 0, icon: '🐥' }
    );
    if (this.isOnline || this.isBot) {
      this.chicks.at(0).x = 115;
      this.chicks.at(1).x = 240;
      this.chicks.at(1).icon = '🐓';
    }
    this.plats = new Array({ x: 35, y: 415, w: 285, h: 15, vx: 0, type: 'solid', broken: false, hasEgg: false });
    for (let i = 1; i <= 10; i++) {
      this.rowNum++;
      this.makeRow(415 - i * 54, this.rowNum);
    }
    this.eagle = { x: 45, y: -260, vx: 1.9 };
    this.updateHUD();
  },
  updateHUD() {
    const diff = this.getDifficulty();
    if (this.isOnline) {
      this.api.setTurn(this.mySlot === 0 ? 'Online Race (🐥 P1)' : 'Online Race (🐓 P2)', '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🐥 ${this.scores.at(0)}m | 🐓 ${this.scores.at(1)}m`);
    } else if (this.isPass2P) {
      const icon = this.p2Turn === 0 ? '🐥' : '🐓';
      const curName = this.p2Names.at(this.p2Turn);
      this.api.setTurn(`${icon} ${curName}'s Turn`, this.p2Turn === 0 ? '#059669' : '#2563eb');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `Saikat: ${this.scores.at(0)}m | Bijoy: ${this.scores.at(1)}m`);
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
    if (st.type === 'pos' && this.mySlot === 0) {
      this.chicks.at(1).x = st.x;
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (Array.isArray(st.scores)) this.scores = st.scores;
      if (Array.isArray(st.plats)) this.plats = st.plats;
      if (st.c0) Object.assign(this.chicks.at(0), st.c0);
      if (st.c1) {
        const myX = this.chicks.at(1).x;
        Object.assign(this.chicks.at(1), st.c1);
        if (this.keys.l || this.keys.r) this.chicks.at(1).x = myX;
      }
      if (st.eagle) Object.assign(this.eagle, st.eagle);
      this.updateHUD();
    }
  },
  loop() {
    if (!this.canvas) return;
    const now = performance.now();
    if (!window.isGamePaused) {
      const activeSlot = this.isPass2P ? this.p2Turn : (this.isOnline ? this.mySlot : 0);
      const myC = this.chicks.at(activeSlot);
      if (this.keys.l) myC.x = Math.max(20, myC.x - 5.4);
      if (this.keys.r) myC.x = Math.min(335, myC.x + 5.4);
      if (this.isOnline && this.mySlot === 1 && (this.keys.l || this.keys.r) && now - this.lastSync > 30) {
        this.lastSync = now;
        this.api.syncMove({ type: 'pos', x: Math.round(myC.x) });
      }

      if (this.isOnline && window.onlineAutoBot && this.mySlot === 1) {
        const bot = this.chicks.at(1);
        const safePlats = this.plats.filter((p) => !p.broken && p.type !== 'blocker');
        const targetPl = safePlats.filter((p) => p.y >= bot.y - 40 && p.y <= bot.y + 130)
          .sort((a, b) => Math.abs((a.x + a.w / 2) - bot.x) - Math.abs((b.x + b.w / 2) - bot.x)).at(0);
        if (targetPl) {
          const tx = targetPl.x + targetPl.w / 2;
          bot.x += Math.sign(tx - bot.x) * Math.min(4.8, Math.abs(tx - bot.x));
          if (now - this.lastSync > 40) {
            this.lastSync = now;
            this.api.syncMove({ type: 'pos', x: Math.round(bot.x) });
          }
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

        if (this.isBot || (this.isOnline && window.onlineAutoBot && this.mySlot === 0)) {
          const botIdx = this.isBot ? 1 : 0;
          const bot = this.chicks.at(botIdx);
          const botSafe = this.isBot && this.scores.at(1) < 1200;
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
              const botSpd = botSafe ? 5.4 : 3.2;
              bot.x += Math.sign(tx - bot.x) * Math.min(botSpd, Math.abs(tx - bot.x));
            }
            if (botSafe && bot.y > 440) {
              const rescue = safePlats.sort((a, b) => b.y - a.y).at(0);
              if (rescue) { bot.x = rescue.x + rescue.w / 2; bot.y = rescue.y - 14; bot.vy = -10.5; }
            }
          }
        }
        const activeIndices = new Array();
        if (this.isPass2P) {
          activeIndices.push(this.p2Turn);
        } else if (this.isOnline || this.isBot) {
          activeIndices.push(0, 1);
        } else {
          activeIndices.push(0);
        }

        for (const i of activeIndices) {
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

          this.scores.splice(i, 1, Math.max(0, Math.floor((360 - c.minWorldY + c.bonus) / 4)));
          if (c.y > 475) {
            c.alive = false;
            SFX.capture();
            if (this.isBot && i === 1) Core.toast('🤖 বট পড়ে গেছে! আপনি নিজের রেকর্ড বাড়াতে খেলতে থাকুন');
          }
        }

        const p0 = this.chicks.at(0), p1 = this.chicks.at(1);
        const focusChick = this.isPass2P ? this.chicks.at(this.p2Turn) : (p0.alive ? p0 : ((this.isOnline && p1.alive) ? p1 : null));
        if (focusChick && focusChick.alive && focusChick.y < 195) {
          const shift = 195 - focusChick.y;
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

        if (this.isPass2P) {
          const curChick = this.chicks.at(this.p2Turn);
          if (!curChick.alive) {
            if (this.p2Turn === 0) {
              this.p2Turn = 1;
              Core.toast(`🐥 Saikat: ${this.scores.at(0)}m! এবার Bijoy 🐓-এর পালা!`);
              this.setupSky(false);
            } else {
              SFX.win(); cancelAnimationFrame(this.raf);
              const s0 = this.scores.at(0), s1 = this.scores.at(1);
              const resTxt = `Saikat: ${s0}m | Bijoy: ${s1}m`;
              if (s0 > s1) return this.api.onWin(`🐥 Saikat জয়ী! (${resTxt})`);
              if (s1 > s0) return this.api.onWin(`🐓 Bijoy জয়ী! (${resTxt})`);
              return this.api.onWin(`🤝 ড্র! (${resTxt})`);
            }
          }
        } else if (this.isBot) {
          if (!p0.alive) {
            SFX.capture(); cancelAnimationFrame(this.raf);
            return this.api.onWin(`🐓 Smart Bot (আপনি: ${this.scores.at(0)}m | Bot: ${this.scores.at(1)}m)`);
          }
        } else if (!this.isOnline) {
          if (!p0.alive) {
            SFX.capture(); cancelAnimationFrame(this.raf);
            return this.api.onWin(`🐥 P1 (মোট দূরত্ব: ${this.scores.at(0)}m!)`);
          }
        } else {
          if (!p0.alive && !p1.alive) {
            const resTxt = `🐥 P1: ${this.scores.at(0)}m | 🐓 P2: ${this.scores.at(1)}m`;
            Core.toast(`🏁 রাউন্ড শেষ! (${resTxt}) • নতুন রাউন্ড...`);
            this.setupSky(true);
          }
        }

        if (this.isOnline && now - this.lastSync > 35) {
          this.lastSync = now;
          this.api.syncMove({ type: 'sync', scores: this.scores, plats: this.plats, c0: p0, c1: p1, eagle: this.eagle });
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
    if (this.eagle && this.eagle.y > -30 && this.getDifficulty() >= 1) {
      ctx.font = '24px sans-serif';
      ctx.fillText('🦅', this.eagle.x, this.eagle.y);
    }

    ctx.save();
    ctx.fillStyle = '#000000';
    ctx.font = '28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const drawIndices = new Array();
    if (this.isPass2P) {
      drawIndices.push(this.p2Turn);
    } else if (this.isOnline || this.isBot) {
      drawIndices.push(0, 1);
    } else {
      drawIndices.push(0);
    }
    for (const i of drawIndices) {
      const c = this.chicks.at(i);
      if (c && c.alive) ctx.fillText(c.icon, c.x, c.y);
    }
    ctx.restore();

    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
