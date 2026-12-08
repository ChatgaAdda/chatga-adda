window.GameModules = window.GameModules || {};

window.GameModules.bounce = {
  init(api) {
    this.api = api;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 350;
    this.canvas.height = 290;
    this.ctx = this.canvas.getContext('2d');
    api.stage.appendChild(this.canvas);

    api.controls.innerHTML =
      '<div style="display:flex; justify-content:space-between; font-size:12px; font-weight:900; color:#fde047; margin-bottom:8px;">' +
        '<span id="bnInfo">World 1/15 • Rings: 0/5</span>' +
        '<span id="bnTimer">⏱ 60s</span>' +
      '</div>' +
      '<div style="display:grid; grid-template-columns:1fr 1fr 1.5fr; gap:12px;">' +
        '<button class="pad-btn" style="height:54px; font-size:24px;" ontouchstart="GameModules.bounce.keys.left=true" ontouchend="GameModules.bounce.keys.left=false" onmousedown="GameModules.bounce.keys.left=true" onmouseup="GameModules.bounce.keys.left=false">◀</button>' +
        '<button class="pad-btn" style="height:54px; font-size:24px;" ontouchstart="GameModules.bounce.keys.right=true" ontouchend="GameModules.bounce.keys.right=false" onmousedown="GameModules.bounce.keys.right=true" onmouseup="GameModules.bounce.keys.right=false">▶</button>' +
        '<button class="full-btn btn-gold" style="height:54px; margin:0; font-size:17px; border-radius:16px;" ontouchstart="GameModules.bounce.jump()" onclick="GameModules.bounce.jump()">⬆️ JUMP</button>' +
      '</div>';

    this.keys = { left: false, right: false };
    this.score = 0;
    this.biomes = [
      { name: 'Raozan Hills', sky: '#bae6fd', ground: '#b91c1c', accent: '#15803d' },
      { name: 'Cox Desert', sky: '#fed7aa', ground: '#9a3412', accent: '#d97706' },
      { name: 'Sajek Snow', sky: '#e0f2fe', ground: '#0369a1', accent: '#38bdf8' },
      { name: 'Volcano Cave', sky: '#292524', ground: '#7f1d1d', accent: '#ea580c' }
    ];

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

    this.loadLevel((api.startLevel || 1) - 1);
    this.running = true;
    this.loop();
  },


  loadLevel(idx) {
    this.lvlIdx = Math.min(14, Math.max(0, idx));
    const L = this.lvlIdx + 1;
    this.biome = this.biomes[this.lvlIdx % this.biomes.length];
    this.worldW = 920 + L * 50;
    this.timeLeft = Math.max(38, 70 - L * 2);
    this.frameTick = 0;

    this.plats = [
      { x: 0, y: 262, w: 250, h: 28 },
      { x: 320, y: 262, w: 230, h: 28 },
      { x: 630, y: 262, w: this.worldW - 630, h: 28 },
      { x: 105, y: 205, w: 85, h: 16 },
      { x: 245, y: 155, w: 85, h: 16 },
      { x: 390, y: 190, w: 90, h: 16 },
      { x: 525, y: 138, w: 85, h: 16 },
      { x: 680, y: 180, w: 95, h: 16 },
      { x: 810, y: 135, w: 85, h: 16 }
    ];
    this.lavaPits = [
      { x: 250, y: 274, w: 70, h: 16 },
      { x: 550, y: 274, w: 80, h: 16 }
    ];
    this.spikes = [
      { x: 190, y: 246, w: 24, h: 16 },
      { x: 465, y: 246, w: 24, h: 16 },
      ...(L >= 2 ? [{ x: 740, y: 246, w: 26, h: 16 }] : [])
    ];
    this.enemies = [
      { type: 'spider', x: 350, y: 244, minX: 330, maxX: 520, vx: 1.4 + L * 0.14 },
      { type: 'bat', x: 460, y: 110, minX: 380, maxX: 620, vx: 1.8 + L * 0.15 },
      ...(L >= 2 ? [{ type: 'spider', x: 690, y: 244, minX: 650, maxX: 850, vx: 1.6 + L * 0.14 }] : [])
    ];
    this.rings = [
      { x: 148, y: 176, got: false },
      { x: 285, y: 126, got: false },
      { x: 435, y: 162, got: false },
      { x: 565, y: 110, got: false },
      { x: 725, y: 152, got: false },
      { x: 850, y: 106, got: false }
    ];
    this.door = { x: this.worldW - 55, y: 212, w: 32, h: 50 };
    this.ball = { x: 32, y: 230, vx: 0, vy: 0, r: 12, grounded: false };
    this.camX = 0;
    this.updateHUD();
  },

  updateHUD() {
    const got = this.rings.filter((r) => r.got).length;
    const info = document.getElementById('bnInfo');
    if (info) info.innerText = 'Lvl ' + (this.lvlIdx + 1) + '/15 (' + this.biome.name + ') • ' + got + '/' + this.rings.length;
    const tEl = document.getElementById('bnTimer');
    if (tEl) tEl.innerText = '⏱ ' + this.timeLeft + 's';
    this.api.setTurn('Lvl ' + (this.lvlIdx + 1) + '/15', '#b91c1c');
    if (this.api.updateScore) {
      this.api.updateScore(this.score, 0, 'Score: ' + this.score + ' | ⏱ ' + this.timeLeft + 's');
    }
  },


  jump() {
    if (!window.isGamePaused && this.ball && this.ball.grounded) {
      SFX.move();
      this.ball.vy = -8.8;
      this.ball.grounded = false;
    }
  },

  resolveRectCollision(b, p) {
    const closestX = Math.max(p.x, Math.min(b.x, p.x + p.w));
    const closestY = Math.max(p.y, Math.min(b.y, p.y + p.h));
    const dx = b.x - closestX;
    const dy = b.y - closestY;
    const distSq = dx * dx + dy * dy;
    if (distSq < b.r * b.r) {
      const dist = Math.sqrt(distSq) || 0.001;
      const overlap = b.r - dist;
      const nx = dx / dist;
      const ny = dy / dist;
      b.x += nx * overlap;
      b.y += ny * overlap;
      if (ny < -0.7 && b.vy >= 0) {
        b.vy = 0;
        b.grounded = true;
      } else if (ny > 0.7 && b.vy < 0) {
        b.vy = 0;
      } else if (Math.abs(nx) > 0.7) {
        b.vx = 0;
      }
    }
  },

  loop() {
    if (!this.running) return;
    if (!window.isGamePaused) {
      this.frameTick++;
      if (this.frameTick % 60 === 0) {
        this.timeLeft--;
        this.updateHUD();
        if (this.timeLeft <= 0) {
          SFX.capture();
          Core.toast('⏰ সময় শেষ! আবার চেষ্টা করুন');
          this.loadLevel(this.lvlIdx);
          return requestAnimationFrame(() => this.loop());
        }
      }

      const b = this.ball;
      if (this.keys.left) b.vx = -3.8;
      else if (this.keys.right) b.vx = 3.8;
      else b.vx *= 0.78;

      b.vy += 0.42;
      b.x += b.vx;
      b.y += b.vy;
      b.x = Math.max(b.r, Math.min(this.worldW - b.r, b.x));
      b.grounded = false;

      for (const p of this.plats) this.resolveRectCollision(b, p);
      this.camX = Math.max(0, Math.min(this.worldW - 350, b.x - 135));


      for (const en of this.enemies) {
        en.x += en.vx;
        if (en.x < en.minX || en.x > en.maxX) en.vx *= -1;
        if (Math.hypot(b.x - en.x, b.y - en.y) < b.r + 12) {
          SFX.capture();
          Core.toast('👾 শত্রুর আঘাতে বল ফেটে গেছে!');
          this.loadLevel(this.lvlIdx);
          return requestAnimationFrame(() => this.loop());
        }
      }

      const hitHazard =
        this.lavaPits.some((lp) => b.x + b.r > lp.x && b.x - b.r < lp.x + lp.w && b.y + b.r > lp.y) ||
        this.spikes.some((sp) => b.x + b.r - 3 > sp.x && b.x - b.r + 3 < sp.x + sp.w && b.y + b.r > sp.y);

      if (hitHazard || b.y > 300) {
        SFX.capture();
        Core.toast('💥 বিপদে পড়েছেন! আবার শুরু হচ্ছে');
        this.loadLevel(this.lvlIdx);
        return requestAnimationFrame(() => this.loop());
      }

      for (const r of this.rings) {
        if (!r.got && Math.hypot(b.x - r.x, b.y - r.y) < 22) {
          r.got = true;
          SFX.coin();
          this.score += 50;
          this.updateHUD();
        }
      }

      const allGot = this.rings.every((r) => r.got);
      const d = this.door;
      if (allGot && b.x > d.x && b.x < d.x + d.w && b.y > d.y) {
        SFX.goal();
        this.score += 200;
        const next = this.lvlIdx + 1;
        if (next < 15) {
          this.api.unlockLevel(next + 1);
          Core.toast('🎉 Level ' + next + ' Cleared! নতুন এরিয়া আনলক!');
          this.loadLevel(next);
        } else {
          this.running = false;
          return this.api.onWin('P1 (Bounce World Champion!)');
        }
      }
    }


    const ctx = this.ctx;
    ctx.fillStyle = this.biome.sky;
    ctx.fillRect(0, 0, 350, 290);
    ctx.save();
    ctx.translate(-this.camX, 0);

    // Platforms with Biome Colors
    ctx.fillStyle = this.biome.ground;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    this.plats.forEach((p) => {
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = this.biome.accent;
      ctx.fillRect(p.x, p.y, p.w, 5);
      ctx.fillStyle = this.biome.ground;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
    });

    ctx.fillStyle = '#ea580c';
    this.lavaPits.forEach((lp) => ctx.fillRect(lp.x, lp.y, lp.w, lp.h));

    ctx.fillStyle = '#0f172a';
    this.spikes.forEach((sp) => {
      ctx.beginPath(); ctx.moveTo(sp.x, sp.y + sp.h); ctx.lineTo(sp.x + sp.w / 2, sp.y); ctx.lineTo(sp.x + sp.w, sp.y + sp.h); ctx.fill();
    });

    // Spiders & Flying Bats
    this.enemies.forEach((en) => {
      if (en.type === 'spider') {
        ctx.fillStyle = '#581c87';
        ctx.beginPath(); ctx.arc(en.x, en.y, 12, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.fillRect(en.x - 5, en.y - 6, 3, 3);
        ctx.fillRect(en.x + 2, en.y - 6, 3, 3);
      } else {
        ctx.fillStyle = '#dc2626';
        ctx.beginPath(); ctx.moveTo(en.x - 14, en.y); ctx.lineTo(en.x, en.y - 8); ctx.lineTo(en.x + 14, en.y); ctx.lineTo(en.x, en.y + 6); ctx.fill();
      }
    });

    // Golden Rings
    this.rings.forEach((r) => {
      if (r.got) return;
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, 7, 15, 0, 0, Math.PI * 2); ctx.stroke();
    });

    // Exit Door
    const d = this.door;
    ctx.fillStyle = this.rings.every((r) => r.got) ? '#16a34a' : '#475569';
    ctx.fillRect(d.x, d.y, d.w, d.h);
    ctx.strokeStyle = '#fde047'; ctx.strokeRect(d.x, d.y, d.w, d.h);

    // 3D Glossy Red Bounce Ball
    const bg = ctx.createRadialGradient(this.ball.x - 4, this.ball.y - 4, 2, this.ball.x, this.ball.y, this.ball.r);
    bg.addColorStop(0, '#fca5a5');
    bg.addColorStop(0.4, '#ef4444');
    bg.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.arc(this.ball.x, this.ball.y, this.ball.r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    requestAnimationFrame(() => this.loop());
  },

  destroy() {
    this.running = false;
    window.removeEventListener('keydown', this.keyDown);
    window.removeEventListener('keyup', this.keyUp);
  }
};


