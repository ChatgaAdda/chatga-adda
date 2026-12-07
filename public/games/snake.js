window.GameModules = window.GameModules || {};

window.GameModules.snake = {
  init(api) {
    this.api = api;
    api.stage.innerHTML = `
      <div style="background:#334155; padding:14px; border-radius:20px; border:3px solid #64748b; box-shadow:0 10px 25px rgba(0,0,0,0.6);">
        <div style="text-align:center; font-size:11px; font-weight:900; color:#cbd5e1; letter-spacing:2px; margin-bottom:6px;">NOKIA 3310 • CHATGA EDITION</div>
        <canvas id="nokiaCanvas" width="300" height="300" style="background:#9BBC0F; border:4px solid #0f380f; border-radius:6px; display:block;"></canvas>
      </div>
    `;
    this.canvas = document.getElementById('nokiaCanvas');
    this.ctx = this.canvas.getContext('2d');

    api.controls.innerHTML = `
      <div style="display:flex; justify-content:space-between; font-weight:900; font-size:13px; color:#fde047; margin-bottom:8px;">
        <span id="snP1Score">P1 Score: 0</span>
        <span id="snTurnInfo">P1 Playing</span>
        <span id="snP2Score">P2 Score: 0</span>
      </div>
      <div style="display:grid; grid-template-columns:repeat(3, 64px); gap:6px; justify-content:center;">
        <div></div><button class="btn-dark" style="padding:12px; font-size:18px; border-radius:10px;" onclick="GameModules.snake.setDir(0,-1)">⬆️</button><div></div>
        <button class="btn-dark" style="padding:12px; font-size:18px; border-radius:10px;" onclick="GameModules.snake.setDir(-1,0)">⬅️</button>
        <button class="btn-dark" style="padding:12px; font-size:18px; border-radius:10px;" onclick="GameModules.snake.setDir(0,1)">⬇️</button>
        <button class="btn-dark" style="padding:12px; font-size:18px; border-radius:10px;" onclick="GameModules.snake.setDir(1,0)">➡️</button>
      </div>
    `;

    this.grid = 20;
    this.tile = 15;
    this.scores = new Array(0, 0);
    this.curPlayer = 0;
    this.keyHandler = (e) => {
      if (e.key === 'ArrowUp') this.setDir(0, -1);
      if (e.key === 'ArrowDown') this.setDir(0, 1);
      if (e.key === 'ArrowLeft') this.setDir(-1, 0);
      if (e.key === 'ArrowRight') this.setDir(1, 0);
    };
    window.addEventListener('keydown', this.keyHandler);
    this.startRound(0);
  },
    startRound(pIdx) {
    this.curPlayer = pIdx;
    this.snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
    this.dir = { x: 1, y: 0 };
    this.nextDir = { x: 1, y: 0 };
    this.spawnFood();
    this.api.setTurn(`P${pIdx + 1} Turn`, pIdx === 0 ? '#15803d' : '#dc2626');
    const infoEl = document.getElementById('snTurnInfo');
    if (infoEl) infoEl.innerText = `P${pIdx + 1} Playing`;
    clearInterval(this.timer);
    this.draw();
    this.timer = setInterval(() => this.tick(), 145);
  },

  spawnFood() {
    this.food = { x: Math.floor(Math.random() * this.grid), y: Math.floor(Math.random() * this.grid) };
  },

  setDir(dx, dy) {
    if (this.dir.x + dx === 0 && this.dir.y + dy === 0) return;
    SFX.click();
    this.nextDir = { x: dx, y: dy };
  },

  tick() {
    this.dir = this.nextDir;
    const head = { x: this.snake[0].x + this.dir.x, y: this.snake[0].y + this.dir.y };

    if (head.x < 0 || head.x >= this.grid || head.y < 0 || head.y >= this.grid ||
        this.snake.some((s) => s.x === head.x && s.y === head.y)) {
      SFX.capture();
      clearInterval(this.timer);
      if (this.curPlayer === 0) {
        if (this.api.mode === 'offline_bot') {
          this.scores[1] = Math.max(10, this.scores[0] + (Math.random() > 0.5 ? 10 : -10));
          document.getElementById('snP2Score').innerText = `Bot Score: ${this.scores[1]}`;
          return this.finishBattle();
        }
        Core.toast('🐍 P1 আউট! এবার P2-এর পালা!');
        setTimeout(() => this.startRound(1), 1100);
      } else {
        this.finishBattle();
      }
      return;
    }

    this.snake.unshift(head);
    if (head.x === this.food.x && head.y === this.food.y) {
      SFX.coin();
      this.scores[this.curPlayer] += 10;
      document.getElementById(`snP${this.curPlayer + 1}Score`).innerText = `P${this.curPlayer + 1} Score: ${this.scores[this.curPlayer]}`;
      this.api.syncMove({ scores: this.scores });
      this.spawnFood();
    } else {
      this.snake.pop();
    }
    this.draw();
  },

  onRemoteState(st) {
    if (st && st.scores) {
      this.scores = st.scores;
      document.getElementById('snP1Score').innerText = `P1 Score: ${this.scores[0]}`;
      document.getElementById('snP2Score').innerText = `P2 Score: ${this.scores[1]}`;
    }
  },

  finishBattle() {
    const winLabel = this.scores[0] >= this.scores[1] ? 'P1 (রাউজান)' : 'P2 (চট্টগ্রাম)';
    this.api.onWin(winLabel);
  },

  draw() {
    const ctx = this.ctx;
    ctx.fillStyle = '#9BBC0F';
    ctx.fillRect(0, 0, 300, 300);

    ctx.strokeStyle = 'rgba(15, 56, 15, 0.12)';
    for (let i = 0; i <= 300; i += this.tile) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 300); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(300, i); ctx.stroke();
    }

    ctx.fillStyle = '#0f380f';
    ctx.fillRect(this.food.x * this.tile + 2, this.food.y * this.tile + 2, this.tile - 4, this.tile - 4);

    this.snake.forEach((seg, i) => {
      ctx.fillStyle = i === 0 ? '#0f380f' : '#306230';
      ctx.fillRect(seg.x * this.tile + 1, seg.y * this.tile + 1, this.tile - 2, this.tile - 2);
    });
  },

  destroy() {
    clearInterval(this.timer);
    window.removeEventListener('keydown', this.keyHandler);
  }
};
