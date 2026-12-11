window.GameModules = window.GameModules || {};
window.GameModules.pool = {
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
    this.pottedThisTurn = false;
    this.foulScratch = false;
    this.dragging = false;
    this.dragEnd = null;
    this.lastSync = 0;

    api.stage.innerHTML = `<canvas id="poolCanvas" width="320" height="440" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    api.controls.innerHTML = '<div style="text-align:center; color:#fde047; font-size:13px; font-weight:800;">🎱 সাদা বল (Cue Ball) টেনে ধরে শট দিন! (P1: Solids • P2: Stripes)</div>';

    this.canvas = document.getElementById('poolCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.pockets = new Array(
      { x: 18, y: 18 }, { x: 302, y: 18 },
      { x: 14, y: 220 }, { x: 306, y: 220 },
      { x: 18, y: 422 }, { x: 302, y: 422 }
    );
    this.setupTable();

    const getPos = (e) => {
      const r = this.canvas.getBoundingClientRect();
      const t = e.touches ? e.touches.at(0) : e;
      return {
        x: (t.clientX - r.left) * (320 / r.width),
        y: (t.clientY - r.top) * (440 / r.height)
      };
    };

    const down = (e) => {
      e.preventDefault();
      if (window.isGamePaused || this.isMoving()) return;
      if (this.isBot && this.turn === 1) return;
      if (this.isOnline && this.turn !== this.mySlot) return;
      const cue = this.balls.at(0);
      if (!cue || cue.potted) return;
      const p = getPos(e);
      if (Math.hypot(p.x - cue.x, p.y - cue.y) < 42) {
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
      const cue = this.balls.at(0);
      if (!cue || !this.dragEnd) return;
      const dx = cue.x - this.dragEnd.x;
      const dy = cue.y - this.dragEnd.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 10) {
        const power = Math.min(14.5, dist * 0.14);
        const ang = Math.atan2(dy, dx);
        this.shootCue(Math.cos(ang) * power, Math.sin(ang) * power, false);
      }
      this.dragEnd = null;
    };

    this.canvas.addEventListener('pointerdown', down);
    this.canvas.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    this.cleanup = () => window.removeEventListener('pointerup', up);

    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupTable() {
    this.turn = 0;
    this.scores = new Array(0, 0);
    this.balls = new Array({
      id: 0, x: 160, y: 345, vx: 0, vy: 0, r: 9.5, color: '#ffffff', type: 'cue', potted: false
    });

    const colors = new Array('#eab308', '#2563eb', '#dc2626', '#7c3aed', '#f97316', '#16a34a', '#991b1b');
    let idx = 0;
    const rows = this.is2P ? 4 : Math.min(4, 2 + Math.floor((this.level - 1) / 3));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c <= r; c++) {
        idx++;
        const isBlack = (r === 2 && c === 1 && rows >= 3);
        const type = isBlack ? 'eight' : (idx % 2 === 1 ? 'solid' : 'stripe');
        const col = isBlack ? '#111827' : colors.at(idx % colors.length);
        this.balls.push({
          id: idx,
          x: 160 + (c - r / 2) * 20.5,
          y: 125 - r * 18,
          vx: 0,
          vy: 0,
          r: 9.5,
          color: col,
          type,
          potted: false
        });
      }
    }
    this.updateHUD();
  },
  isMoving() {
    return this.balls.some((b) => !b.potted && (Math.abs(b.vx) > 0.04 || Math.abs(b.vy) > 0.04));
  },
  shootCue(vx, vy, fromRemote) {
    const cue = this.balls.at(0);
    if (!cue) return;
    SFX.move();
    cue.vx = vx;
    cue.vy = vy;
    this.wasMoving = true;
    this.pottedThisTurn = false;
    this.foulScratch = false;
    if (this.isOnline && !fromRemote) {
      this.api.syncMove({ type: 'shoot', vx: Number(vx.toFixed(3)), vy: Number(vy.toFixed(3)) });
    }
  },
  updateHUD() {
    if (this.is2P) {
      const lbl = this.turn === 0
        ? (this.isOnline && this.mySlot === 0 ? 'Your Turn (P1 Solids)' : 'P1 Turn (Solids)')
        : (this.isOnline && this.mySlot === 1 ? 'Your Turn (P2 Stripes)' : 'P2 Turn (Stripes)');
      this.api.setTurn(lbl, this.turn === 0 ? '#059669' : '#2563eb');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 Solids: ${this.scores.at(0)} | 🔴 Stripes: ${this.scores.at(1)}`);
    } else {
      const lbl = this.turn === 0 ? `Table ${this.level}/12 (Your Shot)` : 'Bot Aiming...';
      this.api.setTurn(lbl, this.turn === 0 ? '#059669' : '#d97706');
      const rem = this.balls.filter((b) => b.id > 0 && !b.potted).length;
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `Balls Left: ${rem}`);
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'shoot') {
      this.shootCue(st.vx, st.vy, true);
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (Array.isArray(st.balls)) {
        st.balls.forEach((bData, i) => {
          const b = this.balls.at(i);
          if (b) {
            b.x = bData.x;
            b.y = bData.y;
            b.vx = bData.vx;
            b.vy = bData.vy;
            b.potted = bData.potted;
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
    const cue = this.balls.at(0);
    const targets = this.balls.filter((b) => b.id > 0 && !b.potted);
    if (!cue || targets.length === 0) return;
    const target = targets.at(Math.floor(Math.random() * targets.length));
    const pocket = this.pockets.at(Math.floor(Math.random() * this.pockets.length));
    const toPocketAng = Math.atan2(pocket.y - target.y, pocket.x - target.x);
    const ghostX = target.x - Math.cos(toPocketAng) * (target.r * 1.9);
    const ghostY = target.y - Math.sin(toPocketAng) * (target.r * 1.9);
    const err = this.api.mode === 'bot_hard' ? 0.03 : (this.api.mode === 'bot_mid' ? 0.07 : 0.12);
    const shotAng = Math.atan2(ghostY - cue.y, ghostX - cue.x) + (Math.random() - 0.5) * err;
    const power = 10.5 + Math.random() * 3.0;
    this.shootCue(Math.cos(shotAng) * power, Math.sin(shotAng) * power, false);
  },
  handleTurnEnd() {
    const cue = this.balls.at(0);
    if (cue && cue.potted) {
      cue.potted = false;
      cue.x = 160;
      cue.y = 345;
      cue.vx = 0;
      cue.vy = 0;
      this.foulScratch = true;
      Core.toast('⚠️ Cue Ball Scratch! Turn switched.');
    }

    const activeBalls = this.balls.filter((b) => b.id > 0 && !b.potted);
    if (activeBalls.length === 0) {
      SFX.win();
      if (this.is2P) {
        cancelAnimationFrame(this.raf);
        return this.api.onWin(this.scores.at(0) >= this.scores.at(1) ? '🔵 P1 (Pool Champion)' : '🔴 P2 (Pool Champion)');
      }
      if (this.level < 12) {
        this.api.unlockLevel(this.level + 1);
        Core.toast(`🎉 Table ${this.level} Cleared!`);
        this.level++;
        this.setupTable();
        return;
      } else {
        cancelAnimationFrame(this.raf);
        return this.api.onWin('P1 (8-Ball Master - 12 Tables!)');
      }
    }

    if (this.is2P) {
      if (!this.pottedThisTurn || this.foulScratch) {
        this.turn = 1 - this.turn;
      }
      this.updateHUD();
      if (this.isOnline && window.onlineAutoBot && this.turn === this.mySlot) {
        setTimeout(() => this.doBotShot(), 650);
      }
    } else if (this.isBot) {
      if (!this.pottedThisTurn || this.foulScratch) {
        this.turn = 1 - this.turn;
      }
      this.updateHUD();
      if (this.turn === 1) {
        setTimeout(() => this.doBotShot(), 750);
      }
    } else {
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
          this.balls.forEach((b) => {
            if (b.potted) return;
            b.x += b.vx * 0.5;
            b.y += b.vy * 0.5;
            b.vx *= 0.988;
            b.vy *= 0.988;
            if (Math.hypot(b.vx, b.vy) < 0.04) { b.vx = 0; b.vy = 0; }

            if (b.x < 18 + b.r) { b.x = 18 + b.r; b.vx = Math.abs(b.vx) * 0.85; }
            if (b.x > 302 - b.r) { b.x = 302 - b.r; b.vx = -Math.abs(b.vx) * 0.85; }
            if (b.y < 18 + b.r) { b.y = 18 + b.r; b.vy = Math.abs(b.vy) * 0.85; }
            if (b.y > 422 - b.r) { b.y = 422 - b.r; b.vy = -Math.abs(b.vy) * 0.85; }

            for (const pk of this.pockets) {
              if (Math.hypot(b.x - pk.x, b.y - pk.y) < 17.5) {
                b.potted = true;
                b.vx = 0;
                b.vy = 0;
                SFX.coin();
                Core.spawnParticles(this.particles, pk.x, pk.y, '#fde047', 14);
                if (b.id > 0) {
                  if (this.is2P) {
                    if (b.type === 'eight') {
                      const ownLeft = this.balls.some((ob) => !ob.potted && ob.type === (this.turn === 0 ? 'solid' : 'stripe'));
                      cancelAnimationFrame(this.raf);
                      if (ownLeft) {
                        return this.api.onWin(this.turn === 0 ? '🔴 P2 (Opponent Early 8-Ball Foul)' : '🔵 P1 (Opponent Early 8-Ball Foul)');
                      }
                      return this.api.onWin(this.turn === 0 ? '🔵 P1 (8-Ball Winner!)' : '🔴 P2 (8-Ball Winner!)');
                    }
                    const scorer = b.type === 'solid' ? 0 : 1;
                    this.scores.splice(scorer, 1, this.scores.at(scorer) + 1);
                    if (scorer === this.turn) this.pottedThisTurn = true;
                  } else {
                    this.scores.splice(this.turn, 1, this.scores.at(this.turn) + 1);
                    this.pottedThisTurn = true;
                  }
                }
                break;
              }
            }
          });

          for (let i = 0; i < this.balls.length; i++) {
            const a = this.balls.at(i);
            if (a.potted) continue;
            for (let j = i + 1; j < this.balls.length; j++) {
              const b = this.balls.at(j);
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
                const velAlongNormal = dvx * nx + dvy * ny;
                if (velAlongNormal < 0) {
                  const imp = -1.92 * velAlongNormal * 0.5;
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

        if (this.isOnline && now - this.lastSync > 45) {
          this.lastSync = now;
          this.api.syncMove({
            type: 'sync',
            turn: this.turn,
            scores: this.scores,
            balls: this.balls.map((b) => ({
              x: Number(b.x.toFixed(1)),
              y: Number(b.y.toFixed(1)),
              vx: Number(b.vx.toFixed(2)),
              vy: Number(b.vy.toFixed(2)),
              potted: b.potted
            }))
          });
        }
      } else {
        this.balls.forEach((b) => {
          if (b.potted) return;
          b.x += b.vx;
          b.y += b.vy;
          b.vx *= 0.988;
          b.vy *= 0.988;
        });
      }
    }
    const ctx = this.ctx;
    ctx.fillStyle = '#78350f';
    ctx.fillRect(0, 0, 320, 440);
    ctx.fillStyle = '#065f46';
    ctx.fillRect(16, 16, 288, 408);
    ctx.strokeStyle = '#047857';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, 288, 408);

    ctx.fillStyle = '#090d16';
    this.pockets.forEach((pk) => {
      ctx.beginPath();
      ctx.arc(pk.x, pk.y, 15, 0, Math.PI * 2);
      ctx.fill();
    });

    const cue = this.balls.at(0);
    if (this.dragging && cue && !cue.potted && this.dragEnd) {
      const dx = cue.x - this.dragEnd.x;
      const dy = cue.y - this.dragEnd.y;
      const ang = Math.atan2(dy, dx);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)';
      ctx.setLineDash(new Array(5, 5));
      ctx.beginPath();
      ctx.moveTo(cue.x, cue.y);
      ctx.lineTo(cue.x + Math.cos(ang) * 160, cue.y + Math.sin(ang) * 160);
      ctx.stroke();
      ctx.setLineDash(new Array());

      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cue.x - Math.cos(ang) * 16, cue.y - Math.sin(ang) * 16);
      ctx.lineTo(cue.x - Math.cos(ang) * 95, cue.y - Math.sin(ang) * 95);
      ctx.stroke();
    }

    this.balls.forEach((b) => {
      if (b.potted) return;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      if (b.type === 'stripe') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(b.x - b.r * 0.85, b.y - 3.5, b.r * 1.7, 7);
      }
      if (b.id > 0) {
        ctx.fillStyle = b.type === 'eight' ? '#ffffff' : '#090d16';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(b.id), b.x, b.y + 0.5);
      }
    });

    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() {
    cancelAnimationFrame(this.raf);
    if (this.cleanup) this.cleanup();
    this.canvas = null;
  }
};
