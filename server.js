const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const { Server } = require('socket.io');
const TelegramBot = require('node-telegram-bot-api');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
  transports: ['polling', 'websocket'],
  pingInterval: 10000,
  pingTimeout: 8000
});

app.set('trust proxy', true);
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const PORT = process.env.PORT || 3000;
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const ADMIN_ID = String(process.env.ADMIN_CHAT_ID || '7086003511');
const DATA_FILE = path.join(__dirname, 'data.json');
const TURSO_URL = (process.env.TURSO_DATABASE_URL || '').trim();
const TURSO_TOKEN = (process.env.TURSO_AUTH_TOKEN || '').trim();
const USE_TURSO = Boolean(TURSO_URL && TURSO_TOKEN);

const defaultConfig = {
  bkash: '01609471814',
  nagad: '01607518848',
  rocket: '016075188487',
  promo1Name: 'ShykatMart.com',
  promo1Url: 'https://shykatmart.com',
  promo2Name: 'DiamondShopBD.com',
  promo2Url: 'https://diamondshopbd.com',
  whatsappUrl: 'https://wa.me/8801871682222',
  whatsappDisplay: '01871682222',
  telegramUrl: 'https://t.me/ShykatAllinOneBot',
  notice: '🎮 স্বাগতম Chatga Adda-তে! ৪০টি প্রিমিয়াম গেম খেলুন ফ্রি অফলাইন ও অনলাইনে! 🎁 প্রতিদিন ফ্রি কয়েন বোনাস নিন!',
  gameOrder: [],
  maintMode: false
};

let siteConfig = { ...defaultConfig };
const players = new Map();
const onlineSockets = new Map();
const rooms = new Map();
const orders = new Map();
let orderSeq = 1001;
let totalApprovedOrders = 0;

async function tursoExec(sql, args = []) {
  if (!USE_TURSO) return null;
  const httpUrl = TURSO_URL.replace('libsql://', 'https://').replace(/\/$/, '') + '/v2/pipeline';
  const encodedArgs = args.map((v) => {
    if (v === null || v === undefined) return { type: 'null' };
    if (typeof v === 'number') return Number.isInteger(v) ? { type: 'integer', value: String(v) } : { type: 'float', value: v };
    return { type: 'text', value: String(v) };
  });
  const res = await fetch(httpUrl, {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + TURSO_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify({ requests: [{ type: 'execute', stmt: { sql, args: encodedArgs } }, { type: 'close' }] })
  });
  return res.json();
}

async function initTursoAndLoad() {
  try {
    if (USE_TURSO) {
      await tursoExec('CREATE TABLE IF NOT EXISTS kv_store (k TEXT PRIMARY KEY, v TEXT)');
      const data = await tursoExec('SELECT v FROM kv_store WHERE k = ?', ['main_state']);
      const rows = data?.results?.[0]?.response?.result?.rows || [];
      if (rows.length > 0 && rows[0][0]?.value) {
        const raw = JSON.parse(rows[0][0].value);
        if (raw.siteConfig) siteConfig = { ...defaultConfig, ...raw.siteConfig };
        if (Array.isArray(raw.players)) raw.players.forEach((p) => players.set(p.id, p));
        if (Array.isArray(raw.orders)) raw.orders.forEach((o) => orders.set(o.id, o));
        if (raw.orderSeq) orderSeq = raw.orderSeq;
        if (raw.totalApprovedOrders) totalApprovedOrders = raw.totalApprovedOrders;
        console.log('Loaded Chatga Adda from Turso Cloud:', players.size, 'players');
        return;
      }
    }
    if (fs.existsSync(DATA_FILE)) {
      const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
      if (raw.siteConfig) siteConfig = { ...defaultConfig, ...raw.siteConfig };
      if (Array.isArray(raw.players)) raw.players.forEach((p) => players.set(p.id, p));
      if (Array.isArray(raw.orders)) raw.orders.forEach((o) => orders.set(o.id, o));
      if (raw.orderSeq) orderSeq = raw.orderSeq;
      if (raw.totalApprovedOrders) totalApprovedOrders = raw.totalApprovedOrders;
    }
  } catch (e) {
    console.error('Data load error:', e.message);
  }
}

