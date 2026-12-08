const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const { Server } = require('socket.io');
const TelegramBot = require('node-telegram-bot-api');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const PORT = process.env.PORT || 3000;
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const ADMIN_ID = String(process.env.ADMIN_CHAT_ID || '7086003511');
const DATA_FILE = path.join(__dirname, 'data.json');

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
  notice: '🇧🇩 স্বাগতম চাটগাঁ আড্ডা (Chatga Adda)-তে! Made in Raozan, Chittagong — ২০টি গেম খেলুন অফলাইন ও অনলাইনে!'
};

let siteConfig = { ...defaultConfig };
const players = new Map();
const onlineSockets = new Map();
const rooms = new Map();
const orders = new Map();
let orderSeq = 1001;
let totalApprovedOrders = 0;

function loadDataFromDisk() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
      if (raw.siteConfig) siteConfig = { ...defaultConfig, ...raw.siteConfig };
      if (Array.isArray(raw.players)) {
        raw.players.forEach((p) => players.set(p.id, p));
      }
      if (raw.orderSeq) orderSeq = raw.orderSeq;
      if (raw.totalApprovedOrders) totalApprovedOrders = raw.totalApprovedOrders;
    }
  } catch (e) {
    console.error('Data load error:', e.message);
  }
}

function saveDataToDisk() {
  try {
    const payload = {
      siteConfig,
      players: Array.from(players.values()),
      orderSeq,
      totalApprovedOrders
    };
    fs.writeFileSync(DATA_FILE, JSON.stringify(payload, null, 2), 'utf8');
  } catch (e) {
    console.error('Data save error:', e.message);
  }
}

loadDataFromDisk();

let bot = null;
if (BOT_TOKEN) {
  bot = new TelegramBot(BOT_TOKEN, { polling: true });
  bot.on('polling_error', (err) => console.error('TG Polling Error:', err.message));
}

function sendAutoBackupToTelegram(reason) {
  if (!bot || !ADMIN_ID || !fs.existsSync(DATA_FILE)) return;
  bot.sendDocument(ADMIN_ID, DATA_FILE, {
    caption: '💾 Chatga Adda Auto-Backup\n📌 কারণ: ' + reason + '\n👥 মোট প্লেয়ার: ' + players.size + ' জন'
  }).catch(() => {});
}

function getOrCreatePlayer(playerId, name, clientCoins = null) {
  if (!players.has(playerId)) {
    const startCoins = typeof clientCoins === 'number' && clientCoins >= 0 ? clientCoins : 500;
    players.set(playerId, {
      id: playerId,
      name: name || 'Chittagong Star',
      coins: startCoins,
      wins: 0
    });
    saveDataToDisk();
  } else {
    const p = players.get(playerId);
    if (name) p.name = name;
    if (typeof clientCoins === 'number' && clientCoins > p.coins) {
      p.coins = clientCoins;
    }
    saveDataToDisk();
  }
  return players.get(playerId);
}
app.get('/ping', (req, res) => {
  res.status(200).send('pong');
});
const zlib = require('zlib');

function createSolidPng(size, r, g, b) {
  const width = size;
  const height = size;
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 3 + 1);
    raw.writeUInt8(0, rowStart);
    for (let x = 0; x < width; x++) {
      const px = rowStart + 1 + x * 3;
      const isBorder = x < 14 || y < 14 || x >= width - 14 || y >= height - 14;
      raw.writeUInt8(isBorder ? 245 : r, px);
      raw.writeUInt8(isBorder ? 158 : g, px + 1);
      raw.writeUInt8(isBorder ? 11 : b, px + 2);
    }
  }
  const compressed = zlib.deflateSync(raw);
  function chunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const name = Buffer.from(type, 'ascii');
    const crcBuf = Buffer.concat([name, data]);
    let crc = 0xffffffff;
    for (let i = 0; i < crcBuf.length; i++) {
      crc ^= crcBuf.readUInt8(i);
      for (let k = 0; k < 8; k++) {
        crc = (crc & 1) ? (0xedb88320 ^ (crc >>> 1)) : (crc >>> 1);
      }
    }
    const crcOut = Buffer.alloc(4);
    crcOut.writeUInt32BE((crc ^ 0xffffffff) >>> 0, 0);
    return Buffer.concat([len, name, data, crcOut]);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.writeUInt8(8, 8);
  ihdr.writeUInt8(2, 9);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', compressed), chunk('IEND', Buffer.alloc(0))]);
}

const PNG_192_BUF = createSolidPng(192, 6, 78, 59);
const PNG_512_BUF = createSolidPng(512, 6, 78, 59);

app.get('/pwa-icon-192.png', (req, res) => {
  res.setHeader('Content-Type', 'image/png');
  res.send(PNG_192_BUF);
});

app.get('/pwa-icon-512.png', (req, res) => {
  res.setHeader('Content-Type', 'image/png');
  res.send(PNG_512_BUF);
});

