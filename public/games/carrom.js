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
          '<button class="pad-btn" style="height:52px;" onpointerdown="GameModules.carrom.nudge(0,-1)">🟡 ◀</button>' +
          '<button class="pad-btn" style="height:52px;" onpointerdown="GameModules.carrom.nudge(0,1)">🟡 ▶</button>' +
          '<button class="pad-btn" style="height:52px;" onpointerdown="GameModules.carrom.nudge(1,-1)">🔵 ◀</button>' +
          '<button class="pad-btn" style="height:52px;" onpointerdown="GameModules.carrom.nudge(1,1)">🔵 ▶</button>' +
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
  addRowPlatforms(py, rowIdx) {
    const rnd = Math.random();
    let tp = 'solid';
    if (rowIdx > 2) {
      if (rnd < 0.24) tp = 'blocker';      // লাল বিপদ সিঁড়ি (পাশে অবশ্যই নিরাপদ সিঁড়ি থাকবে)
      else if (rnd < 0.44) tp = 'fragile'; // সাদা মেঘ
      else if (rnd < 0.62) tp = 'spring';  // হলুদ স্প্রিং
      else if (rnd < 0.80) tp = 'move';    // নীল চলমান সিঁড়ি
    }
    const px = 20 + Math.random() * 214;
    this.plats.push({
      x: px, y: py, w: 74, h: 13,
      vx: tp === 'move' ? (1.6 + this.level * 0.08) : 0,
      type: tp,
      broken: false,
      hasEgg: (tp === 'solid' || tp === 'move') && Math.random() < 0.35
    });

    // যদি লাল সিঁড়ি আসে, তবে পাশে পার হওয়ার জন্য একটি নিরাপদ সবুজ সিঁড়ি যোগ হবে
    if (tp === 'blocker') {
      const safeX = px > 145 ? (18 + Math.random() * 65) : (175 + Math.random() * 65);
      this.plats.push({
        x: safeX, y: py - 14, w: 72, h: 13,
        vx: 0, type: 'solid', broken: false, hasEgg: false
      });
    }
  },
  setupLevel(lvl) {
    this.level = Math.min(15, Math.max(1, lvl));
    this.rowCount = 0;
    this.targetHeight = 320 + this.level * 95;
    this.chicks = new Array(
      { x: 115, y: 340, vy: -9.8, alive: true, worldY: 340, minWorldY: 340, bonus: 0, bodyCol: '#fde047', wingCol: '#f59e0b' },
      { x: 215, y: 340, vy: -9.8, alive: true, worldY: 340, minWorldY: 340, bonus: 0, bodyCol: '#38bdf8', wingCol: '#0284c7' }
    );
    this.plats = new Array({ x: 65, y: 382, w: 200, h: 14, vx: 0, type: 'solid', broken: false, hasEgg: false });
    for (let i = 1; i <= 11; i++) {
      this.rowCount++;
      this.addRowPlatforms(382 - i * 52, this.rowCount);
    }
    this.eagles = new Array();
    if (this.level >= 2 || this.is2P || this.isBot) {
      this.eagles.push({ x: 45, y: 110, vx: 1.9 + this.level * 0.1 });
    }
    this.updateHUD();
  },
  nudge(slot, dir) {
    if (window.isGamePaused) return;
    const c = this.chicks.at(slot);
    if (c) c.x = Math.max(20, Math.min(310, c.x + dir * 25));
  },
  updateHUD() {
    if (this.is2P || this.isBot) {
      this.api.setTurn(this.isOnline ? 'Online Chicken Jump' : (this.isBot ? 'You vs Smart Bot' : 'Chicken Jump 1v1'), '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🟡 ${this.scores.at(0)}m | 🔵 ${this.isBot ? 'Bot' : 'P2'}: ${this.scores.at(1)}m`);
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
      if (this.keys.l) myC.x = Math.max(20, myC.x - 5.0);
      if (this.keys.r) myC.x = Math.min(310, myC.x + 5.0);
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

        // Smart Competitive Bot (প্লেয়ারের কাছাকাছি থেকে সমান তালে লড়াই করবে)
        if (this.isBot) {
          const p0 = this.chicks.at(0), bot = this.chicks.at(1);
          if (bot.alive) {
            const bestPl = this.plats.find((p) => !p.broken && p.type !== 'blocker' && p.y >= bot.y - 12 && p.y <= bot.y + 110)
              || this.plats.find((p) => !p.broken && p.type !== 'blocker' && p.y < bot.y);
            if (bestPl) {
              const tx = bestPl.x + bestPl.w / 2;
              const spd = (bot.y > p0.y + 35) ? 4.4 : 2.9;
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

          for (let eIdx = this.eagles.length - 1; eIdx >= 0; eIdx--) {
            const eg = this.eagles.at(eIdx);
            if (Math.hypot(c.x - eg.x, c.y - eg.y) < 20) {
              if (c.vy > 0 && prevY < eg.y) {
                c.vy = -12.4;
                c.bonus += 80;
                SFX.goal();
                Core.spawnParticles(this.particles, eg.x, eg.y, '#fde047', 10);
                eg.y = -190; eg.x = 40 + Math.random() * 240;
              } else {
                c.alive = false;
                SFX.capture();
              }
            }
          }

          for (const p of this.plats) {
            if (p.broken) continue;

            if (p.hasEgg && Math.hypot(c.x - (p.x + p.w / 2), c.y - (p.y - 12)) < 20) {
              p.hasEgg = false;
              c.bonus += 60;
              SFX.coin();
            }

            const overlapX = (c.x + 12 > p.x) && (c.x - 12 < p.x + p.w);
            if (!overlapX) continue;

            if (p.type === 'blocker' && c.vy < 0 && prevY - 12 >= p.y + p.h && c.y - 12 <= p.y + p.h) {
              c.y = p.y + p.h + 12;
              c.vy = 2.2;
              SFX.capture();
              break;
            }

            if (c.vy > 0 && prevY + 13 <= p.y + 5 && c.y + 13 >= p.y) {
              if (p.type === 'blocker') {
                c.alive = false;
                SFX.capture();
              } else if (p.type === 'spring') {
                c.y = p.y - 13;
                c.vy = -14.2;
                SFX.goal();
              } else if (p.type === 'fragile') {
                c.y = p.y - 13;
                c.vy = -9.6;
                p.broken = true;
                SFX.click();
              } else {
                c.y = p.y - 13;
                c.vy = -9.8;
                SFX.move();
              }
              break;
            }
          }

          const realHeight = Math.max(0, Math.floor((340 - c.minWorldY + c.bonus) / 4));
          this.scores.splice(i, 1, realHeight);
          if (c.y > 425) { c.alive = false; SFX.capture(); }
        }

        // ক্যামেরা সবসময় প্লেয়ার ১ (অথবা জীবিত প্লেয়ার)-কে ফলো করবে যাতে বট স্ক্রিনের বাইরে হারিয়ে না যায়
        const p0 = this.chicks.at(0), p1 = this.chicks.at(1);
        const focusY = p0.alive ? p0.y : (((this.is2P || this.isBot) && p1.alive) ? p1.y : 999);
        if (focusY < 175) {
          const shift = 175 - focusY;
          this.chicks.forEach((c) => { if (c.alive) c.y += shift; });
          this.plats.forEach((p) => { p.y += shift; });
          this.eagles.forEach((eg) => {
            eg.y += shift;
            if (eg.y > 430) { eg.y = -110 - Math.random() * 120; eg.x = 35 + Math.random() * 250; }
          });
        }
        this.updateHUD();

        while (this.plats.length > 0 && this.plats.at(0).y > 425) {
          this.plats.shift();
          if (this.plats.length > 0) {
            const topPl = this.plats.at(this.plats.length - 1);
            this.rowCount++;
            this.addRowPlatforms(topPl.y - 52, this.rowCount);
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
              Core.toast(`🎉 Sky Stage ${this.level} Cleared!`);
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
            return this.api.onWin(this.scores.at(0) >= this.scores.at(1) ? (this.isBot ? '🟡 You (Chicken King!)' : '🟡 P1 (Chicken King!)') : (this.isBot ? '🔵 Smart Bot' : '🔵 P2 (Chicken King!)'));
          }
        }

        if (this.isOnline && now - this.lastSync > 45) {
          this.lastSync = now;
          this.api.syncMove({ type: 'sync', scores: this.scores, plats: this.plats, eagles: this.eagles, c0: p0 });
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
      ctx.strokeStyle = p.type === 'blocker' ? '#fde047' : '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
      if (p.hasEgg) {
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath(); ctx.ellipse(p.x + p.w / 2, p.y - 8, 6, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#d97706'; ctx.stroke();
      }
    });

    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '24px sans-serif';
    this.eagles.forEach((eg) => ctx.fillText('🦅', eg.x, eg.y));

    // সুন্দর কার্টুন চিকেন আঁকা (দুজনের জন্যই কিউট কাস্টম গ্রাফিক্স)
    const drawCuteChick = (c) => {
      if (!c.alive) return;
      ctx.save();
      ctx.translate(c.x, c.y);
      // লাল ঝুঁটি
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(0, -15, 5, 0, Math.PI * 2); ctx.fill();
      // শরীর
      ctx.fillStyle = c.bodyCol;
      ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.5; ctx.stroke();
      // ডানা
      ctx.fillStyle = c.wingCol;
      ctx.beginPath(); ctx.ellipse(-3, 2, 6, 4, -0.3, 0, Math.PI * 2); ctx.fill();
      // চোখ ও ঠোঁট
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(5, -3, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.moveTo(11, -2); ctx.lineTo(18, 1); ctx.lineTo(11, 4); ctx.closePath(); ctx.fill();
      ctx.restore();
    };

    if (this.is2P || this.isBot) drawCuteChick(this.chicks.at(1));
    drawCuteChick(this.chicks.at(0));

    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
