window.GameModules = window.GameModules || {};
window.GameModules.basketball = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.isBot = !this.is2P && api.mode !== 'solo';
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.turn = 0;
    this.scores = new Array(0, 0);
    this.shotsTaken = 0;
    this.gameEnded = false;
    this.lastSync = 0;

    if (api && api.unlockLevel) {
      for (let lv = 1; lv <= 12; lv++) api.unlockLevel(lv);
    }

    api.stage.innerHTML = `<canvas id="bbCanvas" width="330" height="430" style="width:100%; max-width:350px; height:auto; border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    api.controls.innerHTML = '<div style="text-align:center; color:#fde047; font-size:13px; font-weight:800; padding-bottom:24px;">🏀 বলটি ওপরের দিকে সোয়াইপ করে ৬ গোল করুন!</div>';

    this.canvas = document.getElementById('bbCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.setupCourt();

    const getPos = (e) => {
      const r = this.canvas.getBoundingClientRect();
      const t = e.touches ? e.touches.at(0) : e;
      return {
        x: (t.clientX - r.left) * (330 / r.width),
        y: (t.clientY - r.top) * (430 / r.height)
      };
    };

    const down = (e) => {
      e.preventDefault();
      if (window.isGamePaused || this.gameEnded || this.ball.flying) return;
      if (this.isBot && this.turn === 1) return;
      if (this.isOnline && this.turn !== this.mySlot) return;
      const p = getPos(e);
      if (Math.hypot(p.x - this.ball.x, p.y - this.ball.y) < 55) {
        this.dragStart = p;
        this.dragCurr = p;
      }
    };

    const move = (e) => {
      e.preventDefault();
      if (!this.dragStart) return;
      this.dragCurr = getPos(e);
    };

    const up = () => {
      if (!this.dragStart || !this.dragCurr) return;
      const dx = this.dragCurr.x - this.dragStart.x;
      const dy = this.dragCurr.y - this.dragStart.y;
      if (dy < -25) {
        const vx = Math.max(-7.5, Math.min(7.5, dx * 0.085));
        const vy = Math.max(-16.5, Math.min(-9.5, dy * 0.095));
        this.launchBall(vx, vy, false);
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
  setupCourt() {
    this.turn = 0;
    this.scores = new Array(0, 0);
    this.shotsTaken = 0;
    this.gameEnded = false;
    this.targetScore = 6;
    this.hoop = {
      x: 165,
      y: 118,
      w: 58,
      vx: (this.level >= 3 || this.is2P) ? (1.1 + this.level * 0.14) : 0
    };
    this.resetBall();
    this.updateHUD();
  },
  resetBall() {
    const startX = (!this.is2P && this.level >= 5) ? (95 + Math.random() * 140) : 165;
    this.ball = {
      x: startX,
      y: 365,
      vx: 0,
      vy: 0,
      r: 16,
      flying: false,
      scored: false,
      prevY: 365
    };
  },
  launchBall(vx, vy, fromRemote) {
    if (this.ball.flying || this.gameEnded) return;
    SFX.move();
    this.ball.vx = vx;
    this.ball.vy = vy;
    this.ball.flying = true;
    this.ball.scored = false;
    this.ball.prevY = this.ball.y;
    if (this.isOnline && !fromRemote) {
      this.api.syncMove({ type: 'shoot', vx: Number(vx.toFixed(3)), vy: Number(vy.toFixed(3)) });
    }
  },
  updateHUD() {
    if (this.is2P) {
      const lbl = this.turn === 0
        ? (this.isOnline && this.mySlot === 0 ? 'Your Shot (P1) • First to 6' : 'P1 Turn • First to 6')
        : (this.isOnline && this.mySlot === 1 ? 'Your Shot (P2) • First to 6' : 'P2 Turn • First to 6');
      this.api.setTurn(lbl, this.turn === 0 ? '#059669' : '#2563eb');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)}/6 | 🔴 P2: ${this.scores.at(1)}/6`);
    } else if (this.isBot) {
      this.api.setTurn(this.turn === 0 ? 'Your Shot • First to 6' : 'Bot Shooting...', this.turn === 0 ? '#059669' : '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `You: ${this.scores.at(0)}/6 | Bot: ${this.scores.at(1)}/6`);
    } else {
      this.api.setTurn(`Stage ${this.level}/12`, '#059669');
      this.api.updateScore(this.scores.at(0), 0, `Goals: ${this.scores.at(0)}/${this.targetScore}`);
    }
  },
  onRemoteState(st) {
    if (!st || this.gameEnded) return;
    if (st.type === 'win') {
      this.gameEnded = true;
      cancelAnimationFrame(this.raf);
      if (st.winnerSlot === this.mySlot) return this.api.onWin(this.mySlot === 0 ? '🔵 P1 (You)' : '🔴 P2 (You)');
      Core.toast('❌ প্রতিপক্ষ ৬ গোল করে জয়ী হয়েছে!');
      return;
    }
    if (st.type === 'shoot') {
      this.launchBall(st.vx, st.vy, true);
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (st.hoop) {
        this.hoop.x = st.hoop.x;
        this.hoop.vx = st.hoop.vx;
      }
      if (st.ball) {
        this.ball.x = st.ball.x;
        this.ball.y = st.ball.y;
        this.ball.vx = st.ball.vx;
        this.ball.vy = st.ball.vy;
        this.ball.flying = st.ball.flying;
        this.ball.scored = st.ball.scored;
      }
      if (typeof st.turn === 'number') this.turn = st.turn;
      if (Array.isArray(st.scores)) this.scores = st.scores;
      this.updateHUD();
    }
  },
  doBotShot() {
    if (this.ball.flying || window.isGamePaused || this.gameEnded) return;
    const futureX = this.hoop.x + this.hoop.vx * 22;
    const dx = futureX - this.ball.x;
    const err = this.api.mode === 'bot_hard' ? 4 : (this.api.mode === 'bot_mid' ? 14 : 28);
    const vx = Math.max(-7.5, Math.min(7.5, (dx + (Math.random() - 0.5) * err) * 0.032));
    const vy = -13.6 + (Math.random() - 0.5) * 0.7;
    this.launchBall(vx, vy, false);
  },
  finishShot() {
    if (this.gameEnded) return;
    this.shotsTaken++;
    if (!this.ball.scored) {
      SFX.capture();
    }

    if (!this.is2P && !this.isBot) {
      if (this.scores.at(0) >= this.targetScore) {
        SFX.win();
        if (this.level < 12) {
          if (this.api.unlockLevel) this.api.unlockLevel(this.level + 1);
          Core.toast(`🎉 Stage ${this.level} Cleared!`);
          this.level++;
          this.setupCourt();
          return;
        } else {
          this.gameEnded = true;
          cancelAnimationFrame(this.raf);
          return this.api.onWin('P1 (Hoop Master - 12 Stages!)');
        }
      }
      this.resetBall();
      this.updateHUD();
      return;
    }

    if (this.scores.at(0) >= 6 || this.scores.at(1) >= 6) {
      this.gameEnded = true;
      SFX.win();
      cancelAnimationFrame(this.raf);
      const winSlot = this.scores.at(0) >= 6 ? 0 : 1;
      if (this.isOnline) {
        this.api.syncMove({ type: 'win', winnerSlot: winSlot });
        if (winSlot === this.mySlot) return this.api.onWin(winSlot === 0 ? '🔵 P1 (You - 6 Goals!)' : '🔴 P2 (You - 6 Goals!)');
        return;
      }
      const winTxt = winSlot === 0
        ? (this.isBot ? '🔵 You (Hoop Champion - 6 Goals!)' : '🔵 P1 (Hoop Champion - 6 Goals!)')
        : (this.isBot ? '🤖 Smart Bot (6 Goals)' : '🔴 P2 (Hoop Champion - 6 Goals!)');
      return this.api.onWin(winTxt);
    }

    this.turn = 1 - this.turn;
    this.resetBall();
    this.updateHUD();

    if (this.isBot && this.turn === 1) {
      setTimeout(() => this.doBotShot(), 750);
    } else if (this.isOnline && window.onlineAutoBot && this.turn === this.mySlot) {
      setTimeout(() => this.doBotShot(), 750);
    }
  },
  loop() {
    if (!this.canvas || this.gameEnded) return;
    const now = performance.now();
    if (!window.isGamePaused) {
      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        if (this.hoop.vx !== 0) {
          this.hoop.x += this.hoop.vx;
          if (this.hoop.x < 68) { this.hoop.x = 68; this.hoop.vx = Math.abs(this.hoop.vx); }
          if (this.hoop.x > 262) { this.hoop.x = 262; this.hoop.vx = -Math.abs(this.hoop.vx); }
        }

        if (this.ball.flying) {
          this.ball.prevY = this.ball.y;
          this.ball.x += this.ball.vx;
          this.ball.y += this.ball.vy;
          this.ball.vy += 0.36;

          if (this.ball.x < 18 + this.ball.r) {
            this.ball.x = 18 + this.ball.r;
            this.ball.vx = Math.abs(this.ball.vx) * 0.78;
          }
          if (this.ball.x > 312 - this.ball.r) {
            this.ball.x = 312 - this.ball.r;
            this.ball.vx = -Math.abs(this.ball.vx) * 0.78;
          }

          const leftRimX = this.hoop.x - this.hoop.w / 2;
          const rightRimX = this.hoop.x + this.hoop.w / 2;
          const rims = new Array({ x: leftRimX, y: this.hoop.y }, { x: rightRimX, y: this.hoop.y });
          for (const rm of rims) {
            const dx = this.ball.x - rm.x;
            const dy = this.ball.y - rm.y;
            const dist = Math.hypot(dx, dy);
            const minD = this.ball.r + 4.5;
            if (dist > 0 && dist < minD) {
              const nx = dx / dist;
              const ny = dy / dist;
              this.ball.x = rm.x + nx * minD;
              this.ball.y = rm.y + ny * minD;
              const dot = this.ball.vx * nx + this.ball.vy * ny;
              if (dot < 0) {
                this.ball.vx = (this.ball.vx - 1.82 * dot * nx) * 0.85;
                this.ball.vy = (this.ball.vy - 1.82 * dot * ny) * 0.85;
                SFX.click();
              }
            }
          }

          if (!this.ball.scored && this.ball.vy > 0 && this.ball.prevY <= this.hoop.y && this.ball.y >= this.hoop.y) {
            if (Math.abs(this.ball.x - this.hoop.x) < this.hoop.w / 2 - 4) {
              this.ball.scored = true;
              SFX.goal();
              Core.spawnParticles(this.particles, this.hoop.x, this.hoop.y + 8, '#fde047', 22);
              const activeSlot = (this.is2P || this.isBot) ? this.turn : 0;
              this.scores.splice(activeSlot, 1, this.scores.at(activeSlot) + 1);
              this.updateHUD();
            }
          }

          if (this.ball.y > 445) {
            this.ball.flying = false;
            this.finishShot();
          }
        }

        if (this.isOnline && now - this.lastSync > 55) {
          this.lastSync = now;
          this.api.syncMove({
            type: 'sync',
            turn: this.turn,
            scores: this.scores,
            hoop: { x: Number(this.hoop.x.toFixed(1)), vx: Number(this.hoop.vx.toFixed(2)) },
            ball: {
              x: Number(this.ball.x.toFixed(1)),
              y: Number(this.ball.y.toFixed(1)),
              vx: Number(this.ball.vx.toFixed(2)),
              vy: Number(this.ball.vy.toFixed(2)),
              flying: this.ball.flying,
              scored: this.ball.scored
            }
          });
        }
      }
    }

    const ctx = this.ctx;
    ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, 330, 430);
    ctx.fillStyle = '#1e293b'; ctx.fillRect(10, 10, 310, 410);
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2; ctx.strokeRect(10, 10, 310, 410);

    ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(this.hoop.x - 42, this.hoop.y - 46, 84, 52);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.strokeRect(this.hoop.x - 42, this.hoop.y - 46, 84, 52);
    ctx.strokeStyle = '#ef4444'; ctx.strokeRect(this.hoop.x - 20, this.hoop.y - 26, 40, 26);

    ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.5;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(this.hoop.x + i * 11, this.hoop.y);
      ctx.lineTo(this.hoop.x + i * 7, this.hoop.y + 32); ctx.stroke();
    }

    if (this.dragStart && this.dragCurr && !this.ball.flying) {
      const dx = this.dragCurr.x - this.dragStart.x;
      const dy = this.dragCurr.y - this.dragStart.y;
      if (dy < -10) {
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.7)'; ctx.setLineDash(new Array(5, 5));
        ctx.beginPath(); ctx.moveTo(this.ball.x, this.ball.y);
        ctx.lineTo(this.ball.x + dx * 0.9, this.ball.y + dy * 0.9); ctx.stroke();
        ctx.setLineDash(new Array());
      }
    }

    ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(this.ball.x, this.ball.y, this.ball.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#431407'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(this.ball.x - this.ball.r, this.ball.y);
    ctx.lineTo(this.ball.x + this.ball.r, this.ball.y); ctx.stroke();

    ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(this.hoop.x - this.hoop.w / 2, this.hoop.y);
    ctx.lineTo(this.hoop.x + this.hoop.w / 2, this.hoop.y); ctx.stroke();

    Core.updateAndDrawParticles(ctx, this.particles);
    if (!this.gameEnded) this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() {
    cancelAnimationFrame(this.raf);
    if (this.cleanup) this.cleanup();
    this.canvas = null;
  }
};
