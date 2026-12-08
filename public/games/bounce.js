window.GameModules = window.GameModules || {};

window.GameModules.bounce = {
  init(api) {
    this.api = api;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 340;
    this.canvas.height = 290;
    this.ctx = this.canvas.getContext('2d');
    api.stage.appendChild(this.canvas);

    api.controls.innerHTML = `
      <div style="display:flex; justify-content:space-between; font-size:12px; font-weight:800; color:#fde047; margin-bottom:6px;">
        <span id="bnInfo">Level 1/15 • Rings: 0/5</span>
        <span>🔴 সব গোল্ডেন রিং নিয়ে দরজায় যান</span>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr 1.4fr; gap:8px;">
        <button class="btn-dark" style="padding:13px; font-size:18px; border-radius:12px;" ontouchstart="GameModules.bounce.keys.left=true" ontouchend="GameModules.bounce.keys.left=false" onmousedown="GameModules.bounce.keys.left=true" onmouseup="GameModules.bounce.keys.left=false">⬅️</button>
        <button class="btn-dark" style="padding:13px; font-size:18px; border-radius:12px;" ontouchstart="GameModules.bounce.keys.right=true" ontouchend="GameModules.bounce.keys.right=false" onmousedown="GameModules.bounce.keys.right=true" onmouseup="GameModules.bounce.keys.right=false">➡️</button>
        <button class="btn-gold" style="padding:13px; font-size:16px; border-radius:12px; border:none; font-weight:900;" ontouchstart="GameModules.bounce.jump()" onclick="GameModules.bounce.jump()">⬆️ JUMP</button>
      </div>
    `;

    this.keys = { left: false, right: false };
    this.score = 0;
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
    this.worldW = 860 + L * 40;
    this.plats = [
      { x: 0, y: 262, w: 260, h: 28 },
      { x: 320, y: 262, w: 240, h: 28 },
      { x: 630, y: 262, w: this.worldW - 630, h: 28 },
      { x: 110, y: 205, w: 80, h: 16 },
      { x: 240, y: 155, w: 85, h: 16 },
      { x: 390, y: 195, w: 90, h: 16 },
      { x: 520, y: 140, w: 85, h: 16 },
      { x: 670, y: 185, w: 95, h: 16 }
    ];
    this.lavaPits = [
      { x: 260, y: 274, w: 60, h: 16 },
      { x: 560, y: 274, w: 70, h: 16 }
    ];
    this.spikes = [
      { x: 195, y: 246, w: 22, h: 16 },
      { x: 470, y: 246, w: 22, h: 16 },
      ...(L >= 3 ? [{ x: 740, y: 246, w: 24, h: 16 }] : [])
    ];
    this.mushrooms = [
      { x: 350, y: 244, minX: 330, maxX: 520, vx: 1.2 + L * 0.12 },
      ...(L >= 2 ? [{ x: 680, y: 244, minX: 650, maxX: 820, vx: 1.4 + L * 0.12 }] : [])
    ];
    this.rings = [
      { x: 150, y: 178, got: false },
      { x: 280, y: 128, got: false },
      { x: 435, y: 168, got: false },
      { x: 560, y: 112, got: false },
      { x: 715, y: 156, got: false }
    ];
    this.door = { x: this.worldW - 55, y: 214, w: 30, h: 48 };
    this.ball = { x: 30, y: 230, vx: 0, vy: 0, r: 12, grounded: false };
    this.camX = 0;
    this.updateHUD();
  },
  updateHUD() {
    const got = this.rings.filter((r) => r.got).length;
    const info = document.getElementById('bnInfo');
    if (info) info.innerText = `Level ${this.lvlIdx + 1}/15 • Rings: ${got}/${this.rings.length}`;
    this.api.setTurn(`Score: ${this.score}`, '#b91c1c');
  },

  jump() {
    if (!window.isGamePaused && this.ball && this.ball.grounded) {
      SFX.move();
      this.ball.vy = -8.6;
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
      const b = this.ball;
      if (this.keys.left) b.vx = -3.6;
      else if (this.keys.right) b.vx = 3.6;
      else b.vx *= 0.78;

      b.vy += 0.42;
      b.x += b.vx;
      b.y += b.vy;
      b.x = Math.max(b.r, Math.min(this.worldW - b.r, b.x));
      b.grounded = false;

      for (const p of this.plats) this.resolveRectCollision(b, p);
      this.camX = Math.max(0, Math.min(this.worldW - 340, b.x - 130));

      for (const m of this.mushrooms) {
        m.x += m.vx;
        if (m.x < m.minX || m.x > m.maxX) m.vx *= -1;
        if (Math.hypot(b.x - m.x, b.y - m.y) < b.r + 12) {
          SFX.capture();
          Core.toast('🍄 মাশরুম শত্রুতে লেগেছে!');
          this.loadLevel(this.lvlIdx);
          return requestAnimationFrame(() => this.loop());
        }
      }

      const hitHazard =
        this.lavaPits.some((lp) => b.x + b.r > lp.x && b.x - b.r < lp.x + lp.w && b.y + b.r > lp.y) ||
        this.spikes.some((sp) => b.x + b.r - 3 > sp.x && b.x - b.r + 3 < sp.x + sp.w && b.y + b.r > sp.y);

      if (hitHazard || b.y > 300) {
        SFX.capture();
        Core.toast('💥 বিপদে পড়েছেন! আবার চেষ্টা করুন');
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
        this.score += 150;
        const next = this.lvlIdx + 1;
        if (next < 15) {
          this.api.unlockLevel(next + 1);
          Core.toast(`🎉 Level ${next} সম্পন্ন! Level ${next + 1} আনলক হয়েছে!`);
          this.loadLevel(next);
        } else {
          this.running = false;
          return this.api.onWin('P1 (Bounce Master - 15 Levels!)');
        }
      }
    }

    const ctx = this.ctx;
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(0, 0, 340, 290);
    ctx.save();
    ctx.translate(-this.camX, 0);

    ctx.fillStyle = '#b91c1c';
    ctx.strokeStyle = '#fef2f2';
    this.plats.forEach((p) => { ctx.fillRect(p.x, p.y, p.w, p.h); ctx.strokeRect(p.x, p.y, p.w, p.h); });

    ctx.fillStyle = '#ea580c';
    this.lavaPits.forEach((lp) => ctx.fillRect(lp.x, lp.y, lp.w, lp.h));

    ctx.fillStyle = '#0f172a';
    this.spikes.forEach((sp) => {
      ctx.beginPath(); ctx.moveTo(sp.x, sp.y + sp.h); ctx.lineTo(sp.x + sp.w / 2, sp.y); ctx.lineTo(sp.x + sp.w, sp.y + sp.h); ctx.fill();
    });

    this.mushrooms.forEach((m) => {
      ctx.fillStyle = '#7e22ce';
      ctx.beginPath(); ctx.arc(m.x, m.y, 12, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(m.x - 6, m.y, 12, 10);
    });

    this.rings.forEach((r) => {
      if (r.got) return;
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, 7, 15, 0, 0, Math.PI * 2); ctx.stroke();
    });

    const d = this.door;
    ctx.fillStyle = this.rings.every((r) => r.got) ? '#16a34a' : '#64748b';
    ctx.fillRect(d.x, d.y, d.w, d.h);

    ctx.fillStyle = '#ef4444';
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
