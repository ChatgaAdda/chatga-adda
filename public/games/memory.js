window.GameModules = window.GameModules || {};
window.GameModules.memory = {
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.isBot = api.mode === 'offline_bot';
    this.mySlot = api.mySlot || 0;
    this.botTimer = null;
    this.previewTimer = null;

    if (api && api.unlockLevel) {
      for (let lv = 1; lv <= 12; lv++) api.unlockLevel(lv);
    }

    api.controls.innerHTML =
      '<div style="display:flex; justify-content:space-between; font-size:12px; font-weight:800; color:#fde047; padding-bottom:24px;">' +
        '<span id="mmHud">Level 1/12</span>' +
        '<span>🃏 একই জোড়া কার্ড মিলান!</span>' +
      '</div>';
    this.themes = new Array(
      { name: '🐯 Animals', icons: new Array('🦁','🐯','🐼','🐸','🦊','🐵','🦄','🐝','🐙','🐬') },
      { name: '🍓 Fruits', icons: new Array('🍎','🍉','🍓','🍍','🥭','🍇','🍌','🍒','🍑','🥝') },
      { name: '⚽ Sports', icons: new Array('⚽','🏏','🏀','🏈','🎾','🏐','🏓','🏸','🥊','⛳') }
    );
    this.scores = new Array(0, 0);
    this.turn = 0;
    this.setupLevel(this.isOnline ? 4 : (api.startLevel || 1));
  },
  setupLevel(lvl) {
    clearTimeout(this.previewTimer);
    clearTimeout(this.botTimer);
    this.level = Math.min(12, Math.max(1, lvl));
    this.turn = 0;
    const theme = this.themes.at((this.level - 1) % this.themes.length);
    this.currentThemeName = theme.name;
    const pairCount = this.isOnline ? 8 : Math.min(10, 2 + this.level);
    const pool = theme.icons.slice(0, pairCount);
    const deck = pool.concat(pool);
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = deck.at(i);
      deck.splice(i, 1, deck.at(j));
      deck.splice(j, 1, tmp);
    }
    this.cards = deck.map((icon, idx) => ({ id: idx, icon, flipped: true, matched: false }));
    this.flipped = new Array();
    this.lock = true;
    this.renderBoard(true);
    this.updateHUD();
    if (this.isOnline && this.mySlot === 0) {
      this.api.syncMove({ type: 'init', cards: this.cards, themeName: this.currentThemeName, turn: this.turn, scores: this.scores });
    }
    this.previewTimer = setTimeout(() => {
      this.cards.forEach((c) => { if (!c.matched) c.flipped = false; });
      this.lock = false;
      this.renderBoard(false);
    }, 2000);
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'init' && this.mySlot === 1) {
      clearTimeout(this.previewTimer);
      clearTimeout(this.botTimer);
      this.cards = st.cards;
      this.currentThemeName = st.themeName;
      this.turn = st.turn;
      this.scores = st.scores;
      this.lock = true;
      this.renderBoard(true);
      this.updateHUD();
      this.previewTimer = setTimeout(() => {
        this.cards.forEach((c) => { if (!c.matched) c.flipped = false; });
        this.lock = false;
        this.renderBoard(false);
      }, 2000);
    } else if (st.type === 'state') {
      this.cards = st.cards;
      this.scores = st.scores;
      this.turn = st.turn;
      this.lock = false;
      this.renderBoard(false);
      this.updateHUD();
      if (this.cards.every((c) => c.matched)) {
        const win = this.scores.at(0) >= this.scores.at(1) ? '🔵 P1 (Player 1)' : '🔴 P2 (Player 2)';
        this.api.onWin(win);
      }
    }
  },
  updateHUD() {
    const turnLabel = this.isBot
      ? (this.turn === 0 ? 'Your Turn (🔵)' : 'Bot Turn (🔴)')
      : ('P' + (this.turn + 1) + ' Turn');
    this.api.setTurn(turnLabel, this.turn === 0 ? '#15803d' : '#dc2626');
    if (this.api.updateScore) {
      this.api.updateScore(this.scores.at(0), this.scores.at(1), 'P1: ' + this.scores.at(0) + ' | P2: ' + this.scores.at(1));
    }
    const h = document.getElementById('mmHud');
    if (h) {
      h.innerText = this.isOnline
        ? ('Online 1v1 • Turn: P' + (this.turn + 1) + (this.turn === this.mySlot ? ' (You)' : ''))
        : ('Level ' + this.level + '/12 • ' + turnLabel);
    }
  },
  renderBoard(isPreview = false) {
    const cols = this.cards.length <= 6 ? 3 : 4;
    const cardsHtml = this.cards.map((c) => {
      const bg = c.matched ? '#065f46' : c.flipped ? '#fde047' : '#1e293b';
      const txt = (c.flipped || c.matched) ? c.icon : '❓';
      return '<div onclick="GameModules.memory.flip(' + c.id + ')" style="height:58px; border-radius:12px; background:' + bg + '; border:2px solid #f59e0b; display:flex; align-items:center; justify-content:center; font-size:25px; cursor:pointer; box-shadow:0 4px 10px rgba(0,0,0,0.4);">' + txt + '</div>';
    }).join('');
    const headerTxt = isPreview
      ? '👀 মনে রাখুন (২ সেকেন্ড প্রিভিউ): ' + this.currentThemeName
      : '🔍 Find Matching Pairs: ' + this.currentThemeName;
    this.api.stage.innerHTML =
      '<div style="width:100%; max-width:348px; margin:0 auto; padding:6px;">' +
        '<div style="background:rgba(245,158,11,0.2); border:1px solid #fde047; border-radius:10px; padding:6px 10px; margin-bottom:8px; text-align:center; font-size:12px; font-weight:900; color:#fde047;">' + headerTxt + '</div>' +
        '<div style="display:grid; grid-template-columns:repeat(' + cols + ', 1fr); gap:8px;">' + cardsHtml + '</div>' +
      '</div>';
  },
  flip(id) {
    if (this.lock || window.isGamePaused) return;
    if (this.isBot && this.turn === 1) return;
    if (this.isOnline && this.turn !== this.mySlot) return Core.toast('⏳ এখন প্রতিপক্ষের চাল!');
    const card = this.cards.at(id);
    if (!card || card.flipped || card.matched) return;
    SFX.click();
    card.flipped = true;
    this.flipped.push(card);
    this.renderBoard(false);
    if (this.isOnline) {
      this.api.syncMove({ type: 'state', cards: this.cards, scores: this.scores, turn: this.turn });
    }
    if (this.flipped.length === 2) {
      this.lock = true;
      const a = this.flipped.at(0);
      const b = this.flipped.at(1);
      setTimeout(() => {
        if (a.icon === b.icon) {
          SFX.coin();
          a.matched = true;
          b.matched = true;
          this.scores.splice(this.turn, 1, this.scores.at(this.turn) + 10);
        } else {
          SFX.capture();
          a.flipped = false;
          b.flipped = false;
          this.turn = 1 - this.turn;
        }
        this.flipped = new Array();
        this.lock = false;
        this.renderBoard(false);
        this.updateHUD();
        if (this.isOnline) {
          this.api.syncMove({ type: 'state', cards: this.cards, scores: this.scores, turn: this.turn });
        }
        if (this.cards.every((c) => c.matched)) {
          SFX.goal();
          if (!this.isOnline && this.level < 12) {
            if (this.api.unlockLevel) this.api.unlockLevel(this.level + 1);
            Core.toast('🎉 Level ' + this.level + ' Cleared!');
            return this.setupLevel(this.level + 1);
          } else {
            const win = this.scores.at(0) >= this.scores.at(1)
              ? (this.isBot ? '🔵 আপনি জয়ী! (' + this.scores.at(0) + ' pts)' : '🔵 P1 (Player 1)')
              : (this.isBot ? '🤖 Smart Bot জয়ী! (' + this.scores.at(1) + ' pts)' : '🔴 P2 (Player 2)');
            return this.api.onWin(win);
          }
        }
        if (this.isBot && this.turn === 1) {
          clearTimeout(this.botTimer);
          this.botTimer = setTimeout(() => this.botPlay(), 520);
        }
      }, 600);
    }
  },
  botPlay() {
    if (window.isGamePaused || !this.isBot || this.turn !== 1) return;
    const avail = this.cards.filter((c) => !c.matched && !c.flipped);
    if (avail.length < 2) {
      this.turn = 0;
      this.lock = false;
      this.updateHUD();
      return;
    }
    this.lock = true;
    const pick1 = avail.at(Math.floor(Math.random() * avail.length));
    pick1.flipped = true;
    const rest = avail.filter((c) => c.id !== pick1.id);
    const pick2 = rest.at(Math.floor(Math.random() * rest.length));
    pick2.flipped = true;
    this.renderBoard(false);
    this.botTimer = setTimeout(() => {
      if (pick1.icon === pick2.icon) {
        SFX.coin();
        pick1.matched = true;
        pick2.matched = true;
        this.scores.splice(1, 1, this.scores.at(1) + 10);
        this.lock = false;
        this.renderBoard(false);
        this.updateHUD();
        if (this.cards.every((c) => c.matched)) {
          SFX.goal();
          if (this.level < 12) {
            if (this.api.unlockLevel) this.api.unlockLevel(this.level + 1);
            Core.toast('🎉 Level ' + this.level + ' Cleared!');
            return this.setupLevel(this.level + 1);
          } else {
            const win = this.scores.at(0) >= this.scores.at(1)
              ? '🔵 আপনি জয়ী! (' + this.scores.at(0) + ' pts)'
              : '🤖 Smart Bot জয়ী! (' + this.scores.at(1) + ' pts)';
            return this.api.onWin(win);
          }
        }
        this.botTimer = setTimeout(() => this.botPlay(), 520);
      } else {
        SFX.capture();
        pick1.flipped = false;
        pick2.flipped = false;
        this.turn = 0;
        this.lock = false;
        this.renderBoard(false);
        this.updateHUD();
      }
    }, 600);
  },
  destroy() {
    clearTimeout(this.previewTimer);
    clearTimeout(this.botTimer);
  }
};
