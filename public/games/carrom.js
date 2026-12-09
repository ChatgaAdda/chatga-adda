window.GameModules = window.GameModules || {};
window.GameModules.carrom = {
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.mySlot = api.mySlot || 0;
    this.flipView = this.isOnline && this.mySlot === 1;
    this.lastAimSend = 0;
    this.lastMoveSend = 0;
    const isOffline2P = api.mode === 'offline_p2';
    const showTopCtrl = isOffline2P;
    const showBotCtrl = true;
    const topRot = isOffline2P ? 'rotate(180deg)' : 'none';
    const mySlotNum = this.isOnline ? this.mySlot : 0;
    const myColor = mySlotNum === 0 ? '#22c55e' : '#ef4444';
    const myLabel = this.isOnline
      ? (this.mySlot === 0 ? '🟢 P1 (You)' : '🔴 P2 (You)')
      : '🟢 P1';

    api.controls.innerHTML = '';
    api.stage.innerHTML =
      '<div style="width:100%; max-width:356px; margin:0 auto;">' +
        '<select id="crRuleMode" onchange="GameModules.carrom.setupBoard()" style="display:' + (this.isOnline ? 'none' : 'block') + '; width:100%; margin-bottom:5px; background:#0f172a; color:#fde047; border:1.5px solid #f59e0b; padding:5px; border-radius:8px; font-size:11.5px; font-weight:800;">' +
          '<option value="classic">👑 Classic Carrom (With Red Queen)</option>' +
          '<option value="pool">🎱 Disc Pool (No Queen)</option>' +
          '<option value="time">⏱️ Time Attack (60s High Score)</option>' +
        '</select>' +
        '<div id="crTopCtrl" style="display:' + (showTopCtrl ? 'block' : 'none') + '; transform:' + topRot + '; opacity:0.35; background:#0f172a; border:1.5px solid #ef4444; border-radius:12px; padding:6px 8px; margin-bottom:5px;">' +
          '<div style="display:flex; justify-content:space-between; align-items:center; font-size:11px; font-weight:900; color:#fca5a5; margin-bottom:4px;">' +
            '<span>🔴 P2: <span id="crS1">0</span></span>' +
            '<button class="fire-btn" style="padding:5px 14px; border-radius:8px; font-size:12px;" onclick="GameModules.carrom.shoot(1)">🎯 শট নিন</button>' +
          '</div>' +
          '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">' +
            '<input type="range" min="65" max="255" value="160" style="accent-color:#ef4444;" oninput="GameModules.carrom.setPos(1, this.value)">' +
            '<input type="range" min="-70" max="70" value="0" style="accent-color:#fde047;" oninput="GameModules.carrom.setAng(1, this.value)">' +
          '</div>' +
        '</div>' +
        '<canvas id="carromCanvas" width="320" height="320" style="width:100%; max-width:320px; display:block; margin:0 auto; border:3px solid #f59e0b; border-radius:14px;"></canvas>' +
        '<div id="crBotCtrl" style="display:' + (showBotCtrl ? 'block' : 'none') + '; background:#0f172a; border:1.5px solid ' + myColor + '; border-radius:14px; padding:8px; margin-top:6px;">' +
          '<div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; font-weight:900; color:#86efac; margin-bottom:6px;">' +
            '<span>' + myLabel + ': <span id="crS0" style="color:#fde047;">0</span></span>' +
            '<button class="full-btn btn-gold" style="width:auto; margin:0; padding:6px 18px; font-size:13px;" onclick="GameModules.carrom.shoot(' + mySlotNum + ')">🎯 শট নিন (STRIKE)</button>' +
          '</div>' +
          '<div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">' +
            '<div><div style="font-size:10px; color:#94a3b8;">◀ পজিশন ▶</div><input id="crPosSlider" type="range" min="65" max="255" value="160" style="width:100%; accent-color:' + myColor + ';" oninput="GameModules.carrom.setPos(' + mySlotNum + ', this.value)"></div>' +
            '<div><div style="font-size:10px; color:#94a3b8;">🎯 নিশানা (Angle)</div><input id="crAngSlider" type="range" min="-70" max="70" value="0" style="width:100%; accent-color:#fde047;" oninput="GameModules.carrom.setAng(' + mySlotNum + ', this.value)"></div>' +
          '</div>' +
        '</div>' +
      '</div>';
    this.canvas = document.getElementById('carromCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.pockets = new Array(new Array(22, 22), new Array(298, 22), new Array(22, 298), new Array(298, 298));
    this.setupBoard();
    this.running = true;
    this.loop();
  },
  spawnRack() {
    this.coins = new Array();
    if (this.rule !== 'pool') {
      this.coins.push({ x: 160, y: 160, vx: 0, vy: 0, r: 9, type: 'queen', color: '#dc2626' });
    }
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      const w = i % 2 === 0;
      this.coins.push({
        x: 160 + Math.cos(a) * 22,
        y: 160 + Math.sin(a) * 22,
        vx: 0,
        vy: 0,
        r: 9,
        type: w ? 'w' : 'b',
        color: w ? '#f8fafc' : '#1e293b'
      });
    }
  },
  setupBoard() {
    clearInterval(this.timerIv);
    const rSel = document.getElementById('crRuleMode');
    this.rule = this.isOnline ? 'classic' : (rSel ? rSel.value : 'classic');
    this.scores = new Array(0, 0);
    this.angles = new Array(0, 0);
    this.turn = 0;
    this.shooting = false;
    this.timeLeft = 60;
    this.spawnRack();
    this.updateScoreLabels();
    if (this.rule === 'time') {
      this.timerIv = setInterval(() => {
        if (window.isGamePaused) return;
        this.timeLeft--;
        this.api.setTurn('⏱️ ' + this.timeLeft + 's', '#b45309');
        if (this.timeLeft <= 0) {
          clearInterval(this.timerIv);
          this.running = false;
          this.api.onWin(this.scores.at(0) >= this.scores.at(1) ? 'P1 (রাউজান)' : 'P2 (রাঙ্গুনিয়া)');
        }
      }, 1000);
    }
    this.resetStriker();
  },
  updateScoreLabels() {
    const s0El = document.getElementById('crS0');
    const s1El = document.getElementById('crS1');
    if (this.isOnline) {
      if (s0El) s0El.innerText = this.scores.at(this.mySlot);
    } else {
      if (s0El) s0El.innerText = this.scores.at(0);
      if (s1El) s1El.innerText = this.scores.at(1);
    }
    if (this.api.updateScore) {
      this.api.updateScore(this.scores.at(0), this.scores.at(1), 'P1: ' + this.scores.at(0) + ' | P2: ' + this.scores.at(1));
    }
  },
  resetStriker() {
    this.shooting = false;
    this.striker = { x: 160, y: this.turn === 0 ? 265 : 55, vx: 0, vy: 0, r: 12 };
    const botEl = document.getElementById('crBotCtrl');
    const topEl = document.getElementById('crTopCtrl');
    if (this.isOnline) {
      if (botEl) botEl.style.opacity = this.turn === this.mySlot ? '1' : '0.4';
      const posSl = document.getElementById('crPosSlider');
      const angSl = document.getElementById('crAngSlider');
      if (posSl && this.turn === this.mySlot) posSl.value = '160';
      if (angSl && this.turn === this.mySlot) angSl.value = '0';
    } else {
      if (botEl) botEl.style.opacity = this.turn === 0 ? '1' : '0.35';
      if (topEl) topEl.style.opacity = this.turn === 1 ? '1' : '0.35';
    }
    if (this.rule !== 'time') {
      this.api.setTurn(this.turn === 0 ? 'P1 Turn' : 'P2 Turn', this.turn === 0 ? '#15803d' : '#dc2626');
    }
  },
