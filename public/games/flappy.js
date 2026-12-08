window.GameModules = window.GameModules || {};

window.GameModules.flappy = {
  init(api) {
    this.api = api;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 340;
    this.canvas.height = 340;
    this.ctx = this.canvas.getContext('2d');
    api.stage.appendChild(this.canvas);

    api.controls.innerHTML = `
      <div style="display:flex; justify-content:space-between; font-size:12px; font-weight:800; color:#fde047; margin-bottom:8px;">
        <span id="flHud">Level 1/12 • Gates: 0/5</span>
        <span>🛸 ট্যাপ করে রকেট ওড়ান!</span>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
        <button class="btn-emerald" style="padding:13px; border:none; border-radius:12px; font-weight:900; color:#fff;" ontouchstart="GameModules.flappy.flap(0)" onclick="GameModules.flappy.flap(0)">🟢 P1 FLAP</button>
        <button class="btn-royal" style="padding:13px; border:none; border-radius:12px; font-weight:900; color:#fff;" ontouchstart="GameModules.flappy.flap(1)" onclick="GameModules.flappy.flap(1)">🔴 P2 FLAP</button>
      </div>
    `;

    this.setupLevel(api.startLevel || 1);
    this.running = true;
    this.loop();
  },

  setupLevel(lvl) {
    this.level = Math.min(12, Math.max(1, lvl));
    this.rockets = [
      { y: 150, vy: 0, alive: true, score: 0, color: '#22c55e' },
      { y: 190, vy: 0, alive: this.api.mode !== 'offline_bot', score: 0, color: '#ef4444' }
    ];
    this.pipes = [];
    this.tick = 0;
    this.targetGates = 4 + this.level;
    this.updateHUD();
  },

  updateHUD() {
    this.api.setTurn(`P1: ${this.rockets[0].score} | P2: ${this.rockets[1].score}`, '#0284c7');
    const h = document.getElementById('flHud');
    if (h) h.innerText = `Level ${this.level}/12 • Target: ${this.targetGates}`;
  },

  flap(idx) {
    if (!this.running || window.isGamePaused) return;
    if (idx === 1 && this.api.mode === 'offline_bot') return;
    const r = this.rockets[idx];
    if (r && r.alive) {
      SFX.move();
      r.vy = -5.4;
    }
  },

  loop() {
    if (!this.running) return;
    if (!window.isGamePaused) {
      this.tick++;
      const spd = 2.4 + this.level * 0.18;
      const gap = Math.max(92, 130 - this.level * 2);

      if (this.tick % 85 === 0) {
        const topH = 45 + Math.random() * (240 - gap);
        this.pipes.push({ x: 345, topH, gap, passed: false });
      }

      this.rockets.forEach((r, idx) => {
        if (!r.alive) return;
        r.vy += 0.28;
        r.y += r.vy;
        if (r.y < 10 || r.y > 330) {
          r.alive = false;
          SFX.capture();
        }
      });

      for (let i = this.pipes.length - 1; i >= 0; i--) {
        const p = this.pipes[i];
        p.x -= spd;
        if (p.x < -40) { this.pipes.splice(i, 1); continue; }

        this.rockets.forEach((r) => {
          if (!r.alive) return;
          if (p.x < 78 && p.x + 36 > 52) {
            if (r.y - 10 < p.topH || r.y + 10 > p.topH + p.gap) {
              r.alive = false;
              SFX.capture();
            }
          }
          if (!p.passed && p.x + 36 < 52) {
            p.passed = true;
            r.score += 1;
            SFX.coin();
            this.updateHUD();
          }
        });
      }

      if (this.rockets[0].score >= this.targetGates) {
        SFX.goal();
        if (this.level < 12) {
          this.api.unlockLevel(this.level + 1);
          Core.toast(`🎉 Level ${this.level} Cleared!`);
          this.setupLevel(this.level + 1);
        } else {
          this.running = false;
          return this.api.onWin('P1 (Flappy Master - 12 Levels!)');
        }
      } else if (!this.rockets[0].alive && !this.rockets[1].alive) {
        Core.toast('💥 ক্র্যাশ! লেভেল রিস্টার্ট হচ্ছে...');
        this.setupLevel(this.level);
      }
    }
    this.draw();
    requestAnimationFrame(() => this.loop());
  },

  draw() {
    const ctx = this.ctx;
    ctx.fillStyle = '#031510';
    ctx.fillRect(0, 0, 340, 340);

    ctx.fillStyle = '#10b981';
    this.pipes.forEach((p) => {
      ctx.fillRect(p.x, 0, 36, p.topH);
      ctx.fillRect(p.x, p.topH + p.gap, 36, 340 - (p.topH + p.gap));
    });

    this.rockets.forEach((r) => {
      if (!r.alive) return;
      ctx.fillStyle = r.color;
      ctx.beginPath(); ctx.arc(65, r.y, 11, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2; ctx.stroke();
    });
  },

  destroy() { this.running = false; }
};
