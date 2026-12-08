window.GameModules = window.GameModules || {};
window.GameModules.bounce = {
  init(api) {
    this.api = api;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.canvas = document.createElement('canvas');
    this.canvas.width = 350;
    this.canvas.height = 290;
    this.ctx = this.canvas.getContext('2d');
    api.stage.appendChild(this.canvas);
    api.controls.innerHTML =
      '<div style="display:flex; justify-content:space-between; font-size:12px; font-weight:900; color:#fde047; margin-bottom:8px;">' +
        '<span id="bnInfo">World 1/15 • Rings: 0/6</span>' +
        '<span id="bnTimer">⏱ 85s</span>' +
      '</div>' +
      '<div style="display:grid; grid-template-columns:1fr 1fr 1.5fr; gap:12px;">' +
        '<button class="pad-btn" style="height:54px; font-size:24px;" ontouchstart="GameModules.bounce.keys.left=true" ontouchend="GameModules.bounce.keys.left=false" ontouchcancel="GameModules.bounce.keys.left=false" onmousedown="GameModules.bounce.keys.left=true" onmouseup="GameModules.bounce.keys.left=false">◀</button>' +
        '<button class="pad-btn" style="height:54px; font-size:24px;" ontouchstart="GameModules.bounce.keys.right=true" ontouchend="GameModules.bounce.keys.right=false" ontouchcancel="GameModules.bounce.keys.right=false" onmousedown="GameModules.bounce.keys.right=true" onmouseup="GameModules.bounce.keys.right=false">▶</button>' +
        '<button class="full-btn btn-gold" style="height:54px; margin:0; font-size:17px; border-radius:16px;" ontouchstart="GameModules.bounce.jump()" onclick="GameModules.bounce.jump()">⬆️ JUMP</button>' +
      '</div>';
    this.keys = { left: false, right: false };
    this.score = 0;
    this.biomes = new Array(
      { name: 'Raozan Hills', sky: '#bae6fd', ground: '#b91c1c', accent: '#15803d' },
      { name: 'Cox Beach', sky: '#fef08a', ground: '#c2410c', accent: '#0284c7' },
      { name: 'Sajek Valley', sky: '#e0f2fe', ground: '#0369a1', accent: '#38bdf8' },
      { name: 'Bandarban Cave', sky: '#292524', ground: '#7f1d1d', accent: '#f59e0b' },
      { name: 'Kaptai Lake', sky: '#ccfbf1', ground: '#0f766e', accent: '#facc15' }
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
    this.lastFrameTime = performance.now();
    this.rafId = requestAnimationFrame((t) => this.loop(t));
  },
  loadLevel(idx) {
    this.lvlIdx = Math.min(14, Math.max(0, idx));
    const L = this.lvlIdx + 1;
    const layoutType = this.lvlIdx % 5;
    this.biome = this.biomes.at(layoutType);
    this.keys = { left: false, right: false };
    this.worldW = 960 + L * 55;
    this.timeLeft = Math.max(50, 90 - L * 2);
    this.frameTick = 0;
    this.plats = new Array();
    this.lavaPits = new Array();
    this.spikes = new Array();
    this.enemies = new Array();
    this.rings = new Array();
    const spdMult = L <= 3 ? 0.72 : (1 + (L - 3) * 0.07);
    if (layoutType === 0) {
      this.plats.push({ x: 0, y: 262, w: 270, h: 28, vx: 0 });
      this.plats.push({ x: 325, y: 262, w: 250, h: 28, vx: 0 });
      this.plats.push({ x: 635, y: 262, w: this.worldW - 635, h: 28, vx: 0 });
      this.plats.push({ x: 110, y: 205, w: 95, h: 16, vx: 0 });
      this.plats.push({ x: 245, y: 158, w: 90, h: 16, vx: L >= 4 ? 1.0 : 0, minX: 215, maxX: 335 });
      this.plats.push({ x: 410, y: 192, w: 95, h: 16, vx: 0 });
      this.plats.push({ x: 540, y: 145, w: 95, h: 16, vx: 0 });
      this.plats.push({ x: 700, y: 185, w: 100, h: 16, vx: 0 });
      this.plats.push({ x: 840, y: 138, w: 95, h: 16, vx: 0 });
      this.lavaPits.push({ x: 270, y: 274, w: 55, h: 16 }, { x: 575, y: 274, w: 60, h: 16 });
      if (L >= 2) this.spikes.push({ x: 475, y: 246, w: 22, h: 16 });
      this.rings.push(
        { x: 155, y: 175, got: false }, { x: 288, y: 126, got: false },
        { x: 455, y: 160, got: false }, { x: 585, y: 112, got: false },
        { x: 748, y: 152, got: false }, { x: 885, y: 105, got: false }
      );
      this.enemies.push({ type: 'spider', x: 350, y: 248, minX: 340, maxX: 450, vx: 1.1 * spdMult });
      if (L >= 3) this.enemies.push({ type: 'bat', x: 450, y: 92, minX: 380, maxX: 650, vx: 1.3 * spdMult });
    } else if (layoutType === 1) {
      this.plats.push({ x: 0, y: 262, w: 230, h: 28, vx: 0 });
      this.plats.push({ x: 250, y: 218, w: 115, h: 16, vx: 0 });
      this.plats.push({ x: 405, y: 175, w: 115, h: 16, vx: L >= 3 ? 1.1 : 0, minX: 375, maxX: 495 });
      this.plats.push({ x: 565, y: 140, w: 115, h: 16, vx: 0 });
      this.plats.push({ x: 710, y: 192, w: 115, h: 16, vx: L >= 4 ? -1.2 : 0, minX: 680, maxX: 790 });
      this.plats.push({ x: 840, y: 262, w: this.worldW - 840, h: 28, vx: 0 });
      this.lavaPits.push({ x: 230, y: 274, w: 610, h: 16 });
      if (L >= 3) this.spikes.push({ x: 615, y: 124, w: 22, h: 16 });
      this.rings.push(
        { x: 140, y: 228, got: false }, { x: 305, y: 185, got: false },
        { x: 460, y: 142, got: false }, { x: 620, y: 105, got: false },
        { x: 765, y: 158, got: false }, { x: 960, y: 225, got: false }
      );
      this.enemies.push({ type: 'bat', x: 340, y: 78, minX: 260, maxX: 540, vx: 1.3 * spdMult });
      if (L >= 4) this.enemies.push({ type: 'fireball', x: 700, y: 85, minX: 660, maxX: 840, vx: 1.5 * spdMult });
    } else if (layoutType === 2) {
      this.plats.push({ x: 0, y: 262, w: 280, h: 28, vx: 0 });
      this.plats.push({ x: 140, y: 198, w: 90, h: 16, vx: 0 });
      this.plats.push({ x: 270, y: 142, w: 95, h: 16, vx: 0 });
      this.plats.push({ x: 420, y: 105, w: 115, h: 16, vx: 0 });
      this.plats.push({ x: 340, y: 262, w: 300, h: 28, vx: 0 });
      this.plats.push({ x: 590, y: 162, w: 100, h: 16, vx: 1.3, minX: 555, maxX: 705 });
      this.plats.push({ x: 720, y: 262, w: this.worldW - 720, h: 28, vx: 0 });
      this.lavaPits.push({ x: 280, y: 274, w: 60, h: 16 }, { x: 640, y: 274, w: 80, h: 16 });
      this.spikes.push({ x: 505, y: 246, w: 24, h: 16 });
      this.rings.push(
        { x: 185, y: 166, got: false }, { x: 318, y: 110, got: false },
        { x: 475, y: 70, got: false }, { x: 490, y: 215, got: false },
        { x: 638, y: 128, got: false }, { x: 840, y: 225, got: false }
      );
      this.enemies.push({ type: 'spider', x: 365, y: 248, minX: 355, maxX: 475, vx: 1.2 * spdMult });
      this.enemies.push({ type: 'bat', x: 560, y: 62, minX: 545, maxX: 740, vx: 1.5 * spdMult });
    } else if (layoutType === 3) {
      this.plats.push({ x: 0, y: 262, w: 210, h: 28, vx: 0 });
      this.plats.push({ x: 265, y: 262, w: 185, h: 28, vx: 0 });
      this.plats.push({ x: 510, y: 262, w: 195, h: 28, vx: 0 });
      this.plats.push({ x: 760, y: 262, w: this.worldW - 760, h: 28, vx: 0 });
      this.plats.push({ x: 195, y: 188, w: 85, h: 16, vx: 0 });
      this.plats.push({ x: 435, y: 168, w: 90, h: 16, vx: 0 });
      this.plats.push({ x: 665, y: 155, w: 95, h: 16, vx: 1.4, minX: 625, maxX: 765 });
      this.lavaPits.push({ x: 210, y: 274, w: 55, h: 16 }, { x: 450, y: 274, w: 60, h: 16 }, { x: 705, y: 274, w: 55, h: 16 });
      this.spikes.push({ x: 345, y: 246, w: 24, h: 16 }, { x: 595, y: 246, w: 24, h: 16 });
      this.rings.push(
        { x: 235, y: 155, got: false }, { x: 355, y: 210, got: false },
        { x: 478, y: 135, got: false }, { x: 605, y: 210, got: false },
        { x: 710, y: 122, got: false }, { x: 880, y: 225, got: false }
      );
      this.enemies.push({ type: 'bat', x: 290, y: 95, minX: 210, maxX: 440, vx: 1.5 * spdMult });
      this.enemies.push({ type: 'fireball', x: 530, y: 95, minX: 480, maxX: 660, vx: 1.6 * spdMult });
    } else {
      this.plats.push({ x: 0, y: 262, w: 190, h: 28, vx: 0 });
      this.plats.push({ x: 230, y: 210, w: 95, h: 16, vx: 1.5, minX: 200, maxX: 335 });
      this.plats.push({ x: 400, y: 162, w: 95, h: 16, vx: -1.5, minX: 370, maxX: 505 });
      this.plats.push({ x: 560, y: 215, w: 135, h: 16, vx: 0 });
      this.plats.push({ x: 725, y: 158, w: 95, h: 16, vx: 1.6, minX: 695, maxX: 830 });
      this.plats.push({ x: 860, y: 262, w: this.worldW - 860, h: 28, vx: 0 });
      this.lavaPits.push({ x: 190, y: 274, w: 670, h: 16 });
      this.spikes.push({ x: 615, y: 199, w: 24, h: 16 }, { x: 940, y: 246, w: 26, h: 16 });
      this.rings.push(
        { x: 140, y: 225, got: false }, { x: 275, y: 175, got: false },
        { x: 445, y: 128, got: false }, { x: 625, y: 165, got: false },
        { x: 770, y: 122, got: false }, { x: 990, y: 225, got: false }
      );
      this.enemies.push({ type: 'bat', x: 340, y: 80, minX: 220, maxX: 520, vx: 1.6 * spdMult });
      this.enemies.push({ type: 'fireball', x: 660, y: 85, minX: 560, maxX: 830, vx: 1.8 * spdMult });
    }
    this.door = { x: this.worldW - 55, y: 212, w: 32, h: 50 };
    this.ball = { x: 42, y: 235, vx: 0, vy: 0, r: 12, grounded: true };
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
      this.ball.vy = -9.1;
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
      if (this.frameTick % 60 === 0) {
        this.timeLeft--;
        this.updateHUD();
        if (this.timeLeft <= 0) {
          SFX.capture();
          Core.toast('⏰ সময় শেষ! আবার চেষ্টা করুন');
          this.loadLevel(this.lvlIdx);
        }
      }
      for (const p of this.plats) {
        if (p.vx) {
          p.x += p.vx;
          if (p.x < p.minX || p.x > p.maxX) p.vx *= -1;
        }
      }
      const b = this.ball;
      if (this.keys.left) b.vx = -3.6;
      else if (this.keys.right) b.vx = 3.6;
      else b.vx *= 0.76;
      b.vy = Math.min(11, b.vy + 0.42);
      b.x += b.vx;
      b.y += b.vy;
      if (b.x < b.r + 2) { b.x = b.r + 2; b.vx = 0; }
      if (b.x > this.worldW - b.r - 2) { b.x = this.worldW - b.r - 2; b.vx = 0; }
      b.grounded = false;
      for (const p of this.plats) this.resolveRectCollision(b, p);
      this.camX = Math.max(0, Math.min(this.worldW - 350, b.x - 135));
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
        if (Math.hypot(b.x - en.x, b.y - en.y) < b.r + 10) {
          SFX.capture();
          Core.toast('👾 শত্রুর আঘাতে বল ফেটে গেছে!');
          died = true;
          break;
        }
      }
      if (!died) {
        const hitHazard =
          this.lavaPits.some((lp) => b.x + b.r - 2 > lp.x && b.x - b.r + 2 < lp.x + lp.w && b.y + b.r > lp.y + 2) ||
          this.spikes.some((sp) => b.x + b.r - 4 > sp.x && b.x - b.r + 4 < sp.x + sp.w && b.y + b.r > sp.y + 2);
        if (hitHazard || b.y > 300) {
          SFX.capture();
          Core.toast('💥 বিপদে পড়েছেন! আবার শুরু হচ্ছে');
          died = true;
        }
      }
      if (died) {
        this.loadLevel(this.lvlIdx);
      } else {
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
            Core.toast('🎉 Level ' + next + ' Cleared! নতুন ওয়ার্ল্ড আনলক!');
            this.loadLevel(next);
          } else {
            this.running = false;
            return this.api.onWin('P1 (Bounce World Champion!)');
          }
        }
      }
    }
    const ctx = this.ctx;
    ctx.fillStyle = this.biome.sky;
    ctx.fillRect(0, 0, 350, 290);
    ctx.save();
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
    ctx.fillStyle = '#ea580c';
    this.lavaPits.forEach((lp) => ctx.fillRect(lp.x, lp.y, lp.w, lp.h));
    ctx.fillStyle = '#0f172a';
    this.spikes.forEach((sp) => {
      ctx.beginPath(); ctx.moveTo(sp.x, sp.y + sp.h); ctx.lineTo(sp.x + sp.w / 2, sp.y); ctx.lineTo(sp.x + sp.w, sp.y + sp.h); ctx.fill();
    });
    this.enemies.forEach((en) => {
      if (en.type === 'spider') {
        ctx.fillStyle = '#581c87';
        ctx.beginPath(); ctx.arc(en.x, en.y, 12, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.fillRect(en.x - 5, en.y - 6, 3, 3);
        ctx.fillRect(en.x + 2, en.y - 6, 3, 3);
      } else if (en.type === 'fireball') {
        ctx.fillStyle = '#f97316';
        ctx.beginPath(); ctx.arc(en.x, en.y, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(en.x, en.y, 6, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#dc2626';
        ctx.beginPath(); ctx.moveTo(en.x - 14, en.y); ctx.lineTo(en.x, en.y - 8); ctx.lineTo(en.x + 14, en.y); ctx.lineTo(en.x, en.y + 6); ctx.fill();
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
    const bg = ctx.createRadialGradient(this.ball.x - 4, this.ball.y - 4, 2, this.ball.x, this.ball.y, this.ball.r);
    bg.addColorStop(0, '#fca5a5');
    bg.addColorStop(0.4, '#ef4444');
    bg.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.arc(this.ball.x, this.ball.y, this.ball.r, 0, Math.PI * 2); ctx.fill();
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
