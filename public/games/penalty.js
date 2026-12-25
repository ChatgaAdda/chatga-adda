window.GameModules = window.GameModules || {};
window.GameModules.penalty = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.isPass2P = api.mode === 'offline_p2';
    this.is2P = this.isPass2P || this.isOnline;
    this.isBot = !this.is2P && api.mode !== 'solo';
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.scores = new Array(0, 0);
    this.lives = new Array(3, 3);
    this.gameEnded = false;
    this.lastSync = 0;
    this.holdTimers = new Array(null, null);

    if (api && api.unlockLevel) {
      for (let lv = 1; lv <= 12; lv++) api.unlockLevel(lv);
    }

    const makePad = (slot, color, flip180) => {
      const upDir = flip180 ? 1 : -1;
      const downDir = flip180 ? -1 : 1;
      const leftDir = flip180 ? 1 : -1;
      const rightDir = flip180 ? -1 : 1;
      return (
        `<div style="display:grid; grid-template-columns:repeat(3, 56px); gap:15px; justify-content:center; ${flip180 ? 'transform:rotate(180deg);' : ''}">` +
          '<div></div>' +
          `<button class="pad-btn" style="height:48px; font-size:19px; border-radius:13px; border:2px solid ${color};" onpointerdown="GameModules.penalty.startHold(${slot},0,${upDir})" onpointerup="GameModules.penalty.stopHold(${slot})" onpointerleave="GameModules.penalty.stopHold(${slot})" onpointercancel="GameModules.penalty.stopHold(${slot})">▲</button>` +
          '<div></div>' +
          `<button class="pad-btn" style="height:48px; font-size:19px; border-radius:13px; border:2px solid ${color};" onpointerdown="GameModules.penalty.startHold(${slot},${leftDir},0)" onpointerup="GameModules.penalty.stopHold(${slot})" onpointerleave="GameModules.penalty.stopHold(${slot})" onpointercancel="GameModules.penalty.stopHold(${slot})">◀</button>` +
          `<button class="pad-btn" style="height:48px; font-size:19px; border-radius:13px; border:2px solid ${color};" onpointerdown="GameModules.penalty.startHold(${slot},0,${downDir})" onpointerup="GameModules.penalty.stopHold(${slot})" onpointerleave="GameModules.penalty.stopHold(${slot})" onpointercancel="GameModules.penalty.stopHold(${slot})">▼</button>` +
          `<button class="pad-btn" style="height:48px; font-size:19px; border-radius:13px; border:2px solid ${color};" onpointerdown="GameModules.penalty.startHold(${slot},${rightDir},0)" onpointerup="GameModules.penalty.stopHold(${slot})" onpointerleave="GameModules.penalty.stopHold(${slot})" onpointercancel="GameModules.penalty.stopHold(${slot})">▶</button>` +
        '</div>'
      );
    };

    if (this.isPass2P) {
      api.controls.innerHTML = '';
      api.stage.innerHTML =
        '<div style="width:100%; max-width:356px; margin:0 auto; display:flex; flex-direction:column; gap:10px; align-items:center;">' +
          `<div style="width:100%; display:flex; justify-content:space-between; align-items:center; background:rgba(244,63,94,0.15); border:1.5px solid #f43f5e; border-radius:14px; padding:8px 12px;">` +
            `<div style="transform:rotate(180deg); font-size:11px; font-weight:900; color:#fda4af;">🦸 P2<br><span id="pmLife1">❤️❤️❤️</span></div>` +
            makePad(1, '#f43f5e', true) +
          '</div>' +
          `<canvas id="pmCanvas" width="330" height="330" style="width:100%; max-width:295px; height:auto; border-radius:16px; border:2.5px solid #f59e0b; touch-action:none;"></canvas>` +
          `<div style="width:100%; display:flex; justify-content:space-between; align-items:center; background:rgba(56,189,248,0.15); border:1.5px solid #38bdf8; border-radius:14px; padding:8px 12px; margin-bottom:22px;">` +
            `<div style="font-size:11px; font-weight:900; color:#7dd3fc;">🥷 P1<br><span id="pmLife0">❤️❤️❤️</span></div>` +
            makePad(0, '#38bdf8', false) +
          '</div>' +
        '</div>';
    } else {
      const mySlot = this.isOnline ? this.mySlot : 0;
      api.stage.innerHTML = `<canvas id="pmCanvas" width="330" height="330" style="width:100%; max-width:345px; height:auto; border-radius:16px; border:2.5px solid #f59e0b; touch-action:none;"></canvas>`;
      api.controls.innerHTML = `<div style="padding-bottom:24px;">${makePad(mySlot, '#38bdf8', false)}</div>`;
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
    }, 150);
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
    this.exitOpen = false;
    this.exitPos = { r: 7, c: 7 };
    this.bonusGem = { active: false, r: 3, c: 7, timer: 110 };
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
      { r: 7, c: 6, dr: 0, dc: -1 },
      { r: 7, c: 8, dr: 0, dc: 1 }
    );
    if (this.level >= 3) this.ghosts.push({ r: 11, c: 7, dr: -1, dc: 0 });
    this.updateHUD();
  },
  canStep(r, c) {
    return r >= 0 && r < this.rows && c >= 0 && c < this.cols && !this.walls[r][c];
  },
  stepPlayer(slot, dx, dy, fromRemote = false) {
    if (window.isGamePaused || this.gameEnded) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    const rn = this.runners.at(slot);
    if (!rn || this.lives.at(slot) <= 0) return;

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
        this.freezeTimer = 36;
        SFX.goal();
        this.scores.splice(slot, 1, this.scores.at(slot) + 30);
        Core.spawnParticles(this.particles, rn.c * 22 + 11, rn.r * 22 + 11, '#38bdf8', 16);
        if (slot === 0) Core.toast('❄️ FREEZE! দানব জমে গেছে (+30)');
      } else {
        SFX.coin();
        this.scores.splice(slot, 1, this.scores.at(slot) + 10);
      }
      if (this.totalDots <= 0 && !this.exitOpen) {
        this.exitOpen = true;
        SFX.goal();
        Core.spawnParticles(this.particles, this.exitPos.c * 22 + 11, this.exitPos.r * 22 + 11, '#fde047', 24);
        Core.toast('🚪 মাঝখানের ঘর (Exit Door) খুলে গেছে! ঘরে প্রবেশ করুন!');
      }
      this.updateHUD();
    }

    if (this.bonusGem.active && rn.r === this.bonusGem.r && rn.c === this.bonusGem.c) {
      this.bonusGem.active = false;
      this.bonusGem.timer = 180;
      SFX.goal();
      this.scores.splice(slot, 1, this.scores.at(slot) + 50);
      Core.spawnParticles(this.particles, rn.c * 22 + 11, rn.r * 22 + 11, '#fde047', 22);
      if (slot === 0) Core.toast('💎 রাজকীয় হীরা! +50 Bonus!');
      this.updateHUD();
    }

    if (this.exitOpen && rn.r === this.exitPos.r && rn.c === this.exitPos.c) {
      this.advanceNextMaze(slot);
    }
  },
  advanceNextMaze(moverSlot) {
    if (this.gameEnded) return;
    SFX.win();
    this.scores.splice(moverSlot, 1, this.scores.at(moverSlot) + 100);
    if (this.level < 12) {
      if (this.api.unlockLevel) this.api.unlockLevel(this.level + 1);
      Core.toast(`🚪 Maze ${this.level} সম্পূর্ণ (+100)! লেভেল ${this.level + 1} শুরু (লাইফ অপরিবর্তিত)`);
      this.level++;
      if (this.isOnline && this.mySlot === 0) {
        this.api.syncMove({ type: 'next_maze', level: this.level, scores: this.scores, lives: this.lives });
      }
      this.setupMaze();
    } else {
      this.gameEnded = true;
      cancelAnimationFrame(this.raf);
      if (!this.is2P && !this.isBot) {
        return this.api.onWin('🥷 P1 (Gem Hunter Grandmaster - All 12 Mazes!)');
      }
      const s0 = this.scores.at(0), s1 = this.scores.at(1);
      const winTxt = s0 >= s1
        ? (this.isBot ? `🥷 আপনি জয়ী! (${s0} vs ${s1} pts)` : `🥷 P1 জয়ী! (${s0} vs ${s1} pts)`)
        : (this.isBot ? `🤖 Smart Bot জয়ী! (${s1} vs ${s0} pts)` : `🦸 P2 জয়ী! (${s1} vs ${s0} pts)`);
      if (this.isOnline) this.api.syncMove({ type: 'win', winnerText: winTxt });
      return this.api.onWin(winTxt);
    }
  },

  updateHUD() {
    const l0 = '❤️'.repeat(Math.max(0, this.lives.at(0)));
    const l1 = '❤️'.repeat(Math.max(0, this.lives.at(1)));
    const el0 = document.getElementById('pmLife0');
    const el1 = document.getElementById('pmLife1');
    if (el0) el0.innerText = l0 || '💀';
    if (el1) el1.innerText = l1 || '💀';

    if (this.isOnline) {
      this.api.setTurn(this.exitOpen ? `🚪 Lvl ${this.level}: Exit!` : `Lvl ${this.level} • Gems: ${this.totalDots}`, '#0284c7');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🥷${l0} ${this.scores.at(0)} | 🦸${l1} ${this.scores.at(1)}`);
    } else if (this.is2P || this.isBot) {
      this.api.setTurn(this.exitOpen ? `🚪 Lvl ${this.level}: Exit!` : `Lvl ${this.level} • Gems: ${this.totalDots}`, '#0284c7');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🥷${l0} ${this.scores.at(0)} | 🦸${l1} ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(this.exitOpen ? '🚪 Enter Exit Door!' : `Maze ${this.level}/12`, '#0284c7');
      this.api.updateScore(this.scores.at(0), 0, `${l0} • Gems: ${this.totalDots} • Pts: ${this.scores.at(0)}`);
    }
  },
  onRemoteState(st) {
    if (!st || this.gameEnded) return;
    if (st.type === 'win') {
      this.gameEnded = true;
      cancelAnimationFrame(this.raf);
      return this.api.onWin(st.winnerText);
    }
    if (st.type === 'next_maze') {
      this.level = st.level;
      if (Array.isArray(st.scores)) this.scores = st.scores;
      if (Array.isArray(st.lives)) this.lives = st.lives;
      this.setupMaze();
      return;
    }
    if (st.type === 'step') {
      const rn = this.runners.at(st.slot);
      if (rn) {
        rn.r = st.r;
        rn.c = st.c;
        if (this.dots[rn.r][rn.c] > 0) {
          this.dots[rn.r][rn.c] = 0;
          this.totalDots--;
          if (this.totalDots <= 0) this.exitOpen = true;
        }
      }
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (Array.isArray(st.scores)) this.scores = st.scores;
      if (typeof st.totalDots === 'number') this.totalDots = st.totalDots;
      if (typeof st.freezeTimer === 'number') this.freezeTimer = st.freezeTimer;
      if (typeof st.exitOpen === 'boolean') this.exitOpen = st.exitOpen;
      if (st.bonusGem) Object.assign(this.bonusGem, st.bonusGem);
      if (Array.isArray(st.dots)) this.dots = st.dots;
      if (Array.isArray(st.lives)) this.lives = st.lives;
      if (Array.isArray(st.ghosts)) st.ghosts.forEach((gd, i) => { if (this.ghosts.at(i)) Object.assign(this.ghosts.at(i), gd); });
      this.updateHUD();
    }
  },
  stepWorldTick() {
    const count = (this.is2P || this.isBot) ? 2 : 1;

    if (this.isBot && this.lives.at(1) > 0) {
      const botRn = this.runners.at(1);
      const dirs = new Array({ dr: -1, dc: 0 }, { dr: 1, dc: 0 }, { dr: 0, dc: -1 }, { dr: 0, dc: 1 });
      const valid = dirs.filter((d) => this.canStep(botRn.r + d.dr, botRn.c + d.dc));
      let pick = null;
      if (this.exitOpen) {
        pick = valid.slice().sort((a, b) => Math.hypot(botRn.r + a.dr - 7, botRn.c + a.dc - 7) - Math.hypot(botRn.r + b.dr - 7, botRn.c + b.dc - 7)).at(0);
      } else {
        pick = valid.find((d) => this.dots[botRn.r + d.dr][botRn.c + d.dc] > 0) || valid.at(Math.floor(Math.random() * valid.length));
      }
      if (pick) this.stepPlayer(1, pick.dc, pick.dr, true);
    }

    if (!this.bonusGem.active) {
      this.bonusGem.timer--;
      if (this.bonusGem.timer <= 0) {
        this.bonusGem.active = true;
        this.bonusGem.r = 3;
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
        if (rn && this.lives.at(i) > 0 && rn.r === gh.r && rn.c === gh.c) {
          if (this.freezeTimer > 0) {
            SFX.goal();
            gh.r = 7; gh.c = 6;
            this.scores.splice(i, 1, this.scores.at(i) + 50);
            Core.spawnParticles(this.particles, rn.c * 22 + 11, rn.r * 22 + 11, '#38bdf8', 18);
            if (i === 0) Core.toast('❄️ জমে থাকা দানব ধরা পড়েছে! +50 Bonus!');
            this.updateHUD();
          } else {
            SFX.capture();
            Core.spawnParticles(this.particles, rn.c * 22 + 11, rn.r * 22 + 11, '#ef4444', 22);
            const remLives = this.lives.at(i) - 1;
            this.lives.splice(i, 1, remLives);
            rn.r = 1;
            rn.c = i === 0 ? 1 : 13;
            this.updateHUD();

            if (remLives <= 0) {
              this.gameEnded = true;
              cancelAnimationFrame(this.raf);
              if (!this.is2P && !this.isBot) {
                Core.toast('💀 ৩ বার ধরা পড়েছেন! লেভেল ১ থেকে রিস্টার্ট হচ্ছে...');
                this.lives = new Array(3, 3);
                this.scores = new Array(0, 0);
                setTimeout(() => { this.setupMaze(); this.raf = requestAnimationFrame(() => this.loop()); }, 1100);
                return;
              }
              const winTxt = i === 0
                ? (this.isBot ? '🤖 Smart Bot জয়ী! (আপনি ৩ বার ধরা পড়েছেন)' : '🦸 P2 জয়ী! (P1 ৩ বার ধরা পড়েছে)')
                : (this.isBot ? '🥷 আপনি জয়ী! (Bot ৩ বার ধরা পড়েছে)' : '🥷 P1 জয়ী! (P2 ৩ বার ধরা পড়েছে)');
              if (this.isOnline) this.api.syncMove({ type: 'win', winnerText: winTxt });
              return this.api.onWin(winTxt);
            } else {
              Core.toast(`👾 ${i === 0 ? 'P1' : 'P2'} ধরা পড়েছে! বাকি লাইফ: ${remLives}/3`);
            }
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
        const stepRate = Math.max(13, 19 - Math.floor(this.level / 3));
        if (this.tick % stepRate === 0) {
          this.stepWorldTick();
          if (this.isOnline && now - this.lastSync > 60) {
            this.lastSync = now;
            this.api.syncMove({ type: 'sync', scores: this.scores, totalDots: this.totalDots, freezeTimer: this.freezeTimer, exitOpen: this.exitOpen, lives: this.lives, bonusGem: this.bonusGem, dots: this.dots, ghosts: this.ghosts });
          }
        }
      }
    }

    const ctx = this.ctx;
    const bg = ctx.createLinearGradient(0, 0, 330, 330);
    bg.addColorStop(0, '#04130f'); bg.addColorStop(1, '#091e2c');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 330, 330);
    const sz = this.cell;

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.walls[r][c]) {
          const wg = ctx.createLinearGradient(c * sz, r * sz, c * sz + sz, r * sz + sz);
          wg.addColorStop(0, '#0284c7'); wg.addColorStop(1, '#1e3a8a');
          ctx.fillStyle = wg;
          ctx.beginPath(); ctx.roundRect(c * sz + 1.5, r * sz + 1.5, sz - 3, sz - 3, 4); ctx.fill();
          ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 1; ctx.stroke();
        } else if (this.dots[r][c] === 1) {
          ctx.fillStyle = '#fde047';
          ctx.beginPath(); ctx.arc(c * sz + 11, r * sz + 11, 3, 0, Math.PI * 2); ctx.fill();
        } else if (this.dots[r][c] === 2) {
          ctx.font = '13px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('❄️', c * sz + 11, r * sz + 12);
        }
      }
    }

    ctx.save();
    ctx.fillStyle = this.exitOpen ? 'rgba(253, 224, 71, 0.28)' : 'rgba(148, 163, 184, 0.14)';
    ctx.beginPath(); ctx.roundRect(this.exitPos.c * sz + 1, this.exitPos.r * sz + 1, sz - 2, sz - 2, 5); ctx.fill();
    ctx.strokeStyle = this.exitOpen ? '#fde047' : '#64748b'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.font = '14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(this.exitOpen ? '🚪' : '🔒', this.exitPos.c * sz + 11, this.exitPos.r * sz + 12);
    ctx.restore();

    if (this.bonusGem.active) {
      ctx.font = '15px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('💎', this.bonusGem.c * sz + 11, this.bonusGem.r * sz + 12);
    }

    const drawCount = (this.is2P || this.isBot) ? 2 : 1;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < drawCount; i++) {
      const rn = this.runners.at(i);
      if (!rn || this.lives.at(i) <= 0) continue;
      ctx.fillStyle = rn.color;
      ctx.beginPath(); ctx.arc(rn.c * sz + 11, rn.r * sz + 11, 9.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke();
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
