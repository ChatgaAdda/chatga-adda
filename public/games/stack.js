window.GameModules = window.GameModules || {};

window.GameModules.stack = {
  init(api) {
    this.api = api;
    this.lastDropTime = 0;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 340;
    this.canvas.height = 365;
    this.canvas.style.cssText = 'width:100%; max-width:360px; height:auto; border-radius:16px; border:2px solid #f59e0b; touch-action:none;';
    this.ctx = this.canvas.getContext('2d');
    api.stage.appendChild(this.canvas);

    api.controls.innerHTML =
      '<div style="padding:2px 6px 28px;">' +
        '<div style="display:flex; justify-content:space-between; font-size:12px; font-weight:800; color:#fde047; margin-bottom:6px;">' +
          '<span id="stHud">Level 1/15 • Target: 7</span>' +
          '<span>🏗️ ঠিক সময়ে ট্যাপ করে ব্লক বসান!</span>' +
        '</div>' +
        '<button class="full-btn btn-gold" style="margin:0; height:52px; font-size:16px; border-radius:14px;" onpointerdown="GameModules.stack.dropBlock(event)">⬇️ DROP BLOCK</button>' +
      '</div>';

    this.score = 0;
    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.dropBlock(e);
    });
    this.setupLevel(api.startLevel || 1);
    this.running = true;
    this.loop();
  },

  setupLevel(lvl) {
    this.level = Math.min(15, Math.max(1, lvl));
    this.targetHeight = 6 + this.level;
    this.blocks = new Array({ x: 95, y: 335, w: 150, color: '#10b981' });
    this.spawnNext();
    this.updateHUD();
  },

  spawnNext() {
    const top = this.blocks.at(this.blocks.length - 1);
    const hues = new Array('#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7');
    this.cur = {
      x: 10,
      y: top.y - 22,
      w: top.w,
      vx: (2.2 + this.level * 0.18) * (this.blocks.length % 2 === 0 ? 1 : -1),
      color: hues.at(this.blocks.length % hues.length)
    };
    if (this.cur.vx < 0) this.cur.x = 330 - this.cur.w;
  },
  updateHUD() {
    const built = this.blocks.length - 1;
    this.api.setTurn('Lvl ' + this.level + '/15', '#b45309');
    if (this.api.updateScore) {
      this.api.updateScore(this.score, 0, 'Score: ' + this.score + ' | ' + built + '/' + this.targetHeight);
    }
    const h = document.getElementById('stHud');
    if (h) h.innerText = 'Level ' + this.level + '/15 • ' + built + '/' + this.targetHeight;
  },

  dropBlock(e) {
    if (e && e.preventDefault) e.preventDefault();
    const now = performance.now();
    if (now - this.lastDropTime < 220) return;
    this.lastDropTime = now;

    if (!this.running || window.isGamePaused || !this.cur) return;
    const prev = this.blocks.at(this.blocks.length - 1);
    const diff = Math.abs(this.cur.x - prev.x);

    let overlapLeft = Math.max(prev.x, this.cur.x);
    let overlapRight = Math.min(prev.x + prev.w, this.cur.x + this.cur.w);
    let overlapW = overlapRight - overlapLeft;

    if (diff <= 6) {
      overlapLeft = prev.x;
      overlapW = prev.w;
      Core.toast('✨ PERFECT! +30');
      this.score += 10;
    }

    if (overlapW <= 4) {
      SFX.capture();
      Core.toast('💥 ব্লক মিস হয়েছে! আবার চেষ্টা করুন');
      return this.setupLevel(this.level);
    }

    SFX.coin();
    this.score += 20;
    this.blocks.push({ x: overlapLeft, y: this.cur.y, w: overlapW, color: this.cur.color });

    if (this.blocks.length > 10) {
      this.blocks.forEach((b) => (b.y += 22));
    }

    const built = this.blocks.length - 1;
    this.updateHUD();

    if (built >= this.targetHeight) {
      SFX.goal();
      if (this.level < 15) {
        if (this.api.unlockLevel) this.api.unlockLevel(this.level + 1);
        Core.toast('🎉 Level ' + this.level + ' Tower Complete!');
        return this.setupLevel(this.level + 1);
      } else {
        this.running = false;
        return this.api.onWin('P1 (Stack Architect - 15 Levels!)');
      }
    }

    this.spawnNext();
  },

  loop() {
    if (!this.running) return;
    if (!window.isGamePaused && this.cur) {
      this.cur.x += this.cur.vx;
      if (this.cur.x <= 4 || this.cur.x + this.cur.w >= 336) {
        this.cur.vx *= -1;
      }
    }
    this.draw();
    requestAnimationFrame(() => this.loop());
  },

  draw() {
    const ctx = this.ctx;
    ctx.fillStyle = '#04130f';
    ctx.fillRect(0, 0, 340, 365);

    this.blocks.forEach((b) => {
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x, b.y, b.w, 20);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(b.x, b.y, b.w, 5);
    });

    if (this.cur) {
      ctx.fillStyle = this.cur.color;
      ctx.fillRect(this.cur.x, this.cur.y, this.cur.w, 20);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(this.cur.x, this.cur.y, this.cur.w, 20);
    }
  },

  destroy() { this.running = false; }
};
