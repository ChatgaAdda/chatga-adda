window.GameModules = window.GameModules || {};
window.GameModules.moneygrabber = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.scores = new Array(0, 0);
    this.lastSync = 0;

    api.stage.innerHTML = `<canvas id="mgCanvas" width="350" height="420" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    if (this.isOnline) {
      const btnCls = this.mySlot === 0 ? 'btn-emerald' : 'btn-royal';
      const btnLbl = this.mySlot === 0 ? '🔵 P1 (You) • DROP CLAW 🪝' : '🔴 P2 (You) • DROP CLAW 🪝';
      api.controls.innerHTML = `<button class="${btnCls}" style="width:100%; height:54px; border:none; border-radius:14px; font-size:17px; font-weight:900; color:#fff;" onclick="GameModules.moneygrabber.dropClaw(${this.mySlot})">${btnLbl}</button>`;
    } else if (api.mode === 'offline_p2') {
      api.controls.innerHTML =
        '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">' +
          '<button class="btn-emerald" style="height:54px; border:none; border-radius:14px; font-size:15px; font-weight:900; color:#fff;" onclick="GameModules.moneygrabber.dropClaw(0)">🔵 P1 DROP 🪝</button>' +
          '<button class="btn-royal" style="height:54px; border:none; border-radius:14px; font-size:15px; font-weight:900; color:#fff;" onclick="GameModules.moneygrabber.dropClaw(1)">🔴 P2 DROP 🪝</button>' +
        '</div>';
    } else {
      api.controls.innerHTML = `<button class="full-btn btn-gold" style="height:54px; margin:0; font-size:17px;" onclick="GameModules.moneygrabber.dropClaw(0)">🪝 DROP GOLD CLAW</button>`;
    }

    this.canvas = document.getElementById('mgCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.setupMine();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupMine() {
    this.targetScore = this.level * 450;
    this.timeLeft = 50 + this.level * 3;
    this.frameTick = 0;
    this.claws = new Array(
      { x: this.is2P ? 105 : 175, y: 42, ang: 0.4, dir: 1, len: 28, state: 'swing', caught: null, color: '#38bdf8' },
      { x: 245, y: 42, ang: -0.4, dir: -1, len: 28, state: 'swing', caught: null, color: '#f43f5e' }
    );
    this.spawnItems();
    this.updateHUD();
  },
  spawnItems() {
    this.items = new Array();
    const types = new Array(
      { kind: 'diamond', r: 10, pts: 250, weight: 1.1, color: '#38bdf8', icon: '💎' },
      { kind: 'gold_lg', r: 22, pts: 150, weight: 2.8, color: '#fde047', icon: '🪙' },
      { kind: 'gold_sm', r: 14, pts: 80, weight: 1.5, color: '#f59e0b', icon: '💰' },
      { kind: 'rock', r: 20, pts: 20, weight: 3.6, color: '#64748b', icon: '🪨' },
      { kind: 'bomb', r: 14, pts: -100, weight: 1.2, color: '#ef4444', icon: '💣' }
    );
    const count = 11 + Math.min(6, Math.floor(this.level / 2));
    for (let i = 0; i < count; i++) {
      const t = types.at(i % types.length);
      this.items.push({
        x: 34 + Math.random() * 282,
        y: 120 + Math.random() * 270,
        r: t.r,
        pts: t.pts,
        weight: t.weight,
        color: t.color,
        icon: t.icon,
        kind: t.kind,
        vx: (t.kind === 'diamond' && this.level >= 3) ? (Math.random() > 0.5 ? 0.7 : -0.7) : 0
      });
    }
  },
  updateHUD() {
    if (this.isOnline) {
      this.api.setTurn('Online Gold Rush', '#b45309');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.api.mode === 'offline_p2') {
      this.api.setTurn(`Mine ${this.level}/12`, '#b45309');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `P1: ${this.scores.at(0)} | P2: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`Mine ${this.level}/12`, '#b45309');
      this.api.updateScore(this.scores.at(0), 0, `Goal: ${this.scores.at(0)}/${this.targetScore} • ⏱${this.timeLeft}s`);
    }
  },
  dropClaw(idx, fromRemote = false) {
    if (window.isGamePaused) return;
    if (this.isOnline && !fromRemote && idx !== this.mySlot) return;
    const cl = this.claws.at(idx);
    if (cl && cl.state === 'swing') {
      SFX.move();
      cl.state = 'extend';
      if (this.isOnline && !fromRemote) {
        this.api.syncMove({ type: 'drop', idx });
      }
    }
  },

  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'drop' && this.mySlot === 0) {
      this.dropClaw(st.idx, true);
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (Array.isArray(st.scores)) this.scores = st.scores;
      if (Array.isArray(st.items)) this.items = st.items;
      if (Array.isArray(st.claws)) {
        st.claws.forEach((cData, i) => {
          const cl = this.claws.at(i);
          if (cl) {
            cl.ang = cData.ang;
            cl.len = cData.len;
            cl.state = cData.state;
            cl.caught = cData.caught;
          }
        });
      }
      this.updateHUD();
    }
  },
  loop() {
    if (!this.canvas) return;
    const now = performance.now();
    if (!window.isGamePaused) {
      if (this.isOnline && window.onlineAutoBot) {
        const myCl = this.claws.at(this.mySlot);
        if (myCl && myCl.state === 'swing' && Math.abs(myCl.ang) < 0.65) {
          this.dropClaw(this.mySlot, false);
        }
      }
      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        this.frameTick++;
        if (!this.isOnline && this.frameTick % 60 === 0) {
          this.timeLeft--;
          this.updateHUD();
          if (this.timeLeft <= 0) {
            if (this.api.mode === 'offline_p2') {
              cancelAnimationFrame(this.raf);
              return this.api.onWin(this.scores.at(0) >= this.scores.at(1) ? '🔵 P1 (Gold Master)' : '🔴 P2 (Gold Master)');
            }
            SFX.capture();
            Core.toast('⏰ সময় শেষ! আবার চেষ্টা করুন');
            this.scores.splice(0, 1, 0);
            this.setupMine();
          }
        }

        this.items.forEach((it) => {
          if (it.vx) {
            it.x += it.vx;
            if (it.x < 25 || it.x > 325) it.vx *= -1;
          }
        });

        const activeCount = this.is2P ? 2 : 1;
        for (let i = 0; i < activeCount; i++) {
          const cl = this.claws.at(i);
          if (cl.state === 'swing') {
            cl.ang += cl.dir * 0.026;
            if (cl.ang > 1.25) { cl.ang = 1.25; cl.dir = -1; }
            if (cl.ang < -1.25) { cl.ang = -1.25; cl.dir = 1; }
          } else if (cl.state === 'extend') {
            cl.len += 6.2;
            const tipX = cl.x + Math.sin(cl.ang) * cl.len;
            const tipY = cl.y + Math.cos(cl.ang) * cl.len;
            if (tipX < 12 || tipX > 338 || tipY > 408) {
              cl.state = 'retract';
            } else {
              for (let j = this.items.length - 1; j >= 0; j--) {
                const it = this.items.at(j);
                if (Math.hypot(tipX - it.x, tipY - it.y) < it.r + 7) {
                  cl.caught = it;
                  cl.state = 'retract';
                  this.items.splice(j, 1);
                  SFX.click();
                  break;
                }
              }
            }
          } else if (cl.state === 'retract') {
            const pullSpd = cl.caught ? Math.max(1.8, 6.2 / cl.caught.weight) : 7.5;
            cl.len -= pullSpd;
            if (cl.len <= 28) {
              cl.len = 28;
              cl.state = 'swing';
              if (cl.caught) {
                const earned = cl.caught.pts;
                this.scores.splice(i, 1, Math.max(0, this.scores.at(i) + earned));
                if (earned > 0) {
                  SFX.coin();
                  Core.spawnParticles(this.particles, cl.x, cl.y + 20, '#fde047', 16);
                } else {
                  SFX.capture();
                  Core.spawnParticles(this.particles, cl.x, cl.y + 20, '#ef4444', 20);
                }
                cl.caught = null;
                this.updateHUD();
              }
            }
          }
        }

        if (this.items.length === 0) {
          if (this.isOnline) {
            SFX.goal();
            Core.toast('💰 খনি খালি! নতুন স্বর্ণখনি আসছে...');
            this.spawnItems();
          } else if (this.api.mode === 'offline_p2') {
            cancelAnimationFrame(this.raf);
            return this.api.onWin(this.scores.at(0) >= this.scores.at(1) ? '🔵 P1 (Gold Master)' : '🔴 P2 (Gold Master)');
          }
        }

        if (!this.isOnline && this.api.mode !== 'offline_p2' && this.scores.at(0) >= this.targetScore) {
          SFX.win();
          if (this.level < 12) {
            this.api.unlockLevel(this.level + 1);
            Core.toast(`🎉 Mine ${this.level} Cleared!`);
            this.level++;
            this.setupMine();
          } else {
            cancelAnimationFrame(this.raf);
            return this.api.onWin('P1 (Gold Tycoon - 12 Mines!)');
          }
        }

        if (this.isOnline && now - this.lastSync > 55) {
          this.lastSync = now;
          this.api.syncMove({
            type: 'sync',
            scores: this.scores,
            items: this.items,
            claws: this.claws.map((c) => ({ ang: Number(c.ang.toFixed(2)), len: Math.round(c.len), state: c.state, caught: c.caught }))
          });
        }
      }
    }

    const ctx = this.ctx;
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(0, 0, 350, 420);
    ctx.fillStyle = '#064e3b';
    ctx.fillRect(0, 0, 350, 46);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 46); ctx.lineTo(350, 46); ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    this.items.forEach((it) => {
      ctx.fillStyle = it.color;
      ctx.beginPath(); ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2); ctx.fill();
      ctx.font = `${Math.max(14, it.r + 4)}px sans-serif`;
      ctx.fillText(it.icon, it.x, it.y + 1);
    });

    const drawCount = this.is2P ? 2 : 1;
    for (let i = 0; i < drawCount; i++) {
      const cl = this.claws.at(i);
      const tx = cl.x + Math.sin(cl.ang) * cl.len;
      const ty = cl.y + Math.cos(cl.ang) * cl.len;
      ctx.fillStyle = cl.color;
      ctx.fillRect(cl.x - 14, 16, 28, 26);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cl.x, cl.y); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.beginPath(); ctx.arc(tx, ty, 6, 0, Math.PI * 2); ctx.stroke();
      if (cl.caught) {
        ctx.font = '20px sans-serif';
        ctx.fillText(cl.caught.icon, tx, ty + 10);
      }
    }

    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() {
    cancelAnimationFrame(this.raf);
    this.canvas = null;
  }
};

