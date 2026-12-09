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
    this.combos = new Array(0, 0);
    this.lastSync = 0;

    api.stage.innerHTML = `<canvas id="tsCanvas" width="320" height="430" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    if (this.isOnline) {
      const btnCls = this.mySlot === 0 ? 'btn-emerald' : 'btn-royal';
      const btnLbl = this.mySlot === 0 ? '🔵 P1 (You) • DROP BLOCK 🏗️' : '🔴 P2 (You) • DROP BLOCK 🏗️';
      api.controls.innerHTML = `<button class="${btnCls}" style="width:100%; height:54px; border:none; border-radius:14px; font-size:17px; font-weight:900; color:#fff;" onpointerdown="GameModules.towerstack.dropBlock(${this.mySlot})">${btnLbl}</button>`;
    } else if (api.mode === 'offline_p2') {
      api.controls.innerHTML =
        '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">' +
          '<button class="btn-emerald" style="height:54px; border:none; border-radius:14px; font-size:15px; font-weight:900; color:#fff;" onpointerdown="GameModules.towerstack.dropBlock(0)">🔵 P1 DROP 🏗️</button>' +
          '<button class="btn-royal" style="height:54px; border:none; border-radius:14px; font-size:15px; font-weight:900; color:#fff;" onpointerdown="GameModules.towerstack.dropBlock(1)">🔴 P2 DROP 🏗️</button>' +
        '</div>';
    } else {
      api.controls.innerHTML = `<button class="full-btn btn-gold" style="height:54px; margin:0; font-size:17px;" onpointerdown="GameModules.towerstack.dropBlock(0)">🏗️ TAP TO DROP BLOCK</button>`;
    }

    this.canvas = document.getElementById('tsCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();

    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (api.mode === 'offline_p2') {
        this.dropBlock(this.turn);
      } else {
        this.dropBlock(this.mySlot);
      }
    });

    this.setupTower();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupTower() {
    this.turn = 0;
    this.targetFloors = 10 + this.level * 2;
    this.blockH = 22;
    this.cameraY = 0;
    this.targetCameraY = 0;
    this.palette = new Array('#10b981', '#38bdf8', '#f59e0b', '#a855f7', '#ec4899', '#eab308', '#14b8a6');
    this.blocks = new Array({
      x: 85,
      y: 390,
      w: 150,
      h: this.blockH,
      color: '#f59e0b',
      owner: -1
    });
    this.fallingDebris = new Array();
    this.spawnMovingBlock();
    this.updateHUD();
  },
  spawnMovingBlock() {
    const top = this.blocks.at(this.blocks.length - 1);
    const floorNum = this.blocks.length;
    const baseSpd = 2.4 + Math.min(3.6, floorNum * 0.14 + this.level * 0.12);
    const fromLeft = floorNum % 2 === 1;
    const col = this.is2P
      ? (this.turn === 0 ? '#10b981' : '#38bdf8')
      : this.palette.at(floorNum % this.palette.length);

    this.mover = {
      x: fromLeft ? 10 : (310 - top.w),
      y: top.y - this.blockH,
      w: top.w,
      h: this.blockH,
      vx: fromLeft ? baseSpd : -baseSpd,
      color: col
    };

    if (this.blocks.length > 8) {
      this.targetCameraY = (this.blocks.length - 8) * this.blockH;
    }
  },
  dropBlock(slot, fromRemote = false) {
    if (window.isGamePaused || !this.mover) return;
    if (this.isBot && this.turn === 1) return;
    if ((this.is2P || this.isBot) && slot !== this.turn) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;

    const top = this.blocks.at(this.blocks.length - 1);
    const m = this.mover;
    const overlapLeft = Math.max(top.x, m.x);
    const overlapRight = Math.min(top.x + top.w, m.x + m.w);
    const overlapW = overlapRight - overlapLeft;

    if (overlapW <= 3) {
      SFX.capture();
      Core.spawnParticles(this.particles, m.x + m.w / 2, m.y + this.cameraY, '#ef4444', 24);
      if (!this.is2P && !this.isBot) {
        Core.toast('💥 ব্লক পড়ে গেছে! আবার চেষ্টা করুন');
        this.scores.splice(0, 1, 0);
        this.setupTower();
      } else if (this.isOnline) {
        Core.toast('💥 টাওয়ার ভেঙেছে! নতুন টাওয়ার শুরু...');
        this.setupTower();
        if (!fromRemote) this.api.syncMove({ type: 'reset' });
      } else {
        SFX.win();
        cancelAnimationFrame(this.raf);
        const winTxt = slot === 0
          ? (this.isBot ? 'Bot AI' : '🔴 P2 (Skyscraper Champion!)')
          : (this.isBot ? 'You (Skyscraper Champion!)' : '🔵 P1 (Skyscraper Champion!)');
        return this.api.onWin(winTxt);
      }
      return;
    }

    const diff = Math.abs(m.x - top.x);
    let finalX = overlapLeft;
    let finalW = overlapW;
    let pts = 10;

    if (diff <= 5) {
      finalX = top.x;
      finalW = Math.min(165, top.w + 4);
      this.combos.splice(slot, 1, this.combos.at(slot) + 1);
      pts = 20 + this.combos.at(slot) * 5;
      SFX.goal();
      Core.spawnParticles(this.particles, finalX + finalW / 2, m.y + this.cameraY, '#fde047', 18);
      Core.toast(`✨ PERFECT! +${pts}`);
    } else {
      this.combos.splice(slot, 1, 0);
      SFX.click();
      const cutW = m.w - overlapW;
      const cutX = m.x < top.x ? m.x : overlapRight;
      this.fallingDebris.push({
        x: cutX,
        y: m.y,
        w: cutW,
        h: this.blockH,
        vy: 1,
        color: m.color
      });
    }

    this.blocks.push({
      x: finalX,
      y: m.y,
      w: finalW,
      h: this.blockH,
      color: m.color,
      owner: slot
    });

    this.scores.splice(slot, 1, this.scores.at(slot) + pts);

    if (this.isOnline && !fromRemote) {
      this.api.syncMove({
        type: 'drop',
        slot,
        x: Number(m.x.toFixed(1))
      });
    }

    if (!this.is2P && !this.isBot && (this.blocks.length - 1) >= this.targetFloors) {
      SFX.win();
      if (this.level < 12) {
        this.api.unlockLevel(this.level + 1);
        Core.toast(`🎉 Tower ${this.level} Complete!`);
        this.level++;
        this.setupTower();
      } else {
        cancelAnimationFrame(this.raf);
        return this.api.onWin('P1 (Skyscraper Architect - 12 Towers!)');
      }
      return;
    }

    if (this.is2P || this.isBot) {
      this.turn = 1 - this.turn;
    }
    this.spawnMovingBlock();
    this.updateHUD();

    if (this.isBot && this.turn === 1) {
      setTimeout(() => this.doBotDrop(), 550);
    } else if (this.isOnline && window.onlineAutoBot && this.turn === this.mySlot) {
      setTimeout(() => this.doBotDrop(), 550);
    }
  },
  doBotDrop() {
    if (window.isGamePaused || !this.mover) return;
    const top = this.blocks.at(this.blocks.length - 1);
    const err = this.api.mode === 'bot_hard' ? 4 : (this.api.mode === 'bot_mid' ? 14 : 26);
    if (Math.abs(this.mover.x - top.x) <= err) {
      this.dropBlock(this.turn, false);
    } else {
      setTimeout(() => this.doBotDrop(), 50);
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'drop' && typeof st.x === 'number') {
      if (this.mover) this.mover.x = st.x;
      this.dropBlock(st.slot, true);
    } else if (st.type === 'reset') {
      this.setupTower();
    }
  },
  updateHUD() {
    if (this.is2P) {
      const lbl = this.turn === 0
        ? (this.isOnline && this.mySlot === 0 ? 'Your Turn (🔵 P1)' : '🔵 P1 Turn')
        : (this.isOnline && this.mySlot === 1 ? 'Your Turn (🔴 P2)' : '🔴 P2 Turn');
      this.api.setTurn(lbl, this.turn === 0 ? '#059669' : '#2563eb');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.isBot) {
      this.api.setTurn(this.turn === 0 ? 'Your Turn' : 'Bot Building...', this.turn === 0 ? '#059669' : '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `You: ${this.scores.at(0)} | Bot: ${this.scores.at(1)}`);
    } else {
      const built = this.blocks.length - 1;
      this.api.setTurn(`Tower ${this.level}/12`, '#059669');
      this.api.updateScore(this.scores.at(0), 0, `Floors: ${built}/${this.targetFloors} • Score: ${this.scores.at(0)}`);
    }
  },
  loop() {
    if (!this.canvas) return;
    if (!window.isGamePaused) {
      this.cameraY += (this.targetCameraY - this.cameraY) * 0.12;
      if (this.mover) {
        this.mover.x += this.mover.vx;
        if (this.mover.x < 10) {
          this.mover.x = 10;
          this.mover.vx = Math.abs(this.mover.vx);
        }
        if (this.mover.x + this.mover.w > 310) {
          this.mover.x = 310 - this.mover.w;
          this.mover.vx = -Math.abs(this.mover.vx);
        }
      }
      for (let i = this.fallingDebris.length - 1; i >= 0; i--) {
        const d = this.fallingDebris.at(i);
        d.y += d.vy;
        d.vy += 0.35;
        if (d.y + this.cameraY > 460) {
          this.fallingDebris.splice(i, 1);
        }
      }
    }

    const ctx = this.ctx;
    ctx.fillStyle = '#04130f';
    ctx.fillRect(0, 0, 320, 430);

    ctx.save();
    ctx.translate(0, this.cameraY);

    // Stacked Blocks
    this.blocks.forEach((b) => {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h - 2, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });

    // Moving Block
    if (this.mover) {
      ctx.fillStyle = this.mover.color;
      ctx.beginPath();
      ctx.roundRect(this.mover.x, this.mover.y, this.mover.w, this.mover.h - 2, 5);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    // Falling Cut Pieces
    this.fallingDebris.forEach((d) => {
      ctx.fillStyle = d.color;
      ctx.globalAlpha = 0.7;
      ctx.fillRect(d.x, d.y, d.w, d.h - 2);
      ctx.globalAlpha = 1;
    });

    ctx.restore();
    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() {
    cancelAnimationFrame(this.raf);
    this.canvas = null;
  }
};
