window.GameModules = window.GameModules || {};
window.GameModules.carrom = {
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.mySlot = api.mySlot || 0;
    this.flipView = this.isOnline && this.mySlot === 1;
    this.lastAimSend = 0;
    this.lastMoveSend = 0;
    const isOffline2P = api.mode === 'offline_p2';
    const showTopCtrl = isOffline2P;
    const showBotCtrl = true;
    const topRot = isOffline2P ? 'rotate(180deg)' : 'none';
    const mySlotNum = this.isOnline ? this.mySlot : 0;
    const myColor = mySlotNum === 0 ? '#22c55e' : '#ef4444';
    const myLabel = this.isOnline
      ? (this.mySlot === 0 ? '🟢 P1 (You)' : '🔴 P2 (You)')
      : '🟢 P1';

    api.controls.innerHTML = '';
    api.stage.innerHTML =
      '<div style="width:100%; max-width:356px; margin:0 auto;">' +
        '<select id="crRuleMode" onchange="GameModules.carrom.setupBoard()" style="display:' + (this.isOnline ? 'none' : 'block') + '; width:100%; margin-bottom:5px; background:#0f172a; color:#fde047; border:1.5px solid #f59e0b; padding:5px; border-radius:8px; font-size:11.5px; font-weight:800;">' +
          '<option value="classic">👑 Classic Carrom (With Red Queen)</option>' +
          '<option value="pool">🎱 Disc Pool (No Queen)</option>' +
          '<option value="time">⏱️ Time Attack (60s High Score)</option>' +
        '</select>' +
        '<div id="crTopCtrl" style="display:' + (showTopCtrl ? 'block' : 'none') + '; transform:' + topRot + '; opacity:0.35; background:#0f172a; border:1.5px solid #ef4444; border-radius:12px; padding:6px 8px; margin-bottom:5px;">' +
          '<div style="display:flex; justify-content:space-between; align-items:center; font-size:11px; font-weight:900; color:#fca5a5; margin-bottom:4px;">' +
            '<span>🔴 P2: <span id="crS1">0</span></span>' +
            '<button class="fire-btn" style="padding:5px 14px; border-radius:8px; font-size:12px;" onclick="GameModules.carrom.shoot(1)">🎯 শট নিন</button>' +
          '</div>' +
          '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">' +
            '<input type="range" min="65" max="255" value="160" style="accent-color:#ef4444;" oninput="GameModules.carrom.setPos(1, this.value)">' +
            '<input type="range" min="-70" max="70" value="0" style="accent-color:#fde047;" oninput="GameModules.carrom.setAng(1, this.value)">' +
          '</div>' +
        '</div>' +
        '<canvas id="carromCanvas" width="320" height="320" style="width:100%; max-width:320px; display:block; margin:0 auto; border:3px solid #f59e0b; border-radius:14px;"></canvas>' +
        '<div id="crBotCtrl" style="display:' + (showBotCtrl ? 'block' : 'none') + '; background:#0f172a; border:1.5px solid ' + myColor + '; border-radius:14px; padding:8px; margin-top:6px;">' +
          '<div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; font-weight:900; color:#86efac; margin-bottom:6px;">' +
            '<span>' + myLabel + ': <span id="crS0" style="color:#fde047;">0</span></span>' +
            '<button class="full-btn btn-gold" style="width:auto; margin:0; padding:6px 18px; font-size:13px;" onclick="GameModules.carrom.shoot(' + mySlotNum + ')">🎯 শট নিন (STRIKE)</button>' +
          '</div>' +
          '<div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">' +
            '<div><div style="font-size:10px; color:#94a3b8;">◀ পজিশন ▶</div><input id="crPosSlider" type="range" min="65" max="255" value="160" style="width:100%; accent-color:' + myColor + ';" oninput="GameModules.carrom.setPos(' + mySlotNum + ', this.value)"></div>' +
            '<div><div style="font-size:10px; color:#94a3b8;">🎯 নিশানা (Angle)</div><input id="crAngSlider" type="range" min="-70" max="70" value="0" style="width:100%; accent-color:#fde047;" oninput="GameModules.carrom.setAng(' + mySlotNum + ', this.value)"></div>' +
          '</div>' +
        '</div>' +
      '</div>';
    this.canvas = document.getElementById('carromCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.pockets = new Array(new Array(22, 22), new Array(298, 22), new Array(22, 298), new Array(298, 298));
    this.setupBoard();
    this.running = true;
    this.loop();
  },
  spawnRack() {
    this.coins = new Array();
    if (this.rule !== 'pool') {
      this.coins.push({ x: 160, y: 160, vx: 0, vy: 0, r: 9, type: 'queen', color: '#dc2626' });
    }
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      const w = i % 2 === 0;
      this.coins.push({
        x: 160 + Math.cos(a) * 22,
        y: 160 + Math.sin(a) * 22,
        vx: 0,
        vy: 0,
        r: 9,
        type: w ? 'w' : 'b',
        color: w ? '#f8fafc' : '#1e293b'
      });
    }
  },
  setupBoard() {
    clearInterval(this.timerIv);
    const rSel = document.getElementById('crRuleMode');
    this.rule = this.isOnline ? 'classic' : (rSel ? rSel.value : 'classic');
    this.scores = new Array(0, 0);
    this.angles = new Array(0, 0);
    this.turn = 0;
    this.shooting = false;
    this.timeLeft = 60;
    this.spawnRack();
    this.updateScoreLabels();
    if (this.rule === 'time') {
      this.timerIv = setInterval(() => {
        if (window.isGamePaused) return;
        this.timeLeft--;
        this.api.setTurn('⏱️ ' + this.timeLeft + 's', '#b45309');
        if (this.timeLeft <= 0) {
          clearInterval(this.timerIv);
          this.running = false;
          this.api.onWin(this.scores.at(0) >= this.scores.at(1) ? 'P1 (রাউজান)' : 'P2 (রাঙ্গুনিয়া)');
        }
      }, 1000);
    }
    this.resetStriker();
  },
  updateScoreLabels() {
    const s0El = document.getElementById('crS0');
    const s1El = document.getElementById('crS1');
    if (this.isOnline) {
      if (s0El) s0El.innerText = this.scores.at(this.mySlot);
    } else {
      if (s0El) s0El.innerText = this.scores.at(0);
      if (s1El) s1El.innerText = this.scores.at(1);
    }
    if (this.api.updateScore) {
      this.api.updateScore(this.scores.at(0), this.scores.at(1), 'P1: ' + this.scores.at(0) + ' | P2: ' + this.scores.at(1));
    }
  },
  resetStriker() {
    this.shooting = false;
    this.striker = { x: 160, y: this.turn === 0 ? 265 : 55, vx: 0, vy: 0, r: 12 };
    const botEl = document.getElementById('crBotCtrl');
    const topEl = document.getElementById('crTopCtrl');
    if (this.isOnline) {
      if (botEl) botEl.style.opacity = this.turn === this.mySlot ? '1' : '0.4';
      const posSl = document.getElementById('crPosSlider');
      const angSl = document.getElementById('crAngSlider');
      if (posSl && this.turn === this.mySlot) posSl.value = '160';
      if (angSl && this.turn === this.mySlot) angSl.value = '0';
    } else {
      if (botEl) botEl.style.opacity = this.turn === 0 ? '1' : '0.35';
      if (topEl) topEl.style.opacity = this.turn === 1 ? '1' : '0.35';
    }
    if (this.rule !== 'time') {
      this.api.setTurn(this.turn === 0 ? 'P1 Turn' : 'P2 Turn', this.turn === 0 ? '#15803d' : '#dc2626');
    }
  },
  syncOnline(force = false) {
    if (!this.isOnline) return;
    const now = performance.now();
    if (!force && now - this.lastMoveSend < 55) return;
    this.lastMoveSend = now;
    this.api.syncMove({
      striker: {
        x: Number(this.striker.x.toFixed(1)),
        y: Number(this.striker.y.toFixed(1)),
        vx: Number(this.striker.vx.toFixed(2)),
        vy: Number(this.striker.vy.toFixed(2)),
        r: this.striker.r
      },
      coins: this.coins.map((c) => ({
        x: Number(c.x.toFixed(1)),
        y: Number(c.y.toFixed(1)),
        vx: Number(c.vx.toFixed(2)),
        vy: Number(c.vy.toFixed(2)),
        r: c.r,
        type: c.type,
        color: c.color
      })),
      scores: this.scores,
      angles: this.angles,
      turn: this.turn,
      shooting: this.shooting
    });
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.striker) this.striker = st.striker;
    if (Array.isArray(st.coins)) this.coins = st.coins;
    if (Array.isArray(st.scores)) {
      this.scores = st.scores;
      this.updateScoreLabels();
    }
    if (Array.isArray(st.angles)) this.angles = st.angles;
    if (typeof st.turn === 'number') {
      this.turn = st.turn;
      const botEl = document.getElementById('crBotCtrl');
      if (botEl) botEl.style.opacity = this.turn === this.mySlot ? '1' : '0.4';
      this.api.setTurn(this.turn === 0 ? 'P1 Turn' : 'P2 Turn', this.turn === 0 ? '#15803d' : '#dc2626');
    }
    if (typeof st.shooting === 'boolean') this.shooting = st.shooting;
  },
  setPos(p, v) {
    if (this.isOnline && p !== this.mySlot) return;
    if (!this.shooting && this.turn === p) {
      const val = Number(v);
      this.striker.x = this.flipView ? (320 - val) : val;
      const now = performance.now();
      if (now - this.lastAimSend > 45) {
        this.lastAimSend = now;
        this.syncOnline(true);
      }
    }
  },
  setAng(p, v) {
    if (this.isOnline && p !== this.mySlot) return;
    if (!this.shooting && this.turn === p) {
      const val = Number(v);
      this.angles.splice(p, 1, this.flipView ? -val : val);
      const now = performance.now();
      if (now - this.lastAimSend > 45) {
        this.lastAimSend = now;
        this.syncOnline(true);
      }
    }
  },
  shoot(p) {
    if (this.isOnline && p !== this.mySlot) return;
    if (this.shooting || this.turn !== p || window.isGamePaused) return;
    SFX.move();
    const rad = (this.angles.at(p) * Math.PI) / 180;
    this.striker.vx = Math.sin(rad) * 12;
    this.striker.vy = (p === 0 ? -1 : 1) * Math.cos(rad) * 12;
    this.shooting = true;
    this.syncOnline(true);
  },
  loop() {
    if (!this.running) return;
    if (!window.isGamePaused) {
      if (this.isOnline && window.onlineAutoBot && !this.shooting && this.turn === this.mySlot) {
        this.angles.splice(this.mySlot, 1, -25 + Math.random() * 50);
        this.shoot(this.mySlot);
      }
      const canSim = !this.isOnline || this.turn === this.mySlot;
      if (canSim) {
        const all = new Array(this.striker).concat(this.coins);
        all.forEach((o) => {
          o.x += o.vx; o.y += o.vy; o.vx *= 0.975; o.vy *= 0.975;
          if (Math.hypot(o.vx, o.vy) < 0.08) { o.vx = 0; o.vy = 0; }
          if (o.x < 18 + o.r) { o.x = 18 + o.r; o.vx *= -0.85; }
          if (o.x > 302 - o.r) { o.x = 302 - o.r; o.vx *= -0.85; }
          if (o.y < 18 + o.r) { o.y = 18 + o.r; o.vy *= -0.85; }
          if (o.y > 302 - o.r) { o.y = 302 - o.r; o.vy *= -0.85; }
        });
        for (let i = 0; i < all.length; i++) {
          for (let j = i + 1; j < all.length; j++) {
            const a = all.at(i), b = all.at(j), dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy);
            if (dist < a.r + b.r && dist > 0) {
              const nx = dx / dist, ny = dy / dist, dot = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
              if (dot < 0) {
                a.vx += dot * nx * 0.9; a.vy += dot * ny * 0.9;
                b.vx -= dot * nx * 0.9; b.vy -= dot * ny * 0.9;
              }
            }
          }
        }
        let got = false;
        for (let i = this.coins.length - 1; i >= 0; i--) {
          const c = this.coins.at(i);
          if (this.pockets.some((pt) => Math.hypot(c.x - pt.at(0), c.y - pt.at(1)) < 18)) {
            SFX.coin();
            const addPts = c.type === 'queen' ? 30 : 10;
            this.scores.splice(this.turn, 1, this.scores.at(this.turn) + addPts);
            this.updateScoreLabels();
            this.coins.splice(i, 1);
            got = true;
          }
        }
        if (this.coins.length === 0) {
          if (this.isOnline) {
            SFX.goal();
            Core.toast('🎯 বোর্ড ক্লিয়ার! নতুন বোর্ড শুরু হচ্ছে...');
            this.spawnRack();
            this.resetStriker();
            this.syncOnline(true);
          } else {
            this.running = false;
            const winTxt = this.scores.at(0) >= this.scores.at(1) ? 'P1 (রাউজান)' : 'P2 (রাঙ্গুনিয়া)';
            return this.api.onWin(winTxt);
          }
        }
        if (this.shooting && all.every((o) => o.vx === 0 && o.vy === 0)) {
          if (!got) this.turn = 1 - this.turn;
          this.resetStriker();
          this.syncOnline(true);
          if (this.api.mode === 'offline_bot' && this.turn === 1) {
            setTimeout(() => {
              this.angles.splice(1, 1, -20 + Math.random() * 40);
              this.shoot(1);
            }, 600);
          }
        } else if (this.shooting) {
          this.syncOnline(false);
        }
      }
    }
    this.draw();
    requestAnimationFrame(() => this.loop());
  },
  draw() {
    const ctx = this.ctx;
    ctx.save();
    if (this.flipView) {
      ctx.translate(320, 320);
      ctx.rotate(Math.PI);
    }
    ctx.fillStyle = '#78350f'; ctx.fillRect(0, 0, 320, 320);
    ctx.fillStyle = '#fef3c7'; ctx.fillRect(16, 16, 288, 288);
    ctx.strokeStyle = '#b91c1c'; ctx.beginPath(); ctx.arc(160, 160, 32, 0, Math.PI * 2); ctx.stroke();
    if (!this.shooting) {
      const rad = (this.angles.at(this.turn) * Math.PI) / 180;
      const dx = Math.sin(rad);
      const dy = (this.turn === 0 ? -1 : 1) * Math.cos(rad);
      let px = this.striker.x, py = this.striker.y, vx = dx * 8, vy = dy * 8;
      ctx.fillStyle = '#dc2626';
      for (let step = 0; step < 26; step++) {
        px += vx; py += vy;
        if (px < 24 || px > 296) vx *= -1;
        if (py < 24 || py > 296) vy *= -1;
        ctx.beginPath(); ctx.arc(px, py, 2.3, 0, Math.PI * 2); ctx.fill();
      }
    }
    this.pockets.forEach((pt) => {
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(pt.at(0), pt.at(1), 15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 1.5; ctx.stroke();
    });
    this.coins.forEach((c) => {
      ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = '#2563eb'; ctx.beginPath(); ctx.arc(this.striker.x, this.striker.y, this.striker.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
  },
  destroy() { this.running = false; clearInterval(this.timerIv); }
};
