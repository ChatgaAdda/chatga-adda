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
      <div style="font-size:12.5px; color:#fde047; font-weight:800;">
        🏓 আঙুল দিয়ে প্যাডেল ডানে-বামে সরিয়ে বল ফেরান! (৫ পয়েন্টে জয়)
      </div>
    `;

    this.ball = { x: 170, y: 210, vx: 3.6, vy: 4.4, r: 9 };
    this.p1 = { x: 170, w: 76, h: 12, score: 0 };
    this.p2 = { x: 170, w: 76, h: 12, score: 0 };
    this.particles = [];
    this.running = true;

    this.touchHandler = (e) => {
      e.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      for (let t of e.touches) {
        const tx = (t.clientX - rect.left) * (340 / rect.width);
        const ty = (t.clientY - rect.top) * (420 / rect.height);
        if (ty > 210) this.p1.x = Math.max(42, Math.min(298, tx));
        else if (this.api.mode !== 'offline_bot') this.p2.x = Math.max(42, Math.min(298, tx));
      }
    };

    this.mouseHandler = (e) => {
      if (e.buttons !== 1) return;
      const rect = this.canvas.getBoundingClientRect();
      const tx = (e.clientX - rect.left) * (340 / rect.width);
      const ty = (e.clientY - rect.top) * (420 / rect.height);
      if (ty > 210) this.p1.x = Math.max(42, Math.min(298, tx));
      else if (this.api.mode !== 'offline_bot') this.p2.x = Math.max(42, Math.min(298, tx));
    };

    this.canvas.addEventListener('touchmove', this.touchHandler, { passive: false });
    this.canvas.addEventListener('mousemove', this.mouseHandler);
    this.loop();
  },

  resetBall(dirY) {
    this.ball.x = 170;
    this.ball.y = 210;
    this.ball.vx = (Math.random() > 0.5 ? 1 : -1) * 3.5;
    this.ball.vy = dirY * 4.3;
  },

  loop() {
    if (!this.running) return;

    if (this.api.mode === 'offline_bot') {
      const target = Math.max(42, Math.min(298, this.ball.x));
      this.p2.x += (target - this.p2.x) * 0.09;
    }

    this.ball.x += this.ball.vx;
    this.ball.y += this.ball.vy;

    if (this.ball.x < 10 || this.ball.x > 330) {
      this.ball.vx *= -1;
      SFX.click();
    }

    // Bottom paddle (P1)
    if (this.ball.y > 382 && this.ball.y < 400 && Math.abs(this.ball.x - this.p1.x) < this.p1.w / 2 + 8) {
      SFX.move();
      const offset = (this.ball.x - this.p1.x) / (this.p1.w / 2);
      this.ball.vx = offset * 5.5;
      this.ball.vy = -Math.min(10.5, Math.abs(this.ball.vy) * 1.07);
    }

    // Top paddle (P2)
    if (this.ball.y < 38 && this.ball.y > 20 && Math.abs(this.ball.x - this.p2.x) < this.p2.w / 2 + 8) {
      SFX.move();
      const offset = (this.ball.x - this.p2.x) / (this.p2.w / 2);
      this.ball.vx = offset * 5.5;
      this.ball.vy = Math.min(10.5, Math.abs(this.ball.vy) * 1.07);
    }

    if (this.ball.y < 0) {
      SFX.goal();
      this.p1.score += 1;
      Core.spawnParticles(this.particles, this.ball.x, 15, '#fde047', 22);
      this.resetBall(1);
    } else if (this.ball.y > 420) {
      SFX.goal();
      this.p2.score += 1;
      Core.spawnParticles(this.particles, this.ball.x, 405, '#ef4444', 22);
      this.resetBall(-1);
    }

    this.api.setTurn(`P1: ${this.p1.score} | P2: ${this.p2.score}`, '#065f46');

    if (this.p1.score >= 5) {
      this.running = false;
      return this.api.onWin('P1 (রাউজান)');
    }
    if (this.p2.score >= 5) {
      this.running = false;
      return this.api.onWin('P2 (চট্টগ্রাম)');
    }

    this.draw();
    requestAnimationFrame(() => this.loop());
  },

  draw() {
    const ctx = this.ctx;
    ctx.fillStyle = '#04130f';
    ctx.fillRect(0, 0, 340, 420);

    // Center dashed net
    ctx.setLineDash([8, 8]);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 210); ctx.lineTo(340, 210); ctx.stroke();
    ctx.setLineDash([]);

    // Score watermark
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.p2.score, 170, 140);
    ctx.fillText(this.p1.score, 170, 315);

    // Paddles
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(this.p2.x - this.p2.w / 2, 24, this.p2.w, this.p2.h);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(this.p1.x - this.p1.w / 2, 384, this.p1.w, this.p1.h);

    // Glowing Ball
    ctx.save();
    ctx.shadowColor = '#fde047';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(this.ball.x, this.ball.y, this.ball.r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    Core.updateAndDrawParticles(ctx, this.particles);
  },

  destroy() {
    this.running = false;
    this.canvas.removeEventListener('touchmove', this.touchHandler);
    this.canvas.removeEventListener('mousemove', this.mouseHandler);
  }
};
