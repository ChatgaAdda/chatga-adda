window.GameModules = window.GameModules || {};
window.GameModules.carrompro = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.isBot = !this.is2P && api.mode !== 'solo';
    this.mySlot = api.mySlot || 0;
    this.flipView = this.isOnline && this.mySlot === 1;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.turn = 0;
    this.scores = new Array(0, 0);
    this.aimAngle = 0;
    this.dragging = false;
    this.dragEnd = null;
    this.gameEnded = false;
    this.lastSync = 0;
    this.lastSlideSend = 0;

    if (api && api.unlockLevel) {
      for (let lv = 1; lv <= 12; lv++) api.unlockLevel(lv);
    }

    api.stage.innerHTML = `<canvas id="cmCanvas" width="330" height="330" style="width:100%; max-width:345px; height:auto; border-radius:16px; border:2.5px solid #f59e0b; touch-action:none;"></canvas>`;
    api.controls.innerHTML =
      '<div style="background:#0f172a; border:1.5px solid #f59e0b; border-radius:14px; padding:8px; margin-bottom:20px;">' +
        '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:6px;">' +
          '<div><div style="font-size:10.5px; color:#94a3b8; font-weight:800;">◀ পজিশন (Position) ▶</div><input id="cmSlider" type="range" min="66" max="264" value="165" style="width:100%; accent-color:#10b981;" oninput="GameModules.carrompro.slideStriker(this.value)"></div>' +
          '<div><div style="font-size:10.5px; color:#94a3b8; font-weight:800;">🎯 নিশানা (Angle)</div><input id="cmAngSlider" type="range" min="-70" max="70" value="0" style="width:100%; accent-color:#fde047;" oninput="GameModules.carrompro.setAimAngle(this.value)"></div>' +
        '</div>' +
        '<button class="full-btn btn-gold" style="margin:0; padding:10px; font-size:14px;" onclick="GameModules.carrompro.fireBySlider()">🎯 STRIKE SHOT (অথবা স্ট্রাইকার টেনে মারুন)</button>' +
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
      if (this.flipView) { x = 330 - x; y = 330 - y; }
      return { x, y };
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (window.isGamePaused || this.gameEnded || this.isMoving()) return;
      if (this.isBot && this.turn === 1) return;
      if (this.isOnline && this.turn !== this.mySlot) return;
      const st = this.pieces.at(0);
      if (!st || st.potted) return;
      const p = getPos(e);
      if (Math.hypot(p.x - st.x, p.y - st.y) < 42) { this.dragging = true; this.dragEnd = p; }
    });
    this.canvas.addEventListener('pointermove', (e) => { e.preventDefault(); if (this.dragging) this.dragEnd = getPos(e); });
    this.upHandler = () => {
      if (!this.dragging) return;
      this.dragging = false;
      const st = this.pieces.at(0);
      if (!st || !this.dragEnd) return;
      const dx = st.x - this.dragEnd.x, dy = st.y - this.dragEnd.y, dist = Math.hypot(dx, dy);
      if (dist > 10) {
        const power = Math.min(15.5, dist * 0.16), ang = Math.atan2(dy, dx);
        this.shootStriker(st.x, Math.cos(ang) * power, Math.sin(ang) * power, false);
      }
      this.dragEnd = null;
    };
    window.addEventListener('pointerup', this.upHandler);

    this.raf = requestAnimationFrame(() => this.loop());
  },

  setupBoard() {
    this.turn = 0;
    this.scores = new Array(0, 0);
    this.gameEnded = false;
    this.pieces = new Array({ id: 0, x: 165, y: 274, vx: 0, vy: 0, r: 12.5, type: 'striker', potted: false });
    this.pieces.push({ id: 1, x: 165, y: 165, vx: 0, vy: 0, r: 9.5, type: 'queen', potted: false });
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      this.pieces.push({ id: i + 2, x: 165 + Math.cos(a) * 20, y: 165 + Math.sin(a) * 20, vx: 0, vy: 0, r: 9.5, type: i % 2 === 0 ? 'white' : 'black', potted: false });
    }
    const ring2 = this.is2P ? 12 : Math.min(12, 4 + this.level);
    for (let i = 0; i < ring2; i++) {
      const a = (i * Math.PI * 2) / ring2 + 0.25;
      this.pieces.push({ id: i + 8, x: 165 + Math.cos(a) * 39, y: 165 + Math.sin(a) * 39, vx: 0, vy: 0, r: 9.5, type: i % 2 === 0 ? 'white' : 'black', potted: false });
    }
    this.placeStrikerForTurn();
    this.updateHUD();
  },
  placeStrikerForTurn() {
    const st = this.pieces.at(0);
    if (!st) return;
    st.potted = false; st.vx = 0; st.vy = 0; st.x = 165;
    st.y = (this.is2P && this.turn === 1) ? 56 : 274;
    this.aimAngle = 0;
    const sl = document.getElementById('cmSlider'); if (sl) sl.value = '165';
    const asl = document.getElementById('cmAngSlider'); if (asl) asl.value = '0';
  },
  slideStriker(val) {
    if (window.isGamePaused || this.gameEnded || this.isMoving()) return;
    if (this.isBot && this.turn === 1) return;
    if (this.isOnline && this.turn !== this.mySlot) return;
    const st = this.pieces.at(0);
    if (!st) return;
    const num = Number(val);
    st.x = this.flipView ? (330 - num) : num;
    if (this.isOnline && performance.now() - this.lastSlideSend > 40) {
      this.lastSlideSend = performance.now();
      this.api.syncMove({ type: 'slide', x: Math.round(st.x) });
    }
  },
  setAimAngle(val) {
    if (window.isGamePaused || this.gameEnded || this.isMoving()) return;
    if (this.isBot && this.turn === 1) return;
    if (this.isOnline && this.turn !== this.mySlot) return;
    this.aimAngle = Number(val);
    if (this.isOnline && performance.now() - this.lastSlideSend > 40) {
      this.lastSlideSend = performance.now();
      this.api.syncMove({ type: 'aim', ang: this.aimAngle });
    }
  },
  fireBySlider() {
    if (window.isGamePaused || this.gameEnded || this.isMoving()) return;
    if (this.isBot && this.turn === 1) return;
    if (this.isOnline && this.turn !== this.mySlot) return;
    const st = this.pieces.at(0);
    if (!st || st.potted) return;
    const rad = (this.aimAngle * Math.PI) / 180;
    const isTopSide = this.is2P && this.turn === 1;
    const dirY = isTopSide ? 1 : -1;
    const dirX = isTopSide ? -1 : 1;
    this.shootStriker(st.x, dirX * Math.sin(rad) * 14, dirY * Math.cos(rad) * 14, false);
  },
  isMoving() {
    return this.pieces.some((p) => !p.potted && (Math.abs(p.vx) > 0.04 || Math.abs(p.vy) > 0.04));
  },
  shootStriker(sx, vx, vy, fromRemote) {
    const st = this.pieces.at(0);
    if (!st || this.gameEnded) return;
    SFX.move(); st.x = sx; st.vx = vx; st.vy = vy;
    this.wasMoving = true; this.pottedThisTurn = false; this.foulStriker = false;
    if (this.isOnline && !fromRemote) {
      this.api.syncMove({ type: 'shoot', sx: Number(sx.toFixed(1)), vx: Number(vx.toFixed(3)), vy: Number(vy.toFixed(3)) });
    }
  },
  updateHUD() {
    if (this.isOnline) {
      const isMe = this.turn === this.mySlot;
      const lbl = isMe ? (this.mySlot === 0 ? 'Your Turn (🔵 P1)' : 'Your Turn (🔴 P2)') : 'Opponent Aiming...';
      this.api.setTurn(lbl, this.turn === 0 ? '#059669' : '#2563eb');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.is2P) {
      const lbl = this.turn === 0 ? '🔵 P1 Turn' : '🔴 P2 Turn';
      this.api.setTurn(lbl, this.turn === 0 ? '#059669' : '#2563eb');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.isBot) {
      this.api.setTurn(this.turn === 0 ? 'Your Turn (🔵)' : 'Bot Aiming...', this.turn === 0 ? '#059669' : '#d97706');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `You: ${this.scores.at(0)} | Bot: ${this.scores.at(1)}`);
    } else {
      const rem = this.pieces.filter((p) => p.id > 0 && !p.potted).length;
      this.api.setTurn(`Board ${this.level}/12`, '#059669');
      this.api.updateScore(this.scores.at(0), 0, `Score: ${this.scores.at(0)} • Coins: ${rem}`);
    }
  },
  onRemoteState(st) {
    if (!st || this.gameEnded) return;
    if (st.type === 'win') {
      this.gameEnded = true;
      cancelAnimationFrame(this.raf);
      return this.api.onWin(st.winnerText);
    }
    if (st.type === 'slide') {
      const striker = this.pieces.at(0);
      if (striker) striker.x = st.x;
    } else if (st.type === 'aim') {
      this.aimAngle = st.ang;
    } else if (st.type === 'shoot') {
      this.shootStriker(st.sx, st.vx, st.vy, true);
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (Array.isArray(st.pieces)) {
        st.pieces.forEach((pd, i) => {
          const p = this.pieces.at(i);
          if (p) {
            if (i === 0 && this.turn === 1 && !this.isMoving()) return;
            Object.assign(p, pd);
          }
        });
      }
      if (typeof st.turn === 'number' && this.turn !== st.turn) {
        this.turn = st.turn;
        this.placeStrikerForTurn();
      }
      if (Array.isArray(st.scores)) this.scores = st.scores;
      this.updateHUD();
    }
  },

  doBotShot() {
    if (this.isMoving() || window.isGamePaused || this.gameEnded) return;
    const st = this.pieces.at(0);
    const pool = this.pieces.filter((p) => p.id > 0 && !p.potted);
    if (!st || pool.length === 0) return;
    const target = pool.at(Math.floor(Math.random() * pool.length));
    const sx = Math.max(70, Math.min(260, target.x + (Math.random() - 0.5) * 30));
    const pk = this.pockets.at(Math.floor(Math.random() * 4));
    const toPk = Math.atan2(pk.y - target.y, pk.x - target.x);
    const gx = target.x - Math.cos(toPk) * 20, gy = target.y - Math.sin(toPk) * 20;
    const shotAng = Math.atan2(gy - st.y, gx - sx) + (Math.random() - 0.5) * 0.08;
    const pwr = 12.2 + Math.random() * 2.5;
    this.shootStriker(sx, Math.cos(shotAng) * pwr, Math.sin(shotAng) * pwr, false);
  },
  handleTurnEnd() {
    if (this.gameEnded) return;
    if (this.foulStriker) {
      Core.toast('⚠️ Striker Foul! -10 pts');
      this.scores.splice(this.turn, 1, Math.max(0, this.scores.at(this.turn) - 10));
    } else if (this.pottedThisTurn) {
      Core.toast('🔥 গুটি পকেটে! বোনাস শট!');
    }
    const active = this.pieces.filter((p) => p.id > 0 && !p.potted);
    if (active.length === 0) {
      SFX.win();
      if (this.is2P || this.isBot) {
        this.gameEnded = true;
        cancelAnimationFrame(this.raf);
        const winTxt = this.scores.at(0) >= this.scores.at(1)
          ? (this.isBot ? `🔵 আপনি জয়ী! (${this.scores.at(0)} pts)` : `🔵 P1 জয়ী! (${this.scores.at(0)} vs ${this.scores.at(1)})`)
          : (this.isBot ? `🤖 Smart Bot জয়ী! (${this.scores.at(1)} pts)` : `🔴 P2 জয়ী! (${this.scores.at(1)} vs ${this.scores.at(0)})`);
        if (this.isOnline) this.api.syncMove({ type: 'win', winnerText: winTxt });
        return this.api.onWin(winTxt);
      }
      if (this.level < 12) {
        if (this.api.unlockLevel) this.api.unlockLevel(this.level + 1);
        Core.toast(`🎉 Board ${this.level} Cleared!`);
        this.level++; this.setupBoard(); return;
      }
      this.gameEnded = true;
      cancelAnimationFrame(this.raf);
      return this.api.onWin('P1 (Carrom King!)');
    }
    if (this.is2P || this.isBot) {
      if (!this.pottedThisTurn || this.foulStriker) this.turn = 1 - this.turn;
      this.placeStrikerForTurn(); this.updateHUD();
      if (this.isBot && this.turn === 1) setTimeout(() => this.doBotShot(), 700);
      else if (this.isOnline && window.onlineAutoBot && this.turn === this.mySlot) setTimeout(() => this.doBotShot(), 700);
    } else {
      this.placeStrikerForTurn(); this.updateHUD();
    }
  },
  loop() {
    if (!this.canvas || this.gameEnded) return;
    const now = performance.now();
    if (!window.isGamePaused && (!this.isOnline || this.mySlot === 0)) {
      for (let step = 0; step < 2; step++) {
        this.pieces.forEach((p) => {
          if (p.potted) return;
          p.x += p.vx * 0.5; p.y += p.vy * 0.5; p.vx *= 0.986; p.vy *= 0.986;
          if (Math.hypot(p.vx, p.vy) < 0.04) { p.vx = 0; p.vy = 0; }
          if (p.x < 16 + p.r) { p.x = 16 + p.r; p.vx = Math.abs(p.vx) * 0.85; }
          if (p.x > 314 - p.r) { p.x = 314 - p.r; p.vx = -Math.abs(p.vx) * 0.85; }
          if (p.y < 16 + p.r) { p.y = 16 + p.r; p.vy = Math.abs(p.vy) * 0.85; }
          if (p.y > 314 - p.r) { p.y = 314 - p.r; p.vy = -Math.abs(p.vy) * 0.85; }
          for (const pk of this.pockets) {
            if (Math.hypot(p.x - pk.x, p.y - pk.y) < 17.5) {
              p.potted = true; p.vx = 0; p.vy = 0;
              if (p.type === 'striker') { SFX.capture(); this.foulStriker = true; }
              else {
                SFX.coin(); Core.spawnParticles(this.particles, pk.x, pk.y, '#fde047', 16);
                const pts = p.type === 'queen' ? 50 : 20;
                const activeSlot = (this.is2P || this.isBot) ? this.turn : 0;
                this.scores.splice(activeSlot, 1, this.scores.at(activeSlot) + pts);
                this.pottedThisTurn = true;
              }
              break;
            }
          }
        });
        for (let i = 0; i < this.pieces.length; i++) {
          const a = this.pieces.at(i); if (a.potted) continue;
          for (let j = i + 1; j < this.pieces.length; j++) {
            const b = this.pieces.at(j); if (b.potted) continue;
            const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy), minD = a.r + b.r;
            if (dist > 0 && dist < minD) {
              const nx = dx / dist, ny = dy / dist, ov = (minD - dist) * 0.5;
              a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
              const vel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
              if (vel < 0) { const imp = -1.9 * vel * 0.5; a.vx -= imp * nx; a.vy -= imp * ny; b.vx += imp * nx; b.vy += imp * ny; }
            }
          }
        }
      }
      const movingNow = this.isMoving();
      if (this.wasMoving && !movingNow) { this.wasMoving = false; this.handleTurnEnd(); }
      if (this.isOnline && now - this.lastSync > 45) {
        this.lastSync = now;
        this.api.syncMove({ type: 'sync', turn: this.turn, scores: this.scores, pieces: this.pieces.map((p) => ({ x: Number(p.x.toFixed(1)), y: Number(p.y.toFixed(1)), vx: Number(p.vx.toFixed(2)), vy: Number(p.vy.toFixed(2)), potted: p.potted })) });
      }
    }
    const ctx = this.ctx;
    ctx.save();
    if (this.flipView) { ctx.translate(330, 330); ctx.rotate(Math.PI); }
    ctx.fillStyle = '#5c280a'; ctx.fillRect(0, 0, 330, 330);
    ctx.fillStyle = '#fef3c7'; ctx.fillRect(14, 14, 302, 302);
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.5; ctx.strokeRect(56, 56, 218, 218);
    ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(165, 165, 44, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(165, 165, 14, 0, Math.PI * 2); ctx.stroke();

    // Diagonal Corner Arrows
    ctx.strokeStyle = 'rgba(146, 64, 14, 0.55)'; ctx.lineWidth = 1.5;
    new Array({x1:46,y1:46,x2:118,y2:118},{x1:284,y1:46,x2:212,y2:118},{x1:46,y1:284,x2:118,y2:212},{x1:284,y1:284,x2:212,y2:212}).forEach((ln) => {
      ctx.beginPath(); ctx.moveTo(ln.x1, ln.y1); ctx.lineTo(ln.x2, ln.y2); ctx.stroke();
    });

    ctx.fillStyle = '#111827';
    this.pockets.forEach((pk) => {
      ctx.beginPath(); ctx.arc(pk.x, pk.y, 16, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.5; ctx.stroke();
    });
    const st = this.pieces.at(0);
    if (!this.isMoving() && st && !st.potted) {
      const isTopSide = this.is2P && this.turn === 1;
      const sliderAng = isTopSide ? (Math.PI / 2 - (this.aimAngle * Math.PI) / 180) : ((this.aimAngle * Math.PI) / 180 - Math.PI / 2);
      const ang = this.dragging && this.dragEnd ? Math.atan2(st.y - this.dragEnd.y, st.x - this.dragEnd.x) : sliderAng;
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.75)'; ctx.setLineDash(new Array(5, 5));
      ctx.beginPath(); ctx.moveTo(st.x, st.y); ctx.lineTo(st.x + Math.cos(ang) * 140, st.y + Math.sin(ang) * 140); ctx.stroke();
      ctx.setLineDash(new Array());
    }
    this.pieces.forEach((p) => {
      if (p.potted) return;
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.arc(p.x + 1.5, p.y + 2, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = p.type === 'striker' ? '#38bdf8' : (p.type === 'queen' ? '#dc2626' : (p.type === 'white' ? '#ffffff' : '#1e293b'));
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = p.type === 'striker' ? '#fde047' : '#78350f'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.55, 0, Math.PI * 2); ctx.stroke();
    });
    Core.updateAndDrawParticles(ctx, this.particles);
    ctx.restore();
    if (!this.gameEnded) this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() {
    cancelAnimationFrame(this.raf);
    if (this.upHandler) window.removeEventListener('pointerup', this.upHandler);
    this.canvas = null;
  }
};
