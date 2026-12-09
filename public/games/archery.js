window.GameModules = window.GameModules || {};
window.GameModules.archery = {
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
    this.arrowsShot = 0;
    this.lastSync = 0;

    api.stage.innerHTML = `<canvas id="arCanvas" width="330" height="430" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    api.controls.innerHTML = '<div style="text-align:center; color:#fde047; font-size:13px; font-weight:800;">🏹 ধনুক টেনে ধরে লক্ষ্য স্থির করে তীর ছুড়ুন! (Wind বাতাসের দিক খেয়াল রাখুন)</div>';

    this.canvas = document.getElementById('arCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.stuckArrows = new Array();
    this.setupRange();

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
      if (window.isGamePaused || this.arrow.flying) return;
      if (this.isBot && this.turn === 1) return;
      if (this.isOnline && this.turn !== this.mySlot) return;
      const p = getPos(e);
      if (p.y > 260) {
        this.dragStart = { x: this.bow.x, y: this.bow.y };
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
      const dx = this.dragStart.x - this.dragCurr.x;
      const dy = this.dragStart.y - this.dragCurr.y;
      const pull = Math.hypot(dx, dy);
      if (pull > 15 && dy < -10) {
        const power = Math.min(16.5, pull * 0.16);
        const ang = Math.atan2(dy, dx);
        this.shootArrow(Math.cos(ang) * power, Math.sin(ang) * power, false);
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
  setupRange() {
    this.turn = 0;
    this.scores = new Array(0, 0);
    this.arrowsShot = 0;
    this.targetScore = this.level * 25;
    this.stuckArrows = new Array();
    this.bow = { x: 165, y: 375 };
    this.target = {
      x: 165,
      y: 95,
      r: Math.max(26, 44 - this.level),
      vx: (this.level >= 2 || this.is2P) ? (0.9 + this.level * 0.14) : 0
    };
    this.rollWind();
    this.resetArrow();
    this.updateHUD();
  },
  rollWind() {
    const maxW = this.is2P ? 0.09 : Math.min(0.14, 0.02 + this.level * 0.01);
    this.wind = Number(((Math.random() * 2 - 1) * maxW).toFixed(3));
  },
  resetArrow() {
    this.arrow = {
      x: this.bow.x,
      y: this.bow.y,
      vx: 0,
      vy: 0,
      ang: -Math.PI / 2,
      flying: false
    };
  },
  shootArrow(vx, vy, fromRemote) {
    if (this.arrow.flying) return;
    SFX.move();
    this.arrow.vx = vx;
    this.arrow.vy = vy;
    this.arrow.ang = Math.atan2(vy, vx);
    this.arrow.flying = true;
    if (this.isOnline && !fromRemote) {
      this.api.syncMove({ type: 'shoot', vx: Number(vx.toFixed(3)), vy: Number(vy.toFixed(3)), wind: this.wind });
    }
  },
  updateHUD() {
    const wDir = this.wind > 0.005 ? `💨 ➡️ ${(this.wind * 100).toFixed(0)}` : (this.wind < -0.005 ? `💨 ⬅️ ${Math.abs(this.wind * 100).toFixed(0)}` : '🍃 Calm');
    if (this.is2P) {
      const lbl = this.turn === 0
        ? (this.isOnline && this.mySlot === 0 ? 'Your Turn (P1)' : 'P1 Turn')
        : (this.isOnline && this.mySlot === 1 ? 'Your Turn (P2)' : 'P2 Turn');
      this.api.setTurn(lbl, this.turn === 0 ? '#059669' : '#2563eb');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 ${this.scores.at(0)} | 🔴 ${this.scores.at(1)} • ${wDir}`);
    } else if (this.isBot) {
      this.api.setTurn(this.turn === 0 ? 'Your Shot' : 'Bot Aiming...', this.turn === 0 ? '#059669' : '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `You: ${this.scores.at(0)} | Bot: ${this.scores.at(1)} • ${wDir}`);
    } else {
      this.api.setTurn(`Stage ${this.level}/12`, '#059669');
      this.api.updateScore(this.scores.at(0), 0, `Pts: ${this.scores.at(0)}/${this.targetScore} • ${wDir}`);
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'shoot') {
      if (typeof st.wind === 'number') this.wind = st.wind;
      this.shootArrow(st.vx, st.vy, true);
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (st.target) {
        this.target.x = st.target.x;
        this.target.vx = st.target.vx;
      }
      if (st.arrow) {
        this.arrow.x = st.arrow.x;
        this.arrow.y = st.arrow.y;
        this.arrow.vx = st.arrow.vx;
        this.arrow.vy = st.arrow.vy;
        this.arrow.ang = st.arrow.ang;
        this.arrow.flying = st.arrow.flying;
      }
      if (typeof st.wind === 'number') this.wind = st.wind;
      if (typeof st.turn === 'number') this.turn = st.turn;
      if (Array.isArray(st.scores)) this.scores = st.scores;
      this.updateHUD();
    }
  },
  doBotShot() {
    if (this.arrow.flying || window.isGamePaused) return;
    const flightFrames = 22;
    const futureTargetX = this.target.x + this.target.vx * flightFrames;
    const windDrift = 0.5 * this.wind * flightFrames * flightFrames;
    const dx = futureTargetX - this.bow.x - windDrift;
    const dy = this.target.y - this.bow.y;
    const err = this.api.mode === 'bot_hard' ? 4 : (this.api.mode === 'bot_mid' ? 14 : 28);
    const vx = (dx + (Math.random() - 0.5) * err) / flightFrames;
    const vy = (dy / flightFrames) - 0.5 * 0.14 * flightFrames;
    this.shootArrow(vx, vy, false);
  },
  finishShot(hitPts) {
    this.arrowsShot++;
    if (hitPts > 0) {
      const activeSlot = (this.is2P || this.isBot) ? this.turn : 0;
      this.scores.splice(activeSlot, 1, this.scores.at(activeSlot) + hitPts);
      Core.toast(hitPts === 10 ? '🎯 BULLSEYE! +10' : `🏹 Hit! +${hitPts}`);
    } else {
      SFX.capture();
    }

    if (!this.is2P && !this.isBot) {
      if (this.scores.at(0) >= this.targetScore) {
        SFX.win();
        if (this.level < 12) {
          this.api.unlockLevel(this.level + 1);
          Core.toast(`🎉 Stage ${this.level} Cleared!`);
          this.level++;
          this.setupRange();
          return;
        } else {
          cancelAnimationFrame(this.raf);
          return this.api.onWin('P1 (Archery Master - 12 Stages!)');
        }
      }
      this.rollWind();
      this.resetArrow();
      this.updateHUD();
      return;
    }

    if (!this.isOnline && this.arrowsShot >= 10 && this.scores.at(0) !== this.scores.at(1)) {
      SFX.win();
      cancelAnimationFrame(this.raf);
      const winTxt = this.scores.at(0) > this.scores.at(1)
        ? (this.isBot ? 'You (Master Archer!)' : '🔵 P1 (Master Archer!)')
        : (this.isBot ? 'Bot AI' : '🔴 P2 (Master Archer!)');
      return this.api.onWin(winTxt);
    }

    this.turn = 1 - this.turn;
    this.rollWind();
    this.resetArrow();
    this.updateHUD();

    if (this.isBot && this.turn === 1) {
      setTimeout(() => this.doBotShot(), 750);
    } else if (this.isOnline && window.onlineAutoBot && this.turn === this.mySlot) {
      setTimeout(() => this.doBotShot(), 750);
    }
  },
  loop() {
    if (!this.canvas) return;
    const now = performance.now();
    if (!window.isGamePaused) {
      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        if (this.target.vx !== 0) {
          this.target.x += this.target.vx;
          if (this.target.x < 55) { this.target.x = 55; this.target.vx = Math.abs(this.target.vx); }
          if (this.target.x > 275) { this.target.x = 275; this.target.vx = -Math.abs(this.target.vx); }
        }

        if (this.arrow.flying) {
          this.arrow.vx += this.wind;
          this.arrow.vy += 0.14;
          this.arrow.x += this.arrow.vx;
          this.arrow.y += this.arrow.vy;
          this.arrow.ang = Math.atan2(this.arrow.vy, this.arrow.vx);

          const distToTarget = Math.hypot(this.arrow.x - this.target.x, this.arrow.y - this.target.y);
          if (distToTarget <= this.target.r + 4 && Math.abs(this.arrow.y - this.target.y) < 16) {
            this.arrow.flying = false;
            const ratio = distToTarget / this.target.r;
            const pts = ratio < 0.25 ? 10 : (ratio < 0.55 ? 7 : (ratio < 0.85 ? 5 : 3));
            SFX.coin();
            Core.spawnParticles(this.particles, this.arrow.x, this.arrow.y, '#fde047', 18);
            this.stuckArrows.push({
              offsetX: this.arrow.x - this.target.x,
              color: this.turn === 0 ? '#38bdf8' : '#f43f5e'
            });
            if (this.stuckArrows.length > 6) this.stuckArrows.shift();
            this.finishShot(pts);
          } else if (this.arrow.x < -20 || this.arrow.x > 350 || this.arrow.y < -30 || this.arrow.y > 450) {
            this.arrow.flying = false;
            this.finishShot(0);
          }
        }

        if (this.isOnline && now - this.lastSync > 55) {
          this.lastSync = now;
          this.api.syncMove({
            type: 'sync',
            turn: this.turn,
            scores: this.scores,
            wind: this.wind,
            target: { x: Number(this.target.x.toFixed(1)), vx: Number(this.target.vx.toFixed(2)) },
            arrow: {
              x: Number(this.arrow.x.toFixed(1)),
              y: Number(this.arrow.y.toFixed(1)),
              vx: Number(this.arrow.vx.toFixed(2)),
              vy: Number(this.arrow.vy.toFixed(2)),
              ang: Number(this.arrow.ang.toFixed(2)),
              flying: this.arrow.flying
            }
          });
        }
      }
    }

    const ctx = this.ctx;
    ctx.fillStyle = '#04130f';
    ctx.fillRect(0, 0, 330, 430);
    ctx.fillStyle = '#064e3b';
    ctx.fillRect(10, 10, 310, 410);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, 310, 410);

    // Target Rings
    const rings = new Array(
      { scale: 1.0, col: '#ffffff' },
      { scale: 0.8, col: '#1e293b' },
      { scale: 0.6, col: '#2563eb' },
      { scale: 0.4, col: '#ef4444' },
      { scale: 0.2, col: '#fde047' }
    );
    rings.forEach((rg) => {
      ctx.fillStyle = rg.col;
      ctx.beginPath();
      ctx.arc(this.target.x, this.target.y, this.target.r * rg.scale, 0, Math.PI * 2);
      ctx.fill();
    });

    // Stuck Arrows on Target
    this.stuckArrows.forEach((sa) => {
      const sx = this.target.x + sa.offsetX;
      const sy = this.target.y;
      ctx.strokeStyle = sa.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx, sy + 22);
      ctx.stroke();
    });

    // Aim Guide & Bow
    let bowAng = -Math.PI / 2;
    if (this.dragStart && this.dragCurr && !this.arrow.flying) {
      const dx = this.dragStart.x - this.dragCurr.x;
      const dy = this.dragStart.y - this.dragCurr.y;
      if (dy < -10) {
        bowAng = Math.atan2(dy, dx);
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.6)';
        ctx.setLineDash(new Array(5, 5));
        ctx.beginPath();
        ctx.moveTo(this.bow.x, this.bow.y);
        ctx.lineTo(this.bow.x + Math.cos(bowAng) * 140, this.bow.y + Math.sin(bowAng) * 140);
        ctx.stroke();
        ctx.setLineDash(new Array());
      }
    }

    // Draw Bow Arc
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(this.bow.x, this.bow.y, 28, bowAng - 1.1, bowAng + 1.1);
    ctx.stroke();

    // Draw Active Arrow
    const ax = this.arrow.flying ? this.arrow.x : this.bow.x;
    const ay = this.arrow.flying ? this.arrow.y : this.bow.y;
    const aang = this.arrow.flying ? this.arrow.ang : bowAng;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(aang);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.lineTo(16, 0);
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(12, -5);
    ctx.lineTo(12, 5);
    ctx.closePath();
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
