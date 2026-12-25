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
    this.gameEnded = false;
    this.lastSync = 0;

    if (api && api.unlockLevel) {
      for (let lv = 1; lv <= 12; lv++) api.unlockLevel(lv);
    }

    api.stage.innerHTML = `<canvas id="chCanvas" width="330" height="420" style="width:100%; max-width:350px; height:auto; border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    api.controls.innerHTML = '<div style="text-align:center; color:#fde047; font-size:12.5px; font-weight:800; padding-bottom:24px;">🎒 সোয়াইপ করে গর্তে (+3) বা বোর্ডে (+1) ফেলুন • First to 21!</div>';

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
      if (window.isGamePaused || this.gameEnded || this.bag.flying) return;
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
    this.gameEnded = false;
    this.targetPts = (this.is2P || this.isBot) ? 21 : (9 + this.level * 2);
    this.board = {
      x: 165, y: 132, w: 124, h: 176,
      holeX: 165, holeY: 88, holeR: 19,
      vx: (!this.is2P && this.level >= 3) ? (0.75 + this.level * 0.12) : 0
    };
    this.wind = (!this.is2P && this.level >= 2) ? Number(((Math.random() - 0.5) * 0.1).toFixed(3)) : 0;
    this.resetBag();
    this.updateHUD();
  },
  resetBag() {
    this.bag = { x: 165, y: 368, vx: 0, vy: 0, scale: 1, flying: false, frames: 0 };
  },
  tossBag(vx, vy, fromRemote) {
    if (this.bag.flying || this.gameEnded) return;
    SFX.move();
    this.bag.vx = vx; this.bag.vy = vy; this.bag.flying = true; this.bag.frames = 0;
    if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'toss', vx: Number(vx.toFixed(3)), vy: Number(vy.toFixed(3)) });
  },
  updateHUD() {
    const icons = '🎒'.repeat(this.bagsLeft);
    if (this.is2P) {
      const lbl = this.turn === 0 ? `P1 Toss ${icons}` : `P2 Toss ${icons}`;
      this.api.setTurn(lbl, this.turn === 0 ? '#059669' : '#2563eb');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)}/21 | 🔴 P2: ${this.scores.at(1)}/21`);
    } else if (this.isBot) {
      this.api.setTurn(this.turn === 0 ? `Your Toss ${icons}` : 'Bot Tossing...', this.turn === 0 ? '#059669' : '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `You: ${this.scores.at(0)}/21 | Bot: ${this.scores.at(1)}/21`);
    } else {
      this.api.setTurn(`Stage ${this.level}/12`, '#059669');
      this.api.updateScore(this.scores.at(0), 0, `Pts: ${this.scores.at(0)}/${this.targetPts} • ${icons}`);
    }
  },
  onRemoteState(st) {
    if (!st || this.gameEnded) return;
    if (st.type === 'win') {
      this.gameEnded = true;
      cancelAnimationFrame(this.raf);
      if (st.winnerSlot === this.mySlot) return this.api.onWin(this.mySlot === 0 ? '🔵 P1 (Cornhole King!)' : '🔴 P2 (Cornhole King!)');
      Core.toast('❌ প্রতিপক্ষ ২১ পয়েন্ট করে জয়ী হয়েছে!');
      return;
    }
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
    if (this.bag.flying || window.isGamePaused || this.gameEnded) return;
    const roll = Math.random();
    let tx = this.board.holeX;
    let ty = this.board.holeY;
    if (roll < 0.22) {
      tx += (Math.random() - 0.5) * 14;
      ty += (Math.random() - 0.5) * 14;
    } else if (roll < 0.72) {
      tx += (Math.random() - 0.5) * 78;
      ty = this.board.y + 15 + (Math.random() - 0.5) * 65;
    } else {
      tx += (Math.random() < 0.5 ? -1 : 1) * (72 + Math.random() * 28);
      ty += (Math.random() - 0.5) * 50;
    }
    const frames = 24;
    const vx = (tx - 165) / frames - 0.5 * this.wind * frames;
    const vy = ((ty - 368) / frames) - 0.5 * 0.18 * frames;
    this.tossBag(vx, vy, false);
  },

  finishToss() {
    if (this.gameEnded) return;
    const bx = this.bag.x, by = this.bag.y;
    const distHole = Math.hypot(bx - this.board.holeX, by - this.board.holeY);
    const onBoard = Math.abs(bx - this.board.x) <= this.board.w / 2 && Math.abs(by - this.board.y) <= this.board.h / 2;
    const activeSlot = (this.is2P || this.isBot) ? this.turn : 0;
    let pts = 0;

    for (let k = this.landedBags.length - 1; k >= 0; k--) {
      const lb = this.landedBags.at(k);
      const lbx = this.board.x + lb.ox, lby = this.board.y + lb.oy;
      if (Math.hypot(bx - lbx, by - lby) < 24) {
        lb.oy -= 18;
        if (Math.hypot(this.board.x + lb.ox - this.board.holeX, this.board.y + lb.oy - this.board.holeY) <= this.board.holeR + 5) {
          this.landedBags.splice(k, 1);
          const ownerSlot = lb.slot || 0;
          this.scores.splice(ownerSlot, 1, this.scores.at(ownerSlot) + 2);
          Core.toast('🔥 ধাক্কা লেগে আগের ব্যাগ গর্তে পড়েছে! +2 Bonus!');
        }
      }
    }

    if (distHole <= this.board.holeR + 5) {
      pts = 3;
      SFX.goal();
      Core.spawnParticles(this.particles, this.board.holeX, this.board.holeY, '#fde047', 24);
      Core.toast('🕳️ CORNHOLE! +3 Points!');
    } else if (onBoard) {
      pts = 1;
      SFX.coin();
      Core.spawnParticles(this.particles, bx, by, '#38bdf8', 12);
      this.landedBags.push({ ox: bx - this.board.x, oy: by - this.board.y, slot: activeSlot, color: activeSlot === 0 ? '#38bdf8' : '#f43f5e' });
      Core.toast('🪵 On The Board! +1 Point');
    } else {
      SFX.capture();
      Core.toast('❌ বোর্ডের বাইরে পড়েছে!');
    }

    this.scores.splice(activeSlot, 1, this.scores.at(activeSlot) + pts);
    this.bagsLeft--;

    if (!this.is2P && !this.isBot) {
      if (this.scores.at(0) >= this.targetPts) {
        SFX.win();
        if (this.level < 12) {
          if (this.api.unlockLevel) this.api.unlockLevel(this.level + 1);
          Core.toast(`🎉 Cornhole Stage ${this.level} Cleared!`);
          this.level++; this.setupBoard(); return;
        }
        this.gameEnded = true;
        cancelAnimationFrame(this.raf);
        return this.api.onWin('P1 (Cornhole Master - 12 Stages!)');
      }
      if (this.bagsLeft <= 0) {
        Core.toast('🎒 ৪টি ব্যাগ শেষ! নতুন রাউন্ড...');
        this.bagsLeft = 4; this.landedBags = new Array();
      }
      this.resetBag(); this.updateHUD(); return;
    }

    if (this.scores.at(0) >= this.targetPts || this.scores.at(1) >= this.targetPts) {
      this.gameEnded = true;
      SFX.win();
      cancelAnimationFrame(this.raf);
      const winSlot = this.scores.at(0) >= this.targetPts ? 0 : 1;
      if (this.isOnline) {
        this.api.syncMove({ type: 'win', winnerSlot: winSlot });
        if (winSlot === this.mySlot) return this.api.onWin(winSlot === 0 ? '🔵 P1 (Cornhole King!)' : '🔴 P2 (Cornhole King!)');
        return;
      }
      return this.api.onWin(winSlot === 0 ? (this.isBot ? '🔵 You (Cornhole King!)' : '🔵 P1 (Cornhole King!)') : (this.isBot ? '🤖 Smart Bot' : '🔴 P2 (Cornhole King!)'));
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
    if (!this.canvas || this.gameEnded) return;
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

    if (this.wind !== 0) {
      ctx.fillStyle = '#fde047'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      const wDir = this.wind > 0 ? '➡️' : '⬅️';
      ctx.fillText(`🌬️ Wind: ${wDir} ${Math.abs(Math.round(this.wind * 100))}`, 165, 28);
    }

    const bx = this.board.x - this.board.w / 2, by = this.board.y - this.board.h / 2;
    ctx.fillStyle = '#78350f'; ctx.fillRect(bx - 4, by + 6, this.board.w + 8, this.board.h);
    ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.roundRect(bx, by, this.board.w, this.board.h, 12); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();

    ctx.fillStyle = '#090d16';
    ctx.beginPath(); ctx.arc(this.board.holeX, this.board.holeY, this.board.holeR, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.5; ctx.stroke();

    this.landedBags.forEach((lb) => {
      ctx.fillStyle = lb.color;
      ctx.beginPath(); ctx.roundRect(this.board.x + lb.ox - 11, this.board.y + lb.oy - 11, 22, 22, 6); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke();
    });

    if (this.dragStart && this.dragCurr && !this.bag.flying) {
      const dx = this.dragCurr.x - this.dragStart.x, dy = this.dragCurr.y - this.dragStart.y;
      if (dy < -10) {
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.8)'; ctx.setLineDash(new Array(5, 5));
        ctx.beginPath(); ctx.moveTo(this.bag.x, this.bag.y); ctx.lineTo(this.bag.x + dx * 0.85, this.bag.y + dy * 0.85); ctx.stroke();
        ctx.setLineDash(new Array());
      }
    }

    ctx.save(); ctx.translate(this.bag.x, this.bag.y); ctx.scale(this.bag.scale, this.bag.scale);
    ctx.fillStyle = this.turn === 0 ? '#0284c7' : '#e11d48';
    ctx.beginPath(); ctx.roundRect(-16, -16, 32, 32, 8); ctx.fill();
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.restore();

    Core.updateAndDrawParticles(ctx, this.particles);
    if (!this.gameEnded) this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); if (this.cleanup) this.cleanup(); this.canvas = null; }
};
