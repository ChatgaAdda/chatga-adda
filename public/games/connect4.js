window.GameModules = window.GameModules || {};
window.GameModules.connect4 = {
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.isBot = !this.is2P;
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.rows = 6; this.cols = 7;
    this.scores = new Array(0, 0);
    this.turn = 0; this.locked = false;
    api.controls.innerHTML = '<div style="text-align:center; color:#fde047; font-size:13px; font-weight:800;">🔴🟡 যেকোনো কলামে ট্যাপ করে ৪টি গুটি মেলান!</div>';
    this.setupBoard();
  },
  setupBoard() {
    this.turn = 0; this.locked = false; this.winCells = new Array();
    this.board = Array.from({ length: this.rows }, () => Array(this.cols).fill(0));
    this.render(); this.updateHUD();
  },
  getLowestEmptyRow(col) {
    for (let r = this.rows - 1; r >= 0; r--) if (this.board[r][col] === 0) return r;
    return -1;
  },
  dropDisc(col, fromRemote = false) {
    if (this.isOnline && window.onlineAutoBot && this.turn === this.mySlot) setTimeout(() => this.doBotMove(), 600);
    if (window.isGamePaused || this.locked) return;
    if (this.isOnline && !fromRemote && this.turn !== this.mySlot) return;
    if (this.isBot && !fromRemote && this.turn === 1) return;
    const r = this.getLowestEmptyRow(col);
    if (r === -1) return;
    SFX.move();
    const playerVal = this.turn + 1;
    this.board[r][col] = playerVal;
    const winLine = this.checkWin(r, col, playerVal);
    if (winLine) {
      this.locked = true; this.winCells = winLine; SFX.win();
      this.scores.splice(this.turn, 1, this.scores.at(this.turn) + 1);
      this.render(); this.updateHUD();
      if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'drop', col });
      if (!this.is2P && this.api.mode === 'solo') {
        if (this.turn === 0) {
          if (this.level < 12) { this.api.unlockLevel(this.level + 1); Core.toast(`🎉 Stage ${this.level} Cleared!`); this.level++; setTimeout(() => this.setupBoard(), 900); }
          else setTimeout(() => this.api.onWin('P1 (Connect 4 Grandmaster!)'), 650);
        } else { Core.toast('🤖 বট ৪টি মিলিয়েছে! আবার খেলুন'); setTimeout(() => this.setupBoard(), 900); }
        return;
      }
      if (this.isOnline) { Core.toast('🎉 রাউন্ড জয়! নতুন বোর্ড...'); setTimeout(() => this.setupBoard(), 1100); return; }
      setTimeout(() => this.api.onWin(this.turn === 0 ? (this.isBot ? 'You (Connect 4 Master!)' : '🟡 P1 Winner!') : (this.isBot ? 'Bot AI' : '🔴 P2 Winner!')), 750);
      return;
    }
    if (this.board.at(0).every((c) => c !== 0)) {
      Core.toast('🤝 ড্র! নতুন বোর্ড...'); setTimeout(() => this.setupBoard(), 900); return;
    }
    this.turn = 1 - this.turn;
    this.render(); this.updateHUD();
    if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'drop', col });
    if (this.isBot && this.turn === 1) setTimeout(() => this.doBotMove(), 500);
  },
  checkWin(r, c, val) {
    const dirs = new Array(new Array(0, 1), new Array(1, 0), new Array(1, 1), new Array(1, -1));
    for (const d of dirs) {
      const dr = d.at(0), dc = d.at(1), line = new Array(`${r},${c}`);
      for (let s = 1; s < 4; s++) { const nr = r + dr * s, nc = c + dc * s; if (nr >= 0 && nr < 6 && nc >= 0 && nc < 7 && this.board[nr][nc] === val) line.push(`${nr},${nc}`); else break; }
      for (let s = 1; s < 4; s++) { const nr = r - dr * s, nc = c - dc * s; if (nr >= 0 && nr < 6 && nc >= 0 && nc < 7 && this.board[nr][nc] === val) line.push(`${nr},${nc}`); else break; }
      if (line.length >= 4) return line;
    }
    return null;
  },
  doBotMove() {
    if (window.isGamePaused || this.locked || this.turn !== 1) return;
    const valid = new Array();
    for (let c = 0; c < 7; c++) if (this.getLowestEmptyRow(c) !== -1) valid.push(c);
    if (valid.length === 0) return;
    for (const c of valid) { const r = this.getLowestEmptyRow(c); this.board[r][c] = 2; const w = this.checkWin(r, c, 2); this.board[r][c] = 0; if (w) return this.dropDisc(c, true); }
    for (const c of valid) { const r = this.getLowestEmptyRow(c); this.board[r][c] = 1; const w = this.checkWin(r, c, 1); this.board[r][c] = 0; if (w) return this.dropDisc(c, true); }
    const sorted = valid.slice().sort((a, b) => Math.abs(3 - a) - Math.abs(3 - b));
    this.dropDisc(Math.random() < 0.7 ? sorted.at(0) : valid.at(Math.floor(Math.random() * valid.length)), true);
  },
  onRemoteState(st) { if (st && st.type === 'drop') this.dropDisc(st.col, true); },
  updateHUD() {
    if (this.is2P) {
      this.api.setTurn(this.turn === 0 ? '🟡 P1 Turn' : '🔴 P2 Turn', this.turn === 0 ? '#d97706' : '#dc2626');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🟡 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(this.turn === 0 ? 'Your Turn (🟡)' : 'Bot Thinking...', this.turn === 0 ? '#059669' : '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `You: ${this.scores.at(0)} | Bot: ${this.scores.at(1)}`);
    }
  },
  render() {
    let html = '<div style="background:linear-gradient(145deg,#1d4ed8,#1e3a8a); padding:10px; border-radius:18px; border:3px solid #f59e0b;"><div style="display:grid; grid-template-columns:repeat(7, 38px); gap:5px;">';
    for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) {
      const v = this.board[r][c], bg = v === 1 ? '#eab308' : (v === 2 ? '#dc2626' : '#04130f');
      html += `<div onclick="GameModules.connect4.dropDisc(${c})" style="width:38px; height:38px; border-radius:50%; background:${bg}; border:1.5px solid rgba(255,255,255,0.2); cursor:pointer;"></div>`;
    }
    this.api.stage.innerHTML = html + '</div></div>';
  },
  destroy() { this.locked = true; }
};
