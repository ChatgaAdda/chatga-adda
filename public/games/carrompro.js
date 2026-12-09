window.GameModules = window.GameModules || {};
window.GameModules.carrompro = {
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
    this.queenPending = false;
    this.pottedThisTurn = false;
    this.foulStriker = false;
    this.dragging = false;
    this.dragEnd = null;
    this.lastSync = 0;

    api.stage.innerHTML = `<canvas id="cmCanvas" width="330" height="330" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    api.controls.innerHTML =
      '<div style="display:flex; flex-direction:column; gap:6px; align-items:center;">' +
        '<input id="cmSlider" type="range" min="68" max="262" value="165" style="width:88%; accent-color:#fde047;" oninput="GameModules.carrom.slideStriker(this.value)">' +
        '<div style="color:#fde047; font-size:12px; font-weight:800;">🎯 স্লাইডার দিয়ে স্ট্রাইকার বসান, তারপর স্ট্রাইকার টেনে ধরে শট দিন!</div>' +
      '</div>';

    this.canvas = document.getElementById('cmCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.pockets = new Array(
      { x: 24, y: 24 }, { x: 306, y: 24 },
      { x: 24, y: 306 }, { x: 306, y: 306 }
    );
    this.setupBoard();

    const getPos = (e) => {
      const r = this.canvas.getBoundingClientRect();
      const t = e.touches ? e.touches.at(0) : e;
      let x = (t.clientX - r.left) * (330 / r.width);
      let y = (t.clientY - r.top) * (330 / r.height);
      if (this.isOnline && this.mySlot === 1) {
        x = 330 - x;
        y = 330 - y;
      }
      return { x, y };
    };

    const down = (e) => {
      e.preventDefault();
      if (window.isGamePaused || this.isMoving()) return;
      if (this.isBot && this.turn === 1) return;
      if (this.isOnline && this.turn !== this.mySlot) return;
      const st = this.pieces.at(0);
      if (!st || st.potted) return;
      const p = getPos(e);
      if (Math.hypot(p.x - st.x, p.y - st.y) < 42) {
        this.dragging = true;
        this.dragEnd = p;
      }
    };

    const move = (e) => {
      e.preventDefault();
      if (!this.dragging) return;
      this.dragEnd = getPos(e);
    };

    const up = () => {
      if (!this.dragging) return;
      this.dragging = false;
      const st = this.pieces.at(0);
      if (!st || !this.dragEnd) return;
      const dx = st.x - this.dragEnd.x;
      const dy = st.y - this.dragEnd.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 10) {
        const power = Math.min(15.5, dist * 0.16);
        const ang = Math.atan2(dy, dx);
        this.shootStriker(st.x, Math.cos(ang) * power, Math.sin(ang) * power, false);
      }
      this.dragEnd = null;
    };

    this.canvas.addEventListener('pointerdown', down);
    this.canvas.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    this.cleanup = () => window.removeEventListener('pointerup', up);

    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupBoard() {
    this.turn = 0;
    this.scores = new Array(0, 0);
    this.queenPending = false;
    this.pieces = new Array({
      id: 0, x: 165, y: 274, vx: 0, vy: 0, r: 12.5, type: 'striker', potted: false
    });

    // Queen in Center
    this.pieces.push({ id: 1, x: 165, y: 165, vx: 0, vy: 0, r: 9.5, type: 'queen', potted: false });

    const ring1 = 6;
    for (let i = 0; i < ring1; i++) {
      const a = (i * Math.PI * 2) / ring1;
      this.pieces.push({
        id: i + 2,
        x: 165 + Math.cos(a) * 20,
        y: 165 + Math.sin(a) * 20,
        vx: 0,
        vy: 0,
        r: 9.5,
        type: i % 2 === 0 ? 'white' : 'black',
        potted: false
      });
    }

    const ring2 = this.is2P ? 12 : Math.min(12, 4 + this.level);
    for (let i = 0; i < ring2; i++) {
      const a = (i * Math.PI * 2) / ring2 + 0.25;
      this.pieces.push({
        id: i + 8,
        x: 165 + Math.cos(a) * 39,
        y: 165 + Math.sin(a) * 39,
        vx: 0,
        vy: 0,
        r: 9.5,
        type: i % 2 === 0 ? 'white' : 'black',
        potted: false
      });
    }

    this.placeStrikerForTurn();
    this.updateHUD();
  },
  placeStrikerForTurn() {
    const st = this.pieces.at(0);
    if (!st) return;
    st.potted = false;
    st.vx = 0;
    st.vy = 0;
    st.x = 165;
    st.y = (this.is2P && this.turn === 1) ? 56 : 274;
    const sl = document.getElementById('cmSlider');
    if (sl) sl.value = '165';
  },
  slideStriker(val) {
    if (window.isGamePaused || this.isMoving()) return;
    if (this.isBot && this.turn === 1) return;
    if (this.isOnline && this.turn !== this.mySlot) return;
    const st = this.pieces.at(0);
    if (!st) return;
    const num = Number(val);
    st.x = (this.isOnline && this.mySlot === 1) ? (330 - num) : num;
  },
  isMoving() {
    return this.pieces.some((p) => !p.potted && (Math.abs(p.vx) > 0.04 || Math.abs(p.vy) > 0.04));
  },
  shootStriker(sx, vx, vy, fromRemote) {
    const st = this.pieces.at(0);
    if (!st) return;
    SFX.move();
    st.x = sx;
    st.vx = vx;
    st.vy = vy;
    this.wasMoving = true;
    this.pottedThisTurn = false;
    this.foulStriker = false;
    if (this.isOnline && !fromRemote) {
      this.api.syncMove({
        type: 'shoot',
        sx: Number(sx.toFixed(1)),
        vx: Number(vx.toFixed(3)),
        vy: Number(vy.toFixed(3))
      });
    }
  },
  updateHUD() {
    if (this.is2P) {
      const lbl = this.turn === 0
        ? (this.isOnline && this.mySlot === 0 ? 'Your Turn (White)' : 'P1 Turn (White)')
        : (this.isOnline && this.mySlot === 1 ? 'Your Turn (Black)' : 'P2 Turn (Black)');
      this.api.setTurn(lbl, this.turn === 0 ? '#059669' : '#2563eb');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `⚪ P1: ${this.scores.at(0)} | ⚫ P2: ${this.scores.at(1)}`);
    } else if (this.isBot) {
      this.api.setTurn(this.turn === 0 ? 'Your Turn (White)' : 'Bot Aiming...', this.turn === 0 ? '#059669' : '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `You: ${this.scores.at(0)} | Bot: ${this.scores.at(1)}`);
    } else {
      const rem = this.pieces.filter((p) => p.id > 0 && !p.potted).length;
      this.api.setTurn(`Board ${this.level}/12`, '#059669');
      this.api.updateScore(this.scores.at(0), 0, `Score: ${this.scores.at(0)} • Coins Left: ${rem}`);
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'shoot') {
      this.shootStriker(st.sx, st.vx, st.vy, true);
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (Array.isArray(st.pieces)) {
        st.pieces.forEach((pData, i) => {
          const p = this.pieces.at(i);
          if (p) {
            p.x = pData.x;
            p.y = pData.y;
            p.vx = pData.vx;
            p.vy = pData.vy;
            p.potted = pData.potted;
          }
        });
      }
      if (typeof st.turn === 'number') this.turn = st.turn;
      if (Array.isArray(st.scores)) this.scores = st.scores;
      this.updateHUD();
    }
  },
  doBotShot() {
    if (this.isMoving() || window.isGamePaused) return;
    const st = this.pieces.at(0);
    const targets = this.pieces.filter((p) => p.id > 0 && !p.potted && (p.type === 'black' || p.type === 'queen'));
    const fallback = this.pieces.filter((p) => p.id > 0 && !p.potted);
    const poolList = targets.length > 0 ? targets : fallback;
    if (!st || poolList.length === 0) return;

    const target = poolList.at(Math.floor(Math.random() * poolList.length));
    const sx = Math.max(70, Math.min(260, target.x + (Math.random() - 0.5) * 40));
    const pocket = this.pockets.at(Math.floor(Math.random() * this.pockets.length));
    const toPkAng = Math.atan2(pocket.y - target.y, pocket.x - target.x);
    const ghostX = target.x - Math.cos(toPkAng) * 20;
    const ghostY = target.y - Math.sin(toPkAng) * 20;
    const err = this.api.mode === 'bot_hard' ? 0.03 : (this.api.mode === 'bot_mid' ? 0.08 : 0.16);
    const shotAng = Math.atan2(ghostY - st.y, ghostX - sx) + (Math.random() - 0.5) * err;
    const power = 11.5 + Math.random() * 3.2;
    this.shootStriker(sx, Math.cos(shotAng) * power, Math.sin(shotAng) * power, false);
  },
  handleTurnEnd() {
    if (this.foulStriker) {
      Core.toast('⚠️ Striker Foul! Turn switched.');
      this.scores.splice(this.turn, 1, Math.max(0, this.scores.at(this.turn) - 10));
    }

    const activeCoins = this.pieces.filter((p) => p.id > 0 && !p.potted);
    if (activeCoins.length === 0) {
      SFX.win();
      if (this.is2P || this.isBot) {
        cancelAnimationFrame(this.raf);
        const winTxt = this.scores.at(0) >= this.scores.at(1)
          ? (this.isBot ? 'You (Carrom Master!)' : '⚪ P1 (Carrom Master!)')
          : (this.isBot ? 'Bot AI' : '⚫ P2 (Carrom Master!)');
        return this.api.onWin(winTxt);
      }
      if (this.level < 12) {
        this.api.unlockLevel(this.level + 1);
        Core.toast(`🎉 Board ${this.level} Cleared!`);
        this.level++;
        this.setupBoard();
        return;
      } else {
        cancelAnimationFrame(this.raf);
        return this.api.onWin('P1 (Carrom King - 12 Boards!)');
      }
    }

    if (this.is2P || this.isBot) {
      if (!this.pottedThisTurn || this.foulStriker) {
        this.turn = 1 - this.turn;
      }
      this.placeStrikerForTurn();
      this.updateHUD();
      if (this.isBot && this.turn === 1) {
        setTimeout(() => this.doBotShot(), 750);
      } else if (this.isOnline && window.onlineAutoBot && this.turn === this.mySlot) {
        setTimeout(() => this.doBotShot(), 750);
      }
    } else {
      this.placeStrikerForTurn();
      this.updateHUD();
    }
  },
  loop() {
    if (!this.canvas) return;
    const now = performance.now();
    if (!window.isGamePaused) {
      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        for (let step = 0; step < 2; step++) {
          this.pieces.forEach((p) => {
            if (p.potted) return;
            p.x += p.vx * 0.5;
            p.y += p.vy * 0.5;
            p.vx *= 0.986;
            p.vy *= 0.986;
            if (Math.hypot(p.vx, p.vy) < 0.04) { p.vx = 0; p.vy = 0; }

            if (p.x < 16 + p.r) { p.x = 16 + p.r; p.vx = Math.abs(p.vx) * 0.85; }
            if (p.x > 314 - p.r) { p.x = 314 - p.r; p.vx = -Math.abs(p.vx) * 0.85; }
            if (p.y < 16 + p.r) { p.y = 16 + p.r; p.vy = Math.abs(p.vy) * 0.85; }
            if (p.y > 314 - p.r) { p.y = 314 - p.r; p.vy = -Math.abs(p.vy) * 0.85; }

            for (const pk of this.pockets) {
              if (Math.hypot(p.x - pk.x, p.y - pk.y) < 16.5) {
                p.potted = true;
                p.vx = 0;
                p.vy = 0;
                if (p.type === 'striker') {
                  SFX.capture();
                  this.foulStriker = true;
                } else {
                  SFX.coin();
                  Core.spawnParticles(this.particles, pk.x, pk.y, '#fde047', 14);
                  if (p.type === 'queen') {
                    this.queenPending = true;
                    this.pottedThisTurn = true;
                    this.scores.splice(this.turn, 1, this.scores.at(this.turn) + 50);
                    Core.toast('👑 RED QUEEN POTTED! +50');
                  } else if (this.is2P || this.isBot) {
                    const owner = p.type === 'white' ? 0 : 1;
                    this.scores.splice(owner, 1, this.scores.at(owner) + 20);
                    if (owner === this.turn) {
                      this.pottedThisTurn = true;
                      if (this.queenPending) {
                        this.queenPending = false;
                        Core.toast('👑 Queen Covered!');
                      }
                    }
                  } else {
                    this.scores.splice(0, 1, this.scores.at(0) + 20);
                    this.pottedThisTurn = true;
                  }
                }
                break;
              }
            }
          });

          for (let i = 0; i < this.pieces.length; i++) {
            const a = this.pieces.at(i);
            if (a.potted) continue;
            for (let j = i + 1; j < this.pieces.length; j++) {
              const b = this.pieces.at(j);
              if (b.potted) continue;
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const dist = Math.hypot(dx, dy);
              const minD = a.r + b.r;
              if (dist > 0 && dist < minD) {
                const nx = dx / dist;
                const ny = dy / dist;
                const overlap = (minD - dist) * 0.5;
                a.x -= nx * overlap;
                a.y -= ny * overlap;
                b.x += nx * overlap;
                b.y += ny * overlap;

                const dvx = b.vx - a.vx;
                const dvy = b.vy - a.vy;
                const vel = dvx * nx + dvy * ny;
                if (vel < 0) {
                  const imp = -1.9 * vel * 0.5;
                  a.vx -= imp * nx;
                  a.vy -= imp * ny;
                  b.vx += imp * nx;
                  b.vy += imp * ny;
                }
              }
            }
          }
        }

        const movingNow = this.isMoving();
        if (this.wasMoving && !movingNow) {
          this.wasMoving = false;
          this.handleTurnEnd();
        }

        if (this.isOnline && now - this.lastSync > 55) {
          this.lastSync = now;
          this.api.syncMove({
            type: 'sync',
            turn: this.turn,
            scores: this.scores,
            pieces: this.pieces.map((p) => ({
              x: Number(p.x.toFixed(1)),
              y: Number(p.y.toFixed(1)),
              vx: Number(p.vx.toFixed(2)),
              vy: Number(p.vy.toFixed(2)),
              potted: p.potted
            }))
          });
        }
      }
    }

    const ctx = this.ctx;
    ctx.save();
    if (this.isOnline && this.mySlot === 1) {
      ctx.translate(330, 330);
      ctx.rotate(Math.PI);
    }

    // Wooden Frame & Board
    ctx.fillStyle = '#78350f';
    ctx.fillRect(0, 0, 330, 330);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(14, 14, 302, 302);

    // Baselines & Center Circle
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(56, 56, 218, 218);
    ctx.beginPath();
    ctx.arc(165, 165, 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(165, 165, 12, 0, Math.PI * 2);
    ctx.stroke();

    // 4 Corner Pockets
    ctx.fillStyle = '#111827';
    this.pockets.forEach((pk) => {
      ctx.beginPath();
      ctx.arc(pk.x, pk.y, 15, 0, Math.PI * 2);
      ctx.fill();
    });

    // Aim Line
    const st = this.pieces.at(0);
    if (this.dragging && st && !st.potted && this.dragEnd) {
      const dx = st.x - this.dragEnd.x;
      const dy = st.y - this.dragEnd.y;
      const ang = Math.atan2(dy, dx);
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.75)';
      ctx.setLineDash(new Array(5, 5));
      ctx.beginPath();
      ctx.moveTo(st.x, st.y);
      ctx.lineTo(st.x + Math.cos(ang) * 140, st.y + Math.sin(ang) * 140);
      ctx.stroke();
      ctx.setLineDash(new Array());
    }

    // Pieces & Striker
    this.pieces.forEach((p) => {
      if (p.potted) return;
      if (p.type === 'striker') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.fillStyle = p.type === 'queen' ? '#dc2626' : (p.type === 'white' ? '#ffffff' : '#1e293b');
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    });

    Core.updateAndDrawParticles(ctx, this.particles);
    ctx.restore();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() {
    cancelAnimationFrame(this.raf);
    if (this.cleanup) this.cleanup();
    this.canvas = null;
  }
};
