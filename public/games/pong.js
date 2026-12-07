window.GameModules = window.GameModules || {};

window.GameModules.pong = {
  init(api) {
    this.api = api;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 340;
    this.canvas.height = 420;
    this.ctx = this.canvas.getContext('2d');
    api.stage.appendChild(this.canvas);

    api.controls.innerHTML = `
      <div style="display:flex; justify-content:space-between; font-size:12px; font-weight:800; color:#fde047;">
        <span style="transform:rotate(180deg); display:inline-block;">🔴 P2 (রাঙ্গুনিয়া - উপরে)</span>
        <span>🏓 ৫ পয়েন্টে জয়</span>
        <span>🟢 P1 (রাউজান - নিচে)</span>
      </div>
    `;

    this.ball = { x: 170, y: 210, vx: 3.6, vy: 4.4, r: 9 };
    this.p1 = { x: 170, w: 78, h: 12, score: 0 };
    this.p2 = { x: 170, w: 78, h: 12, score: 0 };
    this.particles = [];
    this.running = true;

    this.touchHandler = (e) => {
      e.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      const midScreen = window.innerHeight / 2;
      for (let i = 0; i < e.touches.length; i++) {
        const t = e.touches[i];
        const tx = (t.clientX - rect.left) * (340 / rect.width);
        if (t.clientY >= midScreen) this.p1.x = Math.max(42, Math.min(298, tx));
        else if (this.api.mode !== 'offline_bot') this.p2.x = Math.max(42, Math.min(298, tx));
      }
    };

    this.canvas.addEventListener('touchstart', this.touchHandler, { passive: false });
    this.canvas.addEventListener('touchmove', this.touchHandler, { passive: false });
    this.loop();
  },
    resetBall(dirY) {
    this.ball.x = 170; this.ball.y = 210;
    this.ball.vx = (Math.random() > 0.5 ? 1 : -1) * 3.5;
    this.ball.vy = dirY * 4.3;
  },

  loop() {
    if (!this.running) return;
    if (this.api.mode === 'offline_bot') {
      this.p2.x += (Math.max(42, Math.min(298, this.ball.x)) - this.p2.x) * 0.09;
    }
    this.ball.x += this.ball.vx; this.ball.y += this.ball.vy;
    if (this.ball.x < 10 || this.ball.x > 330) { this.ball.vx *= -1; SFX.click(); }

    if (this.ball.y > 382 && this.ball.y < 400 && Math.abs(this.ball.x - this.p1.x) < 47) {
      SFX.move();
      this.ball.vx = ((this.ball.x - this.p1.x) / 39) * 5.5;
      this.ball.vy = -Math.min(10.5, Math.abs(this.ball.vy) * 1.07);
    }
    if (this.ball.y < 38 && this.ball.y > 20 && Math.abs(this.ball.x - this.p2.x) < 47) {
      SFX.move();
      this.ball.vx = ((this.ball.x - this.p2.x) / 39) * 5.5;
      this.ball.vy = Math.min(10.5, Math.abs(this.ball.vy) * 1.07);
    }

    if (this.ball.y < 0) { SFX.goal(); this.p1.score++; Core.spawnParticles(this.particles, this.ball.x, 15, '#fde047', 20); this.resetBall(1); }
    else if (this.ball.y > 420) { SFX.goal(); this.p2.score++; Core.spawnParticles(this.particles, this.ball.x, 405, '#ef4444', 20); this.resetBall(-1); }

    this.api.setTurn(`P1: ${this.p1.score} | P2: ${this.p2.score}`, '#065f46');
    if (this.p1.score >= 5) { this.running = false; return this.api.onWin('P1 (রাউজান)'); }
    if (this.p2.score >= 5) { this.running = false; return this.api.onWin('P2 (রাঙ্গুনিয়া)'); }

    this.draw();
    requestAnimationFrame(() => this.loop());
  },

  draw() {
    const ctx = this.ctx;
    ctx.fillStyle = '#04130f'; ctx.fillRect(0, 0, 340, 420);
    ctx.strokeStyle = 'rgba(253,224,71,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 210); ctx.lineTo(340, 210); ctx.stroke();
    ctx.fillStyle = '#ef4444'; ctx.fillRect(this.p2.x - 39, 24, 78, 12);
    ctx.fillStyle = '#10b981'; ctx.fillRect(this.p1.x - 39, 384, 78, 12);
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(this.ball.x, this.ball.y, 9, 0, Math.PI * 2); ctx.fill();
    Core.updateAndDrawParticles(ctx, this.particles);
  },
  destroy() {
    this.running = false;
    this.canvas.removeEventListener('touchstart', this.touchHandler);
    this.canvas.removeEventListener('touchmove', this.touchHandler);
  }
};
