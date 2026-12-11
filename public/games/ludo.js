window.GameModules = window.GameModules || {};
window.GameModules.ludo = {
  init(api) {
    this.api = api;
    const isOnline = api.mode === 'online';
    const isBotOrOnline = api.mode === 'offline_bot' || isOnline;
    const topRot = isBotOrOnline ? 'none' : 'rotate(180deg)';
    this.customNames = JSON.parse(localStorage.getItem('ca_ludo_names') || 'null') || new Array('রাউজান', 'রাঙ্গুনিয়া', 'খাগড়াছড়ি', 'কক্সবাজার');
    if (Core && Core.saveData && Core.saveData.name) {
      this.customNames.splice(0, 1, Core.saveData.name);
    }
    this.teamMode = false;
    this.turnSecLeft = 30;
    this.gameEnded = false;
    this.myBoardSlot = api.mySlot || 0;
    api.controls.innerHTML = '';
    api.stage.innerHTML =
      '<div style="width:100%; max-width:366px; margin:0 auto;">' +
        '<div style="display:' + (isOnline ? 'none' : 'flex') + '; gap:5px; margin-bottom:5px;">' +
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
          '<button onclick="GameModules.ludo.editPlayerNames()" style="background:#1e293b; color:#fde047; border:1px solid #f59e0b; border-radius:8px; padding:4px 8px; font-size:11px; font-weight:800; cursor:pointer;">✏️ নাম</button>' +
        '</div>' +
        '<div id="ldTeamBanner" style="display:none; text-align:center; background:rgba(245,158,11,0.18); border:1px solid #fde047; border-radius:8px; padding:3px; margin-bottom:4px; font-size:11px; font-weight:900; color:#fde047;">🤝 2v2 TEAM MODE: Blue+Green vs Red+Yellow</div>' +
        '<div style="display:flex; justify-content:space-between; gap:8px; margin-bottom:5px;">' +
          '<div id="ldBox1" onclick="GameModules.ludo.rollFor(1)" style="flex:1; transform:' + topRot + '; background:linear-gradient(135deg,#dc2626,#7f1d1d); border:2px solid #334155; border-radius:11px; padding:7px 9px; display:flex; align-items:center; justify-content:space-between; cursor:pointer;">' +
            '<span id="ldName1" style="font-size:11px; font-weight:900; color:#fff;">🔴 ' + this.customNames.at(1) + '</span>' +
            '<span id="ldDice1" class="dice-cube" style="width:34px; height:34px; font-size:22px; border-radius:8px;">🎲</span>' +
          '</div>' +
          '<div id="ldBox2" onclick="GameModules.ludo.rollFor(2)" style="flex:1; transform:' + topRot + '; background:linear-gradient(135deg,#16a34a,#14532d); border:2px solid #334155; border-radius:11px; padding:7px 9px; display:flex; align-items:center; justify-content:space-between; cursor:pointer;">' +
            '<span id="ldName2" style="font-size:11px; font-weight:900; color:#fff;">🟢 ' + this.customNames.at(2) + '</span>' +
            '<span id="ldDice2" class="dice-cube" style="width:34px; height:34px; font-size:22px; border-radius:8px;">🎲</span>' +
          '</div>' +
        '</div>' +
        '<canvas id="ludoCanvas" width="360" height="360" style="width:100%; max-width:356px; display:block; margin:0 auto; border:4px solid #f59e0b; border-radius:16px; box-shadow:0 8px 25px rgba(0,0,0,0.7);"></canvas>' +
        '<div style="display:flex; justify-content:space-between; gap:8px; margin-top:5px;">' +
          '<div id="ldBox0" onclick="GameModules.ludo.rollFor(0)" style="flex:1; background:linear-gradient(135deg,#2563eb,#1e3a8a); border:2px solid #fde047; border-radius:11px; padding:7px 9px; display:flex; align-items:center; justify-content:space-between; cursor:pointer;">' +
            '<span id="ldName0" style="font-size:11px; font-weight:900; color:#fff;">🔵 ' + this.customNames.at(0) + '</span>' +
            '<span id="ldDice0" class="dice-cube" style="width:34px; height:34px; font-size:22px; border-radius:8px;">🎲</span>' +
          '</div>' +
          '<div id="ldBox3" onclick="GameModules.ludo.rollFor(3)" style="flex:1; background:linear-gradient(135deg,#eab308,#854d0e); border:2px solid #334155; border-radius:11px; padding:7px 9px; display:flex; align-items:center; justify-content:space-between; cursor:pointer;">' +
            '<span id="ldName3" style="font-size:11px; font-weight:900; color:#fff;">🟡 ' + this.customNames.at(3) + '</span>' +
            '<span id="ldDice3" class="dice-cube" style="width:34px; height:34px; font-size:22px; border-radius:8px;">🎲</span>' +
          '</div>' +
        '</div>' +
      '</div>';

    this.canvas = document.getElementById('ludoCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.path = new Array(
      {x:6,y:13},{x:6,y:12},{x:6,y:11},{x:6,y:10},{x:6,y:9},
      {x:5,y:8},{x:4,y:8},{x:3,y:8},{x:2,y:8},{x:1,y:8},{x:0,y:8},{x:0,y:7},{x:0,y:6},
      {x:1,y:6},{x:2,y:6},{x:3,y:6},{x:4,y:6},{x:5,y:6},
      {x:6,y:5},{x:6,y:4},{x:6,y:3},{x:6,y:2},{x:6,y:1},{x:6,y:0},{x:7,y:0},{x:8,y:0},
      {x:8,y:1},{x:8,y:2},{x:8,y:3},{x:8,y:4},{x:8,y:5},
      {x:9,y:6},{x:10,y:6},{x:11,y:6},{x:12,y:6},{x:13,y:6},{x:14,y:6},{x:14,y:7},{x:14,y:8},
      {x:13,y:8},{x:12,y:8},{x:11,y:8},{x:10,y:8},{x:9,y:8},
      {x:8,y:9},{x:8,y:10},{x:8,y:11},{x:8,y:12},{x:8,y:13},{x:8,y:14},{x:7,y:14},{x:6,y:14}
    );
    this.starts = new Array(0, 13, 26, 39);
    this.homes = new Array(
      new Array({x:7,y:13},{x:7,y:12},{x:7,y:11},{x:7,y:10},{x:7,y:9},{x:7,y:8}),
      new Array({x:1,y:7},{x:2,y:7},{x:3,y:7},{x:4,y:7},{x:5,y:7},{x:6,y:7}),
      new Array({x:7,y:1},{x:7,y:2},{x:7,y:3},{x:7,y:4},{x:7,y:5},{x:7,y:6}),
      new Array({x:13,y:7},{x:12,y:7},{x:11,y:7},{x:10,y:7},{x:9,y:7},{x:8,y:7})
    );
    this.safes = new Array(0, 8, 13, 21, 26, 34, 39, 47);
    this.arrows = { 5: 12, 18: 25, 31: 38, 44: 51 };
    this.doubleCells = new Array(3, 16, 29, 42);
    this.colors = new Array('#2563eb', '#dc2626', '#16a34a', '#eab308');
    this.darkColors = new Array('#1e3a8a', '#7f1d1d', '#14532d', '#713f12');
    this.pulsePhase = 0;
    this.canvas.onclick = (e) => this.handleClick(e);
    clearInterval(this.animLoop);
    this.animLoop = setInterval(() => {
      if (!window.isGamePaused && this.state && this.state.rolled) {
        this.pulsePhase += 0.25;
        this.draw();
      }
    }, 60);
    this.resetConfig();
  },
  onOnlineStart(playersList, isTeam) {
    this.teamMode = Boolean(isTeam);
    const banner = document.getElementById('ldTeamBanner');
    if (banner) banner.style.display = this.teamMode ? 'block' : 'none';
    const cnt = playersList.length;
    const rawSlot = Core ? Core.mySlot : (this.api.mySlot || 0);
    if (cnt === 2) {
      this.activeSlots = new Array(0, 2);
      if (playersList.at(0)) this.customNames.splice(0, 1, playersList.at(0).name);
      if (playersList.at(1)) this.customNames.splice(2, 1, playersList.at(1).name);
      this.myBoardSlot = rawSlot === 1 ? 2 : 0;
    } else if (cnt === 3) {
      this.activeSlots = new Array(0, 1, 2);
      playersList.forEach((pl, i) => this.customNames.splice(i, 1, pl.name));
      this.myBoardSlot = rawSlot;
    } else {
      this.activeSlots = new Array(0, 1, 2, 3);
      playersList.forEach((pl, i) => this.customNames.splice(i, 1, pl.name));
      this.myBoardSlot = rawSlot;
    }
    this.updateUI();
    this.draw();
    this.startTurnTimer();
  },

  editPlayerNames() {
    SFX.click();
    const icons = new Array('🔵', '🔴', '🟢', '🟡');
    for (let i = 0; i < 4; i++) {
      const n = prompt('Player ' + (i + 1) + ' (' + icons.at(i) + ')-এর নাম লিখুন:', this.customNames.at(i));
      if (n && n.trim()) {
        this.customNames.splice(i, 1, n.trim().slice(0, 14));
      }
    }
    localStorage.setItem('ca_ludo_names', JSON.stringify(this.customNames));
    this.updateUI();
    this.draw();
  },
  resetConfig() {
    clearInterval(this.turnTimer);
    this.gameEnded = false;
    const cnt = this.api.mode === 'online' ? (Core.roomMaxPlayers || 2) : Number(document.getElementById('ldPCount').value);
    this.ruleMode = this.api.mode === 'online' ? 'classic' : document.getElementById('ldRuleMode').value;
    this.activeSlots = cnt === 2 ? new Array(0, 2) : cnt === 3 ? new Array(0, 1, 2) : new Array(0, 1, 2, 3);
    if (this.api.mode === 'online') {
      const rawSlot = Core ? Core.mySlot : (this.api.mySlot || 0);
      this.myBoardSlot = (cnt === 2 && rawSlot === 1) ? 2 : rawSlot;
    } else {
      this.myBoardSlot = 0;
    }
    this.state = {
      turn: 0,
      dice: 0,
      rolled: false,
      kills: new Array(0, 0, 0, 0),
      misses: new Array(0, 0, 0, 0),
      tokens: new Array(
        new Array(-1, -1, -1, -1),
        new Array(-1, -1, -1, -1),
        new Array(-1, -1, -1, -1),
        new Array(-1, -1, -1, -1)
      )
    };
    this.updateUI();
    this.draw();
  },
  startTurnTimer() {
    clearInterval(this.turnTimer);
    if (this.api.mode !== 'online' || this.gameEnded || !Core.roomStarted) return;
    this.turnSecLeft = 30;
    this.updateTurnBadge();
    this.turnTimer = setInterval(() => {
      if (window.isGamePaused || this.gameEnded) return;
      this.turnSecLeft--;
      this.updateTurnBadge();
      if (this.turnSecLeft <= 0) {
        clearInterval(this.turnTimer);
        if (this.state.turn === this.myBoardSlot) {
          this.handleTimeoutAutoMove();
        }
      }
    }, 1000);
  },
  updateTurnBadge() {
    const p = this.state.turn;
    const suffix = this.api.mode === 'online' ? (' • ⏳ ' + this.turnSecLeft + 's') : '';
    this.api.setTurn(this.customNames.at(p) + suffix, this.colors.at(p));
  },

  handleTimeoutAutoMove() {
    if (this.gameEnded || this.state.turn !== this.myBoardSlot) return;
    const p = this.myBoardSlot;
    if (!Array.isArray(this.state.misses)) this.state.misses = new Array(0, 0, 0, 0);
    const curMiss = (this.state.misses.at(p) || 0) + 1;
    this.state.misses.splice(p, 1, curMiss);
    Core.toast('⏰ সময় শেষ! অটো চাল দেওয়া হয়েছে (মিস: ' + curMiss + '/5)');
    if (curMiss >= 5) {
      this.gameEnded = true;
      clearInterval(this.turnTimer);
      this.api.syncMove({ ...this.state, forfeitSlot: p });
      Core.toast('❌ ৫ বার চাল মিস করায় আপনি পরাজিত হয়েছেন!');
      return;
    }
    if (!this.state.rolled) {
      this.executeRoll(true);
    } else {
      const movable = this.state.tokens.at(p)
        .map((pos, idx) => (this.canTokenMove(p, pos, this.state.dice) ? idx : -1))
        .filter((i) => i !== -1);
      if (movable.length > 0) {
        this.moveToken(p, movable.at(0));
      } else {
        this.nextTurnSlot();
        this.state.rolled = false;
        this.updateUI();
        this.draw();
        this.api.syncMove(this.state);
        this.startTurnTimer();
      }
    }
  },
  nextTurnSlot() {
    const idx = this.activeSlots.indexOf(this.state.turn);
    this.state.turn = this.activeSlots.at((idx + 1) % this.activeSlots.length);
  },
  onRemoteState(st) {
    if (!st) return;
    this.state = st;
    if (st.dice > 0) {
      const faces = new Array('⚀', '⚁', '⚂', '⚃', '⚄', '⚅');
      const dEl = document.getElementById('ldDice' + st.turn);
      if (dEl) dEl.innerText = faces.at(st.dice - 1);
    }
    this.updateUI();
    this.draw();
    if (typeof st.forfeitSlot === 'number' && !this.gameEnded) {
      this.gameEnded = true;
      clearInterval(this.turnTimer);
      const loserName = this.customNames.at(st.forfeitSlot);
      Core.toast('⚠️ ' + loserName + ' ৫ বার মিস করে আউট হয়েছেন!');
      if (st.forfeitSlot !== this.myBoardSlot) {
        return this.api.onWin(this.customNames.at(this.myBoardSlot));
      }
      return;
    }
    this.startTurnTimer();
  },
  updateUI() {
    const p = this.state.turn;
    this.updateTurnBadge();
    const h0 = this.state.tokens.at(0).filter((x) => x === 56).length;
    const oppSlot = this.activeSlots.includes(2) ? 2 : 1;
    const hOpp = this.state.tokens.at(oppSlot).filter((x) => x === 56).length;
    if (this.api.updateScore) {
      this.api.updateScore(h0, hOpp, 'Home: ' + h0 + '/4 | Opp: ' + hOpp + '/4');
    }
    const icons = new Array('🔵', '🔴', '🟢', '🟡');
    const misses = Array.isArray(this.state.misses) ? this.state.misses : new Array(0, 0, 0, 0);
    for (let i = 0; i < 4; i++) {
      const nameEl = document.getElementById('ldName' + i);
      if (nameEl) {
        const youTag = (this.api.mode === 'online' && this.myBoardSlot === i) ? ' (You)' : '';
        const missTag = (this.api.mode === 'online' && misses.at(i) > 0) ? (' ⚠️' + misses.at(i) + '/5') : '';
        nameEl.innerText = icons.at(i) + ' ' + this.customNames.at(i) + youTag + missTag;
      }
      const box = document.getElementById('ldBox' + i);
      if (!box) continue;
      const isMine = this.api.mode !== 'online' || i === this.myBoardSlot;
      box.style.opacity = this.activeSlots.includes(i) ? (isMine ? '1' : '0.6') : '0.25';
      box.style.borderColor = (i === p) ? '#fde047' : '#334155';
      box.style.boxShadow = (i === p) ? '0 0 14px #fde047' : 'none';
      box.style.pointerEvents = isMine ? 'auto' : 'none';
    }
  },

  rollFor(slot) {
    if (window.isGamePaused || this.gameEnded) return;
    if (slot !== this.state.turn) return Core.toast('⏳ এখন ' + this.customNames.at(this.state.turn) + '-এর চাল!');
    if (this.api.mode === 'online' && slot !== this.myBoardSlot) return Core.toast('⏳ প্রতিপক্ষের চাল!');
    if (this.api.mode === 'offline_bot' && slot !== 0) return;
    if (this.state.rolled) return Core.toast('আগে বোর্ডের হাইলাইট করা গুটি চালুন!');
    this.executeRoll(false);
  },
  canTokenMove(p, step, val) {
    if (step === -1) return val === 6;
    if (step + val > 56) return false;
    if (this.ruleMode === 'kill' && step + val >= 50 && this.state.kills.at(p) < 1) return false;
    return true;
  },
  executeRoll(isAutoBot = false) {
    SFX.dice();
    const p = this.state.turn;
    const val = Math.floor(Math.random() * 6) + 1;
    const faces = new Array('⚀', '⚁', '⚂', '⚃', '⚄', '⚅');
    const dEl = document.getElementById('ldDice' + p);
    if (dEl) {
      dEl.classList.remove('dice-rolling');
      void dEl.offsetWidth;
      dEl.classList.add('dice-rolling');
      dEl.innerText = faces.at(val - 1);
    }
    this.state.dice = val;
    const movable = this.state.tokens.at(p)
      .map((pos, idx) => (this.canTokenMove(p, pos, val) ? idx : -1))
      .filter((i) => i !== -1);
    if (movable.length === 0) {
      this.state.rolled = false;
      this.updateUI();
      this.draw();
      this.api.syncMove(this.state);
      setTimeout(() => {
        if (this.gameEnded) return;
        if (this.api.mode === 'online' && p !== this.myBoardSlot) return;
        this.nextTurnSlot();
        this.state.rolled = false;
        this.updateUI();
        this.draw();
        this.api.syncMove(this.state);
        this.startTurnTimer();
        if (this.api.mode === 'offline_bot' && this.state.turn !== 0) {
          setTimeout(() => this.executeRoll(false), 600);
        }
      }, 650);
      return;
    }
    this.state.rolled = true;
    this.updateUI();
    this.draw();
    this.api.syncMove(this.state);
    if (isAutoBot || (this.api.mode === 'offline_bot' && this.state.turn !== 0)) {
      setTimeout(() => {
        const pNow = this.state.turn;
        const pToks = this.state.tokens.at(pNow);
        let bestIdx = movable.at(0);
        let bestScore = -999;

        movable.forEach((idx) => {
          const cur = pToks.at(idx);
          const nxt = cur === -1 ? 0 : cur + val;
          let score = 0;

          if (cur === -1 && val === 6) score += 130;
          if (nxt === 56) score += 115;
          if (nxt >= 0 && nxt < 50) {
            const myGlob = (this.starts.at(pNow) + nxt) % 52;
            if (!this.safes.includes(myGlob)) {
              for (const opp of this.activeSlots) {
                if (opp === pNow) continue;
                const hits = this.state.tokens.at(opp).some((os) => os >= 0 && os < 50 && ((this.starts.at(opp) + os) % 52) === myGlob);
                if (hits) score += 155;
              }
            }
            if (this.safes.includes(myGlob)) score += 75;
          }
          if (cur < 50 && nxt >= 50) score += 85;
          score += Math.random() * 28;

          if (score > bestScore) {
            bestScore = score;
            bestIdx = idx;
          }
        });

        this.moveToken(pNow, bestIdx);
      }, 650);
    }
  },
  getCoord(pIdx, step) {
    if (step === -1) return null;
    if (step === 56) return { x: 7, y: 7 };
    if (step >= 50) return this.homes.at(pIdx).at(step - 50);
    return this.path.at((this.starts.at(pIdx) + step) % 52);
  },
  getBaseOffsets() {
    return new Array(
      new Array({x:1.9,y:10.9},{x:4.1,y:10.9},{x:1.9,y:13.1},{x:4.1,y:13.1}),
      new Array({x:1.9,y:1.9},{x:4.1,y:1.9},{x:1.9,y:4.1},{x:4.1,y:4.1}),
      new Array({x:10.9,y:1.9},{x:13.1,y:1.9},{x:10.9,y:4.1},{x:13.1,y:4.1}),
      new Array({x:10.9,y:10.9},{x:13.1,y:10.9},{x:10.9,y:13.1},{x:13.1,y:13.1})
    );
  },

  handleClick(e) {
    if (!this.state.rolled || window.isGamePaused || this.gameEnded) return;
    const p = this.state.turn;
    if (this.api.mode === 'online' && p !== this.myBoardSlot) return;
    if (this.api.mode === 'offline_bot' && p !== 0) return;
    const rect = this.canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (360 / rect.width);
    const y = (e.clientY - rect.top) * (360 / rect.height);
    const s = 360 / 15;
    const baseOffsets = this.getBaseOffsets();
    for (let i = 0; i < 4; i++) {
      const step = this.state.tokens.at(p).at(i);
      let cx = 0;
      let cy = 0;
      if (step === -1) {
        const pt = baseOffsets.at(p).at(i);
        cx = pt.x * s;
        cy = pt.y * s;
      } else {
        const c = this.getCoord(p, step);
        cx = c.x * s + s / 2;
        cy = c.y * s + s / 2;
      }
      if (Math.hypot(x - cx, y - cy) < 25 && this.canTokenMove(p, step, this.state.dice)) {
        this.moveToken(p, i);
        break;
      }
    }
  },
  moveToken(p, idx) {
    const val = this.state.dice;
    const pTokens = this.state.tokens.at(p);
    const cur = pTokens.at(idx);
    const nextVal = cur === -1 ? 0 : cur + val;
    pTokens.splice(idx, 1, nextVal);
    SFX.move();
    let extra = (val === 6 || nextVal === 56);
    let newStep = nextVal;
    if (newStep >= 0 && newStep < 50) {
      let myGlob = (this.starts.at(p) + newStep) % 52;
      if (this.ruleMode === 'arrow') {
        if (this.arrows[myGlob]) {
          const jump = this.arrows[myGlob] - myGlob;
          newStep += jump;
          pTokens.splice(idx, 1, newStep);
          myGlob = (this.starts.at(p) + newStep) % 52;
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
          if (this.teamMode && (opp % 2 === p % 2)) continue;
          const oppTokens = this.state.tokens.at(opp);
          for (let j = 0; j < 4; j++) {
            const oStep = oppTokens.at(j);
            if (oStep >= 0 && oStep < 50 && ((this.starts.at(opp) + oStep) % 52) === myGlob) {
              oppTokens.splice(j, 1, -1);
              this.state.kills.splice(p, 1, this.state.kills.at(p) + 1);
              extra = true;
              SFX.capture();
              Core.toast('💥 শত্রুর গুটি কাটা পড়েছে! বোনাস চাল!');
            }
          }
        }
      }
    }
    this.state.rolled = false;
    this.draw();
    if (this.teamMode) {
      const mate = (p + 2) % 4;
      const myHome = this.state.tokens.at(p).filter((st) => st === 56).length;
      const mateHome = this.state.tokens.at(mate).filter((st) => st === 56).length;
      if (myHome === 4 && mateHome === 4) {
        this.gameEnded = true;
        clearInterval(this.turnTimer);
        this.api.syncMove(this.state);
        return this.api.onWin(this.customNames.at(p) + ' & ' + this.customNames.at(mate) + ' (Team Win)');
      }
    } else {
      const homeCount = pTokens.filter((st) => st === 56).length;
      if ((this.ruleMode === 'quick' && homeCount >= 1) || homeCount === 4) {
        this.gameEnded = true;
        clearInterval(this.turnTimer);
        this.api.syncMove(this.state);
        return this.api.onWin(this.customNames.at(p));
      }
    }
    if (!extra) this.nextTurnSlot();
    this.updateUI();
    this.api.syncMove(this.state);
    this.startTurnTimer();
    if (this.api.mode === 'offline_bot' && this.state.turn !== 0) {
      setTimeout(() => this.executeRoll(false), 650);
    }
  },
  draw() {
    const ctx = this.ctx, s = 360 / 15;
    ctx.fillStyle = '#fefce8';
    ctx.fillRect(0, 0, 360, 360);
    const baseOffsets = this.getBaseOffsets();
    const corners = new Array(
      { x: 0, y: 9 * s, c: '#2563eb', dc: '#1e3a8a', lbl: this.customNames.at(0), off: baseOffsets.at(0) },
      { x: 0, y: 0, c: '#dc2626', dc: '#7f1d1d', lbl: this.customNames.at(1), off: baseOffsets.at(1) },
      { x: 9 * s, y: 0, c: '#16a34a', dc: '#14532d', lbl: this.customNames.at(2), off: baseOffsets.at(2) },
      { x: 9 * s, y: 9 * s, c: '#eab308', dc: '#854d0e', lbl: this.customNames.at(3), off: baseOffsets.at(3) }
    );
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
        ctx.arc(pt.x * s, pt.y * s, s * 0.52, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(pt.x * s, pt.y * s, s * 0.36, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(h.lbl, h.x + 3 * s, h.y + 5.75 * s);
    });
    for (let i = 1; i <= 5; i++) {
      ctx.fillStyle = '#3b82f6'; ctx.fillRect(7 * s, (14 - i) * s, s, s);
      ctx.fillStyle = '#ef4444'; ctx.fillRect(i * s, 7 * s, s, s);
      ctx.fillStyle = '#22c55e'; ctx.fillRect(7 * s, i * s, s, s);
      ctx.fillStyle = '#facc15'; ctx.fillRect((14 - i) * s, 7 * s, s, s);
    }
    const startColors = { 0: '#3b82f6', 13: '#ef4444', 26: '#22c55e', 39: '#facc15' };
    this.safes.forEach((idx) => {
      const cell = this.path.at(idx);
      ctx.fillStyle = startColors[idx] || '#e2e8f0';
      ctx.fillRect(cell.x * s, cell.y * s, s, s);
      ctx.fillStyle = startColors[idx] ? '#ffffff' : '#b45309';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★', cell.x * s + s / 2, cell.y * s + s * 0.72);
    });
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.9;
    for (let i = 0; i <= 15; i++) {
      ctx.beginPath(); ctx.moveTo(i * s, 0); ctx.lineTo(i * s, 360); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * s); ctx.lineTo(360, i * s); ctx.stroke();
    }
    const cx0 = 6 * s, cy0 = 6 * s, cx1 = 9 * s, cy1 = 9 * s, mid = 7.5 * s;
    const tris = new Array(
      { p1:{x:cx0,y:cy1}, p2:{x:cx1,y:cy1}, col:'#2563eb' },
      { p1:{x:cx0,y:cy0}, p2:{x:cx0,y:cy1}, col:'#dc2626' },
      { p1:{x:cx0,y:cy0}, p2:{x:cx1,y:cy0}, col:'#16a34a' },
      { p1:{x:cx1,y:cy0}, p2:{x:cx1,y:cy1}, col:'#eab308' }
    );
    tris.forEach((t) => {
      ctx.fillStyle = t.col;
      ctx.beginPath();
      ctx.moveTo(t.p1.x, t.p1.y);
      ctx.lineTo(t.p2.x, t.p2.y);
      ctx.lineTo(mid, mid);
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
    for (const p of this.activeSlots) {
      this.state.tokens.at(p).forEach((step, idx) => {
        let cx = 0;
        let cy = 0;
        if (step === -1) {
          const pt = baseOffsets.at(p).at(idx);
          cx = pt.x * s;
          cy = pt.y * s;
        } else {
          const c = this.getCoord(p, step);
          cx = c.x * s + s / 2;
          cy = c.y * s + s / 2;
        }
        const movable = this.state.rolled && this.state.turn === p && this.canTokenMove(p, step, this.state.dice);
        if (movable) {
          const pulseR = 13 + Math.sin(this.pulsePhase) * 2.5;
          ctx.beginPath();
          ctx.arc(cx, cy, pulseR, 0, Math.PI * 2);
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 3;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(cx + 1.5, cy + 2.5, 10, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fill();
        const g = ctx.createRadialGradient(cx - 3, cy - 3, 1.5, cx, cy, 10);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.35, this.colors.at(p));
        g.addColorStop(1, this.darkColors.at(p));
        ctx.beginPath();
        ctx.arc(cx, cy, 10, 0, Math.PI * 2);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      });
    }
  },
  destroy() {
    clearInterval(this.animLoop);
    clearInterval(this.turnTimer);
  }
};

