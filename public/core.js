const socket = io();

// 1. Web Audio API Built-in Sound Synthesizer (Zero external audio files)
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('ca_muted') === '1';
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
    [523, 659, 784, 1046].forEach((f, idx) => {
      setTimeout(() => this.playTone(f, 'triangle', 0.22, 0.26), idx * 120);
    });
  }
}

const SFX = new SoundEngine();

// 2. 10-in-1 Games Registry
const GAMES_LIST = [
  { id: 'ludo', name: 'Ludo Star', sub: '2.5D Board & 3D Dice', icon: '🎲', badge: '2.5D Classic' },
  { id: 'snake', name: 'Nokia Classic Snake', sub: '#9BBC0F Retro LCD', icon: '🐍', badge: 'Retro LCD' },
  { id: 'hockey', name: 'Neon Air Hockey', sub: 'Split-Screen Physics', icon: '🏒', badge: '2 Player' },
  { id: 'carrom', name: 'Carrom Mini', sub: 'Striker & Red Queen', icon: '🎯', badge: '2.5D Board' },
  { id: 'tank', name: 'Tank Battle', sub: 'Maze & Ricochet Bullets', icon: '🚜', badge: 'Action 2P' },
  { id: 'pong', name: 'Ping Pong Battle', sub: 'Fast Neon Rally', icon: '🏓', badge: 'Arcade 2P' },
  { id: 'penalty', name: 'Penalty Shootout', sub: 'Striker vs Keeper', icon: '⚽', badge: 'Sports 2P' },
  { id: 'dots', name: 'Dots & Boxes', sub: 'Claim Glowing Boxes', icon: '🟦', badge: 'Brain 2P' },
  { id: 'tictactoe', name: 'Tic-Tac-Toe Neon', sub: '3x3 Glowing Grid', icon: '❌', badge: 'Quick 2P' },
  { id: 'sumo', name: 'Sumo Tap Battle', sub: 'Rapid Tap Ring Push', icon: '🤼', badge: 'Party 2P' }
];

