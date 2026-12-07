window.GameModules = window.GameModules || {};

window.GameModules.carrom = {
  init(api) {
    this.api = api;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 340;
    this.canvas.height = 340;
    this.ctx = this.canvas.getContext('2d');
    api.stage.appendChild(this.canvas);

    api.controls.innerHTML = `
      <div style="display:flex; justify-content:space-between; font-size:12.5px; font-weight:800; color:#fde047; margin-bottom:6px;">
        <span id="crP1">P1 (White): 0</span>
        <span id="crP2">P2 (Black): 0</span>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:8px; text-align:left; font-size:11px;">
        <div>অবস্থান (Position): <input id="crPosSlider" type="range" min="65" max="275" value="170" style="width:100%;"></div>
        <div>কোণ (Angle): <input id="crAngSlider" type="range" min="-70" max="70" value="0" style="width:100%;"></div>
      </div>
      <button id="crShootBtn" class="btn-gold" style="width:100%; padding:11px; border:none; border-radius:12px; font-weight:900; font-size:14px; cursor:pointer;">🎯 স্ট্রাইকার শট দিন!</button>
    `;

    this.pockets = [[24, 24], [316, 24], [24, 316], [316, 316]];
    this.coins = [];
    this.scores = new Array(0, 0);
    this.turn = 0;
    this.shooting = false;
    this.particles = [];

    this.setupCoins();
    this.resetStriker();

    document.getElementById('crPosSlider').oninput = (e) => {
      if (!this.shooting) this.striker.x = Number(e.target.value);
    };
    document.getElementById('crShootBtn').onclick = () => this.shoot();

    this.running = true;
    this.loop();
  },

  setupCoins() {
    this.coins = [{ x: 170, y: 170, vx: 0, vy: 0, r: 9, type: 'queen', color: '#dc2626' }];
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI * 2 * i) / 6;
      const isWhite = i % 2 === 0;
      this.coins.push({
        x: 170 + Math.cos(ang) * 22,
        y: 170 + Math.sin(ang) * 22,
        vx: 0,
        vy: 0,
        r: 9,
        type: isWhite ? 'white' : 'black',
        color: isWhite ? '#f8fafc' : '#1e293b'
      });
    }
  },

  resetStriker() {
    this.shooting = false;
    this.striker = {
      x: 170,
      y: this.turn === 0 ? 282 : 58,
      vx: 0,
      vy: 0,
      r: 13
    };
    const posEl = document.getElementById('crPosSlider');
    if (posEl) posEl.value = 170;
    this.api.setTurn(this.turn === 0 ? 'P1 (White)' : 'P2 (Black)', this.turn === 0 ? '#15803d' : '#dc2626');
  },

  shoot() {
    if (this.shooting) return;
    SFX.move();
    const deg = Number(document.getElementById('crAngSlider').value);
    const rad = (deg * Math.PI) / 180;
    const dirY = this.turn === 0 ? -1 : 1;
    this.striker.vx = Math.sin(rad) * 12;
    this.striker.vy = dirY * Math.cos(rad) * 12;
    this.shooting = true;
  },

  resolveCollision(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    const minDist = a.r + b.r;
    if (dist < minDist && dist > 0) {
      SFX.click();
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = minDist - dist;
      a.x -= nx * overlap * 0.5;
      a.y -= ny * overlap * 0.5;
      b.x += nx * overlap * 0.5;
      b.y += ny * overlap * 0.5;

      const dvx = b.vx - a.vx;
      const dvy = b.vy - a.vy;
      const dot = dvx * nx + dvy * ny;
      if (dot < 0) {
        a.vx += dot * nx * 0.92;
        a.vy += dot * ny * 0.92;
        b.vx -= dot * nx * 0.92;
        b.vy -= dot * ny * 0.92;
      }
    }
  },

  loop() {
    if (!this.running) return;
    const all = [this.striker, ...this.coins];

    all.forEach((obj) => {
      obj.x += obj.vx;
      obj.y += obj.vy;
      obj.vx *= 0.975;
      obj.vy *= 0.975;
      if (Math.hypot(obj.vx, obj.vy) < 0.08) { obj.vx = 0; obj.vy = 0; }

      if (obj.x < 18 + obj.r) { obj.x = 18 + obj.r; obj.vx *= -0.85; }
      if (obj.x > 322 - obj.r) { obj.x = 322 - obj.r; obj.vx *= -0.85; }
      if (obj.y < 18 + obj.r) { obj.y = 18 + obj.r; obj.vy *= -0.85; }
      if (obj.y > 322 - obj.r) { obj.y = 322 - obj.r; obj.vy *= -0.85; }
    });

    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        this.resolveCollision(all[i], all[j]);
      }
    }

    // Pocket check
    let pocketedAny = false;
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      if (this.pockets.some(([px, py]) => Math.hypot(c.x - px, c.y - py) < 19)) {
        SFX.coin();
        Core.spawnParticles(this.particles, c.x, c.y, '#fde047', 18);
        const pts = c.type === 'queen' ? 30 : 10;
        this.scores[this.turn] += pts;
        this.coins.splice(i, 1);
        pocketedAny = true;
      }
    }

    if (pocketedAny) {
      document.getElementById('crP1').innerText = `P1 (White): ${this.scores[0]}`;
      document.getElementById('crP2').innerText = `P2 (Black): ${this.scores[1]}`;
      this.api.syncMove({ scores: this.scores });
    }

    if (this.coins.length === 0) {
      this.running = false;
      const win = this.scores[0] >= this.scores[1] ? 'P1 (রাউজান)' : 'P2 (চট্টগ্রাম)';
      return this.api.onWin(win);
    }

    if (this.shooting && all.every((o) => o.vx === 0 && o.vy === 0)) {
      if (!pocketedAny) this.turn = 1 - this.turn;
      this.resetStriker();
      if (this.api.mode === 'offline_bot' && this.turn === 1) {
        setTimeout(() => {
          document.getElementById('crAngSlider').value = Math.floor(-25 + Math.random() * 50);
          this.shoot();
        }, 650);
      }
    }

    this.draw();
    requestAnimationFrame(() => this.loop());
  },

  draw() {
    const ctx = this.ctx;
    // Wooden frame & cream board
    ctx.fillStyle = '#78350f';
    ctx.fillRect(0, 0, 340, 340);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(16, 16, 308, 308);

    // Center circle & baselines
    ctx.strokeStyle = '#b91c1c';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(170, 170, 34, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeRect(58, 52, 224, 12);
    ctx.strokeRect(58, 276, 224, 12);

    // 4 Corner Pockets
    this.pockets.forEach(([px, py]) => {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(px, py, 16, 0, Math.PI * 2); ctx.fill();
    });

    // Coins
    this.coins.forEach((c) => {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.4)';
      ctx.shadowBlur = 4;
      ctx.fillStyle = c.color;
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.restore();
    });

    // Striker
    ctx.save();
    ctx.fillStyle = '#3b82f6';
    ctx.beginPath(); ctx.arc(this.striker.x, this.striker.y, this.striker.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.restore();

    Core.updateAndDrawParticles(ctx, this.particles);
  },

  destroy() {
    this.running = false;
  }
};
