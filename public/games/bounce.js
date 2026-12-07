window.GameModules = window.GameModules || {};

window.GameModules.bounce = {
  init(api) {
    this.api = api;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 340;
    this.canvas.height = 300;
    this.ctx = this.canvas.getContext('2d');
    api.stage.appendChild(this.canvas);

    api.controls.innerHTML = `
      <div style="display:flex; justify-content:space-between; font-size:12px; font-weight:800; color:#fde047; margin-bottom:8px;">
        <span id="bnInfo">Level 1 • Rings: 0/3</span>
        <span id="bnPlayer">P1 (রাউজান)</span>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr 1.3fr; gap:8px;">
        <button class="btn-dark" style="padding:14px; font-size:18px; border-radius:12px;" ontouchstart="GameModules.bounce.keys.left=true" ontouchend="GameModules.bounce.keys.left=false" onmousedown="GameModules.bounce.keys.left=true" onmouseup="GameModules.bounce.keys.left=false">⬅️</button>
        <button class="btn-dark" style="padding:14px; font-size:18px; border-radius:12px;" ontouchstart="GameModules.bounce.keys.right=true" ontouchend="GameModules.bounce.keys.right=false" onmousedown="GameModules.bounce.keys.right=true" onmouseup="GameModules.bounce.keys.right=false">➡️</button>
        <button class="btn-gold" style="padding:14px; font-size:16px; border-radius:12px; border:none; font-weight:900;" ontouchstart="GameModules.bounce.jump()" onclick="GameModules.bounce.jump()">⬆️ JUMP</button>
      </div>
    `;

    this.keys = { left: false, right: false };
    this.levels = [
      {
        plats: [{x:0,y:270,w:340,h:30},{x:70,y:210,w:90,h:16},{x:200,y:155,w:100,h:16},{x:40,y:105,w:95,h:16}],
        rings: [{x:115,y:185,got:false},{x:250,y:130,got:false},{x:85,y:80,got:false}],
        spikes: [{x:165,y:254,w:24,h:16}],
        door: {x:300,y:226,w:28,h:44}
      },
      {
        plats: [{x:0,y:270,w:120,h:30},{x:190,y:270,w:150,h:30},{x:110,y:205,w:80,h:16},{x:220,y:145,w:90,h:16},{x:30,y:125,w:110,h:16}],
        rings: [{x:150,y:180,got:false},{x:265,y:120,got:false},{x:80,y:100,got:false}],
        spikes: [{x:120,y:284,w:70,h:16},{x:230,y:254,w:24,h:16}],
        door: {x:300,y:226,w:28,h:44}
      },
      {
        plats: [{x:0,y:270,w:340,h:30},{x:40,y:210,w:70,h:16},{x:150,y:175,w:70,h:16},{x:250,y:135,w:75,h:16},{x:110,y:90,w:90,h:16}],
        rings: [{x:75,y:185,got:false},{x:285,y:110,got:false},{x:155,y:65,got:false}],
        spikes: [{x:115,y:254,w:26,h:16},{x:215,y:254,w:26,h:16}],
        door: {x:302,y:226,w:28,h:44}
      }
    ];

    this.curPlayer = 0;
    this.scores = new Array(0, 0);
    this.keyDown = (e) => {
      if (e.key === 'ArrowLeft') this.keys.left = true;
      if (e.key === 'ArrowRight') this.keys.right = true;
      if (e.key === 'ArrowUp' || e.key === ' ') this.jump();
    };
    this.keyUp = (e) => {
      if (e.key === 'ArrowLeft') this.keys.left = false;
      if (e.key === 'ArrowRight') this.keys.right = false;
    };
    window.addEventListener('keydown', this.keyDown);
    window.addEventListener('keyup', this.keyUp);

    this.startPlayer(0);
    this.running = true;
    this.loop();
  },
    startPlayer(pIdx) {
    this.curPlayer = pIdx;
    this.lvlIdx = 0;
    this.loadLevel(0);
    const pEl = document.getElementById('bnPlayer');
    if (pEl) pEl.innerText = pIdx === 0 ? 'P1 (রাউজান)' : 'P2 (রাঙ্গুনিয়া)';
    this.api.setTurn(`P1: ${this.scores[0]} | P2: ${this.scores[1]}`, pIdx === 0 ? '#dc2626' : '#16a34a');
  },

  loadLevel(idx) {
    this.lvlIdx = idx;
    const src = this.levels[idx];
    this.curLvl = {
      plats: src.plats,
      rings: src.rings.map((r) => ({ x: r.x, y: r.y, got: false })),
      spikes: src.spikes,
      door: src.door
    };
    this.ball = { x: 26, y: 240, vx: 0, vy: 0, r: 12, grounded: false };
    this.updateHUD();
  },

  updateHUD() {
    const got = this.curLvl.rings.filter((r) => r.got).length;
    const info = document.getElementById('bnInfo');
    if (info) info.innerText = `Level ${this.lvlIdx + 1}/3 • Rings: ${got}/${this.curLvl.rings.length}`;
  },

  jump() {
    if (this.ball && this.ball.grounded) {
      SFX.move();
      this.ball.vy = -8.4;
      this.ball.grounded = false;
    }
  },

  finishPlayerTurn() {
    if (this.curPlayer === 0) {
      if (this.api.mode === 'offline_bot') {
        this.scores[1] = 250 + Math.floor(Math.random() * 150);
        this.running = false;
        return this.api.onWin(this.scores[0] >= this.scores[1] ? 'P1 (রাউজান)' : 'Smart Bot');
      }
      Core.toast('🔴 P1 শেষ! এবার P2 (রাঙ্গুনিয়া)-এর পালা!');
      this.startPlayer(1);
    } else {
      this.running = false;
      const win = this.scores[0] >= this.scores[1] ? 'P1 (রাউজান)' : 'P2 (রাঙ্গুনিয়া)';
      this.api.onWin(win);
    }
  },

  loop() {
    if (!this.running) return;
    const b = this.ball;
    if (this.keys.left) b.vx = -3.4;
    else if (this.keys.right) b.vx = 3.4;
    else b.vx *= 0.8;

    b.vy += 0.42;
    b.x += b.vx;
    b.y += b.vy;
    b.x = Math.max(b.r, Math.min(340 - b.r, b.x));
    b.grounded = false;

    for (const p of this.curLvl.plats) {
      if (b.x + b.r > p.x && b.x - b.r < p.x + p.w && b.y + b.r >= p.y && b.y - b.r <= p.y + p.h && b.vy >= 0) {
        b.y = p.y - b.r;
        b.vy = 0;
        b.grounded = true;
      }
    }

    for (const sp of this.curLvl.spikes) {
      if (b.x + b.r - 3 > sp.x && b.x - b.r + 3 < sp.x + sp.w && b.y + b.r > sp.y) {
        SFX.capture();
        Core.toast('💥 কাঁটায় লেগে বল ফেটে গেছে!');
        this.finishPlayerTurn();
        return;
      }
    }

    for (const r of this.curLvl.rings) {
      if (!r.got && Math.hypot(b.x - r.x, b.y - r.y) < 22) {
        r.got = true;
        SFX.coin();
        this.scores[this.curPlayer] += 50;
        this.api.setTurn(`P1: ${this.scores[0]} | P2: ${this.scores[1]}`, '#b45309');
        this.updateHUD();
      }
    }

    const allGot = this.curLvl.rings.every((r) => r.got);
    const d = this.curLvl.door;
    if (allGot && b.x > d.x && b.x < d.x + d.w && b.y > d.y) {
      SFX.goal();
      this.scores[this.curPlayer] += 100;
      if (this.lvlIdx + 1 < this.levels.length) {
        Core.toast(`🎉 Level ${this.lvlIdx + 1} সম্পন্ন!`);
        this.loadLevel(this.lvlIdx + 1);
      } else {
        this.finishPlayerTurn();
        return;
      }
    }

    this.draw();
    requestAnimationFrame(() => this.loop());
  },

  draw() {
    const ctx = this.ctx;
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(0, 0, 340, 300);

    // Brick Platforms
    ctx.fillStyle = '#b91c1c';
    ctx.strokeStyle = '#fef2f2';
    ctx.lineWidth = 1;
    this.curLvl.plats.forEach((p) => {
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.strokeRect(p.x, p.y, p.w, p.h);
    });

    // Spikes
    ctx.fillStyle = '#0f172a';
    this.curLvl.spikes.forEach((sp) => {
      ctx.beginPath();
      ctx.moveTo(sp.x, sp.y + sp.h);
      ctx.lineTo(sp.x + sp.w / 2, sp.y);
      ctx.lineTo(sp.x + sp.w, sp.y + sp.h);
      ctx.fill();
    });

    // Golden Rings
    this.curLvl.rings.forEach((r) => {
      if (r.got) return;
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, 7, 15, 0, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Exit Door
    const allGot = this.curLvl.rings.every((r) => r.got);
    const d = this.curLvl.door;
    ctx.fillStyle = allGot ? '#16a34a' : '#64748b';
    ctx.fillRect(d.x, d.y, d.w, d.h);

    // Classic Red Nokia Ball
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(this.ball.x, this.ball.y, this.ball.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.arc(this.ball.x - 4, this.ball.y - 4, 3.5, 0, Math.PI * 2);
    ctx.fill();
  },

  destroy() {
    this.running = false;
    window.removeEventListener('keydown', this.keyDown);
    window.removeEventListener('keyup', this.keyUp);
  }
};
