window.GameModules = window.GameModules || {};

window.GameModules.colorswitch = {
  init(api) {
    this.api = api;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 340;
    this.canvas.height = 400;
    this.ctx = this.canvas.getContext('2d');
    api.stage.appendChild(this.canvas);

    api.controls.innerHTML = `
      <div style="display:flex; justify-content:space-between; font-size:12px; font-weight:800; color:#fde047; margin-bottom:8px;">
        <span id="csHud">Level 1/15</span>
        <span>🎡 শুধু বলের রঙের অংশ দিয়ে পার হোন!</span>
      </div>
      <button class="btn-gold" style="width:100%; padding:13px; border:none; border-radius:12px; font-weight:900; font-size:15px;" ontouchstart="GameModules.colorswitch.bounce()" onclick="GameModules.colorswitch.bounce()">⬆️ TAP TO BOUNCE</button>
    `;

    this.palette = new Array('#ef4444', '#eab308', '#22c55e', '#3b82f6');
    this.score = 0;
    this.canvas.onclick = () => this.bounce();
    this.setupLevel(api.startLevel || 1);
    this.running = true;
    this.loop();
  },

  setupLevel(lvl) {
    this.level = Math.min(15, Math.max(1, lvl));
    this.ball = { y: 345, vy: 0, colorIdx: 0 };
    this.ring = { y: 175, r: 64, rot: 0, speed: (0.025 + this.level * 0.003) * (this.level % 2 === 0 ? -1 : 1) };
    this.starGot = false;
    this.updateHUD();
  },

  updateHUD() {
    this.api.setTurn(`Score: ${this.score}`, this.palette[this.ball.colorIdx]);
    const h = document.getElementById('csHud');
    if (h) h.innerText = `Level ${this.level}/15`;
  },

  bounce() {
    if (!this.running || window.isGamePaused) return;
    SFX.move();
    this.ball.vy = -6.2;
  },

  loop() {
    if (!this.running) return;
    if (!window.isGamePaused) {
      this.ring.rot = (this.ring.rot + this.ring.speed + Math.PI * 2) % (Math.PI * 2);
      this.ball.vy += 0.28;
      this.ball.y += this.ball.vy;

      if (this.ball.y > 375) {
        this.ball.y = 375;
        this.ball.vy = 0;
      }

      if (!this.starGot && Math.abs(this.ball.y - this.ring.y) < 16) {
        this.starGot = true;
        SFX.coin();
        this.score += 50;
      }

      // Check Ring arc collision (top and bottom of ring)
      const distY = Math.abs(this.ball.y - this.ring.y);
      if (distY > this.ring.r - 12 && distY < this.ring.r + 12) {
        const contactAngle = this.ball.y > this.ring.y ? Math.PI / 2 : (3 * Math.PI) / 2;
        const relAngle = (contactAngle - this.ring.rot + Math.PI * 4) % (Math.PI * 2);
        const seg = Math.floor(relAngle / (Math.PI / 2)) % 4;
        if (seg !== this.ball.colorIdx) {
          SFX.capture();
          Core.toast('💥 ভুল রঙে লেগেছে! আবার চেষ্টা করুন');
          this.setupLevel(this.level);
        }
      }

      if (this.ball.y < 42) {
        SFX.goal();
        this.score += 100;
        if (this.level < 15) {
          this.api.unlockLevel(this.level + 1);
          Core.toast(`🎉 Level ${this.level} Cleared!`);
          this.setupLevel(this.level + 1);
        } else {
          this.running = false;
          return this.api.onWin('P1 (Color Master - 15 Levels!)');
        }
      }
    }
    this.draw();
    requestAnimationFrame(() => this.loop());
  },

  draw() {
    const ctx = this.ctx;
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, 340, 400);

    // Finish line
    ctx.fillStyle = '#fde047';
    ctx.fillRect(60, 35, 220, 6);

    // 4-Color Rotating Ring
    ctx.lineWidth = 14;
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = this.palette[i];
      ctx.beginPath();
      ctx.arc(170, this.ring.y, this.ring.r, this.ring.rot + i * (Math.PI / 2), this.ring.rot + (i + 1) * (Math.PI / 2));
      ctx.stroke();
    }

    // Center Star
    if (!this.starGot) {
      ctx.fillStyle = '#fde047';
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⭐', 170, this.ring.y + 7);
    }

    // Player Ball
    ctx.fillStyle = this.palette[this.ball.colorIdx];
    ctx.beginPath();
    ctx.arc(170, this.ball.y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
  },

  destroy() { this.running = false; }
};
