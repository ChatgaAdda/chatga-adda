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

    if (api && api.unlockLevel) {
      for (let lv = 1; lv <= 12; lv++) api.unlockLevel(lv);
    }

    api.stage.innerHTML = `<canvas id="pmCanvas" width="330" height="330" style="width:100%; max-width:345px; height:auto; border-radius:16px; border:2.5px solid #f59e0b; touch-action:none;"></canvas>`;
    const mySlot = this.isOnline ? this.mySlot : 0;
    api.controls.innerHTML =
      '<div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px; max-width:250px; margin:0 auto; padding-bottom:24px;">' +
        '<div></div>' +
        `<button class="pad-btn" style="height:48px; font-size:20px;" onpointerdown="GameModules.penalty.setDir(${mySlot},0,-1)">▲</button>` +
        '<div></div>' +
        `<button class="pad-btn" style="height:48px; font-size:20px;" onpointerdown="GameModules.penalty.setDir(${mySlot},-1,0)">◀</button>` +
        `<button class="pad-btn" style="height:48px; font-size:20px;" onpointerdown="GameModules.penalty.setDir(${mySlot},0,1)">▼</button>` +
        `<button class="pad-btn" style="height:48px; font-size:20px;" onpointerdown="GameModules.penalty.setDir(${mySlot},1,0)">▶</button>` +
      '</div>';

    this.canvas = document.getElementById('pmCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();

    let sx = 0, sy = 0;
    this.canvas.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
    this.canvas.addEventListener('pointerup', (e) => {
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.hypot(dx, dy) < 16) return;
      if (Math.abs(dx) > Math.abs(dy)) this.setDir(mySlot, dx > 0 ? 1 : -1, 0);
      else this.setDir(mySlot, 0, dy > 0 ? 1 : -1);
    });

    this.setupMaze();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupMaze() {
    this.gameEnded = false;
    this.tick = 0;
    this.powerTimer = 0;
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
      { r: 1, c: 1, dr: 0, dc: 1, nextDr: 0, nextDc: 1, color: '#fde047', alive: true },
      { r: 1, c: 13, dr: 0, dc: -1, nextDr: 0, nextDc: -1, color: '#38bdf8', alive: true }
    );
    this.ghosts = new Array(
      { r: 7, c: 7, dr: -1, dc: 0, color: '#ef4444' },
      { r: 7, c: 6, dr: 0, dc: -1, color: '#ec4899' }
    );
    if (this.level >= 4) this.ghosts.push({ r: 7, c: 8, dr: 0, dc: 1, color: '#a855f7' });
    this.updateHUD();
  },
  setDir(slot, dx, dy, fromRemote = false) {
    if (window.isGamePaused || this.gameEnded) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    const rn = this.runners.at(slot);
    if (!rn) return;
    rn.nextDc = dx;
    rn.nextDr = dy;
    if (this.isOnline && !fromRemote) {
      this.api.syncMove({ type: 'dir', slot, dx, dy });
    }
  },
  canStep(r, c) {
    return r >= 0 && r < this.rows && c >= 0 && c < this.cols && !this.walls[r][c];
  },
  updateHUD() {
    if (this.isOnline) {
      this.api.setTurn(this.mySlot === 0 ? '🟡 You vs 🔵 Rival' : '🔵 You vs 🟡 Rival', '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🟡 P1: ${this.scores.at(0)} | 🔵 P2: ${this.scores.at(1)}`);
    } else if (this.is2P || this.isBot) {
      this.api.setTurn('Pac-Maze Gold Rush', '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🟡 You: ${this.scores.at(0)} | 🔵 ${this.isBot ? 'Bot' : 'P2'}: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`Maze ${this.level}/12`, '#d97706');
      this.api.updateScore(this.scores.at(0), 0, `Gold Left: ${this.totalDots} • Score: ${this.scores.at(0)}`);
    }
  },
  onRemoteState(st) {
    if (!st || this.gameEnded) return;
    if (st.type === 'win') {
      this.gameEnded = true;
      cancelAnimationFrame(this.raf);
      return this.api.onWin(st.winnerText);
    }
    if (st.type === 'dir') {
      this.setDir(st.slot, st.dx, st.dy, true);
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (Array.isArray(st.scores)) this.scores = st.scores;
      if (typeof st.totalDots === 'number') this.totalDots = st.totalDots;
      if (typeof st.powerTimer === 'number') this.powerTimer = st.powerTimer;
      if (Array.isArray(st.dots)) this.dots = st.dots;
      if (Array.isArray(st.runners)) st.runners.forEach((rd, i) => Object.assign(this.runners.at(i), rd));
      if (Array.isArray(st.ghosts)) st.ghosts.forEach((gd, i) => { if (this.ghosts.at(i)) Object.assign(this.ghosts.at(i), gd); });
      this.updateHUD();
    }
  },
  stepEntities() {
    const count = (this.is2P || this.isBot) ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const rn = this.runners.at(i);
      if (!rn || !rn.alive) continue;

      if (i === 1 && this.isBot) {
        const dirs = new Array({ dr: -1, dc: 0 }, { dr: 1, dc: 0 }, { dr: 0, dc: -1 }, { dr: 0, dc: 1 });
        const valid = dirs.filter((d) => this.canStep(rn.r + d.dr, rn.c + d.dc) && !(d.dr === -rn.dr && d.dc === -rn.dc));
        const pool = valid.length > 0 ? valid : dirs.filter((d) => this.canStep(rn.r + d.dr, rn.c + d.dc));
        const dotPick = pool.find((d) => this.dots[rn.r + d.dr][rn.c + d.dc] > 0);
        const pick = dotPick || pool.at(Math.floor(Math.random() * pool.length));
        if (pick) { rn.nextDr = pick.dr; rn.nextDc = pick.dc; }
      }

      if (this.canStep(rn.r + rn.nextDr, rn.c + rn.nextDc)) {
        rn.dr = rn.nextDr;
        rn.dc = rn.nextDc;
      }
      if (this.canStep(rn.r + rn.dr, rn.c + rn.dc)) {
        rn.r += rn.dr;
        rn.c += rn.dc;
      }

      const dVal = this.dots[rn.r][rn.c];
      if (dVal > 0) {
        this.dots[rn.r][rn.c] = 0;
        this.totalDots--;
        if (dVal === 2) {
          this.powerTimer = 45;
          SFX.goal();
          this.scores.splice(i, 1, this.scores.at(i) + 30);
          if (i === 0) Core.toast('⚡ SUPER POWER! ভূত ধরলে +50 বোনাস!');
        } else {
          SFX.coin();
          this.scores.splice(i, 1, this.scores.at(i) + 10);
        }
        this.updateHUD();
      }
    }

    this.ghosts.forEach((gh) => {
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

      for (let i = 0; i < count; i++) {
        const rn = this.runners.at(i);
        if (rn && rn.alive && rn.r === gh.r && rn.c === gh.c) {
          if (this.powerTimer > 0) {
            SFX.goal();
            gh.r = 7; gh.c = 7;
            this.scores.splice(i, 1, this.scores.at(i) + 50);
            Core.spawnParticles(this.particles, rn.c * 22 + 11, rn.r * 22 + 11, '#38bdf8', 18);
            if (i === 0) Core.toast('👻 ভূত ধরা পড়েছে! +50 Bonus!');
            this.updateHUD();
          } else {
            SFX.capture();
            Core.spawnParticles(this.particles, rn.c * 22 + 11, rn.r * 22 + 11, '#ef4444', 20);
            rn.r = 1;
            rn.c = i === 0 ? 1 : 13;
            this.scores.splice(i, 1, Math.max(0, this.scores.at(i) - 20));
            if (i === 0) Core.toast('👻 ভূতে ধরেছে! -20 pts');
            this.updateHUD();
          }
        }
      }
    });

    if (this.powerTimer > 0) this.powerTimer--;

    if (this.totalDots <= 0) {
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
        return this.api.onWin('🟡 P1 (Pac-Maze Grandmaster!)');
      }

      this.gameEnded = true;
      cancelAnimationFrame(this.raf);
      const s0 = this.scores.at(0), s1 = this.scores.at(1);
      const winTxt = s0 >= s1
        ? (this.isBot ? `🟡 আপনি জয়ী! (${s0} vs ${s1})` : `🟡 P1 জয়ী! (${s0} vs ${s1})`)
        : (this.isBot ? `🤖 Smart Bot জয়ী! (${s1} vs ${s0})` : `🔵 P2 জয়ী! (${s1} vs ${s0})`);
      if (this.isOnline) this.api.syncMove({ type: 'win', winnerText: winTxt });
      return this.api.onWin(winTxt);
    }
  },
  loop() {
    if (!this.canvas || this.gameEnded) return;
    const now = performance.now();
    if (!window.isGamePaused) {
      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        this.tick++;
        const stepRate = Math.max(9, 14 - Math.floor(this.level / 3));
        if (this.tick % stepRate === 0) {
          this.stepEntities();
          if (this.isOnline && now - this.lastSync > 60) {
            this.lastSync = now;
            this.api.syncMove({ type: 'sync', scores: this.scores, totalDots: this.totalDots, powerTimer: this.powerTimer, dots: this.dots, runners: this.runners, ghosts: this.ghosts });
          }
        }
      }
    }

    const ctx = this.ctx;
    ctx.fillStyle = '#04130f'; ctx.fillRect(0, 0, 330, 330);
    const sz = this.cell;

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.walls[r][c]) {
          ctx.fillStyle = '#065f46';
          ctx.fillRect(c * sz + 1, r * sz + 1, sz - 2, sz - 2);
          ctx.strokeStyle = '#10b981'; ctx.lineWidth = 1;
          ctx.strokeRect(c * sz + 1, r * sz + 1, sz - 2, sz - 2);
        } else if (this.dots[r][c] === 1) {
          ctx.fillStyle = '#fde047';
          ctx.beginPath(); ctx.arc(c * sz + 11, r * sz + 11, 2.8, 0, Math.PI * 2); ctx.fill();
        } else if (this.dots[r][c] === 2) {
          ctx.fillStyle = '#f97316';
          ctx.beginPath(); ctx.arc(c * sz + 11, r * sz + 11, 6, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#fde047'; ctx.lineWidth = 1.5; ctx.stroke();
        }
      }
    }

    const drawCount = (this.is2P || this.isBot) ? 2 : 1;
    for (let i = 0; i < drawCount; i++) {
      const rn = this.runners.at(i);
      if (!rn) continue;
      ctx.fillStyle = rn.color;
      ctx.beginPath(); ctx.arc(rn.c * sz + 11, rn.r * sz + 11, 8.5, 0.25 * Math.PI, 1.75 * Math.PI);
      ctx.lineTo(rn.c * sz + 11, rn.r * sz + 11); ctx.closePath(); ctx.fill();
    }

    this.ghosts.forEach((gh) => {
      ctx.fillStyle = this.powerTimer > 0 ? '#2563eb' : gh.color;
      ctx.beginPath(); ctx.arc(gh.c * sz + 11, gh.r * sz + 10, 8.5, Math.PI, 0);
      ctx.lineTo(gh.c * sz + 19.5, gh.r * sz + 19); ctx.lineTo(gh.c * sz + 2.5, gh.r * sz + 19); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(gh.c * sz + 8, gh.r * sz + 9, 2, 0, Math.PI * 2); ctx.arc(gh.c * sz + 14, gh.r * sz + 9, 2, 0, Math.PI * 2); ctx.fill();
    });

    Core.updateAndDrawParticles(ctx, this.particles);
    if (!this.gameEnded) this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
