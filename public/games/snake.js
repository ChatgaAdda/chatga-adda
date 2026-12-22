window.GameModules = window.GameModules || {};
window.GameModules.snake = {
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.isBot = api.mode === 'offline_bot';
    this.isOffline2P = api.mode === 'offline_p2';
    this.mySlot = api.mySlot || 0;
    this.flipView = this.isOnline && this.mySlot === 1;
    const showTopPad = this.isOffline2P;
    const topRot = this.isOffline2P ? 'rotate(180deg)' : 'none';
    const mySlotNum = this.isOnline ? this.mySlot : 0;

    api.controls.innerHTML = '';
    api.stage.innerHTML =
      '<div style="width:100%; max-width:368px; margin:0 auto; text-align:center;">' +
        '<select id="snRuleMode" onchange="GameModules.snake.setupLevel(1)" style="display:' + ((this.isOnline || this.isBot) ? 'none' : 'block') + '; width:100%; margin-bottom:6px; background:#0f172a; color:#fde047; border:1.5px solid #f59e0b; padding:6px; border-radius:10px; font-size:11.5px; font-weight:800;">' +
          '<option value="campaign" ' + (!this.isOffline2P ? 'selected' : '') + '>🏆 Nokia 1100 Campaign (15 Levels)</option>' +
          '<option value="endless">♾️ Classic Endless Mode</option>' +
          '<option value="box">🌀 Box-Through (No Wall Death)</option>' +
          '<option value="poison">☠️ Poison & Bonus Fruit Mode</option>' +
          '<option value="duel" ' + (this.isOffline2P ? 'selected' : '') + '>⚔️ 2-Player Tabletop Duel</option>' +
        '</select>' +
        '<div id="snTopPad" style="display:' + (showTopPad ? 'block' : 'none') + '; transform:' + topRot + '; margin-bottom:6px; background:rgba(15,23,42,0.92); padding:6px; border-radius:14px; border:1.5px solid #ef4444;">' +
          '<div style="font-size:11px; font-weight:900; color:#fca5a5; margin-bottom:4px;">🔴 P2 Score: <span id="snS1">0</span></div>' +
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
          '<div style="display:flex; justify-content:space-between; font-size:11.5px; font-weight:900; color:#86efac; margin-bottom:6px;">' +
            '<span>' + (this.isOnline ? (this.mySlot === 0 ? '🟢 P1 (You): ' : '🔴 P2 (You): ') : '🟢 P1 Score: ') + '<span id="snS0" style="color:#fde047;">0</span></span>' +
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
    this.setupLevel(api.startLevel || 1);
  },

  respawnSnake(idx) {
    if (idx === 0) {
      return { body: new Array({x:5,y:14},{x:4,y:14},{x:3,y:14}), d: {x:1,y:0}, nd: {x:1,y:0}, score: this.snakes ? this.snakes.at(0).score : 0, alive: true };
    }
    return { body: new Array({x:14,y:3},{x:15,y:3},{x:16,y:3}), d: {x:-1,y:0}, nd: {x:-1,y:0}, score: this.snakes ? this.snakes.at(1).score : 0, alive: this.rule === 'duel' };
  },
  setupLevel(lvl) {
    clearInterval(this.timer);
    this.level = Math.min(15, Math.max(1, lvl));
    const rSel = document.getElementById('snRuleMode');
    this.rule = (this.isOnline || this.isBot) ? 'duel' : (rSel ? rSel.value : 'campaign');
    if (!this.isOnline && !this.isBot) {
      document.getElementById('snTopPad').style.display = this.rule === 'duel' ? 'block' : 'none';
    }
    this.snakes = new Array(
      { body: new Array({x:5,y:14},{x:4,y:14},{x:3,y:14}), d: {x:1,y:0}, nd: {x:1,y:0}, score: 0, alive: true },
      { body: new Array({x:14,y:3},{x:15,y:3},{x:16,y:3}), d: {x:-1,y:0}, nd: {x:-1,y:0}, score: 0, alive: this.rule === 'duel' }
    );
    this.walls = new Array();
    if (this.rule === 'campaign' && this.level >= 2) {
      for (let i = 5; i < 15; i++) this.walls.push({ x: i, y: 8 });
      if (this.level >= 5) {
        for (let j = 4; j < 13; j++) {
          if (j !== 8) this.walls.push({ x: 10, y: j });
        }
      }
    }
    this.food = { x: 10, y: 4 };
    this.poison = this.rule === 'poison' ? { x: 12, y: 11 } : null;
    this.target = 40 + this.level * 20;
    const s0El = document.getElementById('snS0');
    const s1El = document.getElementById('snS1');
    if (s0El) s0El.innerText = '0';
    if (s1El) s1El.innerText = '0';
    const lvlEl = document.getElementById('snLvlTxt');
    if (lvlEl) lvlEl.innerText = this.isOnline ? 'Online 1v1' : (this.isBot ? 'vs Smart Bot' : (this.rule === 'campaign' ? 'Lvl ' + this.level + '/15 (' + this.target + 'pts)' : this.rule.toUpperCase()));
    this.api.setTurn(this.isOnline ? 'Online Snake 1v1' : (this.isBot ? 'Snake vs Bot' : ('Level ' + this.level)), '#15803d');
    if (this.api.updateScore) {
      this.api.updateScore(0, 0, this.rule === 'duel' ? 'P1: 0 | P2: 0' : 'Score: 0 / ' + this.target);
    }
    this.draw();
    if (!this.isOnline || this.mySlot === 0) {
      const spd = this.isOnline ? 160 : Math.max(85, 170 - this.level * 5);
      this.timer = setInterval(() => this.tick(), spd);
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'dir' && this.mySlot === 0) {
      const s = this.snakes.at(1);
      if (s && s.alive && !(s.d.x + st.dx === 0 && s.d.y + st.dy === 0)) {
        s.nd = { x: st.dx, y: st.dy };
      }
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (Array.isArray(st.snakes)) this.snakes = st.snakes;
      if (st.food) this.food = st.food;
      const s0El = document.getElementById('snS0');
      if (s0El) s0El.innerText = this.snakes.at(1).score;
      if (this.api.updateScore) {
        this.api.updateScore(this.snakes.at(0).score, this.snakes.at(1).score, 'P1: ' + this.snakes.at(0).score + ' | P2: ' + this.snakes.at(1).score);
      }
      this.draw();
    }
  },
  dir(pIdx, dx, dy) {
    if (this.isOnline && pIdx !== this.mySlot) return;
    const s = this.snakes.at(pIdx);
    if (!s || !s.alive || window.isGamePaused) return;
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
    if (valid.length === 0) return s.nd;
    valid.sort((a, b) => {
      const da = Math.abs((head.x + a.x) - this.food.x) + Math.abs((head.y + a.y) - this.food.y);
      const db = Math.abs((head.x + b.x) - this.food.x) + Math.abs((head.y + b.y) - this.food.y);
      return da - db;
    });
    return valid.at(0);
  },
  tick() {
    if (window.isGamePaused) return;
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
        if (this.isOnline) {
          const opp = this.snakes.at(1 - i);
          opp.score += 20;
          this.snakes.splice(i, 1, this.respawnSnake(i));
          const s0El = document.getElementById('snS0');
          if (s0El) s0El.innerText = this.snakes.at(this.mySlot).score;
          if (this.api.updateScore) {
            this.api.updateScore(this.snakes.at(0).score, this.snakes.at(1).score, 'P1: ' + this.snakes.at(0).score + ' | P2: ' + this.snakes.at(1).score);
          }
          Core.toast(i === 0 ? '💥 P1 আউট! P2 +২০ পয়েন্ট' : '💥 P2 আউট! P1 +২০ পয়েন্ট');
          this.api.syncMove({ type: 'sync', snakes: this.snakes, food: this.food });
          this.draw();
          return;
        }
        clearInterval(this.timer);
        if (this.rule === 'duel') {
          const winTxt = i === 0 ? (this.isBot ? '🤖 Smart Bot' : '🔴 P2 (রাঙ্গুনিয়া)') : '🟢 P1 (রাউজান)';
          return this.api.onWin(winTxt);
        }
        Core.toast('🐍 আউট! আবার শুরু হচ্ছে...');
        return this.setupLevel(this.level);
      }
      s.body.unshift({ x: hx, y: hy });
      if (hx === this.food.x && hy === this.food.y) {
        SFX.coin();
        s.score += 10;
        const sEl = document.getElementById('snS' + (this.isOnline ? 0 : i));
        if (sEl) sEl.innerText = this.isOnline ? this.snakes.at(this.mySlot).score : s.score;
        if (this.api.updateScore) {
          this.api.updateScore(
            this.snakes.at(0).score,
            this.snakes.at(1).score,
            this.rule === 'duel'
              ? 'P1: ' + this.snakes.at(0).score + ' | P2: ' + this.snakes.at(1).score
              : 'Score: ' + this.snakes.at(0).score + ' / ' + this.target
          );
        }
        this.spawnFood();
        if (this.rule === 'poison') {
          this.poison = { x: Math.floor(Math.random() * this.cols), y: Math.floor(Math.random() * this.rows) };
        }
        if (this.rule === 'campaign' && s.score >= this.target) {
          SFX.goal();
          if (this.level < 15) {
            this.api.unlockLevel(this.level + 1);
            Core.toast('🎉 Level ' + this.level + ' Cleared!');
            return this.setupLevel(this.level + 1);
          } else {
            clearInterval(this.timer);
            return this.api.onWin('P1 (Snake Master - 15 Levels!)');
          }
        }
      } else {
        s.body.pop();
      }
    }
    if (this.isOnline) {
      this.api.syncMove({ type: 'sync', snakes: this.snakes, food: this.food });
    }
    this.draw();
  },
  spawnFood() {
    let fx = 0, fy = 0, bad = false;
    do {
      fx = Math.floor(Math.random() * this.cols);
      fy = Math.floor(Math.random() * this.rows);
      bad = this.walls.some((w) => w.x === fx && w.y === fy) ||
            this.snakes.at(0).body.some((b) => b.x === fx && b.y === fy);
    } while (bad);
    this.food = { x: fx, y: fy };
  },
  draw() {
    const ctx = this.ctx, tw = this.tileW, th = this.tileH;
    ctx.save();
    if (this.flipView) { ctx.translate(320, 264); ctx.rotate(Math.PI); }
    const bg = ctx.createLinearGradient(0, 0, 0, 264);
    bg.addColorStop(0, '#a3e635'); bg.addColorStop(1, '#84cc16');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 320, 264);
    ctx.strokeStyle = 'rgba(15, 56, 15, 0.12)'; ctx.lineWidth = 0.6;
    for (let x = 0; x <= this.cols; x++) { ctx.beginPath(); ctx.moveTo(x * tw, 0); ctx.lineTo(x * tw, 264); ctx.stroke(); }
    for (let y = 0; y <= this.rows; y++) { ctx.beginPath(); ctx.moveTo(0, y * th); ctx.lineTo(320, y * th); ctx.stroke(); }
    ctx.fillStyle = '#1e293b';
    this.walls.forEach((w) => {
      ctx.beginPath(); ctx.roundRect(w.x * tw + 1, w.y * th + 1, tw - 2, th - 2, 3); ctx.fill();
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 1; ctx.stroke();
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
