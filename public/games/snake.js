window.GameModules = window.GameModules || {};

window.GameModules.snake = {
  init(api) {
    this.api = api;
    const is2P = api.mode === 'offline_p2';
    api.controls.innerHTML = '';
    api.stage.innerHTML = `
      <div style="width:100%; max-width:340px; margin:0 auto; text-align:center;">
        <select id="snRuleMode" onchange="GameModules.snake.setupLevel(1)" style="width:100%; margin-bottom:6px; background:#0f172a; color:#fde047; border:1px solid #f59e0b; padding:5px; border-radius:8px; font-size:11.5px; font-weight:800;">
          <option value="campaign" ${!is2P ? 'selected' : ''}>🏆 Nokia 1100 Campaign (15 Levels)</option>
          <option value="endless">♾️ Classic Endless Mode</option>
          <option value="box">🌀 Box-Through (No Wall Death)</option>
          <option value="poison">☠️ Poison & Bonus Fruit Mode</option>
          <option value="duel" ${is2P ? 'selected' : ''}>⚔️ 2-Player Tabletop Duel</option>
        </select>
        <div id="snTopPad" style="display:${is2P ? 'block' : 'none'}; transform:rotate(180deg); margin-bottom:6px; background:#0f172a; padding:5px; border-radius:12px; border:1px solid #ef4444;">
          <div style="font-size:10.5px; font-weight:800; color:#fca5a5;">🔴 P2 Score: <span id="snS1">0</span></div>
          <div style="display:grid; grid-template-columns:repeat(3, 48px); gap:4px; justify-content:center;">
            <div></div><button class="btn-dark" style="padding:6px;" ontouchstart="GameModules.snake.dir(1,0,-1)" onclick="GameModules.snake.dir(1,0,-1)">⬆️</button><div></div>
            <button class="btn-dark" style="padding:6px;" ontouchstart="GameModules.snake.dir(1,-1,0)" onclick="GameModules.snake.dir(1,-1,0)">⬅️</button>
            <button class="btn-dark" style="padding:6px;" ontouchstart="GameModules.snake.dir(1,0,1)" onclick="GameModules.snake.dir(1,0,1)">⬇️</button>
            <button class="btn-dark" style="padding:6px;" ontouchstart="GameModules.snake.dir(1,1,0)" onclick="GameModules.snake.dir(1,1,0)">➡️</button>
          </div>
        </div>
        <div style="background:#334155; padding:6px; border-radius:12px; border:2px solid #64748b;">
          <canvas id="nokiaCanvas" width="260" height="260" style="background:#9BBC0F; border:3px solid #0f380f; display:block; margin:0 auto;"></canvas>
        </div>
        <div style="margin-top:6px; background:#0f172a; padding:5px; border-radius:12px; border:1px solid #22c55e;">
          <div style="font-size:10.5px; font-weight:800; color:#86efac;">🟢 P1 Score: <span id="snS0">0</span> • <span id="snLvlTxt">Level 1/15</span></div>
          <div style="display:grid; grid-template-columns:repeat(3, 52px); gap:4px; justify-content:center;">
            <div></div><button class="btn-dark" style="padding:8px;" ontouchstart="GameModules.snake.dir(0,0,-1)" onclick="GameModules.snake.dir(0,0,-1)">⬆️</button><div></div>
            <button class="btn-dark" style="padding:8px;" ontouchstart="GameModules.snake.dir(0,-1,0)" onclick="GameModules.snake.dir(0,-1,0)">⬅️</button>
            <button class="btn-dark" style="padding:8px;" ontouchstart="GameModules.snake.dir(0,0,1)" onclick="GameModules.snake.dir(0,0,1)">⬇️</button>
            <button class="btn-dark" style="padding:8px;" ontouchstart="GameModules.snake.dir(0,1,0)" onclick="GameModules.snake.dir(0,1,0)">➡️</button>
          </div>
        </div>
      </div>
    `;
    this.canvas = document.getElementById('nokiaCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.grid = 20;
    this.tile = 13;
    this.setupLevel(api.startLevel || 1);
  },

  setupLevel(lvl) {
    clearInterval(this.timer);
    this.level = Math.min(15, Math.max(1, lvl));
    this.rule = document.getElementById('snRuleMode').value;
    document.getElementById('snTopPad').style.display = this.rule === 'duel' ? 'block' : 'none';
    this.snakes = [
      { body: [{x:5,y:15},{x:4,y:15},{x:3,y:15}], d: {x:1,y:0}, nd: {x:1,y:0}, score: 0, alive: true },
      { body: [{x:14,y:4},{x:15,y:4},{x:16,y:4}], d: {x:-1,y:0}, nd: {x:-1,y:0}, score: 0, alive: this.rule === 'duel' }
    ];
    this.walls = [];
    if (this.rule === 'campaign' && this.level >= 2) {
      for (let i = 5; i < 15; i++) this.walls.push({ x: i, y: 9 });
    }
    this.food = { x: 10, y: 5 };
    this.poison = this.rule === 'poison' ? { x: 12, y: 12 } : null;
    this.target = 40 + this.level * 20;
    document.getElementById('snLvlTxt').innerText = this.rule === 'campaign' ? `Lvl ${this.level}/15 (${this.target}pts)` : this.rule.toUpperCase();
    this.api.setTurn(`P1: 0`, '#15803d');
    this.draw();
    const spd = Math.max(85, 175 - this.level * 5);
    this.timer = setInterval(() => this.tick(), spd);
  },

  dir(pIdx, dx, dy) {
    const s = this.snakes[pIdx];
    if (!s || !s.alive || window.isGamePaused) return;
    if (s.d.x + dx === 0 && s.d.y + dy === 0) return;
    SFX.click();
    s.nd = { x: dx, y: dy };
  },

  tick() {
    if (window.isGamePaused) return;
    const count = this.rule === 'duel' ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const s = this.snakes[i];
      if (!s.alive) continue;
      s.d = s.nd;
      let hx = s.body[0].x + s.d.x;
      let hy = s.body[0].y + s.d.y;

      if (this.rule === 'box') {
        hx = (hx + this.grid) % this.grid;
        hy = (hy + this.grid) % this.grid;
      }

      const hitWall = hx < 0 || hx >= this.grid || hy < 0 || hy >= this.grid || this.walls.some((w) => w.x === hx && w.y === hy);
      const hitSelf = s.body.some((seg) => seg.x === hx && seg.y === hy);
      const hitOther = this.rule === 'duel' && this.snakes[1 - i].body.some((seg) => seg.x === hx && seg.y === hy);
      const hitPoison = this.poison && this.poison.x === hx && this.poison.y === hy;

      if (hitWall || hitSelf || hitOther || hitPoison) {
        SFX.capture();
        clearInterval(this.timer);
        if (this.rule === 'duel') return this.api.onWin(i === 0 ? 'P2 (রাঙ্গুনিয়া)' : 'P1 (রাউজান)');
        Core.toast('🐍 আউট! আবার শুরু হচ্ছে...');
        return this.setupLevel(this.level);
      }

      s.body.unshift({ x: hx, y: hy });
      if (hx === this.food.x && hy === this.food.y) {
        SFX.coin();
        s.score += 10;
        document.getElementById('snS' + i).innerText = s.score;
        this.api.setTurn(`P1: ${this.snakes[0].score}`, '#15803d');
        this.food = { x: Math.floor(Math.random() * this.grid), y: Math.floor(Math.random() * this.grid) };
        if (this.rule === 'poison') this.poison = { x: Math.floor(Math.random() * this.grid), y: Math.floor(Math.random() * this.grid) };
        if (this.rule === 'campaign' && s.score >= this.target) {
          SFX.goal();
          if (this.level < 15) {
            this.api.unlockLevel(this.level + 1);
            Core.toast(`🎉 Level ${this.level} Cleared!`);
            return this.setupLevel(this.level + 1);
          } else {
            clearInterval(this.timer);
            return this.api.onWin('P1 (Snake Master - 15 Levels!)');
          }
        }
      } else {
        s.body.pop();
      }
    }
    this.draw();
  },

  draw() {
    const ctx = this.ctx;
    ctx.fillStyle = '#9BBC0F'; ctx.fillRect(0, 0, 260, 260);
    ctx.fillStyle = '#0f380f';
    this.walls.forEach((w) => ctx.fillRect(w.x * this.tile, w.y * this.tile, this.tile, this.tile));
    ctx.fillRect(this.food.x * this.tile + 2, this.food.y * this.tile + 2, this.tile - 4, this.tile - 4);
    if (this.poison) {
      ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 2;
      ctx.strokeRect(this.poison.x * this.tile + 2, this.poison.y * this.tile + 2, this.tile - 4, this.tile - 4);
    }
    this.snakes.forEach((s, idx) => {
      if (!s.alive) return;
      s.body.forEach((seg, k) => {
        ctx.fillStyle = idx === 0 ? (k === 0 ? '#0f380f' : '#306230') : '#7f1d1d';
        ctx.fillRect(seg.x * this.tile + 1, seg.y * this.tile + 1, this.tile - 2, this.tile - 2);
      });
    });
  },
  destroy() { clearInterval(this.timer); }
};
