window.GameModules = window.GameModules || {};
window.GameModules.darts = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.isBot = !this.is2P && api.mode !== 'solo';
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.turn = 0;
    this.dartsLeft = 3;
    this.gameEnded = false;
    this.lastSync = 0;

    if (api && api.unlockLevel) {
      for (let lv = 1; lv <= 12; lv++) api.unlockLevel(lv);
    }

    api.stage.innerHTML = `<canvas id="dtCanvas" width="330" height="430" style="width:100%; max-width:350px; height:auto; border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    api.controls.innerHTML = '<div style="text-align:center; color:#fde047; font-size:12.5px; font-weight:800; padding-bottom:24px;">🎯 ডার্টটি ওপরের দিকে সোয়াইপ করে ছুড়ুন! (প্রতি টার্নে ৩টি ডার্ট)</div>';

    this.canvas = document.getElementById('dtCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.landedDarts = new Array();
    this.sectors = new Array(20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5);
    this.setupBoard();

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
      if (window.isGamePaused || this.gameEnded || this.dart.flying) return;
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
        const vx = Math.max(-5.5, Math.min(5.5, dx * 0.055));
        const vy = Math.max(-15.5, Math.min(-8.5, dy * 0.085));
        this.throwDart(vx, vy, false);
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

  setupBoard() {
    this.turn = 0;
    this.dartsLeft = 3;
    this.landedDarts = new Array();
    this.scores = new Array(0, 0);
    this.timeLeft = 90;
    this.frameTick = 0;
    this.gameEnded = false;
    this.targetScore = 100 + this.level * 40;
    this.board = {
      x: 165,
      y: 138,
      r: 108,
      vx: (!this.is2P && this.level >= 4) ? (0.7 + this.level * 0.12) : 0
    };
    this.resetDart();
    this.updateHUD();
  },
  resetDart() {
    this.dart = {
      x: 165,
      y: 375,
      vx: 0,
      vy: 0,
      scale: 1,
      flying: false,
      flightFrames: 0
    };
  },
  throwDart(vx, vy, fromRemote) {
    if (this.dart.flying || this.gameEnded) return;
    SFX.move();
    this.dart.vx = vx;
    this.dart.vy = vy;
    this.dart.flying = true;
    this.dart.flightFrames = 0;
    if (this.isOnline && !fromRemote) {
      this.api.syncMove({ type: 'throw', vx: Number(vx.toFixed(3)), vy: Number(vy.toFixed(3)) });
    }
  },
  calcDartPoints(hitX, hitY) {
    const dx = hitX - this.board.x;
    const dy = hitY - this.board.y;
    const dist = Math.hypot(dx, dy);
    if (dist > this.board.r) return { pts: 0, label: 'Miss!' };
    if (dist <= 9) return { pts: 50, label: '🎯 DOUBLE BULL! +50' };
    if (dist <= 19) return { pts: 25, label: '🎯 BULLSEYE! +25' };

    let deg = (Math.atan2(dy, dx) * 180 / Math.PI) + 99;
    if (deg < 0) deg += 360;
    const secIdx = Math.floor(deg / 18) % 20;
    const base = this.sectors.at(secIdx);

    if (dist >= 58 && dist <= 68) return { pts: base * 3, label: `🔥 TRIPLE ${base}! +${base * 3}` };
    if (dist >= 96 && dist <= 108) return { pts: base * 2, label: `✨ DOUBLE ${base}! +${base * 2}` };
    return { pts: base, label: `🎯 Hit ${base} (+${base})` };
  },
  updateHUD() {
    const dartsIcons = '🎯'.repeat(this.dartsLeft);
    if (this.is2P) {
      const lbl = this.turn === 0
        ? (this.isOnline && this.mySlot === 0 ? `⏱ ${this.timeLeft}s • You ${dartsIcons}` : `⏱ ${this.timeLeft}s • P1 ${dartsIcons}`)
        : (this.isOnline && this.mySlot === 1 ? `⏱ ${this.timeLeft}s • You ${dartsIcons}` : `⏱ ${this.timeLeft}s • P2 ${dartsIcons}`);
      this.api.setTurn(lbl, this.turn === 0 ? '#059669' : '#2563eb');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.isBot) {
      this.api.setTurn(this.turn === 0 ? `⏱ ${this.timeLeft}s • You ${dartsIcons}` : `⏱ ${this.timeLeft}s • Bot ${dartsIcons}`, this.turn === 0 ? '#059669' : '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `You: ${this.scores.at(0)} | Bot: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`Stage ${this.level}/12`, '#059669');
      this.api.updateScore(this.scores.at(0), 0, `Score: ${this.scores.at(0)}/${this.targetScore}`);
    }
  },
  onRemoteState(st) {
    if (!st || this.gameEnded) return;
    if (st.type === 'win') {
      this.gameEnded = true;
      cancelAnimationFrame(this.raf);
      return this.api.onWin(st.winnerText);
    }
    if (st.type === 'throw') {
      this.throwDart(st.vx, st.vy, true);
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (typeof st.timeLeft === 'number') this.timeLeft = st.timeLeft;
      if (st.board) {
        this.board.x = st.board.x;
        this.board.vx = st.board.vx;
      }
      if (st.dart) {
        this.dart.x = st.dart.x;
        this.dart.y = st.dart.y;
        this.dart.scale = st.dart.scale;
        this.dart.flying = st.dart.flying;
      }
      if (typeof st.turn === 'number') this.turn = st.turn;
      if (typeof st.dartsLeft === 'number') this.dartsLeft = st.dartsLeft;
      if (Array.isArray(st.scores)) this.scores = st.scores;
      if (Array.isArray(st.landedDarts)) this.landedDarts = st.landedDarts;
      this.updateHUD();
    }
  },
  doBotThrow() {
    if (this.dart.flying || window.isGamePaused || this.gameEnded) return;
    const targetX = this.board.x + (Math.random() - 0.5) * (this.api.mode === 'bot_hard' ? 14 : 38);
    const targetY = this.board.y - 62 + (Math.random() - 0.5) * (this.api.mode === 'bot_hard' ? 14 : 38);
    const frames = 22;
    const vx = (targetX - 165) / frames;
    const vy = ((targetY - 375) / frames) - 0.5 * 0.16 * frames;
    this.throwDart(vx, vy, false);
  },

  finishThrow(hitX, hitY) {
    if (this.gameEnded) return;
    const res = this.calcDartPoints(hitX, hitY);
    if (res.pts > 0) {
      SFX.coin();
      Core.spawnParticles(this.particles, hitX, hitY, '#fde047', 16);
      this.landedDarts.push({
        ox: hitX - this.board.x,
        oy: hitY - this.board.y,
        color: this.turn === 0 ? '#38bdf8' : '#f43f5e'
      });
      if (this.landedDarts.length > 6) this.landedDarts.shift();
    } else {
      SFX.capture();
    }
    Core.toast(res.label);

    if (!this.is2P && !this.isBot) {
      this.scores.splice(0, 1, this.scores.at(0) + res.pts);
      if (this.scores.at(0) >= this.targetScore) {
        SFX.win();
        if (this.level < 12) {
          if (this.api.unlockLevel) this.api.unlockLevel(this.level + 1);
          Core.toast(`🎉 Stage ${this.level} Cleared!`);
          this.level++;
          this.setupBoard();
          return;
        } else {
          this.gameEnded = true;
          cancelAnimationFrame(this.raf);
          return this.api.onWin('P1 (Darts Champion - 12 Stages!)');
        }
      }
      this.resetDart();
      this.updateHUD();
      return;
    }

    this.scores.splice(this.turn, 1, this.scores.at(this.turn) + res.pts);
    this.dartsLeft--;

    if (this.dartsLeft <= 0) {
      this.turn = 1 - this.turn;
      this.dartsLeft = 3;
      this.landedDarts = new Array();
    }

    this.resetDart();
    this.updateHUD();

    if (this.isBot && this.turn === 1) {
      setTimeout(() => this.doBotThrow(), 700);
    } else if (this.isOnline && window.onlineAutoBot && this.turn === this.mySlot) {
      setTimeout(() => this.doBotThrow(), 700);
    }
  },
  loop() {
    if (!this.canvas || this.gameEnded) return;
    const now = performance.now();
    if (!window.isGamePaused) {
      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        if (this.is2P || this.isBot) {
          this.frameTick++;
          if (this.frameTick % 60 === 0) {
            this.timeLeft--;
            this.updateHUD();
            if (this.timeLeft <= 0) {
              this.gameEnded = true;
              SFX.win();
              cancelAnimationFrame(this.raf);
              const winTxt = this.scores.at(0) >= this.scores.at(1)
                ? (this.isBot ? `🔵 আপনি জয়ী! (${this.scores.at(0)} pts)` : `🔵 P1 জয়ী! (${this.scores.at(0)} vs ${this.scores.at(1)})`)
                : (this.isBot ? `🤖 Smart Bot জয়ী! (${this.scores.at(1)} pts)` : `🔴 P2 জয়ী! (${this.scores.at(1)} vs ${this.scores.at(0)})`);
              if (this.isOnline) this.api.syncMove({ type: 'win', winnerText: winTxt });
              return this.api.onWin(winTxt);
            }
          }
        }

        if (this.board.vx !== 0) {
          this.board.x += this.board.vx;
          if (this.board.x < 118) { this.board.x = 118; this.board.vx = Math.abs(this.board.vx); }
          if (this.board.x > 212) { this.board.x = 212; this.board.vx = -Math.abs(this.board.vx); }
        }

        if (this.dart.flying) {
          this.dart.flightFrames++;
          this.dart.x += this.dart.vx;
          this.dart.y += this.dart.vy;
          this.dart.vy += 0.16;
          this.dart.scale = Math.max(0.45, 1 - this.dart.flightFrames * 0.025);

          if (this.dart.flightFrames >= 22 || this.dart.y <= 35) {
            this.dart.flying = false;
            this.finishThrow(this.dart.x, this.dart.y);
          }
        }

        if (this.isOnline && now - this.lastSync > 55) {
          this.lastSync = now;
          this.api.syncMove({
            type: 'sync',
            timeLeft: this.timeLeft,
            turn: this.turn,
            dartsLeft: this.dartsLeft,
            scores: this.scores,
            landedDarts: this.landedDarts,
            board: { x: Number(this.board.x.toFixed(1)), vx: Number(this.board.vx.toFixed(2)) },
            dart: {
              x: Number(this.dart.x.toFixed(1)),
              y: Number(this.dart.y.toFixed(1)),
              scale: Number(this.dart.scale.toFixed(2)),
              flying: this.dart.flying
            }
          });
        }
      }
    }

    const ctx = this.ctx;
    ctx.fillStyle = '#04130f'; ctx.fillRect(0, 0, 330, 430);
    ctx.fillStyle = '#064e3b'; ctx.fillRect(10, 10, 310, 410);
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2; ctx.strokeRect(10, 10, 310, 410);

    const bx = this.board.x, by = this.board.y, br = this.board.r;
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(bx, by, br + 8, 0, Math.PI * 2); ctx.fill();

    for (let i = 0; i < 20; i++) {
      const a1 = ((i * 18) - 99) * Math.PI / 180;
      const a2 = (((i + 1) * 18) - 99) * Math.PI / 180;
      const isEven = i % 2 === 0;

      ctx.fillStyle = isEven ? '#1f2937' : '#fef3c7';
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.arc(bx, by, br, a1, a2); ctx.closePath(); ctx.fill();

      ctx.fillStyle = isEven ? '#dc2626' : '#16a34a';
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.arc(bx, by, br, a1, a2); ctx.closePath(); ctx.fill();

      ctx.fillStyle = isEven ? '#1f2937' : '#fef3c7';
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.arc(bx, by, br - 12, a1, a2); ctx.closePath(); ctx.fill();

      ctx.fillStyle = isEven ? '#dc2626' : '#16a34a';
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.arc(bx, by, 68, a1, a2); ctx.closePath(); ctx.fill();

      ctx.fillStyle = isEven ? '#1f2937' : '#fef3c7';
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.arc(bx, by, 58, a1, a2); ctx.closePath(); ctx.fill();

      const midA = (a1 + a2) / 2;
      ctx.fillStyle = '#fde047'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(this.sectors.at(i)), bx + Math.cos(midA) * (br + 1), by + Math.sin(midA) * (br + 1));
    }

    ctx.fillStyle = '#16a34a'; ctx.beginPath(); ctx.arc(bx, by, 19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(bx, by, 9, 0, Math.PI * 2); ctx.fill();

    this.landedDarts.forEach((ld) => {
      ctx.fillStyle = ld.color; ctx.beginPath(); ctx.arc(bx + ld.ox, by + ld.oy, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke();
    });

    if (this.dragStart && this.dragCurr && !this.dart.flying) {
      const dx = this.dragCurr.x - this.dragStart.x;
      const dy = this.dragCurr.y - this.dragStart.y;
      if (dy < -10) {
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.7)'; ctx.setLineDash(new Array(5, 5));
        ctx.beginPath(); ctx.moveTo(this.dart.x, this.dart.y);
        ctx.lineTo(this.dart.x + dx * 0.85, this.dart.y + dy * 0.85); ctx.stroke();
        ctx.setLineDash(new Array());
      }
    }

    ctx.save(); ctx.translate(this.dart.x, this.dart.y); ctx.scale(this.dart.scale, this.dart.scale);
    ctx.fillStyle = this.turn === 0 ? '#38bdf8' : '#f43f5e';
    ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(-8, 12); ctx.lineTo(0, 6); ctx.lineTo(8, 12); ctx.closePath(); ctx.fill();
    ctx.restore();

    Core.updateAndDrawParticles(ctx, this.particles);
    if (!this.gameEnded) this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() {
    cancelAnimationFrame(this.raf);
    if (this.cleanup) this.cleanup();
    this.canvas = null;
  }
};

