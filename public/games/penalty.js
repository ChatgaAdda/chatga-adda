window.GameModules = window.GameModules || {};
window.GameModules.penalty = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.isBot = !this.is2P && api.mode !== 'solo';
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.scores = new Array(0, 0);
    this.gameEnded = false;
    this.lastSync = 0;
    this.holdTimers = new Array(null, null);

    if (api && api.unlockLevel) {
      for (let lv = 1; lv <= 12; lv++) api.unlockLevel(lv);
    }

    api.stage.innerHTML = `<canvas id="pmCanvas" width="330" height="330" style="width:100%; max-width:345px; height:auto; border-radius:16px; border:2.5px solid #38bdf8; touch-action:none;"></canvas>`;

    const makePad = (slot, color) =>
      `<div style="display:grid; grid-template-columns:repeat(3, 44px); gap:5px; justify-content:center;">` +
        '<div></div>' +
        `<button class="pad-btn" style="height:42px; font-size:17px; border-color:${color};" onpointerdown="GameModules.penalty.startHold(${slot},0,-1)" onpointerup="GameModules.penalty.stopHold(${slot})" onpointerleave="GameModules.penalty.stopHold(${slot})" onpointercancel="GameModules.penalty.stopHold(${slot})">▲</button>` +
        '<div></div>' +
        `<button class="pad-btn" style="height:42px; font-size:17px; border-color:${color};" onpointerdown="GameModules.penalty.startHold(${slot},-1,0)" onpointerup="GameModules.penalty.stopHold(${slot})" onpointerleave="GameModules.penalty.stopHold(${slot})" onpointercancel="GameModules.penalty.stopHold(${slot})">◀</button>` +
        `<button class="pad-btn" style="height:42px; font-size:17px; border-color:${color};" onpointerdown="GameModules.penalty.startHold(${slot},0,1)" onpointerup="GameModules.penalty.stopHold(${slot})" onpointerleave="GameModules.penalty.stopHold(${slot})" onpointercancel="GameModules.penalty.stopHold(${slot})">▼</button>` +
        `<button class="pad-btn" style="height:42px; font-size:17px; border-color:${color};" onpointerdown="GameModules.penalty.startHold(${slot},1,0)" onpointerup="GameModules.penalty.stopHold(${slot})" onpointerleave="GameModules.penalty.stopHold(${slot})" onpointercancel="GameModules.penalty.stopHold(${slot})">▶</button>` +
      '</div>';

    if (api.mode === 'offline_p2') {
      api.controls.innerHTML =
        '<div style="display:flex; justify-content:space-around; align-items:center; gap:8px; padding-bottom:24px;">' +
          `<div><div style="text-align:center; font-size:10px; font-weight:900; color:#38bdf8; margin-bottom:2px;">🥷 P1</div>${makePad(0, '#38bdf8')}</div>` +
          '<div style="width:2px; height:84px; background:#f59e0b;"></div>' +
          `<div><div style="text-align:center; font-size:10px; font-weight:900; color:#f43f5e; margin-bottom:2px;">🦸 P2</div>${makePad(1, '#f43f5e')}</div>` +
        '</div>';
    } else {
      const mySlot = this.isOnline ? this.mySlot : 0;
      api.controls.innerHTML = `<div style="padding-bottom:24px;">${makePad(mySlot, '#38bdf8')}</div>`;
    }

    this.canvas = document.getElementById('pmCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();

    let sx = 0, sy = 0;
    const swipeSlot = this.isOnline ? this.mySlot : 0;
    this.canvas.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
    this.canvas.addEventListener('pointerup', (e) => {
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.hypot(dx, dy) < 15) return;
      if (Math.abs(dx) > Math.abs(dy)) this.stepPlayer(swipeSlot, dx > 0 ? 1 : -1, 0, false);
      else this.stepPlayer(swipeSlot, 0, dy > 0 ? 1 : -1, false);
    });

    this.setupMaze();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  startHold(slot, dx, dy) {
    this.stopHold(slot);
    this.stepPlayer(slot, dx, dy, false);
    this.holdTimers[slot] = setInterval(() => {
      if (!window.isGamePaused && !this.gameEnded) {
        this.stepPlayer(slot, dx, dy, false);
      }
    }, 145);
  },
  stopHold(slot) {
    if (this.holdTimers[slot]) {
      clearInterval(this.holdTimers[slot]);
      this.holdTimers[slot] = null;
    }
  },
  setupMaze() {
    this.gameEnded = false;
    this.tick = 0;
    this.freezeTimer = 0;
    this.bonusGem = { active: false, r: 7, c: 7, timer: 120 };
    const baseMap = new Array(
      '###############',
      '#P..o.....o..E#',
      '#.###.###.###.#',
      '#.............#',
      '#.###.#.#.###.#',
      '#.....#.#.....#',
      '###.###.###.###',
      '#......G......#',
      '###.###.###.###',
      '#.....#.#.....#',
      '#.###.#.#.###.#',
      '#.............#',
      '#.###.###.###.#',
      '#o...........o#',
      '###############'
    );
    this.rows = baseMap.length;
    this.cols = baseMap.at(0).length;
    this.cell = 22;
    this.walls = Array.from({ length: this.rows }, () => Array(this.cols).fill(false));
    this.dots = Array.from({ length: this.rows }, () => Array(this.cols).fill(0));
    this.totalDots = 0;

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const ch = baseMap.at(r).at(c);
        if (ch === '#') this.walls[r][c] = true;
        else if (ch === '.') { this.dots[r][c] = 1; this.totalDots++; }
        else if (ch === 'o') { this.dots[r][c] = 2; this.totalDots++; }
      }
    }

    this.runners = new Array(
      { r: 1, c: 1, icon: '🥷', color: '#38bdf8' },
      { r: 1, c: 13, icon: '🦸', color: '#f43f5e' }
    );
    this.ghosts = new Array(
      { r: 7, c: 7, dr: -1, dc: 0 },
      { r: 7, c: 6, dr: 0, dc: -1 }
    );
    if (this.level >= 4) this.ghosts.push({ r: 7, c: 8, dr: 0, dc: 1 });
    this.updateHUD();
  },
  canStep(r, c) {
    return r >= 0 && r < this.rows && c >= 0 && c < this.cols && !this.walls[r][c];
  },
  stepPlayer(slot, dx, dy, fromRemote = false) {
    if (window.isGamePaused || this.gameEnded) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    const rn = this.runners.at(slot);
    if (!rn) return;

    const nr = rn.r + dy;
    const nc = rn.c + dx;
    if (!this.canStep(nr, nc)) return;

    rn.r = nr;
    rn.c = nc;

    if (this.isOnline && !fromRemote) {
      this.api.syncMove({ type: 'step', slot, r: rn.r, c: rn.c });
    }

    const dVal = this.dots[rn.r][rn.c];
    if (dVal > 0) {
      this.dots[rn.r][rn.c] = 0;
      this.totalDots--;
      if (dVal === 2) {
        this.freezeTimer = 35;
        SFX.goal();
        this.scores.splice(slot, 1, this.scores.at(slot) + 30);
        Core.spawnParticles(this.particles, rn.c * 22 + 11, rn.r * 22 + 11, '#38bdf8', 16);
        if (slot === 0) Core.toast('❄️ FREEZE CRYSTAL! দানব জমে গেছে (+30)!');
      } else {
        SFX.coin();
        this.scores.splice(slot, 1, this.scores.at(slot) + 10);
      }
      this.updateHUD();
    }

    if (this.bonusGem.active && rn.r === this.bonusGem.r && rn.c === this.bonusGem.c) {
      this.bonusGem.active = false;
      this.bonusGem.timer = 180;
      SFX.goal();
      this.scores.splice(slot, 1, this.scores.at(slot) + 50);
      Core.spawnParticles(this.particles, rn.c * 22 + 11, rn.r * 22 + 11, '#fde047', 22);
      if (slot === 0) Core.toast('💎 রাজকীয় হীরা সংগ্রহ! +50 Bonus!');
      this.updateHUD();
    }

    this.checkMazeCompletion();
  },
  updateHUD() {
    if (this.isOnline) {
      this.api.setTurn(this.mySlot === 0 ? '🥷 You vs 🦸 Rival' : '🦸 You vs 🥷 Rival', '#0284c7');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🥷 P1: ${this.scores.at(0)} | 🦸 P2: ${this.scores.at(1)}`);
    } else if (this.is2P || this.isBot) {
      this.api.setTurn('Gem Hunter Maze', '#0284c7');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🥷 You: ${this.scores.at(0)} | 🦸 ${this.isBot ? 'Bot' : 'P2'}: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`Maze ${this.level}/12`, '#0284c7');
      this.api.updateScore(this.scores.at(0), 0, `Gems Left: ${this.totalDots} • Score: ${this.scores.at(0)}`);
    }
  },
  onRemoteState(st) {
    if (!st || this.gameEnded) return;
    if (st.type === 'win') {
      this.gameEnded = true;
      cancelAnimationFrame(this.raf);
      return this.api.onWin(st.winnerText);
    }
    if (st.type === 'step') {
      const rn = this.runners.at(st.slot);
      if (rn) {
        rn.r = st.r;
        rn.c = st.c;
        if (this.dots[rn.r][rn.c] > 0) {
          this.dots[rn.r][rn.c] = 0;
          this.totalDots--;
        }
      }
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (Array.isArray(st.scores)) this.scores = st.scores;
      if (typeof st.totalDots === 'number') this.totalDots = st.totalDots;
      if (typeof st.freezeTimer === 'number') this.freezeTimer = st.freezeTimer;
      if (st.bonusGem) Object.assign(this.bonusGem, st.bonusGem);
      if (Array.isArray(st.dots)) this.dots = st.dots;
      if (Array.isArray(st.ghosts)) st.ghosts.forEach((gd, i) => { if (this.ghosts.at(i)) Object.assign(this.ghosts.at(i), gd); });
      this.updateHUD();
    }
  },
  checkMazeCompletion() {
    if (this.totalDots > 0 || this.gameEnded) return;
    SFX.win();
    if (!this.is2P && !this.isBot) {
      if (this.level < 12) {
        if (this.api.unlockLevel) this.api.unlockLevel(this.level + 1);
        Core.toast(`🎉 Maze ${this.level} Cleared!`);
        this.level++;
        return this.setupMaze();
      }
      this.gameEnded = true;
      cancelAnimationFrame(this.raf);
      return this.api.onWin('🥷 P1 (Gem Hunter Grandmaster!)');
    }

    this.gameEnded = true;
    cancelAnimationFrame(this.raf);
    const s0 = this.scores.at(0), s1 = this.scores.at(1);
    const winTxt = s0 >= s1
      ? (this.isBot ? `🥷 আপনি জয়ী! (${s0} vs ${s1})` : `🥷 P1 জয়ী! (${s0} vs ${s1})`)
      : (this.isBot ? `🤖 Smart Bot জয়ী! (${s1} vs ${s0})` : `🦸 P2 জয়ী! (${s1} vs ${s0})`);
    if (this.isOnline) this.api.syncMove({ type: 'win', winnerText: winTxt });
    return this.api.onWin(winTxt);
  },
  stepWorldTick() {
    const count = (this.is2P || this.isBot) ? 2 : 1;

    if (this.isBot) {
      const botRn = this.runners.at(1);
      const dirs = new Array({ dr: -1, dc: 0 }, { dr: 1, dc: 0 }, { dr: 0, dc: -1 }, { dr: 0, dc: 1 });
      const valid = dirs.filter((d) => this.canStep(botRn.r + d.dr, botRn.c + d.dc));
      const dotPick = valid.find((d) => this.dots[botRn.r + d.dr][botRn.c + d.dc] > 0);
      const pick = dotPick || valid.at(Math.floor(Math.random() * valid.length));
      if (pick) this.stepPlayer(1, pick.dc, pick.dr, true);
    }

    if (!this.bonusGem.active) {
      this.bonusGem.timer--;
      if (this.bonusGem.timer <= 0) {
        this.bonusGem.active = true;
        this.bonusGem.r = 7;
        this.bonusGem.c = 7;
      }
    }

    this.ghosts.forEach((gh) => {
      if (this.freezeTimer <= 0) {
        const dirs = new Array({ dr: -1, dc: 0 }, { dr: 1, dc: 0 }, { dr: 0, dc: -1 }, { dr: 0, dc: 1 });
        const valid = dirs.filter((d) => this.canStep(gh.r + d.dr, gh.c + d.dc) && !(d.dr === -gh.dr && d.dc === -gh.dc));
        const pool = valid.length > 0 ? valid : dirs.filter((d) => this.canStep(gh.r + d.dr, gh.c + d.dc));
        if (pool.length > 0) {
          const pick = pool.at(Math.floor(Math.random() * pool.length));
          gh.dr = pick.dr;
          gh.dc = pick.dc;
          gh.r += gh.dr;
          gh.c += gh.dc;
        }
      }

      for (let i = 0; i < count; i++) {
        const rn = this.runners.at(i);
        if (rn && rn.r === gh.r && rn.c === gh.c) {
          if (this.freezeTimer > 0) {
            SFX.goal();
            gh.r = 7; gh.c = 7;
            this.scores.splice(i, 1, this.scores.at(i) + 50);
            Core.spawnParticles(this.particles, rn.c * 22 + 11, rn.r * 22 + 11, '#38bdf8', 18);
            if (i === 0) Core.toast('❄️ জমে থাকা দানব ধরা পড়েছে! +50 Bonus!');
            this.updateHUD();
          } else {
            SFX.capture();
            Core.spawnParticles(this.particles, rn.c * 22 + 11, rn.r * 22 + 11, '#ef4444', 20);
            rn.r = 1;
            rn.c = i === 0 ? 1 : 13;
            this.scores.splice(i, 1, Math.max(0, this.scores.at(i) - 20));
            if (i === 0) Core.toast('👾 প্রহরী দানবে ধরেছে! -20 pts');
            this.updateHUD();
          }
        }
      }
    });

    if (this.freezeTimer > 0) this.freezeTimer--;
  },
  loop() {
    if (!this.canvas || this.gameEnded) return;
    const now = performance.now();
    if (!window.isGamePaused) {
      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        this.tick++;
        const stepRate = Math.max(12, 18 - Math.floor(this.level / 3));
        if (this.tick % stepRate === 0) {
          this.stepWorldTick();
          if (this.isOnline && now - this.lastSync > 60) {
            this.lastSync = now;
            this.api.syncMove({ type: 'sync', scores: this.scores, totalDots: this.totalDots, freezeTimer: this.freezeTimer, bonusGem: this.bonusGem, dots: this.dots, ghosts: this.ghosts });
          }
        }
      }
    }

    const ctx = this.ctx;
    ctx.fillStyle = '#071326'; ctx.fillRect(0, 0, 330, 330);
    const sz = this.cell;

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.walls[r][c]) {
          ctx.fillStyle = '#1e3a8a';
          ctx.fillRect(c * sz + 1, r * sz + 1, sz - 2, sz - 2);
          ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.2;
          ctx.strokeRect(c * sz + 1, r * sz + 1, sz - 2, sz - 2);
        } else if (this.dots[r][c] === 1) {
          ctx.fillStyle = '#fde047';
          ctx.beginPath(); ctx.arc(c * sz + 11, r * sz + 11, 2.8, 0, Math.PI * 2); ctx.fill();
        } else if (this.dots[r][c] === 2) {
          ctx.font = '13px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('❄️', c * sz + 11, r * sz + 12);
        }
      }
    }

    if (this.bonusGem.active) {
      ctx.font = '15px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('💎', this.bonusGem.c * sz + 11, this.bonusGem.r * sz + 12);
    }

    const drawCount = (this.is2P || this.isBot) ? 2 : 1;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < drawCount; i++) {
      const rn = this.runners.at(i);
      if (!rn) continue;
      ctx.fillStyle = rn.color;
      ctx.beginPath(); ctx.arc(rn.c * sz + 11, rn.r * sz + 11, 9.5, 0, Math.PI * 2); ctx.fill();
      ctx.font = '13px sans-serif';
      ctx.fillText(rn.icon, rn.c * sz + 11, rn.r * sz + 12);
    }

    this.ghosts.forEach((gh) => {
      ctx.font = '15px sans-serif';
      ctx.fillText(this.freezeTimer > 0 ? '🧊' : '👾', gh.c * sz + 11, gh.r * sz + 12);
    });

    Core.updateAndDrawParticles(ctx, this.particles);
    if (!this.gameEnded) this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() {
    cancelAnimationFrame(this.raf);
    this.stopHold(0);
    this.stopHold(1);
    this.canvas = null;
  }
};
