window.GameModules = window.GameModules || {};
window.GameModules.cyberpong = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.isBot = !this.is2P && api.mode !== 'solo';
    this.mySlot = api.mySlot || 0;
    this.flipView = this.isOnline && this.mySlot === 1;
    this.scores = new Array(0, 0);
    this.gameEnded = false;
    this.lastSync = 0;
    this.lastPadSend = 0;

    api.stage.innerHTML = `<canvas id="pgCanvas" width="320" height="440" style="width:100%; max-width:345px; height:auto; border-radius:16px; border:2px solid #38bdf8; touch-action:none;"></canvas>`;
    api.controls.innerHTML = '<div style="text-align:center; color:#fde047; font-size:12px; font-weight:800; padding-bottom:24px;">🛡️ দুপাশে ৫০% বাউন্স ওয়াল • ⭐ তারা ধরলে +২ গোল • First to 7!</div>';

    this.canvas = document.getElementById('pgCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.netBall = { x: 160, y: 220, vx: 0, vy: 0 };
    this.setupMatch();

    const getPos = (e) => {
      const r = this.canvas.getBoundingClientRect();
      const t = e.touches ? e.touches.at(0) : e;
      let x = (t.clientX - r.left) * (320 / r.width);
      let y = (t.clientY - r.top) * (440 / r.height);
      if (this.flipView) { x = 320 - x; y = 440 - y; }
      return { x, y };
    };

    const handleMove = (e) => {
      e.preventDefault();
      if (window.isGamePaused || this.gameEnded) return;
      const list = e.touches ? Array.from(e.touches) : new Array(e);
      list.forEach((pt) => {
        const p = getPos(pt);
        if (this.api.mode === 'offline_p2') {
          if (p.y > 220) this.movePaddle(0, p.x, p.y, false);
          else this.movePaddle(1, p.x, p.y, false);
        } else {
          this.movePaddle(this.isOnline ? this.mySlot : 0, p.x, p.y, false);
        }
      });
    };

    this.canvas.addEventListener('pointerdown', handleMove);
    this.canvas.addEventListener('pointermove', handleMove);
    this.canvas.addEventListener('touchmove', handleMove, { passive: false });

    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupMatch() {
    this.scores = new Array(0, 0);
    this.gameEnded = false;
    this.targetPts = 7;
    this.ringAng = 0;
    this.lastHitter = 0;
    this.bonusStar = { active: true, x: 160, y: 220, timer: 0 };
    this.paddles = new Array(
      { x: 160, y: 365, px: 160, py: 365, r: 24, color: '#10b981' },
      { x: 160, y: 75, px: 160, py: 75, r: 24, color: '#f43f5e' }
    );
    this.resetBall(1);
    this.updateHUD();
  },
  resetBall(dirY) {
    const baseSpd = 4.5;
    const ang = (Math.random() - 0.5) * 0.72;
    this.lastHitter = dirY === 1 ? 1 : 0;
    this.ball = {
      x: 160,
      y: 220,
      vx: Math.sin(ang) * baseSpd,
      vy: dirY * Math.cos(ang) * baseSpd,
      r: 10
    };
    if (this.netBall) Object.assign(this.netBall, this.ball);
  },
  movePaddle(slot, rawX, rawY, fromRemote) {
    const pd = this.paddles.at(slot);
    if (!pd) return;
    pd.px = pd.x;
    pd.py = pd.y;
    const nx = Math.max(pd.r + 14, Math.min(306 - pd.r, rawX));
    const minY = slot === 0 ? (220 + pd.r + 6) : (pd.r + 8);
    const maxY = slot === 0 ? (432 - pd.r) : (220 - pd.r - 6);
    const ny = Math.max(minY, Math.min(maxY, rawY));
    pd.x = nx;
    pd.y = ny;

    if (this.isOnline && !fromRemote && slot === this.mySlot) {
      const now = performance.now();
      if (now - this.lastPadSend > 28) {
        this.lastPadSend = now;
        this.api.syncMove({ type: 'paddle', slot, x: Math.round(nx), y: Math.round(ny) });
      }
    }
  },
  updateHUD() {
    if (this.isOnline) {
      this.api.setTurn(this.mySlot === 0 ? 'Online (🟢 P1)' : 'Online (🔴 P2)', '#059669');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🟢 P1: ${this.scores.at(0)}/7 | 🔴 P2: ${this.scores.at(1)}/7`);
    } else if (this.api.mode === 'offline_p2') {
      this.api.setTurn('50% Wall Arena • First to 7', '#059669');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🟢 P1: ${this.scores.at(0)}/7 | 🔴 P2: ${this.scores.at(1)}/7`);
    } else {
      this.api.setTurn('50% Wall Arena • First to 7', '#059669');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🟢 You: ${this.scores.at(0)}/7 | 🔴 Bot: ${this.scores.at(1)}/7`);
    }
  },
  onRemoteState(st) {
    if (!st || this.gameEnded) return;
    if (st.type === 'win') {
      this.gameEnded = true;
      cancelAnimationFrame(this.raf);
      return this.api.onWin(st.winnerText);
    }
    if (st.type === 'paddle') {
      const pd = this.paddles.at(st.slot);
      if (pd) { pd.x = st.x; if (typeof st.y === 'number') pd.y = st.y; }
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (st.ball) {
        this.netBall.x = st.ball.x;
        this.netBall.y = st.ball.y;
        this.ball.vx = st.ball.vx;
        this.ball.vy = st.ball.vy;
      }
      if (typeof st.p0x === 'number') {
        this.paddles.at(0).x = st.p0x;
        this.paddles.at(0).y = st.p0y || 365;
      }
      if (Array.isArray(st.scores) && (this.scores.at(0) !== st.scores.at(0) || this.scores.at(1) !== st.scores.at(1))) {
        this.scores = st.scores;
        this.ball.x = this.netBall.x;
        this.ball.y = this.netBall.y;
        SFX.goal();
        this.updateHUD();
      }
    }
  },
  updateBotAI(slot) {
    const pd = this.paddles.at(slot);
    if (!pd) return;
    const spd = this.isOnline ? 5.0 : (this.api.mode === 'bot_hard' ? 5.6 : (this.api.mode === 'bot_mid' ? 4.4 : 3.5));
    const ballInBotHalf = this.ball.y < 215;
    const targetX = ballInBotHalf ? Math.max(55, Math.min(265, this.ball.x)) : 160;
    const targetY = ballInBotHalf ? Math.max(46, Math.min(172, this.ball.y - 24)) : 75;
    const dx = targetX - pd.x;
    const dy = targetY - pd.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 2) {
      this.movePaddle(slot, pd.x + (dx / dist) * Math.min(spd, dist), pd.y + (dy / dist) * Math.min(spd, dist), false);
    }
  },
  checkVictory(scorer) {
    if (this.scores.at(scorer) >= this.targetPts) {
      this.gameEnded = true;
      SFX.win();
      cancelAnimationFrame(this.raf);
      const winTxt = scorer === 0
        ? (this.is2P ? '🟢 P1 (Cyber Wall Champion!)' : '🟢 You (Cyber Wall Master!)')
        : (this.is2P ? '🔴 P2 (Cyber Wall Champion!)' : '🤖 Smart Bot');
      if (this.isOnline) this.api.syncMove({ type: 'win', winnerText: winTxt });
      this.api.onWin(winTxt);
      return true;
    }
    return false;
  },
  loop() {
    if (!this.canvas || this.gameEnded) return;
    const now = performance.now();
    if (!window.isGamePaused) {
      this.ringAng += 0.035;
      if (!this.is2P) this.updateBotAI(1);
      else if (this.isOnline && window.onlineAutoBot) this.updateBotAI(this.mySlot);

      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        this.ball.x += this.ball.vx;
        this.ball.y += this.ball.vy;

        // 50% Left & Right Side Bounce Walls (y: 110 to 330)
        const inWallZone = this.ball.y >= 110 && this.ball.y <= 330;
        if (inWallZone) {
          if (this.ball.x - this.ball.r <= 14) {
            this.ball.x = 14 + this.ball.r + 1;
            this.ball.vx = Math.abs(this.ball.vx);
            SFX.click();
            Core.spawnParticles(this.particles, 14, this.ball.y, '#fde047', 8);
          } else if (this.ball.x + this.ball.r >= 306) {
            this.ball.x = 306 - this.ball.r - 1;
            this.ball.vx = -Math.abs(this.ball.vx);
            SFX.click();
            Core.spawnParticles(this.particles, 306, this.ball.y, '#fde047', 8);
          }
        }

        // Bonus Star Pickup (+2 Goals)
        if (this.bonusStar.active) {
          if (Math.hypot(this.ball.x - this.bonusStar.x, this.ball.y - this.bonusStar.y) < this.ball.r + 12) {
            this.bonusStar.active = false;
            this.bonusStar.timer = 260;
            SFX.coin();
            Core.spawnParticles(this.particles, this.bonusStar.x, this.bonusStar.y, '#fde047', 20);
            this.scores.splice(this.lastHitter, 1, this.scores.at(this.lastHitter) + 2);
            Core.toast('⭐ স্টার বোনাস! +2 Goals!');
            this.updateHUD();
            if (this.checkVictory(this.lastHitter)) return;
          }
        } else if (--this.bonusStar.timer <= 0) {
          this.bonusStar.active = true;
          this.bonusStar.x = 110 + Math.random() * 100;
          this.bonusStar.y = 175 + Math.random() * 90;
        }

        for (let s = 0; s < 2; s++) {
          const pd = this.paddles.at(s);
          const dx = this.ball.x - pd.x;
          const dy = this.ball.y - pd.y;
          const dist = Math.hypot(dx, dy);
          const minD = pd.r + this.ball.r;
          if (dist > 0 && dist < minD) {
            this.lastHitter = s;
            const nx = dx / dist;
            const ny = dy / dist;
            this.ball.x = pd.x + nx * (minD + 2);
            this.ball.y = pd.y + ny * (minD + 2);
            const pvx = (pd.x - pd.px) * 0.4;
            const pvy = (pd.y - pd.py) * 0.4;
            const spd = Math.min(10.5, Math.max(5.4, Math.hypot(this.ball.vx, this.ball.vy) + 0.35));
            this.ball.vx = nx * spd + pvx;
            this.ball.vy = ny * spd + pvy;
            if (Math.abs(this.ball.vy) < 2.2) {
              this.ball.vy = (s === 0 ? -1 : 1) * 3.5;
            }
            SFX.move();
            Core.spawnParticles(this.particles, this.ball.x, this.ball.y, pd.color, 12);
          }
        }

        const outOfBounds = this.ball.x < -8 || this.ball.x > 328 || this.ball.y < -8 || this.ball.y > 448;
        if (outOfBounds) {
          SFX.goal();
          const scoredByP1 = this.ball.y < 220;
          const scorer = scoredByP1 ? 0 : 1;
          Core.spawnParticles(this.particles, Math.max(15, Math.min(305, this.ball.x)), Math.max(15, Math.min(425, this.ball.y)), scoredByP1 ? '#10b981' : '#f43f5e', 24);
          this.scores.splice(scorer, 1, this.scores.at(scorer) + 1);
          this.updateHUD();
          if (this.checkVictory(scorer)) return;
          this.resetBall(scoredByP1 ? -1 : 1);
        }

        if (this.isOnline && now - this.lastSync > 32) {
          this.lastSync = now;
          this.api.syncMove({
            type: 'sync',
            scores: this.scores,
            p0x: Math.round(this.paddles.at(0).x),
            p0y: Math.round(this.paddles.at(0).y),
            ball: { x: Number(this.ball.x.toFixed(1)), y: Number(this.ball.y.toFixed(1)), vx: Number(this.ball.vx.toFixed(2)), vy: Number(this.ball.vy.toFixed(2)) }
          });
        }
      } else {
        this.ball.x += this.ball.vx;
        this.ball.y += this.ball.vy;
        this.ball.x += (this.netBall.x - this.ball.x) * 0.35;
        this.ball.y += (this.netBall.y - this.ball.y) * 0.35;
      }
    }

    const ctx = this.ctx;
    ctx.save();
    if (this.flipView) { ctx.translate(320, 440); ctx.rotate(Math.PI); }

    ctx.fillStyle = '#04130f'; ctx.fillRect(0, 0, 320, 440);
    ctx.fillStyle = 'rgba(244, 63, 94, 0.08)'; ctx.fillRect(0, 0, 320, 220);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.08)'; ctx.fillRect(0, 220, 320, 220);

    // 50% Side Walls (y: 110 to 330)
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath(); ctx.roundRect(6, 110, 8, 220, 4); ctx.fill();
    ctx.beginPath(); ctx.roundRect(306, 110, 8, 220, 4); ctx.fill();

    ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(14, 220); ctx.lineTo(306, 220); ctx.stroke();

    ctx.save();
    ctx.translate(160, 220);
    ctx.rotate(this.ringAng);
    ctx.setLineDash(new Array(12, 8));
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    if (this.bonusStar.active) {
      ctx.font = '18px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('⭐', this.bonusStar.x, this.bonusStar.y);
    }

    this.paddles.forEach((pd) => {
      ctx.fillStyle = pd.color; ctx.beginPath(); ctx.arc(pd.x, pd.y, pd.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.beginPath(); ctx.arc(pd.x, pd.y, pd.r * 0.48, 0, Math.PI * 2); ctx.stroke();
    });

    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(this.ball.x, this.ball.y, this.ball.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();

    Core.updateAndDrawParticles(ctx, this.particles);
    ctx.restore();
    if (!this.gameEnded) this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
