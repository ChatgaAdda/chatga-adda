window.GameModules = window.GameModules || {};
window.GameModules.fruit = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.isPass2P = api.mode === 'offline_p2';
    this.is2P = this.isPass2P || this.isOnline;
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.innings = 1;
    this.ballsBowled = 0;
    this.runs = new Array(0, 0);
    this.wickets = new Array(0, 0);
    this.target = 0;
    this.batX = 170;
    this.aimX = 170;
    this.keys = { l: false, r: false };
    this.particles = new Array();

    if (this.isPass2P) {
      api.controls.innerHTML = '';
      api.stage.innerHTML =
        '<div style="width:100%; max-width:360px; margin:0 auto; display:flex; flex-direction:column; gap:6px; align-items:center;">' +
          '<div id="cricTopCtrl" style="width:100%; transform:rotate(180deg);"></div>' +
          '<canvas id="cricCanvas" width="340" height="335" style="width:100%; max-width:345px; height:auto; border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>' +
          '<div id="cricBotCtrl" style="width:100%; margin-bottom:24px;"></div>' +
        '</div>';
    } else {
      api.stage.innerHTML = `<canvas id="cricCanvas" width="340" height="385" style="width:100%; max-width:355px; height:auto; border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    }

    this.canvas = document.getElementById('cricCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.fielders = new Array(
      { x: 55, y: 155, bx: 55 }, { x: 285, y: 155, bx: 285 },
      { x: 48, y: 265, bx: 48 }, { x: 292, y: 265, bx: 292 },
      { x: 115, y: 105, bx: 115 }, { x: 225, y: 105, bx: 225 }
    );
    this.setupInnings();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupInnings() {
    this.ballsBowled = 0;
    this.batX = 170;
    this.aimX = 170;
    this.keys = { l: false, r: false };
    const topB = this.canvas ? 82 : 95;
    this.ball = { x: 170, y: topB, vy: 0, vx: 0, active: false, hit: false, trail: new Array() };
    this.batSwing = 0;
    this.lastEvent = this.innings === 1 ? '1st Innings • 2 Overs' : `Target: ${this.target} Runs`;
    this.renderControls();
    this.updateHUD();
  },
  getBatHTML(slot, tag) {
    return '<div style="display:grid; grid-template-columns:1fr 1fr 1.5fr; gap:7px;">' +
      '<button class="pad-btn" style="height:48px; font-size:18px;" onpointerdown="GameModules.fruit.keys.l=true" onpointerup="GameModules.fruit.keys.l=false" onpointerleave="GameModules.fruit.keys.l=false" onpointercancel="GameModules.fruit.keys.l=false">◀</button>' +
      '<button class="pad-btn" style="height:48px; font-size:18px;" onpointerdown="GameModules.fruit.keys.r=true" onpointerup="GameModules.fruit.keys.r=false" onpointerleave="GameModules.fruit.keys.r=false" onpointercancel="GameModules.fruit.keys.r=false">▶</button>' +
      `<button class="btn-emerald" style="height:48px; border:2px solid #fde047; border-radius:12px; font-size:14px; font-weight:900; color:#fff;" onpointerdown="GameModules.fruit.swingBat(${slot})">🏏 ${tag} HIT</button>` +
    '</div>';
  },
  getBowlHTML(slot, tag) {
    return '<div style="display:grid; grid-template-columns:0.85fr 0.85fr 1.15fr 1.15fr; gap:6px;">' +
      `<button class="pad-btn" style="height:48px; font-size:16px;" onpointerdown="GameModules.fruit.moveAim(-12, ${slot})">◀</button>` +
      `<button class="pad-btn" style="height:48px; font-size:16px;" onpointerdown="GameModules.fruit.moveAim(12, ${slot})">▶</button>` +
      `<button class="btn-royal" style="height:48px; border:none; border-radius:12px; font-size:12px; font-weight:900; color:#fff;" onpointerdown="GameModules.fruit.bowlBall(${slot}, 6.1)">⚡ ${tag} FAST</button>` +
      `<button class="btn-gold" style="height:48px; border:none; border-radius:12px; font-size:12px; font-weight:900; color:#04130f;" onpointerdown="GameModules.fruit.bowlBall(${slot}, 4.5)">🌀 SPIN</button>` +
    '</div>';
  },
  renderControls() {
    const batSlot = this.innings === 1 ? 0 : 1, bowlSlot = 1 - batSlot;
    if (this.isPass2P) {
      const topBox = document.getElementById('cricTopCtrl');
      const botBox = document.getElementById('cricBotCtrl');
      if (this.innings === 1) {
        if (topBox) topBox.innerHTML = this.getBowlHTML(1, 'P2');
        if (botBox) botBox.innerHTML = this.getBatHTML(0, 'P1');
      } else {
        if (topBox) topBox.innerHTML = this.getBatHTML(1, 'P2');
        if (botBox) botBox.innerHTML = this.getBowlHTML(0, 'P1');
      }
    } else if (this.isOnline) {
      const amBat = this.mySlot === batSlot;
      const html = amBat ? this.getBatHTML(this.mySlot, 'YOU') : this.getBowlHTML(this.mySlot, 'YOU');
      this.api.controls.innerHTML = `<div style="padding:2px 6px 26px;">${html}</div>`;
    } else {
      const html = this.innings === 1 ? this.getBatHTML(0, 'SHOT') : this.getBowlHTML(0, 'BOWL');
      this.api.controls.innerHTML = `<div style="padding:2px 6px 26px;">${html}</div>`;
    }
  },
  moveAim(dx, slot) {
    if (window.isGamePaused || this.ball.active) return;
    const bowlSlot = this.innings === 1 ? 1 : 0;
    if (this.isOnline && slot !== bowlSlot) return;
    SFX.click();
    this.aimX = Math.max(142, Math.min(198, this.aimX + dx));
    if (this.isOnline) this.api.syncMove({ type: 'aim', x: this.aimX });
  },
  bowlBall(slot, spd = 5.4, fromRemote = false) {
    if (window.isGamePaused || this.ball.active) return;
    const bowlSlot = this.innings === 1 ? 1 : 0;
    if (this.isOnline && !fromRemote && slot !== bowlSlot) return;
    SFX.move();
    const startY = this.canvas ? Math.round(this.canvas.height * 0.22) : 82;
    const endY = this.canvas ? Math.round(this.canvas.height * 0.82) : 315;
    const steps = Math.max(1, (endY - startY) / spd);
    const spinCurve = spd < 5 ? (this.aimX < 170 ? 0.35 : -0.35) : 0;
    const vx = (this.aimX - 170) / steps + spinCurve;
    this.ball = { x: 170, y: startY, vy: spd + (this.is2P ? 0 : this.level * 0.1), vx, active: true, hit: false, trail: new Array() };
    if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'bowl', vy: this.ball.vy, vx, x: 170 });
  },
  swingBat(slot, fromRemote = false) {
    if (window.isGamePaused || this.batSwing > 0) return;
    const batSlot = this.innings === 1 ? 0 : 1;
    if (this.isOnline && !fromRemote && slot !== batSlot) return;
    this.batSwing = 16;
    SFX.click();
    if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'swing', batX: this.batX });
    const ch = this.canvas ? this.canvas.height : 385;
    const hitY = Math.round(ch * 0.81);
    if (this.ball.active && !this.ball.hit && Math.abs(this.ball.y - hitY) <= 34 && Math.abs(this.ball.x - this.batX) <= 28) {
      this.ball.hit = true;
      const timeDiff = Math.abs(this.ball.y - hitY);
      const lineDiff = Math.abs(this.ball.x - this.batX);
      const run = (timeDiff < 9 && lineDiff < 11) ? 6 : ((timeDiff < 18 && lineDiff < 18) ? 4 : (timeDiff < 26 ? 2 : 1));
      this.ball.vy = -10.2;
      this.ball.vx = ((this.ball.x - this.batX) * 0.35) + (Math.random() - 0.5) * 4;
      SFX.goal();
      Core.spawnParticles(this.particles, this.batX, hitY, '#fde047', run >= 4 ? 26 : 12);
      this.recordDelivery(run, false);
    }
  },
  recordDelivery(run, isOut) {
    const batSlot = this.innings === 1 ? 0 : 1;
    this.ballsBowled++;
    if (isOut) {
      this.wickets.splice(batSlot, 1, this.wickets.at(batSlot) + 1);
      this.lastEvent = '☝️ OUT! CLEAN BOWLED!';
      SFX.capture();
    } else {
      this.runs.splice(batSlot, 1, this.runs.at(batSlot) + run);
      this.lastEvent = run === 6 ? '🔥 HUGE SIX! +6' : (run === 4 ? '⚡ BOUNDARY FOUR! +4' : `🏏 ${run} Run`);
    }
    this.updateHUD();
    const overDone = this.ballsBowled >= 12 || this.wickets.at(batSlot) >= 3 || (this.innings === 2 && this.runs.at(1) >= this.target);
    if (overDone) {
      setTimeout(() => {
        if (this.innings === 1) {
          this.target = this.runs.at(0) + 1;
          this.innings = 2;
          Core.toast(`🏏 ১ম ইনিংস শেষ! টার্গেট: ${this.target} রান`);
          this.setupInnings();
        } else {
          SFX.win();
          const p1Won = this.runs.at(0) >= this.target;
          if (!this.is2P && p1Won && this.level < 12) {
            this.api.unlockLevel(this.level + 1); Core.toast(`🏆 Match ${this.level} Won!`); this.level++;
            this.innings = 1; this.runs = new Array(0, 0); this.wickets = new Array(0, 0); this.setupInnings();
          } else if (!this.is2P && !p1Won) {
            Core.toast('🤖 বট টার্গেট চেজ করেছে! আবার খেলুন');
            this.innings = 1; this.runs = new Array(0, 0); this.wickets = new Array(0, 0); this.setupInnings();
          } else {
            cancelAnimationFrame(this.raf);
            return this.api.onWin(p1Won ? '🔵 P1 (Cricket Champion!)' : '🔴 P2 (Cricket Champion!)');
          }
        }
      }, 950);
    }
  },
  updateHUD() {
    const ov = `${Math.floor(this.ballsBowled / 6)}.${this.ballsBowled % 6}/2.0`;
    this.api.setTurn(`Inn ${this.innings} • Ov ${ov}`, '#059669');
    const txt = this.innings === 1
      ? `P1: ${this.runs.at(0)}/${this.wickets.at(0)} (${ov})`
      : `P2: ${this.runs.at(1)}/${this.wickets.at(1)} • Need ${Math.max(0, this.target - this.runs.at(1))}`;
    this.api.updateScore(this.runs.at(0), this.runs.at(1), txt);
  },
  onRemoteState(st) {
    if (!st) return;
    const startY = this.canvas ? Math.round(this.canvas.height * 0.22) : 82;
    if (st.type === 'aim') this.aimX = st.x;
    else if (st.type === 'batX') this.batX = st.x;
    else if (st.type === 'bowl') this.ball = { x: st.x, y: startY, vy: st.vy, vx: st.vx, active: true, hit: false, trail: new Array() };
    else if (st.type === 'swing') {
      if (typeof st.batX === 'number') this.batX = st.batX;
      this.swingBat(this.innings === 1 ? 0 : 1, true);
    }
  },
  loop() {
    if (!this.canvas) return;
    const ch = this.canvas.height;
    const pitchTop = Math.round(ch * 0.19);
    const pitchH = Math.round(ch * 0.69);
    const hitY = Math.round(ch * 0.81);
    const stumpBotY = pitchTop + pitchH - 18;

    if (!window.isGamePaused) {
      if (this.batSwing > 0) this.batSwing--;
      if (this.keys.l) this.batX = Math.max(138, this.batX - 3.6);
      if (this.keys.r) this.batX = Math.min(202, this.batX + 3.6);
      if (this.isOnline && (this.keys.l || this.keys.r)) this.api.syncMove({ type: 'batX', x: Math.round(this.batX) });

      this.fielders.forEach((f, idx) => { f.x = f.bx + Math.sin(performance.now() * 0.003 + idx) * 14; });

      if (!this.is2P && !this.ball.active && this.ballsBowled < 12 && this.wickets.at(this.innings === 1 ? 0 : 1) < 3) {
        if (this.innings === 1 && Math.random() < 0.03) {
          this.aimX = 148 + Math.random() * 44;
          this.bowlBall(1, Math.random() > 0.45 ? 5.9 : 4.5, true);
        }
      }
      if (!this.is2P && this.innings === 2 && this.ball.active && !this.ball.hit) {
        this.batX += Math.sign(this.ball.x - this.batX) * Math.min(2.8, Math.abs(this.ball.x - this.batX));
        if (Math.abs(this.ball.y - hitY) < 14 && Math.random() < (0.14 + this.level * 0.015)) this.swingBat(1, true);
      }
      if (this.ball.active) {
        this.ball.trail.push({ x: this.ball.x, y: this.ball.y });
        if (this.ball.trail.length > 7) this.ball.trail.shift();
        this.ball.y += this.ball.vy;
        this.ball.x += this.ball.vx;
        if (!this.ball.hit && this.ball.y > stumpBotY + 14) {
          this.ball.active = false;
          this.recordDelivery(0, Math.abs(this.ball.x - 170) < 15);
        } else if (this.ball.hit && (this.ball.y < 14 || this.ball.x < 8 || this.ball.x > 332)) {
          this.ball.active = false;
        }
      }
    }

    const ctx = this.ctx;
    ctx.fillStyle = '#064e3b'; ctx.fillRect(0, 0, 340, ch);
    for (let y = 0; y < ch; y += 28) {
      ctx.fillStyle = (y / 28) % 2 === 0 ? '#047857' : '#065f46';
      ctx.fillRect(0, y, 340, 28);
    }
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(170, Math.round(ch * 0.53), 156, Math.round(ch * 0.43), 0, 0, Math.PI * 2); ctx.stroke();

    ctx.fillStyle = '#fde68a'; ctx.fillRect(132, pitchTop, 76, pitchH);
    ctx.strokeStyle = '#d97706'; ctx.lineWidth = 2; ctx.strokeRect(132, pitchTop, 76, pitchH);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(126, pitchTop + 22); ctx.lineTo(214, pitchTop + 22); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(126, stumpBotY - 6); ctx.lineTo(214, stumpBotY - 6); ctx.stroke();

    ctx.fillStyle = '#f59e0b';
    new Array(160, 168, 176).forEach((sx) => { ctx.fillRect(sx, pitchTop + 6, 4, 15); ctx.fillRect(sx, stumpBotY, 4, 16); });

    if (!this.ball.active) {
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(this.aimX, hitY - 12, 7, 0, Math.PI * 2); ctx.stroke();
    }

    this.fielders.forEach((f) => {
      ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(f.x, f.y, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
    });

    ctx.fillStyle = '#2563eb'; ctx.beginPath(); ctx.arc(this.batX, hitY + 4, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(this.batX, hitY - 6, 6, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(this.batX + 8, hitY + 2); ctx.rotate(this.batSwing > 0 ? -1.35 : 0.45);
    ctx.fillStyle = '#b45309'; ctx.fillRect(0, -4, 32, 8);
    ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 1; ctx.strokeRect(0, -4, 32, 8);
    ctx.restore();

    ctx.fillStyle = 'rgba(4,19,15,0.88)'; ctx.fillRect(45, 10, 250, 26);
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 1; ctx.strokeRect(45, 10, 250, 26);
    ctx.fillStyle = '#fde047'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(this.lastEvent, 170, 28);

    if (this.ball.active) {
      this.ball.trail.forEach((t, i) => {
        ctx.fillStyle = `rgba(255,255,255,${(i + 1) * 0.08})`;
        ctx.beginPath(); ctx.arc(t.x, t.y, 4, 0, Math.PI * 2); ctx.fill();
      });
      ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(this.ball.x, this.ball.y, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
