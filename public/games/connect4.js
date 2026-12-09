window.GameModules = window.GameModules || {};
window.GameModules.connect4 = {
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.isBot = !this.is2P && api.mode !== 'solo';
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.rows = 6;
    this.cols = 7;
    this.scores = new Array(0, 0);
    this.turn = 0;
    this.locked = false;

    api.controls.innerHTML = '<div style="text-align:center; color:#fde047; font-size:13px; font-weight:800;">🔴🟡 যেকোনো কলামে ট্যাপ করে ৪টি গুটি পাশাপাশি, উপর-নিচ বা কোনাকুনি মেলান!</div>';
    this.setupBoard();
  },
  setupBoard() {
    this.turn = 0;
    this.locked = false;
    this.winCells = new Array();
    this.board = Array.from({ length: this.rows }, () => Array(this.cols).fill(0));

    if (!this.is2P && !this.isBot && this.level > 1) {
      const preDrops = Math.min(8, Math.floor(this.level / 2) * 2);
      for (let i = 0; i < preDrops; i++) {
        const c = (i * 2 + this.level) % this.cols;
        const r = this.getLowestEmptyRow(c);
        if (r !== -1) {
          this.board[r][c] = i % 2 === 0 ? 1 : 2;
        }
      }
    }

    this.render();
    this.updateHUD();
  },
  getLowestEmptyRow(col) {
    for (let r = this.rows - 1; r >= 0; r--) {
      if (this.board[r][col] === 0) return r;
    }
    return -1;
  },
  dropDisc(col, fromRemote = false) {
    if (window.isGamePaused || this.locked) return;
    if (this.isOnline && !fromRemote && this.turn !== this.mySlot) return;
    if (this.isBot && !fromRemote && this.turn === 1) return;

    const r = this.getLowestEmptyRow(col);
    if (r === -1) {
      if (!fromRemote) SFX.capture();
      return;
    }

    SFX.move();
    const playerVal = this.turn + 1;
    this.board[r][col] = playerVal;

    const winLine = this.checkWin(r, col, playerVal);
    if (winLine) {
      this.locked = true;
      this.winCells = winLine;
      SFX.win();
      this.scores.splice(this.turn, 1, this.scores.at(this.turn) + 1);
      this.render();
      this.updateHUD();

      if (this.isOnline && !fromRemote) {
        this.api.syncMove({ type: 'drop', col });
      }

      if (!this.is2P && !this.isBot) {
        if (this.turn === 0) {
          if (this.level < 12) {
            this.api.unlockLevel(this.level + 1);
            Core.toast(`🎉 Stage ${this.level} Cleared!`);
            this.level++;
            setTimeout(() => this.setupBoard(), 900);
          } else {
            setTimeout(() => this.api.onWin('P1 (Connect 4 Grandmaster - 12 Stages!)'), 650);
          }
        } else {
          Core.toast('🤖 বট ৪টি মিলিয়ে ফেলেছে! আবার চেষ্টা করুন');
          setTimeout(() => this.setupBoard(), 900);
        }
        return;
      }

      if (this.isOnline) {
        Core.toast(this.turn === 0 ? '🟡 P1 Round Won! নতুন রাউন্ড...' : '🔴 P2 Round Won! নতুন রাউন্ড...');
        setTimeout(() => this.setupBoard(), 1100);
        return;
      }

      const winTxt = this.turn === 0
        ? (this.isBot ? 'You (Connect 4 Master!)' : '🟡 P1 (Connect 4 Master!)')
        : (this.isBot ? 'Bot AI' : '🔴 P2 (Connect 4 Master!)');
      setTimeout(() => this.api.onWin(winTxt), 750);
      return;
    }

    const isDraw = this.board.at(0).every((cell) => cell !== 0);
    if (isDraw) {
      SFX.capture();
      Core.toast('🤝 বোর্ড পূর্ণ! ড্র হয়েছে, নতুন বোর্ড...');
      if (this.isOnline && !fromRemote) {
        this.api.syncMove({ type: 'drop', col });
      }
      setTimeout(() => this.setupBoard(), 900);
      return;
    }

    this.turn = 1 - this.turn;
    this.render();
    this.updateHUD();

    if (this.isOnline && !fromRemote) {
      this.api.syncMove({ type: 'drop', col });
    }

    if ((!this.is2P) && this.turn === 1) {
      setTimeout(() => this.doBotMove(), 550);
    } else if (this.isOnline && window.onlineAutoBot && this.turn === this.mySlot) {
      setTimeout(() => this.doBotMove(), 550);
    }
  },
  checkWin(r, c, val) {
    const dirs = new Array(
      new Array(0, 1),
      new Array(1, 0),
      new Array(1, 1),
      new Array(1, -1)
    );
    for (const d of dirs) {
      const dr = d.at(0);
      const dc = d.at(1);
      const line = new Array(`${r},${c}`);
      for (let step = 1; step < 4; step++) {
        const nr = r + dr * step;
        const nc = c + dc * step;
        if (nr >= 0 && nr < this.rows && nc >= 0 && nc < this.cols && this.board[nr][nc] === val) {
          line.push(`${nr},${nc}`);
        } else break;
      }
      for (let step = 1; step < 4; step++) {
        const nr = r - dr * step;
        const nc = c - dc * step;
        if (nr >= 0 && nr < this.rows && nc >= 0 && nc < this.cols && this.board[nr][nc] === val) {
          line.push(`${nr},${nc}`);
        } else break;
      }
      if (line.length >= 4) return line;
    }
    return null;
  },
  doBotMove() {
    if (window.isGamePaused || this.locked) return;
    const validCols = new Array();
    for (let c = 0; c < this.cols; c++) {
      if (this.getLowestEmptyRow(c) !== -1) validCols.push(c);
    }
    if (validCols.length === 0) return;

    const myVal = this.turn + 1;
    const oppVal = (1 - this.turn) + 1;

    // 1. Check immediate winning move
    for (const c of validCols) {
      const r = this.getLowestEmptyRow(c);
      this.board[r][c] = myVal;
      const win = this.checkWin(r, c, myVal);
      this.board[r][c] = 0;
      if (win) {
        this.dropDisc(c, false);
        return;
      }
    }

    // 2. Block opponent winning move
    if (this.api.mode !== 'bot_easy') {
      for (const c of validCols) {
        const r = this.getLowestEmptyRow(c);
        this.board[r][c] = oppVal;
        const oppWin = this.checkWin(r, c, oppVal);
        this.board[r][c] = 0;
        if (oppWin) {
          this.dropDisc(c, false);
          return;
        }
      }
    }

    // 3. Prefer center columns
    const sorted = validCols.slice().sort((a, b) => Math.abs(3 - a) - Math.abs(3 - b));
    const pick = (this.api.mode === 'bot_hard' && Math.random() < 0.75)
      ? sorted.at(0)
      : validCols.at(Math.floor(Math.random() * validCols.length));
    this.dropDisc(pick, false);
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'drop' && typeof st.col === 'number') {
      this.dropDisc(st.col, true);
    }
  },
  updateHUD() {
    if (this.is2P) {
      const lbl = this.turn === 0
        ? (this.isOnline && this.mySlot === 0 ? 'Your Turn (🟡 P1)' : '🟡 P1 Turn')
        : (this.isOnline && this.mySlot === 1 ? 'Your Turn (🔴 P2)' : '🔴 P2 Turn');
      this.api.setTurn(lbl, this.turn === 0 ? '#d97706' : '#dc2626');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🟡 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.isBot) {
      this.api.setTurn(this.turn === 0 ? 'Your Turn (🟡)' : 'Bot Thinking... (🔴)', this.turn === 0 ? '#059669' : '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `You: ${this.scores.at(0)} | Bot: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`Stage ${this.level}/12`, '#059669');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `Wins: ${this.scores.at(0)}`);
    }
  },
  render() {
    let html = '<div style="background:linear-gradient(145deg,#1d4ed8,#1e3a8a); padding:10px; border-radius:18px; border:3px solid #f59e0b; box-shadow:0 10px 24px rgba(0,0,0,0.45);">';
    html += '<div style="display:grid; grid-template-columns:repeat(7, 38px); gap:5px;">';
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const val = this.board[r][c];
        const isWin = this.winCells.includes(`${r},${c}`);
        let bg = '#04130f';
        let shadow = 'inset 0 3px 6px rgba(0,0,0,0.75)';
        if (val === 1) {
          bg = 'radial-gradient(circle at 30% 30%, #fef08a, #eab308)';
          shadow = isWin ? '0 0 12px #ffffff, 0 0 18px #fde047' : '0 2px 5px rgba(0,0,0,0.5)';
        } else if (val === 2) {
          bg = 'radial-gradient(circle at 30% 30%, #fca5a5, #dc2626)';
          shadow = isWin ? '0 0 12px #ffffff, 0 0 18px #ef4444' : '0 2px 5px rgba(0,0,0,0.5)';
        }
        const border = isWin ? '2.5px solid #ffffff' : '1.5px solid rgba(255,255,255,0.18)';
        html += `<div onclick="GameModules.connect4.dropDisc(${c})" style="width:38px; height:38px; border-radius:50%; background:${bg}; box-shadow:${shadow}; border:${border}; cursor:pointer;"></div>`;
      }
    }
    html += '</div></div>';
    this.api.stage.innerHTML = html;
  },
  destroy() {
    this.locked = true;
  }
};
