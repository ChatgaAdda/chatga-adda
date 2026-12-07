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
      <div style="font-size:12.5px; color:#fde047; font-weight:800;">
        🏒 আঙুল দিয়ে প্যাডেল সরিয়ে গোল করুন! (প্রথম ৫ গোল বিজয়ী)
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
      for (let t of e.touches) {
        const tx = (t.clientX - rect.left) * (340 / rect.width);
        const ty = (t.clientY - rect.top) * (440 / rect.height);
        if (ty > 220) {
          this.p1.x = Math.max(30, Math.min(310, tx));
          this.p1.y = Math.max(245, Math.min(410, ty));
        } else if (this.api.mode !== 'offline_bot') {
          this.p2.x = Math.max(30, Math.min(310, tx));
          this.p2.y = Math.max(30, Math.min(195, ty));
        }
      }
    };

    this.mouseMove = (e) => {
      if (e.buttons !== 1) return;
      const rect = this.canvas.getBoundingClientRect();
      const tx = (e.clientX - rect.left) * (340 / rect.width);
      const ty = (e.clientY - rect.top) * (440 / rect.height);
      if (ty > 220) {
        this.p1.x = Math.max(30, Math.min(310, tx));
      } else if (this.api.mode !== 'offline_bot') {
        this.p2.x = Math.max(30, Math.min(310, tx));
      }
    };

    this.canvas.addEventListener('touchmove', this.touchMove, { passive: false });
    this.canvas.addEventListener('mousemove', this.mouseMove);
    this.loop();
  },

  onRemoteState(st) {
    if (!st) return;
    if (st.p1) this.p1 = st.p1;
    if (st.p2) this.p2 = st.p2;
    if (st.puck) this.puck = st.puck;
  },

  resetPuck(dirY) {
    this.puck.x = 170;
    this.puck.y = 220;
    this.puck.vx = (Math.random() > 0.5 ? 1 : -1) * 3.5;
    this.puck.vy = dirY * 4.2;
  },

  checkPaddleHit(pad) {
    const dx = this.puck.x - pad.x;
    const dy = this.puck.y - pad.y;
    const dist = Math.hypot(dx, dy);
    const minDist = this.puck.r + pad.r;
    if (dist < minDist && dist > 0) {
      SFX.move();
      const nx = dx / dist;
      const ny = dy / dist;
      const speed = Math.min(11, Math.hypot(this.puck.vx, this.puck.vy) * 1.07 + 0.5);
      this.puck.vx = nx * speed;
      this.puck.vy = ny * speed;
      this.puck.x = pad.x + nx * (minDist + 2);
      this.puck.y = pad.y + ny * (minDist + 2);
    }
  },

  loop() {
    if (!this.running) return;

    if (this.api.mode === 'offline_bot') {
      const targetX = Math.max(34, Math.min(306, this.puck.x));
      this.p2.x += (targetX - this.p2.x) * 0.085;
    }

    this.puck.x += this.puck.vx;
    this.puck.y += this.puck.vy;

    // Side walls
    if (this.puck.x < this.puck.r + 6) {
      this.puck.x = this.puck.r + 6;
      this.puck.vx *= -1;
      SFX.click();
    } else if (this.puck.x > 334 - this.puck.r) {
      this.puck.x = 334 - this.puck.r;
      this.puck.vx *= -1;
      SFX.click();
    }

    // Goals (x between 105 and 235)
    const inGoalX = this.puck.x > 105 && this.puck.x < 235;
    if (this.puck.y < this.puck.r + 6) {
      if (inGoalX) {
        SFX.goal();
        this.p1.score += 1;
        Core.spawnParticles(this.particles, this.puck.x, 20, '#fde047', 28);
        this.resetPuck(1);
      } else {
        this.puck.y = this.puck.r + 6;
        this.puck.vy *= -1;
      }
    } else if (this.puck.y > 434 - this.puck.r) {
      if (inGoalX) {
        SFX.goal();
        this.p2.score += 1;
        Core.spawnParticles(this.particles, this.puck.x, 420, '#ef4444', 28);
        this.resetPuck(-1);
      } else {
        this.puck.y = 434 - this.puck.r;
        this.puck.vy *= -1;
      }
    }

    this.checkPaddleHit(this.p1);
    this.checkPaddleHit(this.p2);
    this.api.setTurn(`P1: ${this.p1.score} | P2: ${this.p2.score}`, '#047857');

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
    ctx.fillStyle = '#031510';
    ctx.fillRect(0, 0, 340, 440);

    // Neon rink markings
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, 328, 428);
    ctx.beginPath(); ctx.moveTo(6, 220); ctx.lineTo(334, 220); ctx.stroke();
    ctx.beginPath(); ctx.arc(170, 220, 46, 0, Math.PI * 2); ctx.stroke();

    // Goal zones
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(105, 0, 130, 8);
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(105, 432, 130, 8);

    // Scores
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.p2.score, 170, 145);
    ctx.fillText(this.p1.score, 170, 325);

    // Paddles
    const drawPad = (pad, c1, c2) => {
      ctx.save();
      ctx.shadowColor = c1;
      ctx.shadowBlur = 14;
      const g = ctx.createRadialGradient(pad.x - 6, pad.y - 6, 4, pad.x, pad.y, pad.r);
      g.addColorStop(0, c2);
      g.addColorStop(1, c1);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(pad.x, pad.y, pad.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.restore();
    };
    drawPad(this.p2, '#dc2626', '#fca5a5');
    drawPad(this.p1, '#2563eb', '#93c5fd');

    // Glowing Puck
    ctx.save();
    ctx.shadowColor = '#fde047';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#facc15';
    ctx.beginPath(); ctx.arc(this.puck.x, this.puck.y, this.puck.r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    Core.updateAndDrawParticles(ctx, this.particles);
  },

  destroy() {
    this.running = false;
    this.canvas.removeEventListener('touchmove', this.touchMove);
    this.canvas.removeEventListener('mousemove', this.mouseMove);
  }
};
