window.GameModules = window.GameModules || {};

window.GameModules.brick = {
  init(api) {
    this.api = api;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 360;
    this.canvas.height = 430;
    this.canvas.style.cssText = 'width:100%; max-width:380px; height:auto;';
    this.ctx = this.canvas.getContext('2d');
    api.stage.appendChild(this.canvas);

    api.controls.innerHTML =
      '<div style="padding:2px 6px 28px;">' +
        '<div style="display:flex; justify-content:space-between; font-size:12px; font-weight:800; color:#fde047; margin-bottom:6px;">' +
          '<span id="bkHud">Level 1/15 • ❤️3</span>' +
          '<span>🧱 প্যাডেল সরিয়ে সব ইট ভাঙুন</span>' +
        '</div>' +
        '<div style="display:grid; grid-template-columns:1fr 1fr; gap:16px;">' +
          '<button class="pad-btn" style="height:54px;" onpointerdown="GameModules.brick.keys.left=true" onpointerup="GameModules.brick.keys.left=false" onpointerleave="GameModules.brick.keys.left=false" onpointercancel="GameModules.brick.keys.left=false">◀ LEFT</button>' +
          '<button class="pad-btn" style="height:54px;" onpointerdown="GameModules.brick.keys.right=true" onpointerup="GameModules.brick.keys.right=false" onpointerleave="GameModules.brick.keys.right=false" onpointercancel="GameModules.brick.keys.right=false">RIGHT ▶</button>' +
        '</div>' +
      '</div>';

    this.keys = { left: false, right: false };
    this.lives = 3;
    this.score = 0;
    this.paddle = { x: 180, w: 82, h: 12 };
    this.balls = new Array();
    this.bricks = new Array();
    this.powerups = new Array();
    this.particles = new Array();

    this.moveHandler = (e) => {
      if (window.isGamePaused) return;
      e.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      const clientX = e.touches ? e.touches.item(0).clientX : e.clientX;
      const tx = (clientX - rect.left) * (360 / rect.width);
      this.paddle.x = Math.max(this.paddle.w / 2, Math.min(360 - this.paddle.w / 2, tx));
    };
    this.canvas.addEventListener('touchmove', this.moveHandler, { passive: false });
    this.canvas.addEventListener('mousemove', this.moveHandler);

    this.setupLevel(api.startLevel || 1);
    this.running = true;
    this.loop();
  },
  setupLevel(lvl) {
    this.level = Math.min(15, Math.max(1, lvl));
    this.paddle.w = 82;
    this.balls = new Array({ x: 180, y: 375, vx: 3.3 + this.level * 0.14, vy: -(4.0 + this.level * 0.14), r: 7 });
    this.powerups = new Array();
    this.bricks = new Array();
    const rows = Math.min(8, 4 + Math.floor(this.level / 2));
    const cols = 7;
    const colors = new Array('#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#a855f7');
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        this.bricks.push({
          x: 13 + c * 49,
          y: 32 + r * 21,
          w: 44,
          h: 16,
          hp: this.level >= 6 && r === 0 ? 2 : 1,
          color: colors.at((r + this.level) % colors.length)
        });
      }
    }
    this.updateHUD();
  },

  updateHUD() {
    this.api.setTurn('Lvl ' + this.level + '/15', '#b45309');
    if (this.api.updateScore) {
      this.api.updateScore(this.score, 0, 'Score: ' + this.score + ' | ❤️' + this.lives);
    }
    const h = document.getElementById('bkHud');
    if (h) h.innerText = 'Level ' + this.level + '/15 • ❤️' + this.lives;
  },

  loop() {
    if (!this.running) return;
    if (!window.isGamePaused) {
      if (this.keys.left) this.paddle.x = Math.max(this.paddle.w / 2, this.paddle.x - 6.8);
      if (this.keys.right) this.paddle.x = Math.min(360 - this.paddle.w / 2, this.paddle.x + 6.8);

      for (let i = this.balls.length - 1; i >= 0; i--) {
        const b = this.balls.at(i);
        b.x += b.vx;
        b.y += b.vy;

        if (b.x < b.r || b.x > 360 - b.r) { b.vx *= -1; SFX.click(); }
        if (b.y < b.r) { b.vy *= -1; SFX.click(); }

        if (b.y > 395 && b.y < 416 && Math.abs(b.x - this.paddle.x) < this.paddle.w / 2 + b.r) {
          SFX.move();
          const offset = (b.x - this.paddle.x) / (this.paddle.w / 2);
          b.vx = offset * 5.4;
          b.vy = -Math.abs(b.vy);
        }

        for (let j = this.bricks.length - 1; j >= 0; j--) {
          const br = this.bricks.at(j);
          if (b.x + b.r > br.x && b.x - b.r < br.x + br.w && b.y + b.r > br.y && b.y - b.r < br.y + br.h) {
            b.vy *= -1;
            br.hp -= 1;
            SFX.coin();
            if (br.hp <= 0) {
              Core.spawnParticles(this.particles, br.x + 22, br.y + 8, br.color, 12);
              if (Math.random() < 0.18) {
                this.powerups.push({ x: br.x + 22, y: br.y, type: Math.random() > 0.5 ? 'multi' : 'wide' });
              }
              this.bricks.splice(j, 1);
              this.score += 15;
              this.updateHUD();
            }
            break;
          }
        }

        if (b.y > 436) this.balls.splice(i, 1);
      }
      if (this.balls.length === 0) {
        SFX.capture();
        this.lives -= 1;
        this.updateHUD();
        if (this.lives <= 0) {
          this.running = false;
          Core.toast('💥 গেম ওভার!');
          return Core.exitToLobby();
        }
        this.balls = new Array({ x: 180, y: 375, vx: 3.4, vy: -4.1, r: 7 });
      }

      for (let i = this.powerups.length - 1; i >= 0; i--) {
        const pw = this.powerups.at(i);
        pw.y += 2.6;
        if (Math.abs(pw.x - this.paddle.x) < this.paddle.w / 2 + 12 && Math.abs(pw.y - 404) < 16) {
          SFX.goal();
          if (pw.type === 'wide') this.paddle.w = Math.min(136, this.paddle.w + 30);
          else if (this.balls.length < 4) {
            const base = this.balls.at(0);
            this.balls.push({ x: base.x, y: base.y, vx: -base.vx, vy: base.vy, r: 7 });
          }
          this.powerups.splice(i, 1);
        } else if (pw.y > 436) {
          this.powerups.splice(i, 1);
        }
      }

      if (this.bricks.length === 0) {
        SFX.win();
        if (this.level < 15) {
          this.api.unlockLevel(this.level + 1);
          Core.toast('🎉 Level ' + this.level + ' Cleared!');
          this.setupLevel(this.level + 1);
        } else {
          this.running = false;
          return this.api.onWin('P1 (Brick Master - 15 Levels!)');
        }
      }
    }

    this.draw();
    requestAnimationFrame(() => this.loop());
  },

  draw() {
    const ctx = this.ctx;
    ctx.fillStyle = '#04130f';
    ctx.fillRect(0, 0, 360, 430);

    this.bricks.forEach((br) => {
      ctx.fillStyle = br.color;
      ctx.fillRect(br.x, br.y, br.w, br.h);
      if (br.hp > 1) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(br.x, br.y, br.w, br.h); }
    });

    this.powerups.forEach((pw) => {
      ctx.fillStyle = pw.type === 'wide' ? '#22c55e' : '#fde047';
      ctx.beginPath(); ctx.arc(pw.x, pw.y, 9, 0, Math.PI * 2); ctx.fill();
    });

    ctx.fillStyle = '#10b981';
    ctx.fillRect(this.paddle.x - this.paddle.w / 2, 402, this.paddle.w, this.paddle.h);

    ctx.fillStyle = '#fde047';
    this.balls.forEach((b) => { ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); });
    Core.updateAndDrawParticles(ctx, this.particles);
  },

  destroy() {
    this.running = false;
    this.canvas.removeEventListener('touchmove', this.moveHandler);
    this.canvas.removeEventListener('mousemove', this.moveHandler);
  }
};