// 3. Core State & Manager
const Core = {
  player: { id: '', name: 'Chittagong Star', coins: 500, wins: 0 },
  config: {},
  selectedGameId: 'ludo',
  selectedPkg: { coins: 1000, price: 50 },
  activeGame: null,
  mode: 'offline_p2',
  roomCode: '',
  mySlot: 0,
  particles: [],

  init() {
    let savedId = localStorage.getItem('ca_player_id');
    if (!savedId) {
      savedId = 'CTG-' + Math.floor(1000 + Math.random() * 9000);
      localStorage.setItem('ca_player_id', savedId);
    }
    const savedName = localStorage.getItem('ca_player_name') || 'Chittagong Star';
    this.player.id = savedId;
    this.player.name = savedName;

    document.getElementById('muteBtn').innerText = SFX.muted ? '🔇' : '🔊';
    this.renderLobbyGrid();
    this.updateProfileUI();

    socket.emit('register_player', { playerId: this.player.id, name: this.player.name });
    this.bindSocketEvents();
  },

  bindSocketEvents() {
    socket.on('player_sync', (p) => {
      this.player = p;
      this.updateProfileUI();
    });

    socket.on('online_count', (cnt) => {
      document.getElementById('onlineBadge').innerText = `🟢 ${cnt} Online`;
    });

    socket.on('config_update', (cfg) => {
      this.config = cfg;
      this.applyLiveConfig(cfg);
    });

    socket.on('coins_approved', ({ coins }) => {
      SFX.coin();
      this.toast(`🎉 অভিনন্দন! +${coins} Coins আপনার অ্যাকাউন্টে যোগ হয়েছে!`);
    });

    socket.on('room_error', (msg) => {
      this.toast(`⚠️ ${msg}`);
    });

    socket.on('room_created', ({ code, slot }) => {
      this.mode = 'online';
      this.roomCode = code;
      this.mySlot = slot;
      this.closeModal('modeModal');
      this.toast(`🌐 রুম কোড: ${code} — বন্ধুকে শেয়ার করুন!`);
      this.startArena(this.selectedGameId);
    });

    socket.on('room_joined', ({ code, gameId, slot, state }) => {
      this.selectedGameId = gameId;
      this.mode = 'online';
      this.roomCode = code;
      if (this.roomCode !== code || this.mySlot === undefined) {
        this.mySlot = slot;
      }
      this.closeModal('joinRoomModal');
      if (document.getElementById('arenaView').classList.contains('hidden')) {
        this.startArena(gameId);
      }
      if (state && this.activeGame && this.activeGame.onRemoteState) {
        this.activeGame.onRemoteState(state);
      }
      this.toast(`✅ রুম #${code}-এ প্লেয়ার সংযুক্ত হয়েছে!`);
    });

    socket.on('remote_move', (state) => {
      if (this.activeGame && this.activeGame.onRemoteState) {
        this.activeGame.onRemoteState(state);
      }
    });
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

    if (cfg.whatsapp) {
      const cleanWa = String(cfg.whatsapp).replace(/[^0-9]/g, '');
      const waFull = cleanWa.startsWith('88') ? cleanWa : '88' + cleanWa;
      const finalWaUrl = 'https://wa.me' + waFull;

      document.getElementById('waNumberText').innerText = cfg.whatsapp;
      document.getElementById('waModalText').innerText = cfg.whatsapp;
      
      const footerEl = document.getElementById('waFooterLink');
      const modalEl = document.getElementById('waModalLink');
      if (footerEl) footerEl.setAttribute('href', finalWaUrl);
      if (modalEl) modalEl.setAttribute('href', finalWaUrl);
    }

    if (cfg.telegramUrl) {
      const tgFooter = document.getElementById('tgFooterLink');
      const tgModal = document.getElementById('tgModalLink');
      if (tgFooter) tgFooter.setAttribute('href', cfg.telegramUrl);
      if (tgModal) tgModal.setAttribute('href', cfg.telegramUrl);
    }
  },

  updateProfileUI() {
    document.getElementById('coinDisplay').innerText = this.player.coins;
    document.getElementById('playerNameDisplay').innerText = this.player.name;
    document.getElementById('playerIdDisplay').innerText = this.player.id;
    document.getElementById('winDisplay').innerText = this.player.wins;
  },

  editName() {
    SFX.click();
    const n = prompt('আপনার নতুন নাম লিখুন:', this.player.name);
    if (n && n.trim()) {
      this.player.name = n.trim();
      localStorage.setItem('ca_player_name', this.player.name);
      this.updateProfileUI();
      socket.emit('update_profile', { playerId: this.player.id, name: this.player.name });
    }
  },

  toggleMute() {
    SFX.muted = !SFX.muted;
    localStorage.setItem('ca_muted', SFX.muted ? '1' : '0');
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
    this._toastTimer = setTimeout(() => box.classList.add('hidden'), 3200);
  },

  copyNum(elemId) {
    SFX.click();
    const txt = document.getElementById(elemId).innerText;
    navigator.clipboard.writeText(txt).then(() => {
      this.toast(`📋 কপি হয়েছে: ${txt}`);
    });
  },

  selectPkg(el) {
    SFX.click();
    document.querySelectorAll('.pkg-card').forEach((c) => c.classList.remove('active'));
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
          playerId: this.player.id,
          playerName: this.player.name,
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
      this.toast('❌ সার্ভার সংযোগে সমস্যা হয়েছে!');
    }
  },

  renderLobbyGrid() {
    const grid = document.getElementById('gamesGrid');
    grid.innerHTML = GAMES_LIST.map((g) => `
      <div class="game-card" onclick="Core.openGameMode('${g.id}')">
        <span class="game-badge">${g.badge}</span>
        <span class="game-icon">${g.icon}</span>
        <div class="game-name">${g.name}</div>
        <div class="game-sub">${g.sub}</div>
      </div>
    `).join('');
  },

  openGameMode(gameId) {
    SFX.click();
    this.selectedGameId = gameId;
    const g = GAMES_LIST.find((x) => x.id === gameId);
    document.getElementById('modeGameName').innerText = `${g.icon} ${g.name}`;
    this.openModal('modeModal');
  },

  launchSelected(modeType) {
    SFX.click();
    if (modeType === 'online_create') {
      this.mySlot = 0;
      socket.emit('create_room', {
        playerId: this.player.id,
        playerName: this.player.name,
        gameId: this.selectedGameId
      });
      return;
    }
    this.mode = modeType;
    this.roomCode = '';
    this.mySlot = 0;
    this.closeModal('modeModal');
    this.startArena(this.selectedGameId);
  },

  joinRoomSubmit() {
    SFX.click();
    const code = document.getElementById('roomCodeInput').value.trim();
    if (code.length !== 4) return this.toast('⚠️ ৪ ডিজিটের রুম কোড দিন!');
    this.mySlot = 1;
    socket.emit('join_room', {
      playerId: this.player.id,
      playerName: this.player.name,
      code
    });
  },
  startArena(gameId) {
    if (this.activeGame && this.activeGame.destroy) {
      this.activeGame.destroy();
    }
    document.getElementById('lobbyView').classList.add('hidden');
    document.getElementById('arenaView').classList.remove('hidden');

    const gMeta = GAMES_LIST.find((x) => x.id === gameId);
    document.getElementById('arenaGameTitle').innerText = `${gMeta.icon} ${gMeta.name}`;
    document.getElementById('arenaModeBadge').innerText =
      this.mode === 'online'
        ? `Online Room #${this.roomCode} (You: P${this.mySlot + 1})`
        : this.mode === 'offline_bot'
        ? 'Offline vs Smart Bot'
        : 'Offline Pass & Play (2P)';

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
          this.toast(`🏆 অভিনন্দন! ${winnerLabel} জয়ী হয়েছে!`);
          if (this.mode !== 'online' || winnerLabel.includes(`P${this.mySlot + 1}`)) {
            socket.emit('claim_win', { playerId: this.player.id, code: this.roomCode });
          }
        }
      });
    }
  },

  exitToLobby() {
    SFX.click();
    if (this.activeGame && this.activeGame.destroy) {
      this.activeGame.destroy();
    }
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
      const p = list[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.035;
      if (p.life <= 0) {
        list.splice(i, 1);
        continue;
      }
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
