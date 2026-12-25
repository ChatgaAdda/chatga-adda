window.GameModules = window.GameModules || {};
window.GameModules.bounce = {
  init(api) {
    this.api = api;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    if (api && api.unlockLevel) {
      for (let lv = 1; lv <= 15; lv++) api.unlockLevel(lv);
    }
    this.canvas = document.createElement('canvas');
    this.canvas.width = 360;
    this.canvas.height = 350;
    this.canvas.style.cssText = 'width:100%; max-width:380px; height:auto; border-radius:14px; border:2px solid #f59e0b;';
    this.ctx = this.canvas.getContext('2d');
    api.stage.appendChild(this.canvas);
    api.controls.innerHTML =
      '<div style="padding:2px 6px 28px;">' +
        '<div style="display:flex; justify-content:space-between; font-size:11.5px; font-weight:900; color:#fde047; margin-bottom:8px;">' +
          '<span id="bnInfo">World 1/15 • Rings: 0/10</span>' +
          '<span id="bnTimer">⏱ 140s • ❤️4</span>' +
        '</div>' +
        '<div style="display:grid; grid-template-columns:1fr 1fr 1.5fr; gap:14px;">' +
          '<button class="pad-btn" style="height:56px; font-size:24px;" onpointerdown="GameModules.bounce.keys.left=true" onpointerup="GameModules.bounce.keys.left=false" onpointerleave="GameModules.bounce.keys.left=false" onpointercancel="GameModules.bounce.keys.left=false">◀</button>' +
          '<button class="pad-btn" style="height:56px; font-size:24px;" onpointerdown="GameModules.bounce.keys.right=true" onpointerup="GameModules.bounce.keys.right=false" onpointerleave="GameModules.bounce.keys.right=false" onpointercancel="GameModules.bounce.keys.right=false">▶</button>' +
          '<button class="full-btn btn-gold" style="height:56px; margin:0; font-size:17px; border-radius:16px;" onpointerdown="GameModules.bounce.jump()" onclick="GameModules.bounce.jump()">⬆️ JUMP</button>' +
        '</div>' +
      '</div>';
    this.keys = { left: false, right: false };
    this.score = 0;
    this.biomes = new Array(
      { name: 'Raozan Hills', sky: '#bae6fd', ground: '#b91c1c', accent: '#15803d', sun: '#facc15' },
      { name: 'Cox Beach', sky: '#fef08a', ground: '#c2410c', accent: '#0284c7', sun: '#f97316' },
      { name: 'Sajek Valley', sky: '#e0f2fe', ground: '#0369a1', accent: '#38bdf8', sun: '#fde047' },
      { name: 'Bandarban Cave', sky: '#1c1917', ground: '#7f1d1d', accent: '#f59e0b', sun: '#ef4444' },
      { name: 'Kaptai Lake', sky: '#ccfbf1', ground: '#0f766e', accent: '#facc15', sun: '#10b981' }
    );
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
    this.rafId = requestAnimationFrame((t) => this.loop(t));
  },
  loadLevel(idx) {
    this.lvlIdx = Math.min(14, Math.max(0, idx));
    const L = this.lvlIdx + 1;
    const layoutType = this.lvlIdx % 5;
    this.biome = this.biomes.at(layoutType);
    this.keys = { left: false, right: false };
    this.lives = 4;
    this.timeLeft = 140 + L * 4;
    this.frameTick = 0;

    this.plats = new Array();
    this.springs = new Array();
    this.lavaPits = new Array();
    this.spikes = new Array();
    this.enemies = new Array();
    this.rings = new Array();

    const spdMult = Math.min(1.5, 0.8 + L * 0.045);
    const sectors = 4 + Math.floor(L / 4);
    const sectorW = 880;
    this.worldW = sectors * sectorW + 280;

    this.plats.push({ x: 0, y: 262, w: 280, h: 28, vx: 0 });
    this.rings.push({ x: 185, y: 225, got: false });

    for (let s = 0; s < sectors; s++) {
      const ox = 280 + s * sectorW;
      const pattern = (s + layoutType) % 4;

      if (pattern === 0) {
        this.plats.push({ x: ox + 55, y: 262, w: 320, h: 28, vx: 0 });
        this.plats.push({ x: ox + 435, y: 262, w: 380, h: 28, vx: 0 });
        this.lavaPits.push({ x: ox, y: 274, w: 55, h: 16 }, { x: ox + 375, y: 274, w: 60, h: 16 });
        this.plats.push({ x: ox + 120, y: 192, w: 120, h: 16, vx: 0 });
        this.plats.push({ x: ox + 290, y: 145, w: 125, h: 16, vx: 1.0 * spdMult, minX: ox + 260, maxX: ox + 410 });
        this.plats.push({ x: ox + 520, y: 175, w: 130, h: 16, vx: 0 });
        this.springs.push({ x: ox + 470, y: 252, w: 26, h: 10 });
        this.spikes.push({ x: ox + 640, y: 248, w: 24, h: 14 });
        this.rings.push({ x: ox + 180, y: 158, got: false }, { x: ox + 585, y: 140, got: false });
        this.enemies.push({ type: 'spider', x: ox + 140, y: 248, minX: ox + 75, maxX: ox + 340, vx: 1.1 * spdMult });
        this.enemies.push({ type: 'bat', x: ox + 550, y: 78, minX: ox + 450, maxX: ox + 780, vx: 1.3 * spdMult });
      } else if (pattern === 1) {
        this.lavaPits.push({ x: ox, y: 274, w: sectorW, h: 16 });
        this.plats.push({ x: ox + 35, y: 215, w: 135, h: 16, vx: 0 });
        this.plats.push({ x: ox + 215, y: 168, w: 135, h: 16, vx: 1.1 * spdMult, minX: ox + 190, maxX: ox + 320 });
        this.plats.push({ x: ox + 415, y: 132, w: 145, h: 16, vx: 0 });
        this.plats.push({ x: ox + 605, y: 185, w: 140, h: 16, vx: -1.1 * spdMult, minX: ox + 575, maxX: ox + 715 });
        this.springs.push({ x: ox + 115, y: 205, w: 26, h: 10 });
        this.rings.push({ x: ox + 280, y: 134, got: false }, { x: ox + 485, y: 98, got: false }, { x: ox + 675, y: 150, got: false });
        this.enemies.push({ type: 'fireball', x: ox + 380, y: 74, minX: ox + 220, maxX: ox + 680, vx: 1.45 * spdMult });
      } else if (pattern === 2) {
        this.plats.push({ x: ox, y: 262, w: 410, h: 28, vx: 0 });
        this.plats.push({ x: ox + 470, y: 262, w: 410, h: 28, vx: 0 });
        this.lavaPits.push({ x: ox + 410, y: 274, w: 60, h: 16 });
        this.plats.push({ x: ox + 110, y: 185, w: 120, h: 16, vx: 0 });
        this.plats.push({ x: ox + 275, y: 125, w: 135, h: 16, vx: 0 });
        this.plats.push({ x: ox + 560, y: 165, w: 135, h: 16, vx: 1.15 * spdMult, minX: ox + 515, maxX: ox + 680 });
        this.spikes.push({ x: ox + 230, y: 248, w: 24, h: 14 }, { x: ox + 690, y: 248, w: 24, h: 14 });
        this.rings.push({ x: ox + 340, y: 92, got: false }, { x: ox + 625, y: 130, got: false });
        this.enemies.push({ type: 'spider', x: ox + 520, y: 248, minX: ox + 490, maxX: ox + 665, vx: 1.2 * spdMult });
        this.enemies.push({ type: 'bat', x: ox + 220, y: 68, minX: ox + 90, maxX: ox + 400, vx: 1.35 * spdMult });
      } else {
        this.plats.push({ x: ox + 45, y: 262, w: 240, h: 28, vx: 0 });
        this.plats.push({ x: ox + 345, y: 262, w: 240, h: 28, vx: 0 });
        this.plats.push({ x: ox + 645, y: 262, w: 235, h: 28, vx: 0 });
        this.lavaPits.push({ x: ox, y: 274, w: 45, h: 16 }, { x: ox + 285, y: 274, w: 60, h: 16 }, { x: ox + 585, y: 274, w: 60, h: 16 });
        this.plats.push({ x: ox + 210, y: 175, w: 120, h: 16, vx: 0 });
        this.plats.push({ x: ox + 510, y: 165, w: 120, h: 16, vx: 0 });
        this.springs.push({ x: ox + 165, y: 252, w: 26, h: 10 }, { x: ox + 465, y: 252, w: 26, h: 10 });
        this.rings.push({ x: ox + 270, y: 140, got: false }, { x: ox + 570, y: 130, got: false });
        this.enemies.push({ type: 'fireball', x: ox + 360, y: 78, minX: ox + 200, maxX: ox + 650, vx: 1.5 * spdMult });
      }
    }

    const endOx = 280 + sectors * sectorW;
    this.plats.push({ x: endOx, y: 262, w: 280, h: 28, vx: 0 });
    this.rings.push({ x: endOx + 95, y: 222, got: false });

    this.door = { x: this.worldW - 65, y: 212, w: 36, h: 50 };
    this.spawnPos = { x: 42, y: 235 };
    this.ball = { x: 42, y: 235, vx: 0, vy: 0, r: 12, grounded: true, invuln: 0 };
    this.camX = 0;
    this.updateHUD();
  },
  updateHUD() {
    const got = this.rings.filter((r) => r.got).length;
    const pct = Math.min(100, Math.round((this.ball.x / Math.max(1, this.door.x)) * 100));
    const info = document.getElementById('bnInfo');
    if (info) info.innerText = 'Lvl ' + (this.lvlIdx + 1) + '/15 (' + pct + '%) • Rings: ' + got + '/' + this.rings.length;
    const tEl = document.getElementById('bnTimer');
    if (tEl) tEl.innerText = '⏱ ' + this.timeLeft + 's • ❤️' + this.lives;
    this.api.setTurn('Lvl ' + (this.lvlIdx + 1) + '/15', '#b91c1c');
    if (this.api.updateScore) {
      this.api.updateScore(this.score, 0, 'Score: ' + this.score + ' | ❤️' + this.lives);
    }
  },
  jump() {
    if (!window.isGamePaused && this.ball && this.ball.grounded) {
      SFX.move();
      this.ball.vy = -10.5;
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
        if (p.vx) b.x += p.vx;
      } else if (ny > 0.7 && b.vy < 0) {
        b.vy = 0;
      } else if (Math.abs(nx) > 0.7) {
        b.vx = 0;
      }
    }
  },
  loop(now) {
    if (!this.running) return;
    if (!window.isGamePaused) {
      this.frameTick++;
      if (this.ball.invuln > 0) this.ball.invuln--;
      if (this.frameTick % 60 === 0) {
        this.timeLeft--;
        this.updateHUD();
        if (this.timeLeft <= 0) {
          SFX.capture();
          Core.toast('⏰ সময় শেষ! আবার চেষ্টা করুন');
          this.loadLevel(this.lvlIdx);
        }
      } else if (this.frameTick % 20 === 0) {
        this.updateHUD();
      }
      for (const p of this.plats) {
        if (p.vx) {
          p.x += p.vx;
          if (p.x < p.minX || p.x > p.maxX) p.vx *= -1;
        }
      }
      const b = this.ball;
      if (this.keys.left) b.vx = -4.1;
      else if (this.keys.right) b.vx = 4.1;
      else b.vx *= 0.76;
      b.vy = Math.min(10.5, b.vy + 0.40);
      b.x += b.vx;
      b.y += b.vy;
      if (b.x < b.r + 2) { b.x = b.r + 2; b.vx = 0; }
      if (b.x > this.worldW - b.r - 2) { b.x = this.worldW - b.r - 2; b.vx = 0; }
      b.grounded = false;
      for (const p of this.plats) this.resolveRectCollision(b, p);

      for (const spg of this.springs) {
        if (b.vy >= 0 && b.x + b.r > spg.x && b.x - b.r < spg.x + spg.w && b.y + b.r >= spg.y && b.y - b.r <= spg.y + spg.h) {
          b.y = spg.y - b.r;
          b.vy = -14.0;
          b.grounded = false;
          SFX.coin();
          Core.toast('🚀 Super Bounce Spring!');
        }
      }

      this.camX = Math.max(0, Math.min(this.worldW - 300, b.x - 115));

      let died = false;
      for (const en of this.enemies) {
        en.x += en.vx;
        const hitWall = this.plats.some((p) =>
          en.x + 12 > p.x && en.x - 12 < p.x + p.w && en.y + 8 > p.y && en.y - 8 < p.y + p.h
        );
        if (hitWall) {
          en.x -= en.vx;
          en.vx *= -1;
        } else if (en.x <= en.minX) {
          en.x = en.minX;
          en.vx = Math.abs(en.vx);
        } else if (en.x >= en.maxX) {
          en.x = en.maxX;
          en.vx = -Math.abs(en.vx);
        }
        if (b.invuln <= 0 && Math.hypot(b.x - en.x, b.y - en.y) < b.r + 8) {
          SFX.capture();
          died = true;
          break;
        }
      }
      if (!died && b.invuln <= 0) {
        const hitHazard =
          this.lavaPits.some((lp) => b.x + b.r - 4 > lp.x && b.x - b.r + 4 < lp.x + lp.w && b.y + b.r > lp.y + 4) ||
          this.spikes.some((sp) => b.x + b.r - 5 > sp.x && b.x - b.r + 5 < sp.x + sp.w && b.y + b.r > sp.y + 4);
        if (hitHazard || b.y > 300) {
          SFX.capture();
          died = true;
        }
      }
      if (died) {
        this.lives -= 1;
        if (this.lives > 0) {
          Core.toast('❤️ ১টি লাইফ কমেছে! শেষ চেকপয়েন্ট থেকে শুরু হচ্ছে...');
          this.ball = { x: this.spawnPos.x, y: this.spawnPos.y, vx: 0, vy: 0, r: 12, grounded: true, invuln: 90 };
          this.updateHUD();
        } else {
          Core.toast('💥 সব লাইফ শেষ! লেভেল রিস্টার্ট হচ্ছে');
          this.loadLevel(this.lvlIdx);
        }
      } else {
        for (const r of this.rings) {
          if (!r.got && Math.hypot(b.x - r.x, b.y - r.y) < 25) {
            r.got = true;
            this.spawnPos = { x: r.x, y: r.y };
            SFX.coin();
            this.score += 50;
            this.updateHUD();
          }
        }
        const allGot = this.rings.every((r) => r.got);
        const d = this.door;
        if (allGot && b.x > d.x && b.x < d.x + d.w && b.y > d.y) {
          SFX.goal();
          this.score += 300;
          const next = this.lvlIdx + 1;
          if (next < 15) {
            if (this.api.unlockLevel) this.api.unlockLevel(next + 1);
            Core.toast('🎉 ' + this.biome.name + ' সম্পূর্ণ! পরের এরিয়ায় যাচ্ছেন...');
            this.loadLevel(next);
          } else {
            this.running = false;
            return this.api.onWin('P1 (Bounce World Champion - All 15 Worlds!)');
          }
        }
      }
    }
    const ctx = this.ctx;
    ctx.fillStyle = this.biome.sky;
    ctx.fillRect(0, 0, 360, 350);

    ctx.fillStyle = this.biome.sun;
    ctx.beginPath(); ctx.arc(305, 48, 22, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.scale(1.2, 1.2);
    ctx.translate(-this.camX, 0);
    ctx.fillStyle = this.biome.ground;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    this.plats.forEach((p) => {
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = p.vx ? '#fde047' : this.biome.accent;
      ctx.fillRect(p.x, p.y, p.w, 5);
      ctx.fillStyle = this.biome.ground;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
    });

    this.springs.forEach((spg) => {
      ctx.fillStyle = '#fde047';
      ctx.fillRect(spg.x, spg.y, spg.w, spg.h);
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.5;
      ctx.strokeRect(spg.x, spg.y, spg.w, spg.h);
    });

    ctx.fillStyle = '#ea580c';
    this.lavaPits.forEach((lp) => ctx.fillRect(lp.x, lp.y, lp.w, lp.h));
    ctx.fillStyle = '#0f172a';
    this.spikes.forEach((sp) => {
      ctx.beginPath(); ctx.moveTo(sp.x, sp.y + sp.h); ctx.lineTo(sp.x + sp.w / 2, sp.y); ctx.lineTo(sp.x + sp.w, sp.y + sp.h); ctx.fill();
    });
    this.enemies.forEach((en) => {
      if (en.type === 'spider') {
        ctx.fillStyle = '#581c87';
        ctx.beginPath(); ctx.arc(en.x, en.y, 11, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.fillRect(en.x - 5, en.y - 6, 3, 3);
        ctx.fillRect(en.x + 2, en.y - 6, 3, 3);
      } else if (en.type === 'fireball') {
        ctx.fillStyle = '#f97316';
        ctx.beginPath(); ctx.arc(en.x, en.y, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(en.x, en.y, 5, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#dc2626';
        ctx.beginPath(); ctx.moveTo(en.x - 13, en.y); ctx.lineTo(en.x, en.y - 7); ctx.lineTo(en.x + 13, en.y); ctx.lineTo(en.x, en.y + 5); ctx.fill();
      }
    });
    this.rings.forEach((r) => {
      if (r.got) return;
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, 7, 15, 0, 0, Math.PI * 2); ctx.stroke();
    });
    const d = this.door;
    ctx.fillStyle = this.rings.every((r) => r.got) ? '#16a34a' : '#475569';
    ctx.fillRect(d.x, d.y, d.w, d.h);
    ctx.strokeStyle = '#fde047'; ctx.strokeRect(d.x, d.y, d.w, d.h);
    if (this.ball.invuln % 8 < 5) {
      const bg = ctx.createRadialGradient(this.ball.x - 4, this.ball.y - 4, 2, this.ball.x, this.ball.y, this.ball.r);
      bg.addColorStop(0, '#fca5a5');
      bg.addColorStop(0.4, '#ef4444');
      bg.addColorStop(1, '#7f1d1d');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.arc(this.ball.x, this.ball.y, this.ball.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    this.rafId = requestAnimationFrame((t) => this.loop(t));
  },
  destroy() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.keyDown);
    window.removeEventListener('keyup', this.keyUp);
  }
};
