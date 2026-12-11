window.GameModules = window.GameModules || {};
window.GameModules.towerstack = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.isBot = !this.is2P && api.mode !== 'solo';
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.turn = 0;
    this.scores = new Array(0, 0);
    this.lastSync = 0;

    api.stage.innerHTML = `<canvas id="tsCanvas" width="320" height="420" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    if (this.isOnline) {
      const cls = this.mySlot === 0 ? 'btn-emerald' : 'btn-royal';
      const lbl = this.mySlot === 0 ? '🔵 P1 (You) • DROP 🏗️' : '🔴 P2 (You) • DROP 🏗️';
      api.controls.innerHTML = `<button class="${cls}" style="width:100%; height:56px; border:none; border-radius:14px; font-size:17px; font-weight:900; color:#fff;" onpointerdown="GameModules.towerstack.dropBlock(${this.mySlot})">${lbl}</button>`;
    } else if (api.mode === 'offline_p2') {
      api.controls.innerHTML =
        '<div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">' +
          '<button class="btn-emerald" style="height:56px; border:none; border-radius:14px; font-size:15px; font-weight:900; color:#fff;" onpointerdown="GameModules.towerstack.dropBlock(0)">🔵 P1 DROP 🏗️</button>' +
          '<button class="btn-royal" style="height:56px; border:none; border-radius:14px; font-size:15px; font-weight:900; color:#fff;" onpointerdown="GameModules.towerstack.dropBlock(1)">🔴 P2 DROP 🏗️</button>' +
        '</div>';
    } else {
      api.controls.innerHTML = `<button class="full-btn btn-gold" style="height:56px; margin:0; font-size:17px;" onpointerdown="GameModules.towerstack.dropBlock(0)">🏗️ TAP TO DROP BLOCK</button>`;
    }

    this.canvas = document.getElementById('tsCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.dropBlock(api.mode === 'offline_p2' ? this.turn : (this.isOnline ? this.mySlot : 0));
    });
    this.setupTower();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupTower() {
    this.turn = 0;
    this.targetFloors = 10 + this.level * 2;
    this.cameraY = 0; this.targetCameraY = 0;
    this.palette = new Array('#10b981', '#38bdf8', '#f59e0b', '#a855f7', '#ec4899', '#eab308');
    this.blocks = new Array({ x: 85, y: 380, w: 150, h: 22, color: '#f59e0b' });
    this.spawnMovingBlock();
    this.updateHUD();
  },
  spawnMovingBlock() {
    const top = this.blocks.at(this.blocks.length - 1);
    const fn = this.blocks.length;
    const spd = 2.4 + Math.min(3.4, fn * 0.14 + this.level * 0.12);
    const left = fn % 2 === 1;
    const col = (this.is2P || this.isBot) ? (this.turn === 0 ? '#10b981' : '#f43f5e') : this.palette.at(fn % this.palette.length);
    this.mover = { x: left ? 10 : (310 - top.w), y: top.y - 22, w: top.w, h: 22, vx: left ? spd : -spd, color: col };
    if (fn > 8) this.targetCameraY = (fn - 8) * 22;
  },
  dropBlock(slot, fromRemote = false) {
    if (window.isGamePaused || !this.mover) return;
    if (this.isBot && !fromRemote && slot === 1) return;
    if ((this.is2P || this.isBot) && slot !== this.turn) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;

    const top = this.blocks.at(this.blocks.length - 1), m = this.mover;
    const ovL = Math.max(top.x, m.x), ovR = Math.min(top.x + top.w, m.x + m.w), ovW = ovR - ovL;
    if (ovW <= 3) {
      SFX.capture();
      if (!this.is2P && !this.isBot) { Core.toast('💥 ব্লক পড়ে গেছে! রিস্টার্ট...'); this.scores.splice(0, 1, 0); this.setupTower(); }
      else if (this.isOnline) {
        Core.toast('💥 নতুন টাওয়ার শুরু...');
        this.setupTower();
        if (!fromRemote) this.api.syncMove({ type: 'reset' });
      } else {
        cancelAnimationFrame(this.raf);
        return this.api.onWin(slot === 0 ? (this.isBot ? 'Bot AI' : '🔴 P2 Champion!') : (this.isBot ? 'You (Tower Master!)' : '🔵 P1 Champion!'));
      }
      return;
    }
    const diff = Math.abs(m.x - top.x);
    const finalX = diff <= 5 ? top.x : ovL, finalW = diff <= 5 ? Math.min(165, top.w + 4) : ovW;
    if (diff <= 5) { SFX.goal(); Core.spawnParticles(this.particles, finalX + finalW / 2, m.y + this.cameraY, '#fde047', 16); }
    else SFX.click();
    this.blocks.push({ x: finalX, y: m.y, w: finalW, h: 22, color: m.color });
    this.scores.splice(slot, 1, this.scores.at(slot) + (diff <= 5 ? 25 : 10));
    if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'drop', slot, x: Number(m.x.toFixed(1)) });

    if (!this.is2P && !this.isBot && (this.blocks.length - 1) >= this.targetFloors) {
      SFX.win();
      if (this.level < 12) { this.api.unlockLevel(this.level + 1); Core.toast(`🎉 Tower ${this.level} Complete!`); this.level++; this.setupTower(); }
      else { cancelAnimationFrame(this.raf); return this.api.onWin('P1 (Skyscraper Architect!)'); }
      return;
    }
    if (this.is2P || this.isBot) this.turn = 1 - this.turn;
    this.spawnMovingBlock();
    this.updateHUD();
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'drop' && typeof st.x === 'number') {
      if (this.mover) this.mover.x = st.x;
      this.dropBlock(st.slot, true);
    } else if (st.type === 'reset') {
      this.setupTower();
    } else if (st.type === 'sync' && this.mySlot === 1 && this.mover) {
      if (Math.abs(this.mover.x - st.mx) > 12) {
        this.mover.x = st.mx;
        this.mover.vx = st.mvx;
      }
    }
  },
  updateHUD() {
    if (this.isOnline) {
      const isMe = this.turn === this.mySlot;
      const lbl = isMe ? (this.mySlot === 0 ? 'Your Turn (🔵 P1)' : 'Your Turn (🔴 P2)') : 'Opponent Turn...';
      this.api.setTurn(lbl, this.turn === 0 ? '#059669' : '#2563eb');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.is2P) {
      this.api.setTurn(this.turn === 0 ? '🔵 P1 Turn' : '🔴 P2 Turn', this.turn === 0 ? '#059669' : '#2563eb');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.isBot) {
      this.api.setTurn(this.turn === 0 ? 'Your Turn' : 'Bot Building...', this.turn === 0 ? '#059669' : '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `You: ${this.scores.at(0)} | Bot: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`Tower ${this.level}/12`, '#059669');
      this.api.updateScore(this.scores.at(0), 0, `Floors: ${this.blocks.length - 1}/${this.targetFloors}`);
    }
  },
  loop() {
    if (!this.canvas) return;
    const now = performance.now();
    if (!window.isGamePaused) {
      this.cameraY += (this.targetCameraY - this.cameraY) * 0.12;
      if (this.mover) {
        this.mover.x += this.mover.vx;
        if (this.mover.x < 10) { this.mover.x = 10; this.mover.vx = Math.abs(this.mover.vx); }
        if (this.mover.x + this.mover.w > 310) { this.mover.x = 310 - this.mover.w; this.mover.vx = -Math.abs(this.mover.vx); }

        if (this.isBot && this.turn === 1) {
          const top = this.blocks.at(this.blocks.length - 1);
          if (Math.abs(this.mover.x - top.x) <= 6) this.dropBlock(1, true);
        } else if (this.isOnline && window.onlineAutoBot && this.turn === this.mySlot) {
          const top = this.blocks.at(this.blocks.length - 1);
          if (Math.abs(this.mover.x - top.x) <= 6) this.dropBlock(this.mySlot, false);
        }

        if (this.isOnline && this.mySlot === 0 && now - this.lastSync > 80) {
          this.lastSync = now;
          this.api.syncMove({ type: 'sync', mx: Number(this.mover.x.toFixed(1)), mvx: this.mover.vx });
        }
      }
    }
    const ctx = this.ctx;
    ctx.fillStyle = '#04130f'; ctx.fillRect(0, 0, 320, 420);
    ctx.save(); ctx.translate(0, this.cameraY);
    this.blocks.forEach((b) => { ctx.fillStyle = b.color; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, 20, 5); ctx.fill(); });
    if (this.mover) { ctx.fillStyle = this.mover.color; ctx.beginPath(); ctx.roundRect(this.mover.x, this.mover.y, this.mover.w, 20, 5); ctx.fill(); }
    ctx.restore();
    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
