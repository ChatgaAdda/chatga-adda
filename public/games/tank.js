window.GameModules = window.GameModules || {};

window.GameModules.tank = {
  init(api) {
    this.api = api;
    api.controls.innerHTML = '';
    api.stage.innerHTML = `
      <div style="width:100%; max-width:348px; margin:0 auto;">
        <div style="transform:rotate(180deg); background:rgba(239,68,68,0.2); border:1px solid #ef4444; border-radius:12px; padding:6px; margin-bottom:6px; display:flex; gap:6px; align-items:center;">
          <span style="font-size:11px; font-weight:800; color:#fca5a5;">🔴 P2</span>
          <button class="btn-dark-sm" style="flex:1; padding:9px;" ontouchstart="GameModules.tank.rot(1,-0.35)" onclick="GameModules.tank.rot(1,-0.35)">↺</button>
          <button class="btn-dark-sm" style="flex:1; padding:9px;" ontouchstart="GameModules.tank.move(1,14)" onclick="GameModules.tank.move(1,14)">⬆</button>
          <button class="btn-dark-sm" style="flex:1; padding:9px;" ontouchstart="GameModules.tank.rot(1,0.35)" onclick="GameModules.tank.rot(1,0.35)">↻</button>
          <button class="btn-royal" style="padding:9px 14px; border:none; border-radius:8px; font-weight:900;" ontouchstart="GameModules.tank.fire(1)" onclick="GameModules.tank.fire(1)">🔥</button>
        </div>
        <canvas id="tankCanvas" width="340" height="310" style="width:100%; display:block;"></canvas>
        <div style="background:rgba(34,197,94,0.2); border:1px solid #22c55e; border-radius:12px; padding:6px; margin-top:6px; display:flex; gap:6px; align-items:center;">
          <span style="font-size:11px; font-weight:800; color:#86efac;">🟢 P1</span>
          <button class="btn-dark-sm" style="flex:1; padding:9px;" ontouchstart="GameModules.tank.rot(0,-0.35)" onclick="GameModules.tank.rot(0,-0.35)">↺</button>
          <button class="btn-dark-sm" style="flex:1; padding:9px;" ontouchstart="GameModules.tank.move(0,14)" onclick="GameModules.tank.move(0,14)">⬆</button>
          <button class="btn-dark-sm" style="flex:1; padding:9px;" ontouchstart="GameModules.tank.rot(0,0.35)" onclick="GameModules.tank.rot(0,0.35)">↻</button>
          <button class="btn-gold" style="padding:9px 14px; border:none; border-radius:8px; font-weight:900;" ontouchstart="GameModules.tank.fire(0)" onclick="GameModules.tank.fire(0)">🔥</button>
        </div>
      </div>
    `;
    this.canvas = document.getElementById('tankCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.tanks = [
      { x: 50, y: 265, ang: -Math.PI / 2, color: '#22c55e', hp: 3 },
      { x: 290, y: 45, ang: Math.PI / 2, color: '#ef4444', hp: 3 }
    ];
    this.walls = [{ x: 80, y: 85, w: 60, h: 14 }, { x: 200, y: 85, w: 60, h: 14 }, { x: 140, y: 148, w: 60, h: 14 }, { x: 80, y: 210, w: 60, h: 14 }, { x: 200, y: 210, w: 60, h: 14 }];
    this.bullets = []; this.particles = []; this.running = true; this.botTick = 0;
    this.api.setTurn(`P1 ❤️3 | P2 ❤️3`, '#991b1b');
    this.loop();
  },
  rot(i, d) { SFX.click(); this.tanks[i].ang += d; },
  move(i, d) {
    const t = this.tanks[i], nx = Math.max(18, Math.min(322, t.x + Math.cos(t.ang) * d)), ny = Math.max(18, Math.min(292, t.y + Math.sin(t.ang) * d));
    if (!this.walls.some((w) => nx + 13 > w.x && nx - 13 < w.x + w.w && ny + 13 > w.y && ny - 13 < w.y + w.h)) { t.x = nx; t.y = ny; SFX.move(); }
  },
  fire(i) {
    const t = this.tanks[i];
    if (this.bullets.filter((b) => b.owner === i).length >= 2) return;
    SFX.capture();
    this.bullets.push({ owner: i, x: t.x + Math.cos(t.ang) * 18, y: t.y + Math.sin(t.ang) * 18, vx: Math.cos(t.ang) * 4.5, vy: Math.sin(t.ang) * 4.5, b: 3 });
  },
  loop() {
    if (!this.running) return;
    if (this.api.mode === 'offline_bot' && ++this.botTick % 35 === 0) {
      this.tanks[1].ang = Math.atan2(this.tanks[0].y - this.tanks[1].y, this.tanks[0].x - this.tanks[1].x);
      this.move(1, 10);
      if (this.botTick % 70 === 0) this.fire(1);
    }
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i]; b.x += b.vx; b.y += b.vy;
      if (b.x < 5 || b.x > 335) { b.vx *= -1; b.b--; }
      if (b.y < 5 || b.y > 305) { b.vy *= -1; b.b--; }
      for (const w of this.walls) if (b.x > w.x && b.x < w.x + w.w && b.y > w.y && b.y < w.y + w.h) { b.vy *= -1; b.b--; break; }
      if (b.b < 0) { this.bullets.splice(i, 1); continue; }
      for (let ti = 0; ti < 2; ti++) {
        if (ti === b.owner) continue;
        const tk = this.tanks[ti];
        if (Math.hypot(b.x - tk.x, b.y - tk.y) < 16) {
          SFX.goal(); Core.spawnParticles(this.particles, tk.x, tk.y, '#fde047', 22);
          tk.hp--; this.bullets.splice(i, 1);
          this.api.setTurn(`P1 ❤️${this.tanks[0].hp} | P2 ❤️${this.tanks[1].hp}`, '#991b1b');
          if (tk.hp <= 0) { this.running = false; return this.api.onWin(ti === 1 ? 'P1 (রাউজান)' : 'P2 (রাঙ্গুনিয়া)'); }
        }
      }
    }
    const ctx = this.ctx; ctx.fillStyle = '#071c15'; ctx.fillRect(0, 0, 340, 310);
    ctx.fillStyle = '#b45309'; this.walls.forEach((w) => ctx.fillRect(w.x, w.y, w.w, w.h));
    this.tanks.forEach((t) => {
      ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(t.ang);
      ctx.fillStyle = t.color; ctx.fillRect(-13, -11, 26, 22);
      ctx.fillStyle = '#fde047'; ctx.fillRect(0, -3, 18, 6); ctx.restore();
    });
    ctx.fillStyle = '#fde047'; this.bullets.forEach((b) => { ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, Math.PI * 2); ctx.fill(); });
    Core.updateAndDrawParticles(ctx, this.particles);
    requestAnimationFrame(() => this.loop());
  },
  destroy() { this.running = false; }
};
