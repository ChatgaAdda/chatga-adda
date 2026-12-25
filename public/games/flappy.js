window.GameModules = window.GameModules || {};
window.GameModules.flappy = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.scores = new Array(0, 0);
    this.gameEnded = false;
    this.lastSync = 0;
    this.lastP2Send = 0;

    if (api && api.unlockLevel) {
      for (let lv = 1; lv <= 12; lv++) api.unlockLevel(lv);
    }

    if (api.mode === 'offline_p2') {
      api.controls.innerHTML = '';
      api.stage.innerHTML =
        '<div style="width:100%; max-width:360px; margin:0 auto; display:flex; flex-direction:column; gap:8px; align-items:center;">' +
          '<div style="width:100%; display:grid; grid-template-columns:1fr 1fr 1.3fr; gap:8px; transform:rotate(180deg);">' +
            '<button class="pad-btn" style="height:52px; font-size:20px;" onpointerdown="GameModules.flappy.keys.p2R=true" onpointerup="GameModules.flappy.keys.p2R=false" onpointerleave="GameModules.flappy.keys.p2R=false" onpointercancel="GameModules.flappy.keys.p2R=false">◀</button>' +
            '<button class="pad-btn" style="height:52px; font-size:20px;" onpointerdown="GameModules.flappy.keys.p2L=true" onpointerup="GameModules.flappy.keys.p2L=false" onpointerleave="GameModules.flappy.keys.p2L=false" onpointercancel="GameModules.flappy.keys.p2L=false">▶</button>' +
            '<button class="btn-royal" style="height:52px; border:2px solid #fde047; border-radius:14px; font-size:14px; font-weight:900; color:#fff;" onpointerdown="GameModules.flappy.jump(1)">🔴 JUMP</button>' +
          '</div>' +
          '<canvas id="beachCanvas" width="340" height="350" style="width:100%; max-width:345px; height:auto; border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>' +
          '<div style="width:100%; display:grid; grid-template-columns:1fr 1fr 1.3fr; gap:8px; margin-bottom:24px;">' +
            '<button class="pad-btn" style="height:52px; font-size:20px;" onpointerdown="GameModules.flappy.keys.p1L=true" onpointerup="GameModules.flappy.keys.p1L=false" onpointerleave="GameModules.flappy.keys.p1L=false" onpointercancel="GameModules.flappy.keys.p1L=false">◀</button>' +
            '<button class="pad-btn" style="height:52px; font-size:20px;" onpointerdown="GameModules.flappy.keys.p1R=true" onpointerup="GameModules.flappy.keys.p1R=false" onpointerleave="GameModules.flappy.keys.p1R=false" onpointercancel="GameModules.flappy.keys.p1R=false">▶</button>' +
            '<button class="btn-emerald" style="height:52px; border:2px solid #fde047; border-radius:14px; font-size:14px; font-weight:900; color:#fff;" onpointerdown="GameModules.flappy.jump(0)">🔵 JUMP</button>' +
          '</div>' +
        '</div>';
    } else {
      const slot = this.isOnline ? this.mySlot : 0;
      api.stage.innerHTML = `<canvas id="beachCanvas" width="340" height="390" style="width:100%; max-width:355px; height:auto; border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
      api.controls.innerHTML =
        '<div style="display:grid; grid-template-columns:1fr 1fr 1.4fr; gap:10px; padding:2px 6px 26px;">' +
          '<button class="pad-btn" style="height:54px; font-size:20px;" onpointerdown="GameModules.flappy.keys.p1L=true" onpointerup="GameModules.flappy.keys.p1L=false" onpointerleave="GameModules.flappy.keys.p1L=false" onpointercancel="GameModules.flappy.keys.p1L=false">◀</button>' +
          '<button class="pad-btn" style="height:54px; font-size:20px;" onpointerdown="GameModules.flappy.keys.p1R=true" onpointerup="GameModules.flappy.keys.p1R=false" onpointerleave="GameModules.flappy.keys.p1R=false" onpointercancel="GameModules.flappy.keys.p1R=false">▶</button>' +
          `<button class="full-btn btn-gold" style="height:54px; margin:0; font-size:15px;" onpointerdown="GameModules.flappy.jump(${slot})">🏐 JUMP & HIT</button>` +
        '</div>';
    }

    this.canvas = document.getElementById('beachCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.keys = { p1L: false, p1R: false, p2L: false, p2R: false };
    this.particles = new Array();
    this.netBall = { x: 170, y: 120 };

    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const r = this.canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) * (340 / r.width);
      if (api.mode === 'offline_p2') {
        const idx = x < 170 ? 0 : 1;
        this.players.at(idx).x = Math.max(idx === 0 ? 24 : 194, Math.min(idx === 0 ? 146 : 316, x));
        this.jump(idx);
      } else {
        const s = this.isOnline ? this.mySlot : 0;
        this.players.at(s).x = Math.max(s === 0 ? 24 : 194, Math.min(s === 0 ? 146 : 316, x));
        this.jump(s);
      }
    });
    this.setupCourt();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupCourt() {
    this.groundY = this.canvas ? this.canvas.height - 48 : 342;
    this.playerFloorY = this.groundY - 17;
    this.gameEnded = false;
    this.targetPts = this.is2P ? 7 : (4 + Math.floor(this.level / 2));
    this.botMissBias = 0;
    this.botSkipJump = false;
    this.players = new Array(
      { x: 85, y: this.playerFloorY, vy: 0, r: 22, color: '#38bdf8' },
      { x: 255, y: this.playerFloorY, vy: 0, r: 22, color: '#f43f5e' }
    );
    this.resetBall(0);
    this.updateHUD();
  },
  resetBall(server) {
    this.ball = { x: server === 0 ? 85 : 255, y: 120, vx: server === 0 ? 1.9 : -1.9, vy: -1, r: 16, rot: 0 };
    if (this.netBall) { this.netBall.x = this.ball.x; this.netBall.y = this.ball.y; }
    // Give bot occasional natural human-like misjudgment so player can score
    const shouldMiss = Math.random() < Math.max(0.28, 0.52 - this.level * 0.018);
    this.botMissBias = shouldMiss ? ((Math.random() < 0.5 ? -1 : 1) * (28 + Math.random() * 20)) : ((Math.random() - 0.5) * 14);
    this.botSkipJump = shouldMiss && Math.random() < 0.45;
  },
  jump(slot, fromRemote = false) {
    if (window.isGamePaused || this.gameEnded) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    const p = this.players.at(slot);
    if (p && p.y >= this.playerFloorY - 5) {
      SFX.move();
      p.vy = -8.8;
      if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'jump', slot, x: Math.round(p.x) });
    }
  },
  updateHUD() {
    if (this.is2P) {
      this.api.setTurn(this.isOnline ? (this.mySlot === 0 ? 'Online (🔵 P1)' : 'Online (🔴 P2)') : 'Beach Ball 1v1 • First to 7', '#0284c7');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)}/7 | 🔴 P2: ${this.scores.at(1)}/7`);
    } else {
      this.api.setTurn(`Beach ${this.level}/12`, '#0284c7');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `You: ${this.scores.at(0)}/${this.targetPts} | Bot: ${this.scores.at(1)}/${this.targetPts}`);
    }
  },
  onRemoteState(st) {
    if (!st || this.gameEnded) return;
    if (st.type === 'win') {
      this.gameEnded = true;
      cancelAnimationFrame(this.raf);
      return this.api.onWin(st.winnerText);
    }
    if (st.type === 'jump' && this.mySlot === 0) {
      this.players.at(st.slot).x = st.x;
      this.jump(st.slot, true);
    } else if (st.type === 'move' && this.mySlot === 0) {
      this.players.at(1).x = st.x;
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (st.ball) {
        this.netBall.x = st.ball.x;
        this.netBall.y = st.ball.y;
        this.ball.vx = st.ball.vx;
        this.ball.vy = st.ball.vy;
        this.ball.rot = st.ball.rot;
      }
      if (Array.isArray(st.players)) {
        this.players.at(0).x = st.players.at(0).x;
        this.players.at(0).y = st.players.at(0).y;
      }
      if (Array.isArray(st.scores) && (this.scores.at(0) !== st.scores.at(0) || this.scores.at(1) !== st.scores.at(1))) {
        this.scores = st.scores;
        this.ball.x = this.netBall.x;
        this.ball.y = this.netBall.y;
        SFX.goal();
        this.updateHUD();
      }
    }
  },
  loop() {
    if (!this.canvas || this.gameEnded) return;
    const ch = this.canvas.height;
    const gY = this.groundY;
    const netTop = gY - 96;
    const now = performance.now();
    if (!window.isGamePaused) {
      if (this.api.mode === 'offline_p2') {
        const p0 = this.players.at(0);
        const p1 = this.players.at(1);
        if (this.keys.p1L) p0.x = Math.max(24, p0.x - 4.8);
        if (this.keys.p1R) p0.x = Math.min(146, p0.x + 4.8);
        if (this.keys.p2L) p1.x = Math.max(194, p1.x - 4.8);
        if (this.keys.p2R) p1.x = Math.min(316, p1.x + 4.8);
      } else {
        const s = this.isOnline ? this.mySlot : 0;
        const myP = this.players.at(s);
        const minX = s === 0 ? 24 : 194, maxX = s === 0 ? 146 : 316;
        if (this.keys.p1L) myP.x = Math.max(minX, myP.x - 4.8);
        if (this.keys.p1R) myP.x = Math.min(maxX, myP.x + 4.8);
        if (this.isOnline && this.mySlot === 1 && (this.keys.p1L || this.keys.p1R) && now - this.lastP2Send > 30) {
          this.lastP2Send = now;
          this.api.syncMove({ type: 'move', x: Math.round(myP.x) });
        }
      }

      if (!this.is2P || (this.isOnline && window.onlineAutoBot)) {
        const botSlot = !this.is2P ? 1 : this.mySlot;
        const bot = this.players.at(botSlot);
        const inBotSide = botSlot === 1 ? (this.ball.x > 165) : (this.ball.x < 175);
        const tx = inBotSide ? (this.ball.x + this.botMissBias) : (botSlot === 1 ? 255 : 85);
        const minB = botSlot === 1 ? 194 : 24;
        const maxB = botSlot === 1 ? 316 : 146;
        const botSpd = Math.min(4.6, 3.0 + this.level * 0.12);
        bot.x += Math.sign(tx - bot.x) * Math.min(botSpd, Math.abs(tx - bot.x));
        bot.x = Math.max(minB, Math.min(maxB, bot.x));
        if (!this.botSkipJump && inBotSide && this.ball.y > gY - 140 && this.ball.vy > 0 && Math.abs(this.ball.x - bot.x) < 34) {
          this.jump(botSlot, !this.isOnline);
        }
      }

      this.players.forEach((p) => { p.vy += 0.42; p.y += p.vy; if (p.y > this.playerFloorY) { p.y = this.playerFloorY; p.vy = 0; } });

      const canSim = !this.isOnline || this.mySlot === 0;
      const b = this.ball;
      if (canSim) {
        b.vy += 0.24; b.x += b.vx; b.y += b.vy; b.rot += b.vx * 0.04;
        if (b.x < b.r + 6) { b.x = b.r + 6; b.vx = Math.abs(b.vx); }
        if (b.x > 334 - b.r) { b.x = 334 - b.r; b.vx = -Math.abs(b.vx); }
        if (b.y < b.r + 8) { b.y = b.r + 8; b.vy = Math.abs(b.vy) * 0.8; }

        if (b.y + b.r > netTop && Math.abs(b.x - 170) < b.r + 5) {
          b.vx = b.x < 170 ? -Math.abs(b.vx) : Math.abs(b.vx);
          if (b.y < netTop + 7) b.vy = -5.5;
        }
        this.players.forEach((p, idx) => {
          const dx = b.x - p.x, dy = b.y - p.y, dist = Math.hypot(dx, dy);
          if (dist < b.r + p.r && dist > 0) {
            const nx = dx / dist, ny = dy / dist;
            b.x = p.x + nx * (b.r + p.r + 2); b.y = p.y + ny * (b.r + p.r + 2);
            b.vx = nx * 6.2 + (idx === 0 ? 1.5 : -1.5);
            b.vy = Math.min(-6.8, ny * 8.2);
            SFX.coin();
            Core.spawnParticles(this.particles, b.x, b.y, '#fde047', 10);
            if (idx === 0) {
              const shouldMiss = Math.random() < Math.max(0.28, 0.52 - this.level * 0.018);
              this.botMissBias = shouldMiss ? ((Math.random() < 0.5 ? -1 : 1) * (28 + Math.random() * 20)) : ((Math.random() - 0.5) * 14);
              this.botSkipJump = shouldMiss && Math.random() < 0.45;
            }
          }
        });
        if (b.y > gY) {
          SFX.goal();
          const winner = b.x > 170 ? 0 : 1;
          this.scores.splice(winner, 1, this.scores.at(winner) + 1);
          Core.spawnParticles(this.particles, b.x, gY - 5, '#38bdf8', 22);
          this.updateHUD();
          if (this.scores.at(winner) >= this.targetPts) {
            if (!this.is2P && winner === 0 && this.level < 12) {
              if (this.api.unlockLevel) this.api.unlockLevel(this.level + 1);
              Core.toast(`🎉 Beach ${this.level} Cleared!`);
              this.level++;
              this.scores = new Array(0, 0);
              this.setupCourt();
            } else if (!this.is2P && winner === 1) {
              Core.toast('🤖 বট জিতেছে! আবার চেষ্টা করুন');
              this.scores = new Array(0, 0);
              this.setupCourt();
            } else {
              this.gameEnded = true;
              SFX.win();
              cancelAnimationFrame(this.raf);
              const winTxt = winner === 0 ? (this.is2P ? '🔵 P1 (Beach Champion!)' : 'P1 (Beach King - 12 Levels!)') : '🔴 P2 (Beach Champion!)';
              if (this.isOnline) this.api.syncMove({ type: 'win', winnerText: winTxt });
              return this.api.onWin(winTxt);
            }
          } else this.resetBall(winner);
        }
        if (this.isOnline && now - this.lastSync > 38) {
          this.lastSync = now;
          this.api.syncMove({ type: 'sync', scores: this.scores, ball: { x: Math.round(b.x), y: Math.round(b.y), vx: Number(b.vx.toFixed(2)), vy: Number(b.vy.toFixed(2)), rot: b.rot }, players: this.players.map((pl) => ({ x: Math.round(pl.x), y: Math.round(pl.y) })) });
        }
      } else {
        b.vy += 0.24; b.x += b.vx; b.y += b.vy;
        b.x += (this.netBall.x - b.x) * 0.35; b.y += (this.netBall.y - b.y) * 0.35;
      }
    }

    const ctx = this.ctx;
    const sky = ctx.createLinearGradient(0, 0, 0, gY + 3);
    sky.addColorStop(0, '#0284c7'); sky.addColorStop(1, '#bae6fd');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 340, gY + 3);
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(285, 52, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f59e0b'; ctx.fillRect(0, gY, 340, 48);

    ctx.fillStyle = '#ffffff'; ctx.fillRect(167, netTop, 6, 96);
    ctx.fillStyle = '#ef4444'; ctx.fillRect(165, netTop - 3, 10, 8);

    this.players.forEach((p) => {
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, Math.PI, 0); ctx.fill();
      ctx.fillRect(p.x - p.r, p.y, p.r * 2, 16);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(p.x + (p.color === '#38bdf8' ? 8 : -8), p.y - 6, 5, 0, Math.PI * 2); ctx.fill();
    });

    ctx.save(); ctx.translate(this.ball.x, this.ball.y); ctx.rotate(this.ball.rot);
    const cols = new Array('#ef4444', '#fde047', '#3b82f6', '#ffffff');
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = cols.at(i); ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, this.ball.r, i * Math.PI / 2, (i + 1) * Math.PI / 2); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, this.ball.r, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    Core.updateAndDrawParticles(ctx, this.particles);
    if (!this.gameEnded) this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
