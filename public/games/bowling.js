window.GameModules = window.GameModules || {};
window.GameModules.bowling = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.isBot = !this.is2P && api.mode !== 'solo';
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.turn = 0;
    this.throwInFrame = 1;
    this.framesPlayed = 0;
    this.scores = new Array(0, 0);
    this.lastSync = 0;

    api.stage.innerHTML = `<canvas id="bwCanvas" width="320" height="430" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    api.controls.innerHTML = '<div style="text-align:center; color:#fde047; font-size:13px; font-weight:800;">🎳 বলটি ওপরের দিকে সোয়াইপ করে পিনগুলো ফেলে দিন! (১ ফ্রেমে ২ বার সুযোগ)</div>';

    this.canvas = document.getElementById('bwCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.setupLane();

    const getPos = (e) => {
      const r = this.canvas.getBoundingClientRect();
      const t = e.touches ? e.touches.at(0) : e;
      return {
        x: (t.clientX - r.left) * (320 / r.width),
        y: (t.clientY - r.top) * (430 / r.height)
      };
    };

    const down = (e) => {
      e.preventDefault();
      if (window.isGamePaused || this.ball.rolling) return;
      if (this.isBot && this.turn === 1) return;
      if (this.isOnline && this.turn !== this.mySlot) return;
      const p = getPos(e);
      if (p.y > 280) {
        this.dragStart = p;
        this.dragCurr = p;
      }
    };

    const move = (e) => {
      e.preventDefault();
      if (!this.dragStart) return;
      this.dragCurr = getPos(e);
      if (!this.ball.rolling && Math.abs(this.dragCurr.y - this.dragStart.y) < 15) {
        this.ball.x = Math.max(70, Math.min(250, this.dragCurr.x));
      }
    };

    const up = () => {
      if (!this.dragStart || !this.dragCurr) return;
      const dx = this.dragCurr.x - this.dragStart.x;
      const dy = this.dragCurr.y - this.dragStart.y;
      if (dy < -25) {
        const vx = Math.max(-4.5, Math.min(4.5, dx * 0.045));
        const vy = Math.max(-13.5, Math.min(-7.5, dy * 0.075));
        const spin = Math.max(-0.06, Math.min(0.06, dx * 0.0004));
        this.rollBall(this.ball.x, vx, vy, spin, false);
      }
      this.dragStart = null;
      this.dragCurr = null;
    };

    this.canvas.addEventListener('pointerdown', down);
    this.canvas.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    this.cleanup = () => window.removeEventListener('pointerup', up);

    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupLane() {
    this.turn = 0;
    this.throwInFrame = 1;
    this.framesPlayed = 0;
    this.scores = new Array(0, 0);
    this.targetScore = this.level * 18;
    this.resetPins();
    this.resetBall();
    this.updateHUD();
  },
  resetPins() {
    this.pins = new Array();
    let id = 0;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c <= r; c++) {
        id++;
        this.pins.push({
          id,
          x: 160 + (c - r / 2) * 28,
          y: 112 - r * 22,
          vx: 0,
          vy: 0,
          down: false
        });
      }
    }
  },
  resetBall() {
    this.ball = {
      x: 160,
      y: 375,
      vx: 0,
      vy: 0,
      spin: 0,
      r: 15,
      rolling: false
    };
  },
  rollBall(startX, vx, vy, spin, fromRemote) {
    if (this.ball.rolling) return;
    SFX.move();
    this.ball.x = startX;
    this.ball.vx = vx;
    this.ball.vy = vy;
    this.ball.spin = spin;
    this.ball.rolling = true;
    this.pinsDownBefore = this.pins.filter((p) => p.down).length;
    if (this.isOnline && !fromRemote) {
      this.api.syncMove({
        type: 'roll',
        startX: Number(startX.toFixed(1)),
        vx: Number(vx.toFixed(3)),
        vy: Number(vy.toFixed(3)),
        spin: Number(spin.toFixed(4))
      });
    }
  },
  updateHUD() {
    if (this.is2P) {
      const lbl = this.turn === 0
        ? (this.isOnline && this.mySlot === 0 ? `Your Turn (Ball ${this.throwInFrame})` : `P1 Turn (Ball ${this.throwInFrame})`)
        : (this.isOnline && this.mySlot === 1 ? `Your Turn (Ball ${this.throwInFrame})` : `P2 Turn (Ball ${this.throwInFrame})`);
      this.api.setTurn(lbl, this.turn === 0 ? '#059669' : '#2563eb');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.isBot) {
      this.api.setTurn(this.turn === 0 ? `Your Turn (Ball ${this.throwInFrame})` : 'Bot Rolling...', this.turn === 0 ? '#059669' : '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `You: ${this.scores.at(0)} | Bot: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`Stage ${this.level}/12`, '#059669');
      this.api.updateScore(this.scores.at(0), 0, `Pins: ${this.scores.at(0)}/${this.targetScore}`);
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'roll') {
      this.rollBall(st.startX, st.vx, st.vy, st.spin, true);
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (st.ball) {
        this.ball.x = st.ball.x;
        this.ball.y = st.ball.y;
        this.ball.rolling = st.ball.rolling;
      }
      if (Array.isArray(st.pins)) {
        st.pins.forEach((pData, i) => {
          const p = this.pins.at(i);
          if (p) {
            p.x = pData.x;
            p.y = pData.y;
            p.down = pData.down;
          }
        });
      }
      if (typeof st.turn === 'number') this.turn = st.turn;
      if (typeof st.throwInFrame === 'number') this.throwInFrame = st.throwInFrame;
      if (Array.isArray(st.scores)) this.scores = st.scores;
      this.updateHUD();
    }
  },
  doBotRoll() {
    if (this.ball.rolling || window.isGamePaused) return;
    const err = this.api.mode === 'bot_hard' ? 4 : (this.api.mode === 'bot_mid' ? 14 : 26);
    const startX = 160 + (Math.random() - 0.5) * err;
    const vx = (160 - startX) * 0.02 + (Math.random() - 0.5) * 0.5;
    const vy = -11.2 - Math.random() * 1.5;
    this.rollBall(startX, vx, vy, 0, false);
  },
  finishFrameBall() {
    const totalDownNow = this.pins.filter((p) => p.down).length;
    const knockedThisBall = totalDownNow - this.pinsDownBefore;
    let bonus = 0;

    if (this.throwInFrame === 1 && totalDownNow === 10) {
      bonus = 5;
      Core.toast('🎳 STRIKE! +5 Bonus!');
      SFX.goal();
    } else if (this.throwInFrame === 2 && totalDownNow === 10) {
      bonus = 2;
      Core.toast('✨ SPARE! +2 Bonus!');
      SFX.coin();
    } else if (knockedThisBall > 0) {
      Core.toast(`🎳 ${knockedThisBall} Pins Down!`);
    } else {
      SFX.capture();
      Core.toast('😅 Gutter Ball!');
    }

    const activeSlot = (this.is2P || this.isBot) ? this.turn : 0;
    this.scores.splice(activeSlot, 1, this.scores.at(activeSlot) + knockedThisBall + bonus);

    if (!this.is2P && !this.isBot) {
      if (this.scores.at(0) >= this.targetScore) {
        SFX.win();
        if (this.level < 12) {
          this.api.unlockLevel(this.level + 1);
          Core.toast(`🎉 Stage ${this.level} Cleared!`);
          this.level++;
          this.setupLane();
          return;
        } else {
          cancelAnimationFrame(this.raf);
          return this.api.onWin('P1 (Bowling King - 12 Stages!)');
        }
      }
      if (this.throwInFrame === 1 && totalDownNow < 10) {
        this.throwInFrame = 2;
      } else {
        this.throwInFrame = 1;
        this.resetPins();
      }
      this.resetBall();
      this.updateHUD();
      return;
    }

    if (this.throwInFrame === 1 && totalDownNow < 10) {
      this.throwInFrame = 2;
      this.resetBall();
      this.updateHUD();
      if (this.isBot && this.turn === 1) {
        setTimeout(() => this.doBotRoll(), 700);
      } else if (this.isOnline && window.onlineAutoBot && this.turn === this.mySlot) {
        setTimeout(() => this.doBotRoll(), 700);
      }
      return;
    }

    this.framesPlayed++;
    if (!this.isOnline && this.framesPlayed >= 6 && this.scores.at(0) !== this.scores.at(1)) {
      SFX.win();
      cancelAnimationFrame(this.raf);
      const winTxt = this.scores.at(0) > this.scores.at(1)
        ? (this.isBot ? 'You (Bowling Champion!)' : '🔵 P1 (Bowling Champion!)')
        : (this.isBot ? 'Bot AI' : '🔴 P2 (Bowling Champion!)');
      return this.api.onWin(winTxt);
    }

    this.turn = 1 - this.turn;
    this.throwInFrame = 1;
    this.resetPins();
    this.resetBall();
    this.updateHUD();

    if (this.isBot && this.turn === 1) {
      setTimeout(() => this.doBotRoll(), 750);
    } else if (this.isOnline && window.onlineAutoBot && this.turn === this.mySlot) {
      setTimeout(() => this.doBotRoll(), 750);
    }
  },
  loop() {
    if (!this.canvas) return;
    const now = performance.now();
    if (!window.isGamePaused) {
      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        if (this.ball.rolling) {
          this.ball.vx += this.ball.spin;
          this.ball.x += this.ball.vx;
          this.ball.y += this.ball.vy;

          if (this.ball.x < 68) { this.ball.x = 68; this.ball.vx = 0; this.ball.spin = 0; }
          if (this.ball.x > 252) { this.ball.x = 252; this.ball.vx = 0; this.ball.spin = 0; }

          this.pins.forEach((p) => {
            if (p.down) return;
            const dx = p.x - this.ball.x;
            const dy = p.y - this.ball.y;
            const dist = Math.hypot(dx, dy);
            if (dist < this.ball.r + 9) {
              p.down = true;
              const ang = Math.atan2(dy, dx);
              p.vx = Math.cos(ang) * 5.5 + (Math.random() - 0.5) * 2;
              p.vy = Math.sin(ang) * 5.5 - 2;
              SFX.click();
              Core.spawnParticles(this.particles, p.x, p.y, '#fde047', 10);
            }
          });

          this.pins.forEach((p) => {
            if (!p.down) return;
            p.x += p.vx;
            p.y += p.vy;
            p.vx *= 0.92;
            p.vy *= 0.92;
            this.pins.forEach((other) => {
              if (other.down) return;
              if (Math.hypot(other.x - p.x, other.y - p.y) < 18) {
                other.down = true;
                other.vx = (other.x - p.x) * 0.35;
                other.vy = (other.y - p.y) * 0.35 - 1.5;
                SFX.click();
              }
            });
          });

          if (this.ball.y < 15) {
            this.ball.rolling = false;
            setTimeout(() => this.finishFrameBall(), 320);
          }
        }

        if (this.isOnline && now - this.lastSync > 55) {
          this.lastSync = now;
          this.api.syncMove({
            type: 'sync',
            turn: this.turn,
            throwInFrame: this.throwInFrame,
            scores: this.scores,
            ball: {
              x: Number(this.ball.x.toFixed(1)),
              y: Number(this.ball.y.toFixed(1)),
              rolling: this.ball.rolling
            },
            pins: this.pins.map((p) => ({
              x: Number(p.x.toFixed(1)),
              y: Number(p.y.toFixed(1)),
              down: p.down
            }))
          });
        }
      }
    }

    const ctx = this.ctx;
    ctx.fillStyle = '#04130f';
    ctx.fillRect(0, 0, 320, 430);

    // Gutters
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(52, 12, 216, 406);

    // Wooden Lane
    ctx.fillStyle = '#d97706';
    ctx.fillRect(70, 12, 180, 406);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2;
    ctx.strokeRect(70, 12, 180, 406);

    // Lane Guide Lines
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.35)';
    ctx.lineWidth = 1.5;
    for (let lx = 95; lx <= 225; lx += 26) {
      ctx.beginPath();
      ctx.moveTo(lx, 20);
      ctx.lineTo(lx, 410);
      ctx.stroke();
    }

    // Pins
    this.pins.forEach((p) => {
      ctx.fillStyle = p.down ? 'rgba(255,255,255,0.4)' : '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 8.5, 0, Math.PI * 2);
      ctx.fill();
      if (!p.down) {
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    });

    // Swipe Aim Line
    if (this.dragStart && this.dragCurr && !this.ball.rolling) {
      const dx = this.dragCurr.x - this.dragStart.x;
      const dy = this.dragCurr.y - this.dragStart.y;
      if (dy < -10) {
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.8)';
        ctx.setLineDash(new Array(5, 5));
        ctx.beginPath();
        ctx.moveTo(this.ball.x, this.ball.y);
        ctx.lineTo(this.ball.x + dx * 0.8, this.ball.y + dy * 0.8);
        ctx.stroke();
        ctx.setLineDash(new Array());
      }
    }

    // Bowling Ball
    ctx.fillStyle = this.turn === 0 ? '#0284c7' : '#e11d48';
    ctx.beginPath();
    ctx.arc(this.ball.x, this.ball.y, this.ball.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() {
    cancelAnimationFrame(this.raf);
    if (this.cleanup) this.cleanup();
    this.canvas = null;
  }
};
