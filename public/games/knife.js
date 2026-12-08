window.GameModules = window.GameModules || {};

window.GameModules.knife = {
  init(api) {
    this.api = api;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 340;
    this.canvas.height = 380;
    this.ctx = this.canvas.getContext('2d');
    api.stage.appendChild(this.canvas);

    api.controls.innerHTML = `
      <div style="display:flex; justify-content:space-between; font-size:12px; font-weight:800; color:#fde047; margin-bottom:8px;">
        <span id="knHud">Level 1/15 • Knives: 6</span>
        <span>🗡️ বোর্ডে ট্যাপ করে ছুরি মারুন</span>
      </div>
      <button class="btn-gold" style="width:100%; padding:13px; border:none; border-radius:12px; font-weight:900; font-size:15px;" ontouchstart="GameModules.knife.throwKnife()" onclick="GameModules.knife.throwKnife()">🗡️ THROW KNIFE</button>
    `;

    this.score = 0;
    this.particles = [];
    this.canvas.onclick = () => this.throwKnife();
    this.setupLevel(api.startLevel || 1);
    this.running = true;
    this.loop();
  },

  setupLevel(lvl) {
    this.level = Math.min(15, Math.max(1, lvl));
    this.isBoss = this.level % 5 === 0;
    this.rot = 0;
    this.rotSpeed = (0.025 + this.level * 0.003) * (this.level % 2 === 0 ? -1 : 1);
    this.knivesLeft = 5 + Math.floor(this.level / 2);
    this.stuck = [];
    const preCount = Math.min(5, Math.floor(this.level / 3));
    for (let i = 0; i < preCount; i++) {
      this.stuck.push((Math.PI * 2 * i) / preCount);
    }
    this.flying = null;
    this.updateHUD();
  },

  updateHUD() {
    this.api.setTurn(`Score: ${this.score}`, '#991b1b');
    const h = document.getElementById('knHud');
    if (h) h.innerText = `${this.isBoss ? '👑 BOSS ' : ''}Level ${this.level}/15 • 🗡️${this.knivesLeft}`;
  },

  throwKnife() {
    if (!this.running || window.isGamePaused || this.flying || this.knivesLeft <= 0) return;
    SFX.move();
    this.flying = { y: 330 };
    this.knivesLeft -= 1;
    this.updateHUD();
  },

  loop() {
    if (!this.running) return;
    if (!window.isGamePaused) {
      if (this.isBoss && Math.random() < 0.02) this.rotSpeed *= -1;
      this.rot = (this.rot + this.rotSpeed) % (Math.PI * 2);

      if (this.flying) {
        this.flying.y -= 18;
        if (this.flying.y <= 185) {
          const hitAngle = (Math.PI / 2 - this.rot + Math.PI * 4) % (Math.PI * 2);
          const collision = this.stuck.some((ang) => {
            const diff = Math.abs(((ang - hitAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
            return diff < 0.24;
          });

          if (collision) {
            SFX.capture();
            this.flying = null;
            Core.toast('💥 ছুরিতে ছুরি লেগেছে! আবার চেষ্টা করুন');
            this.setupLevel(this.level);
          } else {
            SFX.coin();
            this.stuck.push(hitAngle);
            this.flying = null;
            this.score += 20;
            Core.spawnParticles(this.particles, 170, 185, '#fde047', 12);
            this.updateHUD();

            if (this.knivesLeft === 0) {
              SFX.goal();
              if (this.level < 15) {
                this.api.unlockLevel(this.level + 1);
                Core.toast(`🎉 Level ${this.level} Cleared!`);
                this.setupLevel(this.level + 1);
              } else {
                this.running = false;
                return this.api.onWin('P1 (Knife Master - 15 Levels!)');
              }
            }
          }
        }
      }
    }
    this.draw();
    requestAnimationFrame(() => this.loop());
  },

  draw() {
    const ctx = this.ctx;
    ctx.fillStyle = '#04130f';
    ctx.fillRect(0, 0, 340, 380);

    // Stuck knives
    this.stuck.forEach((ang) => {
      const a = ang + this.rot;
      ctx.save();
      ctx.translate(170, 130);
      ctx.rotate(a);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-3, 48, 6, 36);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-5, 76, 10, 12);
      ctx.restore();
    });

    // Spinning Wooden Log
    ctx.save();
    ctx.translate(170, 130);
    ctx.rotate(this.rot);
    ctx.fillStyle = this.isBoss ? '#991b1b' : '#92400e';
    ctx.beginPath(); ctx.arc(0, 0, 54, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath(); ctx.arc(0, 0, 38, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Flying or Ready Knife
    const ky = this.flying ? this.flying.y : 315;
    if (this.knivesLeft > 0 || this.flying) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(167, ky, 6, 34);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(165, ky + 34, 10, 12);
    }

    Core.updateAndDrawParticles(ctx, this.particles);
  },

  destroy() { this.running = false; }
};
