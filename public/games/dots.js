window.GameModules = window.GameModules || {};
window.GameModules.dots = {
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.canvas = document.createElement('canvas');
    this.canvas.width = 330;
    this.canvas.height = 330;
    this.ctx = this.canvas.getContext('2d');
    api.stage.appendChild(this.canvas);
    api.controls.innerHTML =
      '<div style="display:flex; justify-content:space-between; font-size:12.5px; font-weight:900; color:#fde047;">' +
        '<span id="dbP1">🔴 P1: 0</span>' +
        '<span>ডটের মাঝে ট্যাপ করে ঘর দখল করুন</span>' +
        '<span id="dbP2">🔵 P2: 0</span>' +
      '</div>';
    this.n = 4;
    this.pad = 45;
    this.gap = 60;
    this.scores = new Array(0, 0);
    this.turn = 0;
    this.resetBoard();
    this.canvas.onclick = (e) => this.handleClick(e);
    this.updateUI();
    this.draw();
  },
  resetBoard() {
    this.hLines = Array.from({ length: 5 }, () => Array(4).fill(false));
    this.vLines = Array.from({ length: 4 }, () => Array(5).fill(false));
    this.boxes = Array.from({ length: 4 }, () => Array(4).fill(-1));
  },
  updateUI() {
    this.api.setTurn('P' + (this.turn + 1) + ' Turn', this.turn === 0 ? '#ef4444' : '#3b82f6');
    if (this.api.updateScore) {
      this.api.updateScore(this.scores.at(0), this.scores.at(1), 'P1: ' + this.scores.at(0) + ' | P2: ' + this.scores.at(1));
    }
    const s1 = document.getElementById('dbP1');
    const s2 = document.getElementById('dbP2');
    if (s1) s1.innerText = '🔴 P1: ' + this.scores.at(0);
    if (s2) s2.innerText = '🔵 P2: ' + this.scores.at(1);
  },
  handleClick(e) {
    if (window.isGamePaused) return;
    if (this.api.mode === 'offline_bot' && this.turn === 1) return;
    if (this.isOnline && this.turn !== this.api.mySlot) return Core.toast('⏳ প্রতিপক্ষের চাল!');
    const rect = this.canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (330 / rect.width);
    const y = (e.clientY - rect.top) * (330 / rect.height);
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 4; c++) {
        const lx = this.pad + c * this.gap + this.gap / 2;
        const ly = this.pad + r * this.gap;
        if (!this.hLines[r][c] && Math.hypot(x - lx, y - ly) < 24) {
          return this.claimLine('h', r, c);
        }
      }
    }
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 5; c++) {
        const lx = this.pad + c * this.gap;
        const ly = this.pad + r * this.gap + this.gap / 2;
        if (!this.vLines[r][c] && Math.hypot(x - lx, y - ly) < 24) {
          return this.claimLine('v', r, c);
        }
      }
    }
  },
  claimLine(type, r, c) {
    if (type === 'h') this.hLines[r][c] = true;
    else this.vLines[r][c] = true;
    SFX.move();
    let scored = false;
    for (let br = 0; br < 4; br++) {
      for (let bc = 0; bc < 4; bc++) {
        if (this.boxes[br][bc] === -1 &&
            this.hLines[br][bc] && this.hLines[br + 1][bc] &&
            this.vLines[br][bc] && this.vLines[br][bc + 1]) {
          this.boxes[br][bc] = this.turn;
          this.scores.splice(this.turn, 1, this.scores.at(this.turn) + 1);
          scored = true;
        }
      }
    }
    if (scored) SFX.coin();
    else this.turn = 1 - this.turn;
    this.updateUI();
    this.draw();
    this.api.syncMove({ hLines: this.hLines, vLines: this.vLines, boxes: this.boxes, scores: this.scores, turn: this.turn });

    let filled = 0;
    for (let br = 0; br < 4; br++) {
      for (let bc = 0; bc < 4; bc++) {
        if (this.boxes[br][bc] !== -1) filled++;
      }
    }
    if (filled === 16) {
      if (this.isOnline) {
        SFX.goal();
        Core.toast('🟦 সব ঘর পূর্ণ! নতুন বোর্ড শুরু হচ্ছে...');
        setTimeout(() => {
          this.resetBoard();
          this.updateUI();
          this.draw();
          this.api.syncMove({ hLines: this.hLines, vLines: this.vLines, boxes: this.boxes, scores: this.scores, turn: this.turn });
        }, 900);
        return;
      } else {
        const win = this.scores.at(0) >= this.scores.at(1) ? 'P1 (রাউজান)' : 'P2 (চট্টগ্রাম)';
        return this.api.onWin(win);
      }
    }
    if (this.api.mode === 'offline_bot' && this.turn === 1) {
      setTimeout(() => this.botMove(), 450);
    }
  },
  botMove() {
    if (window.isGamePaused) return;
    const moves = new Array();
    for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) if (!this.hLines[r][c]) moves.push(new Array('h', r, c));
    for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) if (!this.vLines[r][c]) moves.push(new Array('v', r, c));
    if (moves.length > 0) {
      const pick = moves.at(Math.floor(Math.random() * moves.length));
      this.claimLine(pick.at(0), pick.at(1), pick.at(2));
    }
  },
  onRemoteState(st) {
    if (!st) return;
    this.hLines = st.hLines;
    this.vLines = st.vLines;
    this.boxes = st.boxes;
    this.scores = st.scores;
    this.turn = st.turn;
    this.updateUI();
    this.draw();
  },
  draw() {
    const ctx = this.ctx;
    ctx.fillStyle = '#04130f';
    ctx.fillRect(0, 0, 330, 330);
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (this.boxes[r][c] !== -1) {
          ctx.fillStyle = this.boxes[r][c] === 0 ? 'rgba(239, 68, 68, 0.45)' : 'rgba(59, 130, 246, 0.45)';
          ctx.fillRect(this.pad + c * this.gap + 4, this.pad + r * this.gap + 4, this.gap - 8, this.gap - 8);
        }
      }
    }
    ctx.lineWidth = 5;
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.strokeStyle = this.hLines[r][c] ? '#fde047' : 'rgba(255,255,255,0.14)';
        ctx.beginPath();
        ctx.moveTo(this.pad + c * this.gap, this.pad + r * this.gap);
        ctx.lineTo(this.pad + (c + 1) * this.gap, this.pad + r * this.gap);
        ctx.stroke();
      }
    }
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 5; c++) {
        ctx.strokeStyle = this.vLines[r][c] ? '#fde047' : 'rgba(255,255,255,0.14)';
        ctx.beginPath();
        ctx.moveTo(this.pad + c * this.gap, this.pad + r * this.gap);
        ctx.lineTo(this.pad + c * this.gap, this.pad + (r + 1) * this.gap);
        ctx.stroke();
      }
    }
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(this.pad + c * this.gap, this.pad + r * this.gap, 6.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  },
  destroy() {}
};
