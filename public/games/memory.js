window.GameModules = window.GameModules || {};

window.GameModules.memory = {
  init(api) {
    this.api = api;
    api.controls.innerHTML = `
      <div style="display:flex; justify-content:space-between; font-size:12px; font-weight:800; color:#fde047;">
        <span id="mmHud">Level 1/12</span>
        <span>🃏 একই জোড়া কার্ড খুঁজে বের করুন!</span>
      </div>
    `;
    this.emojis = new Array('🦁','🐯','🐼','🐸','🦊','🐵','🦄','🐝','🍎','🍉','🍓','🍍');
    this.scores = new Array(0, 0);
    this.turn = 0;
    this.setupLevel(api.startLevel || 1);
  },

  setupLevel(lvl) {
    this.level = Math.min(12, Math.max(1, lvl));
    const pairCount = Math.min(10, 2 + this.level);
    const pool = this.emojis.slice(0, pairCount);
    const deck = [...pool, ...pool].sort(() => Math.random() - 0.5);
    this.cards = deck.map((icon, idx) => ({ id: idx, icon, flipped: false, matched: false }));
    this.flipped = [];
    this.lock = false;
    this.renderBoard();
    this.updateHUD();
  },

  updateHUD() {
    this.api.setTurn(`P1: ${this.scores[0]} | P2: ${this.scores[1]}`, this.turn === 0 ? '#15803d' : '#dc2626');
    const h = document.getElementById('mmHud');
    if (h) h.innerText = `Level ${this.level}/12 • Turn: P${this.turn + 1}`;
  },

  renderBoard() {
    const cols = this.cards.length <= 6 ? 3 : 4;
    this.api.stage.innerHTML = `
      <div style="display:grid; grid-template-columns:repeat(${cols}, 1fr); gap:8px; width:100%; max-width:340px; margin:0 auto; padding:8px;">
        ${this.cards.map((c) => `
          <div onclick="GameModules.memory.flip(${c.id})" style="height:64px; border-radius:12px; background:${c.matched ? '#065f46' : c.flipped ? '#fde047' : '#1e293b'}; border:2px solid #f59e0b; display:flex; align-items:center; justify-content:center; font-size:28px; cursor:pointer; box-shadow:0 4px 10px rgba(0,0,0,0.4);">
            ${c.flipped || c.matched ? c.icon : '❓'}
          </div>
        `).join('')}
      </div>
    `;
  },

  flip(id) {
    if (this.lock || window.isGamePaused) return;
    if (this.api.mode === 'offline_bot' && this.turn === 1) return;
    const card = this.cards[id];
    if (!card || card.flipped || card.matched) return;

    SFX.click();
    card.flipped = true;
    this.flipped.push(card);
    this.renderBoard();

    if (this.flipped.length === 2) {
      this.lock = true;
      const [a, b] = this.flipped;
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
        this.flipped = [];
        this.lock = false;
        this.renderBoard();
        this.updateHUD();

        if (this.cards.every((c) => c.matched)) {
          SFX.goal();
          if (this.level < 12) {
            this.api.unlockLevel(this.level + 1);
            Core.toast(`🎉 Level ${this.level} Cleared!`);
            return this.setupLevel(this.level + 1);
          } else {
            const win = this.scores[0] >= this.scores[1] ? 'P1 (রাউজান)' : 'P2 (রাঙ্গুনিয়া)';
            return this.api.onWin(win);
          }
        }

        if (this.api.mode === 'offline_bot' && this.turn === 1) {
          setTimeout(() => this.botPlay(), 550);
        }
      }, 650);
    }
  },

  botPlay() {
    const avail = this.cards.filter((c) => !c.matched && !c.flipped);
    if (avail.length < 2) return;
    const pick1 = avail[Math.floor(Math.random() * avail.length)];
    pick1.flipped = true;
    const rest = avail.filter((c) => c.id !== pick1.id);
    const pick2 = rest[Math.floor(Math.random() * rest.length)];
    pick2.flipped = true;
    this.renderBoard();

    setTimeout(() => {
      if (pick1.icon === pick2.icon) {
        pick1.matched = true;
        pick2.matched = true;
        this.scores[1] += 10;
        this.renderBoard();
        this.updateHUD();
        if (!this.cards.every((c) => c.matched)) setTimeout(() => this.botPlay(), 550);
      } else {
        pick1.flipped = false;
        pick2.flipped = false;
        this.turn = 0;
        this.renderBoard();
        this.updateHUD();
      }
    }, 650);
  },

  destroy() {}
};
