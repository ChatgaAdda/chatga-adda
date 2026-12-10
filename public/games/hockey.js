window.GameModules = window.GameModules || {};
window.GameModules.hockey = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.isBot = !this.is2P;
    this.mySlot = api.mySlot || 0;
    this.flipView = this.isOnline && this.mySlot === 1;
    this.scores = new Array(0, 0);
    this.lastSync = 0;

    api.stage.innerHTML = `<canvas id="nhCanvas" width="320" height="430" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    api.controls.innerHTML = '<div style="text-align:center; color:#fde047; font-size:12.5px; font-weight:800;">🏒 আঙুল দিয়ে স্ট্রাইকার সরিয়ে ১০ গোল করুন!</div>';

    this.canvas = document.getElementById('nhCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.paddles = new Array(
      { x: 160, y: 365, vx: 0, vy: 0, r: 24, col: '#38bdf8' },
      { x: 160, y: 85, vx: 0, vy: 0, r: 24, col: '#f43f5e' }
    );
    this.botSideTicks = 0;
    this.botPatrolDir = 1;
    this.resetPuck(0);

    const handleTouch = (e) => {
      e.preventDefault();
      if (window.isGamePaused) return;
      const rect = this.canvas.getBoundingClientRect();
      const touches = e.touches ? Array.from(e.touches) : new Array(e);
      touches.forEach((t) => {
        let tx = (t.clientX - rect.left) * (320 / rect.width);
        let ty = (t.clientY - rect.top) * (430 / rect.height);
        if (this.flipView) { tx = 320 - tx; ty = 430 - ty; }

        if (api.mode === 'offline_p2') {
          const idx = ty > 215 ? 0 : 1;
          const p = this.paddles.at(idx);
          const nx = Math.max(32, Math.min(288, tx));
          const ny = idx === 0 ? Math.max(242, Math.min(400, ty)) : Math.max(30, Math.min(188, ty));
          p.vx = nx - p.x; p.vy = ny - p.y; p.x = nx; p.y = ny;
        } else {
          const slot = this.isOnline ? this.mySlot : 0;
          const p = this.paddles.at(slot);
          const nx = Math.max(32, Math.min(288, tx));
          const ny = slot === 0 ? Math.max(242, Math.min(400, ty)) : Math.max(30, Math.min(188, ty));
          p.vx = nx - p.x; p.vy = ny - p.y; p.x = nx; p.y = ny;
          if (this.isOnline && this.mySlot === 1 && performance.now() - this.lastSync > 35) {
            this.lastSync = performance.now();
            this.api.syncMove({ type: 'p2', x: Math.round(p.x), y: Math.round(p.y) });
          }
        }
      });
    };

    this.canvas.addEventListener('touchstart', handleTouch, { passive: false });
    this.canvas.addEventListener('touchmove', handleTouch, { passive: false });
    this.canvas.addEventListener('pointermove', (e) => { if (e.buttons === 1) handleTouch(e); });

    this.updateHUD();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  resetPuck(dir) {
    this.botSideTicks = 0;
    this.puck = { x: 160, y: 215, vx: (Math.random() - 0.5) * 4, vy: dir === 0 ? 4.2 : -4.2, r: 14 };
  },
  updateHUD() {
    this.api.setTurn(this.isOnline ? 'Online Air Hockey' : 'First to 10 Goals!', '#0284c7');
    this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'p2' && this.mySlot === 0) {
      const p2 = this.paddles.at(1);
      p2.vx = st.x - p2.x; p2.vy = st.y - p2.y; p2.x = st.x; p2.y = st.y;
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (st.puck) Object.assign(this.puck, st.puck);
      if (st.p0) { this.paddles.at(0).x = st.p0.x; this.paddles.at(0).y = st.p0.y; }
      if (Array.isArray(st.scores)) this.scores = st.scores;
      this.updateHUD();
    }
  },
  loop() {
    if (!this.canvas) return;
    const now = performance.now();
    if (!window.isGamePaused) {
      if (this.isBot) {
        const bot = this.paddles.at(1), pk = this.puck;
        let tx = 160, ty = 98;

        if (pk.y < 212) {
          this.botSideTicks++;
          // বল সাইডে বা বটের পেছনে আটকে গেলে বট সরে গিয়ে বলকে মাঝখানে ও নিচে মারবে
          if (pk.x < 48 || pk.x > 272 || pk.y <= bot.y + 6) {
            tx = 160;
            ty = Math.max(36, pk.y - 34);
          } else {
            // আক্রমণাত্মক শট নেওয়ার জন্য বলের পেছনে গিয়ে নিচে নামবে
            tx = pk.x + (pk.x < 160 ? -6 : 6);
            ty = Math.min(185, pk.y + 10);
          }
          // ১.৫ সেকেন্ডের বেশি বটের কোর্টে বল থাকলে অটোমেটিক নিচে ক্লিয়ার করবে
          if (this.botSideTicks > 90) {
            pk.vx = (160 - pk.x) * 0.08;
            pk.vy = 6.5;
            this.botSideTicks = 0;
          }
        } else {
          // বল প্লেয়ারের কোর্টে থাকলে বট কখনো গোলপোস্টের মাঝখানে স্থির বসে থাকবে না, ডানে-বামে ঘুরবে
          this.botSideTicks = 0;
          if (bot.x > 235) this.botPatrolDir = -1;
          if (bot.x < 85) this.botPatrolDir = 1;
          tx = bot.x + this.botPatrolDir * 3.2;
          ty = 96 + Math.sin(now * 0.005) * 14;
        }

        const bx = Math.max(36, Math.min(284, bot.x + Math.sign(tx - bot.x) * Math.min(4.8, Math.abs(tx - bot.x))));
        const by = Math.max(36, Math.min(186, bot.y + Math.sign(ty - bot.y) * Math.min(4.8, Math.abs(ty - bot.y))));
        bot.vx = bx - bot.x; bot.vy = by - bot.y; bot.x = bx; bot.y = by;
      }

      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        const pk = this.puck;
        pk.x += pk.vx; pk.y += pk.vy;
        pk.vx *= 0.995; pk.vy *= 0.995;

        // বল স্লো হয়ে গেলে বা সাইডে চেপে গেলে মাঝখানে ধাক্কা দেবে
        if (Math.hypot(pk.vx, pk.vy) < 2.2) {
          pk.vx += (160 - pk.x) * 0.04;
          pk.vy += (pk.vy >= 0 ? 1.5 : -1.5);
        }

        if (pk.x < 24) { pk.x = 26; pk.vx = Math.max(3.2, Math.abs(pk.vx)); SFX.click(); }
        if (pk.x > 296) { pk.x = 294; pk.vx = -Math.max(3.2, Math.abs(pk.vx)); SFX.click(); }

        const inGoalX = pk.x > 105 && pk.x < 215;
        if (pk.y < 20) {
          if (inGoalX) {
            SFX.goal(); Core.spawnParticles(this.particles, pk.x, 24, '#38bdf8', 24);
            this.scores.splice(0, 1, this.scores.at(0) + 1); this.updateHUD();
            if (!this.isOnline && this.scores.at(0) >= 10) { cancelAnimationFrame(this.raf); return this.api.onWin('🔵 P1 (Air Hockey Champion!)'); }
            this.resetPuck(1);
          } else { pk.y = 22; pk.vy = Math.max(3.5, Math.abs(pk.vy)); SFX.click(); }
        } else if (pk.y > 410) {
          if (inGoalX) {
            SFX.goal(); Core.spawnParticles(this.particles, pk.x, 406, '#f43f5e', 24);
            this.scores.splice(1, 1, this.scores.at(1) + 1); this.updateHUD();
            if (!this.isOnline && this.scores.at(1) >= 10) { cancelAnimationFrame(this.raf); return this.api.onWin(this.isBot ? 'Bot AI' : '🔴 P2 (Air Hockey Champion!)'); }
            this.resetPuck(0);
          } else { pk.y = 408; pk.vy = -Math.max(3.5, Math.abs(pk.vy)); SFX.click(); }
        }

        this.paddles.forEach((pd) => {
          const dx = pk.x - pd.x, dy = pk.y - pd.y, dist = Math.hypot(dx, dy), minD = pk.r + pd.r;
          if (dist < minD && dist > 0) {
            const nx = dx / dist, ny = dy / dist;
            pk.x = pd.x + nx * (minD + 2); pk.y = pd.y + ny * (minD + 2);
            pk.vx = Math.max(-10, Math.min(10, nx * 7.2 + pd.vx * 0.55));
            pk.vy = Math.max(-10, Math.min(10, ny * 7.2 + pd.vy * 0.55));
            SFX.move();
          }
        });

        if (this.isOnline && now - this.lastSync > 35) {
          this.lastSync = now;
          this.api.syncMove({ type: 'sync', scores: this.scores, puck: { x: Math.round(pk.x), y: Math.round(pk.y), vx: pk.vx, vy: pk.vy }, p0: { x: Math.round(this.paddles.at(0).x), y: Math.round(this.paddles.at(0).y) } });
        }
      }
    }

    const ctx = this.ctx;
    ctx.save();
    if (this.flipView) { ctx.translate(320, 430); ctx.rotate(Math.PI); }
    ctx.fillStyle = '#04130f'; ctx.fillRect(0, 0, 320, 430);
    ctx.strokeStyle = '#10b981'; ctx.lineWidth = 4; ctx.strokeRect(8, 8, 304, 414);
    ctx.strokeStyle = 'rgba(253,224,71,0.3)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(8, 215); ctx.lineTo(312, 215); ctx.stroke();
    ctx.beginPath(); ctx.arc(160, 215, 42, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#090d16'; ctx.fillRect(105, 4, 110, 10); ctx.fillRect(105, 416, 110, 10);

    this.paddles.forEach((pd) => {
      ctx.fillStyle = pd.col; ctx.beginPath(); ctx.arc(pd.x, pd.y, pd.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();
    });
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(this.puck.x, this.puck.y, this.puck.r, 0, Math.PI * 2); ctx.fill();
    Core.updateAndDrawParticles(ctx, this.particles);
    ctx.restore();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
