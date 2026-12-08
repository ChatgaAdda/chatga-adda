window.GameModules = window.GameModules || {};

window.GameModules.flappy = {
  init(api) {
    this.api = api;
    const is2P = api.mode === 'offline_p2';
    api.controls.innerHTML = '';

    if (is2P) {
      api.stage.innerHTML =
        '<div style="width:100%; max-width:356px; margin:0 auto;">' +
          '<button class="btn-royal" style="width:100%; height:66px; border:none; border-radius:14px; font-size:16px; font-weight:900; color:#fff; transform:rotate(180deg); margin-bottom:6px;" ontouchstart="GameModules.flappy.flap(1)" onclick="GameModules.flappy.flap(1)">🔴 P2 (রাঙ্গুনিয়া) • TAP THRUST 🚀</button>' +
          '<canvas id="flappyCanvas" width="340" height="260" style="width:100%; display:block; border:3px solid #f59e0b; border-radius:14px;"></canvas>' +
          '<button class="btn-emerald" style="width:100%; height:66px; border:none; border-radius:14px; font-size:16px; font-weight:900; color:#fff; margin-top:6px;" ontouchstart="GameModules.flappy.flap(0)" onclick="GameModules.flappy.flap(0)">🔵 P1 (রাউজান) • TAP THRUST 🚀</button>' +
        '</div>';
    } else {
      api.stage.innerHTML =
        '<div style="width:100%; max-width:356px; margin:0 auto;">' +
          '<div id="flHud" style="text-align:center; font-size:12px; font-weight:800; color:#fde047; margin-bottom:6px;">🛸 Level 1/12 • Target: 5 Gates</div>' +
          '<canvas id="flappyCanvas" width="340" height="305" style="width:100%; display:block; border:3px solid #f59e0b; border-radius:14px;"></canvas>' +
          '<button class="full-btn btn-gold" style="height:64px; font-size:17px; margin-top:8px; margin-bottom:0;" ontouchstart="GameModules.flappy.flap(0)" onclick="GameModules.flappy.flap(0)">🚀 TAP TO THRUST</button>' +
        '</div>';
    }

    this.canvas = document.getElementById('flappyCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.is2P = is2P;
    this.setupLevel(api.startLevel || 1);
    this.running = true;
    this.loop();
  },

  setupLevel(lvl) {
    this.level = Math.min(12, Math.max(1, lvl));
    const h = this.canvas.height;
    this.rockets = [
      { y: h * 0.45, vy: 0, alive: true, score: 0, color: '#3b82f6' },
      { y: h * 0.55, vy: 0, alive: this.is2P, score: 0, color: '#ef4444' }
    ];
    this.pipes = [];
    this.tick = 0;
    this.targetGates = 4 + this.level;
    this.updateHUD();
  },

  updateHUD() {
    if (this.is2P) {
      this.api.setTurn('2P Battle', '#0284c7');
      if (this.api.updateScore) {
        this.api.updateScore(this.rockets[0].score, this.rockets[1].score, 'P1: ' + this.rockets[0].score + ' | P2: ' + this.rockets[1].score);
      }
    } else {
      this.api.setTurn('Lvl ' + this.level + '/12', '#0284c7');
      if (this.api.updateScore) {
        this.api.updateScore(this.rockets[0].score, 0, 'Gates: ' + this.rockets[0].score + '/' + this.targetGates);
      }
      const el = document.getElementById('flHud');
      if (el) el.innerText = '🛸 Level ' + this.level + '/12 • Target: ' + this.targetGates + ' Gates';
    }
  },




  flap(idx) {
    if (!this.running || window.isGamePaused) return;
    if (idx === 1 && !this.is2P) return;
    const r = this.rockets[idx];
    if (r && r.alive) {
      SFX.move();
      r.vy = -5.2;
    }
  },

  loop() {
    if (!this.running) return;
    const h = this.canvas.height;
    if (!window.isGamePaused) {
      this.tick++;
      const spd = 2.4 + this.level * 0.16;
      const gap = Math.max(92, 128 - this.level * 2);

      if (this.tick % 85 === 0) {
        const topH = 35 + Math.random() * (h - gap - 70);
        this.pipes.push({ x: 345, topH, gap, passed: false });
      }

      this.rockets.forEach((r) => {
        if (!r.alive) return;
        r.vy += 0.27;
        r.y += r.vy;
        if (r.y < 10 || r.y > h - 10) {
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




      if (this.is2P) {
        if (!this.rockets[0].alive && this.rockets[1].alive) {
          this.running = false;
          return this.api.onWin('🔴 P2 (রাঙ্গুনিয়া)');
        }
        if (!this.rockets[1].alive && this.rockets[0].alive) {
          this.running = false;
          return this.api.onWin('🔵 P1 (রাউজান)');
        }
        if (!this.rockets[0].alive && !this.rockets[1].alive) {
          this.setupLevel(1);
        }
      } else {
        if (this.rockets[0].score >= this.targetGates) {
          SFX.goal();
          if (this.level < 12) {
            this.api.unlockLevel(this.level + 1);
            Core.toast('🎉 Level ' + this.level + ' Cleared!');
            this.setupLevel(this.level + 1);
          } else {
            this.running = false;
            return this.api.onWin('P1 (Flappy Rocket Master!)');
          }
        } else if (!this.rockets[0].alive) {
          Core.toast('💥 ক্র্যাশ! লেভেল রিস্টার্ট হচ্ছে...');
          this.setupLevel(this.level);
        }
      }
    }

    const ctx = this.ctx;
    ctx.fillStyle = '#031510';
    ctx.fillRect(0, 0, 340, h);

    ctx.fillStyle = '#10b981';
    this.pipes.forEach((p) => {
      ctx.fillRect(p.x, 0, 36, p.topH);
      ctx.fillRect(p.x, p.topH + p.gap, 36, h - (p.topH + p.gap));
    });

    this.rockets.forEach((r) => {
      if (!r.alive) return;
      ctx.fillStyle = r.color;
      ctx.beginPath(); ctx.arc(65, r.y, 11, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2; ctx.stroke();
    });

    requestAnimationFrame(() => this.loop());
  },

  destroy() { this.running = false; }
};