app.get('/api/config', (req, res) => {
  res.json(siteConfig);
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
  socket.on('register_player', ({ playerId, name, clientCoins }) => {
    if (!playerId) return;
    const p = getOrCreatePlayer(playerId, name, clientCoins);
    onlineSockets.set(playerId, socket.id);
    socket.playerId = playerId;
    socket.emit('player_sync', p);
    socket.emit('config_update', siteConfig);
    io.emit('online_count', onlineSockets.size);
  });

  socket.on('update_profile', ({ playerId, name }) => {
    if (!playerId || !name) return;
    const p = getOrCreatePlayer(playerId, name.trim());
    saveDataToDisk();
    socket.emit('player_sync', p);
  });

  socket.on('create_room', ({ playerId, playerName, gameId }) => {
    const p = getOrCreatePlayer(playerId, playerName);
    if (p.coins < 50) {
      return socket.emit('room_error', 'অনলাইন রুম তৈরি করতে কমপক্ষে ৫০ কয়েন লাগবে!');
    }
    p.coins -= 50;
    saveDataToDisk();
    socket.emit('player_sync', p);

    let code;
    do {
      code = String(Math.floor(1000 + Math.random() * 9000));
    } while (rooms.has(code));

    const room = {
      code,
      gameId,
      entryFee: 50,
      players: [{ id: playerId, name: p.name, slot: 0, socketId: socket.id }],
      state: null
    };
    rooms.set(code, room);
    socket.join(code);
    socket.currentRoom = code;
    socket.emit('room_created', { code, slot: 0, players: room.players });
  });

  socket.on('join_room', ({ playerId, playerName, code }) => {
    const cleanCode = String(code || '').trim();
    const room = rooms.get(cleanCode);
    if (!room) {
      return socket.emit('room_error', 'ভুল রুম কোড! সঠিক ৪ ডিজিটের কোড দিন।');
    }
    const existing = room.players.find((pl) => pl.id === playerId);
    if (existing) {
      existing.socketId = socket.id;
      socket.join(cleanCode);
      socket.currentRoom = cleanCode;
      return socket.emit('room_joined', {
        code: cleanCode,
        gameId: room.gameId,
        slot: existing.slot,
        players: room.players,
        state: room.state
      });
    }
    if (room.players.length >= 2) {
      return socket.emit('room_error', 'এই রুমটি ইতিমধ্যে পূর্ণ হয়ে গেছে!');
    }

    const p = getOrCreatePlayer(playerId, playerName);
    if (p.coins < room.entryFee) {
      return socket.emit('room_error', 'রুমে জয়েন করতে ' + room.entryFee + ' কয়েন প্রয়োজন!');
    }
    p.coins -= room.entryFee;
    saveDataToDisk();
    socket.emit('player_sync', p);

    const slot = room.players.length;
    room.players.push({ id: playerId, name: p.name, slot, socketId: socket.id });
    socket.join(cleanCode);
    socket.currentRoom = cleanCode;

    io.to(cleanCode).emit('room_joined', {
      code: cleanCode,
      gameId: room.gameId,
      slot,
      players: room.players,
      state: room.state
    });
  });

  socket.on('game_move', ({ code, state }) => {
    const room = rooms.get(code);
    if (!room) return;
    room.state = state;
    socket.to(code).emit('remote_move', state);
  });

  socket.on('claim_win', ({ playerId, code }) => {
    const p = players.get(playerId);
    if (!p) return;
    p.wins += 1;
    if (code && rooms.has(code)) {
      const room = rooms.get(code);
      if (!room.rewarded) {
        room.rewarded = true;
        p.coins += room.entryFee * 2;
      }
    }
    saveDataToDisk();
    socket.emit('player_sync', p);
  });

  socket.on('disconnect', () => {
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

  bot.onText(/^\/(start|help)$/, (msg) => {
    if (!isAdmin(msg)) {
      return bot.sendMessage(msg.chat.id, '🇧🇩 স্বাগতম Chatga Adda (চাটগাঁ আড্ডা)-তে! ওয়েবসাইট ভিজিট করে ২০টি মজার গেম খেলুন।');
    }
    const helpText =
      '👑 Chatga Adda (চাটগাঁ আড্ডা) — অ্যাডমিন কন্ট্রোল\n' +
      '━━━━━━━━━━━━━━━━━━━━\n' +
      '💳 বর্তমান পেমেন্ট নম্বর:\n' +
      '• bKash: ' + siteConfig.bkash + '\n' +
      '• Nagad: ' + siteConfig.nagad + '\n' +
      '• Rocket: ' + siteConfig.rocket + '\n\n' +
      '🛠 অ্যাডমিন কমান্ডসমূহ:\n' +
      '• /setnumbers <bkash> <nagad> <rocket>\n' +
      '• /setpromo <site1> <url1> <site2> <url2>\n' +
      '• /setsupport <whatsappUrl> <telegramUrl>\n' +
      '• /notice <message> অথবা /notice off\n' +
      '• /addcoins <playerId> <amount>\n' +
      '• /backup — এখনই ব্যাকআপ ফাইল নিন\n' +
      '• /stats — লাইভ প্লেয়ার ও অর্ডার স্ট্যাটাস';

    bot.sendMessage(ADMIN_ID, helpText);
  });

  bot.onText(/^\/backup$/, (msg) => {
    if (!isAdmin(msg)) return;
    saveDataToDisk();
    sendAutoBackupToTelegram('Manual Admin /backup');
  });

  bot.onText(/^\/setnumbers\s+(\S+)\s+(\S+)\s+(\S+)$/, (msg, match) => {
    if (!isAdmin(msg)) return;
    siteConfig.bkash = match[1];
    siteConfig.nagad = match[2];
    siteConfig.rocket = match[3];
    saveDataToDisk();
    io.emit('config_update', siteConfig);
    bot.sendMessage(ADMIN_ID, '✅ পেমেন্ট নম্বর আপডেট ও সেভ হয়েছে!');
  });

  bot.onText(/^\/setpromo\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)$/, (msg, match) => {
    if (!isAdmin(msg)) return;
    siteConfig.promo1Name = match[1];
    siteConfig.promo1Url = match[2];
    siteConfig.promo2Name = match[3];
    siteConfig.promo2Url = match[4];
    saveDataToDisk();
    io.emit('config_update', siteConfig);
    bot.sendMessage(ADMIN_ID, '✅ পার্টনার প্রমোশন ব্যানার আপডেট হয়েছে!');
  });

  bot.onText(/^\/setsupport\s+(\S+)\s+(\S+)$/, (msg, match) => {
    if (!isAdmin(msg)) return;
    siteConfig.whatsappUrl = match[1];
    siteConfig.telegramUrl = match[2];
    saveDataToDisk();
    io.emit('config_update', siteConfig);
    bot.sendMessage(ADMIN_ID, '✅ সাপোর্ট লিংক আপডেট হয়েছে!');
  });

  bot.onText(/^\/notice\s+(.+)$/, (msg, match) => {
    if (!isAdmin(msg)) return;
    const text = match[1].trim();
    siteConfig.notice = text.toLowerCase() === 'off' ? '' : text;
    saveDataToDisk();
    io.emit('config_update', siteConfig);
    bot.sendMessage(ADMIN_ID, siteConfig.notice ? '✅ লাইভ নোটিশ আপডেট হয়েছে!' : '🔕 লাইভ নোটিশ বন্ধ করা হয়েছে।');
  });

  bot.onText(/^\/addcoins\s+(\S+)\s+(-?\d+)$/, (msg, match) => {
    if (!isAdmin(msg)) return;
    const pid = match[1].trim().toUpperCase();
    const amt = Number(match[2]);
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

  bot.onText(/^\/stats$/, (msg) => {
    if (!isAdmin(msg)) return;
    const statsMsg =
      '📊 Chatga Adda লাইভ স্ট্যাটাস\n' +
      '🟢 অনলাইন প্লেয়ার: ' + onlineSockets.size + ' জন\n' +
      '👥 মোট রেজিস্টার্ড প্লেয়ার: ' + players.size + ' জন\n' +
      '🎮 অ্যাক্টিভ গেম রুম: ' + rooms.size + ' টি\n' +
      '✅ মোট অ্যাপ্রুভড অর্ডার: ' + totalApprovedOrders + ' টি';
    bot.sendMessage(ADMIN_ID, statsMsg);
  });

  bot.on('callback_query', (query) => {
    if (!isAdmin(query)) return;
    const [action, orderId] = query.data.split('_');
    const ord = orders.get(orderId);
    bot.answerCallbackQuery(query.id);

    if (!ord || ord.status !== 'Pending') {
      return bot.editMessageText('⚠️ এই অর্ডারটি ইতিপূর্বে প্রসেস করা হয়েছে।', {
        chat_id: ADMIN_ID,
        message_id: query.message.message_id
      });
    }

    if (action === 'approve') {
      ord.status = 'Approved';
      totalApprovedOrders += 1;
      const p = getOrCreatePlayer(ord.playerId, ord.playerName);
      p.coins += ord.coins;
      saveDataToDisk();
      sendAutoBackupToTelegram('Order #' + orderId + ' Approved (+' + ord.coins + ' Coins)');

      const sid = onlineSockets.get(ord.playerId);
      if (sid) {
        io.to(sid).emit('player_sync', p);
        io.to(sid).emit('coins_approved', { coins: ord.coins, total: p.coins });
      }

      bot.editMessageText(
        '✅ Approved (#' + orderId + ')\n👤 ' + ord.playerName + ' (' + ord.playerId + ')\n🪙 যোগ হয়েছে: +' + ord.coins + ' Coins (মোট: ' + p.coins + ')',
        { chat_id: ADMIN_ID, message_id: query.message.message_id }
      );
    } else if (action === 'reject') {
      ord.status = 'Rejected';
      saveDataToDisk();
      bot.editMessageText(
        '❌ Rejected (#' + orderId + ')\n👤 ' + ord.playerName + ' (' + ord.playerId + ') — পেমেন্ট বাতিল করা হয়েছে।',
        { chat_id: ADMIN_ID, message_id: query.message.message_id }
      );
    }
  });
}

server.listen(PORT, () => {
  console.log('Chatga Adda server running on port ' + PORT);
});
