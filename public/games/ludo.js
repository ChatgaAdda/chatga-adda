window.GameModules = window.GameModules || {};

window.GameModules.ludo = {
  init(api) {
    this.api = api;
    api.controls.innerHTML = '';
    api.stage.innerHTML = `
      <div style="width:100%; max-width:368px; margin:0 auto;">
        <div style="display:flex; justify-content:space-between; gap:8px; margin-bottom:6px;">
          <div id="ldBox0" onclick="GameModules.ludo.rollFor(0)" style="flex:1; transform:rotate(180deg); background:#991b1b; border:2px solid #fde047; border-radius:12px; padding:6px 10px; display:flex; align-items:center; justify-content:space-between; cursor:pointer;">
            <span style="font-size:11px; font-weight:900; color:#fff;">🔴 রাউজান</span>
            <span id="ldDice0" style="background:#fff; color:#000; width:34px; height:34px; border-radius:8px; display:flex; align-items:center; justify-content:center; font-size:22px;">🎲</span>
          </div>
          <div id="ldBox1" onclick="GameModules.ludo.rollFor(1)" style="flex:1; transform:rotate(180deg); background:#166534; border:2px solid #334155; border-radius:12px; padding:6px 10px; display:flex; align-items:center; justify-content:space-between; cursor:pointer;">
            <span style="font-size:11px; font-weight:900; color:#fff;">🟢 রাঙ্গুনিয়া</span>
            <span id="ldDice1" style="background:#fff; color:#000; width:34px; height:34px; border-radius:8px; display:flex; align-items:center; justify-content:center; font-size:22px;">🎲</span>
          </div>
        </div>
        <canvas id="ludoCanvas" width="360" height="360" style="width:100%; display:block;"></canvas>
        <div style="display:flex; justify-content:space-between; gap:8px; margin-top:6px;">
          <div id="ldBox3" onclick="GameModules.ludo.rollFor(3)" style="flex:1; background:#1e40af; border:2px solid #334155; border-radius:12px; padding:6px 10px; display:flex; align-items:center; justify-content:space-between; cursor:pointer;">
            <span style="font-size:11px; font-weight:900; color:#fff;">🔵 কক্সবাজার</span>
            <span id="ldDice3" style="background:#fff; color:#000; width:34px; height:34px; border-radius:8px; display:flex; align-items:center; justify-content:center; font-size:22px;">🎲</span>
          </div>
          <div id="ldBox2" onclick="GameModules.ludo.rollFor(2)" style="flex:1; background:#a16207; border:2px solid #334155; border-radius:12px; padding:6px 10px; display:flex; align-items:center; justify-content:space-between; cursor:pointer;">
            <span style="font-size:11px; font-weight:900; color:#fff;">🟡 খাগড়াছড়ি</span>
            <span id="ldDice2" style="background:#fff; color:#000; width:34px; height:34px; border-radius:8px; display:flex; align-items:center; justify-content:center; font-size:22px;">🎲</span>
          </div>
        </div>
        <div style="text-align:center; margin-top:6px;">
          <select id="ldPCount" onchange="GameModules.ludo.setPlayerCount(this.value)" style="background:#0f172a; color:#fde047; border:1px solid #f59e0b; padding:5px 10px; border-radius:8px; font-size:12px; font-weight:800;">
            <option value="2">২ প্লেয়ার (রাউজান vs খাগড়াছড়ি)</option>
            <option value="4" selected>৪ প্লেয়ার (সবগুলো এরিনা)</option>
          </select>
        </div>
      </div>
    `;
        this.canvas = document.getElementById('ludoCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.path = [
      [1,6],[2,6],[3,6],[4,6],[5,6],[6,5],[6,4],[6,3],[6,2],[6,1],[6,0],[7,0],[8,0],
      [8,1],[8,2],[8,3],[8,4],[8,5],[9,6],[10,6],[11,6],[12,6],[13,6],[14,6],[14,7],[14,8],
      [13,8],[12,8],[11,8],[10,8],[9,8],[8,9],[8,10],[8,11],[8,12],[8,13],[8,14],[7,14],[6,14],
      [6,13],[6,12],[6,11],[6,10],[6,9],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8],[0,7],[0,6]
    ];
    this.starts = new Array(0, 13, 26, 39);
    this.homes = [
      [[1,7],[2,7],[3,7],[4,7],[5,7],[6,7]],
      [[7,1],[7,2],[7,3],[7,4],[7,5],[7,6]],
      [[13,7],[12,7],[11,7],[10,7],[9,7],[8,7]],
      [[7,13],[7,12],[7,11],[7,10],[7,9],[7,8]]
    ];
    this.safes = new Array(0, 8, 13, 21, 26, 34, 39, 47);
    this.colors = new Array('#ef4444', '#22c55e', '#eab308', '#3b82f6');
    this.names = new Array('রাউজান', 'রাঙ্গুনিয়া', 'খাগড়াছড়ি', 'কক্সবাজার');
    this.activeSlots = new Array(0, 1, 2, 3);

    this.state = {
      turn: 0,
      dice: 0,
      rolled: false,
      tokens: [new Array(-1,-1,-1,-1), new Array(-1,-1,-1,-1), new Array(-1,-1,-1,-1), new Array(-1,-1,-1,-1)]
    };

    if (api.mode === 'online' || api.mode === 'offline_bot') {
      this.setPlayerCount('2');
      document.getElementById('ldPCount').value = '2';
    }

    this.canvas.onclick = (e) => this.handleClick(e);
    this.updateUI();
    this.draw();
  },

  setPlayerCount(val) {
    this.activeSlots = val === '2' ? new Array(0, 2) : new Array(0, 1, 2, 3);
    this.state.turn = 0;
    this.state.rolled = false;
    this.updateUI();
    this.draw();
  },

  nextTurnSlot() {
    const curIdx = this.activeSlots.indexOf(this.state.turn);
    this.state.turn = this.activeSlots[(curIdx + 1) % this.activeSlots.length];
  },

  onRemoteState(st) {
    this.state = st;
    this.updateUI();
    this.draw();
  },

  updateUI() {
    const p = this.state.turn;
    this.api.setTurn(this.names[p], this.colors[p]);
    for (let i = 0; i < 4; i++) {
      const box = document.getElementById('ldBox' + i);
      if (!box) continue;
      box.style.opacity = this.activeSlots.includes(i) ? '1' : '0.3';
      box.style.borderColor = (i === p) ? '#fde047' : '#334155';
      box.style.boxShadow = (i === p) ? '0 0 14px #fde047' : 'none';
    }
  },

  rollFor(slot) {
    if (slot !== this.state.turn) return Core.toast(`⏳ এখন ${this.names[this.state.turn]}-এর চাল!`);
    if (this.api.mode === 'online' && slot !== this.api.mySlot) return Core.toast('⏳ প্রতিপক্ষের চাল!');
    if (this.api.mode === 'offline_bot' && slot !== 0) return;
    if (this.state.rolled) return Core.toast('আগে বোর্ডের গুটি চালুন!');
    this.executeRoll();
  },

  executeRoll() {
    SFX.dice();
    const p = this.state.turn;
    const val = Math.floor(Math.random() * 6) + 1;
    const faces = new Array('⚀', '⚁', '⚂', '⚃', '⚄', '⚅');
    const dEl = document.getElementById('ldDice' + p);
    if (dEl) dEl.innerText = faces[val - 1];

    this.state.dice = val;
    const movable = this.state.tokens[p]
      .map((pos, idx) => ((pos === -1 && val === 6) || (pos >= 0 && pos + val <= 56)) ? idx : -1)
      .filter((i) => i !== -1);

    if (movable.length === 0) {
      setTimeout(() => {
        this.nextTurnSlot();
        this.state.rolled = false;
        this.updateUI();
        this.draw();
        this.api.syncMove(this.state);
        if (this.api.mode === 'offline_bot' && this.state.turn !== 0) {
          setTimeout(() => this.executeRoll(), 600);
        }
      }, 650);
      return;
    }

    this.state.rolled = true;
    this.updateUI();
    this.draw();
    this.api.syncMove(this.state);

    if (this.api.mode === 'offline_bot' && this.state.turn !== 0) {
      setTimeout(() => this.moveToken(this.state.turn, movable[0]), 650);
    }
  },
    getCoord(pIdx, step) {
    if (step === -1) return null;
    if (step === 56) return new Array(7, 7);
    if (step >= 50) return this.homes[pIdx][step - 50];
    return this.path[(this.starts[pIdx] + step) % 52];
  },

  handleClick(e) {
    if (!this.state.rolled) return;
    const p = this.state.turn;
    if (this.api.mode === 'online' && p !== this.api.mySlot) return;
    if (this.api.mode === 'offline_bot' && p !== 0) return;

    const rect = this.canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (360 / rect.width);
    const y = (e.clientY - rect.top) * (360 / rect.height);
    const s = 24;
    const baseOffsets = [
      [[1.8,1.8],[4.2,1.8],[1.8,4.2],[4.2,4.2]],
      [[10.8,1.8],[13.2,1.8],[10.8,4.2],[13.2,4.2]],
      [[10.8,10.8],[13.2,10.8],[10.8,13.2],[13.2,13.2]],
      [[1.8,10.8],[4.2,10.8],[1.8,13.2],[4.2,13.2]]
    ];

    for (let i = 0; i < 4; i++) {
      const step = this.state.tokens[p][i];
      let cx, cy;
      if (step === -1) { cx = baseOffsets[p][i][0] * s; cy = baseOffsets[p][i][1] * s; }
      else { const c = this.getCoord(p, step); cx = c[0] * s + s / 2; cy = c[1] * s + s / 2; }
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

    let extra = (val === 6 || this.state.tokens[p][idx] === 56);
    const newStep = this.state.tokens[p][idx];

    if (newStep >= 0 && newStep < 50) {
      const myGlob = (this.starts[p] + newStep) % 52;
      if (!this.safes.includes(myGlob)) {
        for (const opp of this.activeSlots) {
          if (opp === p) continue;
          for (let j = 0; j < 4; j++) {
            const oStep = this.state.tokens[opp][j];
            if (oStep >= 0 && oStep < 50 && ((this.starts[opp] + oStep) % 52) === myGlob) {
              this.state.tokens[opp][j] = -1;
              extra = true;
              SFX.capture();
              Core.toast('💥 গুটি কাটা পড়েছে! বোনাস চাল!');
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
    if (!extra) this.nextTurnSlot();
    this.updateUI();
    this.api.syncMove(this.state);
    if (this.api.mode === 'offline_bot' && this.state.turn !== 0) {
      setTimeout(() => this.executeRoll(), 650);
    }
  },

  draw() {
    const ctx = this.ctx, s = 24;
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, 360, 360);
    const corners = [
      { x: 0, y: 0, c: '#dc2626', lbl: 'রাউজান' },
      { x: 9 * s, y: 0, c: '#16a34a', lbl: 'রাঙ্গুনিয়া' },
      { x: 9 * s, y: 9 * s, c: '#eab308', lbl: 'খাগড়াছড়ি' },
      { x: 0, y: 9 * s, c: '#2563eb', lbl: 'কক্সবাজার' }
    ];
    corners.forEach((h) => {
      ctx.fillStyle = h.c; ctx.fillRect(h.x, h.y, 6 * s, 6 * s);
      ctx.fillStyle = '#fff'; ctx.fillRect(h.x + s, h.y + s, 4 * s, 4 * s);
      ctx.fillStyle = '#0f172a'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(h.lbl, h.x + 3 * s, h.y + 5.65 * s);
    });
    for (let i = 1; i <= 5; i++) {
      ctx.fillStyle = '#ef4444'; ctx.fillRect(i * s, 7 * s, s, s);
      ctx.fillStyle = '#22c55e'; ctx.fillRect(7 * s, i * s, s, s);
      ctx.fillStyle = '#eab308'; ctx.fillRect((14 - i) * s, 7 * s, s, s);
      ctx.fillStyle = '#3b82f6'; ctx.fillRect(7 * s, (14 - i) * s, s, s);
    }
    this.safes.forEach((idx) => {
      const cell = this.path[idx];
      ctx.fillStyle = '#cbd5e1'; ctx.fillRect(cell[0] * s, cell[1] * s, s, s);
      ctx.fillStyle = '#475569'; ctx.font = '12px sans-serif'; ctx.fillText('★', cell[0] * s + s / 2, cell[1] * s + 16);
    });
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 0.8;
    for (let i = 0; i <= 15; i++) {
      ctx.beginPath(); ctx.moveTo(i * s, 0); ctx.lineTo(i * s, 360); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * s); ctx.lineTo(360, i * s); ctx.stroke();
    }
    ctx.fillStyle = '#f59e0b'; ctx.fillRect(6 * s, 6 * s, 3 * s, 3 * s);
    ctx.fillStyle = '#000'; ctx.font = '22px sans-serif'; ctx.fillText('👑', 7.5 * s, 7.85 * s);

    const baseOffsets = [
      [[1.8,1.8],[4.2,1.8],[1.8,4.2],[4.2,4.2]],
      [[10.8,1.8],[13.2,1.8],[10.8,4.2],[13.2,4.2]],
      [[10.8,10.8],[13.2,10.8],[10.8,13.2],[13.2,13.2]],
      [[1.8,10.8],[4.2,10.8],[1.8,13.2],[4.2,13.2]]
    ];
    for (const p of this.activeSlots) {
      this.state.tokens[p].forEach((step, idx) => {
        let cx, cy;
        if (step === -1) { cx = baseOffsets[p][idx][0] * s; cy = baseOffsets[p][idx][1] * s; }
        else { const c = this.getCoord(p, step); cx = c[0] * s + s / 2; cy = c[1] * s + s / 2; }
        ctx.beginPath(); ctx.arc(cx, cy, 9.5, 0, Math.PI * 2); ctx.fillStyle = this.colors[p]; ctx.fill();
        ctx.lineWidth = (this.state.rolled && this.state.turn === p) ? 3 : 1.5; ctx.strokeStyle = '#fff'; ctx.stroke();
      });
    }
  },
  destroy() {}
};
