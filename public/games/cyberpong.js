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
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.scores = new Array(0, 0);
    this.gameEnded = false;
    this.lastSync = 0;
    this.lastPadSend = 0;

    if (api && api.unlockLevel) {
      for (let lv = 1; lv <= 12; lv++) api.unlockLevel(lv);
    }

    api.stage.innerHTML = `<canvas id="pgCanvas" width="320" height="440" style="width:100%; max-width:345px; height:auto; border-radius:16px; border:2.5px solid #f59e0b; touch-action:none;"></canvas>`;
    api.controls.innerHTML = '<div style="text-align:center; color:#fde047; font-size:12.5px; font-weight:800; padding-bottom:24px;">🛸 নিজের কোর্টের সবদিকে (উপরে-নিচে-ডানে-বামে) প্যাডেল সরিয়ে গোল করুন!</div>';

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
    this.paddles = new Array(
      { x: 160, y: 380, px: 160, py: 380, r: 24, color: '#10b981' },
      { x: 160, y: 60, px: 160, py: 60, r: 24, color: '#38bdf8' }
    );
    this.resetBall(1);
    this.updateHUD();
  },
  resetBall(dirY) {
    const baseSpd = 4.3 + (this.is2P ? 0.5 : this.level * 0.2);
    const ang = (Math.random() - 0.5) * 0.85;
    this.ball = {
      x: 160,
      y: 220,
      vx: Math.sin(ang) * baseSpd,
      vy: dirY * Math.cos(ang) * baseSpd,
      r: 10,
      spd: baseSpd
    };
    if (this.netBall) Object.assign(this.netBall, this.ball);
  },
  movePaddle(slot, rawX, rawY, fromRemote) {
    const pd = this.paddles.at(slot);
    if (!pd) return;
    pd.px = pd.x;
    pd.py = pd.y;
    const nx = Math.max(14 + pd.r, Math.min(306 - pd.r, rawX));
    const minY = slot === 0 ? (220 + pd.r + 4) : (14 + pd.r);
    const maxY = slot === 0 ? (426 - pd.r) : (220 - pd.r - 4);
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
      this.api.setTurn(this.mySlot === 0 ? 'Online (🔵 P1)' : 'Online (🔴 P2)', '#059669');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)}/7 | 🔴 P2: ${this.scores.at(1)}/7`);
    } else if (this.api.mode === 'offline_p2') {
      this.api.setTurn('First to 7 Points', '#059669');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)}/7 | 🔴 P2: ${this.scores.at(1)}/7`);
    } else {
      this.api.setTurn(`Stage ${this.level}/12`, '#059669');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `You: ${this.scores.at(0)}/7 | Bot: ${this.scores.at(1)}/7`);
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
        this.paddles.at(0).y = st.p0y || 380;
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
    const spd = this.isOnline ? 5.2 : (this.api.mode === 'bot_hard' ? 6.2 : (this.api.mode === 'bot_mid' ? 4.8 : 3.6 + this.level * 0.16));
    const targetX = this.ball.x;
    const targetY = this.ball.y < 215 ? Math.min(185, Math.max(48, this.ball.y - 16)) : 65;
    const dx = targetX - pd.x;
    const dy = targetY - pd.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 2) {
      this.movePaddle(slot, pd.x + (dx / dist) * Math.min(spd, dist), pd.y + (dy / dist) * Math.min(spd, dist), false);
    }
  },
  loop() {
    if (!this.canvas || this.gameEnded) return;
    const now = performance.now();
    if (!window.isGamePaused) {
      if (!this.is2P) this.updateBotAI(1);
      else if (this.isOnline && window.onlineAutoBot) this.updateBotAI(this.mySlot);

      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        this.ball.x += this.ball.vx;
        this.ball.y += this.ball.vy;
        this.ball.vx *= 0.996;
        this.ball.vy *= 0.996;
        if (Math.hypot(this.ball.vx, this.ball.vy) < 4.0) {
          const a = Math.atan2(this.ball.vy, this.ball.vx);
          this.ball.vx = Math.cos(a) * 4.2;
          this.ball.vy = Math.sin(a) * 4.2;
        }

        const inCenterGate = this.ball.x > 95 && this.ball.x < 225;
        if (this.ball.x < 14 + this.ball.r) {
          this.ball.x = 14 + this.ball.r;
          this.ball.vx = Math.abs(this.ball.vx);
          SFX.click();
        }
        if (this.ball.x > 306 - this.ball.r) {
          this.ball.x = 306 - this.ball.r;
          this.ball.vx = -Math.abs(this.ball.vx);
          SFX.click();
        }

        if (!inCenterGate) {
          if (this.ball.y < 14 + this.ball.r) {
            this.ball.y = 14 + this.ball.r;
            this.ball.vy = Math.abs(this.ball.vy);
            SFX.click();
          }
          if (this.ball.y > 426 - this.ball.r) {
            this.ball.y = 426 - this.ball.r;
            this.ball.vy = -Math.abs(this.ball.vy);
            SFX.click();
          }
        }

        for (let s = 0; s < 2; s++) {
          const pd = this.paddles.at(s);
          const dx = this.ball.x - pd.x;
          const dy = this.ball.y - pd.y;
          const dist = Math.hypot(dx, dy);
          const minD = pd.r + this.ball.r;
          if (dist > 0 && dist < minD) {
            const nx = dx / dist;
            const ny = dy / dist;
            this.ball.x = pd.x + nx * (minD + 1);
            this.ball.y = pd.y + ny * (minD + 1);
            const pvx = (pd.x - pd.px) * 0.45;
            const pvy = (pd.y - pd.py) * 0.45;
            const spd = Math.min(11.5, Math.max(5.5, Math.hypot(this.ball.vx, this.ball.vy) + 0.4));
            this.ball.vx = nx * spd + pvx;
            this.ball.vy = ny * spd + pvy;
            SFX.move();
            Core.spawnParticles(this.particles, this.ball.x, this.ball.y, pd.color, 10);
          }
        }

        if (this.ball.y < 8) {
          SFX.goal();
          Core.spawnParticles(this.particles, this.ball.x, 16, '#fde047', 22);
          this.scores.splice(0, 1, this.scores.at(0) + 1);
          this.updateHUD();
          if (this.scores.at(0) >= this.targetPts) {
            this.gameEnded = true;
            SFX.win();
            cancelAnimationFrame(this.raf);
            if (!this.is2P && this.level < 12) {
              if (this.api.unlockLevel) this.api.unlockLevel(this.level + 1);
              Core.toast(`🎉 Stage ${this.level} Cleared!`);
              this.level++;
              this.setupMatch();
            } else {
              const winTxt = this.is2P ? '🔵 P1 (Cyber Smash Champion!)' : '🔵 You (Cyber Smash Master!)';
              if (this.isOnline) this.api.syncMove({ type: 'win', winnerText: winTxt });
              return this.api.onWin(winTxt);
            }
          } else {
            this.resetBall(-1);
          }
        } else if (this.ball.y > 432) {
          SFX.goal();
          Core.spawnParticles(this.particles, this.ball.x, 424, '#f43f5e', 22);
          this.scores.splice(1, 1, this.scores.at(1) + 1);
          this.updateHUD();
          if (this.scores.at(1) >= this.targetPts) {
            this.gameEnded = true;
            SFX.win();
            cancelAnimationFrame(this.raf);
            const winTxt = this.is2P ? '🔴 P2 (Cyber Smash Champion!)' : '🤖 Smart Bot';
            if (this.isOnline) this.api.syncMove({ type: 'win', winnerText: winTxt });
            return this.api.onWin(winTxt);
          } else {
            this.resetBall(1);
          }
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
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(95, 12); ctx.lineTo(12, 12); ctx.lineTo(12, 428); ctx.lineTo(95, 428); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(225, 12); ctx.lineTo(308, 12); ctx.lineTo(308, 428); ctx.lineTo(225, 428); ctx.stroke();

    ctx.strokeStyle = 'rgba(253, 224, 71, 0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(14, 220); ctx.lineTo(306, 220); ctx.stroke();
    ctx.beginPath(); ctx.arc(160, 220, 42, 0, Math.PI * 2); ctx.stroke();

    this.paddles.forEach((pd) => {
      ctx.fillStyle = pd.color; ctx.beginPath(); ctx.arc(pd.x, pd.y, pd.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.beginPath(); ctx.arc(pd.x, pd.y, pd.r * 0.45, 0, Math.PI * 2); ctx.stroke();
    });

    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(this.ball.x, this.ball.y, this.ball.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();

    Core.updateAndDrawParticles(ctx, this.particles);
    ctx.restore();
    if (!this.gameEnded) this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
