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
    this.lastSync = 0;
    this.lastPadSend = 0;

    api.stage.innerHTML = `<canvas id="pgCanvas" width="320" height="440" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    api.controls.innerHTML = '<div style="text-align:center; color:#fde047; font-size:13px; font-weight:800;">🏓 আঙুল বা মাউস ডানে-বামে সরিয়ে বল ফেরত পাঠান!</div>';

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
      if (this.flipView) {
        x = 320 - x;
        y = 440 - y;
      }
      return { x, y };
    };

    const handleMove = (e) => {
      e.preventDefault();
      if (window.isGamePaused) return;
      const list = e.touches ? Array.from(e.touches) : new Array(e);
      list.forEach((pt) => {
        const p = getPos(pt);
        if (this.api.mode === 'offline_p2') {
          if (p.y > 220) {
            this.movePaddle(0, p.x, false);
          } else {
            this.movePaddle(1, p.x, false);
          }
        } else {
          this.movePaddle(this.isOnline ? this.mySlot : 0, p.x, false);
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
    this.targetPts = this.is2P ? 7 : Math.min(8, 3 + Math.floor(this.level / 2));
    const pw = this.is2P ? 82 : Math.max(58, 86 - this.level * 2);
    this.paddles = new Array(
      { x: 160, y: 406, w: pw, h: 12, color: '#10b981' },
      { x: 160, y: 34, w: pw, h: 12, color: '#38bdf8' }
    );
    this.resetBall(1);
    this.updateHUD();
  },
  resetBall(dirY) {
    const baseSpd = 4.2 + (this.is2P ? 0.5 : this.level * 0.22);
    const ang = (Math.random() - 0.5) * 0.85;
    this.ball = {
      x: 160,
      y: 220,
      vx: Math.sin(ang) * baseSpd,
      vy: dirY * Math.cos(ang) * baseSpd,
      r: 8.5,
      spd: baseSpd
    };
    if (this.netBall) Object.assign(this.netBall, this.ball);
  },
  movePaddle(slot, rawX, fromRemote) {
    const pd = this.paddles.at(slot);
    if (!pd) return;
    const halfW = pd.w / 2;
    const nx = Math.max(14 + halfW, Math.min(306 - halfW, rawX));
    pd.x = nx;

    if (this.isOnline && !fromRemote && slot === this.mySlot) {
      const now = performance.now();
      if (now - this.lastPadSend > 28) {
        this.lastPadSend = now;
        this.api.syncMove({ type: 'paddle', slot, x: Math.round(nx) });
      }
    }
  },
  updateHUD() {
    if (this.isOnline) {
      this.api.setTurn(this.mySlot === 0 ? 'Online (🔵 P1)' : 'Online (🔴 P2)', '#059669');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.api.mode === 'offline_p2') {
      this.api.setTurn(`First to ${this.targetPts} Points`, '#059669');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`Stage ${this.level}/12`, '#059669');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `You: ${this.scores.at(0)}/${this.targetPts} | Bot: ${this.scores.at(1)}`);
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'paddle') {
      const pd = this.paddles.at(st.slot);
      if (pd) pd.x = st.x;
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (st.ball) {
        this.netBall.x = st.ball.x;
        this.netBall.y = st.ball.y;
        this.ball.vx = st.ball.vx;
        this.ball.vy = st.ball.vy;
        this.ball.spd = st.ball.spd || this.ball.spd;
      }
      if (typeof st.p0x === 'number') {
        this.paddles.at(0).x = st.p0x;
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
    const spd = this.isOnline ? 5.2 : (this.api.mode === 'bot_hard' ? 6.4 : (this.api.mode === 'bot_mid' ? 4.8 : 3.4 + this.level * 0.16));
    const dx = this.ball.x - pd.x;
    if (Math.abs(dx) > 2) {
      const step = Math.sign(dx) * Math.min(spd, Math.abs(dx));
      this.movePaddle(slot, pd.x + step, false);
    }
  },
  loop() {
    if (!this.canvas) return;
    const now = performance.now();
    if (!window.isGamePaused) {
      if (!this.is2P) {
        this.updateBotAI(1);
      } else if (this.isOnline && window.onlineAutoBot) {
        this.updateBotAI(this.mySlot);
      }

      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        this.ball.x += this.ball.vx;
        this.ball.y += this.ball.vy;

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

        const p0 = this.paddles.at(0);
        if (this.ball.vy > 0 && this.ball.y + this.ball.r >= p0.y - p0.h / 2 && this.ball.y - this.ball.r <= p0.y + p0.h / 2) {
          if (Math.abs(this.ball.x - p0.x) <= p0.w / 2 + this.ball.r) {
            const hitOffset = (this.ball.x - p0.x) / (p0.w / 2);
            const bounceAng = hitOffset * 1.05;
            this.ball.spd = Math.min(11.5, this.ball.spd + 0.25);
            this.ball.vx = Math.sin(bounceAng) * this.ball.spd;
            this.ball.vy = -Math.abs(Math.cos(bounceAng) * this.ball.spd);
            this.ball.y = p0.y - p0.h / 2 - this.ball.r;
            SFX.move();
            Core.spawnParticles(this.particles, this.ball.x, this.ball.y, '#10b981', 8);
          }
        }

        const p1 = this.paddles.at(1);
        if (this.ball.vy < 0 && this.ball.y - this.ball.r <= p1.y + p1.h / 2 && this.ball.y + this.ball.r >= p1.y - p1.h / 2) {
          if (Math.abs(this.ball.x - p1.x) <= p1.w / 2 + this.ball.r) {
            const hitOffset = (this.ball.x - p1.x) / (p1.w / 2);
            const bounceAng = hitOffset * 1.05;
            this.ball.spd = Math.min(11.5, this.ball.spd + 0.25);
            this.ball.vx = Math.sin(bounceAng) * this.ball.spd;
            this.ball.vy = Math.abs(Math.cos(bounceAng) * this.ball.spd);
            this.ball.y = p1.y + p1.h / 2 + this.ball.r;
            SFX.move();
            Core.spawnParticles(this.particles, this.ball.x, this.ball.y, '#38bdf8', 8);
          }
        }
        if (this.ball.y < 6) {
          SFX.goal();
          Core.spawnParticles(this.particles, this.ball.x, 16, '#fde047', 22);
          this.scores.splice(0, 1, this.scores.at(0) + 1);
          this.updateHUD();
          if (!this.isOnline && this.scores.at(0) >= this.targetPts) {
            SFX.win();
            if (!this.is2P && this.level < 12) {
              this.api.unlockLevel(this.level + 1);
              Core.toast(`🎉 Stage ${this.level} Cleared!`);
              this.level++;
              this.setupMatch();
            } else {
              cancelAnimationFrame(this.raf);
              return this.api.onWin(this.is2P ? '🔵 P1 (Cyber Pong Champion!)' : 'P1 (Cyber Pong Master - 12 Stages!)');
            }
          } else {
            this.resetBall(-1);
          }
        } else if (this.ball.y > 434) {
          SFX.goal();
          Core.spawnParticles(this.particles, this.ball.x, 424, '#f43f5e', 22);
          this.scores.splice(1, 1, this.scores.at(1) + 1);
          this.updateHUD();
          if (!this.isOnline && this.scores.at(1) >= this.targetPts) {
            if (this.is2P) {
              SFX.win();
              cancelAnimationFrame(this.raf);
              return this.api.onWin('🔴 P2 (Cyber Pong Champion!)');
            }
            SFX.capture();
            Core.toast('🤖 বট জিতেছে! আবার চেষ্টা করুন');
            this.setupMatch();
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
            ball: {
              x: Number(this.ball.x.toFixed(1)),
              y: Number(this.ball.y.toFixed(1)),
              vx: Number(this.ball.vx.toFixed(2)),
              vy: Number(this.ball.vy.toFixed(2)),
              spd: Number(this.ball.spd.toFixed(2))
            }
          });
        }
      } else {
        this.ball.x += this.ball.vx;
        this.ball.y += this.ball.vy;
        this.ball.x += (this.netBall.x - this.ball.x) * 0.35;
        this.ball.y += (this.netBall.y - this.ball.y) * 0.35;
        const p1 = this.paddles.at(1);
        if (this.ball.vy < 0 && this.ball.y - this.ball.r <= p1.y + p1.h / 2 && this.ball.y + this.ball.r >= p1.y - p1.h / 2) {
          if (Math.abs(this.ball.x - p1.x) <= p1.w / 2 + this.ball.r) {
            this.ball.vy = Math.abs(this.ball.vy);
            this.ball.y = p1.y + p1.h / 2 + this.ball.r;
          }
        }
      }
    }

    const ctx = this.ctx;
    ctx.save();
    if (this.flipView) {
      ctx.translate(320, 440);
      ctx.rotate(Math.PI);
    }

    ctx.fillStyle = '#04130f';
    ctx.fillRect(0, 0, 320, 440);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3;
    ctx.strokeRect(12, 12, 296, 416);

    ctx.strokeStyle = 'rgba(253, 224, 71, 0.35)';
    ctx.setLineDash(new Array(8, 8));
    ctx.beginPath();
    ctx.moveTo(14, 220);
    ctx.lineTo(306, 220);
    ctx.stroke();
    ctx.setLineDash(new Array());

    this.paddles.forEach((pd) => {
      ctx.fillStyle = pd.color;
      ctx.beginPath();
      ctx.roundRect(pd.x - pd.w / 2, pd.y - pd.h / 2, pd.w, pd.h, 6);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });

    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(this.ball.x, this.ball.y, this.ball.r, 0, Math.PI * 2);
    ctx.fill();

    Core.updateAndDrawParticles(ctx, this.particles);
    ctx.restore();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() {
    cancelAnimationFrame(this.raf);
    this.canvas = null;
  }
};
