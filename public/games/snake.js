window.GameModules = window.GameModules || {};
window.GameModules.snake = {
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.isBot = api.mode === 'offline_bot';
    this.isOffline2P = api.mode === 'offline_p2';
    this.mySlot = api.mySlot || 0;
    this.flipView = this.isOnline && this.mySlot === 1;
    this.lives = new Array(4, 4);
    this.totalScores = new Array(0, 0);
    this.gameEnded = false;

    if (api && api.unlockLevel) {
      for (let lv = 1; lv <= 15; lv++) api.unlockLevel(lv);
    }

    this.themes = new Array(
      { bg1: '#a3e635', bg2: '#65a30d', wall: '#1e293b', border: '#f59e0b' },
      { bg1: '#fde68a', bg2: '#f59e0b', wall: '#451a03', border: '#fef08a' },
      { bg1: '#bae6fd', bg2: '#38bdf8', wall: '#0f172a', border: '#38bdf8' },
      { bg1: '#a7f3d0', bg2: '#10b981', wall: '#022c22', border: '#fde047' },
      { bg1: '#fbcfe8', bg2: '#f472b6', wall: '#3b0764', border: '#facc15' }
    );

    const showTopPad = this.isOffline2P;
    const topRot = this.isOffline2P ? 'rotate(180deg)' : 'none';
    const mySlotNum = this.isOnline ? this.mySlot : 0;

    api.controls.innerHTML = '';
    api.stage.innerHTML =
      '<div style="width:100%; max-width:368px; margin:0 auto; text-align:center;">' +
        '<select id="snRuleMode" onchange="GameModules.snake.resetFullMatch(1)" style="display:' + ((this.isOnline || this.isBot) ? 'none' : 'block') + '; width:100%; margin-bottom:6px; background:#0f172a; color:#fde047; border:1.5px solid #f59e0b; padding:6px; border-radius:10px; font-size:11.5px; font-weight:800;">' +
          '<option value="campaign" ' + (!this.isOffline2P ? 'selected' : '') + '>🏆 Classic Campaign (15 Levels)</option>' +
          '<option value="endless">♾️ Classic Endless Mode</option>' +
          '<option value="box">🌀 Box-Through (No Wall Death)</option>' +
          '<option value="poison">☠️ Poison & Bonus Fruit Mode</option>' +
          '<option value="duel" ' + (this.isOffline2P ? 'selected' : '') + '>⚔️ 2-Player Tabletop Duel</option>' +
        '</select>' +
        '<div id="snTopPad" style="display:' + (showTopPad ? 'block' : 'none') + '; transform:' + topRot + '; margin-bottom:6px; background:rgba(15,23,42,0.92); padding:6px; border-radius:14px; border:1.5px solid #ef4444;">' +
          '<div style="font-size:11px; font-weight:900; color:#fca5a5; margin-bottom:4px;">🔴 P2 <span id="snL1">❤️❤️❤️❤️</span> • Pts: <span id="snS1">0</span></div>' +
          '<div style="display:grid; grid-template-columns:repeat(3, 66px); gap:14px; justify-content:center;">' +
            '<div></div><button class="pad-btn" style="height:44px; font-size:20px;" onpointerdown="GameModules.snake.dir(1,0,-1)">▲</button><div></div>' +
            '<button class="pad-btn" style="height:44px; font-size:20px;" onpointerdown="GameModules.snake.dir(1,-1,0)">◀</button>' +
            '<button class="pad-btn" style="height:44px; font-size:20px;" onpointerdown="GameModules.snake.dir(1,0,1)">▼</button>' +
            '<button class="pad-btn" style="height:44px; font-size:20px;" onpointerdown="GameModules.snake.dir(1,1,0)">▶</button>' +
          '</div>' +
        '</div>' +
        '<div style="background:linear-gradient(145deg,#1e293b,#0f172a); padding:6px; border-radius:14px; border:2.5px solid #f59e0b; box-shadow:0 8px 20px rgba(0,0,0,0.6);">' +
          '<canvas id="nokiaCanvas" width="320" height="264" style="width:100%; background:#9BBC0F; border:3px solid #0f380f; border-radius:8px; display:block; margin:0 auto;"></canvas>' +
        '</div>' +
        '<div id="snBotPad" style="display:block; margin-top:6px; margin-bottom:24px; background:rgba(15,23,42,0.92); padding:8px; border-radius:16px; border:1.5px solid #10b981;">' +
          '<div style="display:flex; justify-content:space-between; font-size:11px; font-weight:900; color:#86efac; margin-bottom:6px;">' +
            '<span>' + (this.isOnline ? (this.mySlot === 0 ? '🟢 P1: ' : '🔴 P2: ') : '🟢 P1: ') + '<span id="snL0">❤️❤️❤️❤️</span> • <span id="snS0" style="color:#fde047;">0</span></span>' +
            '<span id="snLvlTxt" style="color:#fde047;">Level 1/15</span>' +
          '</div>' +
          '<div style="display:grid; grid-template-columns:repeat(3, 72px); gap:18px; justify-content:center;">' +
            '<div></div><button class="pad-btn" style="height:48px; font-size:22px;" onpointerdown="GameModules.snake.dir(' + mySlotNum + ',0,-1)">▲</button><div></div>' +
            '<button class="pad-btn" style="height:48px; font-size:22px;" onpointerdown="GameModules.snake.dir(' + mySlotNum + ',-1,0)">◀</button>' +
            '<button class="pad-btn" style="height:48px; font-size:22px;" onpointerdown="GameModules.snake.dir(' + mySlotNum + ',0,1)">▼</button>' +
            '<button class="pad-btn" style="height:48px; font-size:22px;" onpointerdown="GameModules.snake.dir(' + mySlotNum + ',1,0)">▶</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    this.canvas = document.getElementById('nokiaCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.cols = 20;
    this.rows = 18;
    this.tileW = 320 / this.cols;
    this.tileH = 264 / this.rows;
    this.resetFullMatch(api.startLevel || 1);
  },

  resetFullMatch(startLvl) {
    this.lives = new Array(4, 4);
    this.totalScores = new Array(0, 0);
    this.gameEnded = false;
    this.setupLevel(startLvl);
  },
  respawnSnake(idx) {
    if (idx === 0) {
      return { body: new Array({x:4,y:15},{x:3,y:15},{x:2,y:15}), d: {x:1,y:0}, nd: {x:1,y:0}, score: 0, alive: true };
    }
    return { body: new Array({x:15,y:2},{x:16,y:2},{x:17,y:2}), d: {x:-1,y:0}, nd: {x:-1,y:0}, score: 0, alive: this.rule === 'duel' };
  },
  buildLevelWalls(lvl) {
    const w = new Array();
    if (lvl <= 1) return w;
    const pat = (lvl - 2) % 7;
    if (pat === 0) {
      for (let x = 5; x <= 14; x++) w.push({ x, y: 8 });
    } else if (pat === 1) {
      for (let x = 4; x <= 15; x++) { w.push({ x, y: 5 }); w.push({ x, y: 12 }); }
    } else if (pat === 2) {
      for (let y = 4; y <= 13; y++) { if (y !== 8 && y !== 9) { w.push({ x: 6, y }); w.push({ x: 13, y }); } }
    } else if (pat === 3) {
      for (let x = 3; x <= 6; x++) { w.push({ x, y: 5 }); w.push({ x, y: 12 }); }
      for (let x = 13; x <= 16; x++) { w.push({ x, y: 5 }); w.push({ x, y: 12 }); }
    } else if (pat === 4) {
      for (let x = 3; x <= 11; x++) w.push({ x, y: 6 });
      for (let x = 8; x <= 16; x++) w.push({ x, y: 11 });
    } else if (pat === 5) {
      for (let y = 3; y <= 14; y++) { if (y !== 8 && y !== 9) w.push({ x: 10, y }); }
      for (let x = 4; x <= 15; x++) { if (x !== 9 && x !== 10) w.push({ x, y: 8 }); }
    } else {
      for (let x = 4; x <= 15; x++) { if (x !== 9 && x !== 10) { w.push({ x, y: 5 }); w.push({ x, y: 12 }); } }
      for (let y = 6; y <= 11; y++) { w.push({ x: 4, y }); w.push({ x: 15, y }); }
    }
    return w;
  },
  setupLevel(lvl) {
    clearInterval(this.timer);
    this.level = Math.min(15, Math.max(1, lvl));
    this.curTheme = this.themes.at((this.level - 1) % this.themes.length);
    const rSel = document.getElementById('snRuleMode');
    this.rule = (this.isOnline || this.isBot) ? 'duel' : (rSel ? rSel.value : 'campaign');
    if (!this.isOnline && !this.isBot) {
      document.getElementById('snTopPad').style.display = this.rule === 'duel' ? 'block' : 'none';
    }
    this.snakes = new Array(
      this.respawnSnake(0),
      this.respawnSnake(1)
    );
    this.walls = this.buildLevelWalls(this.level);
    this.spawnFood();
    this.poison = this.rule === 'poison' ? { x: 10, y: 9 } : null;
    this.target = 40 + this.level * 15;
    this.updateHUD();
    this.draw();
    if (!this.isOnline || this.mySlot === 0) {
      const spd = this.isOnline ? 160 : Math.max(92, 168 - this.level * 4.5);
      this.timer = setInterval(() => this.tick(), spd);
    }
  },
  updateHUD() {
    const l0 = '❤️'.repeat(Math.max(0, this.lives.at(0))) || '💀';
    const l1 = '❤️'.repeat(Math.max(0, this.lives.at(1))) || '💀';
    const l0El = document.getElementById('snL0');
    const l1El = document.getElementById('snL1');
    if (l0El) l0El.innerText = this.isOnline ? (this.mySlot === 0 ? l0 : l1) : l0;
    if (l1El) l1El.innerText = l1;

    const s0El = document.getElementById('snS0');
    const s1El = document.getElementById('snS1');
    if (s0El) s0El.innerText = String(this.isOnline ? this.totalScores.at(this.mySlot) : this.totalScores.at(0));
    if (s1El) s1El.innerText = String(this.totalScores.at(1));

    const lvlEl = document.getElementById('snLvlTxt');
    if (lvlEl) {
      lvlEl.innerText = `Lvl ${this.level}/15 (${this.target}pts)`;
    }
    this.api.setTurn(`Lvl ${this.level}/15`, '#15803d');
    if (this.api.updateScore) {
      const scoreText = this.rule === 'duel'
        ? `P1 ${l0} (${this.totalScores.at(0)}) | P2 ${l1} (${this.totalScores.at(1)})`
        : `${l0} • Stage: ${this.snakes.at(0).score}/${this.target} • Total: ${this.totalScores.at(0)}`;
      this.api.updateScore(this.totalScores.at(0), this.totalScores.at(1), scoreText);
    }
  },
  onRemoteState(st) {
    if (!st || this.gameEnded) return;
    if (st.type === 'win') {
      this.gameEnded = true;
      clearInterval(this.timer);
      return this.api.onWin(st.winnerText);
    }
    if (st.type === 'dir' && this.mySlot === 0) {
      const s = this.snakes.at(1);
      if (s && s.alive && !(s.d.x + st.dx === 0 && s.d.y + st.dy === 0)) {
        s.nd = { x: st.dx, y: st.dy };
      }
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (Array.isArray(st.snakes)) this.snakes = st.snakes;
      if (st.food) this.food = st.food;
      if (Array.isArray(st.lives)) this.lives = st.lives;
      if (Array.isArray(st.totalScores)) this.totalScores = st.totalScores;
      if (typeof st.level === 'number' && this.level !== st.level) {
        this.level = st.level;
        this.curTheme = this.themes.at((this.level - 1) % this.themes.length);
        this.walls = this.buildLevelWalls(this.level);
        this.target = 40 + this.level * 15;
      }
      this.updateHUD();
      this.draw();
    }
  },
  dir(pIdx, dx, dy) {
    if (this.isOnline && pIdx !== this.mySlot) return;
    const s = this.snakes.at(pIdx);
    if (!s || !s.alive || window.isGamePaused || this.gameEnded) return;
    const shouldInvert = this.flipView || (!this.isOnline && !this.isBot && pIdx === 1);
    const realDx = shouldInvert ? -dx : dx;
    const realDy = shouldInvert ? -dy : dy;
    if (s.d.x + realDx === 0 && s.d.y + realDy === 0) return;
    SFX.click();
    s.nd = { x: realDx, y: realDy };
    if (this.isOnline && this.mySlot === 1) {
      this.api.syncMove({ type: 'dir', dx: realDx, dy: realDy });
    }
  },

  chooseBotDir(s, otherSnake) {
    const dirs = new Array({x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1});
    const head = s.body.at(0);
    const valid = dirs.filter((d) => {
      if (d.x + s.d.x === 0 && d.y + s.d.y === 0) return false;
      const nx = head.x + d.x;
      const ny = head.y + d.y;
      if (nx < 0 || nx >= this.cols || ny < 0 || ny >= this.rows) return false;
      if (this.walls.some((w) => w.x === nx && w.y === ny)) return false;
      if (s.body.some((b) => b.x === nx && b.y === ny)) return false;
      if (otherSnake && otherSnake.alive && otherSnake.body.some((b) => b.x === nx && b.y === ny)) return false;
      return true;
    });

    // After level 3, bot occasionally makes human-like mistakes so player can outplay it
    if (this.level >= 4 && Math.random() < (0.04 + (this.level - 3) * 0.012)) {
      const nonReverse = dirs.filter((d) => !(d.x + s.d.x === 0 && d.y + s.d.y === 0));
      return nonReverse.at(Math.floor(Math.random() * nonReverse.length));
    }

    if (valid.length === 0) return s.nd;
    valid.sort((a, b) => {
      const da = Math.abs((head.x + a.x) - this.food.x) + Math.abs((head.y + a.y) - this.food.y);
      const db = Math.abs((head.x + b.x) - this.food.x) + Math.abs((head.y + b.y) - this.food.y);
      return da - db;
    });
    return valid.at(0);
  },
  tick() {
    if (window.isGamePaused || this.gameEnded) return;
    const count = this.rule === 'duel' ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const s = this.snakes.at(i);
      if (!s.alive) continue;
      if ((this.isBot && i === 1) || (this.isOnline && window.onlineAutoBot && i === this.mySlot)) {
        s.nd = this.chooseBotDir(s, this.snakes.at(1 - i));
      }
      s.d = s.nd;
      let hx = s.body.at(0).x + s.d.x;
      let hy = s.body.at(0).y + s.d.y;
      if (this.rule === 'box') {
        hx = (hx + this.cols) % this.cols;
        hy = (hy + this.rows) % this.rows;
      }
      const hitWall = hx < 0 || hx >= this.cols || hy < 0 || hy >= this.rows || this.walls.some((w) => w.x === hx && w.y === hy);
      const hitSelf = s.body.some((seg) => seg.x === hx && seg.y === hy);
      const hitOther = this.rule === 'duel' && this.snakes.at(1 - i).body.some((seg) => seg.x === hx && seg.y === hy);
      const hitPoison = this.poison && this.poison.x === hx && this.poison.y === hy;

      if (hitWall || hitSelf || hitOther || hitPoison) {
        SFX.capture();
        const remLives = this.lives.at(i) - 1;
        this.lives.splice(i, 1, remLives);
        this.updateHUD();

        if (remLives <= 0) {
          this.gameEnded = true;
          clearInterval(this.timer);
          if (this.rule === 'duel') {
            const winTxt = i === 0
              ? (this.isBot ? '🤖 Smart Bot জয়ী! (P1 ৪টি লাইফ হারিয়েছে)' : '🔴 P2 জয়ী! (P1 ৪টি লাইফ হারিয়েছে)')
              : '🟢 P1 জয়ী! (P2 ৪টি লাইফ হারিয়েছে)';
            if (this.isOnline) this.api.syncMove({ type: 'win', winnerText: winTxt });
            return this.api.onWin(winTxt);
          }
          Core.toast('💀 ৪টি লাইফ শেষ! লেভেল ১ থেকে রিস্টার্ট হচ্ছে...');
          return this.resetFullMatch(1);
        }

        Core.toast(`💥 ${i === 0 ? 'P1' : 'P2'} ধাক্কা খেয়েছে! বাকি লাইফ: ${remLives}/4`);
        this.snakes.splice(i, 1, this.respawnSnake(i));
        if (this.isOnline) {
          this.api.syncMove({ type: 'sync', snakes: this.snakes, food: this.food, lives: this.lives, totalScores: this.totalScores, level: this.level });
        }
        this.draw();
        return;
      }

      s.body.unshift({ x: hx, y: hy });
      if (hx === this.food.x && hy === this.food.y) {
        SFX.coin();
        s.score += 10;
        this.totalScores.splice(i, 1, this.totalScores.at(i) + 10);
        this.updateHUD();
        this.spawnFood();
        if (this.rule === 'poison') {
          this.poison = { x: Math.floor(Math.random() * this.cols), y: Math.floor(Math.random() * this.rows) };
        }
        if (s.score >= this.target) {
          SFX.goal();
          if (this.level < 15) {
            if (this.api.unlockLevel) this.api.unlockLevel(this.level + 1);
            Core.toast(`🎉 Level ${this.level} সম্পূর্ণ! Level ${this.level + 1} শুরু হচ্ছে...`);
            this.setupLevel(this.level + 1);
            if (this.isOnline) {
              this.api.syncMove({ type: 'sync', snakes: this.snakes, food: this.food, lives: this.lives, totalScores: this.totalScores, level: this.level });
            }
            return;
          } else {
            this.gameEnded = true;
            clearInterval(this.timer);
            const winTxt = this.rule === 'duel'
              ? (this.totalScores.at(0) >= this.totalScores.at(1) ? '🟢 P1 (All 15 Levels Master!)' : '🔴 P2 (All 15 Levels Master!)')
              : '🟢 P1 (Snake Master - All 15 Levels!)';
            if (this.isOnline) this.api.syncMove({ type: 'win', winnerText: winTxt });
            return this.api.onWin(winTxt);
          }
        }
      } else {
        s.body.pop();
      }
    }
    if (this.isOnline) {
      this.api.syncMove({ type: 'sync', snakes: this.snakes, food: this.food, lives: this.lives, totalScores: this.totalScores, level: this.level });
    }
    this.draw();
  },
  spawnFood() {
    const freeCells = new Array();
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const isWall = this.walls.some((w) => w.x === x && w.y === y);
        const onS0 = this.snakes && this.snakes.at(0).body.some((b) => b.x === x && b.y === y);
        const onS1 = this.snakes && this.snakes.at(1).alive && this.snakes.at(1).body.some((b) => b.x === x && b.y === y);
        if (!isWall && !onS0 && !onS1) {
          freeCells.push({ x, y });
        }
      }
    }
    if (freeCells.length > 0) {
      this.food = freeCells.at(Math.floor(Math.random() * freeCells.length));
    } else {
      this.food = { x: 1, y: 1 };
    }
  },
  draw() {
    const ctx = this.ctx, tw = this.tileW, th = this.tileH;
    const thm = this.curTheme || this.themes.at(0);
    ctx.save();
    if (this.flipView) { ctx.translate(320, 264); ctx.rotate(Math.PI); }
    const bg = ctx.createLinearGradient(0, 0, 0, 264);
    bg.addColorStop(0, thm.bg1); bg.addColorStop(1, thm.bg2);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 320, 264);
    ctx.strokeStyle = 'rgba(15, 56, 15, 0.12)'; ctx.lineWidth = 0.6;
    for (let x = 0; x <= this.cols; x++) { ctx.beginPath(); ctx.moveTo(x * tw, 0); ctx.lineTo(x * tw, 264); ctx.stroke(); }
    for (let y = 0; y <= this.rows; y++) { ctx.beginPath(); ctx.moveTo(0, y * th); ctx.lineTo(320, y * th); ctx.stroke(); }
    ctx.fillStyle = thm.wall;
    this.walls.forEach((w) => {
      ctx.beginPath(); ctx.roundRect(w.x * tw + 1, w.y * th + 1, tw - 2, th - 2, 3); ctx.fill();
      ctx.strokeStyle = thm.border; ctx.lineWidth = 1; ctx.stroke();
    });
    const fx = this.food.x * tw + tw / 2, fy = this.food.y * th + th / 2;
    ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(fx, fy, tw * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(fx - 2, fy - 2, 2, 0, Math.PI * 2); ctx.fill();
    if (this.poison) {
      ctx.fillStyle = '#7e22ce'; ctx.beginPath(); ctx.arc(this.poison.x * tw + tw / 2, this.poison.y * th + th / 2, tw * 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    this.snakes.forEach((s, idx) => {
      if (!s.alive) return;
      s.body.forEach((seg, k) => {
        ctx.fillStyle = idx === 0 ? (k === 0 ? '#064e3b' : '#15803d') : (k === 0 ? '#7f1d1d' : '#dc2626');
        ctx.beginPath(); ctx.roundRect(seg.x * tw + 1, seg.y * th + 1, tw - 2, th - 2, k === 0 ? 5 : 4); ctx.fill();
        if (k === 0) {
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(seg.x * tw + 3, seg.y * th + 3, 2.5, 2.5);
          ctx.fillRect(seg.x * tw + tw - 5.5, seg.y * th + 3, 2.5, 2.5);
        }
      });
    });
    ctx.restore();
  },
  destroy() { clearInterval(this.timer); }
};
