window.GameModules = window.GameModules || {};

window.GameModules.tank = {
  init(api) {
    this.api = api;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 340;
    this.canvas.height = 360;
    this.ctx = this.canvas.getContext('2d');
    api.stage.appendChild(this.canvas);

    api.controls.innerHTML = `
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
        <div style="background:rgba(239,68,68,0.15); padding:8px; border-radius:12px; border:1px solid #ef4444;">
          <div style="font-size:11px; font-weight:800; color:#fca5a5; margin-bottom:4px;">🔴 P1 (রাউজান)</div>
          <div style="display:flex; gap:4px;">
            <button class="btn-dark-sm" style="flex:1;" onclick="GameModules.tank.rot(0,-0.35)">↺</button>
            <button class="btn-dark-sm" style="flex:1;" onclick="GameModules.tank.move(0,14)">⬆</button>
            <button class="btn-dark-sm" style="flex:1;" onclick="GameModules.tank.rot(0,0.35)">↻</button>
            <button class="btn-royal" style="padding:6px 10px; border:none; border-radius:8px; font-weight:900;" onclick="GameModules.tank.fire(0)">🔥</button>
          </div>
        </div>
        <div style="background:rgba(59,130,246,0.15); padding:8px; border-radius:12px; border:1px solid #3b82f6;">
          <div style="font-size:11px; font-weight:800; color:#93c5fd; margin-bottom:4px;">🔵 P2 (চট্টগ্রাম)</div>
          <div style="display:flex; gap:4px;">
            <button class="btn-dark-sm" style="flex:1;" onclick="GameModules.tank.rot(1,-0.35)">↺</button>
            <button class="btn-dark-sm" style="flex:1;" onclick="GameModules.tank.move(1,14)">⬆</button>
            <button class="btn-dark-sm" style="flex:1;" onclick="GameModules.tank.rot(1,0.35)">↻</button>
            <button class="btn-gold" style="padding:6px 10px; border:none; border-radius:8px; font-weight:900;" onclick="GameModules.tank.fire(1)">🔥</button>
          </div>
        </div>
      </div>
    `;

    this.tanks = [
      { x: 45, y: 310, ang: -Math.PI / 2, color: '#ef4444', hp: 3 },
      { x: 295, y: 50, ang: Math.PI / 2, color: '#3b82f6', hp: 3 }
    ];
    this.walls = [
      { x: 90, y: 90, w: 60, h: 16 },
      { x: 190, y: 90, w: 60, h: 16 },
      { x: 140, y: 172, w: 60, h: 16 },
      { x: 90, y: 254, w: 60, h: 16 },
      { x: 190, y: 254, w: 60, h: 16 }
    ];
    this.bullets = [];
    this.particles = [];
    this.running = true;
    this.botTick = 0;

    this.updateHUD();
    this.loop();
  },

  updateHUD() {
    this.api.setTurn(`P1 ❤️${this.tanks[0].hp} | P2 ❤️${this.tanks[1].hp}`, '#991b1b');
  },

  rot(idx, delta) {
    SFX.click();
    this.tanks[idx].ang += delta;
  },

  move(idx, dist) {
    const t = this.tanks[idx];
    const nx = Math.max(18, Math.min(322, t.x + Math.cos(t.ang) * dist));
    const ny = Math.max(18, Math.min(342, t.y + Math.sin(t.ang) * dist));
    const hitWall = this.walls.some((w) => nx + 13 > w.x && nx - 13 < w.x + w.w && ny + 13 > w.y && ny - 13 < w.y + w.h);
    if (!hitWall) {
      t.x = nx;
      t.y = ny;
      SFX.move();
    }
  },

  fire(idx) {
    const t = this.tanks[idx];
    if (this.bullets.filter((b) => b.owner === idx).length >= 2) return;
    SFX.capture();
    this.bullets.push({
      owner: idx,
      x: t.x + Math.cos(t.ang) * 20,
      y: t.y + Math.sin(t.ang) * 20,
      vx: Math.cos(t.ang) * 4.8,
      vy: Math.sin(t.ang) * 4.8,
      bounces: 3
    });
  },

  loop() {
    if (!this.running) return;

    // Smart Bot AI
    if (this.api.mode === 'offline_bot') {
      this.botTick++;
      if (this.botTick % 35 === 0) {
        const dx = this.tanks[0].x - this.tanks[1].x;
        const dy = this.tanks[0].y - this.tanks[1].y;
        this.tanks[1].ang = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.25;
        this.move(1, 12);
        if (this.botTick % 70 === 0) this.fire(1);
      }
    }

    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.x += b.vx;
      b.y += b.vy;

      // Outer border ricochet
      if (b.x < 5 || b.x > 335) { b.vx *= -1; b.bounces--; }
      if (b.y < 5 || b.y > 355) { b.vy *= -1; b.bounces--; }

      // Maze wall ricochet
      for (const w of this.walls) {
        if (b.x > w.x && b.x < w.x + w.w && b.y > w.y && b.y < w.y + w.h) {
          b.vy *= -1;
          b.bounces--;
          break;
        }
      }

      if (b.bounces < 0) {
        this.bullets.splice(i, 1);
        continue;
      }

      // Tank hit check
      for (let tIdx = 0; tIdx < 2; tIdx++) {
        if (tIdx === b.owner) continue;
        const tk = this.tanks[tIdx];
        if (Math.hypot(b.x - tk.x, b.y - tk.y) < 17) {
          SFX.goal();
          Core.spawnParticles(this.particles, tk.x, tk.y, '#fde047', 26);
          tk.hp -= 1;
          this.bullets.splice(i, 1);
          this.updateHUD();
          if (tk.hp <= 0) {
            this.running = false;
            return this.api.onWin(tIdx === 1 ? 'P1 (রাউজান)' : 'P2 (চট্টগ্রাম)');
          }
          break;
        }
      }
    }

    this.draw();
    requestAnimationFrame(() => this.loop());
  },

  draw() {
    const ctx = this.ctx;
    ctx.fillStyle = '#071c15';
    ctx.fillRect(0, 0, 340, 360);

    // Walls
    ctx.fillStyle = '#b45309';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.5;
    this.walls.forEach((w) => {
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeRect(w.x, w.y, w.w, w.h);
    });

    // Tanks
    this.tanks.forEach((t) => {
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.rotate(t.ang);
      ctx.fillStyle = t.color;
      ctx.fillRect(-13, -11, 26, 22);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-13, -11, 26, 22);
      // Turret barrel
      ctx.fillStyle = '#fde047';
      ctx.fillRect(0, -3, 19, 6);
      ctx.restore();
    });

    // Bullets
    ctx.fillStyle = '#fde047';
    this.bullets.forEach((b) => {
      ctx.beginPath();
      ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    Core.updateAndDrawParticles(ctx, this.particles);
  },

  destroy() {
    this.running = false;
  }
};
