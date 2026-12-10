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
  setupSky() {
    this.targetHeight = 600 + this.level * 180;
    this.chicks = new Array(
      { x: 115, y: 340, vy: -9.5, alive: true, maxH: 0, icon: '🐥' },
      { x: 215, y: 340, vy: -9.5, alive: true, maxH: 0, icon: '🐓' }
    );
    this.plats = new Array({ x: 75, y: 380, w: 180, h: 14, vx: 0, type: 'solid' });
    for (let i = 1; i <= 14; i++) {
      const py = 380 - i * 48;
      const tp = (this.level >= 2 && i % 4 === 0) ? 'blocker' : ((this.level >= 3 && i % 3 === 0) ? 'move' : 'solid');
      this.plats.push({ x: 24 + Math.random() * 210, y: py, w: 72, h: 14, vx: tp === 'move' ? 1.8 : 0, type: tp });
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
      if (this.keys.l) myC.x = Math.max(20, myC.x - 4.8);
      if (this.keys.r) myC.x = Math.min(310, myC.x + 4.8);
      if (this.isOnline && this.mySlot === 1 && (this.keys.l || this.keys.r) && now - this.lastSync > 35) {
        this.lastSync = now;
        this.api.syncMove({ type: 'pos', x: Math.round(myC.x) });
      }

      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        this.plats.forEach((p) => {
          if (p.vx) { p.x += p.vx; if (p.x < 10 || p.x + p.w > 320) p.vx *= -1; }
        });

        const count = this.is2P ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const c = this.chicks.at(i);
          if (!c.alive) continue;
          const prevY = c.y;
          c.vy += 0.34;
          c.y += c.vy;

          for (const p of this.plats) {
            const overlapX = (c.x + 12 > p.x) && (c.x - 12 < p.x + p.w);
            if (!overlapX) continue;

            // 1. নিচ থেকে ওয়ালে মাথা ধাক্কা খেলে ওয়াল বাধা দেবে (ভেদ করে ওপরে যাবে না)
            if (c.vy < 0 && prevY - 12 >= p.y + p.h && c.y - 12 <= p.y + p.h) {
              c.y = p.y + p.h + 12;
              c.vy = 2.2;
              SFX.capture();
              Core.spawnParticles(this.particles, c.x, p.y + p.h, '#ef4444', 8);
              break;
            }
            // 2. ওপর থেকে ওয়ালের ওপর পা পড়লে
            if (c.vy > 0 && prevY + 13 <= p.y + 4 && c.y + 13 >= p.y) {
              if (p.type === 'blocker') {
                // লাল কাঁটাযুক্ত ওয়ালে পা দিলে আউট
                c.alive = false;
                SFX.capture();
                Core.spawnParticles(this.particles, c.x, p.y, '#ef4444', 18);
              } else {
                c.y = p.y - 13;
                c.vy = -9.8;
                SFX.move();
                Core.spawnParticles(this.particles, c.x, p.y, '#ffffff', 8);
              }
              break;
            }
          }

          if (c.y > 425) { c.alive = false; SFX.capture(); }
        }

        const leadY = Math.min(this.chicks.at(0).y, this.is2P ? this.chicks.at(1).y : 999);
        if (leadY < 165) {
          const shift = 165 - leadY;
          this.chicks.forEach((c) => { if (c.alive) { c.y += shift; c.maxH += shift; } });
          this.plats.forEach((p) => { p.y += shift; });
          for (let i = 0; i < count; i++) this.scores.splice(i, 1, Math.floor(this.chicks.at(i).maxH / 4));
          this.updateHUD();
        }

        while (this.plats.length > 0 && this.plats.at(0).y > 425) {
          this.plats.shift();
          const topY = this.plats.at(this.plats.length - 1).y;
          const rnd = Math.random();
          const tp = rnd < 0.22 ? 'blocker' : (rnd < 0.45 ? 'move' : 'solid');
          this.plats.push({ x: 24 + Math.random() * 210, y: topY - 48, w: 72, h: 14, vx: tp === 'move' ? 1.9 : 0, type: tp });
        }

        if (!this.is2P) {
          if (!this.chicks.at(0).alive) {
            Core.toast('🧱 ওয়ালে ধাক্কা বা নিচে পড়ে গেছে! আবার চেষ্টা করুন');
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
          this.api.syncMove({ type: 'sync', scores: this.scores, plats: this.plats, c0: this.chicks.at(0) });
        }
      }
    }

    const ctx = this.ctx;
    const sky = ctx.createLinearGradient(0, 0, 0, 415);
    sky.addColorStop(0, '#0284c7'); sky.addColorStop(1, '#bae6fd');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 330, 415);

    this.plats.forEach((p) => {
      ctx.fillStyle = p.type === 'blocker' ? '#dc2626' : (p.type === 'move' ? '#38bdf8' : '#10b981');
      ctx.beginPath(); ctx.roundRect(p.x, p.y, p.w, p.h, 5); ctx.fill();
      ctx.strokeStyle = p.type === 'blocker' ? '#fde047' : '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke();
    });

    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '26px sans-serif';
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