let _saveTimer = null;
function saveDataToDisk() {
  const payloadObj = {
    siteConfig,
    players: Array.from(players.values()),
    orders: Array.from(orders.values()).slice(-200),
    orderSeq,
    totalApprovedOrders
  };
  const jsonStr = JSON.stringify(payloadObj);
  try { fs.writeFileSync(DATA_FILE, jsonStr, 'utf8'); } catch (e) {}
  if (USE_TURSO) {
    clearTimeout(_saveTimer);
    _saveTimer = setTimeout(() => {
      tursoExec('INSERT OR REPLACE INTO kv_store (k, v) VALUES (?, ?)', ['main_state', jsonStr]).catch((e) => console.error('Turso save err:', e.message));
    }, 600);
  }
}

initTursoAndLoad();
let bot = null;
if (BOT_TOKEN) {
  bot = new TelegramBot(BOT_TOKEN, { polling: true });
  bot.on('polling_error', (err) => console.error('TG Polling Error:', err.message));
}

function sendAutoBackupToTelegram(reason) {
  saveDataToDisk();
  if (!bot || !ADMIN_ID || !fs.existsSync(DATA_FILE)) return;
  bot.sendDocument(ADMIN_ID, DATA_FILE, {
    caption: '💾 Chatga Adda Cloud Backup\n📌 কারণ: ' + reason + '\n👥 মোট প্লেয়ার: ' + players.size + ' জন'
  }).catch(() => {});
}
function getOrCreatePlayer(playerId, name, clientCoins = null, clientWins = null) {
  if (!players.has(playerId)) {
    const safeCoins = (typeof clientCoins === 'number' && clientCoins >= 0 && clientCoins <= 500) ? clientCoins : 500;
    const safeWins = (typeof clientWins === 'number' && clientWins >= 0 && clientWins <= 100) ? clientWins : 0;
    players.set(playerId, {
      id: playerId,
      name: name || playerId,
      coins: safeCoins,
      wins: safeWins,
      lastBonusDate: ''
    });
    saveDataToDisk();
  } else {
    const p = players.get(playerId);
    if (name) p.name = name;
    saveDataToDisk();
  }
  return players.get(playerId);
}

function awardRoomVictory(room, winnerPlayerId, reasonText) {
  if (!room || room.rewarded || !room.started) return;
  room.rewarded = true;
  const totalPool = room.entryFee * room.players.length;
  const winnerObj = room.players.find((pl) => pl.id === winnerPlayerId);
  const winnerName = winnerObj ? winnerObj.name : 'Opponent';

  if (room.teamMode && room.players.length === 4 && winnerObj) {
    const winTeam = winnerObj.slot % 2;
    const share = Math.floor(totalPool / 2);
    room.players.forEach((pl) => {
      if (pl.slot % 2 === winTeam && players.has(pl.id)) {
        const member = players.get(pl.id);
        member.coins += share;
        member.wins += 1;
        io.to(pl.socketId).emit('player_sync', member);
      }
    });
  } else if (players.has(winnerPlayerId)) {
    const p = players.get(winnerPlayerId);
    p.coins += totalPool;
    p.wins += 1;
    io.to(winnerObj ? winnerObj.socketId : onlineSockets.get(winnerPlayerId)).emit('player_sync', p);
  }

  saveDataToDisk();
  io.to(room.code).emit('room_force_win', {
    winnerId: winnerPlayerId,
    winnerName,
    coinsWon: totalPool,
    reason: reasonText || 'ম্যাচ সমাপ্ত!'
  });
  rooms.delete(room.code);
}

