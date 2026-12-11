window.GameModules = window.GameModules || {};
window.GameModules.moneygrabber = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.isBot = !this.is2P && api.mode !== 'solo';
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.scores = new Array(0, 0);
    this.lastSync = 0;

    api.stage.innerHTML = `<canvas id="mgCanvas" width="350" height="410" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    if (this.isOnline) {
      const cls = this.mySlot === 0 ? 'btn-emerald' : 'btn-royal';
      const lbl = this.mySlot === 0 ? '🔵 P1 (You) • DROP CLAW 🪝' : '🔴 P2 (You) • DROP CLAW 🪝';
      api.controls.innerHTML = `<button class="${cls}" style="width:100%; height:56px; border:none; border-radius:14px; font-size:17px; font-weight:900; color:#fff;" onpointerdown="GameModules.moneygrabber.dropClaw(${this.mySlot})">${lbl}</button>`;
    } else if (api.mode === 'offline_p2') {
      api.controls.innerHTML =
        '<div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">' +
          '<button class="btn-emerald" style="height:56px; border:none; border-radius:14px; font-size:15px; font-weight:900; color:#fff;" onpointerdown="GameModules.moneygrabber.dropClaw(0)">🔵 P1 DROP 🪝</button>' +
          '<button class="btn-royal" style="height:56px; border:none; border-radius:14px; font-size:15px; font-weight:900; color:#fff;" onpointerdown="GameModules.moneygrabber.dropClaw(1)">🔴 P2 DROP 🪝</button>' +
        '</div>';
    } else {
      api.controls.innerHTML = `<button class="full-btn btn-gold" style="height:56px; margin:0; font-size:17px;" onpointerdown="GameModules.moneygrabber.dropClaw(0)">🪝 DROP GOLD CLAW</button>`;
    }

    this.canvas = document.getElementById('mgCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.setupMine();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupMine() {
    this.targetScore = this.level * 450;
    this.timeLeft = 50 + this.level * 3;
    this.frameTick = 0;
    const dual = this.is2P || this.isBot;
    this.claws = new Array(
      { x: dual ? 105 : 175, y: 42, ang: 0.4, dir: 1, len: 28, state: 'swing', caught: null, color: '#38bdf8' },
      { x: 245, y: 42, ang: -0.4, dir: -1, len: 28, state: 'swing', caught: null, color: '#f43f5e' }
    );
    this.spawnItems();
    this.updateHUD();
  },
  spawnItems() {
    this.items = new Array();
    const types = new Array(
      { kind: 'diamond', r: 10, pts: 250, weight: 1.1, color: '#38bdf8', icon: '💎' },
      { kind: 'gold_lg', r: 22, pts: 150, weight: 2.8, color: '#fde047', icon: '🪙' },
      { kind: 'gold_sm', r: 14, pts: 80, weight: 1.5, color: '#f59e0b', icon: '💰' },
      { kind: 'rock', r: 20, pts: 20, weight: 3.6, color: '#64748b', icon: '🪨' },
      { kind: 'bomb', r: 14, pts: -100, weight: 1.2, color: '#ef4444', icon: '💣' }
    );
    for (let i = 0; i < 14; i++) {
      const t = types.at(i % types.length);
      this.items.push({ x: 34 + Math.random() * 282, y: 120 + Math.random() * 260, r: t.r, pts: t.pts, weight: t.weight, color: t.color, icon: t.icon, kind: t.kind, vx: 0 });
    }
  },
  updateHUD() {
    if (this.isOnline) {
      this.api.setTurn(this.mySlot === 0 ? 'Online (🔵 P1)' : 'Online (🔴 P2)', '#b45309');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.is2P || this.isBot) {
      this.api.setTurn(`⏱ ${this.timeLeft}s`, '#b45309');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 ${this.scores.at(0)} | 🔴 ${this.isBot ? 'Bot' : 'P2'}: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`Mine ${this.level}/12`, '#b45309');
      this.api.updateScore(this.scores.at(0), 0, `Goal: ${this.scores.at(0)}/${this.targetScore} • ⏱${this.timeLeft}s`);
    }
  },
  dropClaw(idx, fromRemote = false) {
    if (window.isGamePaused) return;
    if (this.isOnline && !fromRemote && idx !== this.mySlot) return;
    const cl = this.claws.at(idx);
    if (cl && cl.state === 'swing') {
      SFX.move();
      cl.state = 'extend';
      if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'drop', idx, ang: Number(cl.ang.toFixed(3)) });
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'drop' && this.mySlot === 0) {
      if (typeof st.ang === 'number') this.claws.at(st.idx).ang = st.ang;
      this.dropClaw(st.idx, true);
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (Array.isArray(st.scores)) this.scores = st.scores;
      if (Array.isArray(st.items)) this.items = st.items;
      if (Array.isArray(st.claws)) {
        st.claws.forEach((cd, i) => {
          const cl = this.claws.at(i);
          if (i === 0) Object.assign(cl, cd);
          else {
            cl.caught = cd.caught;
            if (cd.state !== cl.state && cd.state === 'swing') {
              cl.state = 'swing';
              cl.len = 28;
            }
          }
        });
      }
      this.updateHUD();
    }
  },
  loop() {
    if (!this.canvas) return;
    const now = performance.now();
    if (!window.isGamePaused) {
      if (this.isBot || (this.isOnline && window.onlineAutoBot)) {
        const botSlot = this.isBot ? 1 : this.mySlot;
        const botCl = this.claws.at(botSlot);
        if (botCl.state === 'swing') {
          const hitGood = this.items.some((it) => {
            if (it.pts <= 20) return false;
            const angToIt = Math.atan2(it.x - botCl.x, it.y - botCl.y);
            return Math.abs(angToIt - botCl.ang) < 0.08;
          });
          if (hitGood) this.dropClaw(botSlot, !this.isOnline);
        }
      }

      const activeCount = (this.is2P || this.isBot) ? 2 : 1;
      for (let i = 0; i < activeCount; i++) {
        const cl = this.claws.at(i);
        if (cl.state === 'swing') {
          cl.ang += cl.dir * 0.026;
          if (cl.ang > 1.25) { cl.ang = 1.25; cl.dir = -1; }
          if (cl.ang < -1.25) { cl.ang = -1.25; cl.dir = 1; }
        } else if (cl.state === 'extend') {
          cl.len += 6.2;
          const tx = cl.x + Math.sin(cl.ang) * cl.len, ty = cl.y + Math.cos(cl.ang) * cl.len;
          if (tx < 12 || tx > 338 || ty > 398) cl.state = 'retract';
          else {
            for (let j = this.items.length - 1; j >= 0; j--) {
              const it = this.items.at(j);
              if (Math.hypot(tx - it.x, ty - it.y) < it.r + 7) {
                cl.caught = it; cl.state = 'retract';
                if (!this.isOnline || this.mySlot === 0) this.items.splice(j, 1);
                SFX.click(); break;
              }
            }
          }
        } else if (cl.state === 'retract') {
          const pull = cl.caught ? Math.max(1.8, 6.2 / cl.caught.weight) : 7.5;
          cl.len -= pull;
          if (cl.len <= 28) {
            cl.len = 28; cl.state = 'swing';
            if (cl.caught) {
              if (!this.isOnline || this.mySlot === 0) {
                this.scores.splice(i, 1, Math.max(0, this.scores.at(i) + cl.caught.pts));
                this.updateHUD();
              }
              if (cl.caught.pts > 0) { SFX.coin(); Core.spawnParticles(this.particles, cl.x, cl.y + 20, '#fde047', 16); }
              else { SFX.capture(); Core.spawnParticles(this.particles, cl.x, cl.y + 20, '#ef4444', 20); }
              cl.caught = null;
            }
          }
        }
      }
      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        this.frameTick++;
        if (!this.isOnline && this.frameTick % 60 === 0) {
          this.timeLeft--; this.updateHUD();
          if (this.timeLeft <= 0) {
            if (this.is2P || this.isBot) {
              cancelAnimationFrame(this.raf);
              return this.api.onWin(this.scores.at(0) >= this.scores.at(1) ? (this.isBot ? 'You (Gold Master!)' : '🔵 P1 (Gold Master)') : (this.isBot ? 'Bot AI' : '🔴 P2 (Gold Master)'));
            }
            SFX.capture(); Core.toast('⏰ সময় শেষ!'); this.scores.splice(0, 1, 0); this.setupMine();
          }
        }
        if (this.items.length === 0) this.spawnItems();
        if (!this.is2P && !this.isBot && this.scores.at(0) >= this.targetScore) {
          SFX.win();
          if (this.level < 12) { this.api.unlockLevel(this.level + 1); Core.toast(`🎉 Mine ${this.level} Cleared!`); this.level++; this.setupMine(); }
          else { cancelAnimationFrame(this.raf); return this.api.onWin('P1 (Gold Tycoon!)'); }
        }
        if (this.isOnline && now - this.lastSync > 45) {
          this.lastSync = now;
          this.api.syncMove({ type: 'sync', scores: this.scores, items: this.items, claws: this.claws.map((c) => ({ ang: Number(c.ang.toFixed(2)), dir: c.dir, len: Math.round(c.len), state: c.state, caught: c.caught })) });
        }
      }
    }

    const ctx = this.ctx;
    ctx.fillStyle = '#1c1917'; ctx.fillRect(0, 0, 350, 410);
    ctx.fillStyle = '#064e3b'; ctx.fillRect(0, 0, 350, 46);
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 46); ctx.lineTo(350, 46); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    this.items.forEach((it) => {
      ctx.fillStyle = it.color; ctx.beginPath(); ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2); ctx.fill();
      ctx.font = `${Math.max(14, it.r + 4)}px sans-serif`; ctx.fillText(it.icon, it.x, it.y + 1);
    });
    const drawCount = (this.is2P || this.isBot) ? 2 : 1;
    for (let i = 0; i < drawCount; i++) {
      const cl = this.claws.at(i), tx = cl.x + Math.sin(cl.ang) * cl.len, ty = cl.y + Math.cos(cl.ang) * cl.len;
      ctx.fillStyle = cl.color; ctx.fillRect(cl.x - 14, 16, 28, 26);
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cl.x, cl.y); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.beginPath(); ctx.arc(tx, ty, 6, 0, Math.PI * 2); ctx.stroke();
      if (cl.caught) { ctx.font = '20px sans-serif'; ctx.fillText(cl.caught.icon, tx, ty + 10); }
    }
    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
