window.GameModules = window.GameModules || {};

window.GameModules.ludo = {
  init(api) {
    this.api = api;
    const isBotOrOnline = api.mode === 'offline_bot' || api.mode === 'online';
    const topRot = isBotOrOnline ? 'none' : 'rotate(180deg)';
    api.controls.innerHTML = '';
    api.stage.innerHTML =
      '<div style="width:100%; max-width:366px; margin:0 auto;">' +
        '<div style="display:flex; gap:5px; margin-bottom:5px;">' +
          '<select id="ldPCount" onchange="GameModules.ludo.resetConfig()" style="flex:1; background:#0f172a; color:#fde047; border:1px solid #f59e0b; padding:5px 6px; border-radius:8px; font-size:11px; font-weight:800;">' +
            '<option value="2" ' + (isBotOrOnline ? 'selected' : '') + '>2 Players</option>' +
            '<option value="3">3 Players</option>' +
            '<option value="4" ' + (!isBotOrOnline ? 'selected' : '') + '>4 Players</option>' +
          '</select>' +
          '<select id="ldRuleMode" onchange="GameModules.ludo.resetConfig()" style="flex:1.2; background:#0f172a; color:#6ee7b7; border:1px solid #10b981; padding:5px 6px; border-radius:8px; font-size:11px; font-weight:800;">' +
            '<option value="classic">👑 Classic Mode</option>' +
            '<option value="quick">⚡ Quick (1 Token Win)</option>' +
            '<option value="kill">⚔️ Master (1 Kill Req)</option>' +
            '<option value="arrow">🚀 Arrow & 2x Dice</option>' +
          '</select>' +
        '</div>' +
        '<div style="display:flex; justify-content:space-between; gap:8px; margin-bottom:5px;">' +
          '<div id="ldBox1" onclick="GameModules.ludo.rollFor(1)" style="flex:1; transform:' + topRot + '; background:linear-gradient(135deg,#dc2626,#7f1d1d); border:2px solid #334155; border-radius:11px; padding:5px 8px; display:flex; align-items:center; justify-content:space-between; cursor:pointer;">' +
            '<span style="font-size:11px; font-weight:900; color:#fff;">🔴 রাঙ্গুনিয়া</span>' +
            '<span id="ldDice1" class="dice-cube" style="width:32px; height:32px; font-size:22px; border-radius:8px;">🎲</span>' +
          '</div>' +
          '<div id="ldBox2" onclick="GameModules.ludo.rollFor(2)" style="flex:1; transform:' + topRot + '; background:linear-gradient(135deg,#16a34a,#14532d); border:2px solid #334155; border-radius:11px; padding:5px 8px; display:flex; align-items:center; justify-content:space-between; cursor:pointer;">' +
            '<span style="font-size:11px; font-weight:900; color:#fff;">🟢 খাগড়াছড়ি</span>' +
            '<span id="ldDice2" class="dice-cube" style="width:32px; height:32px; font-size:22px; border-radius:8px;">🎲</span>' +
          '</div>' +
        '</div>' +
        '<canvas id="ludoCanvas" width="360" height="360" style="width:100%; max-width:356px; display:block; margin:0 auto; border:4px solid #f59e0b; border-radius:16px; box-shadow:0 8px 25px rgba(0,0,0,0.7);"></canvas>' +
        '<div style="display:flex; justify-content:space-between; gap:8px; margin-top:5px;">' +
          '<div id="ldBox0" onclick="GameModules.ludo.rollFor(0)" style="flex:1; background:linear-gradient(135deg,#2563eb,#1e3a8a); border:2px solid #fde047; border-radius:11px; padding:5px 8px; display:flex; align-items:center; justify-content:space-between; cursor:pointer;">' +
            '<span style="font-size:11px; font-weight:900; color:#fff;">🔵 রাউজান (You)</span>' +
            '<span id="ldDice0" class="dice-cube" style="width:32px; height:32px; font-size:22px; border-radius:8px;">🎲</span>' +
          '</div>' +
          '<div id="ldBox3" onclick="GameModules.ludo.rollFor(3)" style="flex:1; background:linear-gradient(135deg,#eab308,#854d0e); border:2px solid #334155; border-radius:11px; padding:5px 8px; display:flex; align-items:center; justify-content:space-between; cursor:pointer;">' +
            '<span style="font-size:11px; font-weight:900; color:#fff;">🟡 কক্সবাজার</span>' +
            '<span id="ldDice3" class="dice-cube" style="width:32px; height:32px; font-size:22px; border-radius:8px;">🎲</span>' +
          '</div>' +
        '</div>' +
      '</div>';


    this.canvas = document.getElementById('ludoCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.path = [
      [6,13],[6,12],[6,11],[6,10],[6,9],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8],[0,7],[0,6],
      [1,6],[2,6],[3,6],[4,6],[5,6],[6,5],[6,4],[6,3],[6,2],[6,1],[6,0],[7,0],[8,0],
      [8,1],[8,2],[8,3],[8,4],[8,5],[9,6],[10,6],[11,6],[12,6],[13,6],[14,6],[14,7],[14,8],
      [13,8],[12,8],[11,8],[10,8],[9,8],[8,9],[8,10],[8,11],[8,12],[8,13],[8,14],[7,14],[6,14]
    ];
    this.starts =;
    this.homes = [
      [[7,13],[7,12],[7,11],[7,10],[7,9],[7,8]],
      [[1,7],[2,7],[3,7],[4,7],[5,7],[6,7]],
      [[7,1],[7,2],[7,3],[7,4],[7,5],[7,6]],
      [[13,7],[12,7],[11,7],[10,7],[9,7],[8,7]]
    ];
    this.safes =;
    this.arrows = { 5: 12, 18: 25, 31: 38, 44: 51 };
    this.doubleCells =;
    this.colors = ['#2563eb', '#dc2626', '#16a34a', '#eab308'];
    this.darkColors = ['#1e3a8a', '#7f1d1d', '#14532d', '#713f12'];
    this.names = ['রাউজান (Blue)', 'রাঙ্গুনিয়া (Red)', 'খাগড়াছড়ি (Green)', 'কক্সবাজার (Yellow)'];
    this.pulsePhase = 0;

    this.canvas.onclick = (e) => this.handleClick(e);
    clearInterval(this.animLoop);
    this.animLoop = setInterval(() => {
      if (!window.isGamePaused && this.state && this.state.rolled) {
        this.pulsePhase += 0.22;
        this.draw();
      }
    }, 60);
    this.resetConfig();
  },

  resetConfig() {
    const cnt = Number(document.getElementById('ldPCount').value);
    this.ruleMode = document.getElementById('ldRuleMode').value;
    this.activeSlots = cnt === 2 ? [0, 2] : cnt === 3 ? [0, 1, 2] :;
    this.state = {
      turn: 0,
      dice: 0,
      rolled: false,
      kills:,
      tokens: [[-1,-1,-1,-1], [-1,-1,-1,-1], [-1,-1,-1,-1], [-1,-1,-1,-1]]
    };
    this.updateUI();
    this.draw();
  },

  nextTurnSlot() {
    const idx = this.activeSlots.indexOf(this.state.turn);
    this.state.turn = this.activeSlots[(idx + 1) % this.activeSlots.length];
  },

  onRemoteState(st) {
    this.state = st;
    this.updateUI();
    this.draw();
  },

  updateUI() {
    const p = this.state.turn;
    this.api.setTurn(this.names[p], this.colors[p]);
    const h0 = this.state.tokens[0].filter((x) => x === 56).length;
    const oppSlot = this.activeSlots.includes(2) ? 2 : 1;
    const hOpp = this.state.tokens[oppSlot].filter((x) => x === 56).length;
    if (this.api.updateScore) {
      this.api.updateScore(h0, hOpp, 'Home: ' + h0 + '/4 | Opp: ' + hOpp + '/4');
    }
    for (let i = 0; i < 4; i++) {
      const box = document.getElementById('ldBox' + i);
      if (!box) continue;
      box.style.opacity = this.activeSlots.includes(i) ? '1' : '0.28';
      box.style.borderColor = (i === p) ? '#fde047' : '#334155';
      box.style.boxShadow = (i === p) ? '0 0 14px #fde047' : 'none';
    }
  },


  rollFor(slot) {
    if (window.isGamePaused) return;
    if (slot !== this.state.turn) return Core.toast('⏳ এখন ' + this.names[this.state.turn] + '-এর চাল!');
    if (this.api.mode === 'online' && slot !== this.api.mySlot) return Core.toast('⏳ প্রতিপক্ষের চাল!');
    if (this.api.mode === 'offline_bot' && slot !== 0) return;
    if (this.state.rolled) return Core.toast('আগে বোর্ডের হাইলাইট করা গুটি চালুন!');
    this.executeRoll();
  },

  canTokenMove(p, step, val) {
    if (step === -1) return val === 6;
    if (step + val > 56) return false;
    if (this.ruleMode === 'kill' && step + val >= 50 && this.state.kills[p] < 1) return false;
    return true;
  },

  executeRoll() {
    SFX.dice();
    const p = this.state.turn;
    const val = Math.floor(Math.random() * 6) + 1;
    const faces = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
    const dEl = document.getElementById('ldDice' + p);
    if (dEl) {
      dEl.classList.remove('dice-rolling');
      void dEl.offsetWidth;
      dEl.classList.add('dice-rolling');
      dEl.innerText = faces[val - 1];
    }

    this.state.dice = val;
    const movable = this.state.tokens[p]
      .map((pos, idx) => (this.canTokenMove(p, pos, val) ? idx : -1))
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
    if (step === 56) return;
    if (step >= 50) return this.homes[pIdx][step - 50];
    return this.path[(this.starts[pIdx] + step) % 52];
  },

  handleClick(e) {
    if (!this.state.rolled || window.isGamePaused) return;
    const p = this.state.turn;
    if (this.api.mode === 'online' && p !== this.api.mySlot) return;
    if (this.api.mode === 'offline_bot' && p !== 0) return;

    const rect = this.canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (360 / rect.width);
    const y = (e.clientY - rect.top) * (360 / rect.height);
    const s = 360 / 15;
    const baseOffsets = [
      [[1.9,10.9],[4.1,10.9],[1.9,13.1],[4.1,13.1]],
      [[1.9,1.9],[4.1,1.9],[1.9,4.1],[4.1,4.1]],
      [[10.9,1.9],[13.1,1.9],[10.9,4.1],[13.1,4.1]],
      [[10.9,10.9],[13.1,10.9],[10.9,13.1],[13.1,13.1]]
    ];

    for (let i = 0; i < 4; i++) {
      const step = this.state.tokens[p][i];
      let cx, cy;
      if (step === -1) { cx = baseOffsets[p][i][0] * s; cy = baseOffsets[p][i][1] * s; }
      else { const c = this.getCoord(p, step); cx = c[0] * s + s / 2; cy = c[1] * s + s / 2; }
      if (Math.hypot(x - cx, y - cy) < 24 && this.canTokenMove(p, step, this.state.dice)) {
        this.moveToken(p, i);
        break;
      }
    }
  },


  moveToken(p, idx) {
    const val = this.state.dice;
    const cur = this.state.tokens[p][idx];
    this.state.tokens[p][idx] = cur === -1 ? 0 : cur + val;
    SFX.move();

    let extra = (val === 6 || this.state.tokens[p][idx] === 56);
    let newStep = this.state.tokens[p][idx];

    if (newStep >= 0 && newStep < 50) {
      let myGlob = (this.starts[p] + newStep) % 52;
      if (this.ruleMode === 'arrow') {
        if (this.arrows[myGlob]) {
          const jump = this.arrows[myGlob] - myGlob;
          this.state.tokens[p][idx] += jump;
          newStep = this.state.tokens[p][idx];
          myGlob = (this.starts[p] + newStep) % 52;
          Core.toast('🚀 Arrow Boost! এগিয়ে গেছেন!');
        }
        if (this.doubleCells.includes(myGlob)) {
          extra = true;
          Core.toast('🎲 2x Bonus Roll পেয়েছেন!');
        }
      }

      if (!this.safes.includes(myGlob)) {
        for (const opp of this.activeSlots) {
          if (opp === p) continue;
          for (let j = 0; j < 4; j++) {
            const oStep = this.state.tokens[opp][j];
            if (oStep >= 0 && oStep < 50 && ((this.starts[opp] + oStep) % 52) === myGlob) {
              this.state.tokens[opp][j] = -1;
              this.state.kills[p] += 1;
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

    const homeCount = this.state.tokens[p].filter((st) => st === 56).length;
    if ((this.ruleMode === 'quick' && homeCount >= 1) || homeCount === 4) {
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
    const ctx = this.ctx, s = 360 / 15;
    // Royal Ludo Star Ivory Board Background
    ctx.fillStyle = '#fffbeb';
    ctx.fillRect(0, 0, 360, 360);

    // 4 Home Bases with Glossy Border & Circles
    const corners = [
      { x: 0, y: 9 * s, c: '#2563eb', dc: '#1e3a8a', lbl: 'রাউজান', off: [[1.9,10.9],[4.1,10.9],[1.9,13.1],[4.1,13.1]] },
      { x: 0, y: 0, c: '#dc2626', dc: '#7f1d1d', lbl: 'রাঙ্গুনিয়া', off: [[1.9,1.9],[4.1,1.9],[1.9,4.1],[4.1,4.1]] },
      { x: 9 * s, y: 0, c: '#16a34a', dc: '#14532d', lbl: 'খাগড়াছড়ি', off: [[10.9,1.9],[13.1,1.9],[10.9,4.1],[13.1,4.1]] },
      { x: 9 * s, y: 9 * s, c: '#eab308', dc: '#854d0e', lbl: 'কক্সবাজার', off: [[10.9,10.9],[13.1,10.9],[10.9,13.1],[13.1,13.1]] }
    ];
    corners.forEach((h) => {
      ctx.fillStyle = h.c;
      ctx.fillRect(h.x, h.y, 6 * s, 6 * s);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(h.x + s * 0.85, h.y + s * 0.85, 4.3 * s, 4.3 * s, 14);
      ctx.fill();
      ctx.strokeStyle = h.dc;
      ctx.lineWidth = 2;
      ctx.stroke();

      h.off.forEach((pt) => {
        ctx.fillStyle = h.c;
        ctx.beginPath();
        ctx.arc(pt[0] * s, pt[1] * s, s * 0.52, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(pt[0] * s, pt[1] * s, s * 0.36, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(h.lbl, h.x + 3 * s, h.y + 5.75 * s);
    });

    // Home Stretch Colored Lanes
    for (let i = 1; i <= 5; i++) {
      ctx.fillStyle = '#3b82f6'; ctx.fillRect(7 * s, (14 - i) * s, s, s);
      ctx.fillStyle = '#ef4444'; ctx.fillRect(i * s, 7 * s, s, s);
      ctx.fillStyle = '#22c55e'; ctx.fillRect(7 * s, i * s, s, s);
      ctx.fillStyle = '#facc15'; ctx.fillRect((14 - i) * s, 7 * s, s, s);
    }

    // Starting Colored Squares & Golden Safe Stars
    const startColors = { 0: '#3b82f6', 13: '#ef4444', 26: '#22c55e', 39: '#facc15' };
    this.safes.forEach((idx) => {
      const cell = this.path[idx];
      ctx.fillStyle = startColors[idx] || '#e2e8f0';
      ctx.fillRect(cell[0] * s, cell[1] * s, s, s);
      ctx.fillStyle = startColors[idx] ? '#ffffff' : '#b45309';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★', cell[0] * s + s / 2, cell[1] * s + s * 0.72);
    });


    // Crisp Grid Lines
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.9;
    for (let i = 0; i <= 15; i++) {
      ctx.beginPath(); ctx.moveTo(i * s, 0); ctx.lineTo(i * s, 360); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * s); ctx.lineTo(360, i * s); ctx.stroke();
    }

    // Center 4-Triangle Royal Crown Home (Ludo Star Signature!)
    const cx0 = 6 * s, cy0 = 6 * s, cx1 = 9 * s, cy1 = 9 * s, mid = 7.5 * s;
    const tris = [
      { pts: [[cx0, cy1], [cx1, cy1], [mid, mid]], col: '#2563eb' },
      { pts: [[cx0, cy0], [cx0, cy1], [mid, mid]], col: '#dc2626' },
      { pts: [[cx0, cy0], [cx1, cy0], [mid, mid]], col: '#16a34a' },
      { pts: [[cx1, cy0], [cx1, cy1], [mid, mid]], col: '#eab308' }
    ];
    tris.forEach((t) => {
      ctx.fillStyle = t.col;
      ctx.beginPath();
      ctx.moveTo(t.pts[0][0], t.pts[0][1]);
      ctx.lineTo(t.pts[1][0], t.pts[1][1]);
      ctx.lineTo(t.pts[2][0], t.pts[2][1]);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    });
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(mid, mid, s * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('👑', mid, mid + 5);

    // Draw 3D Tokens + Movable Golden Pulse Ring
    const baseOffsets = [
      [[1.9,10.9],[4.1,10.9],[1.9,13.1],[4.1,13.1]],
      [[1.9,1.9],[4.1,1.9],[1.9,4.1],[4.1,4.1]],
      [[10.9,1.9],[13.1,1.9],[10.9,4.1],[13.1,4.1]],
      [[10.9,10.9],[13.1,10.9],[10.9,13.1],[13.1,13.1]]
    ];
    for (const p of this.activeSlots) {
      this.state.tokens[p].forEach((step, idx) => {
        let cx, cy;
        if (step === -1) { cx = baseOffsets[p][idx][0] * s; cy = baseOffsets[p][idx][1] * s; }
        else { const c = this.getCoord(p, step); cx = c[0] * s + s / 2; cy = c[1] * s + s / 2; }

        const movable = this.state.rolled && this.state.turn === p && this.canTokenMove(p, step, this.state.dice);
        if (movable) {
          const pulseR = 12 + Math.sin(this.pulsePhase) * 2.5;
          ctx.beginPath();
          ctx.arc(cx, cy, pulseR, 0, Math.PI * 2);
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2.8;
          ctx.stroke();
        }

        // Token Drop Shadow
        ctx.beginPath();
        ctx.arc(cx + 1.5, cy + 2.5, 9.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fill();

        // 3D Glossy Pawn Body
        const g = ctx.createRadialGradient(cx - 3, cy - 3, 1.5, cx, cy, 10);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.35, this.colors[p]);
        g.addColorStop(1, this.darkColors[p]);
        ctx.beginPath();
        ctx.arc(cx, cy, 9.5, 0, Math.PI * 2);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      });
    }
  },
  destroy() { clearInterval(this.animLoop); }
};


