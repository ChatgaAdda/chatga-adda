window.GameModules = window.GameModules || {};

window.GameModules.pong = {
  init(api) {
    this.api = api;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 340;
    this.canvas.height = 400;
    this.ctx = this.canvas.getContext('2d');
    api.stage.appendChild(this.canvas);
    api.controls.innerHTML = '<div id="pgHud" style="font-size:12px; font-weight:800; color:#fde047;">🏓 Mission 1/20 • প্রতি ৩ হিটে বলের গতি বাড়বে!</div>';

    this.particles = [];
    this.setupLevel(api.startLevel || 1);

    this.touchHandler = (e) => {
      if (window.isGamePaused) return;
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
    this.running = true;
    this.loop();
  },


  setupLevel(lvl) {
    this.mission = Math.min(20, Math.max(1, lvl));
    const padW = this.mission % 3 === 0 ? 54 : 78;
    this.p1 = { x: 170, w: padW, score: 0 };
    this.p2 = { x: 170, w: 78, score: 0 };
    this.targetPts = 3 + Math.floor(this.mission / 3);
    this.hits = 0;
    this.blocker = this.mission >= 4 ? { x: 130, y: 196, w: 80, h: 8, vx: 1.6 } : null;
    this.resetBall(1);
    this.updateHUD();
  },

  updateHUD() {
    this.api.setTurn('Mission ' + this.mission + '/20', '#065f46');
    if (this.api.updateScore) {
      this.api.updateScore(this.p1.score, this.p2.score, 'P1: ' + this.p1.score + '/' + this.targetPts + ' | P2: ' + this.p2.score);
    }
    const h = document.getElementById('pgHud');
    if (h) h.innerText = '🏓 Mission ' + this.mission + '/20 • Target: ' + this.targetPts + ' Goals';
  },

  resetBall(dirY) {
    const baseSpd = 3.6 + this.mission * 0.12;
    this.ball = { x: 170, y: 200, vx: (Math.random() > 0.5 ? 1 : -1) * baseSpd, vy: dirY * baseSpd, r: 9 };
    this.hits = 0;
  },


  loop() {
    if (!this.running) return;
    if (!window.isGamePaused) {
      if (this.api.mode !== 'offline_p2') {
        const botSpd = Math.min(0.16, 0.08 + this.mission * 0.004);
        this.p2.x += (Math.max(42, Math.min(298, this.ball.x)) - this.p2.x) * botSpd;
      }
      if (this.blocker) {
        this.blocker.x += this.blocker.vx;
        if (this.blocker.x < 20 || this.blocker.x + this.blocker.w > 320) this.blocker.vx *= -1;
        if (Math.abs(this.ball.y - this.blocker.y) < 12 && this.ball.x > this.blocker.x && this.ball.x < this.blocker.x + this.blocker.w) {
          this.ball.vy *= -1;
          SFX.click();
        }
      }

      this.ball.x += this.ball.vx;
      this.ball.y += this.ball.vy;
      if (this.ball.x < 10 || this.ball.x > 330) { this.ball.vx *= -1; SFX.click(); }

      if (this.ball.y > 362 && this.ball.y < 380 && Math.abs(this.ball.x - this.p1.x) < this.p1.w / 2 + 8) {
        SFX.move();
        this.hits++;
        const mult = this.hits % 3 === 0 ? 1.12 : 1.02;
        this.ball.vx = ((this.ball.x - this.p1.x) / (this.p1.w / 2)) * 5.4;
        this.ball.vy = -Math.min(11.5, Math.abs(this.ball.vy) * mult);
      }
      if (this.ball.y < 38 && this.ball.y > 20 && Math.abs(this.ball.x - this.p2.x) < this.p2.w / 2 + 8) {
        SFX.move();
        this.hits++;
        const mult = this.hits % 3 === 0 ? 1.12 : 1.02;
        this.ball.vx = ((this.ball.x - this.p2.x) / (this.p2.w / 2)) * 5.4;
        this.ball.vy = Math.min(11.5, Math.abs(this.ball.vy) * mult);
      }

      if (this.ball.y < 0) {
        SFX.goal();
        this.p1.score++;
        Core.spawnParticles(this.particles, this.ball.x, 15, '#fde047', 20);
        this.updateHUD();
        if (this.p1.score >= this.targetPts) {
          if (this.mission < 20) {
            this.api.unlockLevel(this.mission + 1);
            Core.toast('🎉 Mission ' + this.mission + ' Cleared!');
            this.setupLevel(this.mission + 1);
          } else {
            this.running = false;
            return this.api.onWin('P1 (Ping Pong Master - 20 Missions!)');
          }
        } else this.resetBall(1);
      } else if (this.ball.y > 400) {
        SFX.capture();
        this.p2.score++;
        this.updateHUD();
        if (this.p2.score >= this.targetPts) {
          Core.toast('💥 মিশন ব্যর্থ! আবার চেষ্টা করুন');
          this.setupLevel(this.mission);
        } else this.resetBall(-1);
      }
    }

    const ctx = this.ctx;
    ctx.fillStyle = '#04130f'; ctx.fillRect(0, 0, 340, 400);
    ctx.strokeStyle = 'rgba(253,224,71,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 200); ctx.lineTo(340, 200); ctx.stroke();
    if (this.blocker) { ctx.fillStyle = '#f59e0b'; ctx.fillRect(this.blocker.x, this.blocker.y, this.blocker.w, this.blocker.h); }
    ctx.fillStyle = '#ef4444'; ctx.fillRect(this.p2.x - this.p2.w / 2, 24, this.p2.w, 12);
    ctx.fillStyle = '#10b981'; ctx.fillRect(this.p1.x - this.p1.w / 2, 364, this.p1.w, 12);
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(this.ball.x, this.ball.y, 9, 0, Math.PI * 2); ctx.fill();
    Core.updateAndDrawParticles(ctx, this.particles);
    requestAnimationFrame(() => this.loop());
  },
  destroy() {
    this.running = false;
    this.canvas.removeEventListener('touchstart', this.touchHandler);
    this.canvas.removeEventListener('touchmove', this.touchHandler);
  }
};


