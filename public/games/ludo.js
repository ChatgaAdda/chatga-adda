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
    this.isRolling = false;
    this.pairLockMode = false;
    this.myBoardSlot = api.mySlot || 0;
    api.controls.innerHTML = '';
    api.stage.innerHTML =
      '<div style="position:relative; width:100%; max-width:366px; margin:0 auto;">' +
        '<div style="display:' + (isOnline ? 'none' : 'flex') + '; gap:5px; margin-bottom:4px;">' +
          '<select id="ldPCount" onchange="GameModules.ludo.resetConfig()" style="flex:1; background:#0f172a; color:#fde047; border:1px solid #f59e0b; padding:5px 6px; border-radius:8px; font-size:11px; font-weight:800;">' +
            '<option value="2" ' + (isBotOrOnline ? 'selected' : '') + '>2 Players</option>' +
            '<option value="3">3 Players</option>' +
            '<option value="4" ' + (!isBotOrOnline ? 'selected' : '') + '>4 Players</option>' +
          '</select>' +
          '<select id="ldRuleMode" onchange="GameModules.ludo.resetConfig()" style="flex:1.2; background:#0f172a; color:#6ee7b7; border:1px solid #10b981; padding:5px 6px; border-radius:8px; font-size:11px; font-weight:800;">' +
            '<option value="classic">👑 Classic Mode</option>' +
            '<option value="team">🤝 2v2 Team Mode</option>' +
            '<option value="quick">⚡ Quick (1 Token Win)</option>' +
            '<option value="kill">⚔️ Master (1 Kill Req)</option>' +
            '<option value="arrow">🚀 Arrow & 2x Dice</option>' +
          '</select>' +
          '<button onclick="GameModules.ludo.openNameEditor()" style="background:#1e293b; color:#fde047; border:1px solid #f59e0b; border-radius:8px; padding:4px 8px; font-size:11px; font-weight:800; cursor:pointer;">✏️ নাম</button>' +
        '</div>' +
        '<div id="ldTeamBanner" style="display:none; text-align:center; background:rgba(245,158,11,0.18); border:1px solid #fde047; border-radius:8px; padding:3px; margin-bottom:4px; font-size:11px; font-weight:900; color:#fde047;">🤝 2v2 TEAM MODE (🔵+🟢 vs 🔴+🟡)</div>' +
        '<div style="display:flex; justify-content:space-between; gap:8px; margin-bottom:4px;">' +
          '<div id="ldBox1" onclick="GameModules.ludo.rollFor(1)" style="flex:1; transform:' + topRot + '; background:linear-gradient(135deg,#dc2626,#7f1d1d); border:2px solid #334155; border-radius:11px; padding:6px 9px; display:flex; align-items:center; justify-content:space-between; cursor:pointer;">' +
            '<span id="ldName1" style="font-size:11px; font-weight:900; color:#fff;">🔴 ' + this.customNames.at(1) + '</span>' +
            '<span id="ldDice1" class="dice-cube" style="width:32px; height:32px; font-size:21px; border-radius:8px;">🎲</span>' +
          '</div>' +
          '<div id="ldBox2" onclick="GameModules.ludo.rollFor(2)" style="flex:1; transform:' + topRot + '; background:linear-gradient(135deg,#16a34a,#14532d); border:2px solid #334155; border-radius:11px; padding:6px 9px; display:flex; align-items:center; justify-content:space-between; cursor:pointer;">' +
            '<span id="ldName2" style="font-size:11px; font-weight:900; color:#fff;">🟢 ' + this.customNames.at(2) + '</span>' +
            '<span id="ldDice2" class="dice-cube" style="width:32px; height:32px; font-size:21px; border-radius:8px;">🎲</span>' +
          '</div>' +
        '</div>' +
        '<canvas id="ludoCanvas" width="360" height="360" style="width:100%; max-width:356px; display:block; margin:0 auto; border:4px solid #f59e0b; border-radius:16px; box-shadow:0 8px 25px rgba(0,0,0,0.7);"></canvas>' +
        '<div id="ldPoolBar" style="display:flex; flex-wrap:wrap; justify-content:center; align-items:center; gap:6px; min-height:36px; margin-top:5px;"></div>' +
        '<div style="display:flex; justify-content:space-between; gap:8px; margin-top:4px; margin-bottom:14px;">' +
          '<div id="ldBox0" onclick="GameModules.ludo.rollFor(0)" style="flex:1; background:linear-gradient(135deg,#2563eb,#1e3a8a); border:2px solid #fde047; border-radius:11px; padding:6px 9px; display:flex; align-items:center; justify-content:space-between; cursor:pointer;">' +
            '<span id="ldName0" style="font-size:11px; font-weight:900; color:#fff;">🔵 ' + this.customNames.at(0) + '</span>' +
            '<span id="ldDice0" class="dice-cube" style="width:32px; height:32px; font-size:21px; border-radius:8px;">🎲</span>' +
          '</div>' +
          '<div id="ldBox3" onclick="GameModules.ludo.rollFor(3)" style="flex:1; background:linear-gradient(135deg,#eab308,#854d0e); border:2px solid #334155; border-radius:11px; padding:6px 9px; display:flex; align-items:center; justify-content:space-between; cursor:pointer;">' +
            '<span id="ldName3" style="font-size:11px; font-weight:900; color:#fff;">🟡 ' + this.customNames.at(3) + '</span>' +
            '<span id="ldDice3" class="dice-cube" style="width:32px; height:32px; font-size:21px; border-radius:8px;">🎲</span>' +
          '</div>' +
        '</div>' +
        '<div id="ldNameModal" style="display:none; position:absolute; inset:10px; background:rgba(4,19,15,0.96); border:2px solid #fde047; border-radius:16px; padding:14px; z-index:20; flex-direction:column; justify-content:center; gap:8px;">' +
          '<div style="font-size:14px; font-weight:900; color:#fde047; text-align:center;">✏️ প্লেয়ারদের নাম পরিবর্তন করুন</div>' +
          '<input id="ldInp0" style="padding:7px 10px; border-radius:8px; border:1px solid #3b82f6; background:#0f172a; color:#fff; font-size:12px;" placeholder="🔵 Blue Name" />' +
          '<input id="ldInp1" style="padding:7px 10px; border-radius:8px; border:1px solid #ef4444; background:#0f172a; color:#fff; font-size:12px;" placeholder="🔴 Red Name" />' +
          '<input id="ldInp2" style="padding:7px 10px; border-radius:8px; border:1px solid #22c55e; background:#0f172a; color:#fff; font-size:12px;" placeholder="🟢 Green Name" />' +
          '<input id="ldInp3" style="padding:7px 10px; border-radius:8px; border:1px solid #eab308; background:#0f172a; color:#fff; font-size:12px;" placeholder="🟡 Yellow Name" />' +
          '<div style="display:flex; gap:8px; margin-top:4px;">' +
            '<button onclick="GameModules.ludo.saveNameEditor()" style="flex:1; background:#10b981; color:#fff; border:none; border-radius:8px; padding:8px; font-weight:900; cursor:pointer;">✅ সেভ করুন</button>' +
            '<button onclick="document.getElementById(\'ldNameModal\').style.display=\'none\'" style="flex:1; background:#475569; color:#fff; border:none; border-radius:8px; padding:8px; font-weight:900; cursor:pointer;">❌ বাতিল</button>' +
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
      new Array({x:7,y:13},{x:7,y:12},{x:7,y:11},{x:7,y:10},{x:7,y:9}),
      new Array({x:1,y:7},{x:2,y:7},{x:3,y:7},{x:4,y:7},{x:5,y:7}),
      new Array({x:7,y:1},{x:7,y:2},{x:7,y:3},{x:7,y:4},{x:7,y:5}),
      new Array({x:13,y:7},{x:12,y:7},{x:11,y:7},{x:10,y:7},{x:9,y:7})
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
      if (!window.isGamePaused && this.state && !this.state.canRoll && this.state.dicePool && this.state.dicePool.length > 0) {
        this.pulsePhase += 0.25;
        this.draw();
      }
    }, 60);
    this.resetConfig();
  },
  openNameEditor() {
    SFX.click();
    for (let i = 0; i < 4; i++) {
      const inp = document.getElementById('ldInp' + i);
      if (inp) inp.value = this.customNames.at(i);
    }
    const m = document.getElementById('ldNameModal');
    if (m) m.style.display = 'flex';
  },
  saveNameEditor() {
    SFX.click();
    for (let i = 0; i < 4; i++) {
      const inp = document.getElementById('ldInp' + i);
      if (inp && inp.value.trim()) this.customNames.splice(i, 1, inp.value.trim().slice(0, 14));
    }
    localStorage.setItem('ca_ludo_names', JSON.stringify(this.customNames));
    const m = document.getElementById('ldNameModal');
    if (m) m.style.display = 'none';
    this.updateUI();
    this.draw();
    Core.toast('✅ প্লেয়ারদের নাম সেভ হয়েছে!');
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
  resetConfig() {
    clearInterval(this.turnTimer);
    this.gameEnded = false;
    this.isRolling = false;
    this.pairLockMode = false;
    const rawRule = this.api.mode === 'online' ? 'classic' : document.getElementById('ldRuleMode').value;
    this.teamMode = this.api.mode === 'online' ? Boolean(Core && Core.roomTeamMode) : (rawRule === 'team');
    if (this.teamMode && this.api.mode !== 'online') {
      const pSel = document.getElementById('ldPCount');
      if (pSel) pSel.value = '4';
    }
    const banner = document.getElementById('ldTeamBanner');
    if (banner) banner.style.display = this.teamMode ? 'block' : 'none';
    const cnt = this.api.mode === 'online' ? (Core.roomMaxPlayers || 2) : Number(document.getElementById('ldPCount').value);
    this.ruleMode = rawRule === 'team' ? 'classic' : rawRule;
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
      dicePool: new Array(),
      selPoolIdx: 0,
      canRoll: true,
      sixStreak: 0,
      teamSixUnlocked: new Array(false, false, false, false),
      winners: new Array(),
      kills: new Array(0, 0, 0, 0),
      misses: new Array(0, 0, 0, 0),
      activePairs: new Array(null, null, null, null),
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
        if (this.state.turn === this.myBoardSlot) this.handleTimeoutAutoMove();
      }
    }, 1000);
  },
  updateTurnBadge() {
    const p = this.state.turn;
    const suffix = this.api.mode === 'online' ? (' • ⏳ ' + this.turnSecLeft + 's') : '';
    this.api.setTurn(this.customNames.at(p) + suffix, this.colors.at(p));
  },
  getControlTargetSlot(p) {
    if (!this.teamMode) return p;
    const pFinished = this.state.tokens.at(p).every((st) => st === 56);
    if (!pFinished) return p;
    const unlocked = Array.isArray(this.state.teamSixUnlocked) && this.state.teamSixUnlocked.at(p);
    return unlocked ? ((p + 2) % 4) : p;
  },
  isEnemyActivePairAt(p, globCell) {
    if (this.safes.includes(globCell)) return false;
    if (!Array.isArray(this.state.activePairs)) return false;
    for (const opp of this.activeSlots) {
      if (opp === p || (this.teamMode && (opp % 2 === p % 2))) continue;
      const oppPair = this.state.activePairs.at(opp);
      if (Array.isArray(oppPair) && oppPair.length === 2) {
        const s0 = this.state.tokens.at(opp).at(oppPair.at(0));
        const s1 = this.state.tokens.at(opp).at(oppPair.at(1));
        if (s0 === s1 && s0 >= 0 && s0 < 51 && ((this.starts.at(opp) + s0) % 52) === globCell) {
          return true;
        }
      }
    }
    return false;
  },
  isPathBlockedByPair(p, curStep, moveSteps, isPairedMove) {
    if (isPairedMove) return false;
    const startIdx = curStep === -1 ? 0 : curStep + 1;
    const endIdx = curStep === -1 ? 0 : curStep + moveSteps;
    for (let s = startIdx; s <= endIdx; s++) {
      if (s >= 0 && s < 51) {
        const gCell = (this.starts.at(p) + s) % 52;
        if (this.isEnemyActivePairAt(p, gCell)) return true;
      }
    }
    return false;
  },
  getMyPairIndicesAtStep(p, step) {
    if (step < 0 || step >= 51) return new Array();
    if (this.safes.includes((this.starts.at(p) + step) % 52)) return new Array();
    const res = new Array();
    this.state.tokens.at(p).forEach((st, i) => { if (st === step) res.push(i); });
    return res.length >= 2 ? res.slice(0, 2) : new Array();
  },
  canPairMove(p, step, val) {
    if (step < 0 || step >= 51) return false;
    if (val % 2 !== 0) return false;
    const half = val / 2;
    const pairIdx = this.getMyPairIndicesAtStep(p, step);
    if (pairIdx.length < 2) return false;
    if (step + half > 56) return false;
    if (this.ruleMode === 'kill' && step + half >= 51 && this.state.kills.at(p) < 1) return false;
    return true;
  },
  canTokenMove(p, step, val, tokIdx = -1) {
    if (!Array.isArray(this.state.activePairs)) this.state.activePairs = new Array(null, null, null, null);
    const lockedPair = this.state.activePairs.at(p);
    if (Array.isArray(lockedPair) && lockedPair.length === 2) {
      const s0 = this.state.tokens.at(p).at(lockedPair.at(0));
      const s1 = this.state.tokens.at(p).at(lockedPair.at(1));
      if (s0 === s1 && s0 >= 0 && s0 < 51 && !this.safes.includes((this.starts.at(p) + s0) % 52)) {
        if (tokIdx !== -1 && lockedPair.includes(tokIdx)) {
          return this.canPairMove(p, step, val);
        }
        if (tokIdx === -1 && step === s0) {
          return this.canPairMove(p, step, val);
        }
      } else {
        this.state.activePairs.splice(p, 1, null);
      }
    }
    if (this.pairLockMode) return this.canPairMove(p, step, val);
    if (step === -1) return val === 6 && !this.isPathBlockedByPair(p, -1, 0, false);
    if (step + val > 56) return false;
    if (this.ruleMode === 'kill' && step + val >= 51 && this.state.kills.at(p) < 1) return false;
    if (this.isPathBlockedByPair(p, step, val, false)) return false;
    return true;
  },
  togglePairMoveMode() {
    SFX.click();
    this.pairLockMode = !this.pairLockMode;
    this.updateUI();
    this.draw();
  },
  handleTimeoutAutoMove() {
    if (this.gameEnded || this.state.turn !== this.myBoardSlot) return;
    const p = this.myBoardSlot;
    if (!Array.isArray(this.state.misses)) this.state.misses = new Array(0, 0, 0, 0);
    const curMiss = (this.state.misses.at(p) || 0) + 1;
    this.state.misses.splice(p, 1, curMiss);
    Core.toast('⏰ সময় শেষ! চাল বাতিল (মিস: ' + curMiss + '/5)');
    if (curMiss >= 5) {
      this.gameEnded = true;
      clearInterval(this.turnTimer);
      this.api.syncMove({ ...this.state, forfeitSlot: p });
      Core.toast('❌ ৫ বার চাল মিস করায় আপনি পরাজিত হয়েছেন!');
      return;
    }
    this.nextTurnSlot();
    this.updateUI();
    this.draw();
    this.api.syncMove(this.state);
    this.startTurnTimer();
  },
  nextTurnSlot() {
    this.state.sixStreak = 0;
    this.state.dicePool = new Array();
    this.state.selPoolIdx = 0;
    this.state.canRoll = true;
    this.pairLockMode = false;
    const wins = Array.isArray(this.state.winners) ? this.state.winners : new Array();
    const total = this.activeSlots.length;
    let idx = this.activeSlots.indexOf(this.state.turn);
    for (let step = 0; step < total; step++) {
      idx = (idx + 1) % total;
      const cand = this.activeSlots.at(idx);
      if (this.teamMode || !wins.includes(cand)) {
        this.state.turn = cand;
        return;
      }
    }
  },
  selectPoolDie(idx) {
    if (this.state.canRoll) return Core.toast('🎲 আগে সব ডাইস মারা শেষ করুন!');
    if (!Array.isArray(this.state.dicePool) || idx < 0 || idx >= this.state.dicePool.length) return;
    SFX.click();
    this.state.selPoolIdx = idx;
    this.pairLockMode = false;
    this.updateUI();
    this.draw();
    this.tryAutoSingleOption(this.state.turn);
  },
  onRemoteState(st) {
    if (!st) return;
    this.state = st;
    if (!Array.isArray(this.state.dicePool)) this.state.dicePool = new Array();
    this.isRolling = false;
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
      if (st.forfeitSlot !== this.myBoardSlot) return this.api.onWin(this.customNames.at(this.myBoardSlot));
      return;
    }
    this.startTurnTimer();
  },
  updateUI() {
    const p = this.state.turn;
    const targetP = this.getControlTargetSlot(p);
    const wins = Array.isArray(this.state.winners) ? this.state.winners : new Array();
    const pool = Array.isArray(this.state.dicePool) ? this.state.dicePool : new Array();
    const faces = new Array('⚀', '⚁', '⚂', '⚃', '⚄', '⚅');
    const medals = new Array('🥇1st', '🥈2nd', '🥉3rd');
    this.updateTurnBadge();
    const h0 = this.state.tokens.at(0).filter((x) => x === 56).length;
    const oppSlot = this.activeSlots.includes(2) ? 2 : 1;
    const hOpp = this.state.tokens.at(oppSlot).filter((x) => x === 56).length;
    if (this.api.updateScore) this.api.updateScore(h0, hOpp, 'Home: ' + h0 + '/4 | Opp: ' + hOpp + '/4');

    const poolBar = document.getElementById('ldPoolBar');
    if (poolBar) {
      if (pool.length === 0) {
        const helperTxt = targetP !== p ? ` (🤝 ${this.customNames.at(targetP)}-এর গুটি টানছেন)` : '';
        poolBar.innerHTML = `<span style="font-size:11.5px; color:#cbd5e1; font-weight:700;">🎲 ${this.customNames.at(p)}-এর ডাইস মারার পালা${helperTxt}</span>`;
      } else {
        const curVal = pool.at(this.state.selPoolIdx || 0);
        const lockedPair = Array.isArray(this.state.activePairs) ? this.state.activePairs.at(targetP) : null;
        const hasUnlockedPair = !this.state.canRoll && this.state.tokens.at(targetP).some((st, ti) => (!lockedPair || !lockedPair.includes(ti)) && this.canPairMove(targetP, st, curVal));
        const pairBtn = (!this.state.canRoll && hasUnlockedPair)
          ? `<button onclick="GameModules.ludo.togglePairMoveMode()" style="padding:4px 8px; border-radius:8px; font-size:11px; font-weight:900; cursor:pointer; border:1.5px solid #fde047; background:${this.pairLockMode ? '#dc2626' : '#065f46'}; color:#fff;">${this.pairLockMode ? '🔒 জোড় চালু (+' + (curVal / 2) + ')' : '🔗 জোড় চালুন'}</button>`
          : (lockedPair ? '<span style="font-size:10.5px; color:#fca5a5; font-weight:900;">🔒 জোড় লক (স্টপে বসাতে হবে)</span>' : '');
        const prefix = this.state.canRoll
          ? '<span style="font-size:11px; color:#fde047; font-weight:800;">জমা (আবার মারুন):</span>'
          : '<span style="font-size:11px; color:#6ee7b7; font-weight:800;">চাল দিন:</span>';
        poolBar.innerHTML = prefix +
          pool.map((v, idx) => {
            const act = !this.state.canRoll && idx === (this.state.selPoolIdx || 0);
            const st = act
              ? 'width:32px; height:32px; font-size:22px; border-radius:8px; cursor:pointer; border:2.5px solid #10b981; box-shadow:0 0 10px #fde047;'
              : 'width:30px; height:30px; font-size:20px; border-radius:8px; cursor:pointer; opacity:0.88;';
            return `<span class="dice-cube" onclick="GameModules.ludo.selectPoolDie(${idx})" style="${st}">${faces.at(v - 1)}</span>`;
          }).join('') + pairBtn;
      }
    }

    const icons = new Array('🔵', '🔴', '🟢', '🟡');
    for (let i = 0; i < 4; i++) {
      const nameEl = document.getElementById('ldName' + i);
      const wRank = wins.indexOf(i);
      if (nameEl) {
        const youTag = (this.api.mode === 'online' && this.myBoardSlot === i) ? ' (You)' : '';
        const rankTag = (!this.teamMode && wRank !== -1) ? (' ' + medals.at(wRank)) : '';
        nameEl.innerText = icons.at(i) + ' ' + this.customNames.at(i) + youTag + rankTag;
      }
      const box = document.getElementById('ldBox' + i);
      if (!box) continue;
      const isActiveSlot = this.activeSlots.includes(i) && (this.teamMode || wRank === -1);
      const isTurnBox = isActiveSlot && i === p && (!this.api.mode || this.api.mode !== 'online' || i === this.myBoardSlot);
      box.style.opacity = !this.activeSlots.includes(i) ? '0.2' : ((!this.teamMode && wRank !== -1) ? '0.65' : (i === p ? '1' : '0.72'));
      box.style.borderColor = (i === p && (this.teamMode || wRank === -1)) ? '#fde047' : '#334155';
      box.style.boxShadow = (i === p && (this.teamMode || wRank === -1)) ? '0 0 14px #fde047' : 'none';
      box.style.pointerEvents = isTurnBox ? 'auto' : 'none';
    }
  },
  rollFor(slot) {
    if (window.isGamePaused || this.gameEnded || this.isRolling) return;
    if (slot !== this.state.turn) return Core.toast('⏳ এখন ' + this.customNames.at(this.state.turn) + '-এর চাল!');
    if (this.api.mode === 'online' && slot !== this.myBoardSlot) return Core.toast('⏳ প্রতিপক্ষের চাল!');
    if (this.api.mode === 'offline_bot' && slot !== 0) return;
    if (!this.state.canRoll) return Core.toast('আগে জমা থাকা ডাইস চাল শেষ করুন!');
    this.executeRoll(false);
  },
  hasAnyMovableForPool(p) {
    const targetP = this.getControlTargetSlot(p);
    if (this.teamMode && this.state.tokens.at(p).every((st) => st === 56) && targetP === p) return -1;
    const pool = Array.isArray(this.state.dicePool) ? this.state.dicePool : new Array();
    for (let pi = 0; pi < pool.length; pi++) {
      const val = pool.at(pi);
      if (this.state.tokens.at(targetP).some((pos, ti) => this.canTokenMove(targetP, pos, val, ti))) return pi;
    }
    return -1;
  },
  tryAutoSingleOption(p) {
    if (this.gameEnded || this.isRolling || this.state.canRoll) return false;
    if (this.api.mode === 'online' && p !== this.myBoardSlot) return false;
    if (this.api.mode === 'offline_bot' && p !== 0) return false;
    const targetP = this.getControlTargetSlot(p);
    const pool = Array.isArray(this.state.dicePool) ? this.state.dicePool : new Array();
    if (pool.length === 0) return false;
    const val = pool.at(this.state.selPoolIdx || 0);
    const pToks = this.state.tokens.at(targetP);
    const movable = pToks.map((pos, idx) => (this.canTokenMove(targetP, pos, val, idx) ? idx : -1)).filter((i) => i !== -1);
    if (movable.length === 0) return false;

    const distinctPositions = new Set(movable.map((idx) => pToks.at(idx)));
    const lockedPair = Array.isArray(this.state.activePairs) ? this.state.activePairs.at(targetP) : null;
    if (!lockedPair && distinctPositions.size === 1) {
      const onlyStep = pToks.at(movable.at(0));
      if (this.canPairMove(targetP, onlyStep, val)) return false;
    }
    if (movable.length === 1 || distinctPositions.size === 1) {
      this.isRolling = true;
      setTimeout(() => {
        this.isRolling = false;
        if (!this.gameEnded && this.state.turn === p && !this.state.canRoll && this.state.dicePool.length > 0) {
          this.moveToken(targetP, movable.at(0));
        }
      }, 420);
      return true;
    }
    return false;
  },
  executeRoll(isAutoBot = false) {
    if (this.isRolling || !this.state.canRoll) return;
    this.isRolling = true;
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
    if (!Array.isArray(this.state.dicePool)) this.state.dicePool = new Array();

    if (val === 6) {
      this.state.sixStreak = (this.state.sixStreak || 0) + 1;
      if (this.state.sixStreak >= 3) {
        Core.toast('⚠️ একসাথে ৩টি ছক্কা! আগের সব চাল বাতিল!');
        this.state.dicePool = new Array();
        this.state.canRoll = false;
        this.updateUI();
        this.draw();
        setTimeout(() => {
          this.isRolling = false;
          if (this.gameEnded) return;
          this.nextTurnSlot();
          this.updateUI();
          this.draw();
          this.api.syncMove(this.state);
          this.startTurnTimer();
          if (this.api.mode === 'offline_bot' && this.state.turn !== 0) setTimeout(() => this.executeRoll(false), 600);
        }, 750);
        return;
      }
      if (this.teamMode && this.state.tokens.at(p).every((st) => st === 56)) {
        if (!Array.isArray(this.state.teamSixUnlocked)) this.state.teamSixUnlocked = new Array(false, false, false, false);
        if (!this.state.teamSixUnlocked.at(p)) {
          this.state.teamSixUnlocked.splice(p, 1, true);
          Core.toast('🤝 ছক্কা পড়েছে! এখন টিমমেটের গুটি টানতে পারবেন!');
        }
      }
      this.state.dicePool.push(6);
      this.state.canRoll = true;
      this.isRolling = false;
      Core.toast('🎉 ছক্কা জমা হয়েছে! আগে সব ডাইস মারা শেষ করুন');
      this.updateUI();
      this.draw();
      this.api.syncMove(this.state);
      if (isAutoBot || (this.api.mode === 'offline_bot' && p !== 0)) {
        setTimeout(() => this.executeRoll(false), 600);
      }
      return;
    }

    this.state.sixStreak = 0;
    this.state.dicePool.push(val);
    this.state.canRoll = false;
    const validPoolIdx = this.hasAnyMovableForPool(p);

    if (validPoolIdx === -1) {
      if (this.teamMode && this.state.tokens.at(p).every((st) => st === 56) && !(this.state.teamSixUnlocked && this.state.teamSixUnlocked.at(p))) {
        Core.toast('🤝 টিমমেটকে সাহায্য করতে আগে ১টি ছক্কা (৬) মারতে হবে!');
      }
      this.updateUI();
      this.draw();
      this.api.syncMove(this.state);
      setTimeout(() => {
        this.isRolling = false;
        if (this.gameEnded) return;
        if (this.api.mode === 'online' && p !== this.myBoardSlot) return;
        this.nextTurnSlot();
        this.updateUI();
        this.draw();
        this.api.syncMove(this.state);
        this.startTurnTimer();
        if (this.api.mode === 'offline_bot' && this.state.turn !== 0) setTimeout(() => this.executeRoll(false), 600);
      }, 650);
      return;
    }

    this.state.selPoolIdx = validPoolIdx;
    this.isRolling = false;
    this.updateUI();
    this.draw();
    this.api.syncMove(this.state);

    if (isAutoBot || (this.api.mode === 'offline_bot' && p !== 0)) {
      setTimeout(() => this.runBotMove(), 600);
    } else {
      this.tryAutoSingleOption(p);
    }
  },
  runBotMove() {
    if (this.gameEnded) return;
    const pNow = this.state.turn;
    const targetP = this.getControlTargetSlot(pNow);
    const validIdx = this.hasAnyMovableForPool(pNow);
    if (validIdx === -1) return;
    this.state.selPoolIdx = validIdx;
    const val = this.state.dicePool.at(validIdx);
    const pToks = this.state.tokens.at(targetP);
    const movable = pToks.map((pos, idx) => (this.canTokenMove(targetP, pos, val, idx) ? idx : -1)).filter((i) => i !== -1);
    let bestIdx = movable.at(0), bestScore = -999;
    movable.forEach((idx) => {
      const cur = pToks.at(idx), nxt = cur === -1 ? 0 : cur + val;
      let score = (cur === -1 && val === 6 ? 130 : 0) + (nxt === 56 ? 125 : 0) + (cur < 51 && nxt >= 51 ? 85 : 0) + Math.random() * 25;
      if (nxt >= 0 && nxt < 51) {
        const myGlob = (this.starts.at(targetP) + nxt) % 52;
        if (this.safes.includes(myGlob)) score += 75;
        else if (this.activeSlots.some((o) => o !== targetP && this.state.tokens.at(o).some((os) => os >= 0 && os < 51 && ((this.starts.at(o) + os) % 52) === myGlob))) score += 155;
      }
      if (score > bestScore) { bestScore = score; bestIdx = idx; }
    });
    this.moveToken(targetP, bestIdx);
  },
  getCoord(pIdx, step) {
    if (step === -1) return null;
    if (step === 56) return { x: 7, y: 7 };
    if (step >= 51) return this.homes.at(pIdx).at(step - 51);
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
    if (this.state.canRoll) return Core.toast('🎲 আগে সব ডাইস মারা শেষ করুন!');
    const pool = Array.isArray(this.state.dicePool) ? this.state.dicePool : new Array();
    if (pool.length === 0 || window.isGamePaused || this.gameEnded || this.isRolling) return;
    const p = this.state.turn;
    if (this.api.mode === 'online' && p !== this.myBoardSlot) return;
    if (this.api.mode === 'offline_bot' && p !== 0) return;
    const targetP = this.getControlTargetSlot(p);
    const val = pool.at(this.state.selPoolIdx || 0);
    const rect = this.canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (360 / rect.width);
    const y = (e.clientY - rect.top) * (360 / rect.height);
    const s = 24, bo = this.getBaseOffsets();
    for (let i = 0; i < 4; i++) {
      const step = this.state.tokens.at(targetP).at(i);
      let cx = 0, cy = 0;
      if (step === -1) { const pt = bo.at(targetP).at(i); cx = pt.x * s; cy = pt.y * s; }
      else { const c = this.getCoord(targetP, step); cx = c.x * s + 12; cy = c.y * s + 12; }
      if (Math.hypot(x - cx, y - cy) < 26 && this.canTokenMove(targetP, step, val, i)) { this.moveToken(targetP, i); break; }
    }
  },
  moveToken(targetP, idx) {
    const turnOwner = this.state.turn;
    const poolIdx = this.state.selPoolIdx || 0;
    const val = this.state.dicePool.at(poolIdx);
    this.state.dicePool.splice(poolIdx, 1);
    this.state.selPoolIdx = 0;
    if (!Array.isArray(this.state.activePairs)) this.state.activePairs = new Array(null, null, null, null);

    const pTokens = this.state.tokens.at(targetP), cur = pTokens.at(idx);
    const lockedPair = this.state.activePairs.at(targetP);
    const isPaired = (Array.isArray(lockedPair) && lockedPair.includes(idx)) || (this.pairLockMode && this.canPairMove(targetP, cur, val));
    this.pairLockMode = false;

    const moveDelta = isPaired ? (val / 2) : val;
    const nextVal = cur === -1 ? 0 : cur + moveDelta;
    let movingIndices = new Array(idx);
    if (isPaired) {
      movingIndices = Array.isArray(lockedPair) ? lockedPair.slice() : this.getMyPairIndicesAtStep(targetP, cur);
      movingIndices.forEach((ti) => pTokens.splice(ti, 1, nextVal));
      const landedSafe = nextVal >= 51 || (nextVal >= 0 && nextVal < 51 && this.safes.includes((this.starts.at(targetP) + nextVal) % 52));
      if (landedSafe) {
        this.state.activePairs.splice(targetP, 1, null);
        Core.toast('⭐ জোড় নিরাপদ ঘরে পৌঁছেছে! এখন সিঙ্গেল চালাতে পারবেন');
      } else {
        this.state.activePairs.splice(targetP, 1, movingIndices);
      }
    } else {
      pTokens.splice(idx, 1, nextVal);
    }

    SFX.move();
    const cameOutFromBase = (cur === -1 && val === 6);
    const reachedHome = nextVal === 56;
    let bonusRoll = cameOutFromBase || reachedHome;
    if (cameOutFromBase) Core.toast('🐣 ঘর থেকে গুটি বের হয়েছে! বোনাস ডাইস!');
    if (reachedHome) { SFX.goal(); Core.toast('🏠 গুটি পাকা হয়েছে! বোনাস ডাইস!'); }

    let newStep = nextVal;
    if (newStep >= 0 && newStep < 51) {
      let myGlob = (this.starts.at(targetP) + newStep) % 52;
      if (this.ruleMode === 'arrow' && !isPaired) {
        if (this.arrows[myGlob]) { newStep += this.arrows[myGlob] - myGlob; pTokens.splice(idx, 1, newStep); myGlob = (this.starts.at(targetP) + newStep) % 52; Core.toast('🚀 Arrow Boost!'); }
        if (this.doubleCells.includes(myGlob)) { bonusRoll = true; Core.toast('🎲 2x Bonus Roll!'); }
      }
      if (!this.safes.includes(myGlob)) {
        for (const opp of this.activeSlots) {
          if (opp === targetP || (this.teamMode && (opp % 2 === targetP % 2))) continue;
          const oppTokens = this.state.tokens.at(opp);
          const oppHere = new Array();
          for (let j = 0; j < 4; j++) {
            const oStep = oppTokens.at(j);
            if (oStep >= 0 && oStep < 51 && ((this.starts.at(opp) + oStep) % 52) === myGlob) oppHere.push(j);
          }
          const oppHasLockedPair = this.isEnemyActivePairAt(targetP, myGlob);
          if ((!isPaired && oppHere.length === 1 && !oppHasLockedPair) || (isPaired && oppHasLockedPair && oppHere.length >= 2)) {
            oppHere.forEach((oj) => oppTokens.splice(oj, 1, -1));
            if (Array.isArray(this.state.activePairs)) this.state.activePairs.splice(opp, 1, null);
            this.state.kills.splice(targetP, 1, this.state.kills.at(targetP) + oppHere.length);
            bonusRoll = true;
            SFX.capture();
            Core.toast(oppHere.length >= 2 ? '💥 জোড় দিয়ে প্রতিপক্ষের জোড় কাটা পড়েছে! বোনাস ডাইস!' : '💥 গুটি কাটা পড়েছে! বোনাস ডাইস!');
          }
        }
      }
    }
    this.draw();
    const homeCount = pTokens.filter((st) => st === 56).length;
    const playerFinished = (this.ruleMode === 'quick' && homeCount >= 1) || homeCount === 4;
    if (this.teamMode) {
      const mate = (targetP + 2) % 4;
      if (homeCount === 4 && this.state.tokens.at(mate).filter((st) => st === 56).length === 4) {
        this.gameEnded = true;
        clearInterval(this.turnTimer);
        this.api.syncMove(this.state);
        return this.api.onWin(this.customNames.at(targetP) + ' & ' + this.customNames.at(mate) + ' (Team Win)');
      }
      if (homeCount === 4 && turnOwner === targetP) {
        Core.toast('🎉 আপনার ৪টি গুটি পাকা হয়েছে! পরের চালে ৬ মারলে টিমমেটকে সাহায্য করতে পারবেন!');
      }
    } else if (playerFinished) {
      if (!Array.isArray(this.state.winners)) this.state.winners = new Array();
      if (!this.state.winners.includes(targetP)) this.state.winners.push(targetP);
      const medals = new Array('🥇 1st', '🥈 2nd', '🥉 3rd');
      const rankNum = this.state.winners.length;
      SFX.goal();
      if (this.state.winners.length >= this.activeSlots.length - 1) {
        const lastSlot = this.activeSlots.find((sl) => !this.state.winners.includes(sl));
        if (typeof lastSlot === 'number') this.state.winners.push(lastSlot);
        this.gameEnded = true; clearInterval(this.turnTimer); this.updateUI(); this.api.syncMove(this.state);
        const summary = this.state.winners.slice(0, 3).map((sl, ri) => `${medals.at(ri)}: ${this.customNames.at(sl)}`).join(' | ');
        return this.api.onWin(summary);
      } else {
        Core.toast(`🎉 ${this.customNames.at(targetP)} ${medals.at(rankNum - 1)} হয়েছেন! ২য়/৩য় স্থানের খেলা চলছে...`);
        this.nextTurnSlot();
        this.updateUI(); this.draw(); this.api.syncMove(this.state); this.startTurnTimer();
        if (this.api.mode === 'offline_bot' && this.state.turn !== 0) setTimeout(() => this.executeRoll(false), 650);
        return;
      }
    }

    const nextValidIdx = this.hasAnyMovableForPool(turnOwner);
    if (nextValidIdx !== -1) {
      this.state.selPoolIdx = nextValidIdx;
      this.updateUI(); this.draw(); this.api.syncMove(this.state);
      if (this.api.mode === 'offline_bot' && turnOwner !== 0) setTimeout(() => this.runBotMove(), 600);
      else this.tryAutoSingleOption(turnOwner);
      return;
    }

    this.state.dicePool = new Array();
    if (bonusRoll) {
      this.state.canRoll = true;
      this.updateUI(); this.draw(); this.api.syncMove(this.state); this.startTurnTimer();
      if (this.api.mode === 'offline_bot' && turnOwner !== 0) setTimeout(() => this.executeRoll(false), 650);
      return;
    }

    this.nextTurnSlot();
    this.updateUI(); this.draw(); this.api.syncMove(this.state); this.startTurnTimer();
    if (this.api.mode === 'offline_bot' && this.state.turn !== 0) setTimeout(() => this.executeRoll(false), 650);
  },
  draw() {
    const ctx = this.ctx, s = 24, bo = this.getBaseOffsets();
    ctx.fillStyle = '#fefce8'; ctx.fillRect(0, 0, 360, 360);
    new Array({x:0,y:216,c:'#2563eb',dc:'#1e3a8a',l:this.customNames.at(0),o:bo.at(0)},{x:0,y:0,c:'#dc2626',dc:'#7f1d1d',l:this.customNames.at(1),o:bo.at(1)},{x:216,y:0,c:'#16a34a',dc:'#14532d',l:this.customNames.at(2),o:bo.at(2)},{x:216,y:216,c:'#eab308',dc:'#854d0e',l:this.customNames.at(3),o:bo.at(3)}).forEach((h) => {
      ctx.fillStyle = h.c; ctx.fillRect(h.x, h.y, 144, 144); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(h.x + 20, h.y + 20, 104, 104, 14); ctx.fill(); ctx.strokeStyle = h.dc; ctx.lineWidth = 2; ctx.stroke();
      h.o.forEach((pt) => { ctx.fillStyle = h.c; ctx.beginPath(); ctx.arc(pt.x*s, pt.y*s, 12, 0, 6.28); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(pt.x*s, pt.y*s, 8, 0, 6.28); ctx.fill(); });
      ctx.fillStyle = '#fff'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(h.l, h.x + 72, h.y + 138);
    });
    for (let i = 1; i <= 5; i++) { ctx.fillStyle = '#3b82f6'; ctx.fillRect(168, (14-i)*s, s, s); ctx.fillStyle = '#ef4444'; ctx.fillRect(i*s, 168, s, s); ctx.fillStyle = '#22c55e'; ctx.fillRect(168, i*s, s, s); ctx.fillStyle = '#facc15'; ctx.fillRect((14-i)*s, 168, s, s); }
    const sc = {0:'#3b82f6',13:'#ef4444',26:'#22c55e',39:'#facc15'};
    this.safes.forEach((idx) => { const c = this.path.at(idx); ctx.fillStyle = sc[idx] || '#e2e8f0'; ctx.fillRect(c.x*s, c.y*s, s, s); ctx.fillStyle = sc[idx] ? '#fff' : '#b45309'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('★', c.x*s + 12, c.y*s + 17); });
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 0.8;
    for (let i = 0; i <= 15; i++) { ctx.beginPath(); ctx.moveTo(i*s, 0); ctx.lineTo(i*s, 360); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, i*s); ctx.lineTo(360, i*s); ctx.stroke(); }
    new Array({p1:{x:144,y:216},p2:{x:216,y:216},col:'#2563eb'},{p1:{x:144,y:144},p2:{x:144,y:216},col:'#dc2626'},{p1:{x:144,y:144},p2:{x:216,y:144},col:'#16a34a'},{p1:{x:216,y:144},p2:{x:216,y:216},col:'#eab308'}).forEach((t) => { ctx.fillStyle = t.col; ctx.beginPath(); ctx.moveTo(t.p1.x, t.p1.y); ctx.lineTo(t.p2.x, t.p2.y); ctx.lineTo(180, 180); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke(); });
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(180, 180, 13, 0, 6.28); ctx.fill(); ctx.font = '15px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('👑', 180, 185);
    const cellGroups = {};
    for (const p of this.activeSlots) {
      this.state.tokens.at(p).forEach((step, idx) => {
        if (step === -1) {
          const pt = bo.at(p).at(idx);
          this.drawSingleToken(ctx, p, idx, step, pt.x * s, pt.y * s, 10);
        } else if (step === 56) {
          const homeSpot = new Array({x:180,y:198},{x:162,y:180},{x:180,y:162},{x:198,y:180}).at(p);
          const finShifts = new Array({x:-4,y:-2},{x:4,y:-2},{x:-4,y:4},{x:4,y:4}).at(idx);
          this.drawSingleToken(ctx, p, idx, step, homeSpot.x + finShifts.x, homeSpot.y + finShifts.y, 6.5);
        } else {
          const c = this.getCoord(p, step);
          const key = `${c.x}_${c.y}`;
          if (!cellGroups[key]) cellGroups[key] = new Array();
          cellGroups[key].push({ p, idx, step, bx: c.x * s + 12, by: c.y * s + 12 });
        }
      });
    }
    const shifts2 = new Array({x:-5.5,y:0},{x:5.5,y:0});
    const shifts4 = new Array({x:-5.5,y:-5.5},{x:5.5,y:-5.5},{x:-5.5,y:5.5},{x:5.5,y:5.5});
    Object.values(cellGroups).forEach((grp) => {
      const r = grp.length > 1 ? 6.8 : 10;
      grp.forEach((tk, gi) => {
        let off = { x: 0, y: 0 };
        if (grp.length === 2) off = shifts2.at(gi);
        else if (grp.length > 2) off = shifts4.at(gi % 4);
        this.drawSingleToken(ctx, tk.p, tk.idx, tk.step, tk.bx + off.x, tk.by + off.y, r);
      });
    });
  },
  drawSingleToken(ctx, p, idx, step, cx, cy, rad) {
    const targetP = this.getControlTargetSlot(this.state.turn);
    const pool = Array.isArray(this.state.dicePool) ? this.state.dicePool : new Array();
    const activeVal = (!this.state.canRoll && pool.length > 0) ? pool.at(this.state.selPoolIdx || 0) : 0;
    if (activeVal > 0 && targetP === p && this.canTokenMove(p, step, activeVal, idx)) {
      ctx.beginPath(); ctx.arc(cx, cy, rad + 3 + Math.sin(this.pulsePhase) * 2.2, 0, 6.28); ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2.8; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(cx + 1.5, cy + 2, rad, 0, 6.28); ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fill();
    const g = ctx.createRadialGradient(cx - 2.5, cy - 2.5, 1, cx, cy, rad);
    g.addColorStop(0, '#fff'); g.addColorStop(0.35, this.colors.at(p)); g.addColorStop(1, this.darkColors.at(p));
    ctx.beginPath(); ctx.arc(cx, cy, rad, 0, 6.28); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = '#fff'; ctx.stroke();
  },
  destroy() { clearInterval(this.animLoop); clearInterval(this.turnTimer); }
};
