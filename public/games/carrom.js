window.GameModules = window.GameModules || {};

window.GameModules.carrom = {
  init(api) {
    this.api = api;
    api.controls.innerHTML = '';
    api.stage.innerHTML = `
      <div style="width:100%; max-width:348px; margin:0 auto;">
        <div id="crTopCtrl" style="transform:rotate(180deg); opacity:0.35; background:#0f172a; border:1px solid #ef4444; border-radius:12px; padding:6px 10px; margin-bottom:6px;">
          <div style="display:flex; justify-content:space-between; font-size:11px; font-weight:800; color:#fca5a5; margin-bottom:4px;">
            <span>🔴 P2 (রাঙ্গুনিয়া): <span id="crS1">0</span></span>
            <button onclick="GameModules.carrom.shoot(1)" style="background:#ef4444; color:#fff; border:none; padding:3px 10px; border-radius:6px; font-weight:800;">🎯 শট</button>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
            <input type="range" min="65" max="275" value="170" oninput="GameModules.carrom.setPos(1, this.value)">
            <input type="range" min="-70" max="70" value="0" oninput="GameModules.carrom.setAng(1, this.value)">
          </div>
        </div>
        <canvas id="carromCanvas" width="340" height="340" style="width:100%; display:block;"></canvas>
        <div id="crBotCtrl" style="background:#0f172a; border:1px solid #22c55e; border-radius:12px; padding:6px 10px; margin-top:6px;">
          <div style="display:flex; justify-content:space-between; font-size:11px; font-weight:800; color:#86efac; margin-bottom:4px;">
            <span>🟢 P1 (রাউজান): <span id="crS0">0</span></span>
            <button onclick="GameModules.carrom.shoot(0)" style="background:#22c55e; color:#fff; border:none; padding:3px 10px; border-radius:6px; font-weight:800;">🎯 শট</button>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
            <input type="range" min="65" max="275" value="170" oninput="GameModules.carrom.setPos(0, this.value)">
            <input type="range" min="-70" max="70" value="0" oninput="GameModules.carrom.setAng(0, this.value)">
          </div>
        </div>
      </div>
    `;
        this.canvas = document.getElementById('carromCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.pockets = [[24, 24], [316, 24], [24, 316], [316, 316]];
    this.scores = new Array(0, 0);
    this.angles = new Array(0, 0);
    this.turn = 0;
    this.shooting = false;
    this.particles = [];

    this.coins = [{ x: 170, y: 170, vx: 0, vy: 0, r: 9, type: 'queen', color: '#dc2626' }];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      const w = i % 2 === 0;
      this.coins.push({ x: 170 + Math.cos(a) * 22, y: 170 + Math.sin(a) * 22, vx: 0, vy: 0, r: 9, type: w ? 'w' : 'b', color: w ? '#f8fafc' : '#1e293b' });
    }
    this.resetStriker();
    this.running = true;
    this.loop();
  },

  resetStriker() {
    this.shooting = false;
    this.striker = { x: 170, y: this.turn === 0 ? 282 : 58, vx: 0, vy: 0, r: 13 };
    document.getElementById('crBotCtrl').style.opacity = this.turn === 0 ? '1' : '0.35';
    document.getElementById('crTopCtrl').style.opacity = this.turn === 1 ? '1' : '0.35';
    this.api.setTurn(this.turn === 0 ? 'P1 (রাউজান)' : 'P2 (রাঙ্গুনিয়া)', this.turn === 0 ? '#15803d' : '#dc2626');
  },

  setPos(p, val) { if (!this.shooting && this.turn === p) this.striker.x = Number(val); },
  setAng(p, val) { if (!this.shooting && this.turn === p) this.angles[p] = Number(val); },

  shoot(p) {
    if (this.shooting || this.turn !== p) return;
    SFX.move();
    const rad = (this.angles[p] * Math.PI) / 180;
    this.striker.vx = Math.sin(rad) * 12;
    this.striker.vy = (p === 0 ? -1 : 1) * Math.cos(rad) * 12;
    this.shooting = true;
  },

  loop() {
    if (!this.running) return;
    const all = [this.striker, ...this.coins];
    all.forEach((o) => {
      o.x += o.vx; o.y += o.vy; o.vx *= 0.975; o.vy *= 0.975;
      if (Math.hypot(o.vx, o.vy) < 0.08) { o.vx = 0; o.vy = 0; }
      if (o.x < 18 + o.r) { o.x = 18 + o.r; o.vx *= -0.85; }
      if (o.x > 322 - o.r) { o.x = 322 - o.r; o.vx *= -0.85; }
      if (o.y < 18 + o.r) { o.y = 18 + o.r; o.vy *= -0.85; }
      if (o.y > 322 - o.r) { o.y = 322 - o.r; o.vy *= -0.85; }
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
      if (this.pockets.some(([px, py]) => Math.hypot(c.x - px, c.y - py) < 19)) {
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
    this.draw();
    requestAnimationFrame(() => this.loop());
  },

  draw() {
    const ctx = this.ctx;
    ctx.fillStyle = '#78350f'; ctx.fillRect(0, 0, 340, 340);
    ctx.fillStyle = '#fef3c7'; ctx.fillRect(16, 16, 308, 308);
    ctx.strokeStyle = '#b91c1c'; ctx.beginPath(); ctx.arc(170, 170, 34, 0, Math.PI * 2); ctx.stroke();
    this.pockets.forEach(([px, py]) => { ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(px, py, 16, 0, Math.PI * 2); ctx.fill(); });
    this.coins.forEach((c) => { ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill(); });
    ctx.fillStyle = '#3b82f6'; ctx.beginPath(); ctx.arc(this.striker.x, this.striker.y, this.striker.r, 0, Math.PI * 2); ctx.fill();
  },
  destroy() { this.running = false; }
};
