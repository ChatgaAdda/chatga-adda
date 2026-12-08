window.GameModules = window.GameModules || {};

window.GameModules.knife = {
  init(api) {
    this.api = api;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 340;
    this.canvas.height = 370;
    this.ctx = this.canvas.getContext('2d');
    api.stage.appendChild(this.canvas);

    api.controls.innerHTML = `
      <div style="display:flex; justify-content:space-between; font-size:12px; font-weight:800; color:#fde047; margin-bottom:6px;">
        <span id="knHud">Level 1/15 • 🗡️6</span>
        <span>⚠️ কাঠের শিল্ড ও পুরোনো ছুরি এড়িয়ে মারুন!</span>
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
    this.baseSpeed = (0.03 + this.level * 0.004) * (this.level % 2 === 0 ? -1 : 1);
    this.rotSpeed = this.baseSpeed;
    this.knivesLeft = 5 + Math.floor(this.level / 2);
    this.stuck = [];
    this.shields = [];

    // Level 2+ spawns pre-stuck obstacle knives & rotating wooden shields/bombs
    const preKnives = this.level === 1 ? 0 : Math.min(6, 1 + Math.floor(this.level / 2));
    for (let i = 0; i < preKnives; i++) {
      this.stuck.push((Math.PI * 2 * i) / preKnives);
    }
    if (this.level >= 2) {
      const shieldCount = this.level >= 8 ? 2 : 1;
      for (let s = 0; s < shieldCount; s++) {
        this.shields.push(Math.PI / 3 + s * Math.PI);
      }
    }

    this.flying = null;
    this.spinTick = 0;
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
    this.flying = { y: 325 };
    this.knivesLeft -= 1;
    this.updateHUD();
  },

  loop() {
    if (!this.running) return;
    if (!window.isGamePaused) {
      this.spinTick++;
      // Erratic reverse-spin and speed surges on Level 2+
      if (this.level >= 2 && this.spinTick % Math.max(45, 95 - this.level * 3) === 0) {
        const dir = Math.random() > 0.45 ? -1 : 1;
        const boost = 0.8 + Math.random() * 0.9;
        this.rotSpeed = this.baseSpeed * dir * boost;
      }
      this.rot = (this.rot + this.rotSpeed + Math.PI * 4) % (Math.PI * 2);

      if (this.flying) {
        this.flying.y -= 19;
        if (this.flying.y <= 182) {
          const hitAngle = (Math.PI / 2 - this.rot + Math.PI * 4) % (Math.PI * 2);
          const hitKnife = this.stuck.some((ang) => {
            const diff = Math.abs(((ang - hitAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
            return diff < 0.23;
          });
          const hitShield = this.shields.some((ang) => {
            const diff = Math.abs(((ang - hitAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
            return diff < 0.34;
          });

          if (hitKnife || hitShield) {
            SFX.capture();
            this.flying = null;
            Core.toast(hitShield ? '💣 কাঠের শিল্ড/বোমায় লেগেছে!' : '💥 ছুরিতে ছুরি লেগেছে!');
            this.setupLevel(this.level);
          } else {
            SFX.coin();
            this.stuck.push(hitAngle);
            this.flying = null;
            this.score += 25;
            Core.spawnParticles(this.particles, 170, 182, '#fde047', 14);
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

    const ctx = this.ctx;
    ctx.fillStyle = '#04130f';
    ctx.fillRect(0, 0, 340, 370);

    // Stuck knives
    this.stuck.forEach((ang) => {
      const a = ang + this.rot;
      ctx.save();
      ctx.translate(170, 128);
      ctx.rotate(a);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-3, 48, 6, 36);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-5, 76, 10, 12);
      ctx.restore();
    });

    // Rotating Wooden Shields / Bombs
    this.shields.forEach((ang) => {
      const a = ang + this.rot;
      ctx.save();
      ctx.translate(170, 128);
      ctx.rotate(a);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-16, 48, 32, 12);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.strokeRect(-16, 48, 32, 12);
      ctx.restore();
    });

    // Spinning Wooden Log
    ctx.save();
    ctx.translate(170, 128);
    ctx.rotate(this.rot);
    ctx.fillStyle = this.isBoss ? '#991b1b' : '#92400e';
    ctx.beginPath(); ctx.arc(0, 0, 54, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath(); ctx.arc(0, 0, 38, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    const ky = this.flying ? this.flying.y : 310;
    if (this.knivesLeft > 0 || this.flying) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(167, ky, 6, 34);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(165, ky + 34, 10, 12);
    }

    Core.updateAndDrawParticles(ctx, this.particles);
    requestAnimationFrame(() => this.loop());
  },

  destroy() { this.running = false; }
};
