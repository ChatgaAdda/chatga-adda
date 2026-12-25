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
        '<div style="display:flex; justify-content:space-between; font-size:12px; font-weight:900; color:#fde047; margin-bottom:8px;">' +
          '<span id="bnInfo">World 1/15 • Rings: 0/6</span>' +
          '<span id="bnTimer">⏱ 95s • ❤️3</span>' +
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
    this.lives = 3;
    this.worldW = 1040 + L * 55;
    this.timeLeft = Math.max(70, 110 - L);
    this.frameTick = 0;
    this.plats = new Array();
    this.springs = new Array();
    this.lavaPits = new Array();
    this.spikes = new Array();
    this.enemies = new Array();
    this.rings = new Array();
    const spdMult = Math.min(1.45, 0.78 + L * 0.045);

    if (layoutType === 0) {
      this.plats.push({ x: 0, y: 262, w: 300, h: 28, vx: 0 });
      this.plats.push({ x: 350, y: 262, w: 280, h: 28, vx: 0 });
      this.plats.push({ x: 680, y: 262, w: this.worldW - 680, h: 28, vx: 0 });
      this.plats.push({ x: 115, y: 198, w: 110, h: 16, vx: 0 });
      this.plats.push({ x: 265, y: 152, w: 110, h: 16, vx: L >= 3 ? 0.95 : 0, minX: 230, maxX: 365 });
      this.plats.push({ x: 435, y: 188, w: 110, h: 16, vx: 0 });
      this.plats.push({ x: 580, y: 138, w: 115, h: 16, vx: 0 });
      this.plats.push({ x: 750, y: 178, w: 115, h: 16, vx: 0 });
      this.plats.push({ x: 900, y: 128, w: 115, h: 16, vx: 0 });
      this.springs.push({ x: 500, y: 252, w: 26, h: 10 });
      this.lavaPits.push({ x: 300, y: 274, w: 50, h: 16 }, { x: 630, y: 274, w: 50, h: 16 });
      if (L >= 2) this.spikes.push({ x: 425, y: 248, w: 22, h: 14 }, { x: 820, y: 248, w: 22, h: 14 });
      this.rings.push(
        { x: 168, y: 166, got: false }, { x: 318, y: 120, got: false },
        { x: 488, y: 156, got: false }, { x: 635, y: 106, got: false },
        { x: 805, y: 146, got: false }, { x: 955, y: 96, got: false }
      );
      this.enemies.push({ type: 'spider', x: 370, y: 248, minX: 360, maxX: 485, vx: 1.0 * spdMult });
      this.enemies.push({ type: 'bat', x: 520, y: 82, minX: 430, maxX: 730, vx: 1.25 * spdMult });
      if (L >= 6) this.enemies.push({ type: 'fireball', x: 760, y: 92, minX: 700, maxX: 960, vx: 1.4 * spdMult });
    } else if (layoutType === 1) {
      this.plats.push({ x: 0, y: 262, w: 250, h: 28, vx: 0 });
      this.plats.push({ x: 270, y: 212, w: 130, h: 16, vx: 0 });
      this.plats.push({ x: 435, y: 168, w: 130, h: 16, vx: L >= 2 ? 1.05 : 0, minX: 400, maxX: 525 });
      this.plats.push({ x: 600, y: 135, w: 130, h: 16, vx: 0 });
      this.plats.push({ x: 760, y: 188, w: 130, h: 16, vx: L >= 4 ? -1.05 : 0, minX: 730, maxX: 855 });
      this.plats.push({ x: 920, y: 262, w: this.worldW - 920, h: 28, vx: 0 });
      this.springs.push({ x: 205, y: 252, w: 26, h: 10 });
      this.lavaPits.push({ x: 250, y: 274, w: 670, h: 16 });
      this.rings.push(
        { x: 145, y: 228, got: false }, { x: 332, y: 178, got: false },
        { x: 498, y: 135, got: false }, { x: 662, y: 102, got: false },
        { x: 822, y: 154, got: false }, { x: 1010, y: 225, got: false }
      );
      this.enemies.push({ type: 'bat', x: 360, y: 74, minX: 280, maxX: 580, vx: 1.25 * spdMult });
      this.enemies.push({ type: 'fireball', x: 680, y: 80, minX: 610, maxX: 890, vx: 1.35 * spdMult });
    } else if (layoutType === 2) {
      this.plats.push({ x: 0, y: 262, w: 295, h: 28, vx: 0 });
      this.plats.push({ x: 145, y: 195, w: 105, h: 16, vx: 0 });
      this.plats.push({ x: 285, y: 142, w: 110, h: 16, vx: 0 });
      this.plats.push({ x: 445, y: 108, w: 130, h: 16, vx: 0 });
      this.plats.push({ x: 350, y: 262, w: 340, h: 28, vx: 0 });
      this.plats.push({ x: 635, y: 162, w: 120, h: 16, vx: 1.15, minX: 590, maxX: 760 });
      this.plats.push({ x: 780, y: 262, w: this.worldW - 780, h: 28, vx: 0 });
      this.springs.push({ x: 410, y: 252, w: 26, h: 10 });
      this.lavaPits.push({ x: 295, y: 274, w: 55, h: 16 }, { x: 690, y: 274, w: 90, h: 16 });
      this.spikes.push({ x: 545, y: 248, w: 22, h: 14 });
      this.rings.push(
        { x: 195, y: 162, got: false }, { x: 338, y: 108, got: false },
        { x: 508, y: 74, got: false }, { x: 485, y: 215, got: false },
        { x: 690, y: 128, got: false }, { x: 910, y: 225, got: false }
      );
      this.enemies.push({ type: 'spider', x: 375, y: 248, minX: 365, maxX: 515, vx: 1.15 * spdMult });
      this.enemies.push({ type: 'bat', x: 600, y: 60, minX: 560, maxX: 820, vx: 1.35 * spdMult });
    } else if (layoutType === 3) {
      this.plats.push({ x: 0, y: 262, w: 230, h: 28, vx: 0 });
      this.plats.push({ x: 280, y: 262, w: 220, h: 28, vx: 0 });
      this.plats.push({ x: 550, y: 262, w: 220, h: 28, vx: 0 });
      this.plats.push({ x: 820, y: 262, w: this.worldW - 820, h: 28, vx: 0 });
      this.plats.push({ x: 205, y: 188, w: 100, h: 16, vx: 0 });
      this.plats.push({ x: 465, y: 170, w: 105, h: 16, vx: 0 });
      this.plats.push({ x: 725, y: 160, w: 110, h: 16, vx: 1.15, minX: 680, maxX: 830 });
      this.springs.push({ x: 320, y: 252, w: 26, h: 10 }, { x: 590, y: 252, w: 26, h: 10 });
      this.lavaPits.push({ x: 230, y: 274, w: 50, h: 16 }, { x: 500, y: 274, w: 50, h: 16 }, { x: 770, y: 274, w: 50, h: 16 });
      this.spikes.push({ x: 390, y: 248, w: 22, h: 14 }, { x: 660, y: 248, w: 22, h: 14 });
      this.rings.push(
        { x: 252, y: 155, got: false }, { x: 332, y: 195, got: false },
        { x: 515, y: 138, got: false }, { x: 602, y: 195, got: false },
        { x: 778, y: 128, got: false }, { x: 940, y: 225, got: false }
      );
      this.enemies.push({ type: 'bat', x: 310, y: 80, minX: 220, maxX: 480, vx: 1.35 * spdMult });
      this.enemies.push({ type: 'fireball', x: 580, y: 80, minX: 520, maxX: 750, vx: 1.45 * spdMult });
      this.enemies.push({ type: 'spider', x: 850, y: 248, minX: 840, maxX: 980, vx: 1.2 * spdMult });
    } else {
      this.plats.push({ x: 0, y: 262, w: 210, h: 28, vx: 0 });
      this.plats.push({ x: 245, y: 210, w: 115, h: 16, vx: 1.25, minX: 215, maxX: 355 });
      this.plats.push({ x: 425, y: 165, w: 115, h: 16, vx: -1.25, minX: 395, maxX: 535 });
      this.plats.push({ x: 600, y: 212, w: 155, h: 16, vx: 0 });
      this.plats.push({ x: 785, y: 162, w: 115, h: 16, vx: 1.35, minX: 755, maxX: 895 });
      this.plats.push({ x: 930, y: 262, w: this.worldW - 930, h: 28, vx: 0 });
      this.springs.push({ x: 635, y: 202, w: 26, h: 10 });
      this.lavaPits.push({ x: 210, y: 274, w: 720, h: 16 });
      this.spikes.push({ x: 695, y: 198, w: 22, h: 14 });
      this.rings.push(
        { x: 150, y: 225, got: false }, { x: 300, y: 175, got: false },
        { x: 480, y: 132, got: false }, { x: 648, y: 145, got: false },
        { x: 840, y: 128, got: false }, { x: 1035, y: 225, got: false }
      );
      this.enemies.push({ type: 'bat', x: 360, y: 72, minX: 230, maxX: 560, vx: 1.45 * spdMult });
      this.enemies.push({ type: 'fireball', x: 720, y: 76, minX: 600, maxX: 910, vx: 1.55 * spdMult });
    }
    this.door = { x: this.worldW - 58, y: 212, w: 34, h: 50 };
    this.spawnPos = { x: 42, y: 235 };
    this.ball = { x: 42, y: 235, vx: 0, vy: 0, r: 12, grounded: true, invuln: 0 };
    this.camX = 0;
    this.updateHUD();
  },
  updateHUD() {
    const got = this.rings.filter((r) => r.got).length;
    const info = document.getElementById('bnInfo');
    if (info) info.innerText = 'Lvl ' + (this.lvlIdx + 1) + '/15 (' + this.biome.name + ') • ' + got + '/' + this.rings.length;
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
      this.ball.vy = -10.4;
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
      }
      for (const p of this.plats) {
        if (p.vx) {
          p.x += p.vx;
          if (p.x < p.minX || p.x > p.maxX) p.vx *= -1;
        }
      }
      const b = this.ball;
      if (this.keys.left) b.vx = -4.0;
      else if (this.keys.right) b.vx = 4.0;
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
          b.vy = -13.8;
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
          Core.toast('❤️ ১টি লাইফ কমেছে! চেকপয়েন্ট থেকে শুরু হচ্ছে...');
          this.ball = { x: this.spawnPos.x, y: this.spawnPos.y, vx: 0, vy: 0, r: 12, grounded: true, invuln: 90 };
          this.updateHUD();
        } else {
          Core.toast('💥 সব লাইফ শেষ! লেভেল রিস্টার্ট হচ্ছে');
          this.loadLevel(this.lvlIdx);
        }
      } else {
        for (const r of this.rings) {
          if (!r.got && Math.hypot(b.x - r.x, b.y - r.y) < 24) {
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
          this.score += 200;
          const next = this.lvlIdx + 1;
          if (next < 15) {
            if (this.api.unlockLevel) this.api.unlockLevel(next + 1);
            Core.toast('🎉 ' + this.biome.name + ' Cleared! পরের এরিয়ায় যাচ্ছেন...');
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
    ctx.fillRect(0, 0, 360, 350);

    // Decorative Sun/Moon in background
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
