window.GameModules = window.GameModules || {};
window.GameModules.memory = {
  init(api) {
    this.api = api;
    api.controls.innerHTML =
      '<div style="display:flex; justify-content:space-between; font-size:12px; font-weight:800; color:#fde047;">' +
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
    this.setupLevel(api.startLevel || 1);
  },
  setupLevel(lvl) {
    clearTimeout(this.previewTimer);
    this.level = Math.min(12, Math.max(1, lvl));
    const theme = this.themes[(this.level - 1) % this.themes.length];
    this.currentThemeName = theme.name;
    const pairCount = Math.min(10, 2 + this.level);
    const pool = theme.icons.slice(0, pairCount);
    const deck = [...pool, ...pool].sort(() => Math.random() - 0.5);
    this.cards = deck.map((icon, idx) => ({ id: idx, icon, flipped: true, matched: false }));
    this.flipped = new Array();
    this.lock = true;
    this.renderBoard(true);
    this.updateHUD();
    this.previewTimer = setTimeout(() => {
      this.cards.forEach((c) => { if (!c.matched) c.flipped = false; });
      this.lock = false;
      this.renderBoard(false);
    }, 2000);
  },
  updateHUD() {
    this.api.setTurn('P' + (this.turn + 1) + ' Turn', this.turn === 0 ? '#15803d' : '#dc2626');
    if (this.api.updateScore) {
      this.api.updateScore(this.scores[0], this.scores[1], 'P1: ' + this.scores[0] + ' | P2: ' + this.scores[1]);
    }
    const h = document.getElementById('mmHud');
    if (h) h.innerText = 'Level ' + this.level + '/12 • Turn: P' + (this.turn + 1);
  },
  renderBoard(isPreview = false) {
    const cols = this.cards.length <= 6 ? 3 : 4;
    const cardsHtml = this.cards.map((c) => {
      const bg = c.matched ? '#065f46' : c.flipped ? '#fde047' : '#1e293b';
      const txt = (c.flipped || c.matched) ? c.icon : '❓';
      return '<div onclick="GameModules.memory.flip(' + c.id + ')" style="height:60px; border-radius:12px; background:' + bg + '; border:2px solid #f59e0b; display:flex; align-items:center; justify-content:center; font-size:26px; cursor:pointer; box-shadow:0 4px 10px rgba(0,0,0,0.4);">' + txt + '</div>';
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
    if (this.api.mode !== 'offline_p2' && this.turn === 1) return;
    const card = this.cards[id];
    if (!card || card.flipped || card.matched) return;
    SFX.click();
    card.flipped = true;
    this.flipped.push(card);
    this.renderBoard(false);
    if (this.flipped.length === 2) {
      this.lock = true;
      const a = this.flipped[0];
      const b = this.flipped[1];
      setTimeout(() => {
        if (a.icon === b.icon) {
          SFX.coin();
          a.matched = true;
          b.matched = true;
          this.scores[this.turn] += 10;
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
        if (this.cards.every((c) => c.matched)) {
          SFX.goal();
          if (this.level < 12) {
            this.api.unlockLevel(this.level + 1);
            Core.toast('🎉 Level ' + this.level + ' Cleared!');
            return this.setupLevel(this.level + 1);
          } else {
            const win = this.scores[0] >= this.scores[1] ? 'P1 (রাউজান)' : 'P2 (রাঙ্গুনিয়া)';
            return this.api.onWin(win);
          }
        }
        if (this.api.mode !== 'offline_p2' && this.turn === 1) {
          setTimeout(() => this.botPlay(), 550);
        }
      }, 650);
    }
  },
  botPlay() {
    if (window.isGamePaused) return;
    const avail = this.cards.filter((c) => !c.matched && !c.flipped);
    if (avail.length < 2) return;
    const pick1 = avail[Math.floor(Math.random() * avail.length)];
    pick1.flipped = true;
    const rest = avail.filter((c) => c.id !== pick1.id);
    const pick2 = rest[Math.floor(Math.random() * rest.length)];
    pick2.flipped = true;
    this.renderBoard(false);
    setTimeout(() => {
      if (pick1.icon === pick2.icon) {
        pick1.matched = true;
        pick2.matched = true;
        this.scores[1] += 10;
        this.renderBoard(false);
        this.updateHUD();
        if (!this.cards.every((c) => c.matched)) setTimeout(() => this.botPlay(), 550);
      } else {
        pick1.flipped = false;
        pick2.flipped = false;
        this.turn = 0;
        this.renderBoard(false);
        this.updateHUD();
      }
    }, 650);
  },
  destroy() { clearTimeout(this.previewTimer); }
};
