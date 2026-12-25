window.GameModules = window.GameModules || {};
window.GameModules.flappybird = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.isBot = api.mode === 'offline_bot';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.scores = new Array(0, 0);
    this.gameEnded = false;
    this.lastSync = 0;

    if (api && api.unlockLevel) {
      for (let lv = 1; lv <= 12; lv++) api.unlockLevel(lv);
    }

    api.stage.innerHTML = `<canvas id="fbCanvas" width="330" height="430" style="width:100%; max-width:350px; height:auto; border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    if (this.isOnline) {
      const btnCls = this.mySlot === 0 ? 'btn-emerald' : 'btn-royal';
      const btnLbl = this.mySlot === 0 ? '🔵 P1 (You) • FLAP 🕊️' : '🔴 P2 (You) • FLAP 🦅';
      api.controls.innerHTML = `<div style="padding:2px 6px 24px;"><button class="${btnCls}" style="width:100%; height:56px; border:none; border-radius:14px; font-size:17px; font-weight:900; color:#fff;" onpointerdown="GameModules.flappybird.flap(${this.mySlot})">${btnLbl}</button></div>`;
    } else if (api.mode === 'offline_p2') {
      api.controls.innerHTML =
        '<div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; padding:2px 6px 24px;">' +
          '<button class="btn-emerald" style="height:56px; border:none; border-radius:14px; font-size:15px; font-weight:900; color:#fff;" onpointerdown="GameModules.flappybird.flap(0)">🔵 P1 FLAP 🕊️</button>' +
          '<button class="btn-royal" style="height:56px; border:none; border-radius:14px; font-size:15px; font-weight:900; color:#fff;" onpointerdown="GameModules.flappybird.flap(1)">🔴 P2 FLAP 🦅</button>' +
        '</div>';
    } else {
      api.controls.innerHTML = `<div style="padding:2px 6px 24px;"><button class="full-btn btn-gold" style="height:56px; margin:0; font-size:17px;" onpointerdown="GameModules.flappybird.flap(0)">🕊️ TAP TO FLAP</button></div>`;
    }

    this.canvas = document.getElementById('fbCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.clouds = new Array({ x: 50, y: 65, r: 22 }, { x: 185, y: 105, r: 28 }, { x: 295, y: 55, r: 20 });

    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (api.mode === 'offline_p2') {
        const r = this.canvas.getBoundingClientRect();
        const x = (e.clientX - r.left) * (330 / r.width);
        this.flap(x < 165 ? 0 : 1);
      } else {
        this.flap(this.isOnline ? this.mySlot : 0);
      }
    });

    this.setupSky();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupSky() {
    this.targetPipes = 6 + this.level * 2;
    this.pipeSpeed = 2.4 + this.level * 0.14;
    this.gapSize = Math.max(96, 136 - this.level * 3);
    this.spawnTick = 0;
    this.gameEnded = false;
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
    if (window.isGamePaused || this.gameEnded) return;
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
      this.api.setTurn(this.mySlot === 0 ? 'Online (🔵 P1)' : 'Online (🔴 P2)', '#059669');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.api.mode === 'offline_p2') {
      this.api.setTurn('1v1 Sky Race', '#059669');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.isBot) {
      this.api.setTurn('Sky Race vs Bot', '#059669');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🕊️ You: ${this.scores.at(0)} | 🤖 Bot: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`Sky ${this.level}/12`, '#059669');
      this.api.updateScore(this.scores.at(0), 0, `Pipes: ${this.scores.at(0)}/${this.targetPipes}`);
    }
  },
  onRemoteState(st) {
    if (!st || this.gameEnded) return;
    if (st.type === 'win') {
      this.gameEnded = true;
      cancelAnimationFrame(this.raf);
      if (st.winnerSlot === this.mySlot) return this.api.onWin(this.mySlot === 0 ? '🔵 P1 (Sky Champion!)' : '🔴 P2 (Sky Champion!)');
      Core.toast('❌ আপনি পড়ে গেছেন! প্রতিপক্ষ জয়ী হয়েছে');
      return;
    }
    if (st.type === 'flap' && this.mySlot === 0) {
      if (typeof st.y === 'number') this.birds.at(1).y = st.y;
      this.flap(st.slot, true);
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (Array.isArray(st.scores)) this.scores = st.scores;
      if (Array.isArray(st.pipes)) this.pipes = st.pipes;
      if (Array.isArray(st.birds)) {
        st.birds.forEach((bData, i) => {
          const b = this.birds.at(i);
          if (b) {
            if (i === 0) { b.y = bData.y; b.vy = bData.vy; }
            else if (Math.abs(b.y - bData.y) > 26) b.y = bData.y;
            b.alive = bData.alive;
          }
        });
      }
      this.updateHUD();
    }
  },
  loop() {
    if (!this.canvas || this.gameEnded) return;
    const now = performance.now();
    if (!window.isGamePaused) {
      this.clouds.forEach((cl) => { cl.x -= 0.35; if (cl.x < -40) cl.x = 370; });

      if (this.isOnline && window.onlineAutoBot) {
        const myB = this.birds.at(this.mySlot);
        const nextPipe = this.pipes.find((p) => p.x + p.w > myB.x - 10);
        const safeY = nextPipe ? (nextPipe.topH + this.gapSize * 0.65) : 215;
        if (myB && myB.alive && myB.y > safeY) this.flap(this.mySlot, false);
      }

      if (this.isBot) {
        const botB = this.birds.at(1);
        const nextPipe = this.pipes.find((p) => p.x + p.w > botB.x - 10);
        const safeY = nextPipe ? (nextPipe.topH + this.gapSize * 0.62) : 215;
        if (botB && botB.alive && botB.y > safeY && botB.vy > -1.5) this.flap(1, true);
      }

      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        this.spawnTick++;
        if (this.spawnTick % 95 === 0) this.spawnPipe();

        for (let i = this.pipes.length - 1; i >= 0; i--) {
          const p = this.pipes.at(i);
          p.x -= this.pipeSpeed;
          if (p.x + p.w < -10) this.pipes.splice(i, 1);
        }

        const activeCount = (this.is2P || this.isBot) ? 2 : 1;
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

        if (!this.is2P && !this.isBot) {
          const p1 = this.birds.at(0);
          if (!p1.alive) {
            Core.toast('💥 পাইপে ধাক্কা লেগেছে! আবার শুরু হচ্ছে...');
            this.scores.splice(0, 1, 0);
            this.setupSky();
          } else if (this.scores.at(0) >= this.targetPipes) {
            SFX.win();
            if (this.level < 12) {
              if (this.api.unlockLevel) this.api.unlockLevel(this.level + 1);
              Core.toast(`🎉 Sky Stage ${this.level} Cleared!`);
              this.level++;
              this.setupSky();
            } else {
              this.gameEnded = true;
              cancelAnimationFrame(this.raf);
              return this.api.onWin('P1 (Sky Ace - 12 Stages!)');
            }
          }
        } else if (this.isBot) {
          const b0 = this.birds.at(0);
          const b1 = this.birds.at(1);
          if (!b0.alive || !b1.alive) {
            this.gameEnded = true;
            SFX.win();
            cancelAnimationFrame(this.raf);
            const winTxt = !b0.alive
              ? `🤖 Smart Bot জয়ী! (${this.scores.at(1)} vs ${this.scores.at(0)})`
              : `🔵 আপনি জয়ী! (${this.scores.at(0)} vs ${this.scores.at(1)})`;
            return this.api.onWin(winTxt);
          }
        } else {
          const b0 = this.birds.at(0);
          const b1 = this.birds.at(1);
          if (!b0.alive || !b1.alive) {
            this.gameEnded = true;
            SFX.win();
            cancelAnimationFrame(this.raf);
            const winSlot = !b0.alive ? 1 : 0;
            if (this.isOnline) {
              this.api.syncMove({ type: 'win', winnerSlot: winSlot });
              if (winSlot === this.mySlot) return this.api.onWin(winSlot === 0 ? '🔵 P1 (Sky Champion!)' : '🔴 P2 (Sky Champion!)');
              return;
            }
            return this.api.onWin(winSlot === 0 ? '🔵 P1 (Sky Champion!)' : '🔴 P2 (Sky Champion!)');
          }
        }

        if (this.isOnline && now - this.lastSync > 40) {
          this.lastSync = now;
          this.api.syncMove({
            type: 'sync',
            scores: this.scores,
            pipes: this.pipes.map((p) => ({ x: Math.round(p.x), w: p.w, topH: Math.round(p.topH), passed: p.passed })),
            birds: this.birds.map((b) => ({ y: Math.round(b.y), vy: Number(b.vy.toFixed(2)), alive: b.alive }))
          });
        }
      } else {
        this.pipes.forEach((p) => { p.x -= this.pipeSpeed; });
        const b1 = this.birds.at(1);
        if (b1 && b1.alive) {
          b1.vy += 0.28;
          b1.y += b1.vy;
          if (b1.y < 14) { b1.y = 14; b1.vy = 0; }
        }
      }
    }

    const ctx = this.ctx;
    const grad = ctx.createLinearGradient(0, 0, 0, 430);
    grad.addColorStop(0, '#0284c7'); grad.addColorStop(0.7, '#38bdf8'); grad.addColorStop(1, '#064e3b');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 330, 430);

    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    this.clouds.forEach((cl) => {
      ctx.beginPath(); ctx.arc(cl.x, cl.y, cl.r, 0, Math.PI * 2);
      ctx.arc(cl.x + cl.r * 0.8, cl.y + 4, cl.r * 0.75, 0, Math.PI * 2); ctx.fill();
    });

    this.pipes.forEach((p) => {
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(p.x, 0, p.w, p.topH);
      ctx.fillRect(p.x, p.topH + this.gapSize, p.w, 430 - (p.topH + this.gapSize));
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(p.x - 3, p.topH - 14, p.w + 6, 14);
      ctx.fillRect(p.x - 3, p.topH + this.gapSize, p.w + 6, 14);

      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2;
      ctx.strokeRect(p.x, 0, p.w, p.topH);
      ctx.strokeRect(p.x, p.topH + this.gapSize, p.w, 430 - (p.topH + this.gapSize));
    });

    ctx.fillStyle = '#78350f'; ctx.fillRect(0, 418, 330, 12);

    const drawCount = (this.is2P || this.isBot) ? 2 : 1;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < drawCount; i++) {
      const b = this.birds.at(i);
      if (!b.alive) continue;
      ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(b.x, b.y, 14, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.font = '18px sans-serif'; ctx.fillText(b.icon, b.x, b.y + 1);
    }

    Core.updateAndDrawParticles(ctx, this.particles);
    if (!this.gameEnded) this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() {
    cancelAnimationFrame(this.raf);
    this.canvas = null;
  }
};
