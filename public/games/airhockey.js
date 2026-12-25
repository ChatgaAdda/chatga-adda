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
    this.keys = { p1L: false, p1R: false, p2L: false, p2R: false };
    this.gameEnded = false;
    this.lastSync = 0;

    if (api && api.unlockLevel) {
      for (let lv = 1; lv <= 12; lv++) api.unlockLevel(lv);
    }

    api.stage.innerHTML = `<canvas id="spkCanvas" width="330" height="415" style="width:100%; max-width:350px; height:auto; border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    if (api.mode === 'offline_p2') {
      api.controls.innerHTML =
        '<div style="display:grid; grid-template-columns:1fr 1fr 12px 1fr 1fr; gap:6px; align-items:center; padding:2px 4px 24px;">' +
          '<button class="pad-btn" style="height:52px; font-size:18px;" onpointerdown="GameModules.airhockey.keys.p1L=true" onpointerup="GameModules.airhockey.keys.p1L=false" onpointerleave="GameModules.airhockey.keys.p1L=false" onpointercancel="GameModules.airhockey.keys.p1L=false">🔵◀</button>' +
          '<button class="pad-btn" style="height:52px; font-size:18px;" onpointerdown="GameModules.airhockey.keys.p1R=true" onpointerup="GameModules.airhockey.keys.p1R=false" onpointerleave="GameModules.airhockey.keys.p1R=false" onpointercancel="GameModules.airhockey.keys.p1R=false">▶🔵</button>' +
          '<div style="width:2px; height:44px; background:#f59e0b; margin:0 auto;"></div>' +
          '<button class="pad-btn" style="height:52px; font-size:18px;" onpointerdown="GameModules.airhockey.keys.p2L=true" onpointerup="GameModules.airhockey.keys.p2L=false" onpointerleave="GameModules.airhockey.keys.p2L=false" onpointercancel="GameModules.airhockey.keys.p2L=false">🔴◀</button>' +
          '<button class="pad-btn" style="height:52px; font-size:18px;" onpointerdown="GameModules.airhockey.keys.p2R=true" onpointerup="GameModules.airhockey.keys.p2R=false" onpointerleave="GameModules.airhockey.keys.p2R=false" onpointercancel="GameModules.airhockey.keys.p2R=false">▶🔴</button>' +
        '</div>';
    } else {
      api.controls.innerHTML =
        '<div style="display:grid; grid-template-columns:1fr 1.2fr 1fr; gap:10px; align-items:center; padding:2px 6px 24px;">' +
          '<button class="pad-btn" style="height:54px; font-size:20px; border-radius:14px;" onpointerdown="GameModules.airhockey.keys.p1L=true" onpointerup="GameModules.airhockey.keys.p1L=false" onpointerleave="GameModules.airhockey.keys.p1L=false" onpointercancel="GameModules.airhockey.keys.p1L=false">◀ বামে</button>' +
          '<div style="text-align:center; font-size:11px; font-weight:800; color:#fde047;">👆 টেনে বা বাটনে সরান</div>' +
          '<button class="pad-btn" style="height:54px; font-size:20px; border-radius:14px;" onpointerdown="GameModules.airhockey.keys.p1R=true" onpointerup="GameModules.airhockey.keys.p1R=false" onpointerleave="GameModules.airhockey.keys.p1R=false" onpointercancel="GameModules.airhockey.keys.p1R=false">ডানে ▶</button>' +
        '</div>';
    }

    this.canvas = document.getElementById('spkCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();

    const dragMove = (clientX) => {
      if (window.isGamePaused || this.gameEnded) return;
      const r = this.canvas.getBoundingClientRect();
      const nx = Math.max(24, Math.min(306, ((clientX - r.left) / r.width) * 330));
      if (api.mode === 'offline_p2') {
        const slot = nx < 165 ? 0 : 1;
        this.runners.at(slot).x = nx;
      } else {
        const slot = this.isOnline ? this.mySlot : 0;
        this.runners.at(slot).x = nx;
        if (this.isOnline) this.api.syncMove({ type: 'pos', slot, x: Math.round(nx) });
      }
    };

    this.canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); dragMove(e.clientX); });
    this.canvas.addEventListener('pointermove', (e) => { if (e.buttons === 1) { e.preventDefault(); dragMove(e.clientX); } });

    this.setupArena();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupArena() {
    this.targetPts = 15 + this.level * 5;
    this.gameEnded = false;
    this.runners = new Array(
      { x: 110, y: 345, r: 13, alive: true, shield: false, color: '#38bdf8' },
      { x: 220, y: 345, r: 13, alive: true, shield: false, color: '#f43f5e' }
    );
    this.spikes = new Array();
    this.gems = new Array();
    this.tick = 0;
    this.updateHUD();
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
    if (!st || this.gameEnded) return;
    if (st.type === 'win') {
      this.gameEnded = true;
      cancelAnimationFrame(this.raf);
      if (st.winnerSlot === this.mySlot) return this.api.onWin(this.mySlot === 0 ? '🔵 P1 (Spike Survivor!)' : '🔴 P2 (Spike Survivor!)');
      Core.toast('❌ কাঁটায় লেগেছে! প্রতিপক্ষ জয়ী হয়েছে');
      return;
    }
    if (st.type === 'pos' && st.slot !== this.mySlot) {
      this.runners.at(st.slot).x = st.x;
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (Array.isArray(st.scores)) this.scores = st.scores;
      if (Array.isArray(st.spikes)) this.spikes = st.spikes;
      if (Array.isArray(st.gems)) this.gems = st.gems;
      if (st.r0) Object.assign(this.runners.at(0), st.r0);
      if (st.r1) {
        this.runners.at(1).alive = st.r1.alive;
        this.runners.at(1).shield = st.r1.shield;
      }
      this.updateHUD();
    }
  },
  loop() {
    if (!this.canvas || this.gameEnded) return;
    const now = performance.now();
    if (!window.isGamePaused) {
      const fallSpd = 2.8 + this.level * 0.16;
      const moveSpd = 5.2;
      const count = (this.is2P || this.isBot) ? 2 : 1;

      const mySlot = this.isOnline ? this.mySlot : 0;
      const myRn = this.runners.at(mySlot);
      if (myRn && myRn.alive) {
        let moved = false;
        if (this.keys.p1L) { myRn.x = Math.max(24, myRn.x - moveSpd); moved = true; }
        if (this.keys.p1R) { myRn.x = Math.min(306, myRn.x + moveSpd); moved = true; }
        if (moved && this.isOnline && now - this.lastSync > 35) {
          this.api.syncMove({ type: 'pos', slot: mySlot, x: Math.round(myRn.x) });
        }
      }

      if (this.api.mode === 'offline_p2') {
        const r2 = this.runners.at(1);
        if (r2 && r2.alive) {
          if (this.keys.p2L) r2.x = Math.max(24, r2.x - moveSpd);
          if (this.keys.p2R) r2.x = Math.min(306, r2.x + moveSpd);
        }
      } else if (this.isBot || (this.isOnline && window.onlineAutoBot)) {
        const botSlot = this.isBot ? 1 : this.mySlot;
        const bot = this.runners.at(botSlot);
        if (bot && bot.alive) {
          const danger = this.spikes.find((sp) => sp.y > 190 && sp.y < 365 && bot.x + bot.r + 12 > sp.x && bot.x - bot.r - 12 < sp.x + sp.w);
          if (danger) {
            const safeX = (danger.x + danger.w / 2) > 165 ? 55 : 275;
            bot.x += Math.sign(safeX - bot.x) * 4.2;
          } else if (this.gems.length > 0) {
            const g = this.gems.at(0);
            bot.x += Math.sign(g.x - bot.x) * 2.4;
          }
          bot.x = Math.max(24, Math.min(306, bot.x));
        }
      }

      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        this.tick++;
        const spawnGap = Math.max(32, 52 - this.level);
        if (this.tick % spawnGap === 0) {
          const w = 54 + Math.random() * 48;
          const x = 18 + Math.random() * (294 - w);
          this.spikes.push({ x, y: -24, w, h: 18 });
        }
        if (this.tick % 45 === 0) {
          const isShield = Math.random() < 0.16;
          this.gems.push({ x: 35 + Math.random() * 260, y: -15, r: 10, kind: isShield ? 'shield' : 'coin' });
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
            if (rn.x + rn.r - 4 > sp.x && rn.x - rn.r + 4 < sp.x + sp.w && rn.y + rn.r - 4 > sp.y && rn.y - rn.r + 4 < sp.y + sp.h) {
              if (rn.shield) {
                rn.shield = false;
                this.spikes.splice(i, 1);
                SFX.click();
                Core.spawnParticles(this.particles, rn.x, rn.y, '#38bdf8', 16);
                Core.toast('🛡️ শিল্ড রক্ষা করেছে!');
                break;
              }
              rn.alive = false;
              SFX.capture();
              Core.spawnParticles(this.particles, rn.x, rn.y, '#ef4444', 24);
            }
          }
        }

        for (let i = this.gems.length - 1; i >= 0; i--) {
          const gm = this.gems.at(i);
          gm.y += fallSpd * 0.85;
          if (gm.y > 430) { this.gems.splice(i, 1); continue; }
          for (let k = 0; k < count; k++) {
            const rn = this.runners.at(k);
            if (rn.alive && Math.hypot(rn.x - gm.x, rn.y - gm.y) < rn.r + gm.r + 2) {
              SFX.coin();
              if (gm.kind === 'shield') {
                rn.shield = true;
                Core.spawnParticles(this.particles, gm.x, gm.y, '#38bdf8', 14);
                Core.toast('🛡️ Shield Active!');
              } else {
                Core.spawnParticles(this.particles, gm.x, gm.y, '#fde047', 12);
                this.scores.splice(k, 1, this.scores.at(k) + 3);
              }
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
              if (this.api.unlockLevel) this.api.unlockLevel(this.level + 1);
              Core.toast(`🎉 Stage ${this.level} Cleared!`);
              this.level++; this.setupArena();
            } else {
              this.gameEnded = true;
              cancelAnimationFrame(this.raf);
              return this.api.onWin('P1 (Spike Dodge Master - 12 Stages!)');
            }
          }
        } else {
          const r0 = this.runners.at(0);
          const r1 = this.runners.at(1);
          if (!r0.alive || !r1.alive) {
            this.gameEnded = true;
            SFX.win();
            cancelAnimationFrame(this.raf);
            const winSlot = !r0.alive ? 1 : 0;
            if (this.isOnline) {
              this.api.syncMove({ type: 'win', winnerSlot: winSlot });
              if (winSlot === this.mySlot) return this.api.onWin(winSlot === 0 ? '🔵 P1 (Spike Survivor!)' : '🔴 P2 (Spike Survivor!)');
              return;
            }
            const winTxt = winSlot === 0
              ? (this.isBot ? `🔵 আপনি জয়ী! (${this.scores.at(0)} pts)` : `🔵 P1 জয়ী! (${this.scores.at(0)} pts)`)
              : (this.isBot ? `🤖 Smart Bot জয়ী! (${this.scores.at(1)} pts)` : `🔴 P2 জয়ী! (${this.scores.at(1)} pts)`);
            return this.api.onWin(winTxt);
          }
        }

        if (this.isOnline && now - this.lastSync > 40) {
          this.lastSync = now;
          this.api.syncMove({ type: 'sync', scores: this.scores, spikes: this.spikes, gems: this.gems, r0: this.runners.at(0), r1: this.runners.at(1) });
        }
      } else {
        this.spikes.forEach((sp) => { sp.y += fallSpd; });
        this.gems.forEach((gm) => { gm.y += fallSpd * 0.85; });
      }
    }

    const ctx = this.ctx;
    ctx.fillStyle = '#04130f'; ctx.fillRect(0, 0, 330, 415);
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 3; ctx.strokeRect(10, 10, 310, 395);

    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(16, 342, 298, 6);

    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    this.gems.forEach((gm) => {
      if (gm.kind === 'shield') {
        ctx.fillStyle = '#0284c7'; ctx.beginPath(); ctx.arc(gm.x, gm.y, gm.r + 2, 0, Math.PI * 2); ctx.fill();
        ctx.font = '13px sans-serif'; ctx.fillText('🛡️', gm.x, gm.y + 1);
      } else {
        ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(gm.x, gm.y, gm.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.5; ctx.stroke();
      }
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
      if (rn.shield) {
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(rn.x, rn.y, rn.r + 5, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = rn.color; ctx.beginPath(); ctx.arc(rn.x, rn.y, rn.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
    }

    Core.updateAndDrawParticles(ctx, this.particles);
    if (!this.gameEnded) this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
