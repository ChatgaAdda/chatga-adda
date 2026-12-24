window.GameModules = window.GameModules || {};
window.GameModules.brickblast = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.isBot = !this.is2P && api.mode !== 'solo';
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(15, Math.max(1, api.startLevel || 1));
    this.turn = 0;
    this.scores = new Array(0, 0);
    this.lives = 3;
    this.lastSync = 0;

    if (api && api.unlockLevel) {
      for (let lv = 1; lv <= 15; lv++) api.unlockLevel(lv);
    }

    let lvlOpts = '';
    for (let i = 1; i <= 15; i++) {
      const sel = this.level === i ? 'selected' : '';
      lvlOpts += `<option value="${i}" ${sel}>Level ${i}/15 (Unlocked)</option>`;
    }

    api.stage.innerHTML = `<canvas id="bbCanvas" width="340" height="410" style="width:100%; max-width:355px; height:auto; border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    api.controls.innerHTML =
      '<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:2px 6px 24px;">' +
        `<select id="bbLvlSel" onchange="GameModules.brickblast.setupLevel(Number(this.value))" style="background:#0f172a; color:#fde047; border:1px solid #f59e0b; padding:5px 8px; border-radius:8px; font-size:11.5px; font-weight:800;">${lvlOpts}</select>` +
        '<span style="font-size:11.5px; font-weight:800; color:#fde047;">🎯 সব ব্লক ভেঙে লেভেল জিতুন!</span>' +
      '</div>';

    this.canvas = document.getElementById('bbCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.aimAng = -Math.PI / 2;
    this.shooting = false;

    const aimFn = (cx, cy) => {
      if (this.shooting || window.isGamePaused) return;
      if (this.isBot && this.turn === 1) return;
      if (this.isOnline && this.turn !== this.mySlot) return;
      const r = this.canvas.getBoundingClientRect();
      const nx = ((cx - r.left) / r.width) * 340, ny = ((cy - r.top) / r.height) * 410;
      this.aimAng = Math.atan2(Math.min(-25, ny - 385), nx - this.cannonX);
    };

    this.canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); aimFn(e.clientX, e.clientY); });
    this.canvas.addEventListener('pointermove', (e) => { if (e.buttons === 1) { e.preventDefault(); aimFn(e.clientX, e.clientY); } });
    this.canvas.addEventListener('pointerup', (e) => {
      if (this.shooting || window.isGamePaused) return;
      if (this.isBot && this.turn === 1) return;
      if (this.isOnline && this.turn !== this.mySlot) return;
      aimFn(e.clientX, e.clientY);
      this.fireVolley(this.aimAng, false);
    });

    this.setupLevel(this.level);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupLevel(lvl) {
    this.level = Math.min(15, Math.max(1, lvl));
    const sel = document.getElementById('bbLvlSel');
    if (sel) sel.value = String(this.level);
    this.turn = 0;
    this.lives = 3;
    this.cannonX = 170;
    this.ballCount = 8 + Math.floor(this.level / 2);
    this.balls = new Array();
    this.blocks = new Array();
    this.shooting = false;
    this.spawnQueue = 0;
    this.spawnTick = 0;

    const totalRows = Math.min(6, 3 + Math.floor(this.level / 3));
    for (let r = 0; r < totalRows; r++) {
      for (let c = 0; c < 6; c++) {
        if ((r + c + this.level) % 5 === 0 && r > 0) continue;
        const hp = Math.max(2, Math.floor(this.ballCount * 0.5) + Math.floor(this.level / 3));
        const isBomb = Math.random() < 0.14;
        const isExtra = !isBomb && Math.random() < 0.14;
        this.blocks.push({
          x: 14 + c * 53,
          y: 26 + r * 36,
          w: 48,
          h: 30,
          hp: isBomb || isExtra ? 1 : hp,
          maxHp: hp,
          kind: isBomb ? 'bomb' : (isExtra ? 'plus' : 'normal')
        });
      }
    }
    this.updateHUD();
  },
  advanceBoard() {
    this.blocks.forEach((b) => { b.y += 28; });
    const danger = this.blocks.some((b) => b.y + b.h >= 362);
    if (danger) {
      SFX.capture();
      this.lives--;
      this.blocks = this.blocks.filter((b) => b.y + b.h < 330);
      this.updateHUD();
      if (this.lives <= 0) {
        if (this.is2P || this.isBot) {
          cancelAnimationFrame(this.raf);
          return this.api.onWin(this.scores.at(0) >= this.scores.at(1) ? (this.isBot ? 'You (Brick Blast Champion!)' : '🔵 P1 Winner!') : (this.isBot ? 'Bot AI' : '🔴 P2 Winner!'));
        }
        Core.toast('💥 সব লাইফ শেষ! লেভেল আবার শুরু হচ্ছে...');
        this.setupLevel(this.level);
      } else {
        Core.toast(`⚠️ ব্লক নিচে নেমেছে! বাকি লাইফ: ❤️${this.lives}`);
      }
    }
  },
  updateHUD() {
    if (this.is2P || this.isBot) {
      const lbl = this.turn === 0 ? `Your Shot (🔵) • ❤️${this.lives}` : (this.isBot ? 'Bot Aiming...' : '🔴 P2 Shot');
      this.api.setTurn(lbl, this.turn === 0 ? '#059669' : '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 ${this.scores.at(0)} | 🔴 ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`Lvl ${this.level}/15 • ❤️${this.lives}`, '#d97706');
      this.api.updateScore(this.scores.at(0), 0, `Score: ${this.scores.at(0)} • 💣${this.ballCount}`);
    }
  },
  fireVolley(ang, fromRemote = false) {
    if (this.shooting || window.isGamePaused) return;
    SFX.move();
    this.aimAng = ang;
    this.shooting = true;
    this.spawnQueue = this.ballCount;
    this.spawnTick = 0;
    this.nextCannonX = null;
    if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'fire', ang: Number(ang.toFixed(3)) });
  },
  doBotShot() {
    if (this.shooting || window.isGamePaused) return;
    const lowest = this.blocks.slice().sort((a, b) => b.y - a.y).at(0);
    const tx = lowest ? (lowest.x + lowest.w / 2) : (80 + Math.random() * 180);
    const ty = lowest ? (lowest.y + lowest.h / 2) : 120;
    const ang = Math.atan2(ty - 385, tx - this.cannonX) + (Math.random() - 0.5) * 0.08;
    this.fireVolley(ang, false);
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'fire') this.fireVolley(st.ang, true);
  },
  triggerBomb(bx, by, slot) {
    SFX.goal();
    Core.spawnParticles(this.particles, bx, by, '#ef4444', 24);
    for (let k = this.blocks.length - 1; k >= 0; k--) {
      const nb = this.blocks.at(k);
      if (Math.hypot((nb.x + 24) - bx, (nb.y + 15) - by) < 88) {
        this.scores.splice(slot, 1, this.scores.at(slot) + 15);
        this.blocks.splice(k, 1);
      }
    }
  },
  loop() {
    if (!this.canvas) return;
    if (!window.isGamePaused && this.shooting) {
      if (this.spawnQueue > 0 && ++this.spawnTick % 4 === 1) {
        this.spawnQueue--;
        this.balls.push({ x: this.cannonX, y: 385, vx: Math.cos(this.aimAng) * 9.6, vy: Math.sin(this.aimAng) * 9.6, r: 6 });
      }
      const activeSlot = (this.is2P || this.isBot) ? this.turn : 0;
      for (let i = this.balls.length - 1; i >= 0; i--) {
        const b = this.balls.at(i);
        b.x += b.vx; b.y += b.vy;
        if (b.x < 16) { b.x = 16; b.vx = Math.abs(b.vx); }
        if (b.x > 324) { b.x = 324; b.vx = -Math.abs(b.vx); }
        if (b.y < 16) { b.y = 16; b.vy = Math.abs(b.vy); }
        for (let j = this.blocks.length - 1; j >= 0; j--) {
          const bl = this.blocks.at(j);
          if (b.x + 6 > bl.x && b.x - 6 < bl.x + bl.w && b.y + 6 > bl.y && b.y - 6 < bl.y + bl.h) {
            const minO = Math.min(b.x + 6 - bl.x, bl.x + bl.w - (b.x - 6), b.y + 6 - bl.y, bl.y + bl.h - (b.y - 6));
            if (minO === b.x + 6 - bl.x || minO === bl.x + bl.w - (b.x - 6)) b.vx *= -1; else b.vy *= -1;
            bl.hp--;
            this.scores.splice(activeSlot, 1, this.scores.at(activeSlot) + 10);
            SFX.click();
            if (bl.hp <= 0) {
              const cx = bl.x + 24, cy = bl.y + 15, kind = bl.kind;
              this.blocks.splice(j, 1);
              SFX.coin();
              if (kind === 'bomb') this.triggerBomb(cx, cy, activeSlot);
              else if (kind === 'plus') { this.ballCount++; Core.toast('🟢 +1 Extra Ball!'); }
              else Core.spawnParticles(this.particles, cx, cy, '#fde047', 10);
            }
            this.updateHUD(); break;
          }
        }
        if (b.y >= 392) {
          if (this.nextCannonX === null) this.nextCannonX = Math.max(25, Math.min(315, b.x));
          this.balls.splice(i, 1);
        }
      }
      if (this.spawnQueue === 0 && this.balls.length === 0) {
        this.shooting = false;
        if (this.nextCannonX !== null) this.cannonX = this.nextCannonX;
        if (this.blocks.length === 0) {
          SFX.win();
          this.scores.splice(activeSlot, 1, this.scores.at(activeSlot) + 150);
          if (this.level < 15) {
            if (this.api.unlockLevel) this.api.unlockLevel(this.level + 1);
            Core.toast(`🎉 Level ${this.level} Cleared! পরবর্তী লেভেল...`);
            this.setupLevel(this.level + 1);
          } else {
            cancelAnimationFrame(this.raf);
            return this.api.onWin(this.scores.at(0) >= this.scores.at(1) ? '🔵 P1 (Brick Blast Master!)' : '🔴 P2 (Brick Blast Master!)');
          }
        } else {
          this.advanceBoard();
          if (this.is2P || this.isBot) {
            this.turn = 1 - this.turn;
            this.updateHUD();
            if (this.isBot && this.turn === 1) setTimeout(() => this.doBotShot(), 700);
          }
        }
      }
    }
    const ctx = this.ctx;
    ctx.fillStyle = '#04130f'; ctx.fillRect(0, 0, 340, 410);
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 3; ctx.strokeRect(8, 8, 324, 394);
    if (!this.shooting) {
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)'; ctx.lineWidth = 2; ctx.setLineDash(new Array(7, 6));
      ctx.beginPath(); ctx.moveTo(this.cannonX, 385); ctx.lineTo(this.cannonX + Math.cos(this.aimAng) * 165, 385 + Math.sin(this.aimAng) * 165); ctx.stroke();
      ctx.setLineDash(new Array());
    }
    this.blocks.forEach((bl) => {
      if (bl.kind === 'bomb') ctx.fillStyle = '#dc2626';
      else if (bl.kind === 'plus') ctx.fillStyle = '#059669';
      else {
        const r = Math.min(1, bl.hp / Math.max(1, bl.maxHp));
        ctx.fillStyle = r > 0.6 ? '#f97316' : r > 0.3 ? '#eab308' : '#3b82f6';
      }
      ctx.beginPath(); ctx.roundRect(bl.x, bl.y, bl.w, bl.h, 6); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
      const txt = bl.kind === 'bomb' ? '💣' : (bl.kind === 'plus' ? '+1' : String(bl.hp));
      ctx.fillText(txt, bl.x + bl.w / 2, bl.y + 20);
    });
    ctx.fillStyle = this.turn === 0 ? '#38bdf8' : '#f43f5e';
    ctx.beginPath(); ctx.arc(this.cannonX, 388, 12, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#fde047';
    this.balls.forEach((b) => { ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); });
    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
