const APK_DOWNLOAD_URL = "#install-pwa";
const socket = typeof io !== "undefined" ? io({ transports: ['polling', 'websocket'], reconnection: true, reconnectionDelay: 500 }) : { on() {}, emit() {} };
window.isGamePaused = false;
window.onlineAutoBot = false;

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
  { id: 'snake', name: 'Classic Snake', sub: 'Pro D-Pad & 15 Levels', icon: '🐍', badge: '15 Levels', maxLvl: 15 },
  { id: 'carrom', name: 'Chicken Jump', sub: 'Endless Sky Leap & 1v1', icon: '🐥', badge: 'Endless 1v1', maxLvl: 0 },
  { id: 'flappy', name: 'Beach Ball Volley', sub: 'Pool Smash 1v1 & Bot', icon: '🏐', badge: 'NEW • 12 Lvl', maxLvl: 12 },
  { id: 'pong', name: 'Ping Pong Battle', sub: '20 Progressive Missions', icon: '🏓', badge: '20 Missions', maxLvl: 20 },
  { id: 'cyberpong', name: 'Cyber Pong 1v1', sub: 'No Walls • 360° Open Arena', icon: '💠', badge: 'Open 1v1', maxLvl: 0 },
  { id: 'hockey', name: 'Neon Air Hockey', sub: '10-Goal Multi-Touch', icon: '🏒', badge: '2 Player', maxLvl: 0 },
  { id: 'tankbattle', name: 'Tank War 3D', sub: '3D Perspective & 15 Levels', icon: '🛡️', badge: '3D • 15 Lvl', maxLvl: 15 },
  { id: 'bounce', name: 'Bounce World', sub: '15 Biomes, Enemies & Traps', icon: '🔴', badge: '15 Worlds', maxLvl: 15 },
  { id: 'carrompro', name: 'Carrom Striker Pro', sub: 'Slider Aim + Drag & 1v1', icon: '👑', badge: 'PRO • 12 Lvl', maxLvl: 12 },
  { id: 'brick', name: 'Brick Breaker DX', sub: '15 Levels & Power-Ups', icon: '🧱', badge: '15 Levels', maxLvl: 15 },
  { id: 'fruitduel', name: 'Fruit Duel 1v1', sub: '10 Arenas & Split Slice', icon: '⚔️', badge: 'NEW • 1v1', maxLvl: 10 },
  { id: 'blockfit', name: 'Falling Wall Fit', sub: 'Block Puzzle & 1v1 Wall Race', icon: '🧩', badge: '12 Stages', maxLvl: 12 },
  { id: 'towerstack', name: 'Bubble Shooter Royal', sub: 'Pop 3+ Bubbles & 1v1 Battle', icon: '🫧', badge: '12 Stages', maxLvl: 12 },
  { id: 'dotboxes', name: 'Dots & Boxes Pro', sub: '12 Grids & Box Capture', icon: '🔲', badge: 'NEW • 12 Lvl', maxLvl: 12 },
  { id: 'connect4', name: 'Connect 4 Pro', sub: '12 Grids & Smart Bot', icon: '🟡', badge: 'NEW • 12 Lvl', maxLvl: 12 },
  { id: 'knife', name: 'Knife Hit 2P', sub: '2-Side Throw & 15 Bosses', icon: '🗡️', badge: '2-Side 2P', maxLvl: 15 },
  { id: 'knifehit', name: 'Knife Master 1v1', sub: '12 Bosses & Bot 1v1', icon: '🗡️', badge: 'NEW • 12 Lvl', maxLvl: 12 },
  { id: 'darts', name: '301 Darts Pro', sub: '12 Stages & 301 Duel', icon: '🎯', badge: 'NEW • 12 Lvl', maxLvl: 12 },
  { id: 'archery', name: 'Archery Target Pro', sub: '12 Wind Ranges & 1v1', icon: '🏹', badge: 'NEW • 12 Lvl', maxLvl: 12 },
  { id: 'flappybird', name: 'Sky Bird 1v1', sub: '12 Sky Stages & Race', icon: '🕊️', badge: 'NEW • 12 Lvl', maxLvl: 12 },
  { id: 'bowling', name: 'Cornhole Toss Pro', sub: 'Bean Bag Board 1v1', icon: '🎒', badge: 'NEW • 12 Lvl', maxLvl: 12 },
  { id: 'airhockey', name: 'Spike Attacks', sub: 'Dodge Pillars & Collect 1v1', icon: '🌵', badge: 'NEW • 12 Lvl', maxLvl: 12 },
  { id: 'penaltykick', name: 'Penalty Kick 1v1', sub: '12 Matches & Keeper 1v1', icon: '⚽', badge: 'NEW • 12 Lvl', maxLvl: 12 },
  { id: 'memoryflip', name: 'Whack-A-Mole Pro', sub: 'Fast Tap Reflex & 1v1 Duel', icon: '🔨', badge: '12 Stages', maxLvl: 12 },
  { id: 'memory', name: 'Memory Match', sub: '12 Levels & Preview', icon: '🃏', badge: '12 Levels', maxLvl: 12 },
  { id: 'dots', name: 'Chattogram Hill Run', sub: '4 Areas • Bear Chase & Rope', icon: '🏃‍♂️', badge: '3D • 4 Areas', maxLvl: 0 },
  { id: 'basketball', name: 'Hoop Battle 1v1', sub: '12 Courts & 1v1 Shot', icon: '🏀', badge: 'NEW • 12 Lvl', maxLvl: 12 },
  { id: 'sumo', name: 'Archer Duel 3D', sub: 'Wind & Bow Trajectory', icon: '🏹', badge: 'Action 2P', maxLvl: 0 },
  { id: 'fruit', name: '2-Over Cricket Pro', sub: 'Batting & Bowling 1v1 Match', icon: '🏏', badge: 'NEW • 2 Over', maxLvl: 12 },
  { id: 'colorswitch', name: 'Color Switch', sub: '15 Rotating Rings', icon: '🎡', badge: '15 Levels', maxLvl: 15 },
  { id: 'tank', name: 'Tank Battle', sub: '5 Arenas & Dual Controls', icon: '🚜', badge: 'Action 2P', maxLvl: 5 },
  { id: 'penalty', name: 'Gem Hunter Maze', sub: 'Manual Control & Crystal Hunt', icon: '💎', badge: '12 Mazes', maxLvl: 12 },
  { id: 'tictactoe', name: 'Tic-Tac-Toe Neon', sub: '3x3 Glowing Grid', icon: '❌', badge: 'Quick 2P', maxLvl: 0 },
  { id: 'spaceimpact', name: 'Space Impact Pro', sub: '10 Stages & Arcade Pad', icon: '🚀', badge: '10 Stages', maxLvl: 10 },
  { id: 'stack', name: 'Stack Tower', sub: '15 Levels + Endless', icon: '🏗️', badge: '15 Levels', maxLvl: 15 },
  { id: 'brickblast', name: 'Brick Blast Volley', sub: '15 Levels & Smart Bot', icon: '💣', badge: 'NEW • 15 Lvl', maxLvl: 15 },
  { id: 'moneygrabber', name: 'Gold Miner 1v1', sub: '12 Mines & Bot Claw', icon: '💰', badge: 'NEW • 12 Lvl', maxLvl: 12 },
  { id: 'pool', name: '8-Ball Pool Pro', sub: '12 Tables & 1v1 Cue', icon: '🎱', badge: 'NEW • 12 Lvl', maxLvl: 12 },
  { id: 'tug', name: 'Tug of War Pro', sub: 'Multi-Touch Mega Arena', icon: '🪢', badge: 'Multi-Touch', maxLvl: 0 }
);
const Core = {
  saveKey: 'chatga_adda_save_data',
  saveData: { id: '', name: 'Chittagong Star', coins: 500, wins: 0, muted: false, unlocked: {} },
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
  roomDurationMin: 2,
  roomTimerIv: null,
  onlinePauseTimer: null,
  lastScores: new Array(0, 0),
  localStream: null,
  peers: {},
  gamePeers: {},
  dataChannels: {},
  iceQueues: {},
  p2pSeq: 0,
  lastRemoteP2pSeq: 0,
  p2pStarted: false,
  micActive: false,
  chatHistory: new Array(),
  chatOpen: false,
  unreadChatCount: 0,
  deferredPrompt: null,
  _lastScoreTxt: '',
  _lastTurnTxt: '',
  _lastTurnCol: '',
  _pendingNetMsg: null,
  _netRafScheduled: false,
  loadSaveData() {
    try {
      const legacyId = localStorage.getItem('ca_player_id');
      const legacyName = localStorage.getItem('ca_player_name');
      const raw = JSON.parse(localStorage.getItem(this.saveKey) || '{}');
      const genId = raw.id || legacyId || ('CTG-' + Math.floor(1000 + Math.random() * 9000));
      this.saveData = {
        id: genId,
        name: raw.name || legacyName || genId,
        coins: typeof raw.coins === 'number' ? raw.coins : 500,
        wins: typeof raw.wins === 'number' ? raw.wins : 0,
        pendingWins: typeof raw.pendingWins === 'number' ? raw.pendingWins : 0,
        muted: Boolean(raw.muted),
        unlocked: raw.unlocked && typeof raw.unlocked === 'object' ? raw.unlocked : {}
      };
      this.persistSaveData();
    } catch (e) { this.saveData.id = 'CTG-' + Math.floor(1000 + Math.random() * 9000); }
  },
  persistSaveData() {
    try { localStorage.setItem(this.saveKey, JSON.stringify(this.saveData)); } catch (e) {}
  },
  getUnlockedLevel(gameId) {
    return Math.max(1, Number(this.saveData.unlocked[gameId] || 1));
  },
  unlockLevel(gameId, lvlNum) {
    if (lvlNum > this.getUnlockedLevel(gameId)) {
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
    socket.emit('register_player', { playerId: this.saveData.id, name: this.saveData.name, coins: this.saveData.coins, wins: this.saveData.wins });
    this.bindSocketEvents();
  },
  setupPWA() {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault(); this.deferredPrompt = e;
      const btn = document.getElementById('installAppBtn');
      if (btn) btn.innerText = '📲 Install Official Android App (APK)';
    });
  },
  handleApkDownload() {
    SFX.click();
    if (APK_DOWNLOAD_URL && APK_DOWNLOAD_URL !== '#install-pwa') window.open(APK_DOWNLOAD_URL, '_blank', 'noopener,noreferrer');
    else this.triggerInstall();
  },
  async triggerInstall() {
    SFX.click();
    if (this.deferredPrompt) {
      this.deferredPrompt.prompt();
      const res = await this.deferredPrompt.userChoice;
      if (res.outcome === 'accepted') this.toast('✅ Chatga Adda অ্যাপ ইনস্টল হচ্ছে!');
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
      if (badge) badge.innerText = navigator.onLine ? '🟢 Online' : '🟠 Offline Mode';
    };
    window.addEventListener('online', updateNet);
    window.addEventListener('offline', updateNet);
    updateNet();
  },
  bindSocketEvents() {
    socket.on('connect', () => {
      socket.emit('register_player', { playerId: this.saveData.id, name: this.saveData.name, coins: this.saveData.coins, wins: this.saveData.wins });
      if (this.saveData.pendingWins > 0) {
        socket.emit('sync_offline_wins', { playerId: this.saveData.id, name: this.saveData.name, count: this.saveData.pendingWins });
        this.saveData.pendingWins = 0;
        this.persistSaveData();
      }
    });
    socket.on('player_sync', (p) => {
      this.saveData.coins = p.coins;
      const serverWins = Number(p.wins) || 0;
      const localWins = Number(this.saveData.wins) || 0;
      if (localWins > serverWins && socket && socket.connected) {
        socket.emit('sync_offline_wins', { playerId: this.saveData.id, name: this.saveData.name, count: localWins - serverWins });
      }
      this.saveData.wins = Math.max(serverWins, localWins);
      if (p.name) this.saveData.name = p.name;
      this.persistSaveData(); this.updateProfileUI();
    });
    socket.on('online_count', (cnt) => { if (navigator.onLine) document.getElementById('onlineBadge').innerText = '🟢 ' + cnt + ' Online'; });
    socket.on('config_update', (cfg) => { this.config = cfg; this.applyLiveConfig(cfg); });
    socket.on('coins_approved', ({ coins }) => { SFX.coin(); this.toast('🎉 অভিনন্দন! +' + coins + ' Coins আপনার অ্যাকাউন্টে যোগ হয়েছে!'); });
    socket.on('room_error', (msg) => this.toast('⚠️ ' + msg));
    socket.on('room_created', ({ code, slot, maxPlayers, teamMode, durationMin, players }) => {
      this.mode = 'online'; this.roomCode = code; this.mySlot = slot;
      this.roomMaxPlayers = maxPlayers || 2; this.roomTeamMode = Boolean(teamMode);
      this.roomDurationMin = typeof durationMin === 'number' ? durationMin : 2;
      this.roomPlayers = players || new Array(); this.roomStarted = false; window.onlineAutoBot = false;
      this.closeModal('modeModal'); this.startArena(this.selectedGameId); this.showWaitingOverlay();
    });
    socket.on('room_joined', ({ code, gameId, slot, maxPlayers, teamMode, durationMin, started, players, state }) => {
      this.selectedGameId = gameId; this.mode = 'online'; this.roomCode = code;
      this.roomMaxPlayers = maxPlayers || 2; this.roomTeamMode = Boolean(teamMode);
      this.roomDurationMin = typeof durationMin === 'number' ? durationMin : 2;
      this.roomPlayers = players || new Array(); this.roomStarted = Boolean(started); window.onlineAutoBot = false;
      const me = this.roomPlayers.find((pl) => pl.id === this.saveData.id);
      if (me && typeof me.slot === 'number') this.mySlot = me.slot;
      else if (typeof slot === 'number') this.mySlot = slot;
      this.closeModal('joinRoomModal');
      if (document.getElementById('arenaView').classList.contains('hidden')) this.startArena(gameId);
      if (!this.roomStarted) this.showWaitingOverlay();
      else {
        this.hideWaitingOverlay(); this.showOnlineCommsBar(); this.initFastP2PDataChannel();
        if (this.roomDurationMin > 0) {
          this.startOnlineMatchTimer(this.roomDurationMin);
          this.toast('⚔️ ম্যাচ শুরু! সময়: ' + this.roomDurationMin + ' মিনিট!');
        } else {
          const badge = document.getElementById('arenaModeBadge');
          if (badge) badge.innerText = 'Room #' + this.roomCode + ' • Full Match (P' + (this.mySlot + 1) + ')';
          this.toast('⚔️ সম্পূর্ণ ম্যাচ শুরু! জয় না হওয়া পর্যন্ত চলবে!');
        }
        if (this.activeGame && this.activeGame.onOnlineStart) this.activeGame.onOnlineStart(this.roomPlayers, this.roomTeamMode);
      }
      if (state && this.activeGame && this.activeGame.onRemoteState) this.activeGame.onRemoteState(state);
    });
    socket.on('remote_move', (state) => {
      if (!this.activeGame) return;
      if (this.activeGame.onRemoteState) this.activeGame.onRemoteState(state);
      if (this.activeGame.onRemoteMove) this.activeGame.onRemoteMove(state);
    });
    socket.on('p2p_signal', async ({ fromSocketId, signal }) => { await this.handleGameP2PSignal(fromSocketId, signal); });
    socket.on('room_pause_sync', ({ paused, byName }) => {
      window.isGamePaused = Boolean(paused); clearTimeout(this.onlinePauseTimer);
      if (paused) {
        this.toast('⏸ ' + byName + ' ম্যাচ ২ মিনিটের জন্য পজ করেছেন');
        this.onlinePauseTimer = setTimeout(() => {
          window.isGamePaused = false; window.onlineAutoBot = true;
          document.getElementById('pauseModal').classList.add('hidden');
          this.toast('🤖 ২ মিনিট শেষ! অটো-বট চালু হয়ে খেলছে');
        }, 120000);
      } else { document.getElementById('pauseModal').classList.add('hidden'); this.toast('▶️ ' + byName + ' ম্যাচ আবার চালু করেছেন!'); }
    });
    socket.on('room_force_win', ({ winnerId, winnerName, coinsWon, reason }) => {
      clearInterval(this.roomTimerIv); clearTimeout(this.onlinePauseTimer); window.isGamePaused = false;
      if (this.activeGame && this.activeGame.destroy) this.activeGame.destroy();
      this.activeGame = null; this.roomStarted = false; this.roomCode = ''; this.mode = 'offline_p2';
      if (winnerId === this.saveData.id) { SFX.win(); this.toast('🏆 ' + reason + ' (+' + coinsWon + ' Coins জিতেছেন!)'); }
      else { SFX.capture(); this.toast('❌ আপনি পরাজিত! বিজয়ী: ' + winnerName); }
      setTimeout(() => this.exitToLobby(), 1500);
    });
    socket.on('room_chat_msg', ({ sender, text, isEmoji }) => this.receiveRoomChat(sender, text, isEmoji));
    socket.on('voice_signal', async ({ fromSocketId, signal }) => { await this.handleVoiceSignal(fromSocketId, signal); });
  },
  isNoTimerGame(gameId) {
    return new Array('ludo', 'fruit', 'connect4', 'memory', 'memoryflip', 'carrompro', 'pool', 'dotboxes', 'tictactoe', 'penalty', 'penaltykick', 'archery', 'darts', 'bowling').includes(gameId);
  },
  showRoyalPopup(title, subtitle, bodyHtml) {
    let box = document.getElementById('caRoyalPopup');
    if (!box) {
      box = document.createElement('div');
      box.id = 'caRoyalPopup';
      box.style.cssText = 'position:fixed; inset:0; background:rgba(2,8,6,0.92); z-index:99999; display:flex; align-items:center; justify-content:center; padding:16px;';
      document.body.appendChild(box);
    }
    box.innerHTML =
      '<div style="background:linear-gradient(145deg,#064e3b,#04130f); border:2px solid #f59e0b; border-radius:22px; padding:18px; width:100%; max-width:350px; box-shadow:0 15px 40px rgba(0,0,0,0.85); text-align:center;">' +
        '<div style="display:inline-block; background:linear-gradient(135deg,#fde047,#d97706); color:#000; font-size:10px; font-weight:900; padding:3px 12px; border-radius:20px; letter-spacing:1px; margin-bottom:8px;">👑 CHATGA ADDA</div>' +
        '<div style="font-size:17px; font-weight:900; color:#fde047; margin-bottom:4px;">' + title + '</div>' +
        '<div style="font-size:12px; color:#a7f3d0; margin-bottom:14px;">' + subtitle + '</div>' +
        bodyHtml +
        '<button onclick="Core.closeRoyalPopup()" style="width:100%; margin-top:10px; padding:10px; background:rgba(255,255,255,0.1); color:#cbd5e1; border:1px solid rgba(245,158,11,0.35); border-radius:12px; font-size:13px; font-weight:800; cursor:pointer;">✕ বাতিল করুন</button>' +
      '</div>';
    box.classList.remove('hidden');
  },
  closeRoyalPopup() {
    SFX.click();
    const box = document.getElementById('caRoyalPopup');
    if (box) box.remove();
  },
  openOnlineRoomSetup() {
    const noTimer = this.isNoTimerGame(this.selectedGameId);
    const isLudo = this.selectedGameId === 'ludo';
    this.selDuration = noTimer ? 0 : 2;
    this.selLudoMode = '2_0';
    const timeBtns = noTimer ? (
      '<div style="background:rgba(16,185,129,0.18); border:1px solid #10b981; border-radius:12px; padding:9px; margin-bottom:12px; font-size:12px; font-weight:800; color:#6ee7b7;">🏆 Full Match Mode — ম্যাচ শেষ না হওয়া পর্যন্ত চলবে (No Timer)!</div>'
    ) : (
      '<div style="font-size:11.5px; font-weight:800; color:#fde047; text-align:left; margin-bottom:6px;">⏱️ ম্যাচের সময় নির্বাচন করুন:</div>' +
      '<div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px; margin-bottom:14px;">' +
        '<button id="caDur2" onclick="Core.pickRoomDur(2)" style="padding:10px 4px; border-radius:12px; border:2px solid #fde047; background:rgba(245,158,11,0.28); color:#fde047; font-size:12.5px; font-weight:900; cursor:pointer;">⏱️ 2 মিনিট</button>' +
        '<button id="caDur5" onclick="Core.pickRoomDur(5)" style="padding:10px 4px; border-radius:12px; border:1.5px solid #334155; background:#0f172a; color:#cbd5e1; font-size:12.5px; font-weight:900; cursor:pointer;">⏱️ 5 মিনিট</button>' +
        '<button id="caDur10" onclick="Core.pickRoomDur(10)" style="padding:10px 4px; border-radius:12px; border:1.5px solid #334155; background:#0f172a; color:#cbd5e1; font-size:12.5px; font-weight:900; cursor:pointer;">⏱️ 10 মিনিট</button>' +
      '</div>'
    );
    const ludoBtns = isLudo ? (
      '<div style="font-size:11.5px; font-weight:800; color:#6ee7b7; text-align:left; margin-bottom:6px;">🎲 প্লেয়ার ও টিম মোড নির্বাচন করুন:</div>' +
      '<div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:14px;">' +
        '<button id="caLm2_0" onclick="Core.pickLudoSetup(\'2_0\')" style="padding:9px 6px; border-radius:12px; border:2px solid #fde047; background:rgba(16,185,129,0.28); color:#fff; font-size:12px; font-weight:800; cursor:pointer;">👤 2 Players (1v1)</button>' +
        '<button id="caLm3_0" onclick="Core.pickLudoSetup(\'3_0\')" style="padding:9px 6px; border-radius:12px; border:1.5px solid #334155; background:#0f172a; color:#cbd5e1; font-size:12px; font-weight:800; cursor:pointer;">👥 3 Players</button>' +
        '<button id="caLm4_0" onclick="Core.pickLudoSetup(\'4_0\')" style="padding:9px 6px; border-radius:12px; border:1.5px solid #334155; background:#0f172a; color:#cbd5e1; font-size:12px; font-weight:800; cursor:pointer;">🔥 4 Players (Solo)</button>' +
        '<button id="caLm4_1" onclick="Core.pickLudoSetup(\'4_1\')" style="padding:9px 6px; border-radius:12px; border:1.5px solid #334155; background:#0f172a; color:#cbd5e1; font-size:12px; font-weight:800; cursor:pointer;">🤝 4P Team (2v2)</button>' +
      '</div>'
    ) : '';
    const confirmBtn = '<button onclick="Core.confirmCreateOnlineRoom()" style="width:100%; padding:13px; border:none; border-radius:14px; background:linear-gradient(135deg,#fde047,#d97706); color:#000; font-size:14.5px; font-weight:900; cursor:pointer; box-shadow:0 6px 18px rgba(245,158,11,0.45);">🚀 রুম তৈরি করুন (50 Coins)</button>';
    this.showRoyalPopup('🌐 অনলাইন রুম সেটআপ', 'প্রতি ম্যাচে ৫০ কয়েন এন্ট্রি ফি • বিজয়ী পাবে পুরো পুল!', timeBtns + ludoBtns + confirmBtn);
  },
  pickRoomDur(m) {
    SFX.click();
    this.selDuration = m;
    new Array(2, 5, 10).forEach((val) => {
      const el = document.getElementById('caDur' + val);
      if (el) {
        el.style.border = val === m ? '2px solid #fde047' : '1.5px solid #334155';
        el.style.background = val === m ? 'rgba(245,158,11,0.28)' : '#0f172a';
        el.style.color = val === m ? '#fde047' : '#cbd5e1';
      }
    });
  },
  pickLudoSetup(code) {
    SFX.click();
    this.selLudoMode = code;
    new Array('2_0', '3_0', '4_0', '4_1').forEach((val) => {
      const el = document.getElementById('caLm' + val);
      if (el) {
        el.style.border = val === code ? '2px solid #fde047' : '1.5px solid #334155';
        el.style.background = val === code ? 'rgba(16,185,129,0.28)' : '#0f172a';
        el.style.color = val === code ? '#ffffff' : '#cbd5e1';
      }
    });
  },
  confirmCreateOnlineRoom() {
    SFX.click();
    const parts = this.selLudoMode.split('_');
    const maxPlayers = this.selectedGameId === 'ludo' ? Number(parts.at(0)) : 2;
    const teamMode = this.selectedGameId === 'ludo' && parts.at(1) === '1';
    const durationMin = this.isNoTimerGame(this.selectedGameId) ? 0 : (this.selDuration || 2);
    this.closeRoyalPopup();
    this.mySlot = 0;
    socket.emit('create_room', { playerId: this.saveData.id, playerName: this.saveData.name, gameId: this.selectedGameId, maxPlayers, teamMode, durationMin });
  },
  cancelWaitingRoom() {
    SFX.click();
    if (this.mode === 'online' && this.roomCode) {
      socket.emit('cancel_room', { playerId: this.saveData.id, code: this.roomCode });
      if (!this.roomStarted) {
        this.toast('💰 রুম বাতিল হয়েছে — ৫০ কয়েন ফেরত দেওয়া হয়েছে!');
      } else {
        this.toast('⚠️ ম্যাচ চলাকালীন বের হওয়ায় আপনি পরাজিত হয়েছেন!');
      }
      this.roomCode = '';
      this.roomStarted = false;
      this.mode = 'offline_p2';
    }
    this.hideWaitingOverlay();
    this.exitToLobby();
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
    const timeLabel = this.roomDurationMin > 0 ? ('⏱️ ' + this.roomDurationMin + ' মিনিট') : '👑 সম্পূর্ণ ম্যাচ (No Timer)';
    const joinedNames = this.roomPlayers.map((p) => '✅ ' + p.name + ' (P' + (p.slot + 1) + ')').join('<br>');
    ov.innerHTML =
      '<div style="background:#0f172a; border:2.5px solid #f59e0b; border-radius:20px; padding:22px; max-width:340px; width:100%; box-shadow:0 12px 35px rgba(0,0,0,0.8);">' +
        '<div style="display:inline-block; background:linear-gradient(135deg,#fde047,#d97706); color:#000; font-size:10px; font-weight:900; padding:3px 12px; border-radius:20px; margin-bottom:8px;">👑 CHATGA ADDA</div>' +
        '<div style="font-size:17px; font-weight:900; color:#fde047; margin-bottom:6px;">⏳ প্রতিপক্ষের জন্য অপেক্ষা করা হচ্ছে...</div>' +
        '<div style="font-size:12px; color:#cbd5e1; margin-bottom:10px;">মোড: ' + timeLabel + '</div>' +
        '<div style="background:#1e293b; border:1.5px dashed #fde047; border-radius:12px; padding:10px; margin-bottom:12px;">' +
          '<div style="font-size:11px; color:#94a3b8;">ROOM CODE</div>' +
          '<div style="font-size:28px; font-weight:900; color:#fde047; letter-spacing:4px;">' + this.roomCode + '</div>' +
          '<button onclick="navigator.clipboard.writeText(\'' + this.roomCode + '\'); Core.toast(\'📋 রুম কোড কপি হয়েছে!\')" style="margin-top:6px; background:#15803d; color:#fff; border:none; border-radius:8px; padding:5px 12px; font-size:11.5px; font-weight:800; cursor:pointer;">📋 কোড কপি করুন</button>' +
        '</div>' +
        '<div style="font-size:12px; color:#86efac; margin-bottom:14px; line-height:1.6;">' +
          'প্লেয়ার যুক্ত হয়েছে (' + this.roomPlayers.length + '/' + this.roomMaxPlayers + '):<br>' + joinedNames +
        '</div>' +
        '<button onclick="Core.cancelWaitingRoom()" style="width:100%; padding:11px; background:#dc2626; color:#fff; border:none; border-radius:10px; font-weight:900; cursor:pointer;">❌ রুম বাতিল করুন (50 Coins ফেরত)</button>' +
      '</div>';
    ov.classList.remove('hidden');
  },
  hideWaitingOverlay() {
    window.isGamePaused = false;
    const ov = document.getElementById('onlineWaitOverlay');
    if (ov) ov.remove();
  },
  showOnlineCommsBar() {
    this.chatHistory = new Array();
    this.chatOpen = false;
    this.unreadChatCount = 0;
    let bar = document.getElementById('caOnlineCommsBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'caOnlineCommsBar';
      bar.style.cssText = 'position:fixed; top:62px; right:10px; z-index:88; display:flex; gap:6px; align-items:center; touch-action:none;';
      document.body.appendChild(bar);
    }
    bar.innerHTML =
      '<button id="caChatToggleBtn" style="position:relative; background:linear-gradient(135deg,#064e3b,#04130f); color:#fde047; border:2px solid #f59e0b; border-radius:50px; padding:6px 11px; font-size:11.5px; font-weight:900; cursor:pointer; box-shadow:0 4px 15px rgba(0,0,0,0.75);">' +
        '💬 Chat <span id="caChatBadge" class="hidden" style="background:#dc2626; color:#fff; border-radius:50%; padding:1px 6px; font-size:10px; margin-left:3px;">0</span>' +
      '</button>' +
      '<button id="caMicBtn" style="background:#0f172a; color:#fde047; border:2px solid #f59e0b; border-radius:50px; padding:6px 10px; font-size:11.5px; font-weight:900; cursor:pointer; box-shadow:0 4px 15px rgba(0,0,0,0.75);">🎙️ Off</button>' +
      '<button id="caHideCommsBtn" title="লুকিয়ে রাখুন" style="background:#0f172a; color:#fde047; border:1.5px solid #f59e0b; border-radius:50%; width:25px; height:25px; font-size:11px; font-weight:900; cursor:pointer;">✕</button>';
    let dragging = false;
    bar.addEventListener('touchmove', (e) => {
      dragging = true;
      const t = e.touches.item(0);
      bar.style.right = 'auto';
      bar.style.bottom = 'auto';
      bar.style.left = Math.max(6, Math.min(window.innerWidth - 170, t.clientX - 65)) + 'px';
      bar.style.top = Math.max(56, Math.min(window.innerHeight - 48, t.clientY - 20)) + 'px';
    }, { passive: true });
    bar.addEventListener('touchend', () => { setTimeout(() => { dragging = false; }, 120); });
    document.getElementById('caChatToggleBtn').onclick = () => { if (!dragging) this.toggleChatDrawer(); };
    document.getElementById('caMicBtn').onclick = () => { if (!dragging) this.toggleVoiceMic(); };
    document.getElementById('caHideCommsBtn').onclick = (e) => {
      e.stopPropagation();
      bar.style.display = 'none';
      const drawer = document.getElementById('caChatDrawer');
      if (drawer) drawer.classList.add('hidden');
      this.chatOpen = false;
      this.toast('🔕 Chat ও Mic বাটন লুকানো হয়েছে');
    };
    let drawer = document.getElementById('caChatDrawer');
    if (!drawer) {
      drawer = document.createElement('div');
      drawer.id = 'caChatDrawer';
      drawer.className = 'hidden';
      drawer.style.cssText = 'position:fixed; top:102px; left:10px; right:10px; max-width:360px; margin:0 auto; background:rgba(4,19,15,0.97); border:2px solid #f59e0b; border-radius:16px; padding:10px; z-index:90; box-shadow:0 10px 30px rgba(0,0,0,0.85);';
      document.body.appendChild(drawer);
    }
    const emojis = new Array('😂','🤣','😎','🔥','👏','😭','😡','❤️','👍','🎯','💀','🏆');
    const emojiRow = emojis.map((em) =>
      '<button onclick="Core.sendRoomChat(\'' + em + '\', true)" style="background:none; border:none; font-size:18px; cursor:pointer; padding:2px;">' + em + '</button>'
    ).join('');
    drawer.innerHTML =
      '<div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(245,158,11,0.3); padding-bottom:5px; margin-bottom:6px;">' +
        '<span style="font-size:12px; font-weight:900; color:#fde047;">💬 Live Room Chat</span>' +
        '<button onclick="Core.toggleChatDrawer()" style="background:#dc2626; color:#fff; border:none; border-radius:6px; padding:2px 8px; font-size:11px; font-weight:900; cursor:pointer;">✕</button>' +
      '</div>' +
      '<div id="caChatLogBox" style="max-height:135px; overflow-y:auto; display:flex; flex-direction:column; gap:5px; margin-bottom:7px; padding-right:3px; font-size:12px;">' +
        '<div style="color:#94a3b8; font-size:11px; text-align:center;">এখনো কোনো মেসেজ নেই...</div>' +
      '</div>' +
      '<div style="display:flex; justify-content:space-between; overflow-x:auto; margin-bottom:6px; padding:3px 0; border-top:1px solid rgba(255,255,255,0.1); border-bottom:1px solid rgba(255,255,255,0.1);">' +
        emojiRow +
      '</div>' +
      '<div style="display:flex; gap:6px; align-items:center;">' +
        '<input id="caChatInp" type="text" maxlength="60" placeholder="মেসেজ লিখুন..." onkeydown="if(event.key===\'Enter\')Core.submitChatInput()" style="flex:1; min-width:0; background:#0f172a; color:#fff; border:1px solid #334155; border-radius:10px; padding:7px 9px; font-size:12px; outline:none;">' +
        '<button onclick="Core.submitChatInput()" style="background:linear-gradient(135deg,#fde047,#d97706); color:#000; border:none; border-radius:10px; padding:7px 12px; font-size:12px; font-weight:900; cursor:pointer;">➤</button>' +
      '</div>';
  },
  toggleChatDrawer() {
    SFX.click();
    const drawer = document.getElementById('caChatDrawer');
    if (!drawer) return;
    this.chatOpen = !this.chatOpen;
    if (this.chatOpen) {
      drawer.classList.remove('hidden');
      this.unreadChatCount = 0;
      const badge = document.getElementById('caChatBadge');
      if (badge) badge.classList.add('hidden');
      const log = document.getElementById('caChatLogBox');
      if (log) log.scrollTop = log.scrollHeight;
    } else drawer.classList.add('hidden');
  },
  hideOnlineCommsBar() {
    const bar = document.getElementById('caOnlineCommsBar');
    if (bar) bar.remove();
    const drawer = document.getElementById('caChatDrawer');
    if (drawer) drawer.remove();
    this.stopVoiceChat();
  },
  submitChatInput() {
    const inp = document.getElementById('caChatInp');
    if (!inp) return;
    const txt = inp.value.trim();
    if (!txt) return;
    inp.value = '';
    this.sendRoomChat(txt, false);
  },
  sendRoomChat(text, isEmoji) {
    SFX.click();
    if (this.mode !== 'online' || !this.roomCode) return;
    socket.emit('room_chat', { code: this.roomCode, sender: this.saveData.name, text, isEmoji });
  },
  receiveRoomChat(sender, text, isEmoji) {
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    this.chatHistory.push({ sender, text, isEmoji, timeStr });
    const log = document.getElementById('caChatLogBox');
    if (log) {
      log.innerHTML = this.chatHistory.map((m) =>
        '<div style="background:#0f172a; border-left:3px solid #f59e0b; padding:5px 8px; border-radius:8px; text-align:left;">' +
          '<div style="display:flex; justify-content:space-between; font-size:10px; color:#fde047; font-weight:800;">' +
            '<span>' + m.sender + '</span><span style="color:#64748b;">' + m.timeStr + '</span>' +
          '</div>' +
          '<div style="color:#fff; font-size:' + (m.isEmoji ? '20px' : '12.5px') + '; margin-top:2px;">' + m.text + '</div>' +
        '</div>'
      ).join('');
      log.scrollTop = log.scrollHeight;
    }
    if (!this.chatOpen) {
      this.unreadChatCount++;
      const badge = document.getElementById('caChatBadge');
      if (badge) { badge.innerText = String(this.unreadChatCount); badge.classList.remove('hidden'); }
      this.showFloatingChatBubble(sender, text, isEmoji);
    }
  },
  showFloatingChatBubble(sender, text, isEmoji) {
    let wrap = document.getElementById('caChatFloatWrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'caChatFloatWrap';
      wrap.style.cssText = 'position:fixed; top:56px; left:10px; right:10px; pointer-events:none; z-index:92; display:flex; flex-direction:column; align-items:center; gap:4px;';
      document.body.appendChild(wrap);
    }
    const item = document.createElement('div');
    item.style.cssText = isEmoji
      ? 'background:rgba(15,23,42,0.92); border:1.5px solid #fde047; border-radius:20px; padding:4px 14px; font-size:14px; font-weight:900; color:#fde047; box-shadow:0 4px 12px rgba(0,0,0,0.6);'
      : 'background:rgba(6,78,59,0.95); border:1.5px solid #fde047; border-radius:14px; padding:5px 12px; font-size:12.5px; font-weight:800; color:#fff; box-shadow:0 4px 12px rgba(0,0,0,0.6);';
    item.innerHTML = isEmoji
      ? '<span style="font-size:11px; color:#a7f3d0;">' + sender + ':</span> <span style="font-size:22px;">' + text + '</span>'
      : '<span style="color:#fde047;">💬 ' + sender + ':</span> ' + text;
    wrap.appendChild(item);
    setTimeout(() => { item.remove(); }, 3400);
  },

  async loadDynamicIceServers() {
    if (Array.isArray(this._cachedIceServers) && this._cachedIceServers.length > 0) {
      return this._cachedIceServers;
    }
    const fallback = [
      { urls: 'stun:stun.relay.metered.ca:80' },
      { urls: 'turn:standard.relay.metered.ca:80', username: 'f5f3195599e2e220e9db67ad', credential: 'VEnP0W06H2t75g7R' },
      { urls: 'turn:standard.relay.metered.ca:80?transport=tcp', username: 'f5f3195599e2e220e9db67ad', credential: 'VEnP0W06H2t75g7R' },
      { urls: 'turn:standard.relay.metered.ca:443', username: 'f5f3195599e2e220e9db67ad', credential: 'VEnP0W06H2t75g7R' },
      { urls: 'turns:standard.relay.metered.ca:443?transport=tcp', username: 'f5f3195599e2e220e9db67ad', credential: 'VEnP0W06H2t75g7R' }
    ];
    try {
      const res = await fetch('/api/ice-servers');
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list) && list.length > 0) {
          this._cachedIceServers = list;
          return list;
        }
      }
    } catch (e) {}
    this._cachedIceServers = fallback;
    return fallback;
  },
  getGameIceServers() {
    return this._cachedIceServers || [
      { urls: 'stun:stun.relay.metered.ca:80' },
      { urls: 'turn:standard.relay.metered.ca:80', username: 'f5f3195599e2e220e9db67ad', credential: 'VEnP0W06H2t75g7R' },
      { urls: 'turn:standard.relay.metered.ca:80?transport=tcp', username: 'f5f3195599e2e220e9db67ad', credential: 'VEnP0W06H2t75g7R' },
      { urls: 'turn:standard.relay.metered.ca:443', username: 'f5f3195599e2e220e9db67ad', credential: 'VEnP0W06H2t75g7R' },
      { urls: 'turns:standard.relay.metered.ca:443?transport=tcp', username: 'f5f3195599e2e220e9db67ad', credential: 'VEnP0W06H2t75g7R' }
    ];
  },
  async toggleVoiceMic() {
    SFX.click();
    const btn = document.getElementById('caMicBtn');
    if (this.micActive) {
      this.stopVoiceChat();
      if (btn) { btn.innerText = '🎙️ Off'; btn.style.background = '#0f172a'; btn.style.color = '#fde047'; }
      return this.toast('🔇 মাইক্রোফোন বন্ধ করা হয়েছে');
    }
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return this.toast('⚠️ এই ব্রাউজারে ভয়েস সাপোর্ট নেই');
      await this.loadDynamicIceServers();
      this.localStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      this.micActive = true;
      if (btn) { btn.innerText = '🎙️ Live'; btn.style.background = '#dc2626'; btn.style.color = '#fff'; }
      this.toast('🎙️ লাইভ ভয়েস চালু হয়েছে! প্রতিপক্ষ এখন শুনতে পাবে');
      let sentOffer = false;
      this.roomPlayers.forEach((pl) => {
        if (pl.socketId && pl.socketId !== socket.id) {
          sentOffer = true;
          this.createPeerAndOffer(pl.socketId);
        }
      });
      if (!sentOffer && this.roomCode) this.createPeerAndOffer(null);
    } catch (e) {
      this.toast('⚠️ ব্রাউজার সেটিংস থেকে মাইক্রোফোন পারমিশন Allow করুন!');
    }
  },
  getPeerConnection(remoteSocketId) {
    const key = remoteSocketId || 'room_peer';
    if (this.peers[key]) return this.peers[key];
    const pc = new RTCPeerConnection({ iceServers: this.getGameIceServers() });
    this.voiceIceQueues = this.voiceIceQueues || {};
    this.voiceIceQueues[key] = new Array();
    if (this.localStream) {
      this.localStream.getTracks().forEach((tr) => pc.addTrack(tr, this.localStream));
    }
    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        socket.emit('voice_signal', { code: this.roomCode, targetSocketId: remoteSocketId || null, signal: { candidate: ev.candidate } });
      }
    };
    pc.ontrack = (ev) => {
      let aud = document.getElementById('caAud_' + key);
      if (!aud) {
        aud = document.createElement('audio');
        aud.id = 'caAud_' + key;
        aud.autoplay = true;
        aud.setAttribute('playsinline', 'true');
        document.body.appendChild(aud);
      }
      aud.srcObject = ev.streams.at(0);
      aud.play().catch(() => {});
    };
    this.peers[key] = pc;
    return pc;
  },
  async createPeerAndOffer(remoteSocketId) {
    await this.loadDynamicIceServers();
    const pc = this.getPeerConnection(remoteSocketId);
    const offer = await pc.createOffer({ offerToReceiveAudio: true });
    await pc.setLocalDescription(offer);
    socket.emit('voice_signal', { code: this.roomCode, targetSocketId: remoteSocketId || null, signal: { sdp: pc.localDescription } });
  },
  async handleVoiceSignal(fromSocketId, signal) {
    const key = fromSocketId || 'room_peer';
    try {
      await this.loadDynamicIceServers();
      const pc = this.getPeerConnection(fromSocketId);
      if (signal.sdp) {
        await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        this.voiceIceQueues = this.voiceIceQueues || {};
        const q = this.voiceIceQueues[key] || new Array();
        while (q.length > 0) {
          await pc.addIceCandidate(new RTCIceCandidate(q.shift())).catch(() => {});
        }
        if (signal.sdp.type === 'offer') {
          if (!this.localStream && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
            try {
              this.localStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
              this.localStream.getTracks().forEach((tr) => pc.addTrack(tr, this.localStream));
              this.micActive = true;
              const btn = document.getElementById('caMicBtn');
              if (btn) { btn.innerText = '🎙️ Live'; btn.style.background = '#dc2626'; btn.style.color = '#fff'; }
            } catch (e) {}
          }
          const ans = await pc.createAnswer();
          await pc.setLocalDescription(ans);
          socket.emit('voice_signal', { code: this.roomCode, targetSocketId: fromSocketId, signal: { sdp: pc.localDescription } });
        }
      } else if (signal.candidate) {
        if (pc.remoteDescription && pc.remoteDescription.type) {
          await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
        } else {
          this.voiceIceQueues = this.voiceIceQueues || {};
          this.voiceIceQueues[key] = this.voiceIceQueues[key] || new Array();
          this.voiceIceQueues[key].push(signal.candidate);
        }
      }
    } catch (e) {}
  },
  stopVoiceChat() {
    this.micActive = false;
    if (this.localStream) {
      this.localStream.getTracks().forEach((t) => t.stop());
      this.localStream = null;
    }
    Object.keys(this.peers).forEach((k) => {
      try { this.peers[k].close(); } catch (e) {}
      const aud = document.getElementById('caAud_' + k);
      if (aud) aud.remove();
    });
    this.peers = {};
    this.voiceIceQueues = {};
  },

  setupGameDataChannel(key, dc) {
    dc.binaryType = 'arraybuffer';
    dc.onopen = () => {
      this.dataChannels[key] = dc;
      const badge = document.getElementById('arenaModeBadge');
      if (badge && !badge.innerText.includes('⚡P2P')) badge.innerText = badge.innerText + ' • ⚡P2P';
    };
    dc.onclose = () => { delete this.dataChannels[key]; };
    dc.onerror = () => { delete this.dataChannels[key]; };
    dc.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (typeof msg._p2pSeq === 'number') {
          if (msg._p2pSeq <= this.lastRemoteP2pSeq) return;
          this.lastRemoteP2pSeq = msg._p2pSeq;
        }
        if (!this.activeGame) return;
        if (msg.type === 'sync' || msg.type === 'ball' || msg.type === 'pad' || msg.type === 'paddle') {
          this._pendingNetMsg = msg;
          if (!this._netRafScheduled) {
            this._netRafScheduled = true;
            requestAnimationFrame(() => {
              this._netRafScheduled = false;
              const latest = this._pendingNetMsg;
              this._pendingNetMsg = null;
              if (!latest || !this.activeGame) return;
              if (this.activeGame.onRemoteState) this.activeGame.onRemoteState(latest);
              if (this.activeGame.onRemoteMove) this.activeGame.onRemoteMove(latest);
            });
          }
          return;
        }
        if (this.activeGame.onRemoteState) this.activeGame.onRemoteState(msg);
        if (this.activeGame.onRemoteMove) this.activeGame.onRemoteMove(msg);
      } catch (e) {}
    };
  },
  getGamePeerConnection(remoteSocketId, isInitiator) {
    const key = remoteSocketId || 'room_game_peer';
    if (this.gamePeers[key]) return this.gamePeers[key];
    const pc = new RTCPeerConnection({ iceServers: this.getGameIceServers() });
    this.iceQueues[key] = new Array();
    if (isInitiator) {
      const dc = pc.createDataChannel('fast_game_sync', { ordered: false, maxRetransmits: 0 });
      this.setupGameDataChannel(key, dc);
    } else {
      pc.ondatachannel = (ev) => this.setupGameDataChannel(key, ev.channel);
    }
    pc.onicecandidate = (ev) => {
      if (ev.candidate) socket.emit('p2p_signal', { code: this.roomCode, targetSocketId: remoteSocketId || null, signal: { candidate: ev.candidate } });
    };
    this.gamePeers[key] = pc;
    return pc;
  },
  async initFastP2PDataChannel() {
    if (this.p2pStarted) return;
    this.p2pStarted = true;
    await this.loadDynamicIceServers();
    this.p2pSeq = 0;
    this.lastRemoteP2pSeq = 0;
    if (this.mySlot !== 0) return;
    for (const pl of this.roomPlayers) {
      if (pl.socketId && pl.socketId !== socket.id) {
        try {
          const pc = this.getGamePeerConnection(pl.socketId, true);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit('p2p_signal', { code: this.roomCode, targetSocketId: pl.socketId, signal: { sdp: pc.localDescription } });
        } catch (e) {}
      }
    }
  },
  async handleGameP2PSignal(fromSocketId, signal) {
    const key = fromSocketId || 'room_game_peer';
    try {
      const isOffer = signal.sdp && signal.sdp.type === 'offer';
      const pc = this.getGamePeerConnection(fromSocketId, false);
      if (signal.sdp) {
        await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        const q = this.iceQueues[key] || new Array();
        while (q.length > 0) {
          await pc.addIceCandidate(new RTCIceCandidate(q.shift())).catch(() => {});
        }
        if (isOffer) {
          const ans = await pc.createAnswer();
          await pc.setLocalDescription(ans);
          socket.emit('p2p_signal', { code: this.roomCode, targetSocketId: fromSocketId, signal: { sdp: pc.localDescription } });
        }
      } else if (signal.candidate) {
        if (pc.remoteDescription && pc.remoteDescription.type) {
          await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
        } else {
          this.iceQueues[key] = this.iceQueues[key] || new Array();
          this.iceQueues[key].push(signal.candidate);
        }
      }
    } catch (e) {}
  },

  sendFastMove(state) {
    if (this.mode !== 'online' || !this.roomCode || !state) return;
    this.p2pSeq += 1;
    const payload = { ...state, _p2pSeq: this.p2pSeq };
    const openChannels = Object.values(this.dataChannels).filter((dc) => dc && dc.readyState === 'open');
    const isCritical = state.type === 'hit' || state.type === 'shoot' || state.type === 'drop' || state.type === 'fire' || state.type === 'throw' || state.type === 'round_reset' || typeof state.forfeitSlot === 'number';
    if (openChannels.length > 0 && !isCritical) {
      const raw = JSON.stringify(payload);
      openChannels.forEach((dc) => { try { dc.send(raw); } catch (e) {} });
      return;
    }
    socket.emit('game_move', { code: this.roomCode, state: payload });
  },
  stopFastP2P() {
    this.p2pStarted = false;
    Object.keys(this.dataChannels).forEach((k) => { try { this.dataChannels[k].close(); } catch (e) {} });
    Object.keys(this.gamePeers).forEach((k) => { try { this.gamePeers[k].close(); } catch (e) {} });
    this.dataChannels = {};
    this.gamePeers = {};
    this.iceQueues = {};
  },
  startOnlineMatchTimer(mins) {
    clearInterval(this.roomTimerIv);
    if (!mins || mins <= 0) return;
    let secLeft = mins * 60;
    const badge = document.getElementById('arenaModeBadge');
    this.roomTimerIv = setInterval(() => {
      if (window.isGamePaused) return;
      secLeft--;
      const m = String(Math.floor(secLeft / 60)).padStart(2, '0');
      const s = String(secLeft % 60).padStart(2, '0');
      if (badge) badge.innerText = 'Room #' + this.roomCode + ' • ⏱️ ' + m + ':' + s + ' (P' + (this.mySlot + 1) + ')';
      if (secLeft <= 0) {
        clearInterval(this.roomTimerIv);
        const s1 = this.lastScores.at(0) || 0, s2 = this.lastScores.at(1) || 0;
        const winLabel = s1 >= s2 ? 'P1 (Time Up Winner!)' : 'P2 (Time Up Winner!)';
        this.toast('⏰ সময় শেষ! সর্বোচ্চ স্কোরে ' + winLabel + ' জয়ী!');
        if (this.activeGame && this.activeGame.destroy) this.activeGame.destroy();
        SFX.win();
        if ((s1 >= s2 && this.mySlot === 0) || (s2 > s1 && this.mySlot === 1)) {
          this.saveData.wins += 1; this.persistSaveData(); this.updateProfileUI();
          socket.emit('claim_win', { playerId: this.saveData.id, code: this.roomCode });
        }
      }
    }, 1000);
  },
  applyLiveConfig(cfg) {
    const noticeBar = document.getElementById('noticeBar');
    if (cfg.notice) { noticeBar.classList.remove('hidden'); document.getElementById('noticeText').innerText = cfg.notice; }
    else noticeBar.classList.add('hidden');
    if (cfg.bkash) document.getElementById('bkashNum').innerText = cfg.bkash;
    if (cfg.nagad) document.getElementById('nagadNum').innerText = cfg.nagad;
    if (cfg.rocket) document.getElementById('rocketNum').innerText = cfg.rocket;
    if (cfg.promo1Name) document.getElementById('promo1Title').innerText = cfg.promo1Name;
    if (cfg.promo1Url) document.getElementById('promo1Link').href = cfg.promo1Url;
    if (cfg.promo2Name) document.getElementById('promo2Title').innerText = cfg.promo2Name;
    if (cfg.promo2Url) document.getElementById('promo2Link').href = cfg.promo2Url;
    if (cfg.whatsappUrl) {
      const f = document.getElementById('waFooterLink'), m = document.getElementById('waModalLink');
      if (f) f.href = cfg.whatsappUrl; if (m) m.href = cfg.whatsappUrl;
    }
    if (cfg.whatsappDisplay) {
      document.getElementById('waNumberText').innerText = cfg.whatsappDisplay;
      document.getElementById('waModalText').innerText = cfg.whatsappDisplay;
    }
    if (cfg.telegramUrl) {
      const tf = document.getElementById('tgFooterLink'), tm = document.getElementById('tgModalLink');
      if (tf) tf.href = cfg.telegramUrl; if (tm) tm.href = cfg.telegramUrl;
    }
    this.renderLobbyGrid();
  },
  updateProfileUI() {
    document.getElementById('coinDisplay').innerText = this.saveData.coins;
    document.getElementById('playerNameDisplay').innerText = this.saveData.name;
    document.getElementById('playerIdDisplay').innerText = this.saveData.id;
    document.getElementById('winDisplay').innerText = this.saveData.wins;
  },

  editName() {
    SFX.click();
    const body =
      '<input id="caNewNameInp" type="text" maxlength="16" value="' + this.saveData.name + '" style="width:100%; padding:11px; border-radius:12px; border:1.5px solid #f59e0b; background:#04130f; color:#fff; font-size:15px; font-weight:800; text-align:center; margin-bottom:10px; outline:none;">' +
      '<button onclick="Core.saveNewName()" style="width:100%; padding:12px; border:none; border-radius:12px; background:linear-gradient(135deg,#10b981,#047857); color:#fff; font-size:14px; font-weight:900; cursor:pointer;">✅ নাম সেভ করুন</button>';
    this.showRoyalPopup('✏️ প্রোফাইল নাম পরিবর্তন', 'আপনার গেমার নাম লিখুন (সর্বোচ্চ ১৬ অক্ষর)', body);
  },
  saveNewName() {
    const inp = document.getElementById('caNewNameInp');
    const n = inp ? inp.value.trim() : '';
    if (n) {
      this.saveData.name = n; this.persistSaveData(); this.updateProfileUI();
      socket.emit('update_profile', { playerId: this.saveData.id, name: this.saveData.name });
      this.toast('✅ নাম পরিবর্তন হয়েছে: ' + n);
    }
    this.closeRoyalPopup();
  },
  toggleMute() {
    SFX.muted = !SFX.muted; this.saveData.muted = SFX.muted; this.persistSaveData();
    document.getElementById('muteBtn').innerText = SFX.muted ? '🔇' : '🔊';
    if (!SFX.muted) SFX.click();
  },
  openModal(id) { SFX.click(); document.getElementById(id).classList.remove('hidden'); },
  closeModal(id) { SFX.click(); document.getElementById(id).classList.add('hidden'); },
  toast(msg) {
    const finalMsg = (typeof window.cgTr === 'function' && (localStorage.getItem('cg_lang') || 'en') === 'en') ? window.cgTr(msg) : msg;
    const box = document.getElementById('toastBox'); box.innerText = finalMsg; box.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => box.classList.add('hidden'), 3200);
  },
  copyNum(elemId) {
    SFX.click(); const txt = document.getElementById(elemId).innerText;
    navigator.clipboard.writeText(txt).then(() => this.toast('📋 কপি হয়েছে: ' + txt));
  },
  selectPkg(el) {
    SFX.click(); document.querySelectorAll('.pkg-card').forEach((c) => c.classList.remove('active'));
    el.classList.add('active');
    this.selectedPkg = { coins: Number(el.dataset.coins), price: Number(el.dataset.price) };
  },
  async submitOrder() {
    SFX.click();
    const method = document.getElementById('payMethodSelect').value;
    const senderNumber = document.getElementById('senderNumInput').value.trim();
    const trxId = document.getElementById('trxIdInput').value.trim();
    if (senderNumber.length < 11 || trxId.length < 5) return this.toast('⚠️ সঠিক প্রেরক নম্বর ও TrxID দিন!');
    try {
      const res = await fetch('/api/order', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: this.saveData.id, playerName: this.saveData.name, coins: this.selectedPkg.coins, price: this.selectedPkg.price, method, senderNumber, trxId })
      });
      const data = await res.json(); this.toast(data.message);
      if (data.ok) {
        document.getElementById('senderNumInput').value = ''; document.getElementById('trxIdInput').value = '';
        this.closeModal('storeModal');
      }
    } catch (e) { this.toast('❌ অফলাইনে অর্ডার করা যাবে না!'); }
  },
  claimDailyBonus() {
    SFX.click();
    if (!navigator.onLine) return this.toast('⚠️ ডেইলি বোনাস নিতে ইন্টারনেট সংযোগ প্রয়োজন!');
    socket.emit('claim_daily_bonus', { playerId: this.saveData.id });
  },
    async openLeaderboard() {
    SFX.click();
    this.showRoyalPopup('🏆 Top 10 Champions', 'Chatga Adda Global Leaderboard', '<div style="padding:15px; color:#fde047;">⏳ Loading rankings...</div>');
    try {
      const res = await fetch('/api/leaderboard');
      const list = await res.json();
      const rows = (Array.isArray(list) && list.length) ? list.map((p) => {
        const medal = p.rank === 1 ? '🥇' : (p.rank === 2 ? '🥈' : (p.rank === 3 ? '🥉' : ('#' + p.rank)));
        return '<div style="display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.07); padding:8px 10px; border-radius:10px; margin-bottom:6px; font-size:12.5px;">' +
          '<span style="font-weight:900; color:#fde047;">' + medal + ' ' + p.name + '</span>' +
          '<span style="color:#6ee7b7; font-weight:800;">🏆 ' + p.wins + ' | 🪙 ' + p.coins + '</span>' +
        '</div>';
      }).join('') : '<div style="color:#94a3b8; font-size:12px;">No players ranked yet!</div>';
      this.showRoyalPopup('🏆 Top 10 Champions', 'Chatga Adda Global Leaderboard', '<div style="max-height:260px; overflow-y:auto;">' + rows + '</div>');
    } catch (e) {
      this.showRoyalPopup('🏆 Top 10 Champions', 'Offline Mode', '<div style="color:#fca5a5; font-size:12px;">Connect to internet to view live rankings!</div>');
    }
  },
  renderLobbyGrid() {
    const grid = document.getElementById('gamesGrid');
    const qInp = document.getElementById('gameSearchInp');
    const q = qInp ? qInp.value.trim().toLowerCase() : '';
    const order = Array.isArray(this.config.gameOrder) ? this.config.gameOrder : [];
    const filtered = GAMES_LIST.filter((g) => !q || g.name.toLowerCase().includes(q) || g.sub.toLowerCase().includes(q));
    const sorted = filtered.slice().sort((a, b) => {
      const ia = order.indexOf(a.id), ib = order.indexOf(b.id);
      if (ia === -1 && ib === -1) return 0; if (ia === -1) return 1; if (ib === -1) return -1; return ia - ib;
    });
    grid.innerHTML = sorted.length ? sorted.map((g) =>
      '<div class="game-card" onclick="Core.openGameMode(\'' + g.id + '\')">' +
      '<span class="game-badge">' + g.badge + '</span>' +
      '<span class="game-icon">' + g.icon + '</span>' +
      '<div class="game-name">' + g.name + '</div>' +
      '<div class="game-sub">' + g.sub + '</div>' +
      '</div>'
    ).join('') : '<div style="grid-column:1/-1; text-align:center; padding:20px; color:#94a3b8;">😔 কোনো গেম পাওয়া যায়নি!</div>';
  },
  openGameMode(gameId) {
    SFX.click(); this.selectedGameId = gameId;
    const g = GAMES_LIST.find((x) => x.id === gameId);
    document.getElementById('modeGameName').innerText = g.icon + ' ' + g.name;
    this.openModal('modeModal');
  },
  launchSelected(modeType) {
    SFX.click();
    if (modeType === 'online_create') {
      if (!navigator.onLine) return this.toast('⚠️ অনলাইন রুম তৈরি করতে ইন্টারনেট প্রয়োজন!');
      const soloGames = new Array('bounce', 'spaceimpact', 'brick', 'colorswitch', 'stack');
      if (soloGames.includes(this.selectedGameId)) return this.toast('🎮 এটি একক প্লেয়ার (Solo) গেম! ফ্রি অফলাইন মোডে খেলুন।');
      if (this.saveData.coins < 50) return this.toast('⚠️ অনলাইন ম্যাচ খেলতে ৫০ কয়েন প্রয়োজন!');
      this.closeModal('modeModal'); this.openOnlineRoomSetup(); return;
    }
    this.mode = modeType; this.roomCode = ''; this.mySlot = 0; this.roomStarted = true;
    this.closeModal('modeModal'); this.startArena(this.selectedGameId);
  },
  joinRoomSubmit() {
    SFX.click();
    if (!navigator.onLine) return this.toast('⚠️ অনলাইন রুমে জয়েন করতে ইন্টারনেট প্রয়োজন!');
    if (this.saveData.coins < 50) return this.toast('⚠️ অনলাইন ম্যাচে জয়েন করতে ৫০ কয়েন প্রয়োজন!');
    const code = document.getElementById('roomCodeInput').value.trim();
    if (code.length !== 4) return this.toast('⚠️ ৪ ডিজিটের রুম কোড দিন!');
    this.mySlot = 1;
    socket.emit('join_room', { playerId: this.saveData.id, playerName: this.saveData.name, code });
  },

  pauseGame() {
    SFX.click(); window.isGamePaused = true;
    const gMeta = GAMES_LIST.find((x) => x.id === this.selectedGameId);
    const isOnline = this.mode === 'online';
    document.getElementById('pauseTitle').innerText = isOnline ? '⏸ Online Match Paused (সর্বোচ্চ ২ মিনিট)' : ('⏸ ' + (gMeta ? gMeta.name : 'Game') + ' — Paused');
    const lvlBtn = document.getElementById('openLvlGridBtn'), lvlGrid = document.getElementById('levelSelectGrid');
    lvlGrid.classList.add('hidden');
    if (!isOnline && gMeta && gMeta.maxLvl > 0) lvlBtn.classList.remove('hidden'); else lvlBtn.classList.add('hidden');
    const restartBtn = document.querySelector('#pauseModal button[onclick*="restartCurrentGame"]');
    if (restartBtn) restartBtn.style.display = isOnline ? 'none' : 'block';
    document.getElementById('pauseModal').classList.remove('hidden');
    if (isOnline && this.roomCode) {
      socket.emit('room_pause', { code: this.roomCode, paused: true, byName: this.saveData.name });
      clearTimeout(this.onlinePauseTimer);
      this.onlinePauseTimer = setTimeout(() => {
        window.isGamePaused = false; window.onlineAutoBot = true;
        document.getElementById('pauseModal').classList.add('hidden');
        this.toast('🤖 ২ মিনিট শেষ! অটো-বট চালু হয়ে খেলছে');
      }, 120000);
    }
  },
  resumeGame() {
    SFX.click(); window.isGamePaused = false; window.onlineAutoBot = false;
    clearTimeout(this.onlinePauseTimer);
    document.getElementById('pauseModal').classList.add('hidden');
    if (this.mode === 'online' && this.roomCode) {
      socket.emit('room_pause', { code: this.roomCode, paused: false, byName: this.saveData.name });
    }
  },
  restartCurrentGame() {
    SFX.click();
    if (this.mode === 'online') return this.resumeGame();
    window.isGamePaused = false;
    document.getElementById('pauseModal').classList.add('hidden');
    this.startArena(this.selectedGameId);
  },
  confirmExit() {
    SFX.click();
    this.cancelWaitingRoom();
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
    this.lastScores = new Array(Number(p1Score) || 0, Number(p2Score) || 0);
    const nextTxt = customText || ('P1: ' + p1Score + ' | P2: ' + p2Score);
    if (this._lastScoreTxt === nextTxt) return;
    this._lastScoreTxt = nextTxt;
    const pill = document.getElementById('arenaScorePill');
    if (pill) pill.innerText = nextTxt;
  },
  startArena(gameId, startLevel = 1) {
    document.body.classList.add('in-arena');
    window.isGamePaused = false;
    this._lastScoreTxt = '';
    this._lastTurnTxt = '';
    this._lastTurnCol = '';
    clearInterval(this.roomTimerIv);
    if (this.activeGame && this.activeGame.destroy) this.activeGame.destroy();
    document.getElementById('lobbyView').classList.add('hidden');
    document.getElementById('noticeBar').classList.add('hidden');
    document.querySelector('.top-header').classList.add('hidden');
    const supBtn = document.querySelector('.floating-support');
    if (supBtn) supBtn.classList.add('hidden');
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
          if (this._lastTurnTxt === label && this._lastTurnCol === color) return;
          this._lastTurnTxt = label;
          this._lastTurnCol = color;
          const pill = document.getElementById('arenaTurnPill');
          if (pill) {
            pill.innerText = label;
            pill.style.background = color;
          }
        },
        syncMove: (state) => this.sendFastMove(state),
        onWin: (winnerLabel) => {
          clearInterval(this.roomTimerIv);
          SFX.win();
          this.saveData.wins += 1;
          this.toast('🏆 অভিনন্দন! ' + winnerLabel + ' জয়ী হয়েছে!');
          if (navigator.onLine && socket && socket.connected) {
            socket.emit('claim_win', {
              playerId: this.saveData.id,
              name: this.saveData.name,
              code: this.mode === 'online' ? this.roomCode : ''
            });
          } else {
            this.saveData.pendingWins = (this.saveData.pendingWins || 0) + 1;
          }
          this.persistSaveData();
          this.updateProfileUI();
        }
      });
    }
  },
  exitToLobby() {
    document.body.classList.remove('in-arena');
    SFX.click();
    window.isGamePaused = false;
    window.onlineAutoBot = false;
    clearInterval(this.roomTimerIv);
    clearTimeout(this.onlinePauseTimer);
    this.hideOnlineCommsBar();
    this.stopFastP2P();
    this.hideWaitingOverlay();
    document.getElementById('pauseModal').classList.add('hidden');
    if (this.activeGame && this.activeGame.destroy) this.activeGame.destroy();
    this.activeGame = null;
    document.getElementById('arenaView').classList.add('hidden');
    document.getElementById('lobbyView').classList.remove('hidden');
    if (this.config && this.config.notice) document.getElementById('noticeBar').classList.remove('hidden');
    document.querySelector('.top-header').classList.remove('hidden');
    const supBtn = document.querySelector('.floating-support');
    if (supBtn && Date.now() >= Number(localStorage.getItem('ca_sup_hide_until') || 0)) {
      supBtn.classList.remove('hidden');
    }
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
    if (Date.now() < hideUntil) supBtn.style.display = 'none';
    supBtn.style.touchAction = 'none';
    const closeBadge = document.createElement('span');
    closeBadge.innerText = '✕';
    closeBadge.title = '২ মিনিটের জন্য বন্ধ করুন';
    closeBadge.style.cssText = 'position:absolute; top:-6px; right:-6px; width:20px; height:20px; border-radius:50%; background:#0f172a; color:#fde047; border:1.5px solid #fde047; font-size:11px; font-weight:900; display:flex; align-items:center; justify-content:center; cursor:pointer; z-index:70;';
    closeBadge.onclick = (e) => {
      e.stopPropagation();
      localStorage.setItem('ca_sup_hide_until', String(Date.now() + 2 * 60 * 1000));
      supBtn.style.display = 'none';
      Core.toast('🔕 সাপোর্ট বাটন ২ মিনিটের জন্য বন্ধ করা হয়েছে');
      setTimeout(() => {
        if (!document.body.classList.contains('in-arena')) supBtn.style.display = 'flex';
      }, 2 * 60 * 1000);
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
    supBtn.addEventListener('touchend', () => setTimeout(() => { dragging = false; }, 120));
    const origClick = supBtn.onclick;
    supBtn.onclick = (e) => { if (!dragging && origClick) origClick.call(supBtn, e); };
  }
});

