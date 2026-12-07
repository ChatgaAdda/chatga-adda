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

    this.puck = { x: 170, y: 220, vx: 3.6, vy: 4.2, r: 14 };
    this.p1 = { x: 170, y: 390, r: 26, score: 0 };
    this.p2 = { x: 170, y: 50, r: 26, score: 0 };
    this.particles = [];
    this.paused = false;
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
          this.p1.x = Math.max(this.p1.r + 6, Math.min(334 - this.p1.r, tx));
          this.p1.y = Math.max(220 + this.p1.r, Math.min(434 - this.p1.r, ty));
        } else if (this.api.mode !== 'offline_bot') {
          this.p2.x = Math.max(this.p2.r + 6, Math.min(334 - this.p2.r, tx));
          this.p2.y = Math.max(this.p2.r + 6, Math.min(220 - this.p2.r, ty));
        }
      }
    };

    this.mouseMove = (e) => {
      if (e.buttons !== 1) return;
      const rect = this.canvas.getBoundingClientRect();
      const tx = (e.clientX - rect.left) * (340 / rect.width);
      const ty = (e.clientY - rect.top) * (440 / rect.height);
      if (ty >= 220) {
        this.p1.x = Math.max(this.p1.r + 6, Math.min(334 - this.p1.r, tx));
        this.p1.y = Math.max(220 + this.p1.r, Math.min(434 - this.p1.r, ty));
      } else if (this.api.mode !== 'offline_bot') {
        this.p2.x = Math.max(this.p2.r + 6, Math.min(334 - this.p2.r, tx));
        this.p2.y = Math.max(this.p2.r + 6, Math.min(220 - this.p2.r, ty));
      }
    };

    this.canvas.addEventListener('touchstart', this.touchMove, { passive: false });
    this.canvas.addEventListener('touchmove', this.touchMove, { passive: false });
    this.canvas.addEventListener('mousemove', this.mouseMove);
    this.loop();
  },
    triggerGoal(scorer, dirY) {
    SFX.goal();
    this.paused = true;
    if (scorer === 1) {
      this.p1.score += 1;
      Core.spawnParticles(this.particles, this.puck.x, 20, '#fde047', 26);
    } else {
      this.p2.score += 1;
      Core.spawnParticles(this.particles, this.puck.x, 420, '#ef4444', 26);
    }

    this.puck.x = 170;
    this.puck.y = 220;
    this.puck.vx = 0;
    this.puck.vy = 0;
    this.api.setTurn(`P1: ${this.p1.score} | P2: ${this.p2.score}`, '#047857');

    if (this.p1.score >= 5) {
      this.running = false;
      return this.api.onWin('P1 (রাউজান)');
    }
    if (this.p2.score >= 5) {
      this.running = false;
      return this.api.onWin('P2 (রাঙ্গুনিয়া)');
    }

    setTimeout(() => {
      if (!this.running) return;
      this.puck.x = 170;
      this.puck.y = 220;
      this.puck.vx = (Math.random() > 0.5 ? 1 : -1) * 3.5;
      this.puck.vy = dirY * 4.2;
      this.paused = false;
    }, 1000);
  },

  checkHit(pad) {
    const dx = this.puck.x - pad.x;
    const dy = this.puck.y - pad.y;
    const dist = Math.hypot(dx, dy);
    const minDist = this.puck.r + pad.r;
    if (dist < minDist && dist > 0) {
      SFX.move();
      const nx = dx / dist;
      const ny = dy / dist;
      const spd = Math.min(10.5, Math.hypot(this.puck.vx, this.puck.vy) * 1.06 + 0.6);
      this.puck.vx = nx * spd;
      this.puck.vy = ny * spd;
      this.puck.x = pad.x + nx * (minDist + 2);
      this.puck.y = pad.y + ny * (minDist + 2);
    }
  },

  loop() {
    if (!this.running) return;

    if (this.api.mode === 'offline_bot') {
      const targetX = Math.max(34, Math.min(306, this.puck.x));
      this.p2.x += (targetX - this.p2.x) * 0.09;
    }

    if (!this.paused) {
      this.puck.x += this.puck.vx;
      this.puck.y += this.puck.vy;

      const inGoalX = this.puck.x > 105 && this.puck.x < 235;
      if (this.puck.y <= this.puck.r + 6 && inGoalX) {
        this.triggerGoal(1, 1);
      } else if (this.puck.y >= 434 - this.puck.r && inGoalX) {
        this.triggerGoal(2, -1);
      } else {
        if (this.puck.x <= this.puck.r + 6) {
          this.puck.x = this.puck.r + 6;
          this.puck.vx = Math.abs(this.puck.vx);
          SFX.click();
        } else if (this.puck.x >= 334 - this.puck.r) {
          this.puck.x = 334 - this.puck.r;
          this.puck.vx = -Math.abs(this.puck.vx);
          SFX.click();
        }

        if (this.puck.y <= this.puck.r + 6) {
          this.puck.y = this.puck.r + 6;
          this.puck.vy = Math.abs(this.puck.vy);
          SFX.click();
        } else if (this.puck.y >= 434 - this.puck.r) {
          this.puck.y = 434 - this.puck.r;
          this.puck.vy = -Math.abs(this.puck.vy);
          SFX.click();
        }

        this.checkHit(this.p1);
        this.checkHit(this.p2);

        this.puck.x = Math.max(this.puck.r + 6, Math.min(334 - this.puck.r, this.puck.x));
        this.puck.y = Math.max(this.puck.r + 6, Math.min(434 - this.puck.r, this.puck.y));
      }
    }

    this.draw();
    requestAnimationFrame(() => this.loop());
  },

  draw() {
    const ctx = this.ctx;
    ctx.fillStyle = '#031510';
    ctx.fillRect(0, 0, 340, 440);

    ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, 328, 428);
    ctx.beginPath(); ctx.moveTo(6, 220); ctx.lineTo(334, 220); ctx.stroke();
    ctx.beginPath(); ctx.arc(170, 220, 46, 0, Math.PI * 2); ctx.stroke();

    ctx.fillStyle = '#ef4444';
    ctx.fillRect(105, 0, 130, 8);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(105, 432, 130, 8);

    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.p2.score, 170, 145);
    ctx.fillText(this.p1.score, 170, 325);

    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(this.p2.x, this.p2.y, this.p2.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();

    ctx.fillStyle = '#22c55e';
    ctx.beginPath(); ctx.arc(this.p1.x, this.p1.y, this.p1.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.beginPath(); ctx.arc(this.puck.x, this.puck.y, this.puck.r, 0, Math.PI * 2); ctx.fill();

    Core.updateAndDrawParticles(ctx, this.particles);
  },

  destroy() {
    this.running = false;
    this.canvas.removeEventListener('touchstart', this.touchMove);
    this.canvas.removeEventListener('touchmove', this.touchMove);
    this.canvas.removeEventListener('mousemove', this.mouseMove);
  }
};
