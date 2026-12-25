window.GameModules = window.GameModules || {};
window.GameModules.memoryflip = {
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.isPass2P = api.mode === 'offline_p2';
    this.is2P = this.isPass2P || this.isOnline;
    this.isBot = !this.is2P && api.mode !== 'solo';
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.scores = new Array(0, 0);
    this.gameEnded = false;
    this.loopTimer = null;
    this.secTimer = null;

    if (api && api.unlockLevel) {
      for (let lv = 1; lv <= 12; lv++) api.unlockLevel(lv);
    }

    this.setupArena();
  },
  setupArena() {
    clearInterval(this.loopTimer);
    clearInterval(this.secTimer);
    this.gameEnded = false;
    this.scores = new Array(0, 0);
    this.timeLeft = 60;
    this.targetScore = 150 + this.level * 30;
    this.holes0 = Array.from({ length: 9 }, () => ({ type: 'none', ttl: 0 }));
    this.holes1 = Array.from({ length: 9 }, () => ({ type: 'none', ttl: 0 }));

    if (this.isPass2P) {
      this.api.controls.innerHTML = '';
      this.api.stage.innerHTML =
        '<div style="width:100%; max-width:356px; margin:0 auto; display:flex; flex-direction:column; gap:8px; align-items:center;">' +
          '<div style="width:100%; transform:rotate(180deg); background:#04130f; border:2px solid #f43f5e; border-radius:16px; padding:8px;">' +
            '<div style="text-align:center; font-size:11px; font-weight:900; color:#fda4af; margin-bottom:5px;">🔴 P2 Score: <span id="wmS1">0</span> • ⏱ <span id="wmT1">60</span>s</div>' +
            '<div id="wmGrid1" style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px;"></div>' +
          '</div>' +
          '<div style="width:100%; background:#04130f; border:2px solid #10b981; border-radius:16px; padding:8px; margin-bottom:22px;">' +
            '<div style="text-align:center; font-size:11px; font-weight:900; color:#6ee7b7; margin-bottom:5px;">🔵 P1 Score: <span id="wmS0">0</span> • ⏱ <span id="wmT0">60</span>s</div>' +
            '<div id="wmGrid0" style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px;"></div>' +
          '</div>' +
        '</div>';
    } else {
      this.api.stage.innerHTML =
        '<div style="width:100%; max-width:348px; margin:0 auto; background:#04130f; border:2.5px solid #f59e0b; border-radius:18px; padding:12px;">' +
          '<div style="display:flex; justify-content:space-between; font-size:12px; font-weight:900; color:#fde047; margin-bottom:8px;">' +
            '<span id="wmHudLeft">⏱ 60s</span>' +
            '<span id="wmHudRight">🐹 +10 | 👑 +30 | 💣 -20</span>' +
          '</div>' +
          '<div id="wmGrid0" style="display:grid; grid-template-columns:repeat(3, 1fr); gap:10px;"></div>' +
        '</div>';
      this.api.controls.innerHTML = '<div style="text-align:center; color:#fde047; font-size:12.5px; font-weight:800; padding-bottom:24px;">🔨 গর্ত থেকে বের হওয়া 🐹 ও 👑-এ দ্রুত ট্যাপ করুন! 💣 এড়িয়ে চলুন!</div>';
    }

    this.renderGrids();
    this.updateHUD();

    const tickMs = Math.max(260, 440 - this.level * 12);
    this.loopTimer = setInterval(() => this.tickWorld(), tickMs);
    this.secTimer = setInterval(() => this.tickSecond(), 1000);
  },

  tickSecond() {
    if (window.isGamePaused || this.gameEnded) return;
    this.timeLeft--;
    this.updateHUD();
    if (this.timeLeft <= 0) {
      this.gameEnded = true;
      clearInterval(this.loopTimer);
      clearInterval(this.secTimer);
      SFX.win();

      if (!this.is2P && !this.isBot) {
        if (this.scores.at(0) >= this.targetScore) {
          if (this.level < 12) {
            if (this.api.unlockLevel) this.api.unlockLevel(this.level + 1);
            Core.toast(`🎉 Whack Stage ${this.level} Cleared!`);
            this.level++;
            return this.setupArena();
          }
          return this.api.onWin('🔵 P1 (Whack-A-Mole Grandmaster!)');
        }
        Core.toast('⏰ সময় শেষ! টার্গেট পূর্ণ হয়নি, আবার চেষ্টা করুন');
        return this.setupArena();
      }

      const s0 = this.scores.at(0);
      const s1 = this.scores.at(1);
      const winTxt = s0 >= s1
        ? (this.isBot ? `🔵 আপনি জয়ী! (${s0} vs ${s1} pts)` : `🔵 P1 জয়ী! (${s0} vs ${s1} pts)`)
        : (this.isBot ? `🤖 Smart Bot জয়ী! (${s1} vs ${s0} pts)` : `🔴 P2 জয়ী! (${s1} vs ${s0} pts)`);
      if (this.isOnline) this.api.syncMove({ type: 'win', winnerText: winTxt });
      return this.api.onWin(winTxt);
    }
  },
  spawnInBoard(holes) {
    holes.forEach((h) => {
      if (h.ttl > 0) {
        h.ttl--;
        if (h.ttl <= 0) h.type = 'none';
      }
    });
    const emptyIdx = holes.map((h, i) => (h.type === 'none' ? i : -1)).filter((i) => i !== -1);
    if (emptyIdx.length > 0 && Math.random() < 0.78) {
      const pick = emptyIdx.at(Math.floor(Math.random() * emptyIdx.length));
      const r = Math.random();
      const kind = r < 0.62 ? 'mole' : (r < 0.82 ? 'king' : 'bomb');
      holes[pick] = { type: kind, ttl: 3 };
    }
  },
  tickWorld() {
    if (window.isGamePaused || this.gameEnded) return;
    this.spawnInBoard(this.holes0);
    if (this.isPass2P) this.spawnInBoard(this.holes1);

    if (this.isBot) {
      const good = this.holes0.map((h, i) => (h.type === 'mole' || h.type === 'king' ? i : -1)).filter((i) => i !== -1);
      if (good.length > 0 && Math.random() < 0.58) {
        const target = good.at(Math.floor(Math.random() * good.length));
        const pts = this.holes0[target].type === 'king' ? 30 : 10;
        this.scores.splice(1, 1, this.scores.at(1) + pts);
        this.updateHUD();
      } else if (Math.random() < 0.08) {
        this.scores.splice(1, 1, Math.max(0, this.scores.at(1) - 20));
        this.updateHUD();
      }
    }

    this.renderGrids();
  },
  whack(boardIdx, holeIdx) {
    if (window.isGamePaused || this.gameEnded) return;
    const holes = boardIdx === 1 ? this.holes1 : this.holes0;
    const h = holes.at(holeIdx);
    if (!h || h.type === 'none') return;

    const scorer = this.isPass2P ? boardIdx : (this.isOnline ? this.mySlot : 0);
    if (h.type === 'bomb') {
      SFX.capture();
      this.scores.splice(scorer, 1, Math.max(0, this.scores.at(scorer) - 20));
      Core.toast('💥 বোমায় লেগেছে! -20 pts');
    } else if (h.type === 'king') {
      SFX.goal();
      this.scores.splice(scorer, 1, this.scores.at(scorer) + 30);
    } else {
      SFX.coin();
      this.scores.splice(scorer, 1, this.scores.at(scorer) + 10);
    }

    h.type = 'none';
    h.ttl = 0;
    this.renderGrids();
    this.updateHUD();

    if (this.isOnline) {
      this.api.syncMove({ type: 'score', slot: this.mySlot, score: this.scores.at(this.mySlot) });
    }
  },
  onRemoteState(st) {
    if (!st || this.gameEnded) return;
    if (st.type === 'win') {
      this.gameEnded = true;
      clearInterval(this.loopTimer);
      clearInterval(this.secTimer);
      return this.api.onWin(st.winnerText);
    }
    if (st.type === 'score' && typeof st.slot === 'number') {
      this.scores.splice(st.slot, 1, st.score);
      this.updateHUD();
    }
  },

  updateHUD() {
    const s0El = document.getElementById('wmS0');
    const s1El = document.getElementById('wmS1');
    const t0El = document.getElementById('wmT0');
    const t1El = document.getElementById('wmT1');
    if (s0El) s0El.innerText = String(this.scores.at(0));
    if (s1El) s1El.innerText = String(this.scores.at(1));
    if (t0El) t0El.innerText = String(this.timeLeft);
    if (t1El) t1El.innerText = String(this.timeLeft);

    const hl = document.getElementById('wmHudLeft');
    if (hl) hl.innerText = `⏱ ${this.timeLeft}s`;

    if (this.is2P) {
      this.api.setTurn(`⏱ ${this.timeLeft}s • 1v1`, '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.isBot) {
      this.api.setTurn(`⏱ ${this.timeLeft}s vs Bot`, '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `You: ${this.scores.at(0)} | Bot: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`Stage ${this.level}/12 • ⏱ ${this.timeLeft}s`, '#d97706');
      this.api.updateScore(this.scores.at(0), 0, `Score: ${this.scores.at(0)}/${this.targetScore}`);
    }
  },
  renderSingleGrid(elId, boardIdx, holes) {
    const el = document.getElementById(elId);
    if (!el) return;
    const hPx = this.isPass2P ? 54 : 78;
    el.innerHTML = holes.map((h, idx) => {
      const icon = h.type === 'mole' ? '🐹' : (h.type === 'king' ? '👑' : (h.type === 'bomb' ? '💣' : '🕳️'));
      const bg = h.type === 'king'
        ? 'radial-gradient(circle, #fef08a, #ca8a04)'
        : (h.type === 'mole' ? 'radial-gradient(circle, #fde68a, #92400e)' : (h.type === 'bomb' ? 'radial-gradient(circle, #fca5a5, #991b1b)' : '#1e293b'));
      const bdr = h.type === 'none' ? '2px solid #475569' : '2.5px solid #fde047';
      return `<div onpointerdown="GameModules.memoryflip.whack(${boardIdx},${idx})" style="height:${hPx}px; border-radius:16px; background:${bg}; border:${bdr}; display:flex; align-items:center; justify-content:center; font-size:${this.isPass2P ? 26 : 34}px; cursor:pointer; user-select:none; box-shadow:inset 0 4px 10px rgba(0,0,0,0.5);">${icon}</div>`;
    }).join('');
  },
  renderGrids() {
    this.renderSingleGrid('wmGrid0', 0, this.holes0);
    if (this.isPass2P) this.renderSingleGrid('wmGrid1', 1, this.holes1);
  },
  destroy() {
    this.gameEnded = true;
    clearInterval(this.loopTimer);
    clearInterval(this.secTimer);
  }
};
