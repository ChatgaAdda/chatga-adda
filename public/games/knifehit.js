window.GameModules = window.GameModules || {};
window.GameModules.knifehit = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.isPass2P = api.mode === 'offline_p2';
    this.is2P = this.isPass2P || this.isOnline;
    this.isBot = !this.is2P && api.mode !== 'solo';
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.turn = 0;
    this.scores = new Array(0, 0);
    this.gameEnded = false;
    this.lastSync = 0;

    if (api && api.unlockLevel) {
      for (let lv = 1; lv <= 12; lv++) api.unlockLevel(lv);
    }

    if (this.isPass2P) {
      api.controls.innerHTML = '';
      api.stage.innerHTML =
        '<div style="width:100%; max-width:356px; margin:0 auto; display:flex; flex-direction:column; gap:8px; align-items:center;">' +
          '<button class="btn-royal" style="width:100%; height:52px; border:2px solid #fde047; border-radius:14px; font-size:16px; font-weight:900; color:#fff; transform:rotate(180deg);" onpointerdown="GameModules.knifehit.throwKnife(1)">🔴 P2 THROW KNIFE 🗡️</button>' +
          '<canvas id="khCanvas" width="320" height="360" style="width:100%; max-width:335px; height:auto; border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>' +
          '<button class="btn-emerald" style="width:100%; height:52px; border:2px solid #fde047; border-radius:14px; font-size:16px; font-weight:900; color:#fff; margin-bottom:24px;" onpointerdown="GameModules.knifehit.throwKnife(0)">🔵 P1 THROW KNIFE 🗡️</button>' +
        '</div>';
    } else if (this.isOnline) {
      api.stage.innerHTML = `<canvas id="khCanvas" width="320" height="420" style="width:100%; max-width:345px; height:auto; border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
      const cls = this.mySlot === 0 ? 'btn-emerald' : 'btn-royal';
      const lbl = this.mySlot === 0 ? '🔵 P1 (You) • THROW 🗡️' : '🔴 P2 (You) • THROW 🗡️';
      api.controls.innerHTML = `<div style="padding:2px 6px 24px;"><button class="${cls}" style="width:100%; height:56px; border:none; border-radius:14px; font-size:17px; font-weight:900; color:#fff;" onpointerdown="GameModules.knifehit.throwKnife(${this.mySlot})">${lbl}</button></div>`;
    } else {
      api.stage.innerHTML = `<canvas id="khCanvas" width="320" height="420" style="width:100%; max-width:345px; height:auto; border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
      api.controls.innerHTML = `<div style="padding:2px 6px 24px;"><button class="full-btn btn-gold" style="height:56px; margin:0; font-size:17px;" onpointerdown="GameModules.knifehit.throwKnife(0)">🗡️ TAP TO THROW KNIFE</button></div>`;
    }

    this.canvas = document.getElementById('khCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.isPass2P) {
        const r = this.canvas.getBoundingClientRect();
        const ny = ((e.clientY - r.top) / r.height) * this.canvas.height;
        this.throwKnife(ny < this.canvas.height / 2 ? 1 : 0);
      } else {
        this.throwKnife(this.isOnline ? this.mySlot : 0);
      }
    });
    this.setupStage();
    this.raf = requestAnimationFrame(() => this.loop());
  },

  setupStage() {
    const ch = this.canvas ? this.canvas.height : 420;
    this.turn = 0;
    this.gameEnded = false;
    this.knivesLeft = (this.is2P || this.isBot) ? 12 : (5 + Math.min(7, Math.floor(this.level * 0.7)));
    this.log = { x: 160, y: this.isPass2P ? Math.round(ch / 2) : 138, r: 54, ang: 0, spd: 0.025 + this.level * 0.0028 };
    this.stuckKnives = new Array();
    this.apples = new Array({ ang: 0.8, active: true }, { ang: 3.9, active: true });
    const pre = (this.is2P || this.isBot) ? 2 : Math.min(4, Math.floor(this.level / 2));
    for (let i = 0; i < pre; i++) this.stuckKnives.push({ ang: (i * Math.PI * 2) / Math.max(1, pre), owner: -1 });
    this.flyingKnife = null;
    this.updateHUD();
  },
  throwKnife(slot, fromRemote = false) {
    if (window.isGamePaused || this.gameEnded || this.flyingKnife) return;
    if (this.isBot && !fromRemote && slot === 1) return;
    if ((this.is2P || this.isBot) && slot !== this.turn) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    const ch = this.canvas ? this.canvas.height : 420;
    SFX.move();
    const fromTop = this.isPass2P && slot === 1;
    this.flyingKnife = {
      x: 160,
      y: fromTop ? 48 : (ch - 62),
      vy: fromTop ? 18 : -18,
      fromTop,
      owner: slot
    };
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
    if (!st || this.gameEnded) return;
    if (st.type === 'win') {
      this.gameEnded = true;
      cancelAnimationFrame(this.raf);
      return this.api.onWin(st.winnerText);
    }
    if (st.type === 'throw') this.throwKnife(st.slot, true);
    else if (st.type === 'sync' && this.mySlot === 1) {
      if (typeof st.logAng === 'number') this.log.ang = st.logAng;
      if (typeof st.turn === 'number') this.turn = st.turn;
      if (Array.isArray(st.scores)) this.scores = st.scores;
      if (Array.isArray(st.stuckKnives)) this.stuckKnives = st.stuckKnives;
      if (Array.isArray(st.apples)) this.apples = st.apples;
      this.updateHUD();
    }
  },
  doBotThrow() {
    if (this.flyingKnife || window.isGamePaused || this.gameEnded) return;
    const slot = this.isOnline ? this.mySlot : 1;
    if (this.turn !== slot) return;
    this.throwKnife(slot, !this.isOnline);
  },

  loop() {
    if (!this.canvas || this.gameEnded) return;
    const ch = this.canvas.height;
    const now = performance.now();
    if (!window.isGamePaused) {
      this.log.ang += this.log.spd;

      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        if (this.flyingKnife) {
          this.flyingKnife.y += this.flyingKnife.vy;
          const hitLog = this.flyingKnife.fromTop
            ? (this.flyingKnife.y >= this.log.y - this.log.r - 12)
            : (this.flyingKnife.y <= this.log.y + this.log.r + 12);

          if (hitLog) {
            const owner = this.flyingKnife.owner;
            const fromTop = this.flyingKnife.fromTop;
            this.flyingKnife = null;
            const impactBase = fromTop ? (-Math.PI / 2) : (Math.PI / 2);
            let hitAng = (impactBase - this.log.ang) % (Math.PI * 2);
            if (hitAng < 0) hitAng += Math.PI * 2;

            const collided = this.stuckKnives.some((k) => {
              let diff = Math.abs(((k.ang % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - hitAng);
              if (diff > Math.PI) diff = Math.PI * 2 - diff;
              return diff < 0.22;
            });

            if (collided) {
              SFX.capture();
              const sparkY = fromTop ? (this.log.y - this.log.r - 14) : (this.log.y + this.log.r + 14);
              Core.spawnParticles(this.particles, 160, sparkY, '#ef4444', 22);
              if (!this.is2P && !this.isBot) {
                Core.toast('💥 ছুরিতে ধাক্কা লেগেছে!');
                this.setupStage();
              } else {
                this.scores.splice(owner, 1, Math.max(0, this.scores.at(owner) - 10));
                this.turn = 1 - this.turn;
                this.updateHUD();
                if (this.isBot && this.turn === 1) setTimeout(() => this.doBotThrow(), 650);
                else if (this.isOnline && window.onlineAutoBot && this.turn === this.mySlot) setTimeout(() => this.doBotThrow(), 650);
              }
            } else {
              SFX.click();
              let appleBonus = 0;
              this.apples.forEach((ap) => {
                if (!ap.active) return;
                let diff = Math.abs(((ap.ang % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - hitAng);
                if (diff > Math.PI) diff = Math.PI * 2 - diff;
                if (diff < 0.28) {
                  ap.active = false;
                  appleBonus += 25;
                  SFX.coin();
                  Core.toast('🍎 আপেল কাটা হয়েছে! +25 Bonus!');
                }
              });

              this.stuckKnives.push({ ang: hitAng, owner });
              this.scores.splice(owner, 1, this.scores.at(owner) + 15 + appleBonus);
              this.knivesLeft--;

              if (this.knivesLeft <= 0) {
                SFX.win();
                if (!this.is2P && !this.isBot && this.level < 12) {
                  if (this.api.unlockLevel) this.api.unlockLevel(this.level + 1);
                  Core.toast(`🎉 Stage ${this.level} Cleared!`);
                  this.level++;
                  this.setupStage();
                } else {
                  this.gameEnded = true;
                  cancelAnimationFrame(this.raf);
                  const winTxt = this.scores.at(0) >= this.scores.at(1)
                    ? (this.isBot ? `🔵 আপনি জয়ী! (${this.scores.at(0)} pts)` : `🔵 P1 জয়ী! (${this.scores.at(0)} vs ${this.scores.at(1)})`)
                    : (this.isBot ? `🤖 Smart Bot জয়ী! (${this.scores.at(1)} pts)` : `🔴 P2 জয়ী! (${this.scores.at(1)} vs ${this.scores.at(0)})`);
                  if (this.isOnline) this.api.syncMove({ type: 'win', winnerText: winTxt });
                  return this.api.onWin(winTxt);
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
          this.api.syncMove({ type: 'sync', logAng: Number(this.log.ang.toFixed(3)), turn: this.turn, scores: this.scores, stuckKnives: this.stuckKnives, apples: this.apples });
        }
      } else if (this.flyingKnife) {
        this.flyingKnife.y += this.flyingKnife.vy;
        if (this.flyingKnife.y <= this.log.y + this.log.r + 12) this.flyingKnife = null;
      }
    }

    const ctx = this.ctx;
    ctx.fillStyle = '#04130f'; ctx.fillRect(0, 0, 320, ch);
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2; ctx.strokeRect(8, 8, 304, ch - 16);

    // Apples on log
    this.apples.forEach((ap) => {
      if (!ap.active) return;
      ctx.save(); ctx.translate(this.log.x, this.log.y); ctx.rotate(this.log.ang + ap.ang);
      ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(this.log.r + 8, 0, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#22c55e'; ctx.fillRect(this.log.r + 14, -2, 6, 4);
      ctx.restore();
    });

    // Stuck knives
    this.stuckKnives.forEach((k) => {
      ctx.save(); ctx.translate(this.log.x, this.log.y); ctx.rotate(this.log.ang + k.ang);
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(this.log.r - 4, -2.5, 22, 5);
      ctx.fillStyle = k.owner === 0 ? '#38bdf8' : (k.owner === 1 ? '#f43f5e' : '#f59e0b');
      ctx.fillRect(this.log.r + 18, -3.5, 16, 7);
      ctx.restore();
    });

    // Wooden Log
    ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.arc(this.log.x, this.log.y, this.log.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(this.log.x, this.log.y, this.log.r - 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(this.log.x, this.log.y, this.log.r - 22, 0, Math.PI * 2); ctx.stroke();

    // Ready / Flying Knife
    const isTopReady = this.isPass2P && this.turn === 1;
    const ky = this.flyingKnife ? this.flyingKnife.y : (isTopReady ? 48 : (ch - 62));
    const pointDown = this.flyingKnife ? this.flyingKnife.fromTop : isTopReady;

    ctx.save();
    ctx.translate(160, ky);
    if (pointDown) ctx.rotate(Math.PI);
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(-6, 6); ctx.lineTo(6, 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = this.turn === 0 ? '#38bdf8' : '#f43f5e';
    ctx.fillRect(-4, 6, 8, 18);
    ctx.restore();

    Core.updateAndDrawParticles(ctx, this.particles);
    if (!this.gameEnded) this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};

