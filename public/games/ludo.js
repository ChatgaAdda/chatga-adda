window.GameModules = window.GameModules || {};

window.GameModules.ludo = {
  init(api) {
    this.api = api;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 360;
    this.canvas.height = 360;
    this.ctx = this.canvas.getContext('2d');
    api.stage.appendChild(this.canvas);

    api.controls.innerHTML = `
      <div id="ludoHint" style="font-size:13px; color:#fde047; font-weight:800; margin-bottom:10px;">🎲 ছক্কা চালতে নিচের বাটনে চাপুন</div>
      <div style="display:flex; justify-content:center; align-items:center; gap:16px;">
        <div class="dice-scene"><div id="ludoDice" class="dice-cube">🎲</div></div>
        <button id="ludoRollBtn" class="btn-gold" style="padding:14px 26px; border-radius:14px; font-weight:900; font-size:15px; border:none; cursor:pointer;">🎲 Roll Dice</button>
      </div>
    `;

    this.path = [
      [1,6],[2,6],[3,6],[4,6],[5,6],[6,5],[6,4],[6,3],[6,2],[6,1],[6,0],[7,0],[8,0],
      [8,1],[8,2],[8,3],[8,4],[8,5],[9,6],[10,6],[11,6],[12,6],[13,6],[14,6],[14,7],[14,8],
      [13,8],[12,8],[11,8],[10,8],[9,8],[8,9],[8,10],[8,11],[8,12],[8,13],[8,14],[7,14],[6,14],
      [6,13],[6,12],[6,11],[6,10],[6,9],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8],[0,7],[0,6]
    ];
    this.starts =;
    this.homes = [
      [[1,7],[2,7],[3,7],[4,7],[5,7],[6,7]],
      [[13,7],[12,7],[11,7],[10,7],[9,7],[8,7]]
    ];
    this.safes =;
    this.colors = ['#ef4444', '#eab308'];
    this.names = ['P1 (রাউজান)', 'P2 (চট্টগ্রাম)'];

    this.state = {
      turn: 0,
      dice: 0,
      rolled: false,
      tokens: [[-1, -1, -1, -1], [-1, -1, -1, -1]]
    };

    document.getElementById('ludoRollBtn').onclick = () => this.rollDice();
    this.canvas.onclick = (e) => this.handleClick(e);
    this.updateUI();
    this.draw();
  },

  onRemoteState(st) {
    this.state = st;
    this.updateUI();
    this.draw();
  },

  updateUI() {
    const p = this.state.turn;
    this.api.setTurn(this.names[p], this.colors[p]);
    const hint = document.getElementById('ludoHint');
    if (hint) {
      hint.innerText = this.state.rolled
        ? `${this.names[p]}: ${this.state.dice} উঠেছে! গুটি সিলেক্ট করুন`
        : `${this.names[p]}-এর চাল — ছক্কায় চাপুন`;
    }
  },

  rollDice() {
    if (this.api.mode === 'online' && this.state.turn !== this.api.mySlot) {
      return Core.toast('⏳ এখন প্রতিপক্ষের চাল!');
    }
    if (this.api.mode === 'offline_bot' && this.state.turn === 1) return;
    if (this.state.rolled) return Core.toast('আগে বোর্ডের গুটি চালুন!');

    this.executeRoll();
  },

  executeRoll() {
    SFX.dice();
    const diceEl = document.getElementById('ludoDice');
    if (diceEl) {
      diceEl.classList.remove('dice-rolling');
      void diceEl.offsetWidth;
      diceEl.classList.add('dice-rolling');
    }

    const val = Math.floor(Math.random() * 6) + 1;
    if (diceEl) diceEl.innerText = ['⚀','⚁','⚂','⚃','⚄','⚅'][val - 1];

    this.state.dice = val;
    const myToks = this.state.tokens[this.state.turn];
    const movable = myToks.map((pos, idx) => ((pos === -1 && val === 6) || (pos >= 0 && pos + val <= 56)) ? idx : -1).filter((i) => i !== -1);

    if (movable.length === 0) {
      this.updateUI();
      setTimeout(() => {
        this.state.turn = 1 - this.state.turn;
        this.state.rolled = false;
        this.updateUI();
        this.draw();
        this.api.syncMove(this.state);
        if (this.api.mode === 'offline_bot' && this.state.turn === 1) {
          setTimeout(() => this.executeRoll(), 650);
        }
      }, 750);
      return;
    }

    this.state.rolled = true;
    this.updateUI();
    this.draw();
    this.api.syncMove(this.state);

    if (this.api.mode === 'offline_bot' && this.state.turn === 1) {
      setTimeout(() => {
        const pick = movable[0];
        this.moveToken(1, pick);
      }, 700);
    }
  },

  getCoord(pIdx, step) {
    if (step === -1) return null;
    if (step === 56) return;
    if (step >= 50) return this.homes[pIdx][step - 50];
    const gIdx = (this.starts[pIdx] + step) % 52;
    return this.path[gIdx];
  },

  handleClick(e) {
    if (!this.state.rolled) return;
    if (this.api.mode === 'online' && this.state.turn !== this.api.mySlot) return;
    if (this.api.mode === 'offline_bot' && this.state.turn === 1) return;

    const rect = this.canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (360 / rect.width);
    const y = (e.clientY - rect.top) * (360 / rect.height);
    const s = 24;
    const p = this.state.turn;
    const baseOffsets = [
      [[1.8,1.8],[4.2,1.8],[1.8,4.2],[4.2,4.2]],
      [[10.8,10.8],[13.2,10.8],[10.8,13.2],[13.2,13.2]]
    ];

    for (let i = 0; i < 4; i++) {
      const step = this.state.tokens[p][i];
      let cx, cy;
      if (step === -1) {
        cx = baseOffsets[p][i][0] * s;
        cy = baseOffsets[p][i][1] * s;
      } else {
        const [gx, gy] = this.getCoord(p, step);
        cx = gx * s + s / 2;
        cy = gy * s + s / 2;
      }
      if (Math.hypot(x - cx, y - cy) < 22) {
        if ((step === -1 && this.state.dice === 6) || (step >= 0 && step + this.state.dice <= 56)) {
          this.moveToken(p, i);
          break;
        }
      }
    }
  },

  moveToken(p, idx) {
    const val = this.state.dice;
    const cur = this.state.tokens[p][idx];
    this.state.tokens[p][idx] = cur === -1 ? 0 : cur + val;
    SFX.move();

    let extraTurn = (val === 6 || this.state.tokens[p][idx] === 56);
    const newStep = this.state.tokens[p][idx];

    if (newStep >= 0 && newStep < 50) {
      const myGlobal = (this.starts[p] + newStep) % 52;
      if (!this.safes.includes(myGlobal)) {
        const opp = 1 - p;
        for (let j = 0; j < 4; j++) {
          const oppStep = this.state.tokens[opp][j];
          if (oppStep >= 0 && oppStep < 50) {
            const oppGlobal = (this.starts[opp] + oppStep) % 52;
            if (myGlobal === oppGlobal) {
              this.state.tokens[opp][j] = -1;
              extraTurn = true;
              SFX.capture();
              Core.toast('💥 প্রতিপক্ষের গুটি কাটা পড়েছে! বোনাস চাল!');
            }
          }
        }
      }
    }

    this.state.rolled = false;
    this.draw();

    if (this.state.tokens[p].every((st) => st === 56)) {
      this.api.syncMove(this.state);
      return this.api.onWin(this.names[p]);
    }

    if (!extraTurn) {
      this.state.turn = 1 - this.state.turn;
    }
    this.updateUI();
    this.api.syncMove(this.state);

    if (this.api.mode === 'offline_bot' && this.state.turn === 1) {
      setTimeout(() => this.executeRoll(), 700);
    }
  },

  draw() {
    const ctx = this.ctx;
    const s = 24;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 360, 360);

    const corners = [
      { x: 0, y: 0, c: '#dc2626', lbl: 'রাউজান (P1)' },
      { x: 9 * s, y: 0, c: '#16a34a', lbl: 'রাঙ্গুনিয়া' },
      { x: 9 * s, y: 9 * s, c: '#eab308', lbl: 'চট্টগ্রাম (P2)' },
      { x: 0, y: 9 * s, c: '#2563eb', lbl: 'কক্সবাজার' }
    ];
    corners.forEach((h) => {
      ctx.fillStyle = h.c;
      ctx.fillRect(h.x, h.y, 6 * s, 6 * s);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(h.x + s, h.y + s, 4 * s, 4 * s);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(h.lbl, h.x + 3 * s, h.y + 5.65 * s);
    });

    for (let i = 1; i <= 5; i++) {
      ctx.fillStyle = '#ef4444'; ctx.fillRect(i * s, 7 * s, s, s);
      ctx.fillStyle = '#22c55e'; ctx.fillRect(7 * s, i * s, s, s);
      ctx.fillStyle = '#eab308'; ctx.fillRect((14 - i) * s, 7 * s, s, s);
      ctx.fillStyle = '#3b82f6'; ctx.fillRect(7 * s, (14 - i) * s, s, s);
    }

    this.safes.forEach((idx) => {
      const [gx, gy] = this.path[idx];
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(gx * s, gy * s, s, s);
      ctx.fillStyle = '#475569';
      ctx.font = '12px sans-serif';
      ctx.fillText('★', gx * s + s / 2, gy * s + 16);
    });

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.8;
    for (let i = 0; i <= 15; i++) {
      ctx.beginPath(); ctx.moveTo(i * s, 0); ctx.lineTo(i * s, 360); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * s); ctx.lineTo(360, i * s); ctx.stroke();
    }

    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(6 * s, 6 * s, 3 * s, 3 * s);
    ctx.fillStyle = '#000';
    ctx.font = '22px sans-serif';
    ctx.fillText('👑', 7.5 * s, 7.85 * s);

    const baseOffsets = [
      [[1.8,1.8],[4.2,1.8],[1.8,4.2],[4.2,4.2]],
      [[10.8,10.8],[13.2,10.8],[10.8,13.2],[13.2,13.2]]
    ];
    for (let p = 0; p < 2; p++) {
      this.state.tokens[p].forEach((step, idx) => {
        let cx, cy;
        if (step === -1) {
          cx = baseOffsets[p][idx][0] * s;
          cy = baseOffsets[p][idx][1] * s;
        } else {
          const [gx, gy] = this.getCoord(p, step);
          cx = gx * s + s / 2;
          cy = gy * s + s / 2;
        }
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 4;
        ctx.shadowOffsetY = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, 9.5, 0, Math.PI * 2);
        ctx.fillStyle = this.colors[p];
        ctx.fill();
        ctx.lineWidth = (this.state.rolled && this.state.turn === p) ? 3 : 1.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.restore();
      });
    }
  },

  destroy() {}
};
