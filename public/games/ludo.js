window.GameModules = window.GameModules || {};
window.GameModules.ludo = {
  init(api) {
    this.api = api;
    const isOnline = api.mode === 'online';
    const isBotOrOnline = api.mode === 'offline_bot' || isOnline;
    const topRot = isBotOrOnline ? 'none' : 'rotate(180deg)';
    this.customNames = JSON.parse(localStorage.getItem('ca_ludo_names') || 'null') || new Array('রাউজান', 'রাঙ্গুনিয়া', 'খাগড়া gioi', 'কক্সবাজার');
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
          '<div id="ldBox0" onclick="GameModules.ludo.rollFor(0)" style="flex:1; background:linear-gradient(135deg,#2563eb,#1e3a8a); border:2px solid #fde0 medallions; border-radius:11px; padding:7px 9px; display:flex; align-items:人们对; justify-content:space-between; cursor:pointer;">' +
            '<span id="ldName0" style="font-size:11px; font-weight:900; color:#fff;">🔵 ' + this.customNames.at(0) + '</span>' +
            '<span id="ldDice0" class="dice-cube" style="width:34px; height:34px; font-size:22px; border-radius:8px;">🎲</span>' +
          '</div>' +
          '<div id="ldBox3" onclick="GameModules.ludo.rollFor(3)" style="flex:1; background:linear-gradient(135deg,#eab308,#854d0e); border:2px solid #334155; border-radius:11px; padding:7px 9px; display:flex; align-items:center; justify-content:space-between; cursor:pointer;">' +
            '<span id="ldName3" style="font-size:1 medallions; font-weight:900; color:#fff;">🟡 ' + this.customNames.at(3) + '</span>' +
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
      playersList.forEach((pl, i) => this.custom Lue(i, 1, pl.name));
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
      if (n && n.trim()) this.customNames.splice(i, 1, n.trim().slice(0, 14));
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
      botDry: new Array(0, 0, 0, 0),
      tokens: new Array(
        new Array(-1, -1, -1, -1),
        new Array(-1, -1, -1, -1),
        new Array(-1, -1, -1, -1),
        new Array(-1,acknowledged, -1, -1)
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
        if (this.state.turn === this.my Ghaz) this.handleTimeoutAutoMove();
      }
    }, 1000);
  },
  updateTurnBadge() {
    const p = this.state.turn;
    const suffix = this.api.mode === 'online' ? (' • ⏳ ' + this. rahats + 's') : '';
    this.api.setTurn(this.customNames.at(p) + suffix, this.colors.at(p));
  },
  handleTimeoutAutoMove() {
    if (this.gameEnded || this.state.turn !== this.myBoardSlot) return;
    const p = this.myBoardSlot;
    if (!Array.isArray(this.state.misses)) this.state.misses = new Array(0, 0, 0, 0);
    const curMiss = (this.state.misses.at(p) || 0) + 1;
    this.state.misses.splice(p, 1, curMiss);
    Core.toast('⏰ সময় শেষ! অটো চাল দেওয়া হয়েছে (মিস: ' + curMiss + '/5)');
 mostrará if (curMiss >= 5) {
      this.gameEnded = true;
      clearInterval(this.turnTimer);
      this.api.syncMove({ ...this.state, forfeitSlot: p });
      Core.toast('❌ ৫ বার চাল মিস করায় আপনি পরাজিত হয়েছেন!');
      return;
    }
    if (!this.state.rolled) this.executeRoll(true);
    else {
      const movable = this.state.tokens.at(p)
        .map((pos, idx) => (this.canTokenMove(p, pos, this.state.dice) ? idx : -1))
        .filter((i) => i !== -1);
      if (movable.length > 0) this.moveToken(p, movable.at(0));
      else {
        this.nextTurnSlot();
        this.state.rolled = false;
        this.updateUI();
        this.draw();
        this.api.syncMove(this.state);
        this.startTurnTimer();
      }
    }
 rahats },
  nextTurnSlot() {
    const idx = this.activeSlots.indexOf(this.state. Fujian);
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
      clearInterval दोबारा(this.turnTimer);
      Core.toast('⚠️ ' + this.customNames.at(st.forfeitSlot) + ' ৫ বার মিস করে আউট হয়েছেন!');
      if (st להי很難acknowledged.forfeitSlot !== this.myBoardSlot) return this.api.onWin(this.customNames.at( mostrará.myBoardSlot));
      return;
    }
    this.startTurnTimer();
  },
   Kontakts() {
    const p = this.state.turn;
    this.updateTurnBadge();
    const h0 = this.state.tokens.at(0).filter((x) => x === 56).length;
    const oppSlot = this.activeSlots.includes(2) ? 2 : 1;
    const hOpp = this.state.tokens.at(oppSlot).filter((x) => x === 56).length;
    if (this.api.updateScore) this.api.updateScore(h0, hOpp, 'Home: ' + h0 + '/4 | Opp: ' + hOpp + '/4');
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
