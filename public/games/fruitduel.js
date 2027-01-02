window.GameModules = window.GameModules || {};
window.GameModules.fruitduel = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.isBot = api.mode === 'offline_bot';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(10, Math.max(1, api.startLevel || 1));
    this.scores = new Array(0, 0);
    this.lives = 3;
    this.lastSync = 0;
    this.lastSliceSend = 0;

    api.stage.innerHTML = `<canvas id="fdCanvas" width="350" height="420" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    api.controls.innerHTML = '<div style="text-align:center; color:#fde047; font-size:13px; font-weight:800;">🔪 স্ক্রিনে আঙুল বা মাউস ঘষে ফল কাটুন! 💣 বোমা এড়িয়ে চলুন!</div>';

    this.canvas = document.getElementById('fdCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.fruits = new Array();
    this.trails = new Array(new Array(), new Array());
    this.particles = new Array();
    this.slicing = false;
    this.spawnTick = 0;
    this.botTick = 0;
    this.setupBoard();

    const getPos = (e) => {
      const r = this.canvas.getBoundingClientRect();
      const t = e.touches ? e.touches.at(0) : e;
      return {
        x: (t.clientX - r.left) * (350 / r.width),
        y: (t.clientY - r.top) * (420 / r.height)
      };
    };

    const startSlice = (e) => {
      e.preventDefault();
      if (window.isGamePaused) return;
      this.slicing = true;
      const p = getPos(e);
      this.handleSliceMove(p.x, p.y);
    };

    const moveSlice = (e) => {
      e.preventDefault();
      if (!this.slicing || window.isGamePaused) return;
      const p = getPos(e);
      this.handleSliceMove(p.x, p.y);
    };

    const endSlice = () => {
      this.slicing = false;
      this.trails.splice(this.mySlot, 1, new Array());
    };

    this.canvas.addEventListener('pointerdown', startSlice);
    this.canvas.addEventListener('pointermove', moveSlice);
    window.addEventListener('pointerup', endSlice);
    this.cleanup = () => window.removeEventListener('pointerup', endSlice);

    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupBoard() {
    this.targetScore = this.level * 250;
    this.lives = 3;
    this.fruits = new Array();
    this.updateHUD();
  },
  updateHUD() {
    if (this.isOnline) {
      this.api.setTurn(this.mySlot === 0 ? 'Online (🔵 P1)' : 'Online (🔴 P2)', '#059669');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.api.mode === 'offline_p2') {
      this.api.setTurn('1v1 Fruit Duel', '#059669');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.isBot) {
      this.api.setTurn('vs Smart Bot', '#059669');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 You: ${this.scores.at(0)} | 🤖 Bot: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`Stage ${this.level}/10`, '#059669');
      this.api.updateScore(this.scores.at(0), 0, `Score: ${this.scores.at(0)}/${this.targetScore} • ❤️${this.lives}`);
    }
  },
  handleSliceMove(x, y) {
    if (this.isBot && x > 175) return;
    const slot = (this.api.mode === 'offline_p2' && x > 175) ? 1 : this.mySlot;
    const tr = this.trails.at(slot);
    tr.push({ x, y, life: 12 });
    if (tr.length > 10) tr.shift();

    this.checkSliceHit(x, y, slot, this.isOnline && this.mySlot === 1);
    if (this.isOnline && this.mySlot === 1 && performance.now() - this.lastSliceSend > 28) {
      this.lastSliceSend = performance.now();
      this.api.syncMove({ type: 'slice', x: Math.round(x), y: Math.round(y) });
    }
  },
  checkSliceHit(x, y, slot, isVisualOnly = false) {
    for (let i = this.fruits.length - 1; i >= 0; i--) {
      const f = this.fruits.at(i);
      if (Math.hypot(x - f.x, y - f.y) < f.r + 16) {
        this.fruits.splice(i, 1);
        if (f.isBomb) {
          SFX.capture();
          Core.spawnParticles(this.particles, f.x, f.y, '#ef4444', 24);
          if (!isVisualOnly) {
            if (this.is2P || this.isBot) {
              this.scores.splice(slot, 1, Math.max(0, this.scores.at(slot) - 50));
            } else {
              this.lives--;
              if (this.lives <= 0) {
                Core.toast('💥 বোমা লেগেছে! আবার শুরু হচ্ছে...');
                this.scores.splice(0, 1, 0);
                this.setupBoard();
                return;
              }
            }
          }
        } else {
          SFX.coin();
          Core.spawnParticles(this.particles, f.x, f.y, f.color, 14);
          if (!isVisualOnly) {
            this.scores.splice(slot, 1, this.scores.at(slot) + f.pts);
          }
        }
        this.updateHUD();
      }
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'slice' && this.mySlot === 0) {
      const tr = this.trails.at(1);
      tr.push({ x: st.x, y: st.y, life: 12 });
      if (tr.length > 10) tr.shift();
      this.checkSliceHit(st.x, st.y, 1, false);
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (Array.isArray(st.scores)) this.scores = st.scores;
      if (Array.isArray(st.fruits)) this.fruits = st.fruits;
      this.updateHUD();
    }
  },
  spawnFruit() {
    const list = new Array(
      { icon: '🍉', color: '#ef4444', pts: 20, r: 22, isBomb: false },
      { icon: '🍊', color: '#f97316', pts: 15, r: 18, isBomb: false },
      { icon: '🍎', color: '#dc2626', pts: 15, r: 18, isBomb: false },
      { icon: '🍍', color: '#eab308', pts: 25, r: 21, isBomb: false },
      { icon: '🍓', color: '#f43f5e', pts: 30, r: 15, isBomb: false },
      { icon: '💣', color: '#1f2937', pts: 0, r: 19, isBomb: true }
    );
    const pick = list.at(Math.floor(Math.random() * list.length));
    const startX = 40 + Math.random() * 270;
    const vx = (175 - startX) * (0.012 + Math.random() * 0.01);
    const vy = -(9.5 + Math.random() * 2.5);
    this.fruits.push({
      x: startX,
      y: 435,
      vx,
      vy,
      r: pick.r,
      icon: pick.icon,
      color: pick.color,
      pts: pick.pts,
      isBomb: pick.isBomb
    });
  },
  loop() {
    if (!this.canvas) return;
    const now = performance.now();
    if (!window.isGamePaused) {
      if (this.isOnline && window.onlineAutoBot) {
        const target = this.fruits.find((f) => !f.isBomb && f.y < 320);
        if (target && Math.random() < 0.14) {
          this.handleSliceMove(target.x, target.y);
        }
      }

      if (this.isBot) {
        this.botTick++;
        if (this.botTick % 34 === 0 && Math.random() < 0.72) {
          const botFruit = this.fruits.find((f) => !f.isBomb && f.x > 175 && f.y < 290);
          if (botFruit) {
            const tr = this.trails.at(1);
            tr.push({ x: botFruit.x, y: botFruit.y, life: 12 });
            if (tr.length > 10) tr.shift();
            this.checkSliceHit(botFruit.x, botFruit.y, 1, false);
          }
        }
      }

      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        this.spawnTick++;
        const rate = Math.max(24, 52 - this.level * 2);
        if (this.spawnTick % rate === 0) {
          this.spawnFruit();
          if (this.level >= 4 && Math.random() < 0.45) this.spawnFruit();
        }

        for (let i = this.fruits.length - 1; i >= 0; i--) {
          const f = this.fruits.at(i);
          f.x += f.vx;
          f.y += f.vy;
          f.vy += 0.24;
          if (f.y > 460) {
            this.fruits.splice(i, 1);
          }
        }

        if (!this.isOnline && !this.is2P && !this.isBot && this.scores.at(0) >= this.targetScore) {
          SFX.win();
          if (this.level < 10) {
            this.api.unlockLevel(this.level + 1);
            Core.toast(`🎉 Stage ${this.level} Cleared!`);
            this.level++;
            this.setupBoard();
          } else {
            cancelAnimationFrame(this.raf);
            return this.api.onWin('P1 (Fruit Ninja Master - 10 Stages!)');
          }
        }

        if (this.isOnline && now - this.lastSync > 40) {
          this.lastSync = now;
          this.api.syncMove({
            type: 'sync',
            scores: this.scores,
            fruits: this.fruits.map((f) => ({
              x: Math.round(f.x),
              y: Math.round(f.y),
              vx: Number(f.vx.toFixed(2)),
              vy: Number(f.vy.toFixed(2)),
              r: f.r,
              icon: f.icon,
              color: f.color,
              pts: f.pts,
              isBomb: f.isBomb
            }))
          });
        }
      } else {
        this.fruits.forEach((f) => {
          if (typeof f.vx === 'number') {
            f.x += f.vx;
            f.y += f.vy;
            f.vy += 0.24;
          }
        });
      }
    }

    const ctx = this.ctx;
    ctx.fillStyle = '#062c22';
    ctx.fillRect(0, 0, 350, 420);

    if (this.api.mode === 'offline_p2' || this.isBot) {
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.35)';
      ctx.setLineDash(new Array(6, 6));
      ctx.beginPath();
      ctx.moveTo(175, 0);
      ctx.lineTo(175, 420);
      ctx.stroke();
      ctx.setLineDash(new Array());
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    this.fruits.forEach((f) => {
      ctx.font = `${f.r * 2}px sans-serif`;
      ctx.fillText(f.icon, f.x, f.y);
    });

    this.trails.forEach((tr, idx) => {
      for (let i = tr.length - 1; i >= 0; i--) {
        const pt = tr.at(i);
        pt.life--;
        if (pt.life <= 0) {
          tr.splice(i, 1);
        } else {
          ctx.fillStyle = idx === 0 ? '#38bdf8' : '#f43f5e';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.life * 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });

    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() {
    cancelAnimationFrame(this.raf);
    if (this.cleanup) this.cleanup();
    this.canvas = null;
  }
};
