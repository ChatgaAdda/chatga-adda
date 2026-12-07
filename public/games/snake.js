window.GameModules = window.GameModules || {};

window.GameModules.snake = {
  init(api) {
    this.api = api;
    api.controls.innerHTML = '';
    api.stage.innerHTML = `
      <div style="width:100%; max-width:340px; margin:0 auto; text-align:center;">
        <div style="transform:rotate(180deg); margin-bottom:8px; background:#0f172a; padding:6px; border-radius:14px; border:1px solid #ef4444;">
          <div style="font-size:11px; font-weight:800; color:#fca5a5; margin-bottom:4px;">🔴 P2 (রাঙ্গুনিয়া): <span id="snS1">0</span></div>
          <div style="display:grid; grid-template-columns:repeat(3, 52px); gap:4px; justify-content:center;">
            <div></div><button class="btn-dark" style="padding:8px; font-size:16px;" ontouchstart="GameModules.snake.dir(1,0,-1)" onclick="GameModules.snake.dir(1,0,-1)">⬆️</button><div></div>
            <button class="btn-dark" style="padding:8px; font-size:16px;" ontouchstart="GameModules.snake.dir(1,-1,0)" onclick="GameModules.snake.dir(1,-1,0)">⬅️</button>
            <button class="btn-dark" style="padding:8px; font-size:16px;" ontouchstart="GameModules.snake.dir(1,0,1)" onclick="GameModules.snake.dir(1,0,1)">⬇️</button>
            <button class="btn-dark" style="padding:8px; font-size:16px;" ontouchstart="GameModules.snake.dir(1,1,0)" onclick="GameModules.snake.dir(1,1,0)">➡️</button>
          </div>
        </div>
        <div style="background:#334155; padding:8px; border-radius:14px; border:2px solid #64748b;">
          <canvas id="nokiaCanvas" width="280" height="280" style="background:#9BBC0F; border:3px solid #0f380f; display:block; margin:0 auto;"></canvas>
        </div>
        <div style="margin-top:8px; background:#0f172a; padding:6px; border-radius:14px; border:1px solid #22c55e;">
          <div style="font-size:11px; font-weight:800; color:#86efac; margin-bottom:4px;">🟢 P1 (রাউজান): <span id="snS0">0</span></div>
          <div style="display:grid; grid-template-columns:repeat(3, 52px); gap:4px; justify-content:center;">
            <div></div><button class="btn-dark" style="padding:8px; font-size:16px;" ontouchstart="GameModules.snake.dir(0,0,-1)" onclick="GameModules.snake.dir(0,0,-1)">⬆️</button><div></div>
            <button class="btn-dark" style="padding:8px; font-size:16px;" ontouchstart="GameModules.snake.dir(0,-1,0)" onclick="GameModules.snake.dir(0,-1,0)">⬅️</button>
            <button class="btn-dark" style="padding:8px; font-size:16px;" ontouchstart="GameModules.snake.dir(0,0,1)" onclick="GameModules.snake.dir(0,0,1)">⬇️</button>
            <button class="btn-dark" style="padding:8px; font-size:16px;" ontouchstart="GameModules.snake.dir(0,1,0)" onclick="GameModules.snake.dir(0,1,0)">➡️</button>
          </div>
        </div>
      </div>
    `;
        this.canvas = document.getElementById('nokiaCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.grid = 20;
    this.tile = 14;
    this.snakes = [
      { body: [{x:5,y:15},{x:4,y:15},{x:3,y:15}], d: {x:1,y:0}, nd: {x:1,y:0}, score: 0, alive: true },
      { body: [{x:14,y:4},{x:15,y:4},{x:16,y:4}], d: {x:-1,y:0}, nd: {x:-1,y:0}, score: 0, alive: true }
    ];
    this.food = { x: 10, y: 10 };
    this.api.setTurn('Dual Battle!', '#15803d');
    this.draw();
    this.timer = setInterval(() => this.tick(), 170);
  },

  dir(pIdx, dx, dy) {
    const s = this.snakes[pIdx];
    if (!s || !s.alive) return;
    if (s.d.x + dx === 0 && s.d.y + dy === 0) return;
    SFX.click();
    s.nd = { x: dx, y: dy };
  },

  tick() {
    if (this.api.mode === 'offline_bot' && this.snakes[1].alive) {
      const b = this.snakes[1], h = b.body[0];
      if (h.x < this.food.x && b.d.x !== -1) b.nd = {x:1,y:0};
      else if (h.x > this.food.x && b.d.x !== 1) b.nd = {x:-1,y:0};
      else if (h.y < this.food.y && b.d.y !== -1) b.nd = {x:0,y:1};
      else if (h.y > this.food.y && b.d.y !== 1) b.nd = {x:0,y:-1};
    }

    for (let i = 0; i < 2; i++) {
      const s = this.snakes[i];
      if (!s.alive) continue;
      s.d = s.nd;
      const head = { x: s.body[0].x + s.d.x, y: s.body[0].y + s.d.y };
      const hitSelf = s.body.some((seg) => seg.x === head.x && seg.y === head.y);
      const hitOther = this.snakes[1 - i].body.some((seg) => seg.x === head.x && seg.y === head.y);

      if (head.x < 0 || head.x >= this.grid || head.y < 0 || head.y >= this.grid || hitSelf || hitOther) {
        s.alive = false;
        SFX.capture();
        clearInterval(this.timer);
        const win = i === 0 ? 'P2 (রাঙ্গুনিয়া)' : 'P1 (রাউজান)';
        return this.api.onWin(win);
      }

      s.body.unshift(head);
      if (head.x === this.food.x && head.y === this.food.y) {
        SFX.coin();
        s.score += 10;
        document.getElementById('snS' + i).innerText = s.score;
        this.food = { x: Math.floor(Math.random() * this.grid), y: Math.floor(Math.random() * this.grid) };
      } else {
        s.body.pop();
      }
    }
    this.draw();
  },

  onRemoteState() {},

  draw() {
    const ctx = this.ctx;
    ctx.fillStyle = '#9BBC0F';
    ctx.fillRect(0, 0, 280, 280);
    ctx.fillStyle = '#0f380f';
    ctx.fillRect(this.food.x * this.tile + 2, this.food.y * this.tile + 2, this.tile - 4, this.tile - 4);

    this.snakes.forEach((s, pIdx) => {
      s.body.forEach((seg, idx) => {
        ctx.fillStyle = pIdx === 0 ? (idx === 0 ? '#0f380f' : '#306230') : (idx === 0 ? '#7f1d1d' : '#991b1b');
        ctx.fillRect(seg.x * this.tile + 1, seg.y * this.tile + 1, this.tile - 2, this.tile - 2);
      });
    });
  },

  destroy() {
    clearInterval(this.timer);
  }
};
