window.GameModules = window.GameModules || {};
window.GameModules.tictactoe = {
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.canvas = document.createElement('canvas');
    this.canvas.width = 330;
    this.canvas.height = 330;
    this.ctx = this.canvas.getContext('2d');
    api.stage.appendChild(this.canvas);
    api.controls.innerHTML = '<div style="font-size:13px; color:#fde047; font-weight:800;">❌⭕ ৩টি ঘর একসাথে মিলিয়ে পয়েন্ট জিতুন!</div>';
    this.board = Array(9).fill(null);
    this.scores = new Array(0, 0);
    this.turn = 0;
    this.winLine = null;
    this.canvas.onclick = (e) => this.handleClick(e);
    this.api.setTurn('P1 (X)', '#ef4444');
    if (this.api.updateScore) this.api.updateScore(0, 0, 'P1: 0 | P2: 0');
    this.draw();
  },
  handleClick(e) {
    if (this.winLine || window.isGamePaused) return;
    if (this.api.mode === 'offline_bot' && this.turn === 1) return;
    if (this.isOnline && this.turn !== this.api.mySlot) return Core.toast('⏳ এখন প্রতিপক্ষের চাল!');
    const rect = this.canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (330 / rect.width);
    const y = (e.clientY - rect.top) * (330 / rect.height);
    const idx = Math.floor(y / 110) * 3 + Math.floor(x / 110);
    if (this.board.at(idx) !== null) return;
    this.makeMove(idx);
  },
  makeMove(idx) {
    this.board.splice(idx, 1, this.turn);
    SFX.move();
    const combos = new Array(
      new Array(0, 1, 2), new Array(3, 4, 5), new Array(6, 7, 8),
      new Array(0, 3, 6), new Array(1, 4, 7), new Array(2, 5, 8),
      new Array(0, 4, 8), new Array(2, 4, 6)
    );
    for (const c of combos) {
      if (c.every((i) => this.board.at(i) === this.turn)) {
        this.winLine = c;
        this.scores.splice(this.turn, 1, this.scores.at(this.turn) + 1);
        if (this.api.updateScore) {
          this.api.updateScore(this.scores.at(0), this.scores.at(1), 'P1: ' + this.scores.at(0) + ' | P2: ' + this.scores.at(1));
        }
        this.draw();
        this.api.syncMove({ board: this.board, turn: this.turn, winLine: c, scores: this.scores });
        if (!this.isOnline && this.scores.at(this.turn) >= 2) {
          return this.api.onWin(this.turn === 0 ? 'P1 (X)' : 'P2 (O)');
        }
        SFX.goal();
        Core.toast('🎉 রাউন্ড জয়ী: P' + (this.turn + 1) + '! পরের রাউন্ড শুরু হচ্ছে...');
        setTimeout(() => {
          this.board = Array(9).fill(null);
          this.winLine = null;
          this.turn = 1 - this.turn;
          this.api.setTurn(this.turn === 0 ? 'P1 (X)' : 'P2 (O)', this.turn === 0 ? '#ef4444' : '#10b981');
          this.draw();
          this.api.syncMove({ board: this.board, turn: this.turn, winLine: null, scores: this.scores });
          if (this.api.mode === 'offline_bot' && this.turn === 1) {
            setTimeout(() => {
              const empty = this.board.map((v, i) => (v === null ? i : -1)).filter((i) => i !== -1);
              if (empty.length) this.makeMove(empty.at(Math.floor(Math.random() * empty.length)));
            }, 450);
          }
        }, 1000);
        return;
      }
    }
    if (!this.board.includes(null)) {
      this.draw();
      this.api.syncMove({ board: this.board, turn: this.turn, winLine: null, scores: this.scores });
      Core.toast('🤝 ম্যাচ ড্র হয়েছে! আবার শুরু হচ্ছে...');
      setTimeout(() => {
        this.board = Array(9).fill(null);
        this.turn = 1 - this.turn;
        this.api.setTurn(this.turn === 0 ? 'P1 (X)' : 'P2 (O)', this.turn === 0 ? '#ef4444' : '#10b981');
        this.draw();
        this.api.syncMove({ board: this.board, turn: this.turn, winLine: null, scores: this.scores });
      }, 1000);
      return;
    }
    this.turn = 1 - this.turn;
    this.api.setTurn(this.turn === 0 ? 'P1 (X)' : 'P2 (O)', this.turn === 0 ? '#ef4444' : '#10b981');
    this.draw();
    this.api.syncMove({ board: this.board, turn: this.turn, winLine: null, scores: this.scores });
    if (this.api.mode === 'offline_bot' && this.turn === 1) {
      setTimeout(() => {
        const empty = this.board.map((v, i) => (v === null ? i : -1)).filter((i) => i !== -1);
        if (empty.length) this.makeMove(empty.at(Math.floor(Math.random() * empty.length)));
      }, 450);
    }
  },
  onRemoteState(st) {
    if (!st) return;
    this.board = st.board;
    this.turn = st.turn;
    this.winLine = st.winLine;
    if (st.scores) this.scores = st.scores;
    if (this.api.updateScore) this.api.updateScore(this.scores.at(0), this.scores.at(1), 'P1: ' + this.scores.at(0) + ' | P2: ' + this.scores.at(1));
    this.api.setTurn(this.turn === 0 ? 'P1 (X)' : 'P2 (O)', this.turn === 0 ? '#ef4444' : '#10b981');
    this.draw();
    if (!this.isOnline) {
      if (this.scores.at(0) >= 2) this.api.onWin('P1 (X)');
      else if (this.scores.at(1) >= 2) this.api.onWin('P2 (O)');
    }
  },
  draw() {
    const ctx = this.ctx;
    ctx.fillStyle = '#04130f';
    ctx.fillRect(0, 0, 330, 330);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 4;
    new Array(110, 220).forEach((p) => {
      ctx.beginPath(); ctx.moveTo(p, 14); ctx.lineTo(p, 316); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(14, p); ctx.lineTo(316, p); ctx.stroke();
    });
    this.board.forEach((v, i) => {
      if (v === null) return;
      const cx = (i % 3) * 110 + 55;
      const cy = Math.floor(i / 3) * 110 + 55;
      ctx.save();
      ctx.shadowBlur = 16;
      ctx.shadowColor = v === 0 ? '#ef4444' : '#10b981';
      ctx.strokeStyle = v === 0 ? '#ef4444' : '#10b981';
      ctx.lineWidth = 7;
      if (v === 0) {
        ctx.beginPath(); ctx.moveTo(cx - 26, cy - 26); ctx.lineTo(cx + 26, cy + 26); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + 26, cy - 26); ctx.lineTo(cx - 26, cy + 26); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.arc(cx, cy, 28, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    });
    if (this.winLine) {
      const a = this.winLine.at(0);
      const c = this.winLine.at(2);
      const x1 = (a % 3) * 110 + 55, y1 = Math.floor(a / 3) * 110 + 55;
      const x2 = (c % 3) * 110 + 55, y2 = Math.floor(c / 3) * 110 + 55;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
  },
  destroy() {}
};
