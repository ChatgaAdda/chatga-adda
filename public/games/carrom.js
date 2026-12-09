window.GameModules = window.GameModules || {};
window.GameModules.carrom = {
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.mySlot = api.mySlot || 0;
    const isOffline2P = api.mode === 'offline_p2';
    const showTopCtrl = isOffline2P || (this.isOnline && this.mySlot === 1);
    const showBotCtrl = !this.isOnline || this.mySlot === 0;
    const topRot = isOffline2P ? 'rotate(180deg)' : 'none';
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
        '<div id="crBotCtrl" style="display:' + (showBotCtrl ? 'block' : 'none') + '; background:#0f172a; border:1.5px solid #22c55e; border-radius:14px; padding:8px; margin-top:6px;">' +
          '<div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; font-weight:900; color:#86efac; margin-bottom:6px;">' +
            '<span>🟢 P1: <span id="crS0" style="color:#fde047;">0</span></span>' +
            '<button class="full-btn btn-gold" style="width:auto; margin:0; padding:6px 18px; font-size:13px;" onclick="GameModules.carrom.shoot(0)">🎯 শট নিন (STRIKE)</button>' +
          '</div>' +
          '<div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">' +
            '<div><div style="font-size:10px; color:#94a3b8;">◀ পজিশন ▶</div><input type="range" min="65" max="255" value="160" style="width:100%; accent-color:#22c55e;" oninput="GameModules.carrom.setPos(0, this.value)"></div>' +
            '<div><div style="font-size:10px; color:#94a3b8;">🎯 নিশানা (Angle)</div><input type="range" min="-70" max="70" value="0" style="width:100%; accent-color:#fde047;" oninput="GameModules.carrom.setAng(0, this.value)"></div>' +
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
  setupBoard() {
    clearInterval(this.timerIv);
    const rSel = document.getElementById('crRuleMode');
    this.rule = this.isOnline ? 'classic' : (rSel ? rSel.value : 'classic');
    this.scores = new Array(0, 0);
    this.angles = new Array(0, 0);
    this.turn = 0;
    this.shooting = false;
    this.timeLeft = 60;
    this.coins = new Array();
    document.getElementById('crS0').innerText = '0';
    document.getElementById('crS1').innerText = '0';
    if (this.api.updateScore) this.api.updateScore(0, 0, 'P1: 0 | P2: 0');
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
  resetStriker() {
    this.shooting = false;
    this.striker = { x: 160, y: this.turn === 0 ? 265 : 55, vx: 0, vy: 0, r: 12 };
    const botEl = document.getElementById('crBotCtrl');
    const topEl = document.getElementById('crTopCtrl');
    if (botEl) botEl.style.opacity = this.turn === 0 ? '1' : '0.35';
    if (topEl) topEl.style.opacity = this.turn === 1 ? '1' : '0.35';
    if (this.rule !== 'time') {
      this.api.setTurn(this.turn === 0 ? 'P1 Turn' : 'P2 Turn', this.turn === 0 ? '#15803d' : '#dc2626');
    }
  },
  syncOnline() {
    if (this.isOnline) {
      this.api.syncMove({
        striker: this.striker,
        coins: this.coins,
        scores: this.scores,
        angles: this.angles,
        turn: this.turn,
        shooting: this.shooting
      });
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.striker) this.striker = st.striker;
    if (Array.isArray(st.coins)) this.coins = st.coins;
    if (Array.isArray(st.scores)) {
      this.scores = st.scores;
      document.getElementById('crS0').innerText = this.scores.at(0);
      document.getElementById('crS1').innerText = this.scores.at(1);
      if (this.api.updateScore) {
        this.api.updateScore(this.scores.at(0), this.scores.at(1), 'P1: ' + this.scores.at(0) + ' | P2: ' + this.scores.at(1));
      }
    }
    if (Array.isArray(st.angles)) this.angles = st.angles;
    if (typeof st.turn === 'number') {
      this.turn = st.turn;
      const botEl = document.getElementById('crBotCtrl');
      const topEl = document.getElementById('crTopCtrl');
      if (botEl) botEl.style.opacity = this.turn === 0 ? '1' : '0.35';
      if (topEl) topEl.style.opacity = this.turn === 1 ? '1' : '0.35';
      this.api.setTurn(this.turn === 0 ? 'P1 Turn' : 'P2 Turn', this.turn === 0 ? '#15803d' : '#dc2626');
    }
    if (typeof st.shooting === 'boolean') this.shooting = st.shooting;
    if (this.coins.length === 0) {
      this.running = false;
      const winTxt = this.scores.at(0) >= this.scores.at(1) ? 'P1 (Bottom)' : 'P2 (Top)';
      this.api.onWin(winTxt);
    }
  },
  setPos(p, v) {
    if (this.isOnline && p !== this.mySlot) return;
    if (!this.shooting && this.turn === p) {
      this.striker.x = Number(v);
      this.syncOnline();
    }
  },
  setAng(p, v) {
    if (this.isOnline && p !== this.mySlot) return;
    if (!this.shooting && this.turn === p) {
      this.angles.splice(p, 1, Number(v));
      this.syncOnline();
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
    this.syncOnline();
  },
  loop() {
    if (!this.running) return;
    if (!window.isGamePaused) {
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
            document.getElementById('crS' + this.turn).innerText = this.scores.at(this.turn);
            if (this.api.updateScore) {
              this.api.updateScore(this.scores.at(0), this.scores.at(1), 'P1: ' + this.scores.at(0) + ' | P2: ' + this.scores.at(1));
            }
            this.coins.splice(i, 1);
            got = true;
          }
        }
        if (this.coins.length === 0) {
          this.syncOnline();
          this.running = false;
          const winTxt = this.isOnline ? (this.scores.at(0) >= this.scores.at(1) ? 'P1 (Bottom)' : 'P2 (Top)') : (this.scores.at(0) >= this.scores.at(1) ? 'P1 (রাউজান)' : 'P2 (রাঙ্গুনিয়া)');
          return this.api.onWin(winTxt);
        }
        if (this.shooting && all.every((o) => o.vx === 0 && o.vy === 0)) {
          if (!got) this.turn = 1 - this.turn;
          this.resetStriker();
          this.syncOnline();
          if (this.api.mode === 'offline_bot' && this.turn === 1) {
            setTimeout(() => {
              this.angles.splice(1, 1, -20 + Math.random() * 40);
              this.shoot(1);
            }, 600);
          }
        } else if (this.shooting) {
          this.syncOnline();
        }
      }
    }
    this.draw();
    requestAnimationFrame(() => this.loop());
  },
  draw() {
    const ctx = this.ctx;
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
  },
  destroy() { this.running = false; clearInterval(this.timerIv); }
};
