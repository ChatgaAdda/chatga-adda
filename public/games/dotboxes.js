window.GameModules = window.GameModules || {};
window.GameModules.dotboxes = {
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.isBot = !this.is2P && api.mode !== 'solo';
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.turn = 0;
    this.scores = new Array(0, 0);
    this.locked = false;
    this.botTimer = null;

    if (api && api.unlockLevel) {
      for (let lv = 1; lv <= 12; lv++) api.unlockLevel(lv);
    }

    api.controls.innerHTML = '<div style="text-align:center; color:#fde047; font-size:12.5px; font-weight:800; padding-bottom:24px;">🔲 দুটি ডটের মাঝের লাইনে ট্যাপ করে ঘর (Box) দখল করুন! ঘর বানালে বোনাস চাল পাবেন।</div>';
    this.setupBoard();
  },
  setupBoard() {
    clearTimeout(this.botTimer);
    this.turn = 0;
    this.scores = new Array(0, 0);
    this.locked = false;
    this.lastLine = '';
    this.gridSize = (!this.is2P && !this.isBot && this.level <= 3) ? 4 : 5;
    this.hLines = Array.from({ length: this.gridSize + 1 }, () => Array(this.gridSize).fill(0));
    this.vLines = Array.from({ length: this.gridSize }, () => Array(this.gridSize + 1).fill(0));
    this.boxes = Array.from({ length: this.gridSize }, () => Array(this.gridSize).fill(0));

    if (!this.is2P && !this.isBot && this.level > 1) {
      const preMoves = Math.min(10, this.level);
      for (let i = 0; i < preMoves; i++) {
        const r = (i * 2) % this.gridSize;
        const c = (i + 1) % this.gridSize;
        if (this.hLines[r][c] === 0) this.hLines[r][c] = (i % 2) + 1;
      }
    }

    this.render();
    this.updateHUD();
  },
  selectLine(type, r, c, fromRemote = false) {
    if (window.isGamePaused || this.locked) return;
    if (this.isOnline && !fromRemote && this.turn !== this.mySlot) return;
    if (this.isBot && !fromRemote && this.turn === 1) return;

    if (type === 'h') {
      if (this.hLines[r][c] !== 0) return;
      this.hLines[r][c] = this.turn + 1;
    } else {
      if (this.vLines[r][c] !== 0) return;
      this.vLines[r][c] = this.turn + 1;
    }

    this.lastLine = `${type}_${r}_${c}`;
    SFX.move();
    let captured = 0;
    const ownerVal = this.turn + 1;

    for (let br = 0; br < this.gridSize; br++) {
      for (let bc = 0; bc < this.gridSize; bc++) {
        if (this.boxes[br][bc] === 0) {
          const top = this.hLines[br][bc] !== 0;
          const bot = this.hLines[br + 1][bc] !== 0;
          const left = this.vLines[br][bc] !== 0;
          const right = this.vLines[br][bc + 1] !== 0;
          if (top && bot && left && right) {
            this.boxes[br][bc] = ownerVal;
            captured++;
          }
        }
      }
    }

    if (captured > 0) {
      SFX.coin();
      this.scores.splice(this.turn, 1, this.scores.at(this.turn) + captured);
      if (this.turn === 0) Core.toast(`🎁 ঘর দখল (+${captured})! বোনাস চাল পেয়েছেন!`);
    } else {
      this.turn = 1 - this.turn;
    }

    if (this.isOnline && !fromRemote) {
      this.api.syncMove({ type, r, c });
    }

    this.render();
    this.updateHUD();
    const totalBoxes = this.gridSize * this.gridSize;
    if (this.scores.at(0) + this.scores.at(1) >= totalBoxes) {
      this.locked = true;
      SFX.win();
      const p1Won = this.scores.at(0) > this.scores.at(1);

      if (!this.is2P && !this.isBot) {
        if (p1Won) {
          if (this.level < 12) {
            if (this.api.unlockLevel) this.api.unlockLevel(this.level + 1);
            Core.toast(`🎉 Grid ${this.level} Cleared!`);
            this.level++;
            setTimeout(() => this.setupBoard(), 950);
          } else {
            setTimeout(() => this.api.onWin('P1 (Dots & Boxes Master - 12 Grids!)'), 700);
          }
        } else {
          Core.toast('🤖 বট বেশি ঘর দখল করেছে! আবার চেষ্টা করুন');
          setTimeout(() => this.setupBoard(), 950);
        }
        return;
      }

      const winTxt = p1Won
        ? (this.isBot ? `🔵 আপনি জয়ী! (${this.scores.at(0)} vs ${this.scores.at(1)})` : `🔵 P1 জয়ী! (${this.scores.at(0)} vs ${this.scores.at(1)})`)
        : (this.isBot ? `🤖 Smart Bot জয়ী! (${this.scores.at(1)} vs ${this.scores.at(0)})` : `🔴 P2 জয়ী! (${this.scores.at(1)} vs ${this.scores.at(0)})`);

      if (this.isOnline) {
        this.api.syncMove({ type: 'win', winnerText: winTxt });
      }
      setTimeout(() => this.api.onWin(winTxt), 750);
      return;
    }

    if (!this.is2P && this.turn === 1) {
      clearTimeout(this.botTimer);
      this.botTimer = setTimeout(() => this.doBotMove(), 480);
    } else if (this.isOnline && window.onlineAutoBot && this.turn === this.mySlot) {
      clearTimeout(this.botTimer);
      this.botTimer = setTimeout(() => this.doBotMove(), 500);
    }
  },
  countBoxSides(r, c) {
    let cnt = 0;
    if (this.hLines[r][c] !== 0) cnt++;
    if (this.hLines[r + 1][c] !== 0) cnt++;
    if (this.vLines[r][c] !== 0) cnt++;
    if (this.vLines[r][c + 1] !== 0) cnt++;
    return cnt;
  },
  doBotMove() {
    if (window.isGamePaused || this.locked) return;
    if (this.isBot && this.turn !== 1) return;
    const moves = new Array();

    for (let r = 0; r <= this.gridSize; r++) {
      for (let c = 0; c < this.gridSize; c++) {
        if (this.hLines[r][c] === 0) moves.push({ type: 'h', r, c });
      }
    }
    for (let r = 0; r < this.gridSize; r++) {
      for (let c = 0; c <= this.gridSize; c++) {
        if (this.vLines[r][c] === 0) moves.push({ type: 'v', r, c });
      }
    }
    if (moves.length === 0) return;

    for (const mv of moves) {
      if (mv.type === 'h') {
        if (mv.r > 0 && this.countBoxSides(mv.r - 1, mv.c) === 3) return this.selectLine('h', mv.r, mv.c, true);
        if (mv.r < this.gridSize && this.countBoxSides(mv.r, mv.c) === 3) return this.selectLine('h', mv.r, mv.c, true);
      } else {
        if (mv.c > 0 && this.countBoxSides(mv.r, mv.c - 1) === 3) return this.selectLine('v', mv.r, mv.c, true);
        if (mv.c < this.gridSize && this.countBoxSides(mv.r, mv.c) === 3) return this.selectLine('v', mv.r, mv.c, true);
      }
    }

    const safeMoves = moves.filter((mv) => {
      if (mv.type === 'h') {
        const top3 = mv.r > 0 && this.countBoxSides(mv.r - 1, mv.c) === 2;
        const bot3 = mv.r < this.gridSize && this.countBoxSides(mv.r, mv.c) === 2;
        return !top3 && !bot3;
      } else {
        const left3 = mv.c > 0 && this.countBoxSides(mv.r, mv.c - 1) === 2;
        const right3 = mv.c < this.gridSize && this.countBoxSides(mv.r, mv.c) === 2;
        return !left3 && !right3;
      }
    });

    const pool = (this.api.mode !== 'bot_easy' && safeMoves.length > 0) ? safeMoves : moves;
    const pick = pool.at(Math.floor(Math.random() * pool.length));
    this.selectLine(pick.type, pick.r, pick.c, true);
  },
  onRemoteState(st) {
    if (!st || this.locked) return;
    if (st.type === 'win') {
      this.locked = true;
      return this.api.onWin(st.winnerText);
    }
    if ((st.type === 'h' || st.type === 'v') && typeof st.r === 'number' && typeof st.c === 'number') {
      this.selectLine(st.type, st.r, st.c, true);
    }
  },
  updateHUD() {
    if (this.is2P) {
      const lbl = this.turn === 0
        ? (this.isOnline && this.mySlot === 0 ? 'Your Turn (🔵 P1)' : '🔵 P1 Turn')
        : (this.isOnline && this.mySlot === 1 ? 'Your Turn (🔴 P2)' : '🔴 P2 Turn');
      this.api.setTurn(lbl, this.turn === 0 ? '#059669' : '#2563eb');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.isBot) {
      this.api.setTurn(this.turn === 0 ? 'Your Turn (🔵)' : 'Bot Moving... (🔴)', this.turn === 0 ? '#059669' : '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `You: ${this.scores.at(0)} | Bot: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`Grid ${this.level}/12`, '#059669');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `You: ${this.scores.at(0)} | Bot: ${this.scores.at(1)}`);
    }
  },
  render() {
    const n = this.gridSize;
    const cellPx = n === 4 ? 56 : 44;
    const dotPx = 12;
    const totalRows = n * 2 + 1;

    let html = '<div style="background:#04130f; padding:14px; border-radius:18px; border:3px solid #f59e0b; box-shadow:0 10px 24px rgba(0,0,0,0.45); display:inline-block;">';
    html += `<div style="display:grid; grid-template-columns:repeat(${n}, ${dotPx}px ${cellPx}px) ${dotPx}px; align-items:center; justify-items:center;">`;

    for (let gr = 0; gr < totalRows; gr++) {
      const isDotRow = gr % 2 === 0;
      const rIdx = Math.floor(gr / 2);

      for (let gc = 0; gc < totalRows; gc++) {
        const isDotCol = gc % 2 === 0;
        const cIdx = Math.floor(gc / 2);

        if (isDotRow && isDotCol) {
          html += `<div style="width:${dotPx}px; height:${dotPx}px; border-radius:50%; background:#fde047; box-shadow:0 0 6px rgba(253,224,71,0.6);"></div>`;
        } else if (isDotRow && !isDotCol) {
          const val = this.hLines[rIdx][cIdx];
          const isLast = this.lastLine === `h_${rIdx}_${cIdx}`;
          const bg = val === 1 ? '#10b981' : (val === 2 ? '#f43f5e' : 'rgba(255,255,255,0.12)');
          const bdr = isLast ? '1.5px solid #fde047' : 'none';
          html += `<div onclick="GameModules.dotboxes.selectLine('h',${rIdx},${cIdx})" style="width:${cellPx}px; height:10px; border-radius:5px; background:${bg}; border:${bdr}; cursor:pointer;"></div>`;
        } else if (!isDotRow && isDotCol) {
          const val = this.vLines[rIdx][cIdx];
          const isLast = this.lastLine === `v_${rIdx}_${cIdx}`;
          const vBg = val === 1 ? '#10b981' : (val === 2 ? '#f43f5e' : 'rgba(255,255,255,0.12)');
          const vBdr = isLast ? '1.5px solid #fde047' : 'none';
          html += `<div onclick="GameModules.dotboxes.selectLine('v',${rIdx},${cIdx})" style="width:10px; height:${cellPx}px; border-radius:5px; background:${vBg}; border:${vBdr}; cursor:pointer;"></div>`;
        } else {
          const owner = this.boxes[rIdx][cIdx];
          const bg = owner === 1 ? 'rgba(16,185,129,0.35)' : (owner === 2 ? 'rgba(244,63,94,0.35)' : 'transparent');
          const txt = owner === 1 ? 'P1' : (owner === 2 ? 'P2' : '');
          const col = owner === 1 ? '#6ee7b7' : '#fda4af';
          html += `<div style="width:${cellPx}px; height:${cellPx}px; border-radius:8px; background:${bg}; display:flex; align-items:center; justify-content:center; font-weight:900; font-size:13px; color:${col};">${txt}</div>`;
        }
      }
    }

    html += '</div></div>';
    this.api.stage.innerHTML = html;
  },
  destroy() {
    clearTimeout(this.botTimer);
    this.locked = true;
  }
};
