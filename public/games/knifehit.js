window.GameModules = window.GameModules || {};
window.GameModules.knifehit = {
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
    this.lastSync = 0;

    api.stage.innerHTML = `<canvas id="khCanvas" width="320" height="420" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    if (this.isOnline) {
      const cls = this.mySlot === 0 ? 'btn-emerald' : 'btn-royal';
      const lbl = this.mySlot === 0 ? '🔵 P1 (You) • THROW 🗡️' : '🔴 P2 (You) • THROW 🗡️';
      api.controls.innerHTML = `<button class="${cls}" style="width:100%; height:56px; border:none; border-radius:14px; font-size:17px; font-weight:900; color:#fff;" onpointerdown="GameModules.knifehit.throwKnife(${this.mySlot})">${lbl}</button>`;
    } else if (api.mode === 'offline_p2') {
      api.controls.innerHTML =
        '<div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">' +
          '<button class="btn-emerald" style="height:56px; border:none; border-radius:14px; font-size:15px; font-weight:900; color:#fff;" onpointerdown="GameModules.knifehit.throwKnife(0)">🔵 P1 THROW 🗡️</button>' +
          '<button class="btn-royal" style="height:56px; border:none; border-radius:14px; font-size:15px; font-weight:900; color:#fff;" onpointerdown="GameModules.knifehit.throwKnife(1)">🔴 P2 THROW 🗡️</button>' +
        '</div>';
    } else {
      api.controls.innerHTML = `<button class="full-btn btn-gold" style="height:56px; margin:0; font-size:17px;" onpointerdown="GameModules.knifehit.throwKnife(0)">🗡️ TAP TO THROW KNIFE</button>`;
    }

    this.canvas = document.getElementById('khCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (api.mode === 'offline_p2') {
        const r = this.canvas.getBoundingClientRect();
        this.throwKnife(((e.clientX - r.left) * (320 / r.width)) < 160 ? 0 : 1);
      } else this.throwKnife(this.isOnline ? this.mySlot : 0);
    });
    this.setupStage();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupStage() {
    this.turn = 0;
    this.knivesLeft = (this.is2P || this.isBot) ? 12 : (5 + Math.min(7, Math.floor(this.level * 0.7)));
    this.log = { x: 160, y: 138, r: 56, ang: 0, spd: 0.026 + this.level * 0.003 };
    this.stuckKnives = new Array();
    this.apples = new Array({ ang: 0.55, active: true }, { ang: 3.7, active: true });
    const pre = (this.is2P || this.isBot) ? 2 : Math.min(4, Math.floor(this.level / 2));
    for (let i = 0; i < pre; i++) this.stuckKnives.push({ ang: (i * Math.PI * 2) / Math.max(1, pre), owner: -1 });
    this.flyingKnife = null;
    this.updateHUD();
  },
  throwKnife(slot, fromRemote = false) {
    if (window.isGamePaused || this.flyingKnife) return;
    if (this.isBot && !fromRemote && slot === 1) return;
    if ((this.is2P || this.isBot) && slot !== this.turn) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    SFX.move();
    this.flyingKnife = { x: 160, y: 355, vy: -19, owner: slot };
    if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'throw', slot });
  },
  updateHUD() {
    if (this.isOnline) {
      const isMe = this.turn === this.mySlot;
      const lbl = isMe ? (this.mySlot === 0 ? 'Your Turn (🔵 P1)' : 'Your Turn (🔴 P2)') : 'Opponent Turn...';
      this.api.setTurn(lbl, this.turn === 0 ? '#059669' : '#2563eb');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.is2P) {
      this.api.setTurn(this.turn === 0 ? '🔵 P1 Turn' : '🔴 P2 Turn', this.turn === 0 ? '#059669' : '#2563eb');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.isBot) {
      this.api.setTurn(this.turn === 0 ? 'Your Turn (🔵)' : 'Bot Aiming...', this.turn === 0 ? '#059669' : '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `You: ${this.scores.at(0)} | Bot: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`Stage ${this.level}/12`, '#059669');
      this.api.updateScore(this.scores.at(0), 0, `Score: ${this.scores.at(0)} • 🗡️${this.knivesLeft}`);
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'throw') this.throwKnife(st.slot, true);
    else if (st.type === 'sync' && this.mySlot === 1) {
      if (typeof st.logAng === 'number') this.log.ang = st.logAng;
      if (typeof st.turn === 'number') this.turn = st.turn;
      if (Array.isArray(st.scores)) this.scores = st.scores;
      if (Array.isArray(st.stuckKnives)) this.stuckKnives = st.stuckKnives;
      this.updateHUD();
    }
  },
  doBotThrow() {
    if (this.flyingKnife || window.isGamePaused) return;
    const slot = this.isOnline ? this.mySlot : 1;
    if (this.turn !== slot) return;
    this.throwKnife(slot, !this.isOnline);
  },
  loop() {
    if (!this.canvas) return;
    const now = performance.now();
    if (!window.isGamePaused) {
      this.log.ang += this.log.spd;

      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        if (this.flyingKnife) {
          this.flyingKnife.y += this.flyingKnife.vy;
          if (this.flyingKnife.y <= this.log.y + this.log.r + 12) {
            const owner = this.flyingKnife.owner;
            this.flyingKnife = null;
            let hitAng = (Math.PI / 2 - this.log.ang) % (Math.PI * 2);
            if (hitAng < 0) hitAng += Math.PI * 2;
            const collided = this.stuckKnives.some((k) => {
              let diff = Math.abs(((k.ang % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - hitAng);
              if (diff > Math.PI) diff = Math.PI * 2 - diff;
              return diff < 0.22;
            });
            if (collided) {
              SFX.capture();
              Core.spawnParticles(this.particles, 160, this.log.y + this.log.r + 14, '#ef4444', 22);
              if (!this.is2P && !this.isBot) { Core.toast('💥 ছুরিতে ধাক্কা লেগেছে!'); this.setupStage(); }
              else {
                this.scores.splice(owner, 1, Math.max(0, this.scores.at(owner) - 10));
                this.turn = 1 - this.turn; this.updateHUD();
                if (this.isBot && this.turn === 1) setTimeout(() => this.doBotThrow(), 650);
                else if (this.isOnline && window.onlineAutoBot && this.turn === this.mySlot) setTimeout(() => this.doBotThrow(), 650);
              }
            } else {
              SFX.click();
              this.stuckKnives.push({ ang: hitAng, owner });
              this.scores.splice(owner, 1, this.scores.at(owner) + 15);
              this.knivesLeft--;
              if (this.knivesLeft <= 0) {
                SFX.win();
                if (!this.is2P && !this.isBot && this.level < 12) {
                  this.api.unlockLevel(this.level + 1); Core.toast(`🎉 Stage ${this.level} Cleared!`); this.level++; this.setupStage();
                } else if (this.isOnline) {
                  Core.toast('🗡️ নতুন রাউন্ড শুরু হচ্ছে...');
                  this.setupStage();
                } else {
                  cancelAnimationFrame(this.raf);
                  return this.api.onWin(this.scores.at(0) >= this.scores.at(1) ? (this.isBot ? 'You (Knife Master!)' : '🔵 P1 Winner!') : (this.isBot ? 'Bot AI' : '🔴 P2 Winner!'));
                }
              } else {
                if (this.is2P || this.isBot) this.turn = 1 - this.turn;
                this.updateHUD();
                if (this.isBot && this.turn === 1) setTimeout(() => this.doBotThrow(), 650);
                else if (this.isOnline && window.onlineAutoBot && this.turn === this.mySlot) setTimeout(() => this.doBotThrow(), 650);
              }
            }
          }
        }
        if (this.isOnline && now - this.lastSync > 45) {
          this.lastSync = now;
          this.api.syncMove({ type: 'sync', logAng: Number(this.log.ang.toFixed(3)), turn: this.turn, scores: this.scores, stuckKnives: this.stuckKnives });
        }
      } else if (this.flyingKnife) {
        this.flyingKnife.y += this.flyingKnife.vy;
        if (this.flyingKnife.y <= this.log.y + this.log.r + 12) {
          this.flyingKnife = null;
        }
      }
    }
    const ctx = this.ctx;
    ctx.fillStyle = '#04130f'; ctx.fillRect(0, 0, 320, 420);
    this.stuckKnives.forEach((k) => {
      ctx.save(); ctx.translate(this.log.x, this.log.y); ctx.rotate(this.log.ang + k.ang);
      ctx.fillStyle = k.owner === 0 ? '#38bdf8' : (k.owner === 1 ? '#f43f5e' : '#e2e8f0');
      ctx.fillRect(this.log.r - 4, -3, 36, 6); ctx.restore();
    });
    ctx.fillStyle = '#92400e'; ctx.beginPath(); ctx.arc(this.log.x, this.log.y, this.log.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(this.log.x, this.log.y, this.log.r - 9, 0, Math.PI * 2); ctx.fill();
    const ky = this.flyingKnife ? this.flyingKnife.y : 355;
    ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.moveTo(160, ky - 24); ctx.lineTo(154, ky + 6); ctx.lineTo(166, ky + 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = this.turn === 0 ? '#10b981' : '#f43f5e'; ctx.fillRect(156, ky + 6, 8, 18);
    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
