window.GameModules = window.GameModules || {};
window.GameModules.airhockey = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.isBot = !this.is2P && api.mode !== 'solo';
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.scores = new Array(0, 0);
    this.lastSync = 0;

    api.stage.innerHTML = `<canvas id="ahCanvas" width="320" height="440" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    api.controls.innerHTML = '<div style="text-align:center; color:#fde047; font-size:13px; font-weight:800;">🏒 আঙুল বা মাউস দিয়ে প্যাডেল সরিয়ে বিপক্ষের গোলপোস্টে পাক ঢোকান!</div>';

    this.canvas = document.getElementById('ahCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.setupRink();

    const getPos = (e) => {
      const r = this.canvas.getBoundingClientRect();
      const t = e.touches ? e.touches.at(0) : e;
      let x = (t.clientX - r.left) * (320 / r.width);
      let y = (t.clientY - r.top) * (440 / r.height);
      if (this.isOnline && this.mySlot === 1) {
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
            this.movePaddle(0, p.x, p.y, false);
          } else {
            this.movePaddle(1, p.x, p.y, false);
          }
        } else {
          this.movePaddle(this.mySlot, p.x, p.y, false);
        }
      });
    };

    this.canvas.addEventListener('pointerdown', handleMove);
    this.canvas.addEventListener('pointermove', handleMove);
    this.canvas.addEventListener('touchmove', handleMove, { passive: false });

    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupRink() {
    this.scores = new Array(0, 0);
    this.targetGoals = this.is2P ? 7 : Math.min(8, 3 + Math.floor(this.level / 2));
    this.paddles = new Array(
      { x: 160, y: 375, vx: 0, vy: 0, r: 22, color: '#10b981' },
      { x: 160, y: 65, vx: 0, vy: 0, r: 22, color: '#38bdf8' }
    );
    this.resetPuck(1);
    this.updateHUD();
  },
  resetPuck(dir) {
    this.puck = {
      x: 160,
      y: 220,
      vx: (Math.random() - 0.5) * 3.5,
      vy: dir * (3.5 + this.level * 0.2),
      r: 13
    };
  },
  movePaddle(idx, rawX, rawY, fromRemote) {
    const pd = this.paddles.at(idx);
    if (!pd) return;
    const minY = idx === 0 ? 244 : 34;
    const maxY = idx === 0 ? 406 : 196;
    const nx = Math.max(36, Math.min(284, rawX));
    const ny = Math.max(minY, Math.min(maxY, rawY));
    pd.vx = nx - pd.x;
    pd.vy = ny - pd.y;
    pd.x = nx;
    pd.y = ny;

    if (this.isOnline && !fromRemote && idx === this.mySlot) {
      const now = performance.now();
      if (now - this.lastSync > 35) {
        this.lastSync = now;
        this.api.syncMove({ type: 'paddle', slot: idx, x: Math.round(nx), y: Math.round(ny) });
      }
    }
  },
  updateHUD() {
    if (this.isOnline) {
      this.api.setTurn('Online Air Hockey', '#059669');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.api.mode === 'offline_p2') {
      this.api.setTurn(`First to ${this.targetGoals} Goals`, '#059669');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`Rink ${this.level}/12`, '#059669');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `You: ${this.scores.at(0)}/${this.targetGoals} | Bot: ${this.scores.at(1)}`);
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'paddle') {
      const pd = this.paddles.at(st.slot);
      if (pd) {
        pd.vx = st.x - pd.x;
        pd.vy = st.y - pd.y;
        pd.x = st.x;
        pd.y = st.y;
      }
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (st.puck) {
        this.puck.x = st.puck.x;
        this.puck.y = st.puck.y;
        this.puck.vx = st.puck.vx;
        this.puck.vy = st.puck.vy;
      }
      if (st.p0) {
        this.paddles.at(0).x = st.p0.x;
        this.paddles.at(0).y = st.p0.y;
      }
      if (Array.isArray(st.scores)) this.scores = st.scores;
      this.updateHUD();
    }
  },
  updateBotAI(slot) {
    const pd = this.paddles.at(slot);
    if (!pd) return;
    const isTop = slot === 1;
    const homeY = isTop ? 65 : 375;
    let targetX = this.puck.x;
    let targetY = homeY;

    const puckInHalf = isTop ? (this.puck.y < 215) : (this.puck.y > 225);
    if (puckInHalf) {
      targetX = this.puck.x;
      targetY = this.puck.y + (isTop ? -12 : 12);
    }

    const spd = this.isOnline ? 5.2 : (this.api.mode === 'bot_hard' ? 6.4 : (this.api.mode === 'bot_mid' ? 4.8 : 3.3 + this.level * 0.15));
    const dx = targetX - pd.x;
    const dy = targetY - pd.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 1) {
      const step = Math.min(spd, dist);
      this.movePaddle(slot, pd.x + (dx / dist) * step, pd.y + (dy / dist) * step, false);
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
        for (let step = 0; step < 2; step++) {
          this.puck.x += this.puck.vx * 0.5;
          this.puck.y += this.puck.vy * 0.5;
          this.puck.vx *= 0.996;
          this.puck.vy *= 0.996;

          const spd = Math.hypot(this.puck.vx, this.puck.vy);
          if (spd > 13.5) {
            this.puck.vx = (this.puck.vx / spd) * 13.5;
            this.puck.vy = (this.puck.vy / spd) * 13.5;
          }

          if (this.puck.x < 16 + this.puck.r) {
            this.puck.x = 16 + this.puck.r;
            this.puck.vx = Math.abs(this.puck.vx) * 0.92;
            SFX.click();
          }
          if (this.puck.x > 304 - this.puck.r) {
            this.puck.x = 304 - this.puck.r;
            this.puck.vx = -Math.abs(this.puck.vx) * 0.92;
            SFX.click();
          }

          const inGoalX = this.puck.x > 105 && this.puck.x < 215;
          if (!inGoalX) {
            if (this.puck.y < 16 + this.puck.r) {
              this.puck.y = 16 + this.puck.r;
              this.puck.vy = Math.abs(this.puck.vy) * 0.92;
              SFX.click();
            }
            if (this.puck.y > 424 - this.puck.r) {
              this.puck.y = 424 - this.puck.r;
              this.puck.vy = -Math.abs(this.puck.vy) * 0.92;
              SFX.click();
            }
          } else {
            if (this.puck.y < 6) {
              SFX.goal();
              Core.spawnParticles(this.particles, this.puck.x, 20, '#fde047', 24);
              this.scores.splice(0, 1, this.scores.at(0) + 1);
              this.updateHUD();
              if (!this.isOnline && this.scores.at(0) >= this.targetGoals) {
                SFX.win();
                if (!this.is2P && this.level < 12) {
                  this.api.unlockLevel(this.level + 1);
                  Core.toast(`🎉 Rink ${this.level} Cleared!`);
                  this.level++;
                  this.setupRink();
                } else {
                  cancelAnimationFrame(this.raf);
                  return this.api.onWin(this.is2P ? '🔵 P1 (Air Hockey Champion!)' : 'P1 (Neon Rink Master - 12 Levels!)');
                }
              } else {
                this.resetPuck(-1);
              }
              break;
            }
            if (this.puck.y > 434) {
              SFX.goal();
              Core.spawnParticles(this.particles, this.puck.x, 420, '#38bdf8', 24);
              this.scores.splice(1, 1, this.scores.at(1) + 1);
              this.updateHUD();
              if (!this.isOnline && this.scores.at(1) >= this.targetGoals) {
                if (this.is2P) {
                  SFX.win();
                  cancelAnimationFrame(this.raf);
                  return this.api.onWin('🔴 P2 (Air Hockey Champion!)');
                }
                SFX.capture();
                Core.toast('🤖 বট জিতেছে! আবার চেষ্টা করুন');
                this.setupRink();
              } else {
                this.resetPuck(1);
              }
              break;
            }
          }

          for (const pd of this.paddles) {
            const dx = this.puck.x - pd.x;
            const dy = this.puck.y - pd.y;
            const dist = Math.hypot(dx, dy);
            const minD = this.puck.r + pd.r;
            if (dist > 0 && dist < minD) {
              const nx = dx / dist;
              const ny = dy / dist;
              this.puck.x = pd.x + nx * (minD + 1);
              this.puck.y = pd.y + ny * (minD + 1);
              const dot = this.puck.vx * nx + this.puck.vy * ny;
              if (dot < 0) {
                this.puck.vx -= 1.85 * dot * nx;
                this.puck.vy -= 1.85 * dot * ny;
              }
              this.puck.vx += pd.vx * 0.45;
              this.puck.vy += pd.vy * 0.45;
              SFX.move();
            }
          }
        }

        if (this.isOnline && now - this.lastSync > 45) {
          this.lastSync = now;
          this.api.syncMove({
            type: 'sync',
            scores: this.scores,
            p0: { x: Math.round(this.paddles.at(0).x), y: Math.round(this.paddles.at(0).y) },
            puck: {
              x: Number(this.puck.x.toFixed(1)),
              y: Number(this.puck.y.toFixed(1)),
              vx: Number(this.puck.vx.toFixed(2)),
              vy: Number(this.puck.vy.toFixed(2))
            }
          });
        }
      }
    }

    const ctx = this.ctx;
    ctx.save();
    if (this.isOnline && this.mySlot === 1) {
      ctx.translate(320, 440);
      ctx.rotate(Math.PI);
    }

    ctx.fillStyle = '#04130f';
    ctx.fillRect(0, 0, 320, 440);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, 292, 412);

    // Center Line & Circle
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(14, 220);
    ctx.lineTo(306, 220);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(160, 220, 44, 0, Math.PI * 2);
    ctx.stroke();

    // Goals
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(105, 8, 110, 8);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(105, 424, 110, 8);

    // Paddles
    this.paddles.forEach((pd) => {
      ctx.fillStyle = pd.color;
      ctx.beginPath();
      ctx.arc(pd.x, pd.y, pd.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(pd.x, pd.y, pd.r * 0.45, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Puck
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(this.puck.x, this.puck.y, this.puck.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.stroke();

    Core.updateAndDrawParticles(ctx, this.particles);
    ctx.restore();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() {
    cancelAnimationFrame(this.raf);
    this.canvas = null;
  }
};
