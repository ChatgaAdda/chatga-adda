window.GameModules = window.GameModules || {};
window.GameModules.bowling = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.isBot = !this.is2P && api.mode !== 'solo';
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.turn = 0;
    this.bagsLeft = 4;
    this.scores = new Array(0, 0);
    this.lastSync = 0;

    api.stage.innerHTML = `<canvas id="chCanvas" width="330" height="420" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    api.controls.innerHTML = '<div style="text-align:center; color:#fde047; font-size:12.5px; font-weight:800;">🎒 ব্যাগটি ওপরের দিকে সোয়াইপ করে বোর্ডের গর্তে (Hole: +3, Board: +1) ফেলুন!</div>';

    this.canvas = document.getElementById('chCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.landedBags = new Array();
    this.setupBoard();

    const getPos = (e) => {
      const r = this.canvas.getBoundingClientRect();
      const t = e.touches ? e.touches.at(0) : e;
      return { x: (t.clientX - r.left) * (330 / r.width), y: (t.clientY - r.top) * (420 / r.height) };
    };

    const down = (e) => {
      e.preventDefault();
      if (window.isGamePaused || this.bag.flying) return;
      if (this.isBot && this.turn === 1) return;
      if (this.isOnline && this.turn !== this.mySlot) return;
      const p = getPos(e);
      if (p.y > 270) { this.dragStart = p; this.dragCurr = p; }
    };

    const move = (e) => {
      e.preventDefault();
      if (!this.dragStart) return;
      this.dragCurr = getPos(e);
    };

    const up = () => {
      if (!this.dragStart || !this.dragCurr) return;
      const dx = this.dragCurr.x - this.dragStart.x;
      const dy = this.dragCurr.y - this.dragStart.y;
      if (dy < -25) {
        const vx = Math.max(-5.5, Math.min(5.5, dx * 0.055));
        const vy = Math.max(-15.5, Math.min(-8.5, dy * 0.088));
        this.tossBag(vx, vy, false);
      }
      this.dragStart = null; this.dragCurr = null;
    };

    this.canvas.addEventListener('pointerdown', down);
    this.canvas.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    this.cleanup = () => window.removeEventListener('pointerup', up);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupBoard() {
    this.turn = 0;
    this.bagsLeft = 4;
    this.scores = new Array(0, 0);
    this.landedBags = new Array();
    this.targetPts = this.is2P ? 21 : (8 + this.level * 2);
    this.board = {
      x: 165, y: 132, w: 124, h: 176,
      holeX: 165, holeY: 88, holeR: 18,
      vx: (!this.is2P && this.level >= 3) ? (0.8 + this.level * 0.14) : 0
    };
    this.wind = (!this.is2P && this.level >= 2) ? Number(((Math.random() - 0.5) * 0.12).toFixed(3)) : 0;
    this.resetBag();
    this.updateHUD();
  },
  resetBag() {
    this.bag = { x: 165, y: 368, vx: 0, vy: 0, scale: 1, flying: false, frames: 0 };
  },
  tossBag(vx, vy, fromRemote) {
    if (this.bag.flying) return;
    SFX.move();
    this.bag.vx = vx; this.bag.vy = vy; this.bag.flying = true; this.bag.frames = 0;
    if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'toss', vx: Number(vx.toFixed(3)), vy: Number(vy.toFixed(3)) });
  },
  updateHUD() {
    const icons = '🎒'.repeat(this.bagsLeft);
    if (this.is2P) {
      const lbl = this.turn === 0 ? `P1 Toss ${icons}` : `P2 Toss ${icons}`;
      this.api.setTurn(lbl, this.turn === 0 ? '#059669' : '#2563eb');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.isBot) {
      this.api.setTurn(this.turn === 0 ? `Your Toss ${icons}` : 'Bot Tossing...', this.turn === 0 ? '#059669' : '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `You: ${this.scores.at(0)} | Bot: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`Stage ${this.level}/12`, '#059669');
      this.api.updateScore(this.scores.at(0), 0, `Pts: ${this.scores.at(0)}/${this.targetPts} • ${icons}`);
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'toss') this.tossBag(st.vx, st.vy, true);
    else if (st.type === 'sync' && this.mySlot === 1) {
      if (st.board) { this.board.x = st.board.x; this.board.holeX = st.board.holeX; }
      if (st.bag) Object.assign(this.bag, st.bag);
      if (typeof st.turn === 'number') this.turn = st.turn;
      if (typeof st.bagsLeft === 'number') this.bagsLeft = st.bagsLeft;
      if (Array.isArray(st.scores)) this.scores = st.scores;
      if (Array.isArray(st.landedBags)) this.landedBags = st.landedBags;
      this.updateHUD();
    }
  },
  doBotToss() {
    if (this.bag.flying || window.isGamePaused) return;
    const err = this.api.mode === 'bot_hard' ? 8 : 24;
    const tx = this.board.holeX + (Math.random() - 0.5) * err;
    const ty = this.board.holeY + (Math.random() - 0.5) * err;
    const frames = 24;
    const vx = (tx - 165) / frames - 0.5 * this.wind * frames;
    const vy = ((ty - 368) / frames) - 0.5 * 0.18 * frames;
    this.tossBag(vx, vy, false);
  },

  finishToss() {
    const bx = this.bag.x, by = this.bag.y;
    const distHole = Math.hypot(bx - this.board.holeX, by - this.board.holeY);
    const onBoard = Math.abs(bx - this.board.x) <= this.board.w / 2 && Math.abs(by - this.board.y) <= this.board.h / 2;
    let pts = 0;

    if (distHole <= this.board.holeR + 4) {
      pts = 3;
      SFX.goal();
      Core.spawnParticles(this.particles, this.board.holeX, this.board.holeY, '#fde047', 22);
      Core.toast('🕳️ CORNHOLE! +3 Points!');
    } else if (onBoard) {
      pts = 1;
      SFX.coin();
      Core.spawnParticles(this.particles, bx, by, '#38bdf8', 12);
      this.landedBags.push({ ox: bx - this.board.x, oy: by - this.board.y, color: this.turn === 0 ? '#38bdf8' : '#f43f5e' });
      Core.toast('🪵 On The Board! +1 Point');
    } else {
      SFX.capture();
      Core.toast('❌ বোর্ডের বাইরে পড়েছে!');
    }

    const activeSlot = (this.is2P || this.isBot) ? this.turn : 0;
    this.scores.splice(activeSlot, 1, this.scores.at(activeSlot) + pts);
    this.bagsLeft--;

    if (!this.is2P && !this.isBot) {
      if (this.scores.at(0) >= this.targetPts) {
        SFX.win();
        if (this.level < 12) {
          this.api.unlockLevel(this.level + 1);
          Core.toast(`🎉 Cornhole Stage ${this.level} Cleared!`);
          this.level++; this.setupBoard(); return;
        }
        cancelAnimationFrame(this.raf);
        return this.api.onWin('P1 (Cornhole Master - 12 Stages!)');
      }
      if (this.bagsLeft <= 0) {
        Core.toast('🎒 ৪টি ব্যাগ শেষ! নতুন রাউন্ড...');
        this.bagsLeft = 4; this.landedBags = new Array();
      }
      this.resetBag(); this.updateHUD(); return;
    }

    if (!this.isOnline && this.scores.at(activeSlot) >= this.targetPts) {
      SFX.win(); cancelAnimationFrame(this.raf);
      return this.api.onWin(activeSlot === 0 ? (this.isBot ? 'You (Cornhole King!)' : '🔵 P1 (Cornhole King!)') : (this.isBot ? 'Bot AI' : '🔴 P2 (Cornhole King!)'));
    }

    if (this.bagsLeft <= 0) {
      this.turn = 1 - this.turn;
      this.bagsLeft = 4;
      this.landedBags = new Array();
    }
    this.resetBag(); this.updateHUD();
    if (this.isBot && this.turn === 1) setTimeout(() => this.doBotToss(), 750);
    else if (this.isOnline && window.onlineAutoBot && this.turn === this.mySlot) setTimeout(() => this.doBotToss(), 750);
  },
  loop() {
    if (!this.canvas) return;
    const now = performance.now();
    if (!window.isGamePaused) {
      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        if (this.board.vx !== 0) {
          this.board.x += this.board.vx;
          if (this.board.x < 92) { this.board.x = 92; this.board.vx = Math.abs(this.board.vx); }
          if (this.board.x > 238) { this.board.x = 238; this.board.vx = -Math.abs(this.board.vx); }
          this.board.holeX = this.board.x;
        }
        if (this.bag.flying) {
          this.bag.frames++;
          this.bag.vx += this.wind;
          this.bag.x += this.bag.vx;
          this.bag.y += this.bag.vy;
          this.bag.vy += 0.18;
          this.bag.scale = Math.max(0.55, 1 - this.bag.frames * 0.018);
          if (this.bag.frames >= 24 || this.bag.y <= 35) {
            this.bag.flying = false;
            this.finishToss();
          }
        }
        if (this.isOnline && now - this.lastSync > 55) {
          this.lastSync = now;
          this.api.syncMove({ type: 'sync', turn: this.turn, bagsLeft: this.bagsLeft, scores: this.scores, landedBags: this.landedBags, board: { x: Math.round(this.board.x), holeX: Math.round(this.board.holeX) }, bag: { x: Math.round(this.bag.x), y: Math.round(this.bag.y), scale: this.bag.scale, flying: this.bag.flying } });
        }
      }
    }

    const ctx = this.ctx;
    ctx.fillStyle = '#065f46'; ctx.fillRect(0, 0, 330, 420);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2;
    ctx.strokeRect(12, 12, 306, 396);

    // Cornhole Wooden Platform
    const bx = this.board.x - this.board.w / 2, by = this.board.y - this.board.h / 2;
    ctx.fillStyle = '#78350f'; ctx.fillRect(bx - 4, by + 6, this.board.w + 8, this.board.h);
    ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.roundRect(bx, by, this.board.w, this.board.h, 12); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();

    // Target Hole
    ctx.fillStyle = '#090d16';
    ctx.beginPath(); ctx.arc(this.board.holeX, this.board.holeY, this.board.holeR, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.5; ctx.stroke();

    // Landed Bags
    this.landedBags.forEach((lb) => {
      ctx.fillStyle = lb.color;
      ctx.beginPath(); ctx.roundRect(this.board.x + lb.ox - 11, this.board.y + lb.oy - 11, 22, 22, 6); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke();
    });

    // Aim Line
    if (this.dragStart && this.dragCurr && !this.bag.flying) {
      const dx = this.dragCurr.x - this.dragStart.x, dy = this.dragCurr.y - this.dragStart.y;
      if (dy < -10) {
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.8)'; ctx.setLineDash(new Array(5, 5));
        ctx.beginPath(); ctx.moveTo(this.bag.x, this.bag.y); ctx.lineTo(this.bag.x + dx * 0.85, this.bag.y + dy * 0.85); ctx.stroke();
        ctx.setLineDash(new Array());
      }
    }

    // Active Bean Bag
    ctx.save(); ctx.translate(this.bag.x, this.bag.y); ctx.scale(this.bag.scale, this.bag.scale);
    ctx.fillStyle = this.turn === 0 ? '#0284c7' : '#e11d48';
    ctx.beginPath(); ctx.roundRect(-16, -16, 32, 32, 8); ctx.fill();
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.restore();

    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); if (this.cleanup) this.cleanup(); this.canvas = null; }
};

