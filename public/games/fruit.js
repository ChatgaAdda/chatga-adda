window.GameModules = window.GameModules || {};
window.GameModules.fruit = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.innings = 1;
    this.ballsBowled = 0;
    this.runs = new Array(0, 0);
    this.wickets = new Array(0, 0);
    this.target = 0;
    api.stage.innerHTML = `<canvas id="cricCanvas" width="340" height="405" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    this.canvas = document.getElementById('cricCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.setupInnings();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupInnings() {
    this.ballsBowled = 0;
    this.ball = { x: 170, y: 95, vy: 0, vx: 0, active: false, hit: false };
    this.batSwing = 0;
    this.lastEvent = this.innings === 1 ? '1st Innings (2 Overs)' : `Chase Target: ${this.target}`;
    this.renderControls();
    this.updateHUD();
  },
  renderControls() {
    const batSlot = this.innings === 1 ? 0 : 1, bowlSlot = 1 - batSlot;
    if (this.api.mode === 'offline_p2') {
      this.api.controls.innerHTML =
        '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">' +
          `<button class="btn-royal" style="height:54px; border:none; border-radius:14px; font-size:14px; font-weight:900; color:#fff;" onpointerdown="GameModules.fruit.bowlBall(${bowlSlot})">⚾ P${bowlSlot + 1} BOWL</button>` +
          `<button class="btn-emerald" style="height:54px; border:none; border-radius:14px; font-size:14px; font-weight:900; color:#fff;" onpointerdown="GameModules.fruit.swingBat(${batSlot})">🏏 P${batSlot + 1} SHOT</button>` +
        '</div>';
    } else if (this.isOnline) {
      const amBat = this.mySlot === batSlot;
      this.api.controls.innerHTML = amBat
        ? `<button class="full-btn btn-emerald" style="height:54px; margin:0; font-size:16px;" onpointerdown="GameModules.fruit.swingBat(${this.mySlot})">🏏 TAP TO HIT SHOT!</button>`
        : `<button class="full-btn btn-royal" style="height:54px; margin:0; font-size:16px;" onpointerdown="GameModules.fruit.bowlBall(${this.mySlot})">⚾ TAP TO BOWL BALL!</button>`;
    } else {
      this.api.controls.innerHTML = this.innings === 1
        ? '<button class="full-btn btn-gold" style="height:54px; margin:0; font-size:16px;" onpointerdown="GameModules.fruit.swingBat(0)">🏏 TIMING SHOT (BATTING)</button>'
        : '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">' +
            '<button class="btn-emerald" style="height:52px; border:none; border-radius:14px; font-size:14px; font-weight:900; color:#fff;" onpointerdown="GameModules.fruit.bowlBall(0, 6.2)">⚾ FAST BALL</button>' +
            '<button class="btn-royal" style="height:52px; border:none; border-radius:14px; font-size:14px; font-weight:900; color:#fff;" onpointerdown="GameModules.fruit.bowlBall(0, 4.6)">🌀 SPIN BALL</button>' +
          '</div>';
    }
  },
  bowlBall(slot, spd = 5.4, fromRemote = false) {
    if (window.isGamePaused || this.ball.active) return;
    const bowlSlot = this.innings === 1 ? 1 : 0;
    if (this.isOnline && !fromRemote && slot !== bowlSlot) return;
    SFX.move();
    const swing = (Math.random() - 0.5) * 1.4;
    this.ball = { x: 170 + (Math.random() - 0.5) * 26, y: 95, vy: spd + (this.is2P ? 0 : this.level * 0.12), vx: swing, active: true, hit: false };
    if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'bowl', vy: this.ball.vy, vx: swing, x: this.ball.x });
  },
  swingBat(slot, fromRemote = false) {
    if (window.isGamePaused || this.batSwing > 0) return;
    const batSlot = this.innings === 1 ? 0 : 1;
    if (this.isOnline && !fromRemote && slot !== batSlot) return;
    this.batSwing = 16; SFX.click();
    if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'swing' });
    if (this.ball.active && !this.ball.hit && this.ball.y >= 285 && this.ball.y <= 355) {
      this.ball.hit = true;
      const diff = Math.abs(this.ball.y - 322);
      const run = diff < 8 ? 6 : (diff < 16 ? 4 : (diff < 24 ? 2 : 1));
      this.ball.vy = -9.5; this.ball.vx = (Math.random() - 0.5) * 9;
      SFX.goal(); Core.spawnParticles(this.particles, 170, 322, '#fde047', run >= 4 ? 24 : 10);
      this.recordDelivery(run, false);
    }
  },
  recordDelivery(run, isOut) {
    const batSlot = this.innings === 1 ? 0 : 1;
    this.ballsBowled++;
    if (isOut) { this.wickets.splice(batSlot, 1, this.wickets.at(batSlot) + 1); this.lastEvent = '☝️ OUT! BOWLED!'; SFX.capture(); }
    else { this.runs.splice(batSlot, 1, this.runs.at(batSlot) + run); this.lastEvent = run === 6 ? '🔥 SIX! +6' : (run === 4 ? '⚡ FOUR! +4' : `🏏 ${run} Run`); }
    this.updateHUD();
    const overDone = this.ballsBowled >= 12 || this.wickets.at(batSlot) >= 3 || (this.innings === 2 && this.runs.at(1) >= this.target);
    if (overDone) {
      setTimeout(() => {
        if (this.innings === 1) {
          this.target = this.runs.at(0) + 1; this.innings = 2;
          Core.toast(`🏏 ১ম ইনিংস শেষ! টার্গেট: ${this.target} রান`); this.setupInnings();
        } else {
          SFX.win();
          const p1Won = this.runs.at(0) >= this.target;
          if (!this.is2P && p1Won && this.level < 12) {
            this.api.unlockLevel(this.level + 1); Core.toast(`🏆 Match ${this.level} Won!`); this.level++;
            this.innings = 1; this.runs = new Array(0, 0); this.wickets = new Array(0, 0); this.setupInnings();
          } else if (!this.is2P && !p1Won) {
            Core.toast('🤖 বট টার্গেট চেজ করেছে! আবার খেলুন');
            this.innings = 1; this.runs = new Array(0, 0); this.wickets = new Array(0, 0); this.setupInnings();
          } else { cancelAnimationFrame(this.raf); return this.api.onWin(p1Won ? '🔵 P1 (Cricket Champion!)' : '🔴 P2 (Cricket Champion!)'); }
        }
      }, 950);
    }
  },
  updateHUD() {
    const ov = `${Math.floor(this.ballsBowled / 6)}.${this.ballsBowled % 6}/2.0`;
    this.api.setTurn(`Inn ${this.innings} • Ov ${ov}`, '#059669');
    const txt = this.innings === 1 ? `P1: ${this.runs.at(0)}/${this.wickets.at(0)} (${ov})` : `P2: ${this.runs.at(1)}/${this.wickets.at(1)} • Need ${Math.max(0, this.target - this.runs.at(1))}`;
    this.api.updateScore(this.runs.at(0), this.runs.at(1), txt);
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'bowl') this.ball = { x: st.x, y: 95, vy: st.vy, vx: st.vx, active: true, hit: false };
    else if (st.type === 'swing') this.swingBat(this.innings === 1 ? 0 : 1, true);
  },
  loop() {
    if (!this.canvas) return;
    if (!window.isGamePaused) {
      if (this.batSwing > 0) this.batSwing--;
      if (!this.is2P && !this.ball.active && this.ballsBowled < 12 && this.wickets.at(this.innings === 1 ? 0 : 1) < 3) {
        if (this.innings === 1 && Math.random() < 0.03) this.bowlBall(1, 5.2 + Math.random() * 1.4, true);
      }
      if (!this.is2P && this.innings === 2 && this.ball.active && !this.ball.hit && this.ball.y > 312 && this.ball.y < 332) {
        if (Math.random() < (0.12 + this.level * 0.015)) this.swingBat(1, true);
      }
      if (this.ball.active) {
        this.ball.y += this.ball.vy; this.ball.x += this.ball.vx;
        if (!this.ball.hit && this.ball.y > 362) { this.ball.active = false; this.recordDelivery(0, Math.abs(this.ball.x - 170) < 16); }
        else if (this.ball.hit && (this.ball.y < 20 || this.ball.x < 10 || this.ball.x > 330)) this.ball.active = false;
      }
    }
    const ctx = this.ctx;
    ctx.fillStyle = '#065f46'; ctx.fillRect(0, 0, 340, 405);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(170, 215, 152, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fde68a'; ctx.fillRect(132, 75, 76, 295);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(126, 102); ctx.lineTo(214, 102); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(126, 340); ctx.lineTo(214, 340); ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    new Array(160, 168, 176).forEach((sx) => { ctx.fillRect(sx, 82, 4, 18); ctx.fillRect(sx, 345, 4, 20); });
    ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(148, 326, 11, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(156, 328); ctx.rotate(this.batSwing > 0 ? -1.1 : 0.35);
    ctx.fillStyle = '#d97706'; ctx.fillRect(0, -4, 34, 8); ctx.restore();
    ctx.fillStyle = 'rgba(4,19,15,0.85)'; ctx.fillRect(45, 14, 250, 30);
    ctx.fillStyle = '#fde047'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(this.lastEvent, 170, 34);
    if (this.ball.active) {
      ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(this.ball.x, this.ball.y, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
