window.GameModules = window.GameModules || {};
window.GameModules.pinball = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(10, Math.max(1, api.startLevel || 1));
    this.scores = new Array(0, 0);
    this.ballsLeft = 3;
    this.lastSync = 0;
    this.flipLeft = false;
    this.flipRight = false;

    const arenas = new Array(
      { name: 'Chittagong Port', bg: '#04130f', wall: '#f59e0b', bumper: '#ef4444' },
      { name: 'Cox Neon', bg: '#0f172a', wall: '#38bdf8', bumper: '#f43f5e' },
      { name: 'Sajek Cloud', bg: '#1e1b4b', wall: '#a855f7', bumper: '#22c55e' },
      { name: 'Kaptai Dam', bg: '#022c22', wall: '#10b981', bumper: '#eab308' },
      { name: 'Karnaphuli Tunnel', bg: '#18181b', wall: '#f97316', bumper: '#06b6d4' }
    );
    this.arena = arenas.at((this.level - 1) % arenas.length);

    api.stage.innerHTML = `<canvas id="pbCanvas" width="340" height="430" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    api.controls.innerHTML =
      '<div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px;">' +
        '<button class="pad-btn" style="height:52px; font-size:15px;" ontouchstart="GameModules.pinball.flipLeft=true;SFX.click()" ontouchend="GameModules.pinball.flipLeft=false" onmousedown="GameModules.pinball.flipLeft=true" onmouseup="GameModules.pinball.flipLeft=false">◀ LEFT</button>' +
        '<button class="full-btn btn-gold" style="height:52px; margin:0; font-size:14px;" onclick="GameModules.pinball.launchBall()">🚀 LAUNCH</button>' +
        '<button class="pad-btn" style="height:52px; font-size:15px;" ontouchstart="GameModules.pinball.flipRight=true;SFX.click()" ontouchend="GameModules.pinball.flipRight=false" onmousedown="GameModules.pinball.flipRight=true" onmouseup="GameModules.pinball.flipRight=false">RIGHT ▶</button>' +
      '</div>';

    this.canvas = document.getElementById('pbCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.setupArena();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupArena() {
    this.targetScore = this.level * 600;
    this.ball = { x: 318, y: 360, vx: 0, vy: 0, r: 9, launched: false };
    this.bumpers = new Array(
      { x: 115, y: 120, r: 22, pts: 50, pulse: 0 },
      { x: 215, y: 120, r: 22, pts: 50, pulse: 0 },
      { x: 165, y: 185, r: 26, pts: 100, pulse: 0 },
      { x: 95, y: 235, r: 18, pts: 40, pulse: 0 },
      { x: 235, y: 235, r: 18, pts: 40, pulse: 0 }
    );
    this.enemySpinner = { x: 165, y: 72, w: 68, h: 10, ang: 0, spd: 0.04 + this.level * 0.008 };
    this.updateHUD();
  },
  updateHUD() {
    const mySc = this.scores.at(this.mySlot);
    if (this.isOnline) {
      this.api.setTurn('Online Pinball', '#b45309');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `P1: ${this.scores.at(0)} | P2: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`Arena ${this.level}/10`, '#b45309');
      this.api.updateScore(mySc, 0, `Score: ${mySc}/${this.targetScore} • Balls: ${this.ballsLeft}`);
    }
  },
  launchBall() {
    if (window.isGamePaused) return;
    if (!this.ball.launched) {
      SFX.move();
      this.ball.launched = true;
      this.ball.vy = -12.5 - Math.random() * 2;
      this.ball.vx = -2.2 - Math.random() * 1.5;
    }
  },

  onRemoteState(st) {
    if (st && typeof st.score === 'number') {
      const oppSlot = 1 - this.mySlot;
      this.scores.splice(oppSlot, 1, st.score);
      this.updateHUD();
    }
  },
  loop() {
    if (!this.canvas) return;
    if (!window.isGamePaused) {
      if (this.isOnline && window.onlineAutoBot) {
        if (!this.ball.launched) this.launchBall();
        this.flipLeft = this.ball.y > 330 && this.ball.x < 170;
        this.flipRight = this.ball.y > 330 && this.ball.x >= 170;
      }
      this.enemySpinner.ang += this.enemySpinner.spd;
      const b = this.ball;
      if (b.launched) {
        b.vy += 0.24;
        b.x += b.vx;
        b.y += b.vy;

        if (b.x < 16 + b.r) { b.x = 16 + b.r; b.vx = Math.abs(b.vx) * 0.9; SFX.click(); }
        if (b.x > 304 - b.r && b.y < 330) { b.x = 304 - b.r; b.vx = -Math.abs(b.vx) * 0.9; SFX.click(); }
        if (b.y < 16 + b.r) { b.y = 16 + b.r; b.vy = Math.abs(b.vy) * 0.9; SFX.click(); }

        if (b.y > 345 && b.y < 375 && b.x < 110) { b.y = 345; b.vy = -6; b.vx = 4.5; }
        if (b.y > 345 && b.y < 375 && b.x > 210 && b.x < 305) { b.y = 345; b.vy = -6; b.vx = -4.5; }

        if (this.flipLeft && b.y > 365 && b.y < 405 && b.x >= 85 && b.x <= 165) {
          b.vy = -11.5;
          b.vx = (b.x - 125) * 0.14;
          SFX.move();
        }
        if (this.flipRight && b.y > 365 && b.y < 405 && b.x >= 165 && b.x <= 245) {
          b.vy = -11.5;
          b.vx = (b.x - 205) * 0.14;
          SFX.move();
        }

        const sp = this.enemySpinner;
        if (Math.abs(b.x - sp.x) < sp.w / 2 + b.r && Math.abs(b.y - sp.y) < 14) {
          b.vx = Math.cos(sp.ang) * 7;
          b.vy = Math.abs(b.vy) + 3;
          SFX.capture();
        }

        this.bumpers.forEach((bmp) => {
          if (bmp.pulse > 0) bmp.pulse--;
          const dx = b.x - bmp.x, dy = b.y - bmp.y;
          const dist = Math.hypot(dx, dy);
          if (dist < b.r + bmp.r && dist > 0) {
            const nx = dx / dist, ny = dy / dist;
            b.x = bmp.x + nx * (b.r + bmp.r + 2);
            b.y = bmp.y + ny * (b.r + bmp.r + 2);
            b.vx = nx * 8.2;
            b.vy = ny * 8.2;
            bmp.pulse = 8;
            SFX.coin();
            Core.spawnParticles(this.particles, bmp.x, bmp.y, '#fde047', 12);
            this.scores.splice(this.mySlot, 1, this.scores.at(this.mySlot) + bmp.pts);
            this.updateHUD();
            const now = performance.now();
            if (this.isOnline && now - this.lastSync > 120) {
              this.lastSync = now;
              this.api.syncMove({ score: this.scores.at(this.mySlot) });
            }
          }
        });

        if (b.y > 435) {
          SFX.capture();
          if (this.isOnline) {
            this.ball = { x: 318, y: 360, vx: 0, vy: 0, r: 9, launched: false };
          } else {
            this.ballsLeft--;
            this.updateHUD();
            if (this.ballsLeft <= 0) {
              Core.toast('💥 সব বল শেষ! আবার চেষ্টা করুন');
              this.scores.splice(0, 1, 0);
              this.ballsLeft = 3;
              this.setupArena();
            } else {
              this.ball = { x: 318, y: 360, vx: 0, vy: 0, r: 9, launched: false };
            }
          }
        }

        if (!this.isOnline && this.scores.at(0) >= this.targetScore) {
          SFX.win();
          if (this.level < 10) {
            this.api.unlockLevel(this.level + 1);
            Core.toast(`🎉 Arena ${this.level} Cleared!`);
            this.level++;
            this.ballsLeft = 3;
            this.setupArena();
          } else {
            cancelAnimationFrame(this.raf);
            return this.api.onWin('P1 (Pinball Royal Champion!)');
          }
        }
      }
    }

    const ctx = this.ctx;
    ctx.fillStyle = this.arena.bg;
    ctx.fillRect(0, 0, 340, 430);
    ctx.strokeStyle = this.arena.wall;
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, 312, 408);
    ctx.beginPath(); ctx.moveTo(306, 110); ctx.lineTo(306, 420); ctx.stroke();

    const sp = this.enemySpinner;
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(sp.ang);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(-sp.w / 2, -5, sp.w, 10);
    ctx.restore();

    this.bumpers.forEach((bmp) => {
      ctx.fillStyle = bmp.pulse > 0 ? '#fde047' : this.arena.bumper;
      ctx.beginPath(); ctx.arc(bmp.x, bmp.y, bmp.r + (bmp.pulse > 0 ? 3 : 0), 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    });

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(95, 385);
    ctx.lineTo(155, this.flipLeft ? 365 : 398);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(225, 385);
    ctx.lineTo(165, this.flipRight ? 365 : 398);
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(this.ball.x, this.ball.y, this.ball.r, 0, Math.PI * 2); ctx.fill();
    Core.updateAndDrawParticles(ctx, this.particles);

    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() {
    cancelAnimationFrame(this.raf);
    this.canvas = null;
  }
};

