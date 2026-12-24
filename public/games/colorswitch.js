window.GameModules = window.GameModules || {};

window.GameModules.colorswitch = {
  init(api) {
    this.api = api;
    if (api && api.unlockLevel) {
      for (let lv = 1; lv <= 15; lv++) api.unlockLevel(lv);
    }
    this.canvas = document.createElement('canvas');
    this.canvas.width = 340;
    this.canvas.height = 365;
    this.canvas.style.cssText = 'width:100%; max-width:360px; height:auto; border-radius:16px; border:2px solid #f59e0b; touch-action:none;';
    this.ctx = this.canvas.getContext('2d');
    api.stage.appendChild(this.canvas);

    let lvlOpts = '';
    for (let i = 1; i <= 15; i++) {
      const sel = (api.startLevel || 1) === i ? 'selected' : '';
      lvlOpts += `<option value="${i}" ${sel}>Level ${i}/15 (Unlocked)</option>`;
    }

    api.controls.innerHTML =
      '<div style="padding:2px 6px 28px;">' +
        '<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">' +
          `<select id="csLvlSel" onchange="GameModules.colorswitch.setupLevel(Number(this.value))" style="background:#0f172a; color:#fde047; border:1px solid #f59e0b; padding:5px 8px; border-radius:8px; font-size:11.5px; font-weight:800;">${lvlOpts}</select>` +
          '<span style="font-size:11.5px; font-weight:800; color:#fde047;">🎡 বলের রঙ দিয়ে পার হোন!</span>' +
        '</div>' +
        '<button class="full-btn btn-gold" style="margin:0; height:52px; font-size:16px; border-radius:14px;" onpointerdown="GameModules.colorswitch.bounce()" onclick="GameModules.colorswitch.bounce()">⬆️ TAP TO BOUNCE</button>' +
      '</div>';

    this.palette = new Array('#ef4444', '#eab308', '#22c55e', '#3b82f6');
    this.score = 0;
    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.bounce();
    });
    this.setupLevel(api.startLevel || 1);
    this.running = true;
    this.loop();
  },

  setupLevel(lvl) {
    this.level = Math.min(15, Math.max(1, lvl));
    const sel = document.getElementById('csLvlSel');
    if (sel) sel.value = String(this.level);
    this.ball = { y: 325, vy: 0, colorIdx: (this.level - 1) % 4 };
    const spd = 0.016 + this.level * 0.0018;
    this.ring = { y: 165, r: 68, rot: 0, speed: spd * (this.level % 2 === 0 ? -1 : 1) };
    this.starGot = false;
    this.updateHUD();
  },
  updateHUD() {
    this.api.setTurn('Lvl ' + this.level + '/15', this.palette.at(this.ball.colorIdx));
    if (this.api.updateScore) {
      this.api.updateScore(this.score, 0, 'Score: ' + this.score);
    }
  },

  bounce() {
    if (!this.running || window.isGamePaused) return;
    SFX.move();
    this.ball.vy = -5.4;
  },

  loop() {
    if (!this.running) return;
    if (!window.isGamePaused) {
      this.ring.rot = (this.ring.rot + this.ring.speed + Math.PI * 2) % (Math.PI * 2);
      this.ball.vy += 0.22;
      this.ball.y += this.ball.vy;

      if (this.ball.y > 344) {
        this.ball.y = 344;
        this.ball.vy = 0;
      }

      if (!this.starGot && Math.abs(this.ball.y - this.ring.y) < 18) {
        this.starGot = true;
        SFX.coin();
        this.score += 50;
        this.updateHUD();
      }

      const distY = Math.abs(this.ball.y - this.ring.y);
      if (distY > this.ring.r - 9 && distY < this.ring.r + 9) {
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
        this.updateHUD();
        if (this.level < 15) {
          if (this.api.unlockLevel) this.api.unlockLevel(this.level + 1);
          Core.toast('🎉 Level ' + this.level + ' Cleared!');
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
    ctx.fillRect(0, 0, 340, 365);

    ctx.fillStyle = '#fde047';
    ctx.fillRect(60, 35, 220, 6);

    ctx.lineWidth = 13;
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = this.palette.at(i);
      ctx.beginPath();
      ctx.arc(170, this.ring.y, this.ring.r, this.ring.rot + i * (Math.PI / 2), this.ring.rot + (i + 1) * (Math.PI / 2));
      ctx.stroke();
    }

    if (!this.starGot) {
      ctx.fillStyle = '#fde047';
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⭐', 170, this.ring.y + 7);
    }

    ctx.fillStyle = this.palette.at(this.ball.colorIdx);
    ctx.beginPath();
    ctx.arc(170, this.ball.y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
  },

  destroy() { this.running = false; }
};
