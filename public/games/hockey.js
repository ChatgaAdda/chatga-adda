window.GameModules = window.GameModules || {};
window.GameModules.hockey = {
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.mySlot = api.mySlot || 0;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 340;
    this.canvas.height = 420;
    this.ctx = this.canvas.getContext('2d');
    api.stage.appendChild(this.canvas);
    const sideHint = this.isOnline
      ? (this.mySlot === 0 ? '🟢 আপনার দিক: নিচের সবুজ প্যাডেল (7 Goals)' : '🔴 আপনার দিক: উপরের লাল প্যাডেল (7 Goals)')
      : '🏒 ১০ গোলে জয়! (আঙুল দিয়ে প্যাডেল মুভ করুন)';
    api.controls.innerHTML = '<div style="font-size:12px; font-weight:800; color:#fde047;">' + sideHint + '</div>';
    this.targetGoals = this.isOnline ? 7 : 10;
    this.puck = { x: 170, y: 210, vx: 3.6, vy: 4.2, r: 14 };
    this.p1 = { x: 170, y: 370, r: 25, score: 0 };
    this.p2 = { x: 170, y: 50, r: 25, score: 0 };
    this.particles = new Array();
    this.paused = false;
    this.cornerTimer = 0;
    this.running = true;
    this.api.setTurn('Target: ' + this.targetGoals + ' Goals', '#047857');
    if (this.api.updateScore) this.api.updateScore(0, 0, 'P1: 0 | P2: 0');
    this.touchMove = (e) => {
      if (window.isGamePaused) return;
      e.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      const midScreen = window.innerHeight / 2;
      for (let i = 0; i < e.touches.length; i++) {
        const t = e.touches.item(i);
        const tx = (t.clientX - rect.left) * (340 / rect.width);
        const ty = (t.clientY - rect.top) * (420 / rect.height);
        if (this.isOnline) {
          if (this.mySlot === 0) {
            this.p1.x = Math.max(32, Math.min(308, tx));
            this.p1.y = Math.max(235, Math.min(390, ty));
          } else {
            this.p2.x = Math.max(32, Math.min(308, tx));
            this.p2.y = Math.max(30, Math.min(185, ty));
          }
          this.api.syncMove({ p1: this.p1, p2: this.p2, puck: this.puck });
        } else {
          if (t.clientY >= midScreen) {
            this.p1.x = Math.max(32, Math.min(308, tx));
            this.p1.y = Math.max(235, Math.min(390, ty));
          } else if (this.api.mode !== 'offline_bot') {
            this.p2.x = Math.max(32, Math.min(308, tx));
            this.p2.y = Math.max(30, Math.min(185, ty));
          }
        }
      }
    };
    this.canvas.addEventListener('touchstart', this.touchMove, { passive: false });
    this.canvas.addEventListener('touchmove', this.touchMove, { passive: false });
    this.loop();
  },
  onRemoteState(st) {
    if (!st) return;
    if (this.mySlot === 0) {
      if (st.p2) { this.p2.x = st.p2.x; this.p2.y = st.p2.y; }
    } else {
      if (st.p1) { this.p1.x = st.p1.x; this.p1.y = st.p1.y; }
      if (st.puck) this.puck = st.puck;
      if (st.p1 && st.p2) {
        this.p1.score = st.p1.score;
        this.p2.score = st.p2.score;
        if (this.api.updateScore) {
          this.api.updateScore(this.p1.score, this.p2.score, 'P1: ' + this.p1.score + ' | P2: ' + this.p2.score);
        }
        if (this.p1.score >= this.targetGoals) { this.running = false; this.api.onWin('P1 (Bottom)'); }
        if (this.p2.score >= this.targetGoals) { this.running = false; this.api.onWin('P2 (Top)'); }
      }
    }
  },
  triggerGoal(scorer, dirY) {
    SFX.goal();
    this.paused = true;
    if (scorer === 1) {
      this.p1.score++;
      Core.spawnParticles(this.particles, this.puck.x, 20, '#fde047', 24);
    } else {
      this.p2.score++;
      Core.spawnParticles(this.particles, this.puck.x, 400, '#ef4444', 24);
    }
    this.puck.x = 170;
    this.puck.y = 210;
    this.puck.vx = 0;
    this.puck.vy = 0;
    if (this.api.updateScore) {
      this.api.updateScore(this.p1.score, this.p2.score, 'P1: ' + this.p1.score + ' | P2: ' + this.p2.score);
    }
    this.api.setTurn('Goal! ' + this.p1.score + '-' + this.p2.score, '#047857');
    if (this.isOnline) this.api.syncMove({ p1: this.p1, p2: this.p2, puck: this.puck });
    if (this.p1.score >= this.targetGoals) {
      this.running = false;
      return this.api.onWin(this.isOnline ? 'P1 (Bottom)' : 'P1 (রাউজান)');
    }
    if (this.p2.score >= this.targetGoals) {
      this.running = false;
      return this.api.onWin(this.isOnline ? 'P2 (Top)' : 'P2 (রাঙ্গুনিয়া)');
    }
    setTimeout(() => {
      if (!this.running) return;
      this.puck.vx = (Math.random() > 0.5 ? 1 : -1) * 3.6;
      this.puck.vy = dirY * 4.3;
      this.paused = false;
    }, 850);
  },
  checkHit(pad, isBot = false) {
    const dx = this.puck.x - pad.x;
    const dy = this.puck.y - pad.y;
    const dist = Math.hypot(dx, dy);
    if (dist < this.puck.r + pad.r && dist > 0) {
      SFX.move();
      const nx = dx / dist;
      const ny = dy / dist;
      const spd = Math.min(10.5, Math.hypot(this.puck.vx, this.puck.vy) * 1.05 + 0.6);
      this.puck.vx = nx * spd;
      this.puck.vy = isBot ? Math.max(3.5, Math.abs(ny * spd)) : ny * spd;
      this.puck.x = pad.x + nx * (this.puck.r + pad.r + 3);
      this.puck.y = pad.y + ny * (this.puck.r + pad.r + 3);
    }
  },
  loop() {
    if (!this.running) return;
    if (!window.isGamePaused) {
      const canSim = !this.isOnline || this.mySlot === 0;
      if (this.api.mode === 'offline_bot') {
        const safeX = Math.max(58, Math.min(282, this.puck.x));
        const safeY = this.puck.y < 180 ? Math.max(38, Math.min(130, this.puck.y - 24)) : 48;
        this.p2.x += (safeX - this.p2.x) * 0.1;
        this.p2.y += (safeY - this.p2.y) * 0.08;
      }
      if (canSim && !this.paused) {
        this.puck.x += this.puck.vx;
        this.puck.y += this.puck.vy;
        const nearCorner = (this.puck.x < 55 || this.puck.x > 285) && (this.puck.y < 55 || this.puck.y > 365);
        if (nearCorner) {
          this.cornerTimer++;
          if (this.cornerTimer > 80) {
            this.puck.vx = (170 - this.puck.x) * 0.05;
            this.puck.vy = (210 - this.puck.y) * 0.05;
            this.cornerTimer = 0;
          }
        } else {
          this.cornerTimer = 0;
        }
        const inGoal = this.puck.x > 105 && this.puck.x < 235;
        if (this.puck.y <= 20 && inGoal) this.triggerGoal(1, 1);
        else if (this.puck.y >= 400 && inGoal) this.triggerGoal(2, -1);
        else {
          if (this.puck.x <= 20) { this.puck.x = 20; this.puck.vx = Math.abs(this.puck.vx); }
          if (this.puck.x >= 320) { this.puck.x = 320; this.puck.vx = -Math.abs(this.puck.vx); }
          if (this.puck.y <= 20) { this.puck.y = 20; this.puck.vy = Math.abs(this.puck.vy); }
          if (this.puck.y >= 400) { this.puck.y = 400; this.puck.vy = -Math.abs(this.puck.vy); }
          this.checkHit(this.p1, false);
          this.checkHit(this.p2, this.api.mode === 'offline_bot');
        }
        if (this.isOnline) this.api.syncMove({ p1: this.p1, p2: this.p2, puck: this.puck });
      }
    }
    const ctx = this.ctx;
    ctx.fillStyle = '#031510'; ctx.fillRect(0, 0, 340, 420);
    ctx.strokeStyle = 'rgba(16,185,129,0.35)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 210); ctx.lineTo(340, 210); ctx.stroke();
    ctx.beginPath(); ctx.arc(170, 210, 44, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ef4444'; ctx.fillRect(105, 0, 130, 8);
    ctx.fillStyle = '#22c55e'; ctx.fillRect(105, 412, 130, 8);
    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(this.p2.x, this.p2.y, this.p2.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(this.p1.x, this.p1.y, this.p1.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(this.puck.x, this.puck.y, this.puck.r, 0, Math.PI * 2); ctx.fill();
    Core.updateAndDrawParticles(ctx, this.particles);
    requestAnimationFrame(() => this.loop());
  },
  destroy() {
    this.running = false;
    this.canvas.removeEventListener('touchstart', this.touchMove);
    this.canvas.removeEventListener('touchmove', this.touchMove);
  }
};
