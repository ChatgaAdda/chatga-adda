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
      <div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; font-weight:800; color:#fde047; margin-bottom:8px;">
        <span id="bnInfo">Level 1/15 • Rings: 0/3</span>
        <span>⏸ মেনু থেকে লেভেল বদলাতে পারবেন</span>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr 1.3fr; gap:8px;">
        <button class="btn-dark" style="padding:14px; font-size:18px; border-radius:12px;" ontouchstart="GameModules.bounce.keys.left=true" ontouchend="GameModules.bounce.keys.left=false" onmousedown="GameModules.bounce.keys.left=true" onmouseup="GameModules.bounce.keys.left=false">⬅️</button>
        <button class="btn-dark" style="padding:14px; font-size:18px; border-radius:12px;" ontouchstart="GameModules.bounce.keys.right=true" ontouchend="GameModules.bounce.keys.right=false" onmousedown="GameModules.bounce.keys.right=true" onmouseup="GameModules.bounce.keys.right=false">➡️</button>
        <button class="btn-gold" style="padding:14px; font-size:16px; border-radius:12px; border:none; font-weight:900;" ontouchstart="GameModules.bounce.jump()" onclick="GameModules.bounce.jump()">⬆️ JUMP</button>
      </div>
    `;

    this.keys = { left: false, right: false };
    this.levels = this.build15Levels();
    this.scores = new Array(0, 0);
    this.curPlayer = 0;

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

  build15Levels() {
    const arr = [];
    for (let i = 0; i < 15; i++) {
      arr.push({
        plats: [
          { x: 0, y: 272, w: 340, h: 28 },
          { x: 55 + (i % 3) * 15, y: 215, w: 85, h: 14 },
          { x: 185 - (i % 2) * 20, y: 162, w: 85, h: 14 },
          { x: 50, y: 108, w: 90, h: 14 }
        ],
        mover: i >= 3 ? { x: 150, y: 120, w: 65, h: 12, vx: 1.4 + (i % 4) * 0.3, minX: 110, maxX: 255 } : null,
        boost: i >= 2 ? { x: 145, y: 264, w: 34, h: 8 } : null,
        sizeHoop: i >= 4 ? { x: 225, y: 132, mode: i % 2 === 0 ? 'big' : 'small' } : null,
        rings: [
          { x: 95 + (i % 3) * 10, y: 190 },
          { x: 225 - (i % 2) * 15, y: 136 },
          { x: 90, y: 82 }
        ],
        spikes: [
          { x: 115 + (i % 4) * 12, y: 256, w: 22, h: 16 },
          ...(i >= 5 ? [{ x: 215, y: 256, w: 22, h: 16 }] : [])
        ],
        door: { x: 300, y: 228, w: 28, h: 44 }
      });
    }
    return arr;
  },
    loadLevel(idx) {
    this.lvlIdx = Math.min(14, Math.max(0, idx));
    const src = this.levels[this.lvlIdx];
    this.curLvl = {
      plats: src.plats,
      mover: src.mover ? { ...src.mover } : null,
      boost: src.boost,
      sizeHoop: src.sizeHoop,
      rings: src.rings.map((r) => ({ x: r.x, y: r.y, got: false })),
      spikes: src.spikes,
      door: src.door
    };
    this.ball = { x: 26, y: 240, vx: 0, vy: 0, r: 11, sizeMode: 'normal', grounded: false };
    this.updateHUD();
  },

  updateHUD() {
    const got = this.curLvl.rings.filter((r) => r.got).length;
    const info = document.getElementById('bnInfo');
    if (info) info.innerText = `Level ${this.lvlIdx + 1}/15 • Rings: ${got}/${this.curLvl.rings.length}`;
    this.api.setTurn(`Score: ${this.scores[0]}`, '#b91c1c');
  },

  jump() {
    if (!window.isGamePaused && this.ball && this.ball.grounded) {
      SFX.move();
      this.ball.vy = this.ball.sizeMode === 'big' ? -9.2 : -8.3;
      this.ball.grounded = false;
    }
  },

  loop() {
    if (!this.running) return;
    if (!window.isGamePaused) {
      const b = this.ball;
      if (this.keys.left) b.vx = -3.5;
      else if (this.keys.right) b.vx = 3.5;
      else b.vx *= 0.8;

      const grav = b.sizeMode === 'big' ? 0.34 : 0.44;
      b.vy += grav;
      b.x += b.vx;
      b.y += b.vy;
      b.x = Math.max(b.r, Math.min(340 - b.r, b.x));
      b.grounded = false;

      const allPlats = [...this.curLvl.plats];
      if (this.curLvl.mover) {
        const m = this.curLvl.mover;
        m.x += m.vx;
        if (m.x < m.minX || m.x > m.maxX) m.vx *= -1;
        allPlats.push(m);
      }

      for (const p of allPlats) {
        if (b.x + b.r > p.x && b.x - b.r < p.x + p.w && b.y + b.r >= p.y && b.y - b.r <= p.y + p.h && b.vy >= 0) {
          b.y = p.y - b.r;
          b.vy = 0;
          b.grounded = true;
        }
      }

      if (this.curLvl.boost) {
        const bp = this.curLvl.boost;
        if (b.x + b.r > bp.x && b.x - b.r < bp.x + bp.w && b.y + b.r >= bp.y) {
          SFX.goal();
          b.vy = -11.5;
          b.grounded = false;
        }
      }

      if (this.curLvl.sizeHoop && Math.hypot(b.x - this.curLvl.sizeHoop.x, b.y - this.curLvl.sizeHoop.y) < 18) {
        b.sizeMode = this.curLvl.sizeHoop.mode;
        b.r = b.sizeMode === 'big' ? 16 : 8;
      }

      for (const sp of this.curLvl.spikes) {
        if (b.x + b.r - 3 > sp.x && b.x - b.r + 3 < sp.x + sp.w && b.y + b.r > sp.y) {
          SFX.capture();
          Core.toast('💥 কাঁটায় লেগেছে! আবার চেষ্টা করুন');
          this.loadLevel(this.lvlIdx);
          break;
        }
      }

      for (const r of this.curLvl.rings) {
        if (!r.got && Math.hypot(b.x - r.x, b.y - r.y) < 22) {
          r.got = true;
          SFX.coin();
          this.scores[0] += 50;
          this.updateHUD();
        }
      }

      const allGot = this.curLvl.rings.every((r) => r.got);
      const d = this.curLvl.door;
      if (allGot && b.x > d.x && b.x < d.x + d.w && b.y > d.y) {
        SFX.goal();
        this.scores[0] += 100;
        const nextLvl = this.lvlIdx + 1;
        if (nextLvl < 15) {
          this.api.unlockLevel(nextLvl + 1);
          Core.toast(`🎉 Level ${nextLvl} সম্পন্ন! Level ${nextLvl + 1} আনলক হয়েছে!`);
          this.loadLevel(nextLvl);
        } else {
          this.running = false;
          return this.api.onWin('P1 (Bounce Master - 15 Levels!)');
        }
      }
    }

    this.draw();
    requestAnimationFrame(() => this.loop());
  },

  draw() {
    const ctx = this.ctx;
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(0, 0, 340, 300);

    ctx.fillStyle = '#b91c1c';
    ctx.strokeStyle = '#fef2f2';
    this.curLvl.plats.forEach((p) => { ctx.fillRect(p.x, p.y, p.w, p.h); ctx.strokeRect(p.x, p.y, p.w, p.h); });

    if (this.curLvl.mover) { ctx.fillStyle = '#0284c7'; ctx.fillRect(this.curLvl.mover.x, this.curLvl.mover.y, this.curLvl.mover.w, this.curLvl.mover.h); }
    if (this.curLvl.boost) { ctx.fillStyle = '#22c55e'; ctx.fillRect(this.curLvl.boost.x, this.curLvl.boost.y, this.curLvl.boost.w, this.curLvl.boost.h); }
    if (this.curLvl.sizeHoop) {
      ctx.strokeStyle = this.curLvl.sizeHoop.mode === 'big' ? '#9333ea' : '#0ea5e9';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(this.curLvl.sizeHoop.x, this.curLvl.sizeHoop.y, 14, 0, Math.PI * 2); ctx.stroke();
    }

    ctx.fillStyle = '#0f172a';
    this.curLvl.spikes.forEach((sp) => {
      ctx.beginPath(); ctx.moveTo(sp.x, sp.y + sp.h); ctx.lineTo(sp.x + sp.w / 2, sp.y); ctx.lineTo(sp.x + sp.w, sp.y + sp.h); ctx.fill();
    });

    this.curLvl.rings.forEach((r) => {
      if (r.got) return;
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, 7, 15, 0, 0, Math.PI * 2); ctx.stroke();
    });

    const d = this.curLvl.door;
    ctx.fillStyle = this.curLvl.rings.every((r) => r.got) ? '#16a34a' : '#64748b';
    ctx.fillRect(d.x, d.y, d.w, d.h);

    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(this.ball.x, this.ball.y, this.ball.r, 0, Math.PI * 2); ctx.fill();
  },

  destroy() {
    this.running = false;
    window.removeEventListener('keydown', this.keyDown);
    window.removeEventListener('keyup', this.keyUp);
  }
};
