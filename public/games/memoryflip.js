window.GameModules = window.GameModules || {};
window.GameModules.memoryflip = {
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.isBot = !this.is2P && api.mode !== 'solo';
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.turn = 0;
    this.scores = new Array(0, 0);
    this.flipped = new Array();
    this.locked = false;
    this.botMemory = new Map();

    this.emojiPool = new Array(
      '🐯', '🦁', '🦅', '🐉', '🦈', '🦊',
      '👑', '💎', '🚀', '⚽', '🎯', '🔥',
      '🍉', '🍓', '🏆', '⚡', '🎲', '🛸'
    );

    api.controls.innerHTML = '<div style="text-align:center; color:#fde047; font-size:13px; font-weight:800;">🃏 কার্ড উল্টে জোড়া (Pair) মেলান! জোড়া মেলালে বোনাস চাল পাবেন।</div>';
    this.setupDeck();
  },
  setupDeck() {
    this.turn = 0;
    this.scores = new Array(0, 0);
    this.flipped = new Array();
    this.locked = false;
    this.botMemory.clear();

    const pairCount = (!this.is2P && !this.isBot)
      ? Math.min(15, 6 + Math.floor((this.level - 1) * 0.8))
      : 10;

    const chosen = this.emojiPool.slice(0, pairCount);
    const deckIcons = chosen.concat(chosen);

    if (!this.isOnline || this.mySlot === 0) {
      for (let i = deckIcons.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = deckIcons.at(i);
        deckIcons.splice(i, 1, deckIcons.at(j));
        deckIcons.splice(j, 1, tmp);
      }
      this.cards = deckIcons.map((icon, idx) => ({
        id: idx,
        icon,
        revealed: false,
        matched: false,
        owner: -1
      }));
      if (this.isOnline) {
        this.api.syncMove({ type: 'deck', cards: this.cards });
      }
    } else {
      this.cards = deckIcons.map((icon, idx) => ({
        id: idx,
        icon,
        revealed: false,
        matched: false,
        owner: -1
      }));
    }

    this.render();
    this.updateHUD();
  },
  flipCard(idx, fromRemote = false) {
    if (window.isGamePaused || this.locked) return;
    if (this.isOnline && !fromRemote && this.turn !== this.mySlot) return;
    if (this.isBot && !fromRemote && this.turn === 1) return;

    const card = this.cards.at(idx);
    if (!card || card.revealed || card.matched) return;
    if (this.flipped.length >= 2) return;

    SFX.move();
    card.revealed = true;
    this.flipped.push(idx);
    this.botMemory.set(idx, card.icon);

    if (this.isOnline && !fromRemote) {
      this.api.syncMove({ type: 'flip', idx });
    }

    this.render();

    if (this.flipped.length === 2) {
      this.locked = true;
      setTimeout(() => this.evaluatePair(), 650);
    }
  },
  evaluatePair() {
    const idx1 = this.flipped.at(0);
    const idx2 = this.flipped.at(1);
    const c1 = this.cards.at(idx1);
    const c2 = this.cards.at(idx2);
    this.flipped = new Array();

    if (c1 && c2 && c1.icon === c2.icon) {
      SFX.coin();
      c1.matched = true;
      c2.matched = true;
      c1.owner = this.turn;
      c2.owner = this.turn;
      this.botMemory.delete(idx1);
      this.botMemory.delete(idx2);
      this.scores.splice(this.turn, 1, this.scores.at(this.turn) + 1);
    } else {
      SFX.capture();
      if (c1) c1.revealed = false;
      if (c2) c2.revealed = false;
      if (this.is2P || this.isBot) {
        this.turn = 1 - this.turn;
      }
    }

    this.locked = false;
    this.render();
    this.updateHUD();

    const allMatched = this.cards.every((c) => c.matched);
    if (allMatched) {
      SFX.win();
      if (!this.is2P && !this.isBot) {
        if (this.level < 12) {
          this.api.unlockLevel(this.level + 1);
          Core.toast(`🎉 Memory Stage ${this.level} Cleared!`);
          this.level++;
          setTimeout(() => this.setupDeck(), 850);
        } else {
          setTimeout(() => this.api.onWin('P1 (Memory Grandmaster - 12 Stages!)'), 650);
        }
        return;
      }

      if (this.isOnline) {
        Core.toast('🃏 সব কার্ড মিলেছে! নতুন ডেক আসছে...');
        setTimeout(() => this.setupDeck(), 1100);
        return;
      }

      const p1Won = this.scores.at(0) >= this.scores.at(1);
      const winTxt = p1Won
        ? (this.isBot ? 'You (Memory Champion!)' : '🔵 P1 (Memory Champion!)')
        : (this.isBot ? 'Bot AI' : '🔴 P2 (Memory Champion!)');
      setTimeout(() => this.api.onWin(winTxt), 700);
      return;
    }

    if (this.isBot && this.turn === 1) {
      setTimeout(() => this.doBotTurn(), 550);
    } else if (this.isOnline && window.onlineAutoBot && this.turn === this.mySlot) {
      setTimeout(() => this.doBotTurn(), 550);
    }
  },
  doBotTurn() {
    if (window.isGamePaused || this.locked) return;
    const avail = this.cards.filter((c) => !c.matched && !c.revealed).map((c) => c.id);
    if (avail.length < 2) return;

    let pick1 = -1;
    let pick2 = -1;

    if (this.api.mode !== 'bot_easy') {
      const seenByIcon = new Map();
      for (const id of avail) {
        if (this.botMemory.has(id)) {
          const ico = this.botMemory.get(id);
          if (seenByIcon.has(ico)) {
            pick1 = seenByIcon.get(ico);
            pick2 = id;
            break;
          }
          seenByIcon.set(ico, id);
        }
      }
    }

    if (pick1 === -1) {
      pick1 = avail.at(Math.floor(Math.random() * avail.length));
      const knownMatch = avail.find((id) => id !== pick1 && this.botMemory.get(id) === this.cards.at(pick1).icon);
      if (knownMatch !== undefined && this.api.mode === 'bot_hard') {
        pick2 = knownMatch;
      } else {
        const rest = avail.filter((id) => id !== pick1);
        pick2 = rest.at(Math.floor(Math.random() * rest.length));
      }
    }

    this.flipCard(pick1, false);
    setTimeout(() => {
      if (!window.isGamePaused) this.flipCard(pick2, false);
    }, 450);
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'deck' && Array.isArray(st.cards)) {
      this.cards = st.cards;
      this.render();
      this.updateHUD();
    } else if (st.type === 'flip' && typeof st.idx === 'number') {
      this.flipCard(st.idx, true);
    }
  },
  updateHUD() {
    if (this.is2P) {
      const lbl = this.turn === 0
        ? (this.isOnline && this.mySlot === 0 ? 'Your Turn (🔵 P1)' : '🔵 P1 Turn')
        : (this.isOnline && this.mySlot === 1 ? 'Your Turn (🔴 P2)' : '🔴 P2 Turn');
      this.api.setTurn(lbl, this.turn === 0 ? '#059669' : '#2563eb');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.isBot) {
      this.api.setTurn(this.turn === 0 ? 'Your Turn (🔵)' : 'Bot Thinking... (🔴)', this.turn === 0 ? '#059669' : '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `You: ${this.scores.at(0)} | Bot: ${this.scores.at(1)}`);
    } else {
      const totalPairs = this.cards.length / 2;
      this.api.setTurn(`Stage ${this.level}/12`, '#059669');
      this.api.updateScore(this.scores.at(0), 0, `Pairs: ${this.scores.at(0)}/${totalPairs}`);
    }
  },
  render() {
    const total = this.cards.length;
    const cols = total <= 16 ? 4 : 5;
    const cellW = cols === 4 ? 66 : 54;
    const cellH = cols === 4 ? 72 : 60;

    let html = '<div style="background:#04130f; padding:12px; border-radius:18px; border:3px solid #f59e0b; box-shadow:0 10px 24px rgba(0,0,0,0.45); display:inline-block;">';
    html += `<div style="display:grid; grid-template-columns:repeat(${cols}, ${cellW}px); gap:7px;">`;

    this.cards.forEach((c) => {
      if (c.matched) {
        const bg = c.owner === 0 ? 'rgba(16,185,129,0.28)' : 'rgba(244,63,94,0.28)';
        const border = c.owner === 0 ? '2px solid #10b981' : '2px solid #f43f5e';
        html += `<div style="width:${cellW}px; height:${cellH}px; border-radius:12px; background:${bg}; border:${border}; display:flex; align-items:center; justify-content:center; font-size:26px;">${c.icon}</div>`;
      } else if (c.revealed) {
        html += `<div style="width:${cellW}px; height:${cellH}px; border-radius:12px; background:#fef3c7; border:2px solid #fde047; display:flex; align-items:center; justify-content:center; font-size:28px; box-shadow:0 4px 10px rgba(0,0,0,0.4);">${c.icon}</div>`;
      } else {
        html += `<div onclick="GameModules.memoryflip.flipCard(${c.id})" style="width:${cellW}px; height:${cellH}px; border-radius:12px; background:linear-gradient(145deg,#065f46,#022c22); border:2px solid #f59e0b; display:flex; align-items:center; justify-content:center; font-size:20px; color:#fde047; font-weight:900; cursor:pointer; box-shadow:0 4px 8px rgba(0,0,0,0.4);">❓</div>`;
      }
    });

    html += '</div></div>';
    this.api.stage.innerHTML = html;
  },
  destroy() {
    this.locked = true;
  }
};
