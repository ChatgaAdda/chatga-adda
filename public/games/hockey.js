window.GameModules = window.GameModules || {};

window.GameModules.hockey = {
  init(api) {
    this.api = api;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 340;
    this.canvas.height = 440;
    this.ctx = this.canvas.getContext('2d');
    api.stage.appendChild(this.canvas);

    api.controls.innerHTML = `
      <div style="display:flex; justify-content:space-between; font-size:12px; font-weight:800; color:#fde047;">
        <span style="transform:rotate(180deg); display:inline-block;">🔴 P2 (রাঙ্গুনিয়া - উপরে)</span>
        <span>🏒 ৫ গোলে জয়</span>
        <span>🟢 P1 (রাউজান - নিচে)</span>
      </div>
    `;

    this.puck = { x: 170, y: 220, vx: 3.8, vy: 4.5, r: 14 };
    this.p1 = { x: 170, y: 390, r: 26, score: 0 };
    this.p2 = { x: 170, y: 50, r: 26, score: 0 };
    this.particles = [];
    this.running = true;

    this.touchMove = (e) => {
      e.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      const midScreen = window.innerHeight / 2;
      for (let i = 0; i < e.touches.length; i++) {
        const t = e.touches[i];
        const tx = (t.clientX - rect.left) * (340 / rect.width);
        const ty = (t.clientY - rect.top) * (440 / rect.height);
        if (t.clientY >= midScreen) {
          this.p1.x = Math.max(30, Math.min(310, tx));
          this.p1.y = Math.max(240, Math.min(410, ty));
        } else if (this.api.mode !== 'offline_bot') {
          this.p2.x = Math.max(30, Math.min(310, tx));
          this.p2.y = Math.max(30, Math.min(200, ty));
        }
      }
    };

    this.canvas.addEventListener('touchstart', this.touchMove, { passive: false });
    this.canvas.addEventListener('touchmove', this.touchMove, { passive: false });
    this.loop();
  },
    resetPuck(dirY) {
    this.puck.x = 170; this.puck.y = 220;
    this.puck.vx = (Math.random() > 0.5 ? 1 : -1) * 3.5;
    this.puck.vy = dirY * 4.2;
  },

  checkHit(pad) {
    const dx = this.puck.x - pad.x, dy = this.puck.y - pad.y, dist = Math.hypot(dx, dy);
    if (dist < this.puck.r + pad.r && dist > 0) {
      SFX.move();
      const nx = dx / dist, ny = dy / dist;
      const spd = Math.min(11, Math.hypot(this.puck.vx, this.puck.vy) * 1.07 + 0.5);
      this.puck.vx = nx * spd; this.puck.vy = ny * spd;
      this.puck.x = pad.x + nx * (this.puck.r + pad.r + 2);
      this.puck.y = pad.y + ny * (this.puck.r + pad.r + 2);
    }
  },

  loop() {
    if (!this.running) return;
    if (this.api.mode === 'offline_bot') {
      this.p2.x += (Math.max(34, Math.min(306, this.puck.x)) - this.p2.x) * 0.09;
    }
    this.puck.x += this.puck.vx; this.puck.y += this.puck.vy;
    if (this.puck.x < 20 || this.puck.x > 320) { this.puck.vx *= -1; SFX.click(); }

    const inGoal = this.puck.x > 105 && this.puck.x < 235;
    if (this.puck.y < 20) {
      if (inGoal) { SFX.goal(); this.p1.score++; Core.spawnParticles(this.particles, this.puck.x, 20, '#fde047', 24); this.resetPuck(1); }
      else { this.puck.y = 20; this.puck.vy *= -1; }
    } else if (this.puck.y > 420) {
      if (inGoal) { SFX.goal(); this.p2.score++; Core.spawnParticles(this.particles, this.puck.x, 420, '#ef4444', 24); this.resetPuck(-1); }
      else { this.puck.y = 420; this.puck.vy *= -1; }
    }

    this.checkHit(this.p1); this.checkHit(this.p2);
    this.api.setTurn(`P1: ${this.p1.score} | P2: ${this.p2.score}`, '#047857');
    if (this.p1.score >= 5) { this.running = false; return this.api.onWin('P1 (রাউজান)'); }
    if (this.p2.score >= 5) { this.running = false; return this.api.onWin('P2 (রাঙ্গুনিয়া)'); }

    this.draw();
    requestAnimationFrame(() => this.loop());
  },

  draw() {
    const ctx = this.ctx;
    ctx.fillStyle = '#031510'; ctx.fillRect(0, 0, 340, 440);
    ctx.strokeStyle = 'rgba(16,185,129,0.35)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 220); ctx.lineTo(340, 220); ctx.stroke();
    ctx.beginPath(); ctx.arc(170, 220, 46, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ef4444'; ctx.fillRect(105, 0, 130, 8);
    ctx.fillStyle = '#22c55e'; ctx.fillRect(105, 432, 130, 8);

    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(this.p2.x, this.p2.y, this.p2.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(this.p1.x, this.p1.y, this.p1.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(this.puck.x, this.puck.y, this.puck.r, 0, Math.PI * 2); ctx.fill();
    Core.updateAndDrawParticles(ctx, this.particles);
  },
  destroy() {
    this.running = false;
    this.canvas.removeEventListener('touchstart', this.touchMove);
    this.canvas.removeEventListener('touchmove', this.touchMove);
  }
};
