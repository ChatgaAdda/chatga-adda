window.GameModules = window.GameModules || {};
window.GameModules.brickblast = {
  raf: null,
  init(api) {
    this.api = api;
    this.level = Math.min(15, Math.max(1, api.startLevel || 1));
    this.score = 0;
    api.stage.innerHTML = `<canvas id="bbCanvas" width="340" height="430" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    api.controls.innerHTML =
      '<div style="display:flex; justify-content:space-between; font-size:12px; font-weight:900; color:#fde047;">' +
        '<span id="bbHud">Level 1/15 • Balls: 5</span>' +
        '<span>👆 ট্যাপ বা ড্র্যাগ করে নিশানা ঠিক করুন</span>' +
      '</div>';
    this.canvas = document.getElementById('bbCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.aimAng = -Math.PI / 2;
    this.shooting = false;

    const aimFn = (clientX, clientY) => {
      if (this.shooting || window.isGamePaused) return;
      const rect = this.canvas.getBoundingClientRect();
      const nx = ((clientX - rect.left) / rect.width) * 340;
      const ny = ((clientY - rect.top) / rect.height) * 430;
      const dx = nx - this.cannonX;
      const dy = Math.min(-25, ny - 405);
      this.aimAng = Math.atan2(dy, dx);
    };

    this.canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      aimFn(e.touches.item(0).clientX, e.touches.item(0).clientY);
    }, { passive: false });

    this.canvas.addEventListener('touchend', (e) => {
      e.preventDefault();
      this.fireVolley();
    }, { passive: false });

    this.canvas.addEventListener('mousemove', (e) => {
      if (e.buttons === 1) aimFn(e.clientX, e.clientY);
    });

    this.canvas.addEventListener('mouseup', (e) => {
      aimFn(e.clientX, e.clientY);
      this.fireVolley();
    });

    this.setupLevel(this.level);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupLevel(lvl) {
    this.level = Math.min(15, Math.max(1, lvl));
    this.cannonX = 170;
    this.ballCount = 4 + this.level;
    this.balls = new Array();
    this.blocks = new Array();
    this.shooting = false;
    this.spawnQueue = 0;
    this.spawnTick = 0;
    this.addRow();
    this.addRow();
    if (this.level >= 4) this.addRow();
    this.updateHUD();
  },
  addRow() {
    this.blocks.forEach((b) => { b.y += 42; });
    const cols = 6;
    const w = 48, h = 34;
    for (let c = 0; c < cols; c++) {
      if (Math.random() < 0.72) {
        const hp = this.ballCount + Math.floor(Math.random() * (this.level + 2));
        this.blocks.push({ x: 14 + c * 53, y: 24, w, h, hp, maxHp: hp });
      }
    }
    if (this.blocks.some((b) => b.y + b.h >= 385)) {
      SFX.capture();
      Core.toast('💥 ব্লক নিচে নেমে এসেছে! লেভেল রিস্টার্ট হচ্ছে...');
      this.setupLevel(this.level);
    }
  },
  updateHUD() {
    this.api.setTurn(`Lvl ${this.level}/15`, '#d97706');
    this.api.updateScore(this.score, 0, `Score: ${this.score} • 💣${this.ballCount}`);
    const el = document.getElementById('bbHud');
    if (el) el.innerText = `Level ${this.level}/15 • Balls: ${this.ballCount}`;
  },
  fireVolley() {
    if (this.shooting || window.isGamePaused) return;
    SFX.move();
    this.shooting = true;
    this.spawnQueue = this.ballCount;
    this.spawnTick = 0;
    this.nextCannonX = null;
  },
  loop() {
    if (!this.canvas) return;
    if (!window.isGamePaused) {
      if (this.shooting) {
        if (this.spawnQueue > 0) {
          this.spawnTick++;
          if (this.spawnTick % 5 === 1) {
            this.spawnQueue--;
            this.balls.push({
              x: this.cannonX,
              y: 405,
              vx: Math.cos(this.aimAng) * 7.5,
              vy: Math.sin(this.aimAng) * 7.5,
              r: 6
            });
          }
        }
        for (let i = this.balls.length - 1; i >= 0; i--) {
          const b = this.balls.at(i);
          b.x += b.vx;
          b.y += b.vy;
          if (b.x < 10 + b.r) { b.x = 10 + b.r; b.vx = Math.abs(b.vx); }
          if (b.x > 330 - b.r) { b.x = 330 - b.r; b.vx = -Math.abs(b.vx); }
          if (b.y < 10 + b.r) { b.y = 10 + b.r; b.vy = Math.abs(b.vy); }

          for (let j = this.blocks.length - 1; j >= 0; j--) {
            const bl = this.blocks.at(j);
            if (b.x + b.r > bl.x && b.x - b.r < bl.x + bl.w && b.y + b.r > bl.y && b.y - b.r < bl.y + bl.h) {
              const overlapLeft = b.x + b.r - bl.x;
              const overlapRight = bl.x + bl.w - (b.x - b.r);
              const overlapTop = b.y + b.r - bl.y;
              const overlapBottom = bl.y + bl.h - (b.y - b.r);
              const minO = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);
              if (minO === overlapLeft || minO === overlapRight) b.vx *= -1;
              else b.vy *= -1;

              bl.hp--;
              this.score += 10;
              SFX.click();
              if (bl.hp <= 0) {
                Core.spawnParticles(this.particles, bl.x + bl.w / 2, bl.y + bl.h / 2, '#fde047', 10);
                this.blocks.splice(j, 1);
                SFX.coin();
              }
              this.updateHUD();
              break;
            }
          }

          if (b.y >= 412) {
            if (this.nextCannonX === null) {
              this.nextCannonX = Math.max(25, Math.min(315, b.x));
            }
            this.balls.splice(i, 1);
          }
        }

        if (this.spawnQueue === 0 && this.balls.length === 0) {
          this.shooting = false;
          if (this.nextCannonX !== null) this.cannonX = this.nextCannonX;
          if (this.blocks.length === 0) {
            SFX.win();
            if (this.level < 15) {
              this.api.unlockLevel(this.level + 1);
              Core.toast(`🎉 Level ${this.level} Cleared!`);
              this.setupLevel(this.level + 1);
            } else {
              cancelAnimationFrame(this.raf);
              return this.api.onWin('P1 (Brick Blast Master - 15 Levels!)');
            }
          } else {
            this.addRow();
          }
        }
      }
    }

    const ctx = this.ctx;
    ctx.fillStyle = '#04130f';
    ctx.fillRect(0, 0, 340, 430);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3;
    ctx.strokeRect(8, 8, 324, 414);

    if (!this.shooting) {
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
      ctx.setLineDash(new Array(6, 6));
      ctx.beginPath();
      ctx.moveTo(this.cannonX, 405);
      ctx.lineTo(this.cannonX + Math.cos(this.aimAng) * 140, 405 + Math.sin(this.aimAng) * 140);
      ctx.stroke();
      ctx.setLineDash(new Array());
    }

    this.blocks.forEach((bl) => {
      const ratio = Math.min(1, bl.hp / Math.max(1, bl.maxHp));
      ctx.fillStyle = ratio > 0.6 ? '#ef4444' : ratio > 0.3 ? '#f59e0b' : '#10b981';
      ctx.beginPath();
      ctx.roundRect(bl.x, bl.y, bl.w, bl.h, 6);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(bl.hp), bl.x + bl.w / 2, bl.y + 22);
    });

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(this.cannonX, 408, 12, Math.PI, 0);
    ctx.fill();

    ctx.fillStyle = '#fde047';
    this.balls.forEach((b) => {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    });

    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() {
    cancelAnimationFrame(this.raf);
    this.canvas = null;
  }
};
