window.GameModules = window.GameModules || {};
window.GameModules.blockfit = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.scores = new Array(0, 0);
    this.lastSync = 0;

    api.stage.innerHTML = `<canvas id="bfWallCanvas" width="340" height="410" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    if (api.mode === 'offline_p2') {
      api.controls.innerHTML =
        '<div style="display:grid; grid-template-columns:1fr 8px 1fr; gap:4px; align-items:center;">' +
          '<div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:4px;">' +
            '<button class="pad-btn" style="height:52px; font-size:16px;" onpointerdown="GameModules.blockfit.moveX(0,-1)">🔵◀</button>' +
            '<button class="fire-btn" style="height:52px; border-radius:12px; font-size:15px;" onpointerdown="GameModules.blockfit.rotate(0)">🔄</button>' +
            '<button class="pad-btn" style="height:52px; font-size:16px;" onpointerdown="GameModules.blockfit.moveX(0,1)">▶🔵</button>' +
          '</div>' +
          '<div style="width:2px; height:48px; background:#f59e0b; margin:0 auto;"></div>' +
          '<div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:4px;">' +
            '<button class="pad-btn" style="height:52px; font-size:16px;" onpointerdown="GameModules.blockfit.moveX(1,-1)">🔴◀</button>' +
            '<button class="fire-btn" style="height:52px; border-radius:12px; font-size:15px;" onpointerdown="GameModules.blockfit.rotate(1)">🔄</button>' +
            '<button class="pad-btn" style="height:52px; font-size:16px;" onpointerdown="GameModules.blockfit.moveX(1,1)">▶🔴</button>' +
          '</div>' +
        '</div>';
    } else {
      const slot = this.isOnline ? this.mySlot : 0;
      api.controls.innerHTML =
        '<div style="display:grid; grid-template-columns:1fr 1.2fr 1fr 1fr; gap:8px;">' +
          `<button class="pad-btn" style="height:52px; font-size:20px;" onpointerdown="GameModules.blockfit.moveX(${slot},-1)">◀</button>` +
          `<button class="fire-btn" style="height:52px; border-radius:14px; font-size:15px;" onpointerdown="GameModules.blockfit.rotate(${slot})">🔄 ROTATE</button>` +
          `<button class="pad-btn" style="height:52px; font-size:20px;" onpointerdown="GameModules.blockfit.moveX(${slot},1)">▶</button>` +
          `<button class="full-btn btn-gold" style="height:52px; margin:0; font-size:15px;" onpointerdown="GameModules.blockfit.dropFast(${slot})">⬇️ DROP</button>` +
        '</div>';
    }

    this.canvas = document.getElementById('bfWallCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.shapes = new Array(
      { mat: new Array(new Array(1, 1, 1, 1)), col: '#38bdf8' },
      { mat: new Array(new Array(1, 1), new Array(1, 1)), col: '#fde047' },
      { mat: new Array(new Array(0, 1, 0), new Array(1, 1, 1)), col: '#a855f7' },
      { mat: new Array(new Array(1, 0, 0), new Array(1, 1, 1)), col: '#f97316' },
      { mat: new Array(new Array(0, 0, 1), new Array(1, 1, 1)), col: '#10b981' },
      { mat: new Array(new Array(1, 1, 0), new Array(0, 1, 1)), col: '#ef4444' }
    );
    this.setupBoards();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupBoards() {
    this.cols = 8;
    this.rows = 16;
    this.targetScore = this.level * 250;
    this.boards = new Array(
      Array.from({ length: this.rows }, () => Array(this.cols).fill(null)),
      Array.from({ length: this.rows }, () => Array(this.cols).fill(null))
    );
    this.pieces = new Array(this.newPiece(), this.newPiece());
    this.dropTick = 0;
    this.botTick = 0;
    this.updateHUD();
  },
  newPiece() {
    const s = this.shapes.at(Math.floor(Math.random() * this.shapes.length));
    return { mat: s.mat.map((r) => r.slice()), col: s.col, x: 3, y: 0 };
  },
  collide(board, p, ox = 0, oy = 0, mat = p.mat) {
    for (let r = 0; r < mat.length; r++) {
      for (let c = 0; c < mat.at(r).length; c++) {
        if (!mat.at(r).at(c)) continue;
        const nx = p.x + c + ox, ny = p.y + r + oy;
        if (nx < 0 || nx >= this.cols || ny >= this.rows) return true;
        if (ny >= 0 && board[ny][nx] !== null) return true;
      }
    }
    return false;
  },
  moveX(slot, dx, fromRemote = false) {
    if (window.isGamePaused) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    const p = this.pieces.at(slot), b = this.boards.at(slot);
    if (p && !this.collide(b, p, dx, 0)) {
      p.x += dx; SFX.click();
      if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'mx', slot, x: p.x });
    }
  },
  rotate(slot, fromRemote = false) {
    if (window.isGamePaused) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    const p = this.pieces.at(slot), b = this.boards.at(slot);
    if (!p) return;
    const rotMat = p.mat.at(0).map((_, idx) => p.mat.map((row) => row.at(idx)).reverse());
    if (!this.collide(b, p, 0, 0, rotMat)) {
      p.mat = rotMat; SFX.move();
      if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'rot', slot, mat: p.mat });
    }
  },
  dropFast(slot, fromRemote = false) {
    if (window.isGamePaused) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    this.stepDown(slot);
    if (this.isOnline && !fromRemote) {
      this.api.syncMove({ type: 'board_state', slot, board: this.boards.at(slot), piece: this.pieces.at(slot), score: this.scores.at(slot) });
    }
  },
  stepDown(slot) {
    const p = this.pieces.at(slot), b = this.boards.at(slot);
    if (!p) return;
    if (!this.collide(b, p, 0, 1)) {
      p.y++;
    } else {
      for (let r = 0; r < p.mat.length; r++) {
        for (let c = 0; c < p.mat.at(r).length; c++) {
          if (p.mat.at(r).at(c) && p.y + r >= 0) b[p.y + r][p.x + c] = p.col;
        }
      }
      SFX.click();
      let lines = 0;
      for (let r = this.rows - 1; r >= 0; r--) {
        if (b[r].every((cell) => cell !== null)) {
          b.splice(r, 1);
          b.unshift(Array(this.cols).fill(null));
          lines++; r++;
        }
      }
      const addPts = 15 + lines * 100;
      if (lines > 0) SFX.coin();
      this.scores.splice(slot, 1, this.scores.at(slot) + addPts);
      this.pieces.splice(slot, 1, this.newPiece());
      if (this.collide(b, this.pieces.at(slot), 0, 0)) {
        SFX.capture();
        if (this.isOnline) {
          this.boards.splice(slot, 1, Array.from({ length: this.rows }, () => Array(this.cols).fill(null)));
        } else if (!this.is2P && slot === 0) {
          Core.toast('💥 দেয়াল উপরে উঠে গেছে! আবার চেষ্টা করুন');
          this.scores.splice(0, 1, 0);
          this.setupBoards(); return;
        } else {
          cancelAnimationFrame(this.raf);
          return this.api.onWin(slot === 0 ? '🔴 P2 (Wall Fit Master!)' : '🔵 P1 (Wall Fit Master!)');
        }
      }
      this.updateHUD();
    }
  },
  updateHUD() {
    if (this.isOnline) {
      this.api.setTurn(this.mySlot === 0 ? 'Online (🔵 P1)' : 'Online (🔴 P2)', '#059669');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.is2P) {
      this.api.setTurn('Wall Fit 1v1', '#059669');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`Wall ${this.level}/12`, '#059669');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `You: ${this.scores.at(0)}/${this.targetScore} | Bot: ${this.scores.at(1)}`);
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'mx' && st.slot !== this.mySlot) {
      this.pieces.at(st.slot).x = st.x;
    } else if (st.type === 'rot' && st.slot !== this.mySlot) {
      this.pieces.at(st.slot).mat = st.mat;
    } else if (st.type === 'board_state' && st.slot !== this.mySlot) {
      if (Array.isArray(st.board)) this.boards.splice(st.slot, 1, st.board);
      if (st.piece) this.pieces.splice(st.slot, 1, st.piece);
      if (typeof st.score === 'number') this.scores.splice(st.slot, 1, st.score);
      this.updateHUD();
    }
  },
  loop() {
    if (!this.canvas) return;
    const now = performance.now();
    if (!window.isGamePaused) {
      this.dropTick++;
      const spd = Math.max(16, 36 - this.level * 1.5);
      if (this.dropTick % Math.floor(spd) === 0) {
        if (this.isOnline) {
          this.stepDown(this.mySlot);
          this.api.syncMove({ type: 'board_state', slot: this.mySlot, board: this.boards.at(this.mySlot), piece: this.pieces.at(this.mySlot), score: this.scores.at(this.mySlot) });
        } else {
          this.stepDown(0);
          this.stepDown(1);
        }
      }

      if (!this.is2P || (this.isOnline && window.onlineAutoBot)) {
        const botSlot = !this.is2P ? 1 : this.mySlot;
        this.botTick++;
        if (this.botTick % 20 === 0) {
          const bp = this.pieces.at(botSlot), bb = this.boards.at(botSlot);
          let bestX = bp.x, maxY = -1;
          for (let tx = 0; tx <= this.cols - bp.mat.at(0).length; tx++) {
            const testP = { ...bp, x: tx };
            while (!this.collide(bb, testP, 0, 1)) testP.y++;
            if (testP.y > maxY) { maxY = testP.y; bestX = tx; }
          }
          if (bp.x < bestX) this.moveX(botSlot, 1, !this.isOnline);
          else if (bp.x > bestX) this.moveX(botSlot, -1, !this.isOnline);
          else if (Math.random() < 0.25) this.rotate(botSlot, !this.isOnline);
        }
      }

      if (!this.isOnline && !this.is2P && this.scores.at(0) >= this.targetScore) {
        SFX.win();
        if (this.level < 12) {
          this.api.unlockLevel(this.level + 1);
          Core.toast(`🎉 Wall Stage ${this.level} Cleared!`);
          this.level++; this.setupBoards();
        } else {
          cancelAnimationFrame(this.raf);
          return this.api.onWin('P1 (Falling Wall Champion - 12 Stages!)');
        }
      }

      if (this.isOnline && now - this.lastSync > 120) {
        this.lastSync = now;
        this.api.syncMove({ type: 'board_state', slot: this.mySlot, board: this.boards.at(this.mySlot), piece: this.pieces.at(this.mySlot), score: this.scores.at(this.mySlot) });
      }
    }

    const ctx = this.ctx;
    ctx.fillStyle = '#04130f'; ctx.fillRect(0, 0, 340, 410);
    const drawGrid = (slot, ox, label, borderCol) => {
      const sz = 19, b = this.boards.at(slot), p = this.pieces.at(slot);
      ctx.fillStyle = '#0f172a'; ctx.fillRect(ox, 34, this.cols * sz, this.rows * sz);
      ctx.strokeStyle = borderCol; ctx.lineWidth = 2; ctx.strokeRect(ox, 34, this.cols * sz, this.rows * sz);
      ctx.fillStyle = borderCol; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(label, ox + (this.cols * sz) / 2, 22);
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          if (b[r][c]) {
            ctx.fillStyle = b[r][c];
            ctx.fillRect(ox + c * sz + 1, 34 + r * sz + 1, sz - 2, sz - 2);
          }
        }
      }
      if (p) {
        for (let r = 0; r < p.mat.length; r++) {
          for (let c = 0; c < p.mat.at(r).length; c++) {
            if (p.mat.at(r).at(c)) {
              ctx.fillStyle = p.col;
              ctx.fillRect(ox + (p.x + c) * sz + 1, 34 + (p.y + r) * sz + 1, sz - 2, sz - 2);
            }
          }
        }
      }
    };
    drawGrid(0, 12, this.isOnline && this.mySlot === 0 ? '🔵 YOU (P1)' : '🔵 PLAYER 1', '#10b981');
    drawGrid(1, 176, this.isOnline && this.mySlot === 1 ? '🔴 YOU (P2)' : (this.is2P ? '🔴 PLAYER 2' : '🤖 SMART BOT'), '#f43f5e');
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
