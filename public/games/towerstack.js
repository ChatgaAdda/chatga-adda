window.GameModules = window.GameModules || {};
window.GameModules.towerstack = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.isBot = !this.is2P && api.mode !== 'solo';
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.turn = 0;
    this.scores = new Array(0, 0);
    this.gameEnded = false;

    if (api && api.unlockLevel) {
      for (let lv = 1; lv <= 12; lv++) api.unlockLevel(lv);
    }

    api.stage.innerHTML = `<canvas id="bsCanvas" width="320" height="420" style="width:100%; max-width:345px; height:auto; border-radius:16px; border:2.5px solid #f59e0b; touch-action:none;"></canvas>`;
    api.controls.innerHTML = '<div style="text-align:center; color:#fde047; font-size:12.5px; font-weight:800; padding-bottom:24px;">🫧 ৩+ বাবল মেলালেই বোনাস শট! ট্যাপ বা ড্র্যাগ করে ফাটান!</div>';

    this.canvas = document.getElementById('bsCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.palette = new Array('#ef4444', '#3b82f6', '#10b981', '#eab308', '#a855f7');
    this.aimAng = -Math.PI / 2;

    const updateAim = (cx, cy) => {
      if (window.isGamePaused || this.gameEnded || this.shot) return;
      if (this.isBot && this.turn === 1) return;
      if (this.isOnline && this.turn !== this.mySlot) return;
      const r = this.canvas.getBoundingClientRect();
      const nx = ((cx - r.left) / r.width) * 320;
      const ny = ((cy - r.top) / r.height) * 420;
      this.aimAng = Math.max(-2.85, Math.min(-0.29, Math.atan2(Math.min(-25, ny - 382), nx - 160)));
    };

    this.canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); updateAim(e.clientX, e.clientY); });
    this.canvas.addEventListener('pointermove', (e) => { if (e.buttons === 1) { e.preventDefault(); updateAim(e.clientX, e.clientY); } });
    this.canvas.addEventListener('pointerup', (e) => {
      if (window.isGamePaused || this.gameEnded || this.shot) return;
      if (this.isBot && this.turn === 1) return;
      if (this.isOnline && this.turn !== this.mySlot) return;
      updateAim(e.clientX, e.clientY);
      this.fireBubble(this.aimAng, false);
    });

    this.setupBoard();
    this.raf = requestAnimationFrame(() => this.loop());
  },

  setupBoard() {
    this.cols = 9;
    this.rows = 11;
    this.rad = 16;
    this.turn = 0;
    this.gameEnded = false;
    this.targetScore = (this.is2P || this.isBot) ? 250 : (140 + this.level * 30);
    this.grid = Array.from({ length: this.rows }, () => Array(this.cols).fill(null));
    const initRows = Math.min(6, 3 + Math.floor(this.level / 3));
    for (let r = 0; r < initRows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (r % 2 === 1 && c === this.cols - 1) continue;
        this.grid[r][c] = this.palette.at(Math.floor(Math.random() * this.palette.length));
      }
    }
    this.shot = null;
    this.curColor = this.pickAvailableColor();
    this.nextColor = this.pickAvailableColor();
    this.updateHUD();
  },
  pickAvailableColor() {
    const present = new Set();
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.grid[r][c]) present.add(this.grid[r][c]);
      }
    }
    const arr = Array.from(present);
    return arr.length > 0 ? arr.at(Math.floor(Math.random() * arr.length)) : this.palette.at(0);
  },
  cellPos(r, c) {
    const offset = (r % 2 === 1) ? this.rad : 0;
    return { x: 24 + c * (this.rad * 2) + offset, y: 26 + r * (this.rad * 1.75) };
  },
  fireBubble(ang, fromRemote = false) {
    if (this.shot || this.gameEnded) return;
    SFX.move();
    this.aimAng = ang;
    const nextC = this.pickAvailableColor();
    this.shot = {
      x: 160,
      y: 382,
      vx: Math.cos(ang) * 10.5,
      vy: Math.sin(ang) * 10.5,
      color: this.curColor,
      owner: (this.is2P || this.isBot) ? this.turn : 0
    };
    this.curColor = this.nextColor;
    this.nextColor = nextC;
    if (this.isOnline && !fromRemote) {
      this.api.syncMove({ type: 'fire', ang: Number(ang.toFixed(3)), curColor: this.curColor, nextColor: this.nextColor });
    }
  },
  doBotShot() {
    if (this.shot || window.isGamePaused || this.gameEnded) return;
    let bestAng = -Math.PI / 2 + (Math.random() - 0.5) * 0.7;
    for (let r = this.rows - 1; r >= 0; r--) {
      for (let c = 0; c < this.cols; c++) {
        if (this.grid[r][c] === this.curColor) {
          const p = this.cellPos(r, c);
          bestAng = Math.atan2(p.y - 382, p.x - 160) + (Math.random() - 0.5) * 0.08;
          return this.fireBubble(Math.max(-2.8, Math.min(-0.34, bestAng)), false);
        }
      }
    }
    this.fireBubble(bestAng, false);
  },
  snapBubble(sx, sy, color, owner) {
    let bestR = 0, bestC = 0, bestD = 9999;
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (r % 2 === 1 && c === this.cols - 1) continue;
        if (this.grid[r][c] !== null) continue;
        const p = this.cellPos(r, c);
        const d = Math.hypot(sx - p.x, sy - p.y);
        if (d < bestD) { bestD = d; bestR = r; bestC = c; }
      }
    }
    this.grid[bestR][bestC] = color;
    const matched = this.findCluster(bestR, bestC, color);
    const earnedBonusShot = matched.length >= 3;

    if (earnedBonusShot) {
      SFX.coin();
      matched.forEach((cell) => {
        const p = this.cellPos(cell.r, cell.c);
        Core.spawnParticles(this.particles, p.x, p.y, color, 8);
        this.grid[cell.r][cell.c] = null;
      });
      const pts = matched.length * 15;
      this.scores.splice(owner, 1, this.scores.at(owner) + pts);
      const bonusTxt = (this.is2P || this.isBot) ? ' • বোনাস শট!' : '';
      Core.toast(`🫧 ${matched.length} Bubbles! +${pts}${bonusTxt}`);
    } else {
      SFX.click();
    }

    const remCount = this.grid.flat().filter((x) => x !== null).length;
    if (remCount === 0 || (!this.is2P && !this.isBot && this.scores.at(0) >= this.targetScore)) {
      SFX.win();
      if (!this.is2P && !this.isBot) {
        if (this.level < 12) {
          if (this.api.unlockLevel) this.api.unlockLevel(this.level + 1);
          Core.toast(`🎉 Bubble Stage ${this.level} Cleared!`);
          this.level++;
          return this.setupBoard();
        }
        this.gameEnded = true;
        cancelAnimationFrame(this.raf);
        return this.api.onWin('P1 (Bubble Royal Master - 12 Stages!)');
      }
    }

    if ((this.is2P || this.isBot) && this.scores.at(owner) >= this.targetScore) {
      this.gameEnded = true;
      SFX.win();
      cancelAnimationFrame(this.raf);
      const winTxt = owner === 0
        ? (this.isBot ? `🔵 আপনি জয়ী! (${this.scores.at(0)} pts)` : `🔵 P1 জয়ী! (${this.scores.at(0)} pts)`)
        : (this.isBot ? `🤖 Smart Bot জয়ী! (${this.scores.at(1)} pts)` : `🔴 P2 জয়ী! (${this.scores.at(1)} pts)`);
      if (this.isOnline) this.api.syncMove({ type: 'win', winnerText: winTxt });
      return this.api.onWin(winTxt);
    }

    if (this.grid.at(this.rows - 1).some((x) => x !== null)) {
      SFX.capture();
      Core.toast('⚠️ বাবল নিচে নেমে গেছে! বোর্ড রিসেট...');
      return this.setupBoard();
    }

    if (this.is2P || this.isBot) {
      if (!earnedBonusShot) {
        this.turn = 1 - this.turn;
      }
      this.updateHUD();
      if (this.isBot && this.turn === 1) {
        setTimeout(() => this.doBotShot(), 650);
      } else if (this.isOnline && window.onlineAutoBot && this.turn === this.mySlot) {
        setTimeout(() => this.doBotShot(), 650);
      }
    } else {
      this.updateHUD();
    }
  },

  findCluster(sr, sc, color) {
    const visited = new Set();
    const stack = new Array({ r: sr, c: sc });
    const res = new Array();
    while (stack.length > 0) {
      const cur = stack.pop();
      const key = `${cur.r},${cur.c}`;
      if (visited.has(key)) continue;
      visited.add(key);
      if (this.grid[cur.r][cur.c] !== color) continue;
      res.push(cur);
      const p1 = this.cellPos(cur.r, cur.c);
      for (let nr = Math.max(0, cur.r - 1); nr <= Math.min(this.rows - 1, cur.r + 1); nr++) {
        for (let nc = 0; nc < this.cols; nc++) {
          if (nr % 2 === 1 && nc === this.cols - 1) continue;
          const p2 = this.cellPos(nr, nc);
          if (Math.hypot(p1.x - p2.x, p1.y - p2.y) <= this.rad * 2.3) {
            stack.push({ r: nr, c: nc });
          }
        }
      }
    }
    return res;
  },
  updateHUD() {
    if (this.is2P) {
      const lbl = this.turn === 0
        ? (this.isOnline && this.mySlot === 0 ? 'Your Shot (🔵 P1)' : '🔵 P1 Shot')
        : (this.isOnline && this.mySlot === 1 ? 'Your Shot (🔴 P2)' : '🔴 P2 Shot');
      this.api.setTurn(lbl, this.turn === 0 ? '#059669' : '#2563eb');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)}/${this.targetScore} | 🔴 P2: ${this.scores.at(1)}/${this.targetScore}`);
    } else if (this.isBot) {
      this.api.setTurn(this.turn === 0 ? 'Your Shot' : 'Bot Aiming...', this.turn === 0 ? '#059669' : '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `You: ${this.scores.at(0)}/${this.targetScore} | Bot: ${this.scores.at(1)}/${this.targetScore}`);
    } else {
      this.api.setTurn(`Stage ${this.level}/12`, '#059669');
      this.api.updateScore(this.scores.at(0), 0, `Score: ${this.scores.at(0)}/${this.targetScore}`);
    }
  },
  onRemoteState(st) {
    if (!st || this.gameEnded) return;
    if (st.type === 'win') {
      this.gameEnded = true;
      cancelAnimationFrame(this.raf);
      return this.api.onWin(st.winnerText);
    }
    if (st.type === 'fire') {
      this.fireBubble(st.ang, true);
      if (st.curColor) this.curColor = st.curColor;
      if (st.nextColor) this.nextColor = st.nextColor;
    }
  },
  loop() {
    if (!this.canvas || this.gameEnded) return;
    if (!window.isGamePaused && this.shot) {
      this.shot.x += this.shot.vx;
      this.shot.y += this.shot.vy;
      if (this.shot.x <= 18) { this.shot.x = 18; this.shot.vx = Math.abs(this.shot.vx); SFX.click(); }
      if (this.shot.x >= 302) { this.shot.x = 302; this.shot.vx = -Math.abs(this.shot.vx); SFX.click(); }

      let hit = this.shot.y <= 26;
      if (!hit) {
        for (let r = 0; r < this.rows && !hit; r++) {
          for (let c = 0; c < this.cols; c++) {
            if (!this.grid[r][c]) continue;
            const p = this.cellPos(r, c);
            if (Math.hypot(this.shot.x - p.x, this.shot.y - p.y) <= this.rad * 1.82) {
              hit = true;
              break;
            }
          }
        }
      }
      if (hit) {
        const s = this.shot;
        this.shot = null;
        this.snapBubble(s.x, s.y, s.color, s.owner);
      }
    }

    const ctx = this.ctx;
    ctx.fillStyle = '#04130f'; ctx.fillRect(0, 0, 320, 420);
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2.5; ctx.strokeRect(6, 6, 308, 408);

    ctx.strokeStyle = 'rgba(239, 68, 68, 0.45)'; ctx.setLineDash(new Array(6, 6));
    ctx.beginPath(); ctx.moveTo(10, 342); ctx.lineTo(310, 342); ctx.stroke();
    ctx.setLineDash(new Array());

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const col = this.grid[r][c];
        if (!col) continue;
        const p = this.cellPos(r, c);
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x, p.y, this.rad - 1, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(p.x - 4, p.y - 4, 4, 0, Math.PI * 2); ctx.fill();
      }
    }

    if (!this.shot) {
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.7)'; ctx.lineWidth = 2; ctx.setLineDash(new Array(6, 6));
      ctx.beginPath(); ctx.moveTo(160, 382); ctx.lineTo(160 + Math.cos(this.aimAng) * 145, 382 + Math.sin(this.aimAng) * 145); ctx.stroke();
      ctx.setLineDash(new Array());
    }

    if (this.shot) {
      ctx.fillStyle = this.shot.color; ctx.beginPath(); ctx.arc(this.shot.x, this.shot.y, this.rad - 1, 0, Math.PI * 2); ctx.fill();
    }

    ctx.fillStyle = this.curColor; ctx.beginPath(); ctx.arc(160, 382, this.rad + 1, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.5; ctx.stroke();

    ctx.fillStyle = this.nextColor; ctx.beginPath(); ctx.arc(215, 390, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();

    Core.updateAndDrawParticles(ctx, this.particles);
    if (!this.gameEnded) this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