app.get('/ping', (req, res) => res.status(200).send('pong'));
app.get('/privacy', (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Privacy Policy - Chatga Adda</title>
  <style>
    body { font-family: sans-serif; max-width: 720px; margin: 30px auto; padding: 0 16px; line-height: 1.7; color: #1e293b; }
    h1 { color: #064e3b; }
  </style>
</head>
<body>
  <h1>Privacy Policy — Chatga Adda (চাটগাঁ আড্ডা)</h1>
  <p><strong>Effective Date:</strong> December 2026</p>
  <p>Chatga Adda is an offline and online multiplayer mini-games hub. We store your player nickname, coin balance, and game progress locally on your device and on our secure server to enable multiplayer gameplay.</p>
  <p><strong>Microphone Permission:</strong> Audio permission is requested strictly when you manually turn on the live voice chat during an online multiplayer match. Audio is streamed peer-to-peer and is never recorded or stored.</p>
  <p><strong>Data Security:</strong> We do not sell, rent, or share any personal data with third parties.</p>
  <p><strong>Account & Data Deletion:</strong> Players can request account or data deletion anytime by emailing us with their Player ID (e.g., CTG-0000). We will process and permanently delete your data within 48 hours.</p>
  <p><strong>Contact Us:</strong> For any questions, support, or data deletion requests, contact us at <a href="mailto:ChatgaAddabd@gmail.com">ChatgaAddabd@gmail.com</a> or WhatsApp: <a href="https://wa.me">01871682222</a>.</p>
</body>
</html>`);
});

app.get('/.well-known/assetlinks.json', (req, res) => {
  const sha256Fp = process.env.SHA256_FINGERPRINT || '84:B5:43:31:A2:48:48:80:2B:0F:B7:8F:5C:B8:C1:7F:D3:B7:3A:8F:D2:BF:C3:53:B2:57:61:94:A1:D9:99:68';
  res.json([{
    relation: ['delegate_permission/common.handle_all_urls'],
    target: {
      namespace: 'android_app',
      package_name: 'com.onrender.chatga_adda.twa',
      sha256_cert_fingerprints: [sha256Fp]
    }
  }]);
});
app.get('/api/config', (req, res) => res.json(siteConfig));
app.get('/api/ice-servers', async (req, res) => {
  try {
    const apiKey = process.env.METERED_API_KEY || '4a15d083d471128027c922a0840eaf6e373a';
    const host = ['https://shykat.', 'metered.live', '/api/v1/turn/credentials?apiKey=', apiKey].join('');
    const r = await fetch(host);
    if (r.ok) return res.json(await r.json());
  } catch (e) {}
  res.json([{ urls: 'stun:stun.relay.metered.ca:80' }]);
});

app.get('/api/leaderboard', (req, res) => {
  const top = Array.from(players.values())
    .sort((a, b) => (b.wins - a.wins) || (b.coins - a.coins))
    .slice(0, 10)
    .map((p, idx) => ({ rank: idx + 1, name: p.name, wins: p.wins, coins: p.coins }));
  res.json(top);
});

app.post('/api/order', (req, res) => {
  const { playerId, playerName, coins, price, method, senderNumber, trxId } = req.body;
  if (!playerId || !coins || !method || !senderNumber || !trxId) {
    return res.status(400).json({ ok: false, message: 'সব তথ্য সঠিকভাবে পূরণ করুন!' });
  }
  const cleanTrx = String(trxId).trim().toUpperCase();
  for (const ord of orders.values()) {
    if (ord.trxId === cleanTrx) {
      return res.status(400).json({ ok: false, message: 'এই TrxID ইতিপূর্বে ব্যবহার করা হয়েছে!' });
    }
  }
  getOrCreatePlayer(playerId, playerName);
  const orderId = String(orderSeq++);
  const orderObj = {
    id: orderId,
    playerId,
    playerName: playerName || playerId,
    coins: Number(coins),
    price: Number(price),
    method,
    senderNumber: String(senderNumber).trim(),
    trxId: cleanTrx,
    status: 'Pending',
    createdAt: new Date().toLocaleString('en-BD', { timeZone: 'Asia/Dhaka' })
  };
  orders.set(orderId, orderObj);
  saveDataToDisk();

  if (bot && ADMIN_ID) {
    const msg =
      '💰 নতুন কয়েন পেমেন্ট রিকোয়েস্ট (#' + orderId + ')\n' +
      '━━━━━━━━━━━━━━━━━━━━\n' +
      '👤 প্লেয়ার: ' + orderObj.playerName + ' (' + orderObj.playerId + ')\n' +
      '🪙 প্যাকেজ: ' + orderObj.coins + ' Coins (' + orderObj.price + ' BDT)\n' +
      '💳 মাধ্যম: ' + orderObj.method + '\n' +
      '📱 প্রেরক নম্বর: ' + orderObj.senderNumber + '\n' +
      '🧾 TrxID: ' + orderObj.trxId + '\n' +
      '🕒 সময়: ' + orderObj.createdAt;
    bot.sendMessage(ADMIN_ID, msg, {
      reply_markup: {
        inline_keyboard: [[
          { text: '✅ Approve Coins', callback_data: 'approve_' + orderId },
          { text: '❌ Reject', callback_data: 'reject_' + orderId }
        ]]
      }
    }).catch((e) => console.error('TG Send Error:', e.message));
  }
  res.json({ ok: true, message: 'পেমেন্ট রিকোয়েস্ট পাঠানো হয়েছে! অ্যাডমিন অ্যাপ্রুভ করলেই কয়েন যোগ হয়ে যাবে।' });
});
io.on('connection', (socket) => {
  socket.on('register_player', ({ playerId, name, coins, wins }) => {
    if (!playerId) return;
    const p = getOrCreatePlayer(playerId, name, coins, wins);
    onlineSockets.set(playerId, socket.id);
    socket.playerId = playerId;
    socket.emit('player_sync', p);
    socket.emit('config_update', siteConfig);
    io.emit('online_count', onlineSockets.size);
  });

  socket.on('claim_daily_bonus', ({ playerId }) => {
    if (!playerId || !players.has(playerId)) return;
    const p = players.get(playerId);
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
    if (p.lastBonusDate === today) {
      return socket.emit('room_error', 'আজকের ডেইলি বোনাস ইতিমধ্যে নেওয়া হয়েছে! আগামীকাল আবার আসুন।');
    }
    p.lastBonusDate = today;
    p.coins += 50;
    saveDataToDisk();
    socket.emit('player_sync', p);
    socket.emit('coins_approved', { coins: 50, total: p.coins });
  });

  socket.on('update_profile', ({ playerId, name }) => {
    if (!playerId || !name) return;
    const p = getOrCreatePlayer(playerId, name.trim().slice(0, 16));
    saveDataToDisk();
    socket.emit('player_sync', p);
  });

  socket.on('create_room', ({ playerId, playerName, gameId, maxPlayers, teamMode, durationMin }) => {
    const p = getOrCreatePlayer(playerId, playerName);
    if (p.coins < 50) return socket.emit('room_error', 'অনলাইন ম্যাচ খেলতে কমপক্ষে ৫০ কয়েন লাগবে!');
    p.coins -= 50;
    saveDataToDisk();
    socket.emit('player_sync', p);

    let code;
    do { code = String(Math.floor(1000 + Math.random() * 9000)); } while (rooms.has(code));

    const cap = gameId === 'ludo' ? Math.min(4, Math.max(2, Number(maxPlayers) || 2)) : 2;
    const isTeam = gameId === 'ludo' && cap === 4 && Boolean(teamMode);
    const dur = Number(durationMin) === 0 ? 0 : ([2, 5, 10].includes(Number(durationMin)) ? Number(durationMin) : 2);

    const room = {
      code, gameId, entryFee: 50, maxPlayers: cap, teamMode: isTeam, durationMin: dur,
      started: false, rewarded: false,
      players: [{ id: playerId, name: p.name, slot: 0, socketId: socket.id }],
      state: null
    };
    rooms.set(code, room);
    socket.join(code);
    socket.currentRoom = code;
    socket.emit('room_created', { code, slot: 0, gameId, maxPlayers: cap, teamMode: isTeam, durationMin: dur, players: room.players });
  });

  socket.on('cancel_room', ({ playerId, code }) => {
    const cleanCode = String(code || '').trim();
    const room = rooms.get(cleanCode);
    if (!room) return;
    if (!room.started && !room.rewarded) {
      room.players.forEach((pl) => {
        if (players.has(pl.id)) {
          const member = players.get(pl.id);
          member.coins += room.entryFee;
          io.to(pl.socketId).emit('player_sync', member);
        }
      });
      rooms.delete(cleanCode);
      saveDataToDisk();
    } else if (room.started && !room.rewarded) {
      const survivor = room.players.find((pl) => pl.id !== playerId);
      if (survivor) awardRoomVictory(room, survivor.id, 'প্রতিপক্ষ গেম থেকে বের হয়ে যাওয়ায় আপনি বিজয়ী!');
      else rooms.delete(cleanCode);
    }
  });

  socket.on('join_room', ({ playerId, playerName, code }) => {
    const cleanCode = String(code || '').trim();
    const room = rooms.get(cleanCode);
    if (!room) return socket.emit('room_error', 'ভুল রুম কোড! সঠিক ৪ ডিজিটের কোড দিন।');
    const existing = room.players.find((pl) => pl.id === playerId);
    if (existing) {
      existing.socketId = socket.id;
      socket.join(cleanCode);
      socket.currentRoom = cleanCode;
      return socket.emit('room_joined', {
        code: cleanCode, gameId: room.gameId, slot: existing.slot, maxPlayers: room.maxPlayers,
        teamMode: room.teamMode, durationMin: room.durationMin, started: room.started, players: room.players, state: room.state
      });
    }
    if (room.players.length >= room.maxPlayers) return socket.emit('room_error', 'এই রুমটি ইতিমধ্যে পূর্ণ হয়ে গেছে!');
    const p = getOrCreatePlayer(playerId, playerName);
    if (p.coins < room.entryFee) return socket.emit('room_error', 'ম্যাচে জয়েন করতে ' + room.entryFee + ' কয়েন প্রয়োজন!');
    p.coins -= room.entryFee;
    saveDataToDisk();
    socket.emit('player_sync', p);

    const slot = room.players.length;
    room.players.push({ id: playerId, name: p.name, slot, socketId: socket.id });
    socket.join(cleanCode);
    socket.currentRoom = cleanCode;
    if (room.players.length >= room.maxPlayers) room.started = true;

    io.to(cleanCode).emit('room_joined', {
      code: cleanCode, gameId: room.gameId, slot, maxPlayers: room.maxPlayers,
      teamMode: room.teamMode, durationMin: room.durationMin, started: room.started, players: room.players, state: room.state
    });
  });

  socket.on('game_move', ({ code, state }) => {
    const cleanCode = String(code || '').trim();
    const room = rooms.get(cleanCode);
    if (!room || !room.started || !state || typeof state !== 'object') return;
    room.seq = (room.seq || 0) + 1;
    const stampedState = { ...state, _seq: room.seq, _ts: Date.now() };
    room.state = stampedState;
    socket.to(cleanCode).emit('remote_move', stampedState);
  });

  socket.on('room_pause', ({ code, paused, byName }) => {
    const cleanCode = String(code || '').trim();
    if (!rooms.has(cleanCode)) return;
    socket.to(cleanCode).emit('room_pause_sync', { paused: Boolean(paused), byName: String(byName || 'Opponent') });
  });

  socket.on('room_chat', ({ code, sender, text, isEmoji }) => {
    const cleanCode = String(code || '').trim();
    if (!rooms.has(cleanCode) || !text) return;
    io.to(cleanCode).emit('room_chat_msg', {
      sender: String(sender || 'Player').slice(0, 16),
      text: String(text).trim().slice(0, 60),
      isEmoji: Boolean(isEmoji)
    });
  });

  socket.on('voice_signal', ({ code, targetSocketId, signal }) => {
    if (targetSocketId) io.to(targetSocketId).emit('voice_signal', { fromSocketId: socket.id, signal });
    else if (code) socket.to(String(code).trim()).emit('voice_signal', { fromSocketId: socket.id, signal });
  });

  socket.on('p2p_signal', ({ code, targetSocketId, signal }) => {
    if (targetSocketId) io.to(targetSocketId).emit('p2p_signal', { fromSocketId: socket.id, signal });
    else if (code) socket.to(String(code).trim()).emit('p2p_signal', { fromSocketId: socket.id, signal });
  });

  socket.on('claim_win', ({ playerId, name, code }) => {
    if (!playerId) return;
    if (code && rooms.has(code)) {
      awardRoomVictory(rooms.get(code), playerId, 'ম্যাচ জয়ী!');
    } else {
      const p = getOrCreatePlayer(playerId, name);
      p.wins = (Number(p.wins) || 0) + 1;
      saveDataToDisk();
      socket.emit('player_sync', p);
    }
  });
    socket.on('sync_offline_wins', ({ playerId, name, count }) => {
    const add = Math.min(50, Math.max(0, Number(count) || 0));
    if (!playerId || add <= 0) return;
    const p = getOrCreatePlayer(playerId, name);
    p.wins = (Number(p.wins) || 0) + add;
    saveDataToDisk();
    socket.emit('player_sync', p);
  });

  socket.on('disconnect', () => {
    if (socket.currentRoom && rooms.has(socket.currentRoom)) {
      const room = rooms.get(socket.currentRoom);
      if (!room.started && !room.rewarded) {
        room.players.forEach((pl) => {
          if (players.has(pl.id)) {
            const member = players.get(pl.id);
            member.coins += room.entryFee;
            io.to(pl.socketId).emit('player_sync', member);
          }
        });
        rooms.delete(socket.currentRoom);
        saveDataToDisk();
      } else if (room.started && !room.rewarded) {
        const survivor = room.players.find((pl) => pl.socketId !== socket.id);
        if (survivor) awardRoomVictory(room, survivor.id, 'প্রতিপক্ষ ডিসকানেক্ট হওয়ায় আপনি বিজয়ী!');
      }
    }
    if (socket.playerId && onlineSockets.get(socket.playerId) === socket.id) {
      onlineSockets.delete(socket.playerId);
      io.emit('online_count', onlineSockets.size);
    }
  });
});
if (bot) {
  const isAdmin = (msgOrQuery) => {
    const chatId = msgOrQuery.chat ? msgOrQuery.chat.id : msgOrQuery.message.chat.id;
    return String(chatId) === ADMIN_ID;
  };

  const ALL_GAMES_META = [
    { id: 'ludo', name: 'Ludo Star Royal' }, { id: 'snake', name: 'Classic Snake' },
    { id: 'carrom', name: 'Chicken Jump' }, { id: 'flappy', name: 'Beach Ball Volley' },
    { id: 'pong', name: 'Ping Pong Battle' }, { id: 'cyberpong', name: 'Cyber Pong 1v1' },
    { id: 'hockey', name: 'Neon Air Hockey' }, { id: 'tankbattle', name: 'Tank War 3D' },
    { id: 'bounce', name: 'Bounce World' }, { id: 'carrompro', name: 'Carrom Striker Pro' },
    { id: 'brick', name: 'Brick Breaker DX' }, { id: 'fruitduel', name: 'Fruit Duel 1v1' },
    { id: 'blockfit', name: 'Falling Wall Fit' }, { id: 'towerstack', name: 'Bubble Shooter Royal' },
    { id: 'dotboxes', name: 'Dots & Boxes Pro' }, { id: 'connect4', name: 'Connect 4 Pro' },
    { id: 'knife', name: 'Knife Hit 2P' }, { id: 'knifehit', name: 'Knife Master 1v1' },
    { id: 'darts', name: '301 Darts Pro' }, { id: 'archery', name: 'Archery Target Pro' },
    { id: 'flappybird', name: 'Sky Bird 1v1' }, { id: 'bowling', name: 'Cornhole Toss Pro' },
    { id: 'airhockey', name: 'Spike Attacks' }, { id: 'penaltykick', name: 'Penalty Kick 1v1' },
    { id: 'memoryflip', name: 'Whack-A-Mole Pro' }, { id: 'memory', name: 'Memory Match' },
    { id: 'dots', name: 'Chattogram Hill Run' }, { id: 'basketball', name: 'Hoop Battle 1v1' },
    { id: 'sumo', name: 'Archer Duel 3D' }, { id: 'fruit', name: '2-Over Cricket Pro' },
    { id: 'colorswitch', name: 'Color Switch' }, { id: 'tank', name: 'Tank Battle' },
    { id: 'penalty', name: 'Gem Hunter Maze' }, { id: 'tictactoe', name: 'Tic-Tac-Toe Neon' },
    { id: 'spaceimpact', name: 'Space Impact Pro' }, { id: 'stack', name: 'Stack Tower' },
    { id: 'brickblast', name: 'Brick Blast Volley' }, { id: 'moneygrabber', name: 'Gold Miner 1v1' },
    { id: 'pool', name: '8-Ball Pool Pro' }, { id: 'tug', name: 'Tug of War Pro' }
  ];
  const ALL_GAME_IDS = ALL_GAMES_META.map((g) => g.id);

  function getOrderedGameList() {
    const saved = Array.isArray(siteConfig.gameOrder) ? siteConfig.gameOrder : [];
    const list = saved.filter((id) => ALL_GAME_IDS.includes(id));
    ALL_GAME_IDS.forEach((id) => { if (!list.includes(id)) list.push(id); });
    return list;
  }

  bot.onText(/^\/(start|help)$/, (msg) => {
    if (!isAdmin(msg)) return bot.sendMessage(msg.chat.id, '🇧🇩 স্বাগতম Chatga Adda (চাটগাঁ আড্ডা)-তে! ওয়েবসাইট ভিজিট করে ৪০টি মজার গেম খেলুন।');
    const helpText =
      '👑 Chatga Adda — অ্যাডমিন কন্ট্রোল\n━━━━━━━━━━━━━━━━━━━━\n' +
      '• /games — ৪০টি গেমের সিরিয়াল\n• /move <gameId> <number>\n• /resetorder\n' +
      '• /setnumbers <bkash> <nagad> <rocket>\n• /setpromo <s1> <u1> <s2> <u2>\n' +
      '• /setsupport <waUrl> <tgUrl>\n• /notice <msg|off>\n' +
      '• /addcoins <playerId> <amount>\n• /backup | /restore | /stats';
    bot.sendMessage(ADMIN_ID, helpText);
  });

  bot.onText(/^\/games$/, (msg) => {
    if (!isAdmin(msg)) return;
    const lines = getOrderedGameList().map((id, idx) => {
      const meta = ALL_GAMES_META.find((g) => g.id === id);
      return (idx + 1) + '. ' + id + ' — ' + (meta ? meta.name : id);
    }).join('\n');
    bot.sendMessage(ADMIN_ID, '🎮 ৪০টি গেমের সিরিয়াল:\n' + lines);
  });

  bot.onText(/^\/move\s+(\S+)\s+(\d+)$/, (msg, match) => {
    if (!isAdmin(msg)) return;
    const gid = match.at(1).trim().toLowerCase();
    const targetPos = Math.max(1, Math.min(40, Number(match.at(2)))) - 1;
    if (!ALL_GAME_IDS.includes(gid)) return bot.sendMessage(ADMIN_ID, '⚠️ ভুল Game ID!');
    const list = getOrderedGameList().filter((id) => id !== gid);
    list.splice(targetPos, 0, gid);
    siteConfig.gameOrder = list;
    saveDataToDisk();
    io.emit('config_update', siteConfig);
    bot.sendMessage(ADMIN_ID, '✅ "' + gid + '" গেমটি ' + (targetPos + 1) + ' নম্বরে সেট হয়েছে!');
  });

  bot.onText(/^\/resetorder$/, (msg) => {
    if (!isAdmin(msg)) return;
    siteConfig.gameOrder = [];
    saveDataToDisk();
    io.emit('config_update', siteConfig);
    bot.sendMessage(ADMIN_ID, '🔄 গেমের সিরিয়াল রিসেট হয়েছে!');
  });

  bot.onText(/^\/backup$/, (msg) => {
    if (!isAdmin(msg)) return;
    saveDataToDisk();
    sendAutoBackupToTelegram('Manual Admin /backup');
  });

  bot.onText(/^\/restore$/, async (msg) => {
    if (!isAdmin(msg)) return;
    const doc = msg.reply_to_message && msg.reply_to_message.document;
    if (!doc) return bot.sendMessage(ADMIN_ID, '⚠️ data.json ফাইলে Reply করে /restore লিখুন।');
    try {
      const res = await fetch(await bot.getFileLink(doc.file_id));
      const raw = await res.json();
      if (raw.siteConfig) siteConfig = { ...defaultConfig, ...raw.siteConfig };
      if (Array.isArray(raw.players)) raw.players.forEach((p) => players.set(p.id, p));
      if (raw.orderSeq) orderSeq = raw.orderSeq;
      if (raw.totalApprovedOrders) totalApprovedOrders = raw.totalApprovedOrders;
      saveDataToDisk();
      io.emit('config_update', siteConfig);
      bot.sendMessage(ADMIN_ID, '✅ ব্যাকআপ রিস্টোর সফল হয়েছে! মোট প্লেয়ার: ' + players.size + ' জন');
    } catch (e) { bot.sendMessage(ADMIN_ID, '❌ রিস্টোর ব্যর্থ: ' + e.message); }
  });

  bot.onText(/^\/setnumbers\s+(\S+)\s+(\S+)\s+(\S+)$/, (msg, match) => {
    if (!isAdmin(msg)) return;
    siteConfig.bkash = match.at(1); siteConfig.nagad = match.at(2); siteConfig.rocket = match.at(3);
    saveDataToDisk(); io.emit('config_update', siteConfig);
    bot.sendMessage(ADMIN_ID, '✅ পেমেন্ট নম্বর আপডেট হয়েছে!');
  });

  bot.onText(/^\/setpromo\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)$/, (msg, match) => {
    if (!isAdmin(msg)) return;
    siteConfig.promo1Name = match.at(1); siteConfig.promo1Url = match.at(2);
    siteConfig.promo2Name = match.at(3); siteConfig.promo2Url = match.at(4);
    saveDataToDisk(); io.emit('config_update', siteConfig);
    bot.sendMessage(ADMIN_ID, '✅ প্রমোশন ব্যানার আপডেট হয়েছে!');
  });

  bot.onText(/^\/setsupport\s+(\S+)\s+(\S+)$/, (msg, match) => {
    if (!isAdmin(msg)) return;
    siteConfig.whatsappUrl = match.at(1); siteConfig.telegramUrl = match.at(2);
    saveDataToDisk(); io.emit('config_update', siteConfig);
    bot.sendMessage(ADMIN_ID, '✅ সাপোর্ট লিংক আপডেট হয়েছে!');
  });

  bot.onText(/^\/notice\s+(.+)$/, (msg, match) => {
    if (!isAdmin(msg)) return;
    const text = match.at(1).trim();
    siteConfig.notice = text.toLowerCase() === 'off' ? '' : text;
    saveDataToDisk(); io.emit('config_update', siteConfig);
    bot.sendMessage(ADMIN_ID, siteConfig.notice ? '✅ লাইভ নোটিশ আপডেট হয়েছে!' : '🔕 লাইভ নোটিশ বন্ধ করা হয়েছে।');
  });

  bot.onText(/^\/addcoins\s+(\S+)\s+(-?\d+)$/, (msg, match) => {
    if (!isAdmin(msg)) return;
    const pid = match.at(1).trim().toUpperCase();
    const amt = Number(match.at(2));
    const p = getOrCreatePlayer(pid);
    p.coins = Math.max(0, p.coins + amt);
    saveDataToDisk();
    sendAutoBackupToTelegram('Admin /addcoins (' + pid + ': ' + amt + ')');
    const sid = onlineSockets.get(pid);
    if (sid) {
      io.to(sid).emit('player_sync', p);
      if (amt > 0) io.to(sid).emit('coins_approved', { coins: amt, total: p.coins });
    }
    bot.sendMessage(ADMIN_ID, '✅ ' + pid + ' এর বর্তমান ব্যালেন্স: ' + p.coins + ' Coins');
  });

  bot.onText(/^\/maint_on$/, (msg) => {
    if (!isAdmin(msg)) return;
    siteConfig.maintMode = true;
    saveDataToDisk();
    io.emit('config_update', siteConfig);
    bot.sendMessage(ADMIN_ID, '🛠️ Chatga Adda Maintenance Mode চালু হয়েছে!');
  });

  bot.onText(/^\/maint_off$/, (msg) => {
    if (!isAdmin(msg)) return;
    siteConfig.maintMode = false;
    saveDataToDisk();
    io.emit('config_update', siteConfig);
    bot.sendMessage(ADMIN_ID, '🟢 Chatga Adda Maintenance Mode বন্ধ হয়েছে!');
  });

  bot.onText(/^\/stats$/, (msg) => {
    if (!isAdmin(msg)) return;
    bot.sendMessage(ADMIN_ID,
      '📊 Chatga Adda লাইভ স্ট্যাটাস\n☁️ ডাটাবেজ: ' + (USE_TURSO ? 'Turso Cloud (Permanent)' : 'Local JSON') +
      '\n🟢 অনলাইন: ' + onlineSockets.size + ' জন\n👥 মোট প্লেয়ার: ' + players.size +
      ' জন\n🎮 অ্যাক্টিভ রুম: ' + rooms.size + ' টি\n✅ অ্যাপ্রুভড অর্ডার: ' + totalApprovedOrders + ' টি'
    );
  });

  bot.on('callback_query', (query) => {
    if (!isAdmin(query)) return;
    const [action, orderId] = query.data.split('_');
    const ord = orders.get(orderId);
    bot.answerCallbackQuery(query.id);
    if (!ord || ord.status !== 'Pending') {
      return bot.editMessageText('⚠️ অর্ডারটি ইতিপূর্বে প্রসেস করা হয়েছে।', { chat_id: ADMIN_ID, message_id: query.message.message_id });
    }
    if (action === 'approve') {
      ord.status = 'Approved'; totalApprovedOrders += 1;
      const p = getOrCreatePlayer(ord.playerId, ord.playerName);
      p.coins += ord.coins; saveDataToDisk();
      sendAutoBackupToTelegram('Order #' + orderId + ' Approved (+' + ord.coins + ' Coins)');
      const sid = onlineSockets.get(ord.playerId);
      if (sid) { io.to(sid).emit('player_sync', p); io.to(sid).emit('coins_approved', { coins: ord.coins, total: p.coins }); }
      bot.editMessageText('✅ Approved (#' + orderId + ')\n👤 ' + ord.playerName + '\n🪙 +' + ord.coins + ' Coins', { chat_id: ADMIN_ID, message_id: query.message.message_id });
    } else if (action === 'reject') {
      ord.status = 'Rejected'; saveDataToDisk();
      bot.editMessageText('❌ Rejected (#' + orderId + ')\n👤 ' + ord.playerName, { chat_id: ADMIN_ID, message_id: query.message.message_id });
    }
  });
}

server.listen(PORT, () => console.log('Chatga Adda server running on port ' + PORT));
