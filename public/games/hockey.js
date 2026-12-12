window.GameModules = window.GameModules || {};
window.GameModules.hockey = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.isBot = !this.is2P;
    this.scores = new Array(0, 0);
    this.lastSync = 0;
    this.lastPadSend = 0;
    this.lastLocalHit = 0;
    this.lastSeq = 0;
    this.lastFrameTime = performance.now();
    this.activePointerId = null;

    api.stage.innerHTML = `<canvas id="nhCanvas" width="320" height="430" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    api.controls.innerHTML = '<div style="text-align:center; color:#fde047; font-size:12.5px; font-weight:800;">🏒 আঙুল দিয়ে স্ট্রাইকার সরিয়ে ১০ গোল করুন!</div>';

    this.canvas = document.getElementById('nhCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();

    this.paddles = new Array(
      { x: 160, y: 365, vx: 0, vy: 0, r: 24, col: '#38bdf8', tx: 160, ty: 365 },
      { x: 160, y: 65, vx: 0, vy: 0, r: 24, col: '#f43f5e', tx: 160, ty: 65 }
    );
    this.netPuck = { x: 160, y: 215, vx: 0, vy: 0 };
    this.botSideTicks = 0;
    this.botPatrolDir = 1;
    this.resetPuck(0);

    const applyClientPoint = (clientX, clientY) => {
      if (window.isGamePaused || !this.canvas) return;
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const rawX = (clientX - rect.left) * (320 / rect.width);
      const rawY = (clientY - rect.top) * (430 / rect.height);
      const mySlot = this.getMySlot();

      if (api.mode === 'offline_p2') {
        const idx = rawY > 215 ? 0 : 1;
        const p = this.paddles.at(idx);
        const nx = Math.max(32, Math.min(288, rawX));
        const ny = idx === 0 ? Math.max(242, Math.min(400, rawY)) : Math.max(30, Math.min(188, rawY));
        p.vx = nx - p.x; p.vy = ny - p.y; p.x = nx; p.y = ny; p.tx = nx; p.ty = ny;
      } else {
        const p = this.paddles.at(mySlot);
        const worldX = mySlot === 1 ? (320 - rawX) : rawX;
        const worldY = mySlot === 1 ? (430 - rawY) : rawY;
        const nx = Math.max(32, Math.min(288, worldX));
        const ny = mySlot === 0 ? Math.max(242, Math.min(400, worldY)) : Math.max(30, Math.min(188, worldY));
        p.vx = nx - p.x; p.vy = ny - p.y; p.x = nx; p.y = ny; p.tx = nx; p.ty = ny;

        if (this.isOnline && performance.now() - this.lastPadSend > 24) {
          this.lastPadSend = performance.now();
          this.api.syncMove({
            type: 'pad',
            slot: mySlot,
            x: Math.round(p.x),
            y: Math.round(p.y),
            vx: Number(p.vx.toFixed(1)),
            vy: Number(p.vy.toFixed(1))
          });
        }
      }
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.activePointerId = e.pointerId;
      if (this.canvas.setPointerCapture) {
        try { this.canvas.setPointerCapture(e.pointerId); } catch (err) {}
      }
      applyClientPoint(e.clientX, e.clientY);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      e.preventDefault();
      if (e.pointerType === 'mouse' && e.buttons !== 1 && this.activePointerId === null) return;
      applyClientPoint(e.clientX, e.clientY);
    });

    const releasePointer = (e) => {
      if (this.activePointerId === e.pointerId) this.activePointerId = null;
    };
    this.canvas.addEventListener('pointerup', releasePointer);
    this.canvas.addEventListener('pointercancel', releasePointer);

    this.canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      for (let i = 0; i < e.touches.length; i++) {
        applyClientPoint(e.touches.item(i).clientX, e.touches.item(i).clientY);
      }
    }, { passive: false });

    this.canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (let i = 0; i < e.touches.length; i++) {
        applyClientPoint(e.touches.item(i).clientX, e.touches.item(i).clientY);
      }
    }, { passive: false });

    this.updateHUD();
    this.raf = requestAnimationFrame((t) => this.loop(t));
  },
  getMySlot() {
    if (!this.isOnline) return 0;
    if (typeof Core !== 'undefined' && typeof Core.mySlot === 'number') return Core.mySlot;
    return this.api.mySlot || 0;
  },
  resetPuck(dir) {
    this.botSideTicks = 0;
    this.puck = { x: 160, y: 215, vx: (Math.random() - 0.5) * 3.6, vy: dir === 0 ? 4.2 : -4.2, r: 14 };
    if (this.netPuck) Object.assign(this.netPuck, this.puck);
  },
  updateHUD() {
    const s = this.getMySlot();
    this.api.setTurn(this.isOnline ? (s === 0 ? 'Online (🔵 P1)' : 'Online (🔴 P2)') : 'First to 10 Goals!', '#0284c7');
    this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
  },
  onRemoteState(st) {
    if (!st) return;
    if (typeof st._seq === 'number') {
      if (st._seq < this.lastSeq) return;
      this.lastSeq = st._seq;
    }
    const mySlot = this.getMySlot();
    if (st.type === 'pad' && st.slot !== mySlot) {
      const opp = this.paddles.at(st.slot);
      if (opp) {
        opp.tx = st.x;
        opp.ty = st.y;
        opp.vx = typeof st.vx === 'number' ? st.vx : (st.x - opp.x);
        opp.vy = typeof st.vy === 'number' ? st.vy : (st.y - opp.y);
      }
    } else if (st.type === 'hit' && mySlot === 0) {
      this.puck.x = st.x;
      this.puck.y = st.y;
      this.puck.vx = st.vx;
      this.puck.vy = st.vy;
      SFX.move();
    } else if (st.type === 'sync' && mySlot === 1) {
      if (st.puck) {
        this.netPuck.x = st.puck.x;
        this.netPuck.y = st.puck.y;
        if (performance.now() - this.lastLocalHit > 160) {
          this.puck.vx = st.puck.vx;
          this.puck.vy = st.puck.vy;
          const errDist = Math.hypot(this.netPuck.x - this.puck.x, this.netPuck.y - this.puck.y);
          if (errDist > 36) {
            this.puck.x = this.netPuck.x;
            this.puck.y = this.netPuck.y;
          } else {
            this.puck.x += (this.netPuck.x - this.puck.x) * 0.28;
            this.puck.y += (this.netPuck.y - this.puck.y) * 0.28;
          }
        }
      }
      if (Array.isArray(st.scores) && (this.scores.at(0) !== st.scores.at(0) || this.scores.at(1) !== st.scores.at(1))) {
        this.scores = st.scores;
        this.puck.x = this.netPuck.x;
        this.puck.y = this.netPuck.y;
        SFX.goal();
        this.updateHUD();
      }
    }
  },
  loop(now = performance.now()) {
    if (!this.canvas) return;
    const rawDt = (now - this.lastFrameTime) / 16.667;
    this.lastFrameTime = now;
    const dt = Math.max(0.5, Math.min(2.0, rawDt || 1));
    const mySlot = this.getMySlot();

    if (!window.isGamePaused) {
      if (this.isOnline) {
        const oppSlot = 1 - mySlot;
        const opp = this.paddles.at(oppSlot);
        opp.x += (opp.tx - opp.x) * 0.5;
        opp.y += (opp.ty - opp.y) * 0.5;
      }

      if (this.isBot || (this.isOnline && window.onlineAutoBot)) {
        const botSlot = this.isBot ? 1 : mySlot;
        const bot = this.paddles.at(botSlot), pk = this.puck;
        let tx = 160, ty = botSlot === 1 ? 85 : 345;
        const inBotHalf = botSlot === 1 ? (pk.y < 212) : (pk.y > 218);

        if (inBotHalf) {
          this.botSideTicks++;
          if (pk.x < 48 || pk.x > 272 || (botSlot === 1 && pk.y <= bot.y + 6) || (botSlot === 0 && pk.y >= bot.y - 6)) {
            tx = 160;
            ty = botSlot === 1 ? Math.max(36, pk.y - 34) : Math.min(394, pk.y + 34);
          } else {
            tx = pk.x + (pk.x < 160 ? -6 : 6);
            ty = botSlot === 1 ? Math.min(185, pk.y + 10) : Math.max(245, pk.y - 10);
          }
          if (this.botSideTicks > 90 && (!this.isOnline || mySlot === 0)) {
            pk.vx = (160 - pk.x) * 0.08;
            pk.vy = botSlot === 1 ? 6.5 : -6.5;
            this.botSideTicks = 0;
          }
        } else {
          this.botSideTicks = 0;
          if (bot.x > 235) this.botPatrolDir = -1;
          if (bot.x < 85) this.botPatrolDir = 1;
          tx = bot.x + this.botPatrolDir * 3.2 * dt;
          ty = (botSlot === 1 ? 85 : 345) + Math.sin(now * 0.005) * 14;
        }

        const minY = botSlot === 1 ? 36 : 242;
        const maxY = botSlot === 1 ? 186 : 394;
        const step = 5.0 * dt;
        const bx = Math.max(36, Math.min(284, bot.x + Math.sign(tx - bot.x) * Math.min(step, Math.abs(tx - bot.x))));
        const by = Math.max(minY, Math.min(maxY, bot.y + Math.sign(ty - bot.y) * Math.min(step, Math.abs(ty - bot.y))));
        bot.vx = bx - bot.x; bot.vy = by - bot.y; bot.x = bx; bot.y = by; bot.tx = bx; bot.ty = by;
        if (this.isOnline && now - this.lastPadSend > 28) {
          this.lastPadSend = now;
          this.api.syncMove({ type: 'pad', slot: botSlot, x: Math.round(bot.x), y: Math.round(bot.y), vx: Number(bot.vx.toFixed(1)), vy: Number(bot.vy.toFixed(1)) });
        }
      }

      const pk = this.puck;
      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;
      pk.vx *= Math.pow(0.995, dt);
      pk.vy *= Math.pow(0.995, dt);

      if (Math.hypot(pk.vx, pk.vy) < 2.2) {
        pk.vx += (160 - pk.x) * 0.04;
        pk.vy += (pk.vy >= 0 ? 1.5 : -1.5);
      }

      if (pk.x < 24) { pk.x = 26; pk.vx = Math.max(3.2, Math.abs(pk.vx)); SFX.click(); }
      if (pk.x > 296) { pk.x = 294; pk.vx = -Math.max(3.2, Math.abs(pk.vx)); SFX.click(); }

      const canScore = !this.isOnline || mySlot === 0;
      const inGoalX = pk.x > 105 && pk.x < 215;
      if (pk.y < 20) {
        if (inGoalX && canScore) {
          SFX.goal(); Core.spawnParticles(this.particles, pk.x, 24, '#38bdf8', 24);
          this.scores.splice(0, 1, this.scores.at(0) + 1); this.updateHUD();
          if (!this.isOnline && this.scores.at(0) >= 10) { cancelAnimationFrame(this.raf); return this.api.onWin('🔵 P1 (Air Hockey Champion!)'); }
          this.resetPuck(1);
        } else if (!inGoalX) { pk.y = 22; pk.vy = Math.max(3.5, Math.abs(pk.vy)); SFX.click(); }
      } else if (pk.y > 410) {
        if (inGoalX && canScore) {
          SFX.goal(); Core.spawnParticles(this.particles, pk.x, 406, '#f43f5e', 24);
          this.scores.splice(1, 1, this.scores.at(1) + 1); this.updateHUD();
          if (!this.isOnline && this.scores.at(1) >= 10) { cancelAnimationFrame(this.raf); return this.api.onWin(this.isBot ? 'Bot AI' : '🔴 P2 (Air Hockey Champion!)'); }
          this.resetPuck(0);
        } else if (!inGoalX) { pk.y = 408; pk.vy = -Math.max(3.5, Math.abs(pk.vy)); SFX.click(); }
      }

      this.paddles.forEach((pd, idx) => {
        const dx = pk.x - pd.x, dy = pk.y - pd.y, dist = Math.hypot(dx, dy), minD = pk.r + pd.r;
        if (dist < minD && dist > 0) {
          const nx = dx / dist, ny = dy / dist;
          pk.x = pd.x + nx * (minD + 2); pk.y = pd.y + ny * (minD + 2);
          pk.vx = Math.max(-10, Math.min(10, nx * 7.2 + pd.vx * 0.55));
          pk.vy = Math.max(-10, Math.min(10, ny * 7.2 + pd.vy * 0.55));
          SFX.move();
          if (this.isOnline && mySlot === 1 && idx === 1) {
            this.lastLocalHit = now;
            this.api.syncMove({ type: 'hit', x: Math.round(pk.x), y: Math.round(pk.y), vx: Number(pk.vx.toFixed(2)), vy: Number(pk.vy.toFixed(2)) });
          }
        }
      });

      if (this.isOnline && mySlot === 0 && now - this.lastSync > 32) {
        this.lastSync = now;
        this.api.syncMove({ type: 'sync', scores: this.scores, puck: { x: Math.round(pk.x), y: Math.round(pk.y), vx: Number(pk.vx.toFixed(2)), vy: Number(pk.vy.toFixed(2)) } });
      }
    }

    const ctx = this.ctx;
    const flipView = this.isOnline && mySlot === 1;
    ctx.save();
    if (flipView) { ctx.translate(320, 430); ctx.rotate(Math.PI); }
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
    this.raf = requestAnimationFrame((t) => this.loop(t));
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
