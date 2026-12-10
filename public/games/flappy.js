window.GameModules = window.GameModules || {};
window.GameModules.flappy = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.scores = new Array(0, 0);
    this.lastSync = 0;
    api.stage.innerHTML = `<canvas id="beachCanvas" width="340" height="410" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    if (api.mode === 'offline_p2') {
      api.controls.innerHTML =
        '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">' +
          '<button class="btn-emerald" style="height:54px; border:none; border-radius:14px; font-size:15px; font-weight:900; color:#fff;" onpointerdown="GameModules.flappy.jump(0)">🔵 P1 JUMP 🏐</button>' +
          '<button class="btn-royal" style="height:54px; border:none; border-radius:14px; font-size:15px; font-weight:900; color:#fff;" onpointerdown="GameModules.flappy.jump(1)">🔴 P2 JUMP 🏐</button>' +
        '</div>';
    } else {
      const slot = this.isOnline ? this.mySlot : 0;
      api.controls.innerHTML =
        '<div style="display:grid; grid-template-columns:1fr 1fr 1.3fr; gap:8px;">' +
          `<button class="pad-btn" style="height:52px;" onpointerdown="GameModules.flappy.keys.l=true" onpointerup="GameModules.flappy.keys.l=false" onpointerleave="GameModules.flappy.keys.l=false">◀</button>` +
          `<button class="pad-btn" style="height:52px;" onpointerdown="GameModules.flappy.keys.r=true" onpointerup="GameModules.flappy.keys.r=false" onpointerleave="GameModules.flappy.keys.r=false">▶</button>` +
          `<button class="full-btn btn-gold" style="height:52px; margin:0; font-size:15px;" onpointerdown="GameModules.flappy.jump(${slot})">🏐 JUMP & HIT</button>` +
        '</div>';
    }
    this.canvas = document.getElementById('beachCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.keys = { l: false, r: false };
    this.particles = new Array();
    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const r = this.canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) * (340 / r.width);
      if (api.mode === 'offline_p2') {
        const idx = x < 170 ? 0 : 1;
        this.players.at(idx).x = Math.max(idx === 0 ? 24 : 194, Math.min(idx === 0 ? 146 : 316, x));
        this.jump(idx);
      } else {
        const s = this.isOnline ? this.mySlot : 0;
        this.players.at(s).x = Math.max(s === 0 ? 24 : 194, Math.min(s === 0 ? 146 : 316, x));
        this.jump(s);
      }
    });
    this.setupCourt();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupCourt() {
    this.targetPts = this.is2P ? 7 : (4 + Math.floor(this.level / 2));
    this.players = new Array(
      { x: 85, y: 345, vy: 0, r: 22, color: '#38bdf8' },
      { x: 255, y: 345, vy: 0, r: 22, color: '#f43f5e' }
    );
    this.resetBall(0);
    this.updateHUD();
  },
  resetBall(server) {
    this.ball = { x: server === 0 ? 85 : 255, y: 140, vx: server === 0 ? 1.8 : -1.8, vy: -1, r: 16, rot: 0 };
  },
  jump(slot, fromRemote = false) {
    if (window.isGamePaused) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    const p = this.players.at(slot);
    if (p && p.y >= 340) {
      SFX.move();
      p.vy = -8.8;
      if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'jump', slot, x: Math.round(p.x) });
    }
  },
  updateHUD() {
    if (this.is2P) {
      this.api.setTurn(this.isOnline ? 'Online Beach Volley' : 'Beach Ball 1v1', '#0284c7');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`Beach ${this.level}/12`, '#0284c7');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `You: ${this.scores.at(0)}/${this.targetPts} | Bot: ${this.scores.at(1)}`);
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'jump' && this.mySlot === 0) { this.players.at(st.slot).x = st.x; this.jump(st.slot, true); }
    else if (st.type === 'move' && this.mySlot === 0) { this.players.at(1).x = st.x; }
    else if (st.type === 'sync' && this.mySlot === 1) {
      if (st.ball) Object.assign(this.ball, st.ball);
      if (Array.isArray(st.players)) st.players.forEach((pd, i) => { this.players.at(i).x = pd.x; this.players.at(i).y = pd.y; });
      if (Array.isArray(st.scores)) this.scores = st.scores;
      this.updateHUD();
    }
  },
  loop() {
    if (!this.canvas) return;
    const now = performance.now();
    if (!window.isGamePaused) {
      const s = this.isOnline ? this.mySlot : 0;
      const myP = this.players.at(s);
      const minX = s === 0 ? 24 : 194, maxX = s === 0 ? 146 : 316;
      if (this.keys.l) myP.x = Math.max(minX, myP.x - 4.5);
      if (this.keys.r) myP.x = Math.min(maxX, myP.x + 4.5);
      if (this.isOnline && this.mySlot === 1 && (this.keys.l || this.keys.r) && now - this.lastSync > 40) {
        this.lastSync = now;
        this.api.syncMove({ type: 'move', x: Math.round(myP.x) });
      }
      if (!this.is2P) {
        const bot = this.players.at(1);
        const tx = this.ball.x > 165 ? this.ball.x : 255;
        bot.x += Math.sign(tx - bot.x) * Math.min(3.2 + this.level * 0.15, Math.abs(tx - bot.x));
        bot.x = Math.max(194, Math.min(316, bot.x));
        if (this.ball.x > 180 && this.ball.y > 220 && this.ball.vy > 0 && Math.abs(this.ball.x - bot.x) < 35) this.jump(1, true);
      }
      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        this.players.forEach((p) => { p.vy += 0.42; p.y += p.vy; if (p.y > 345) { p.y = 345; p.vy = 0; } });
        const b = this.ball;
        b.vy += 0.24; b.x += b.vx; b.y += b.vy; b.rot += b.vx * 0.04;
        if (b.x < b.r + 6) { b.x = b.r + 6; b.vx = Math.abs(b.vx); }
        if (b.x > 334 - b.r) { b.x = 334 - b.r; b.vx = -Math.abs(b.vx); }
        if (b.y < b.r + 8) { b.y = b.r + 8; b.vy = Math.abs(b.vy) * 0.8; }
        // Center Net Collision
        if (b.y + b.r > 265 && Math.abs(b.x - 170) < b.r + 5) {
          b.vx = b.x < 170 ? -Math.abs(b.vx) : Math.abs(b.vx);
          if (b.y < 272) b.vy = -5.5;
        }
        this.players.forEach((p, idx) => {
          const dx = b.x - p.x, dy = b.y - p.y, dist = Math.hypot(dx, dy);
          if (dist < b.r + p.r && dist > 0) {
            const nx = dx / dist, ny = dy / dist;
            b.x = p.x + nx * (b.r + p.r + 2); b.y = p.y + ny * (b.r + p.r + 2);
            b.vx = nx * 6.2 + (idx === 0 ? 1.5 : -1.5);
            b.vy = Math.min(-6.8, ny * 8.2);
            SFX.coin();
            Core.spawnParticles(this.particles, b.x, b.y, '#fde047', 10);
          }
        });
        if (b.y > 362) {
          SFX.goal();
          const winner = b.x > 170 ? 0 : 1;
          this.scores.splice(winner, 1, this.scores.at(winner) + 1);
          Core.spawnParticles(this.particles, b.x, 355, '#38bdf8', 22);
          this.updateHUD();
          if (!this.isOnline && this.scores.at(winner) >= this.targetPts) {
            if (!this.is2P && winner === 0 && this.level < 12) {
              this.api.unlockLevel(this.level + 1); Core.toast(`🎉 Beach ${this.level} Cleared!`); this.level++; this.scores = new Array(0, 0); this.setupCourt();
            } else if (!this.is2P && winner === 1) {
              Core.toast('🤖 বট জিতেছে! আবার চেষ্টা করুন'); this.scores = new Array(0, 0); this.setupCourt();
            } else {
              cancelAnimationFrame(this.raf);
              return this.api.onWin(winner === 0 ? (this.is2P ? '🔵 P1 (Beach Champion!)' : 'P1 (Beach King - 12 Levels!)') : '🔴 P2 (Beach Champion!)');
            }
          } else this.resetBall(winner);
        }
        if (this.isOnline && now - this.lastSync > 50) {
          this.lastSync = now;
          this.api.syncMove({ type: 'sync', scores: this.scores, ball: { x: Math.round(b.x), y: Math.round(b.y), vx: b.vx, vy: b.vy, rot: b.rot }, players: this.players.map((pl) => ({ x: Math.round(pl.x), y: Math.round(pl.y) })) });
        }
      }
    }
    const ctx = this.ctx;
    const sky = ctx.createLinearGradient(0, 0, 0, 365);
    sky.addColorStop(0, '#0284c7'); sky.addColorStop(1, '#bae6fd');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 340, 365);
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(285, 58, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f59e0b'; ctx.fillRect(0, 362, 340, 48);
    // Net
    ctx.fillStyle = '#ffffff'; ctx.fillRect(167, 265, 6, 97);
    ctx.fillStyle = '#ef4444'; ctx.fillRect(165, 262, 10, 8);
    // Players
    this.players.forEach((p) => {
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, Math.PI, 0); ctx.fill();
      ctx.fillRect(p.x - p.r, p.y, p.r * 2, 16);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(p.x + (p.color === '#38bdf8' ? 8 : -8), p.y - 6, 5, 0, Math.PI * 2); ctx.fill();
    });
    // Colorful Beach Ball
    ctx.save(); ctx.translate(this.ball.x, this.ball.y); ctx.rotate(this.ball.rot);
    const cols = new Array('#ef4444', '#fde047', '#3b82f6', '#ffffff');
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = cols.at(i); ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, this.ball.r, i * Math.PI / 2, (i + 1) * Math.PI / 2); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, this.ball.r, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
