window.GameModules = window.GameModules || {};
window.GameModules.airhockey = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.isBot = api.mode === 'offline_bot';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(12, Math.max(1, api.startLevel || 1));
    this.scores = new Array(0, 0);
    this.lastSync = 0;

    api.stage.innerHTML = `<canvas id="spkCanvas" width="330" height="415" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    if (api.mode === 'offline_p2') {
      api.controls.innerHTML =
        '<div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">' +
          '<button class="btn-emerald" style="height:56px; border:none; border-radius:14px; font-size:15px; font-weight:900; color:#fff;" onpointerdown="GameModules.airhockey.flipDir(0)">🔵 P1 FLIP 🔄</button>' +
          '<button class="btn-royal" style="height:56px; border:none; border-radius:14px; font-size:15px; font-weight:900; color:#fff;" onpointerdown="GameModules.airhockey.flipDir(1)">🔴 P2 FLIP 🔄</button>' +
        '</div>';
    } else {
      const slot = this.isOnline ? this.mySlot : 0;
      api.controls.innerHTML = `<button class="full-btn btn-gold" style="height:56px; margin:0; font-size:16px;" onpointerdown="GameModules.airhockey.flipDir(${slot})">⚡ TAP TO DODGE SPIKES</button>`;
    }

    this.canvas = document.getElementById('spkCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (api.mode === 'offline_p2') {
        const r = this.canvas.getBoundingClientRect();
        const x = (e.clientX - r.left) * (330 / r.width);
        this.flipDir(x < 165 ? 0 : 1);
      } else this.flipDir(this.isOnline ? this.mySlot : 0);
    });
    this.setupArena();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupArena() {
    this.targetPts = 12 + this.level * 4;
    this.runners = new Array(
      { x: 110, y: 315, dir: 1, r: 14, alive: true, color: '#38bdf8' },
      { x: 220, y: 315, dir: -1, r: 14, alive: true, color: '#f43f5e' }
    );
    this.spikes = new Array();
    this.gems = new Array();
    this.tick = 0;
    this.updateHUD();
  },
  flipDir(slot, fromRemote = false) {
    if (window.isGamePaused) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    const rn = this.runners.at(slot);
    if (rn && rn.alive) {
      SFX.click();
      rn.dir *= -1;
      if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'flip', slot, dir: rn.dir, x: Math.round(rn.x) });
    }
  },
  updateHUD() {
    if (this.isOnline) {
      this.api.setTurn(this.mySlot === 0 ? 'Online (🔵 P1)' : 'Online (🔴 P2)', '#dc2626');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.api.mode === 'offline_p2') {
      this.api.setTurn('Spike Attacks 1v1', '#dc2626');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.isBot) {
      this.api.setTurn('Spike Dodge vs Bot', '#dc2626');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 You: ${this.scores.at(0)} | 🤖 Bot: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`Stage ${this.level}/12`, '#dc2626');
      this.api.updateScore(this.scores.at(0), 0, `Score: ${this.scores.at(0)}/${this.targetPts}`);
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'flip') {
      this.runners.at(st.slot).dir = st.dir;
      this.runners.at(st.slot).x = st.x;
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (Array.isArray(st.scores)) this.scores = st.scores;
      if (Array.isArray(st.spikes)) this.spikes = st.spikes;
      if (Array.isArray(st.gems)) this.gems = st.gems;
      if (st.r0) Object.assign(this.runners.at(0), st.r0);
      if (st.r1) {
        this.runners.at(1).alive = st.r1.alive;
        if (Math.abs(this.runners.at(1).x - st.r1.x) > 22) {
          this.runners.at(1).x = st.r1.x;
          this.runners.at(1).dir = st.r1.dir;
        }
      }
      this.updateHUD();
    }
  },
  loop() {
    if (!this.canvas) return;
    const now = performance.now();
    if (!window.isGamePaused) {
      const fallSpd = 3.2 + this.level * 0.22;
      const runSpd = 3.6 + this.level * 0.12;
      const count = (this.is2P || this.isBot) ? 2 : 1;

      if (this.isBot || (this.isOnline && window.onlineAutoBot)) {
        const botSlot = this.isBot ? 1 : this.mySlot;
        const bot = this.runners.at(botSlot);
        if (bot && bot.alive) {
          const nextX = bot.x + bot.dir * 26;
          const danger = this.spikes.some((sp) => sp.y > 220 && sp.y < 335 && nextX + bot.r + 4 > sp.x && nextX - bot.r - 4 < sp.x + sp.w);
          if (danger) this.flipDir(botSlot, false);
        }
      }

      for (let i = 0; i < count; i++) {
        const rn = this.runners.at(i);
        if (!rn.alive) continue;
        rn.x += rn.dir * runSpd;
        if (rn.x < 26) { rn.x = 26; rn.dir = 1; }
        if (rn.x > 304) { rn.x = 304; rn.dir = -1; }
      }

      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        this.tick++;
        if (this.tick % Math.max(22, 42 - this.level) === 0) {
          const w = 52 + Math.random() * 44;
          const x = 18 + Math.random() * (294 - w);
          this.spikes.push({ x, y: -24, w, h: 20 });
        }
        if (this.tick % 35 === 0) {
          this.gems.push({ x: 35 + Math.random() * 260, y: -15, r: 9 });
        }

        for (let i = this.spikes.length - 1; i >= 0; i--) {
          const sp = this.spikes.at(i);
          sp.y += fallSpd;
          if (sp.y > 430) {
            this.spikes.splice(i, 1);
            for (let k = 0; k < count; k++) {
              if (this.runners.at(k).alive) this.scores.splice(k, 1, this.scores.at(k) + 1);
            }
            this.updateHUD();
            continue;
          }
          for (let k = 0; k < count; k++) {
            const rn = this.runners.at(k);
            if (!rn.alive) continue;
            if (rn.x + rn.r - 3 > sp.x && rn.x - rn.r + 3 < sp.x + sp.w && rn.y + rn.r - 3 > sp.y && rn.y - rn.r + 3 < sp.y + sp.h) {
              rn.alive = false;
              SFX.capture();
              Core.spawnParticles(this.particles, rn.x, rn.y, '#ef4444', 22);
            }
          }
        }

        for (let i = this.gems.length - 1; i >= 0; i--) {
          const gm = this.gems.at(i);
          gm.y += fallSpd * 0.9;
          if (gm.y > 430) { this.gems.splice(i, 1); continue; }
          for (let k = 0; k < count; k++) {
            const rn = this.runners.at(k);
            if (rn.alive && Math.hypot(rn.x - gm.x, rn.y - gm.y) < rn.r + gm.r) {
              SFX.coin();
              Core.spawnParticles(this.particles, gm.x, gm.y, '#fde047', 12);
              this.scores.splice(k, 1, this.scores.at(k) + 3);
              this.gems.splice(i, 1);
              this.updateHUD();
              break;
            }
          }
        }
        if (!this.is2P && !this.isBot) {
          if (!this.runners.at(0).alive) {
            Core.toast('🌵 কাঁটায় লেগেছে! আবার শুরু হচ্ছে...');
            this.scores.splice(0, 1, 0);
            this.setupArena();
          } else if (this.scores.at(0) >= this.targetPts) {
            SFX.win();
            if (this.level < 12) {
              this.api.unlockLevel(this.level + 1);
              Core.toast(`🎉 Stage ${this.level} Cleared!`);
              this.level++; this.setupArena();
            } else {
              cancelAnimationFrame(this.raf);
              return this.api.onWin('P1 (Spike Dodge Master - 12 Stages!)');
            }
          }
        } else if (!this.runners.at(0).alive && !this.runners.at(1).alive) {
          if (this.isOnline) {
            Core.toast('🌵 নতুন রাউন্ড শুরু হচ্ছে...');
            this.setupArena();
          } else {
            SFX.win(); cancelAnimationFrame(this.raf);
            const winTxt = this.scores.at(0) >= this.scores.at(1)
              ? (this.isBot ? '🔵 You (Spike Survivor!)' : '🔵 P1 (Spike Survivor!)')
              : (this.isBot ? '🤖 Smart Bot' : '🔴 P2 (Spike Survivor!)');
            return this.api.onWin(winTxt);
          }
        }

        if (this.isOnline && now - this.lastSync > 40) {
          this.lastSync = now;
          this.api.syncMove({ type: 'sync', scores: this.scores, spikes: this.spikes, gems: this.gems, r0: this.runners.at(0), r1: this.runners.at(1) });
        }
      } else {
        this.spikes.forEach((sp) => { sp.y += fallSpd; });
        this.gems.forEach((gm) => { gm.y += fallSpd * 0.9; });
      }
    }

    const ctx = this.ctx;
    ctx.fillStyle = '#04130f'; ctx.fillRect(0, 0, 330, 415);
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 3; ctx.strokeRect(10, 10, 310, 395);

    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(16, 312, 298, 6);

    this.gems.forEach((gm) => {
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(gm.x, gm.y, gm.r, 0, Math.PI * 2); ctx.fill();
    });

    this.spikes.forEach((sp) => {
      ctx.fillStyle = '#ef4444'; ctx.fillRect(sp.x, sp.y, sp.w, sp.h - 6);
      ctx.fillStyle = '#fde047';
      for (let sx = sp.x + 4; sx < sp.x + sp.w - 4; sx += 10) {
        ctx.beginPath(); ctx.moveTo(sx, sp.y + sp.h - 6); ctx.lineTo(sx + 5, sp.y + sp.h + 4); ctx.lineTo(sx + 10, sp.y + sp.h - 6); ctx.fill();
      }
    });

    const drawCount = (this.is2P || this.isBot) ? 2 : 1;
    for (let i = 0; i < drawCount; i++) {
      const rn = this.runners.at(i);
      if (!rn.alive) continue;
      ctx.fillStyle = rn.color; ctx.beginPath(); ctx.arc(rn.x, rn.y, rn.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
    }

    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
