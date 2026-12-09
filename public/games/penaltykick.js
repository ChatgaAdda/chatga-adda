window.GameModules = window.GameModules || {};
window.GameModules.penaltykick = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.isBot = !this.is2P && api.mode !== 'solo';
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.turn = 0;
    this.kicksTaken = 0;
    this.scores = new Array(0, 0);
    this.lastSync = 0;

    api.stage.innerHTML = `<canvas id="pkCanvas" width="330" height="430" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    api.controls.innerHTML = '<div style="text-align:center; color:#fde047; font-size:13px; font-weight:800;">⚽ বলটি ওপরের দিকে সোয়াইপ করে গোলপোস্টে কিক নিন! (গোলকিপারকে ফাঁকি দিন)</div>';

    this.canvas = document.getElementById('pkCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.setupPitch();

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
      if (window.isGamePaused || this.ball.kicked) return;
      if (this.isBot && this.turn === 1) return;
      if (this.isOnline && this.turn !== this.mySlot) return;
      const p = getPos(e);
      if (p.y > 270) {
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
        const vx = Math.max(-7.5, Math.min(7.5, dx * 0.075));
        const vy = Math.max(-16.5, Math.min(-10.5, dy * 0.095));
        this.kickBall(vx, vy, false);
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
  setupPitch() {
    this.turn = 0;
    this.kicksTaken = 0;
    this.scores = new Array(0, 0);
    this.targetGoals = 3 + Math.floor(this.level / 2);
    this.goal = { x: 55, y: 65, w: 220, h: 78 };
    this.resetShot();
    this.updateHUD();
  },
  resetShot() {
    this.ball = {
      x: 165,
      y: 365,
      vx: 0,
      vy: 0,
      scale: 1,
      kicked: false,
      frames: 0
    };
    this.keeper = {
      x: 165,
      y: 122,
      w: 44,
      h: 34,
      targetX: 165,
      diveDir: 0
    };
  },
  kickBall(vx, vy, fromRemote) {
    if (this.ball.kicked) return;
    SFX.move();
    this.ball.vx = vx;
    this.ball.vy = vy;
    this.ball.kicked = true;
    this.ball.frames = 0;

    // Keeper predicts shot direction with level-based accuracy
    const predictedX = 165 + vx * 20;
    const mistake = (Math.random() - 0.5) * Math.max(25, 135 - this.level * 8);
    this.keeper.targetX = Math.max(75, Math.min(255, predictedX + mistake));
    this.keeper.diveDir = Math.sign(this.keeper.targetX - 165);

    if (this.isOnline && !fromRemote) {
      this.api.syncMove({
        type: 'kick',
        vx: Number(vx.toFixed(3)),
        vy: Number(vy.toFixed(3)),
        kTarget: Math.round(this.keeper.targetX)
      });
    }
  },
  updateHUD() {
    if (this.is2P) {
      const lbl = this.turn === 0
        ? (this.isOnline && this.mySlot === 0 ? 'Your Kick (🔵 P1)' : '🔵 P1 Kick')
        : (this.isOnline && this.mySlot === 1 ? 'Your Kick (🔴 P2)' : '🔴 P2 Kick');
      this.api.setTurn(lbl, this.turn === 0 ? '#059669' : '#2563eb');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.isBot) {
      this.api.setTurn(this.turn === 0 ? 'Your Kick ⚽' : 'Bot Kicking...', this.turn === 0 ? '#059669' : '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `You: ${this.scores.at(0)} | Bot: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`Match ${this.level}/12`, '#059669');
      this.api.updateScore(this.scores.at(0), 0, `Goals: ${this.scores.at(0)}/${this.targetGoals}`);
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'kick') {
      this.kickBall(st.vx, st.vy, true);
      if (typeof st.kTarget === 'number') {
        this.keeper.targetX = st.kTarget;
        this.keeper.diveDir = Math.sign(st.kTarget - 165);
      }
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (st.ball) {
        this.ball.x = st.ball.x;
        this.ball.y = st.ball.y;
        this.ball.scale = st.ball.scale;
        this.ball.kicked = st.ball.kicked;
      }
      if (st.keeper) {
        this.keeper.x = st.keeper.x;
        this.keeper.diveDir = st.keeper.diveDir;
      }
      if (typeof st.turn === 'number') this.turn = st.turn;
      if (Array.isArray(st.scores)) this.scores = st.scores;
      this.updateHUD();
    }
  },
  doBotKick() {
    if (this.ball.kicked || window.isGamePaused) return;
    const corner = Math.random() > 0.5 ? 1 : -1;
    const vx = corner * (3.2 + Math.random() * 2.6);
    const vy = -13.5 - Math.random() * 1.8;
    this.kickBall(vx, vy, false);
  },
  finishKick() {
    this.kicksTaken++;
    const inGoalX = this.ball.x > this.goal.x + 8 && this.ball.x < this.goal.x + this.goal.w - 8;
    const inGoalY = this.ball.y > this.goal.y + 6 && this.ball.y < this.goal.y + this.goal.h + 10;
    const savedByKeeper = Math.abs(this.ball.x - this.keeper.x) < 30 && Math.abs(this.ball.y - this.keeper.y) < 26;

    if (inGoalX && inGoalY && !savedByKeeper) {
      SFX.goal();
      Core.spawnParticles(this.particles, this.ball.x, this.ball.y, '#fde047', 24);
      const activeSlot = (this.is2P || this.isBot) ? this.turn : 0;
      this.scores.splice(activeSlot, 1, this.scores.at(activeSlot) + 1);
      Core.toast('⚽ GOOOAAAL! 🎉');
    } else if (savedByKeeper) {
      SFX.capture();
      Core.spawnParticles(this.particles, this.keeper.x, this.keeper.y, '#38bdf8', 16);
      Core.toast('🧤 WHAT A SAVE! গোলকিপার ধরে ফেলেছে!');
    } else {
      SFX.capture();
      Core.toast('❌ পোস্টের বাইরে গেছে!');
    }

    if (!this.is2P && !this.isBot) {
      if (this.scores.at(0) >= this.targetGoals) {
        SFX.win();
        if (this.level < 12) {
          this.api.unlockLevel(this.level + 1);
          Core.toast(`🎉 Match ${this.level} Won!`);
          this.level++;
          this.setupPitch();
          return;
        } else {
          cancelAnimationFrame(this.raf);
          return this.api.onWin('P1 (World Cup Penalty Champion - 12 Matches!)');
        }
      }
      this.resetShot();
      this.updateHUD();
      return;
    }

    if (!this.isOnline && this.kicksTaken >= 10 && this.kicksTaken % 2 === 0 && this.scores.at(0) !== this.scores.at(1)) {
      SFX.win();
      cancelAnimationFrame(this.raf);
      const winTxt = this.scores.at(0) > this.scores.at(1)
        ? (this.isBot ? 'You (Penalty Shootout Champion!)' : '🔵 P1 (Penalty Shootout Champion!)')
        : (this.isBot ? 'Bot AI' : '🔴 P2 (Penalty Shootout Champion!)');
      return this.api.onWin(winTxt);
    }

    this.turn = 1 - this.turn;
    this.resetShot();
    this.updateHUD();

    if (this.isBot && this.turn === 1) {
      setTimeout(() => this.doBotKick(), 750);
    } else if (this.isOnline && window.onlineAutoBot && this.turn === this.mySlot) {
      setTimeout(() => this.doBotKick(), 750);
    }
  },
  loop() {
    if (!this.canvas) return;
    const now = performance.now();
    if (!window.isGamePaused) {
      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        if (this.ball.kicked) {
          this.ball.frames++;
          this.ball.x += this.ball.vx;
          this.ball.y += this.ball.vy;
          this.ball.vy += 0.12;
          this.ball.scale = Math.max(0.55, 1 - this.ball.frames * 0.02);

          const dxK = this.keeper.targetX - this.keeper.x;
          this.keeper.x += dxK * 0.14;

          if (this.ball.frames >= 20 || this.ball.y <= 92) {
            this.ball.kicked = false;
            this.finishKick();
          }
        }

        if (this.isOnline && now - this.lastSync > 55) {
          this.lastSync = now;
          this.api.syncMove({
            type: 'sync',
            turn: this.turn,
            scores: this.scores,
            ball: {
              x: Number(this.ball.x.toFixed(1)),
              y: Number(this.ball.y.toFixed(1)),
              scale: Number(this.ball.scale.toFixed(2)),
              kicked: this.ball.kicked
            },
            keeper: {
              x: Number(this.keeper.x.toFixed(1)),
              diveDir: this.keeper.diveDir
            }
          });
        }
      }
    }

    const ctx = this.ctx;
    // Stadium & Grass Pitch
    ctx.fillStyle = '#04130f';
    ctx.fillRect(0, 0, 330, 430);
    ctx.fillStyle = '#065f46';
    ctx.fillRect(10, 125, 310, 295);

    // Penalty Box Markings
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(35, 143, 260, 115);
    ctx.beginPath();
    ctx.arc(165, 365, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Goal Net
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(this.goal.x, this.goal.y, this.goal.w, this.goal.h);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    for (let nx = this.goal.x; nx <= this.goal.x + this.goal.w; nx += 14) {
      ctx.beginPath(); ctx.moveTo(nx, this.goal.y); ctx.lineTo(nx, this.goal.y + this.goal.h); ctx.stroke();
    }
    for (let ny = this.goal.y; ny <= this.goal.y + this.goal.h; ny += 13) {
      ctx.beginPath(); ctx.moveTo(this.goal.x, ny); ctx.lineTo(this.goal.x + this.goal.w, ny); ctx.stroke();
    }

    // Goalposts
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.strokeRect(this.goal.x, this.goal.y, this.goal.w, this.goal.h);

    // Goalkeeper
    ctx.save();
    ctx.translate(this.keeper.x, this.keeper.y);
    if (this.ball.kicked && Math.abs(this.keeper.diveDir) > 0) {
      ctx.rotate(this.keeper.diveDir * 0.45);
    }
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(-18, -14, 36, 28, 8);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, -20, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Swipe Aim Line
    if (this.dragStart && this.dragCurr && !this.ball.kicked) {
      const dx = this.dragCurr.x - this.dragStart.x;
      const dy = this.dragCurr.y - this.dragStart.y;
      if (dy < -10) {
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)';
        ctx.setLineDash(new Array(5, 5));
        ctx.beginPath();
        ctx.moveTo(this.ball.x, this.ball.y);
        ctx.lineTo(this.ball.x + dx * 0.9, this.ball.y + dy * 0.9);
        ctx.stroke();
        ctx.setLineDash(new Array());
      }
    }

    // Football
    ctx.save();
    ctx.translate(this.ball.x, this.ball.y);
    ctx.scale(this.ball.scale, this.ball.scale);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() {
    cancelAnimationFrame(this.raf);
    if (this.cleanup) this.cleanup();
    this.canvas = null;
  }
};
