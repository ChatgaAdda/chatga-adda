window.GameModules = window.GameModules || {};

window.GameModules.fruit = {
  init(api) {
    this.api = api;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 340;
    this.canvas.height = 380;
    this.ctx = this.canvas.getContext('2d');
    api.stage.appendChild(this.canvas);

    api.controls.innerHTML =
      '<div style="display:flex; justify-content:space-between; font-size:12px; font-weight:800; color:#fde047;">' +
        '<span id="frHud">Level 1/15 • Target: 100</span>' +
        '<span>🍉 আঙুল ঘষে ফল কাটুন (💣 বোমা সাবধান!)</span>' +
      '</div>';

    this.fruitsList = ['🍉','🍎','🍊','🍋','🍓','🍍'];
    this.particles = [];
    this.trail = [];
    this.score = 0;
    this.setupLevel(api.startLevel || 1);

    this.sliceHandler = (e) => {
      if (window.isGamePaused) return;
      e.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      const pt = e.touches ? e.touches[0] : e;
      const x = (pt.clientX - rect.left) * (340 / rect.width);
      const y = (pt.clientY - rect.top) * (380 / rect.height);
      this.trail.push({ x, y, life: 1 });
      this.checkSlice(x, y);
    };

    this.canvas.addEventListener('touchmove', this.sliceHandler, { passive: false });
    this.canvas.addEventListener('mousemove', (e) => { if (e.buttons === 1) this.sliceHandler(e); });

    this.running = true;
    this.loop();
  },

  setupLevel(lvl) {
    this.level = Math.min(15, Math.max(1, lvl));
    this.items = [];
    this.levelScore = 0;
    this.targetScore = 80 + this.level * 20;
    this.tick = 0;
    this.updateHUD();
  },

  updateHUD() {
    this.api.setTurn('Lvl ' + this.level + '/15', '#15803d');
    if (this.api.updateScore) {
      this.api.updateScore(this.score, 0, 'Score: ' + this.score + ' | ' + this.levelScore + '/' + this.targetScore);
    }
    const h = document.getElementById('frHud');
    if (h) h.innerText = 'Level ' + this.level + '/15 • ' + this.levelScore + '/' + this.targetScore;
  },




  checkSlice(x, y) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (Math.hypot(x - it.x, y - it.y) < 26) {
        if (it.isBomb) {
          SFX.capture();
          Core.spawnParticles(this.particles, it.x, it.y, '#ef4444', 28);
          Core.toast('💣 বোমা ফেটেছে! লেভেল রিস্টার্ট হচ্ছে...');
          this.setupLevel(this.level);
          return;
        }
        SFX.coin();
        Core.spawnParticles(this.particles, it.x, it.y, '#fde047', 16);
        this.items.splice(i, 1);
        this.score += 10;
        this.levelScore += 10;
        this.updateHUD();

        if (this.levelScore >= this.targetScore) {
          SFX.goal();
          if (this.level < 15) {
            this.api.unlockLevel(this.level + 1);
            Core.toast('🎉 Level ' + this.level + ' Cleared!');
            this.setupLevel(this.level + 1);
          } else {
            this.running = false;
            return this.api.onWin('P1 (Fruit Ninja Master!)');
          }
        }
      }
    }
  },

  loop() {
    if (!this.running) return;
    if (!window.isGamePaused) {
      this.tick++;
      const spawnRate = Math.max(24, 55 - this.level * 2);
      if (this.tick % spawnRate === 0) {
        const isBomb = Math.random() < Math.min(0.32, 0.12 + this.level * 0.012);
        this.items.push({
          x: 45 + Math.random() * 250,
          y: 385,
          vx: (Math.random() - 0.5) * 3.2,
          vy: -(8.2 + Math.random() * 2.5),
          isBomb,
          icon: isBomb ? '💣' : this.fruitsList[Math.floor(Math.random() * this.fruitsList.length)]
        });
      }

      for (let i = this.items.length - 1; i >= 0; i--) {
        const it = this.items[i];
        it.x += it.vx;
        it.y += it.vy;
        it.vy += 0.22;
        if (it.y > 410) this.items.splice(i, 1);
      }

      for (let i = this.trail.length - 1; i >= 0; i--) {
        this.trail[i].life -= 0.08;
        if (this.trail[i].life <= 0) this.trail.splice(i, 1);
      }
    }

    this.draw();
    requestAnimationFrame(() => this.loop());
  },

  draw() {
    const ctx = this.ctx;
    ctx.fillStyle = '#071c15';
    ctx.fillRect(0, 0, 340, 380);

    ctx.font = '32px sans-serif';
    ctx.textAlign = 'center';
    this.items.forEach((it) => ctx.fillText(it.icon, it.x, it.y + 10));

    this.trail.forEach((t) => {
      ctx.save();
      ctx.globalAlpha = t.life;
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(t.x, t.y, 5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    Core.updateAndDrawParticles(ctx, this.particles);
  },

  destroy() {
    this.running = false;
    this.canvas.removeEventListener('touchmove', this.sliceHandler);
  }
};




