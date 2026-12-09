window.GameModules = window.GameModules || {};
window.GameModules.blockfit = {
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.isBot = !this.is2P && api.mode !== 'solo';
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.turn = 0;
    this.scores = new Array(0, 0);
    this.selectedIdx = 0;
    this.grid = Array.from({ length: 10 }, () => Array(10).fill(null));

    this.shapes = new Array(
      { cells: new Array([0, 0]), color: '#38bdf8' },
      { cells: new Array([0, 0], [0, 1]), color: '#10b981' },
      { cells: new Array([0, 0], [1, 0]), color: '#10b981' },
      { cells: new Array([0, 0], [0, 1], [0, 2]), color: '#f59e0b' },
      { cells: new Array([0, 0], [1, 0], [2, 0]), color: '#f59e0b' },
      { cells: new Array([0, 0], [0, 1], [1, 0], [1, 1]), color: '#fde047' },
      { cells: new Array([0, 0], [1, 0], [1, 1]), color: '#a855f7' },
      { cells: new Array([0, 1], [1, 0], [1, 1]), color: '#a855f7' },
      { cells: new Array([0, 0], [0, 1], [0, 2], [0, 3]), color: '#ec4899' },
      { cells: new Array([0, 0], [1, 0], [2, 0], [3, 0]), color: '#ec4899' },
      { cells: new Array([0, 0], [0, 1], [0, 2], [1, 1]), color: '#ef4444' },
      { cells: new Array([0, 0], [0, 1], [1, 1], [1, 2]), color: '#14b8a6' },
      { cells: new Array([0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]), color: '#f97316' }
    );

    this.setupBoard();
  },
  setupBoard() {
    this.turn = 0;
    this.scores = new Array(0, 0);
    this.targetScore = this.level * 300;
    this.grid = Array.from({ length: 10 }, () => Array(10).fill(null));

    if (!this.is2P && !this.isBot && this.level > 1) {
      const preBlocks = Math.min(18, (this.level - 1) * 2);
      for (let i = 0; i < preBlocks; i++) {
        const r = 4 + Math.floor(Math.random() * 6);
        const c = Math.floor(Math.random() * 10);
        this.grid[r][c] = '#475569';
      }
    }

    this.rollTray();
    this.render();
    this.updateHUD();
  },
  rollTray() {
    this.tray = new Array();
    for (let i = 0; i < 3; i++) {
      const s = this.shapes.at(Math.floor(Math.random() * this.shapes.length));
      this.tray.push({ cells: s.cells, color: s.color, used: false });
    }
    this.selectedIdx = 0;
  },
  selectPiece(idx) {
    if (window.isGamePaused) return;
    if (this.isOnline && this.turn !== this.mySlot) return;
    if (this.isBot && this.turn === 1) return;
    if (this.tray.at(idx) && !this.tray.at(idx).used) {
      SFX.click();
      this.selectedIdx = idx;
      this.render();
    }
  },
  canPlace(piece, r, c) {
    if (!piece || piece.used) return false;
    for (const [dr, dc] of piece.cells) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= 10 || nc < 0 || nc >= 10 || this.grid[nr][nc] !== null) {
        return false;
      }
    }
    return true;
  },
  hasAnyValidMove() {
    for (const p of this.tray) {
      if (p.used) continue;
      for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 10; c++) {
          if (this.canPlace(p, r, c)) return true;
        }
      }
    }
    return false;
  },
  placeAt(r, c, fromRemote = false) {
    if (window.isGamePaused) return;
    if (this.isOnline && !fromRemote && this.turn !== this.mySlot) return;
    if (this.isBot && !fromRemote && this.turn === 1) return;

    const piece = this.tray.at(this.selectedIdx);
    if (!this.canPlace(piece, r, c)) {
      if (!fromRemote) SFX.capture();
      return;
    }

    SFX.move();
    const cellColor = this.is2P ? (this.turn === 0 ? '#10b981' : '#38bdf8') : piece.color;
    for (const [dr, dc] of piece.cells) {
      this.grid[r + dr][c + dc] = cellColor;
    }
    piece.used = true;

    let gained = piece.cells.length * 10;
    const fullRows = new Array();
    const fullCols = new Array();

    for (let i = 0; i < 10; i++) {
      if (this.grid[i].every((v) => v !== null)) fullRows.push(i);
      let colFull = true;
      for (let j = 0; j < 10; j++) {
        if (this.grid[j][i] === null) { colFull = false; break; }
      }
      if (colFull) fullCols.push(i);
    }

    const cleared = fullRows.length + fullCols.length;
    if (cleared > 0) {
      SFX.coin();
      gained += cleared * 100 + (cleared > 1 ? cleared * 50 : 0);
      fullRows.forEach((ri) => {
        for (let ci = 0; ci < 10; ci++) this.grid[ri][ci] = null;
      });
      fullCols.forEach((ci) => {
        for (let ri = 0; ri < 10; ri++) this.grid[ri][ci] = null;
      });
    }

    const activeIdx = this.is2P || this.isBot ? this.turn : 0;
    this.scores.splice(activeIdx, 1, this.scores.at(activeIdx) + gained);

    if (this.tray.every((p) => p.used)) {
      this.rollTray();
    } else {
      const nextAvail = this.tray.findIndex((p) => !p.used);
      if (nextAvail !== -1) this.selectedIdx = nextAvail;
    }

    if (this.isOnline && !fromRemote) {
      this.api.syncMove({
        grid: this.grid,
        tray: this.tray,
        selectedIdx: this.selectedIdx,
        turn: 1 - this.turn,
        scores: this.scores
      });
    }

    if (!this.is2P && !this.isBot && this.scores.at(0) >= this.targetScore) {
      SFX.win();
      this.render();
      if (this.level < 12) {
        this.api.unlockLevel(this.level + 1);
        Core.toast(`🎉 Stage ${this.level} Cleared!`);
        this.level++;
        setTimeout(() => this.setupBoard(), 650);
      } else {
        return this.api.onWin('P1 (Block Master - 12 Stages!)');
      }
      return;
    }

    if (!this.hasAnyValidMove()) {
      SFX.win();
      this.render();
      if (this.is2P || this.isBot) {
        const winTxt = this.scores.at(0) >= this.scores.at(1)
          ? (this.isBot ? 'You (Block Master)' : '🔵 P1 (Block Master)')
          : (this.isBot ? 'Bot AI' : '🔴 P2 (Block Master)');
        return this.api.onWin(winTxt);
      }
      Core.toast('🧱 আর জায়গা নেই! আবার চেষ্টা করুন');
      setTimeout(() => this.setupBoard(), 800);
      return;
    }

    if (this.is2P || this.isBot) {
      this.turn = 1 - this.turn;
    }

    this.render();
    this.updateHUD();

    if (this.isBot && this.turn === 1) {
      setTimeout(() => this.doBotMove(), 600);
    } else if (this.isOnline && window.onlineAutoBot && this.turn === this.mySlot) {
      setTimeout(() => this.doBotMove(), 600);
    }
  },
  doBotMove() {
    if (window.isGamePaused) return;
    for (let idx = 0; idx < this.tray.length; idx++) {
      const p = this.tray.at(idx);
      if (p.used) continue;
      for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 10; c++) {
          if (this.canPlace(p, r, c)) {
            this.selectedIdx = idx;
            this.placeAt(r, c, false);
            return;
          }
        }
      }
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (Array.isArray(st.grid)) this.grid = st.grid;
    if (Array.isArray(st.tray)) this.tray = st.tray;
    if (typeof st.selectedIdx === 'number') this.selectedIdx = st.selectedIdx;
    if (typeof st.turn === 'number') this.turn = st.turn;
    if (Array.isArray(st.scores)) this.scores = st.scores;
    this.render();
    this.updateHUD();
  },
  updateHUD() {
    if (this.is2P) {
      const lbl = this.turn === 0
        ? (this.isOnline && this.mySlot === 0 ? 'Your Turn (P1)' : 'P1 Turn')
        : (this.isOnline && this.mySlot === 1 ? 'Your Turn (P2)' : 'P2 Turn');
      this.api.setTurn(lbl, this.turn === 0 ? '#059669' : '#2563eb');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.isBot) {
      this.api.setTurn(this.turn === 0 ? 'Your Turn' : 'Bot Thinking...', this.turn === 0 ? '#059669' : '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `You: ${this.scores.at(0)} | Bot: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`Stage ${this.level}/12`, '#059669');
      this.api.updateScore(this.scores.at(0), 0, `Score: ${this.scores.at(0)}/${this.targetScore}`);
    }
  },
  render() {
    let boardHtml = '<div style="display:grid; grid-template-columns:repeat(10, 29px); gap:2px; background:#022c22; padding:6px; border-radius:14px; border:2px solid #f59e0b; box-shadow:0 8px 20px rgba(0,0,0,0.4);">';
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 10; c++) {
        const val = this.grid[r][c];
        const bg = val ? val : '#064e3b';
        boardHtml += `<div onclick="GameModules.blockfit.placeAt(${r},${c})" style="width:29px; height:29px; border-radius:5px; background:${bg}; border:1px solid rgba(255,255,255,0.08); cursor:pointer;"></div>`;
      }
    }
    boardHtml += '</div>';
    this.api.stage.innerHTML = boardHtml;

    let trayHtml = '<div style="display:flex; justify-content:center; gap:10px; align-items:center;">';
    this.tray.forEach((p, idx) => {
      const active = idx === this.selectedIdx && !p.used;
      const border = active ? '2px solid #fde047' : '1px solid rgba(255,255,255,0.18)';
      const opacity = p.used ? '0.25' : '1';
      let mini = '<div style="display:grid; grid-template-columns:repeat(3, 14px); gap:2px;">';
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const has = p.cells.some(([dr, dc]) => dr === r && dc === c);
          mini += `<div style="width:14px; height:14px; border-radius:3px; background:${has ? p.color : 'transparent'};"></div>`;
        }
      }
      mini += '</div>';
      trayHtml += `<div onclick="GameModules.blockfit.selectPiece(${idx})" style="padding:8px 10px; border-radius:12px; background:rgba(6,78,59,0.75); border:${border}; opacity:${opacity}; cursor:pointer;">${mini}</div>`;
    });
    trayHtml += '</div>';
    this.api.controls.innerHTML = trayHtml;
  },
  destroy() {}
};
