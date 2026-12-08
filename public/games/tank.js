window.GameModules = window.GameModules || {};

window.GameModules.tank = {
  init(api) {
    this.api = api;
    const is2P = api.mode === 'offline_p2';
    api.controls.innerHTML = '';
    api.stage.innerHTML =
      '<div style="width:100%; max-width:356px; margin:0 auto;">' +
        '<div style="display:flex; gap:6px; margin-bottom:5px;">' +
          '<select id="tkArenaSel" onchange="GameModules.tank.setupLevel(this.value)" style="flex:1; background:#0f172a; color:#fde047; border:1.5px solid #f59e0b; padding:5px; border-radius:8px; font-size:11px; font-weight:800;">' +
            '<option value="1">🏜️ Arena 1: Open Desert</option>' +
            '<option value="2">🧱 Arena 2: Brick Maze</option>' +
            '<option value="3">🪞 Arena 3: Mirror Ricochet</option>' +
            '<option value="4">⚙️ Arena 4: Moving Barriers</option>' +
            '<option value="5">🏰 Arena 5: Boss Fortress</option>' +
          '</select>' +
          '<select id="tkRuleSel" onchange="GameModules.tank.setupLevel()" style="flex:1; background:#0f172a; color:#6ee7b7; border:1.5px solid #10b981; padding:5px; border-radius:8px; font-size:11px; font-weight:800;">' +
            '<option value="hp5">❤️ 5-Life Deathmatch</option>' +
            '<option value="onehit">💀 1-Hit Kill</option>' +
            '<option value="flag">🚩 Capture Center Flag</option>' +
          '</select>' +
        '</div>' +
        '<div style="display:' + (is2P ? 'flex' : 'none') + '; transform:rotate(180deg); background:rgba(239,68,68,0.22); border:1.5px solid #ef4444; border-radius:14px; padding:7px; margin-bottom:6px; gap:10px; align-items:center;">' +
          '<button class="pad-btn" style="flex:1; height:48px;" ontouchstart="GameModules.tank.rot(1,-0.35)" onclick="GameModules.tank.rot(1,-0.35)">↺</button>' +
          '<button class="pad-btn" style="flex:1; height:48px;" ontouchstart="GameModules.tank.move(1,16)" onclick="GameModules.tank.move(1,16)">▲</button>' +
          '<button class="pad-btn" style="flex:1; height:48px;" ontouchstart="GameModules.tank.rot(1,0.35)" onclick="GameModules.tank.rot(1,0.35)">↻</button>' +
          '<button class="fire-btn" style="padding:12px 18px; border-radius:12px; font-size:15px;" ontouchstart="GameModules.tank.fire(1)" onclick="GameModules.tank.fire(1)">🔥 FIRE</button>' +
        '</div>' +
        '<canvas id="tankCanvas" width="340" height="270" style="width:100%; display:block; border:3px solid #f59e0b; border-radius:14px;"></canvas>' +
        '<div style="background:rgba(34,197,94,0.22); border:1.5px solid #22c55e; border-radius:14px; padding:8px; margin-top:6px; display:flex; gap:10px; align-items:center;">' +
          '<button class="pad-btn" style="flex:1; height:52px;" ontouchstart="GameModules.tank.rot(0,-0.35)" onclick="GameModules.tank.rot(0,-0.35)">↺</button>' +
          '<button class="pad-btn" style="flex:1; height:52px;" ontouchstart="GameModules.tank.move(0,16)" onclick="GameModules.tank.move(0,16)">▲</button>' +
          '<button class="pad-btn" style="flex:1; height:52px;" ontouchstart="GameModules.tank.rot(0,0.35)" onclick="GameModules.tank.rot(0,0.35)">↻</button>' +
          '<button class="fire-btn" style="padding:14px 20px; border-radius:14px; font-size:16px;" ontouchstart="GameModules.tank.fire(0)" onclick="GameModules.tank.fire(0)">🔥 FIRE</button>' +
        '</div>' +
      '</div>';

    this.canvas = document.getElementById('tankCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.setupLevel(api.startLevel || 1);
    this.running = true;
    this.loop();
  },


  setupLevel(lvl) {
    if (lvl) {
      this.arena = Number(lvl);
      document.getElementById('tkArenaSel').value = String(this.arena);
    }
    this.rule = document.getElementById('tkRuleSel').value;
    const startHp = this.rule === 'onehit' ? 1 : 5;
    this.tanks = [
      { x: 50, y: 235, ang: -Math.PI / 2, color: '#22c55e', hp: startHp },
      { x: 290, y: 35, ang: Math.PI / 2, color: '#ef4444', hp: startHp }
    ];
    this.walls = this.arena === 1 ? [] : [
      { x: 75, y: 70, w: 65, h: 14, vx: 0 },
      { x: 200, y: 70, w: 65, h: 14, vx: 0 },
      { x: 135, y: 128, w: 70, h: 14, vx: this.arena >= 4 ? 1.5 : 0 },
      { x: 75, y: 186, w: 65, h: 14, vx: 0 },
      { x: 200, y: 186, w: 65, h: 14, vx: 0 }
    ];
    this.bullets = [];
    this.particles = [];
    this.botTick = 0;
    this.updateHUD();
  },

  updateHUD() {
    this.api.setTurn('Arena ' + this.arena, '#991b1b');
    if (this.api.updateScore) {
      this.api.updateScore(this.tanks[0].hp, this.tanks[1].hp, 'P1 ❤️' + this.tanks[0].hp + ' | P2 ❤️' + this.tanks[1].hp);
    }
  },

  rot(i, d) {
    if (!window.isGamePaused) {
      SFX.click();
      this.tanks[i].ang += d;
    }
  },

  move(i, d) {
    if (window.isGamePaused) return;
    const t = this.tanks[i];
    const nx = Math.max(18, Math.min(322, t.x + Math.cos(t.ang) * d));
    const ny = Math.max(18, Math.min(252, t.y + Math.sin(t.ang) * d));
    const hitWall = this.walls.some((w) => nx + 13 > w.x && nx - 13 < w.x + w.w && ny + 13 > w.y && ny - 13 < w.y + w.h);
    if (!hitWall) {
      t.x = nx;
      t.y = ny;
      SFX.move();
    }
  },

  fire(i) {
    if (window.isGamePaused) return;
    const t = this.tanks[i];
    if (this.bullets.filter((b) => b.owner === i).length >= 2) return;
    SFX.capture();
    this.bullets.push({
      owner: i,
      x: t.x + Math.cos(t.ang) * 18,
      y: t.y + Math.sin(t.ang) * 18,
      vx: Math.cos(t.ang) * 4.6,
      vy: Math.sin(t.ang) * 4.6,
      b: this.arena === 3 ? 5 : 3
    });
  },


  loop() {
    if (!this.running) return;
    if (!window.isGamePaused) {
      this.walls.forEach((w) => {
        if (w.vx) {
          w.x += w.vx;
          if (w.x < 30 || w.x + w.w > 310) w.vx *= -1;
        }
      });

      if (this.api.mode !== 'offline_p2' && ++this.botTick % 35 === 0) {
        this.tanks[1].ang = Math.atan2(this.tanks[0].y - this.tanks[1].y, this.tanks[0].x - this.tanks[1].x);
        this.move(1, 10);
        if (this.botTick % 70 === 0) this.fire(1);
      }

      if (this.rule === 'flag') {
        for (let ti = 0; ti < 2; ti++) {
          if (Math.hypot(this.tanks[ti].x - 170, this.tanks[ti].y - 135) < 20) {
            this.running = false;
            return this.api.onWin(ti === 0 ? 'P1 (রাউজান - Flag Captured!)' : 'P2 (রাঙ্গুনিয়া - Flag Captured!)');
          }
        }
      }

      for (let i = this.bullets.length - 1; i >= 0; i--) {
        const b = this.bullets[i];
        b.x += b.vx;
        b.y += b.vy;
        if (b.x < 5 || b.x > 335) { b.vx *= -1; b.b--; }
        if (b.y < 5 || b.y > 265) { b.vy *= -1; b.b--; }
        for (const w of this.walls) {
          if (b.x > w.x && b.x < w.x + w.w && b.y > w.y && b.y < w.y + w.h) {
            b.vy *= -1;
            b.b--;
            break;
          }
        }
        if (b.b < 0) {
          this.bullets.splice(i, 1);
          continue;
        }
        for (let ti = 0; ti < 2; ti++) {
          if (ti === b.owner) continue;
          const tk = this.tanks[ti];
          if (Math.hypot(b.x - tk.x, b.y - tk.y) < 16) {
            SFX.goal();
            Core.spawnParticles(this.particles, tk.x, tk.y, '#fde047', 22);
            tk.hp--;
            this.bullets.splice(i, 1);
            this.updateHUD();
            if (tk.hp <= 0) {
              this.running = false;
              return this.api.onWin(ti === 1 ? 'P1 (রাউজান)' : 'P2 (রাঙ্গুনিয়া)');
            }
          }
        }
      }
    }

    const ctx = this.ctx;
    ctx.fillStyle = this.arena === 1 ? '#451a03' : '#071c15';
    ctx.fillRect(0, 0, 340, 270);

    if (this.rule === 'flag') {
      ctx.font = '24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🚩', 170, 143);
    }

    ctx.fillStyle = this.arena === 3 ? '#38bdf8' : '#b45309';
    this.walls.forEach((w) => ctx.fillRect(w.x, w.y, w.w, w.h));

    this.tanks.forEach((t) => {
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.rotate(t.ang);
      ctx.fillStyle = t.color;
      ctx.fillRect(-13, -11, 26, 22);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(0, -3, 18, 6);
      ctx.restore();
    });

    ctx.fillStyle = '#fde047';
    this.bullets.forEach((b) => {
      ctx.beginPath();
      ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    Core.updateAndDrawParticles(ctx, this.particles);
    requestAnimationFrame(() => this.loop());
  },

  destroy() {
    this.running = false;
  }
};


