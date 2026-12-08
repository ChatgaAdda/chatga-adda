window.GameModules = window.GameModules || {};

window.GameModules.carrom = {
  init(api) {
    this.api = api;
    api.controls.innerHTML = '';
    api.stage.innerHTML = `
      <div style="width:100%; max-width:348px; margin:0 auto;">
        <select id="crRuleMode" onchange="GameModules.carrom.setupBoard()" style="width:100%; margin-bottom:4px; background:#0f172a; color:#fde047; border:1px solid #f59e0b; padding:4px; border-radius:8px; font-size:11px; font-weight:800;">
          <option value="classic">👑 Classic Carrom (With Red Queen)</option>
          <option value="pool">🎱 Disc Pool (No Queen)</option>
          <option value="time">⏱️ Time Attack (60s High Score)</option>
        </select>
        <div id="crTopCtrl" style="transform:rotate(180deg); opacity:0.35; background:#0f172a; border:1px solid #ef4444; border-radius:10px; padding:4px 8px; margin-bottom:4px;">
          <div style="display:flex; justify-content:space-between; font-size:10.5px; font-weight:800; color:#fca5a5;">
            <span>🔴 P2: <span id="crS1">0</span></span>
            <button onclick="GameModules.carrom.shoot(1)" style="background:#ef4444; color:#fff; border:none; padding:2px 10px; border-radius:6px; font-weight:800;">🎯 শট</button>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
            <input type="range" min="65" max="275" value="170" oninput="GameModules.carrom.setPos(1, this.value)">
            <input type="range" min="-70" max="70" value="0" oninput="GameModules.carrom.setAng(1, this.value)">
          </div>
        </div>
        <canvas id="carromCanvas" width="320" height="320" style="width:100%; max-width:320px; display:block; margin:0 auto;"></canvas>
        <div id="crBotCtrl" style="background:#0f172a; border:1px solid #22c55e; border-radius:10px; padding:4px 8px; margin-top:4px;">
          <div style="display:flex; justify-content:space-between; font-size:10.5px; font-weight:800; color:#86efac;">
            <span>🟢 P1: <span id="crS0">0</span></span>
            <button onclick="GameModules.carrom.shoot(0)" style="background:#22c55e; color:#fff; border:none; padding:2px 10px; border-radius:6px; font-weight:800;">🎯 শট</button>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
            <input type="range" min="65" max="255" value="160" oninput="GameModules.carrom.setPos(0, this.value)">
            <input type="range" min="-70" max="70" value="0" oninput="GameModules.carrom.setAng(0, this.value)">
          </div>
        </div>
      </div>
    `;
    this.canvas = document.getElementById('carromCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.pockets = [[22, 22], [298, 22], [22, 298], [298, 298]];
    this.setupBoard();
    this.running = true;
    this.loop();
  },

  setupBoard() {
    clearInterval(this.timerIv);
    this.rule = document.getElementById('crRuleMode').value;
    this.scores = new Array(0, 0);
    this.angles = new Array(0, 0);
    this.turn = 0;
    this.shooting = false;
    this.timeLeft = 60;
    this.coins = [];
    if (this.rule !== 'pool') {
      this.coins.push({ x: 160, y: 160, vx: 0, vy: 0, r: 9, type: 'queen', color: '#dc2626' });
    }
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      const w = i % 2 === 0;
      this.coins.push({ x: 160 + Math.cos(a) * 22, y: 160 + Math.sin(a) * 22, vx: 0, vy: 0, r: 9, type: w ? 'w' : 'b', color: w ? '#f8fafc' : '#1e293b' });
    }
    if (this.rule === 'time') {
      this.timerIv = setInterval(() => {
        if (window.isGamePaused) return;
        this.timeLeft--;
        this.api.setTurn(`⏱️ ${this.timeLeft}s | P1: ${this.scores[0]}`, '#b45309');
        if (this.timeLeft <= 0) {
          clearInterval(this.timerIv);
          this.running = false;
          this.api.onWin(this.scores[0] >= this.scores[1] ? 'P1 (রাউজান)' : 'P2 (রাঙ্গুনিয়া)');
        }
      }, 1000);
    }
    this.resetStriker();
  },

  resetStriker() {
    this.shooting = false;
    this.striker = { x: 160, y: this.turn === 0 ? 265 : 55, vx: 0, vy: 0, r: 12 };
    document.getElementById('crBotCtrl').style.opacity = this.turn === 0 ? '1' : '0.35';
    document.getElementById('crTopCtrl').style.opacity = this.turn === 1 ? '1' : '0.35';
    if (this.rule !== 'time') this.api.setTurn(this.turn === 0 ? 'P1 Turn' : 'P2 Turn', this.turn === 0 ? '#15803d' : '#dc2626');
  },

  setPos(p, v) { if (!this.shooting && this.turn === p) this.striker.x = Number(v); },
  setAng(p, v) { if (!this.shooting && this.turn === p) this.angles[p] = Number(v); },

  shoot(p) {
    if (this.shooting || this.turn !== p || window.isGamePaused) return;
    SFX.move();
    const rad = (this.angles[p] * Math.PI) / 180;
    this.striker.vx = Math.sin(rad) * 12;
    this.striker.vy = (p === 0 ? -1 : 1) * Math.cos(rad) * 12;
    this.shooting = true;
  },

  loop() {
    if (!this.running) return;
    if (!window.isGamePaused) {
      const all = [this.striker, ...this.coins];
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
          const a = all[i], b = all[j], dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy);
          if (dist < a.r + b.r && dist > 0) {
            const nx = dx / dist, ny = dy / dist, dot = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
            if (dot < 0) { a.vx += dot * nx * 0.9; a.vy += dot * ny * 0.9; b.vx -= dot * nx * 0.9; b.vy -= dot * ny * 0.9; }
          }
        }
      }
      let got = false;
      for (let i = this.coins.length - 1; i >= 0; i--) {
        const c = this.coins[i];
        if (this.pockets.some(([px, py]) => Math.hypot(c.x - px, c.y - py) < 18)) {
          SFX.coin();
          this.scores[this.turn] += c.type === 'queen' ? 30 : 10;
          document.getElementById('crS' + this.turn).innerText = this.scores[this.turn];
          this.coins.splice(i, 1);
          got = true;
        }
      }
      if (this.coins.length === 0) {
        this.running = false;
        return this.api.onWin(this.scores[0] >= this.scores[1] ? 'P1 (রাউজান)' : 'P2 (রাঙ্গুনিয়া)');
      }
      if (this.shooting && all.every((o) => o.vx === 0 && o.vy === 0)) {
        if (!got) this.turn = 1 - this.turn;
        this.resetStriker();
        if (this.api.mode === 'offline_bot' && this.turn === 1) {
          setTimeout(() => { this.angles[1] = -20 + Math.random() * 40; this.shoot(1); }, 600);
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

    // Dotted Aim Trajectory + Wall Bounce Preview
    if (!this.shooting) {
      const rad = (this.angles[this.turn] * Math.PI) / 180;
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

    this.pockets.forEach(([px, py]) => {
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(px, py, 15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 1.5; ctx.stroke();
    });
    this.coins.forEach((c) => { ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill(); });
    ctx.fillStyle = '#2563eb'; ctx.beginPath(); ctx.arc(this.striker.x, this.striker.y, this.striker.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2; ctx.stroke();
  },
  destroy() { this.running = false; clearInterval(this.timerIv); }
};
