window.GameModules = window.GameModules || {};
window.GameModules.flappybird = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.scores = new Array(0, 0);
    this.lastSync = 0;

    api.stage.innerHTML = `<canvas id="fbCanvas" width="330" height="430" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    if (this.isOnline) {
      const btnCls = this.mySlot === 0 ? 'btn-emerald' : 'btn-royal';
      const btnLbl = this.mySlot === 0 ? '🔵 P1 (You) • FLAP 🕊️' : '🔴 P2 (You) • FLAP 🦅';
      api.controls.innerHTML = `<button class="${btnCls}" style="width:100%; height:54px; border:none; border-radius:14px; font-size:17px; font-weight:900; color:#fff;" onpointerdown="GameModules.flappybird.flap(${this.mySlot})">${btnLbl}</button>`;
    } else if (api.mode === 'offline_p2') {
      api.controls.innerHTML =
        '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">' +
          '<button class="btn-emerald" style="height:54px; border:none; border-radius:14px; font-size:15px; font-weight:900; color:#fff;" onpointerdown="GameModules.flappybird.flap(0)">🔵 P1 FLAP 🕊️</button>' +
          '<button class="btn-royal" style="height:54px; border:none; border-radius:14px; font-size:15px; font-weight:900; color:#fff;" onpointerdown="GameModules.flappybird.flap(1)">🔴 P2 FLAP 🦅</button>' +
        '</div>';
    } else {
      api.controls.innerHTML = `<button class="full-btn btn-gold" style="height:54px; margin:0; font-size:17px;" onpointerdown="GameModules.flappybird.flap(0)">🕊️ TAP TO FLAP</button>`;
    }

    this.canvas = document.getElementById('fbCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();

    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (api.mode === 'offline_p2') {
        const r = this.canvas.getBoundingClientRect();
        const x = (e.clientX - r.left) * (330 / r.width);
        this.flap(x < 165 ? 0 : 1);
      } else {
        this.flap(this.mySlot);
      }
    });

    this.setupSky();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupSky() {
    this.targetPipes = 6 + this.level * 2;
    this.pipeSpeed = 2.4 + this.level * 0.14;
    this.gapSize = Math.max(92, 134 - this.level * 3);
    this.spawnTick = 0;
    this.pipes = new Array();
    this.birds = new Array(
      { x: 85, y: 195, vy: 0, alive: true, color: '#fde047', icon: '🕊️' },
      { x: 118, y: 225, vy: 0, alive: true, color: '#38bdf8', icon: '🦅' }
    );
    this.spawnPipe();
    this.updateHUD();
  },
  spawnPipe() {
    const minTop = 55;
    const maxTop = 430 - this.gapSize - 70;
    const topH = minTop + Math.random() * Math.max(20, maxTop - minTop);
    this.pipes.push({
      x: 345,
      w: 46,
      topH,
      passed: new Array(false, false)
    });
  },
  flap(slot, fromRemote = false) {
    if (window.isGamePaused) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    const b = this.birds.at(slot);
    if (b && b.alive) {
      SFX.move();
      b.vy = -5.6;
      if (this.isOnline && !fromRemote) {
        this.api.syncMove({ type: 'flap', slot, y: Math.round(b.y) });
      }
    }
  },
  updateHUD() {
    if (this.isOnline) {
      this.api.setTurn('Online Sky Race', '#059669');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.api.mode === 'offline_p2') {
      this.api.setTurn('1v1 Sky Race', '#059669');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`Sky ${this.level}/12`, '#059669');
      this.api.updateScore(this.scores.at(0), 0, `Pipes: ${this.scores.at(0)}/${this.targetPipes}`);
    }
  },

  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'flap' && this.mySlot === 0) {
      this.flap(st.slot, true);
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (Array.isArray(st.scores)) this.scores = st.scores;
      if (Array.isArray(st.pipes)) this.pipes = st.pipes;
      if (Array.isArray(st.birds)) {
        st.birds.forEach((bData, i) => {
          const b = this.birds.at(i);
          if (b) {
            b.y = bData.y;
            b.vy = bData.vy;
            b.alive = bData.alive;
          }
        });
      }
      this.updateHUD();
    }
  },
  loop() {
    if (!this.canvas) return;
    const now = performance.now();
    if (!window.isGamePaused) {
      if (this.isOnline && window.onlineAutoBot) {
        const myB = this.birds.at(this.mySlot);
        const nextPipe = this.pipes.find((p) => p.x + p.w > myB.x - 10);
        const safeY = nextPipe ? (nextPipe.topH + this.gapSize * 0.65) : 215;
        if (myB && myB.alive && myB.y > safeY) {
          this.flap(this.mySlot, false);
        }
      }

      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        this.spawnTick++;
        if (this.spawnTick % 95 === 0) {
          this.spawnPipe();
        }

        for (let i = this.pipes.length - 1; i >= 0; i--) {
          const p = this.pipes.at(i);
          p.x -= this.pipeSpeed;
          if (p.x + p.w < -10) {
            this.pipes.splice(i, 1);
          }
        }

        const activeCount = this.is2P ? 2 : 1;
        for (let i = 0; i < activeCount; i++) {
          const b = this.birds.at(i);
          if (!b.alive) continue;
          b.vy += 0.28;
          b.y += b.vy;

          if (b.y < 14) { b.y = 14; b.vy = 0; }
          if (b.y > 416) {
            b.alive = false;
            SFX.capture();
            Core.spawnParticles(this.particles, b.x, b.y, '#ef4444', 18);
          }

          for (const p of this.pipes) {
            if (b.x + 12 > p.x && b.x - 12 < p.x + p.w) {
              if (b.y - 11 < p.topH || b.y + 11 > p.topH + this.gapSize) {
                b.alive = false;
                SFX.capture();
                Core.spawnParticles(this.particles, b.x, b.y, '#ef4444', 18);
                break;
              }
            }
            if (!p.passed.at(i) && p.x + p.w < b.x) {
              p.passed.splice(i, 1, true);
              this.scores.splice(i, 1, this.scores.at(i) + 1);
              SFX.coin();
              this.updateHUD();
            }
          }
        }

        if (!this.is2P) {
          const p1 = this.birds.at(0);
          if (!p1.alive) {
            Core.toast('💥 পাইপে ধাক্কা লেগেছে! আবার শুরু হচ্ছে...');
            this.scores.splice(0, 1, 0);
            this.setupSky();
          } else if (this.scores.at(0) >= this.targetPipes) {
            SFX.win();
            if (this.level < 12) {
              this.api.unlockLevel(this.level + 1);
              Core.toast(`🎉 Sky Stage ${this.level} Cleared!`);
              this.level++;
              this.setupSky();
            } else {
              cancelAnimationFrame(this.raf);
              return this.api.onWin('P1 (Sky Ace - 12 Stages!)');
            }
          }
        } else {
          const b0 = this.birds.at(0);
          const b1 = this.birds.at(1);
          if (!b0.alive && !b1.alive) {
            if (this.isOnline) {
              SFX.goal();
              Core.toast('🕊️ নতুন রাউন্ড শুরু হচ্ছে...');
              this.setupSky();
            } else {
              SFX.win();
              cancelAnimationFrame(this.raf);
              const winTxt = this.scores.at(0) >= this.scores.at(1) ? '🔵 P1 (Sky Champion!)' : '🔴 P2 (Sky Champion!)';
              return this.api.onWin(winTxt);
            }
          }
        }

        if (this.isOnline && now - this.lastSync > 55) {
          this.lastSync = now;
          this.api.syncMove({
            type: 'sync',
            scores: this.scores,
            pipes: this.pipes.map((p) => ({
              x: Math.round(p.x),
              w: p.w,
              topH: Math.round(p.topH),
              passed: p.passed
            })),
            birds: this.birds.map((b) => ({
              y: Math.round(b.y),
              vy: Number(b.vy.toFixed(2)),
              alive: b.alive
            }))
          });
        }
      }
    }

    const ctx = this.ctx;
    const grad = ctx.createLinearGradient(0, 0, 0, 430);
    grad.addColorStop(0, '#0284c7');
    grad.addColorStop(1, '#064e3b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 330, 430);

    // Pipes
    this.pipes.forEach((p) => {
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(p.x, 0, p.w, p.topH);
      ctx.fillRect(p.x, p.topH + this.gapSize, p.w, 430 - (p.topH + this.gapSize));

      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x, 0, p.w, p.topH);
      ctx.strokeRect(p.x, p.topH + this.gapSize, p.w, 430 - (p.topH + this.gapSize));
    });

    // Ground Strip
    ctx.fillStyle = '#78350f';
    ctx.fillRect(0, 418, 330, 12);

    // Birds
    const drawCount = this.is2P ? 2 : 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < drawCount; i++) {
      const b = this.birds.at(i);
      if (!b.alive) continue;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '18px sans-serif';
      ctx.fillText(b.icon, b.x, b.y + 1);
    }

    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() {
    cancelAnimationFrame(this.raf);
    this.canvas = null;
  }
};
