const APK_DOWNLOAD_URL = "#install-pwa";
const socket = typeof io !== "undefined" ? io() : { on() {}, emit() {} };
window.isGamePaused = false;
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }
  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }
  playTone(freq, type, duration, vol = 0.2, slideTo = null) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, this.ctx.currentTime + duration);
    }
    gain.gain.setValueAtTime(vol, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }
  click() { this.playTone(620, 'sine', 0.07, 0.15); }
  dice() {
    for (let i = 0; i < 4; i++) {
      setTimeout(() => this.playTone(220 + Math.random() * 260, 'triangle', 0.06, 0.18), i * 65);
    }
  }
  move() { this.playTone(380, 'sine', 0.09, 0.18, 560); }
  capture() { this.playTone(190, 'sawtooth', 0.25, 0.25, 65); }
  goal() {
    this.playTone(523, 'triangle', 0.15, 0.25);
    setTimeout(() => this.playTone(659, 'triangle', 0.15, 0.25), 110);
    setTimeout(() => this.playTone(784, 'triangle', 0.25, 0.28), 220);
  }
  coin() {
    this.playTone(987, 'sine', 0.1, 0.22);
    setTimeout(() => this.playTone(1318, 'sine', 0.25, 0.25), 90);
  }
  win() {
    new Array(523, 659, 784, 1046).forEach((f, idx) => {
      setTimeout(() => this.playTone(f, 'triangle', 0.22, 0.26), idx * 120);
    });
  }
}
const SFX = new SoundEngine();
const GAMES_LIST = new Array(
  { id: 'ludo', name: 'Ludo Star Royal', sub: '3D Glossy Board & 4 Modes', icon: '🎲', badge: 'Royal 3D', maxLvl: 0 },
  { id: 'snake', name: 'Nokia Classic Snake', sub: 'Pro D-Pad & 15 Levels', icon: '🐍', badge: '15 Levels', maxLvl: 15 },
  { id: 'hockey', name: 'Neon Air Hockey', sub: '10-Goal Multi-Touch', icon: '🏒', badge: '2 Player', maxLvl: 0 },
  { id: 'carrom', name: 'Carrom Mini', sub: 'Aim Guide & 3 Modes', icon: '🎯', badge: '2.5D Board', maxLvl: 0 },
  { id: 'tank', name: 'Tank Battle', sub: '5 Arenas & Dual Controls', icon: '🚜', badge: 'Action 2P', maxLvl: 5 },
  { id: 'pong', name: 'Ping Pong Battle', sub: '20 Progressive Missions', icon: '🏓', badge: '20 Missions', maxLvl: 20 },
  { id: 'penalty', name: 'Penalty Shootout Pro', sub: 'Live Goalkeeper & Curve Shot', icon: '⚽', badge: 'Pro 3D', maxLvl: 0 },
  { id: 'dots', name: 'Dots & Boxes', sub: 'Claim Glowing Boxes', icon: '🟦', badge: 'Brain 2P', maxLvl: 0 },
  { id: 'tictactoe', name: 'Tic-Tac-Toe Neon', sub: '3x3 Glowing Grid', icon: '❌', badge: 'Quick 2P', maxLvl: 0 },
  { id: 'sumo', name: 'Archer Duel 3D', sub: 'Wind & Bow Trajectory', icon: '🏹', badge: 'New Action', maxLvl: 0 },
  { id: 'bounce', name: 'Nokia Bounce World', sub: '15 Biomes, Enemies & Traps', icon: '🔴', badge: '15 Worlds', maxLvl: 15 },
  { id: 'spaceimpact', name: 'Space Impact Pro', sub: '10 Stages & Arcade Pad', icon: '🚀', badge: '10 Stages', maxLvl: 10 },
  { id: 'brick', name: 'Brick Breaker DX', sub: '15 Levels & Power-Ups', icon: '🧱', badge: '15 Levels', maxLvl: 15 },
  { id: 'knife', name: 'Knife Hit', sub: '15 Hard Boss Levels', icon: '🗡️', badge: '15 Levels', maxLvl: 15 },
  { id: 'colorswitch', name: 'Color Switch', sub: '15 Rotating Rings', icon: '🎡', badge: '15 Levels', maxLvl: 15 },
  { id: 'flappy', name: 'Flappy Rocket', sub: '12 Levels & 2P Split', icon: '🛸', badge: '12 Levels', maxLvl: 12 },
  { id: 'memory', name: 'Memory Match', sub: '12 Levels & Preview', icon: '🃏', badge: '12 Levels', maxLvl: 12 },
  { id: 'fruit', name: 'Fruit Slicer', sub: '15 Levels & Juice FX', icon: '🍉', badge: '15 Levels', maxLvl: 15 },
  { id: 'stack', name: 'Stack Tower', sub: '15 Levels + Endless', icon: '🏗️', badge: '15 Levels', maxLvl: 15 },
  { id: 'tug', name: 'Tug of War', sub: '2P Tabletop Rope Pull', icon: '🪢', badge: 'Tabletop 2P', maxLvl: 0 }
);
const Core = {
  saveKey: 'chatga_adda_save_data',
  saveData: {
    id: '',
    name: 'Chittagong Star',
    coins: 500,
    wins: 0,
    muted: false,
    unlocked: {}
  },
  config: {},
  selectedGameId: 'ludo',
  selectedPkg: { coins: 1000, price: 50 },
  activeGame: null,
  mode: 'offline_p2',
  roomCode: '',
  mySlot: 0,
  roomPlayers: new Array(),
  roomMaxPlayers: 2,
  roomTeamMode: false,
  roomStarted: false,
  deferredPrompt: null,
  loadSaveData() {
    try {
      const legacyId = localStorage.getItem('ca_player_id');
      const legacyName = localStorage.getItem('ca_player_name');
      const raw = JSON.parse(localStorage.getItem(this.saveKey) || '{}');
      this.saveData = {
        id: raw.id || legacyId || ('CTG-' + Math.floor(1000 + Math.random() * 9000)),
        name: raw.name || legacyName || 'Chittagong Star',
        coins: typeof raw.coins === 'number' ? raw.coins : 500,
        wins: typeof raw.wins === 'number' ? raw.wins : 0,
        muted: Boolean(raw.muted),
        unlocked: raw.unlocked && typeof raw.unlocked === 'object' ? raw.unlocked : {}
      };
      this.persistSaveData();
    } catch (e) {
      this.saveData.id = 'CTG-' + Math.floor(1000 + Math.random() * 9000);
    }
  },
  persistSaveData() {
    try {
      localStorage.setItem(this.saveKey, JSON.stringify(this.saveData));
    } catch (e) {}
  },
  getUnlockedLevel(gameId) {
    return Math.max(1, Number(this.saveData.unlocked[gameId] || 1));
  },
  unlockLevel(gameId, lvlNum) {
    const cur = this.getUnlockedLevel(gameId);
    if (lvlNum > cur) {
      this.saveData.unlocked[gameId] = lvlNum;
      this.persistSaveData();
    }
  },
  init() {
    this.loadSaveData();
    SFX.muted = this.saveData.muted;
    document.getElementById('muteBtn').innerText = SFX.muted ? '🔇' : '🔊';
    this.renderLobbyGrid();
    this.updateProfileUI();
    this.setupPWA();
    this.setupNetworkStatus();
    socket.emit('register_player', {
      playerId: this.saveData.id,
      name: this.saveData.name,
      clientCoins: this.saveData.coins
    });
    this.bindSocketEvents();
  },
  setupPWA() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredPrompt = e;
      const btn = document.getElementById('installAppBtn');
      if (btn) btn.innerText = '📲 Install Official Android App (APK)';
    });
  },
  handleApkDownload() {
    SFX.click();
    if (APK_DOWNLOAD_URL && APK_DOWNLOAD_URL !== '#install-pwa') {
      window.open(APK_DOWNLOAD_URL, '_blank', 'noopener,noreferrer');
    } else {
      this.triggerInstall();
    }
  },
  async triggerInstall() {
    SFX.click();
    if (this.deferredPrompt) {
      this.deferredPrompt.prompt();
      const res = await this.deferredPrompt.userChoice;
      if (res.outcome === 'accepted') {
        this.toast('✅ Chatga Adda অ্যাপ ইনস্টল হচ্ছে!');
      }
      this.deferredPrompt = null;
    } else {
      const hint = document.getElementById('iosInstallHint');
      if (hint) hint.classList.remove('hidden');
      this.toast('📲 নিচের নির্দেশনা অনুযায়ী Home Screen-এ যোগ করুন!');
    }
  },
  setupNetworkStatus() {
    const updateNet = () => {
      const badge = document.getElementById('onlineBadge');
      if (!badge) return;
      badge.innerText = navigator.onLine ? '🟢 Online' : '🟠 Offline Mode';
    };
    window.addEventListener('online', updateNet);
    window.addEventListener('offline', updateNet);
    updateNet();
  },
  bindSocketEvents() {
    socket.on('player_sync', (p) => {
      this.saveData.coins = p.coins;
      this.saveData.wins = p.wins;
      if (p.name) this.saveData.name = p.name;
      this.persistSaveData();
      this.updateProfileUI();
    });
    socket.on('online_count', (cnt) => {
      if (navigator.onLine) {
        document.getElementById('onlineBadge').innerText = '🟢 ' + cnt + ' Online';
      }
    });
    socket.on('config_update', (cfg) => {
      this.config = cfg;
      this.applyLiveConfig(cfg);
    });
    socket.on('coins_approved', ({ coins }) => {
      SFX.coin();
      this.toast('🎉 অভিনন্দন! +' + coins + ' Coins আপনার অ্যাকাউন্টে যোগ হয়েছে!');
    });
    socket.on('room_error', (msg) => this.toast('⚠️ ' + msg));
    socket.on('room_created', ({ code, slot, maxPlayers, teamMode, players }) => {
      this.mode = 'online';
      this.roomCode = code;
      this.mySlot = slot;
      this.roomMaxPlayers = maxPlayers || 2;
      this.roomTeamMode = Boolean(teamMode);
      this.roomPlayers = players || new Array();
      this.roomStarted = false;
      this.closeModal('modeModal');
      this.startArena(this.selectedGameId);
      this.showWaitingOverlay();
    });
    socket.on('room_joined', ({ code, gameId, slot, maxPlayers, teamMode, started, players, state }) => {
      this.selectedGameId = gameId;
      this.mode = 'online';
      this.roomCode = code;
      this.roomMaxPlayers = maxPlayers || 2;
      this.roomTeamMode = Boolean(teamMode);
      this.roomPlayers = players || new Array();
      this.roomStarted = Boolean(started);
      const me = this.roomPlayers.find((pl) => pl.id === this.saveData.id);
      if (me) this.mySlot = me.slot;
      else if (typeof slot === 'number') this.mySlot = slot;
      this.closeModal('joinRoomModal');
      if (document.getElementById('arenaView').classList.contains('hidden')) {
        this.startArena(gameId);
      }
      if (!this.roomStarted) {
        this.showWaitingOverlay();
      } else {
        this.hideWaitingOverlay();
        this.toast('⚔️ ম্যাচ শুরু! প্রতিপক্ষ প্রস্তুত!');
        if (this.activeGame && this.activeGame.onOnlineStart) {
          this.activeGame.onOnlineStart(this.roomPlayers, this.roomTeamMode);
        }
      }
      if (state && this.activeGame && this.activeGame.onRemoteState) {
        this.activeGame.onRemoteState(state);
      }
    });
    socket.on('remote_move', (state) => {
      if (this.activeGame && this.activeGame.onRemoteState) {
        this.activeGame.onRemoteState(state);
      }
    });
  },
  showWaitingOverlay() {
    window.isGamePaused = true;
    let ov = document.getElementById('onlineWaitOverlay');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'onlineWaitOverlay';
      ov.style.cssText = 'position:fixed; inset:0; background:rgba(2,44,34,0.95); z-index:95; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:20px; text-align:center;';
      document.body.appendChild(ov);
    }
    const joinedNames = this.roomPlayers.map((p) => '✅ ' + p.name + ' (P' + (p.slot + 1) + ')').join('<br>');
    ov.innerHTML =
      '<div style="background:#0f172a; border:2.5px solid #f59e0b; border-radius:20px; padding:22px; max-width:340px; width:100%; box-shadow:0 12px 35px rgba(0,0,0,0.8);">' +
        '<div style="font-size:34px; margin-bottom:8px;">⏳</div>' +
        '<div style="font-size:17px; font-weight:900; color:#fde047; margin-bottom:6px;">প্রতিপক্ষের জন্য অপেক্ষা করা হচ্ছে...</div>' +
        '<div style="font-size:12.5px; color:#cbd5e1; margin-bottom:12px;">বন্ধু জয়েন না করা পর্যন্ত ম্যাচ শুরু হবে না</div>' +
        '<div style="background:#1e293b; border:1.5px dashed #fde047; border-radius:12px; padding:10px; margin-bottom:12px;">' +
          '<div style="font-size:11px; color:#94a3b8;">ROOM CODE</div>' +
          '<div style="font-size:28px; font-weight:900; color:#fde047; letter-spacing:4px;">' + this.roomCode + '</div>' +
          '<button onclick="navigator.clipboard.writeText(\'' + this.roomCode + '\'); Core.toast(\'📋 রুম কোড কপি হয়েছে!\')" style="margin-top:6px; background:#15803d; color:#fff; border:none; border-radius:8px; padding:5px 12px; font-size:11.5px; font-weight:800; cursor:pointer;">📋 কোড কপি করুন</button>' +
        '</div>' +
        '<div style="font-size:12px; color:#86efac; margin-bottom:14px; line-height:1.6;">' +
          'প্লেয়ার যুক্ত হয়েছে (' + this.roomPlayers.length + '/' + this.roomMaxPlayers + '):<br>' + joinedNames +
        '</div>' +
        '<button onclick="Core.hideWaitingOverlay(); Core.exitToLobby();" style="width:100%; padding:10px; background:#dc2626; color:#fff; border:none; border-radius:10px; font-weight:900; cursor:pointer;">❌ রুম বাতিল করুন</button>' +
      '</div>';
    ov.classList.remove('hidden');
  },
  hideWaitingOverlay() {
    window.isGamePaused = false;
    const ov = document.getElementById('onlineWaitOverlay');
    if (ov) ov.remove();
  },
  applyLiveConfig(cfg) {
    const noticeBar = document.getElementById('noticeBar');
    if (cfg.notice) {
      noticeBar.classList.remove('hidden');
      document.getElementById('noticeText').innerText = cfg.notice;
    } else {
      noticeBar.classList.add('hidden');
    }
    if (cfg.bkash) document.getElementById('bkashNum').innerText = cfg.bkash;
    if (cfg.nagad) document.getElementById('nagadNum').innerText = cfg.nagad;
    if (cfg.rocket) document.getElementById('rocketNum').innerText = cfg.rocket;
    if (cfg.promo1Name) document.getElementById('promo1Title').innerText = cfg.promo1Name;
    if (cfg.promo1Url) document.getElementById('promo1Link').href = cfg.promo1Url;
    if (cfg.promo2Name) document.getElementById('promo2Title').innerText = cfg.promo2Name;
    if (cfg.promo2Url) document.getElementById('promo2Link').href = cfg.promo2Url;
    if (cfg.whatsappUrl) {
      const f = document.getElementById('waFooterLink');
      const m = document.getElementById('waModalLink');
      if (f) f.href = cfg.whatsappUrl;
      if (m) m.href = cfg.whatsappUrl;
    }
    if (cfg.whatsappDisplay) {
      document.getElementById('waNumberText').innerText = cfg.whatsappDisplay;
      document.getElementById('waModalText').innerText = cfg.whatsappDisplay;
    }
    if (cfg.telegramUrl) {
      const tf = document.getElementById('tgFooterLink');
      const tm = document.getElementById('tgModalLink');
      if (tf) tf.href = cfg.telegramUrl;
      if (tm) tm.href = cfg.telegramUrl;
    }
  },
  updateProfileUI() {
    document.getElementById('coinDisplay').innerText = this.saveData.coins;
    document.getElementById('playerNameDisplay').innerText = this.saveData.name;
    document.getElementById('playerIdDisplay').innerText = this.saveData.id;
    document.getElementById('winDisplay').innerText = this.saveData.wins;
  },
  editName() {
    SFX.click();
    const n = prompt('আপনার নতুন নাম লিখুন:', this.saveData.name);
    if (n && n.trim()) {
      this.saveData.name = n.trim();
      this.persistSaveData();
      this.updateProfileUI();
      socket.emit('update_profile', { playerId: this.saveData.id, name: this.saveData.name });
    }
  },
  toggleMute() {
    SFX.muted = !SFX.muted;
    this.saveData.muted = SFX.muted;
    this.persistSaveData();
    document.getElementById('muteBtn').innerText = SFX.muted ? '🔇' : '🔊';
    if (!SFX.muted) SFX.click();
  },
  openModal(id) {
    SFX.click();
    document.getElementById(id).classList.remove('hidden');
  },
  closeModal(id) {
    SFX.click();
    document.getElementById(id).classList.add('hidden');
  },
  toast(msg) {
    const box = document.getElementById('toastBox');
    box.innerText = msg;
    box.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      box.classList.add('hidden');
    }, 3200);
  },
  copyNum(elemId) {
    SFX.click();
    const txt = document.getElementById(elemId).innerText;
    navigator.clipboard.writeText(txt).then(() => {
      this.toast('📋 কপি হয়েছে: ' + txt);
    });
  },
  selectPkg(el) {
    SFX.click();
    document.querySelectorAll('.pkg-card').forEach((c) => {
      c.classList.remove('active');
    });
    el.classList.add('active');
    this.selectedPkg = {
      coins: Number(el.dataset.coins),
      price: Number(el.dataset.price)
    };
  },
  async submitOrder() {
    SFX.click();
    const method = document.getElementById('payMethodSelect').value;
    const senderNumber = document.getElementById('senderNumInput').value.trim();
    const trxId = document.getElementById('trxIdInput').value.trim();
    if (senderNumber.length < 11 || trxId.length < 5) {
      return this.toast('⚠️ সঠিক প্রেরক নম্বর ও TrxID দিন!');
    }
    try {
      const res = await fetch('/api/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: this.saveData.id,
          playerName: this.saveData.name,
          coins: this.selectedPkg.coins,
          price: this.selectedPkg.price,
          method,
          senderNumber,
          trxId
        })
      });
      const data = await res.json();
      this.toast(data.message);
      if (data.ok) {
        document.getElementById('senderNumInput').value = '';
        document.getElementById('trxIdInput').value = '';
        this.closeModal('storeModal');
      }
    } catch (e) {
      this.toast('❌ অফলাইনে অর্ডার করা যাবে না!');
    }
  },
  renderLobbyGrid() {
    const grid = document.getElementById('gamesGrid');
    grid.innerHTML = GAMES_LIST.map((g) =>
      '<div class="game-card" onclick="Core.openGameMode(\'' + g.id + '\')">' +
      '<span class="game-badge">' + g.badge + '</span>' +
      '<span class="game-icon">' + g.icon + '</span>' +
      '<div class="game-name">' + g.name + '</div>' +
      '<div class="game-sub">' + g.sub + '</div>' +
      '</div>'
    ).join('');
  },
  openGameMode(gameId) {
    SFX.click();
    this.selectedGameId = gameId;
    const g = GAMES_LIST.find((x) => x.id === gameId);
    document.getElementById('modeGameName').innerText = g.icon + ' ' + g.name;
    this.openModal('modeModal');
  },
  launchSelected(modeType) {
    SFX.click();
    if (modeType === 'online_create') {
      if (!navigator.onLine) return this.toast('⚠️ অনলাইন রুম তৈরি করতে ইন্টারনেট প্রয়োজন!');
      const soloGames = new Array('bounce', 'spaceimpact', 'brick', 'knife', 'colorswitch', 'fruit', 'stack');
      if (soloGames.includes(this.selectedGameId)) {
        return this.toast('🎮 এটি একক প্লেয়ার (Solo) গেম! ফ্রি অফলাইন মোডে খেলুন।');
      }
      if (this.saveData.coins < 50) return this.toast('⚠️ অনলাইন ম্যাচ খেলতে ৫০ কয়েন প্রয়োজন!');
      let maxPlayers = 2;
      let teamMode = false;
      if (this.selectedGameId === 'ludo') {
        const ans = prompt('Ludo Online কতজন খেলবেন? (2, 3 অথবা 4 লিখুন):', '2');
        if (ans === null) return;
        maxPlayers = Number(ans) === 4 ? 4 : Number(ans) === 3 ? 3 : 2;
        if (maxPlayers === 4) {
          teamMode = confirm('৪ জনের ম্যাচে কি ২ জন করে Team Mode (Blue+Green vs Red+Yellow) খেলবেন?\n\nOK = Team Mode (2v2)\nCancel = সবাই আলাদা (1v1v1v1)');
        }
      }
      this.mySlot = 0;
      socket.emit('create_room', {
        playerId: this.saveData.id,
        playerName: this.saveData.name,
        gameId: this.selectedGameId,
        maxPlayers,
        teamMode
      });
      return;
    }
    this.mode = modeType;
    this.roomCode = '';
    this.mySlot = 0;
    this.roomStarted = true;
    this.closeModal('modeModal');
    this.startArena(this.selectedGameId);
  },
  joinRoomSubmit() {
    SFX.click();
    if (!navigator.onLine) return this.toast('⚠️ অনলাইন রুমে জয়েন করতে ইন্টারনেট প্রয়োজন!');
    if (this.saveData.coins < 50) return this.toast('⚠️ অনলাইন ম্যাচে জয়েন করতে ৫০ কয়েন প্রয়োজন!');
    const code = document.getElementById('roomCodeInput').value.trim();
    if (code.length !== 4) return this.toast('⚠️ ৪ ডিজিটের রুম কোড দিন!');
    this.mySlot = 1;
    socket.emit('join_room', {
      playerId: this.saveData.id,
      playerName: this.saveData.name,
      code
    });
  },
  pauseGame() {
    SFX.click();
    window.isGamePaused = true;
    const gMeta = GAMES_LIST.find((x) => x.id === this.selectedGameId);
    document.getElementById('pauseTitle').innerText = '⏸ ' + (gMeta ? gMeta.name : 'Game') + ' — Paused';
    const lvlBtn = document.getElementById('openLvlGridBtn');
    const lvlGrid = document.getElementById('levelSelectGrid');
    lvlGrid.classList.add('hidden');
    if (gMeta && gMeta.maxLvl > 0) lvlBtn.classList.remove('hidden');
    else lvlBtn.classList.add('hidden');
    document.getElementById('pauseModal').classList.remove('hidden');
  },
  resumeGame() {
    SFX.click();
    window.isGamePaused = false;
    document.getElementById('pauseModal').classList.add('hidden');
  },
  restartCurrentGame() {
    SFX.click();
    window.isGamePaused = false;
    document.getElementById('pauseModal').classList.add('hidden');
    this.startArena(this.selectedGameId);
  },
  confirmExit() {
    SFX.click();
    this.hideWaitingOverlay();
    this.exitToLobby();
  },
  toggleLevelGrid() {
    SFX.click();
    const gMeta = GAMES_LIST.find((x) => x.id === this.selectedGameId);
    const grid = document.getElementById('levelSelectGrid');
    if (!gMeta || !gMeta.maxLvl) return;
    grid.classList.toggle('hidden');
    const unlocked = this.getUnlockedLevel(gMeta.id);
    let html = '';
    for (let i = 1; i <= gMeta.maxLvl; i++) {
      const isOpen = i <= unlocked;
      const clickAttr = isOpen ? 'Core.jumpToLevel(' + i + ')' : '';
      const labelTxt = isOpen ? '🔓 ' + i : '🔒 ' + i;
      html += '<div class="lvl-cell ' + (isOpen ? '' : 'locked') + '" onclick="' + clickAttr + '">' + labelTxt + '</div>';
    }
    grid.innerHTML = html;
  },
  jumpToLevel(lvlNum) {
    SFX.click();
    window.isGamePaused = false;
    document.getElementById('pauseModal').classList.add('hidden');
    if (this.activeGame && typeof this.activeGame.loadLevel === 'function') {
      this.activeGame.loadLevel(lvlNum - 1);
    } else if (this.activeGame && typeof this.activeGame.setupLevel === 'function') {
      this.activeGame.setupLevel(lvlNum);
    } else {
      this.startArena(this.selectedGameId, lvlNum);
    }
  },
  updateScore(p1Score = 0, p2Score = 0, customText = null) {
    const pill = document.getElementById('arenaScorePill');
    if (!pill) return;
    if (customText) {
      pill.innerText = customText;
    } else {
      pill.innerText = 'P1: ' + p1Score + ' | P2: ' + p2Score;
    }
  },
  startArena(gameId, startLevel = 1) {
    window.isGamePaused = false;
    if (this.activeGame && this.activeGame.destroy) this.activeGame.destroy();
    document.getElementById('lobbyView').classList.add('hidden');
    document.getElementById('arenaView').classList.remove('hidden');
    const gMeta = GAMES_LIST.find((x) => x.id === gameId);
    document.getElementById('arenaGameTitle').innerText = gMeta.icon + ' ' + gMeta.name;
    document.getElementById('arenaModeBadge').innerText =
      this.mode === 'online'
        ? 'Online Room #' + this.roomCode + ' (You: P' + (this.mySlot + 1) + ')'
        : this.mode === 'offline_bot'
        ? 'Offline vs Smart Bot'
        : 'Offline Pass & Play (2P)';
    this.updateScore(0, 0);
    const stage = document.getElementById('arenaStage');
    const controls = document.getElementById('arenaControls');
    stage.innerHTML = '';
    controls.innerHTML = '';
    window.GameModules = window.GameModules || {};
    const mod = window.GameModules[gameId];
    if (mod) {
      this.activeGame = mod;
      mod.init({
        stage,
        controls,
        mode: this.mode,
        mySlot: this.mySlot,
        roomCode: this.roomCode,
        startLevel,
        unlockLevel: (lvl) => this.unlockLevel(gameId, lvl),
        getUnlockedLevel: () => this.getUnlockedLevel(gameId),
        updateScore: (s1, s2, txt) => this.updateScore(s1, s2, txt),
        setTurn: (label, color = '#dc2626') => {
          const pill = document.getElementById('arenaTurnPill');
          pill.innerText = label;
          pill.style.background = color;
        },
        syncMove: (state) => {
          if (this.mode === 'online' && this.roomCode) {
            socket.emit('game_move', { code: this.roomCode, state });
          }
        },
        onWin: (winnerLabel) => {
          SFX.win();
          this.saveData.wins += 1;
          this.persistSaveData();
          this.updateProfileUI();
          this.toast('🏆 অভিনন্দন! ' + winnerLabel + ' জয়ী হয়েছে!');
          if (this.mode === 'online') {
            socket.emit('claim_win', { playerId: this.saveData.id, code: this.roomCode });
          }
        }
      });
    }
  },
  exitToLobby() {
    SFX.click();
    window.isGamePaused = false;
    this.hideWaitingOverlay();
    document.getElementById('pauseModal').classList.add('hidden');
    if (this.activeGame && this.activeGame.destroy) this.activeGame.destroy();
    this.activeGame = null;
    document.getElementById('arenaView').classList.add('hidden');
    document.getElementById('lobbyView').classList.remove('hidden');
  },
  spawnParticles(list, x, y, color, count = 22) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 1.5 + Math.random() * 4;
      list.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life: 1, color });
    }
  },
  updateAndDrawParticles(ctx, list) {
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list.at(i);
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.035;
      if (p.life <= 0) { list.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
};
window.addEventListener('DOMContentLoaded', () => Core.init());
window.addEventListener('DOMContentLoaded', () => {
  const supBtn = document.querySelector('.floating-support');
  if (supBtn) {
    const hideUntil = Number(localStorage.getItem('ca_sup_hide_until') || 0);
    if (Date.now() < hideUntil) {
      supBtn.style.display = 'none';
    }
    supBtn.style.touchAction = 'none';
    const closeBadge = document.createElement('span');
    closeBadge.innerText = '✕';
    closeBadge.title = '১০ মিনিটের জন্য বন্ধ করুন';
    closeBadge.style.cssText = 'position:absolute; top:-6px; right:-6px; width:20px; height:20px; border-radius:50%; background:#0f172a; color:#fde047; border:1.5px solid #fde047; font-size:11px; font-weight:900; display:flex; align-items:center; justify-content:center; cursor:pointer; z-index:70;';
    closeBadge.onclick = (e) => {
      e.stopPropagation();
      localStorage.setItem('ca_sup_hide_until', String(Date.now() + 10 * 60 * 1000));
      supBtn.style.display = 'none';
      Core.toast('🔕 সাপোর্ট বাটন ১০ মিনিটের জন্য বন্ধ করা হয়েছে');
    };
    supBtn.appendChild(closeBadge);
    let dragging = false;
    supBtn.addEventListener('touchmove', (e) => {
      dragging = true;
      const t = e.touches.item(0);
      supBtn.style.right = 'auto';
      supBtn.style.bottom = 'auto';
      supBtn.style.left = Math.max(8, Math.min(window.innerWidth - 56, t.clientX - 24)) + 'px';
      supBtn.style.top = Math.max(60, Math.min(window.innerHeight - 56, t.clientY - 24)) + 'px';
    }, { passive: true });
    supBtn.addEventListener('touchend', () => {
      setTimeout(() => { dragging = false; }, 120);
    });
    const origClick = supBtn.onclick;
    supBtn.onclick = (e) => {
      if (dragging) return;
      if (origClick) origClick.call(supBtn, e);
    };
  }
});
