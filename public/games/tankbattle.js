window.GameModules = window.GameModules || {};
window.GameModules.tankbattle = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.mySlot = api.mySlot || 0;
    this.flipView = this.isOnline && this.mySlot === 1;
    this.level = Math.min(15, Math.max(1, api.startLevel || 1));
    this.scores = new Array(0, 0);
    this.lastSync = 0;
    this.lastP2Send = 0;

    if (api.mode === 'offline_p2') {
      api.controls.innerHTML = '';
      api.stage.innerHTML =
        '<div style="width:100%; max-width:360px; margin:0 auto; display:flex; flex-direction:column; gap:8px; align-items:center;">' +
          '<div style="width:100%; display:grid; grid-template-columns:1fr 1fr 1.35fr; gap:8px; transform:rotate(180deg);">' +
            '<button class="pad-btn" style="height:50px; font-size:20px;" onpointerdown="GameModules.tankbattle.keys.p2R=true" onpointerup="GameModules.tankbattle.keys.p2R=false" onpointerleave="GameModules.tankbattle.keys.p2R=false" onpointercancel="GameModules.tankbattle.keys.p2R=false">◀</button>' +
            '<button class="pad-btn" style="height:50px; font-size:20px;" onpointerdown="GameModules.tankbattle.keys.p2L=true" onpointerup="GameModules.tankbattle.keys.p2L=false" onpointerleave="GameModules.tankbattle.keys.p2L=false" onpointercancel="GameModules.tankbattle.keys.p2L=false">▶</button>' +
            '<button class="fire-btn" style="height:50px; border-radius:12px; font-size:14px;" onpointerdown="GameModules.tankbattle.fire(1)">🔥 P2 FIRE</button>' +
          '</div>' +
          '<canvas id="tb3dCanvas" width="340" height="350" style="width:100%; max-width:345px; height:auto; border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>' +
          '<div style="width:100%; display:grid; grid-template-columns:1fr 1fr 1.35fr; gap:8px; margin-bottom:24px;">' +
            '<button class="pad-btn" style="height:50px; font-size:20px;" onpointerdown="GameModules.tankbattle.keys.p1L=true" onpointerup="GameModules.tankbattle.keys.p1L=false" onpointerleave="GameModules.tankbattle.keys.p1L=false" onpointercancel="GameModules.tankbattle.keys.p1L=false">◀</button>' +
            '<button class="pad-btn" style="height:50px; font-size:20px;" onpointerdown="GameModules.tankbattle.keys.p1R=true" onpointerup="GameModules.tankbattle.keys.p1R=false" onpointerleave="GameModules.tankbattle.keys.p1R=false" onpointercancel="GameModules.tankbattle.keys.p1R=false">▶</button>' +
            '<button class="fire-btn" style="height:50px; border-radius:12px; font-size:14px;" onpointerdown="GameModules.tankbattle.fire(0)">🚀 P1 FIRE</button>' +
          '</div>' +
        '</div>';
    } else {
      const slot = this.isOnline ? this.mySlot : 0;
      api.stage.innerHTML = `<canvas id="tb3dCanvas" width="340" height="400" style="width:100%; max-width:355px; height:auto; border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
      api.controls.innerHTML =
        '<div style="display:grid; grid-template-columns:1fr 1fr 1.5fr; gap:10px; padding:2px 6px 26px;">' +
          '<button class="pad-btn" style="height:54px; font-size:22px;" onpointerdown="GameModules.tankbattle.keys.p1L=true" onpointerup="GameModules.tankbattle.keys.p1L=false" onpointerleave="GameModules.tankbattle.keys.p1L=false" onpointercancel="GameModules.tankbattle.keys.p1L=false">◀</button>' +
          '<button class="pad-btn" style="height:54px; font-size:22px;" onpointerdown="GameModules.tankbattle.keys.p1R=true" onpointerup="GameModules.tankbattle.keys.p1R=false" onpointerleave="GameModules.tankbattle.keys.p1R=false" onpointercancel="GameModules.tankbattle.keys.p1R=false">▶</button>' +
          `<button class="fire-btn" style="height:54px; border-radius:14px; font-size:16px;" onpointerdown="GameModules.tankbattle.fire(${slot})">🔥 CANNON FIRE</button>` +
        '</div>';
    }

    this.canvas = document.getElementById('tb3dCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.keys = { p1L: false, p1R: false, p2L: false, p2R: false };
    this.particles = new Array();
    this.setupBattle();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupBattle() {
    const ch = this.canvas ? this.canvas.height : 400;
    const p1Y = Math.round(ch * 0.88);
    const p2Y = Math.round(ch * 0.19);
    const bkY = Math.round(ch * 0.53);

    this.tanks = new Array(
      { x: 170, y: p1Y, hp: 100, maxHp: 100, color: '#10b981', turret: '#fde047', cd: 0 },
      { x: 170, y: p2Y, hp: 100 + (this.is2P ? 0 : this.level * 15), maxHp: 100 + (this.is2P ? 0 : this.level * 15), color: '#ef4444', turret: '#38bdf8', cd: 0 }
    );
    this.shells = new Array();
    this.bunkers = new Array(
      { x: 75, y: bkY, w: 54, h: 18, hp: 4 },
      { x: 211, y: bkY, w: 54, h: 18, hp: 4 }
    );
    if (this.level >= 4 && !this.is2P) {
      this.bunkers.push({ x: 145, y: bkY - 45, w: 50, h: 16, hp: 5 });
    }
    this.botDir = 1;
    this.botTick = 0;
    this.updateHUD();
  },
  updateHUD() {
    const t0 = this.tanks.at(0);
    const t1 = this.tanks.at(1);
    if (this.isOnline) {
      this.api.setTurn(this.mySlot === 0 ? 'Online (🟢 P1)' : 'Online (🔴 P2)', '#b45309');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `P1: ${this.scores.at(0)} (${t0.hp}%) | P2: ${this.scores.at(1)} (${t1.hp}%)`);
    } else if (this.is2P) {
      this.api.setTurn('3D Tank Duel 2P', '#b45309');
      this.api.updateScore(t0.hp, t1.hp, `🟢 P1 HP: ${t0.hp}% | 🔴 P2 HP: ${t1.hp}%`);
    } else {
      this.api.setTurn(`Sector ${this.level}/15`, '#b45309');
      this.api.updateScore(this.scores.at(0), 0, `Your HP: ${t0.hp}% | Enemy: ${t1.hp}`);
    }
  },
  fire(slot, fromRemote = false) {
    if (window.isGamePaused) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    const tk = this.tanks.at(slot);
    if (!tk || tk.cd > 0) return;
    tk.cd = 26;
    SFX.move();
    const dir = slot === 0 ? -1 : 1;
    this.shells.push({
      x: tk.x,
      y: tk.y + dir * 22,
      vy: dir * (7.2 + (slot === 1 && !this.is2P ? this.level * 0.15 : 0)),
      owner: slot
    });
    if (this.isOnline && !fromRemote) {
      this.api.syncMove({ type: 'fire', slot, x: Math.round(tk.x) });
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'fire' && this.mySlot === 0) {
      this.tanks.at(st.slot).x = st.x;
      this.fire(st.slot, true);
    } else if (st.type === 'move' && this.mySlot === 0) {
      this.tanks.at(1).x = st.x;
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (typeof st.t0x === 'number') this.tanks.at(0).x = st.t0x;
      if (Array.isArray(st.hps)) {
        this.tanks.at(0).hp = st.hps.at(0);
        this.tanks.at(1).hp = st.hps.at(1);
      }
      if (Array.isArray(st.scores)) this.scores = st.scores;
      if (Array.isArray(st.shells)) this.shells = st.shells;
      if (Array.isArray(st.bunkers)) this.bunkers = st.bunkers;
      this.updateHUD();
    }
  },
  loop() {
    if (!this.canvas) return;
    const ch = this.canvas.height;
    const now = performance.now();
    if (!window.isGamePaused) {
      this.tanks.forEach((t) => { if (t.cd > 0) t.cd--; });

      if (this.isOnline && this.mySlot === 1) {
        const myT = this.tanks.at(1);
        let moved = false;
        if (this.keys.p1L) { myT.x = Math.min(298, myT.x + 4.4); moved = true; }
        if (this.keys.p1R) { myT.x = Math.max(42, myT.x - 4.4); moved = true; }
        if (moved && now - this.lastP2Send > 30) {
          this.lastP2Send = now;
          this.api.syncMove({ type: 'move', x: Math.round(myT.x) });
        }
      } else {
        const t0 = this.tanks.at(0);
        if (this.keys.p1L) t0.x = Math.max(36, t0.x - 4.4);
        if (this.keys.p1R) t0.x = Math.min(304, t0.x + 4.4);
      }

      if (this.api.mode === 'offline_p2') {
        const t1 = this.tanks.at(1);
        if (this.keys.p2L) t1.x = Math.max(46, t1.x - 4.4);
        if (this.keys.p2R) t1.x = Math.min(294, t1.x + 4.4);
      } else if (!this.isOnline) {
        const botT = this.tanks.at(1);
        const playerT = this.tanks.at(0);
        this.botTick++;
        const spd = 2.0 + this.level * 0.16;
        botT.x += this.botDir * spd;
        if (botT.x < 56 || botT.x > 284) this.botDir *= -1;
        if (this.botTick % Math.max(30, 64 - this.level * 2) === 0) {
          if (Math.abs(botT.x - playerT.x) < 115) this.fire(1, true);
        }
      } else if (this.isOnline && window.onlineAutoBot) {
        const myT = this.tanks.at(this.mySlot);
        const oppT = this.tanks.at(1 - this.mySlot);
        myT.x += Math.sign(oppT.x - myT.x) * 2.5;
        if (Math.abs(myT.x - oppT.x) < 40) this.fire(this.mySlot, false);
      }

      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        for (let i = this.shells.length - 1; i >= 0; i--) {
          const s = this.shells.at(i);
          s.y += s.vy;
          if (s.y < 24 || s.y > ch - 6) {
            this.shells.splice(i, 1);
            continue;
          }

          let hitBunker = false;
          for (let b = this.bunkers.length - 1; b >= 0; b--) {
            const bk = this.bunkers.at(b);
            if (s.x > bk.x && s.x < bk.x + bk.w && s.y > bk.y && s.y < bk.y + bk.h) {
              bk.hp--;
              SFX.click();
              Core.spawnParticles(this.particles, s.x, s.y, '#94a3b8', 10);
              if (bk.hp <= 0) this.bunkers.splice(b, 1);
              this.shells.splice(i, 1);
              hitBunker = true;
              break;
            }
          }
          if (hitBunker) continue;

          const targetSlot = 1 - s.owner;
          const target = this.tanks.at(targetSlot);
          if (Math.abs(s.x - target.x) < 24 && Math.abs(s.y - target.y) < 18) {
            SFX.capture();
            Core.spawnParticles(this.particles, target.x, target.y, '#fde047', 24);
            this.shells.splice(i, 1);
            target.hp = Math.max(0, target.hp - 25);
            this.updateHUD();

            if (target.hp <= 0) {
              SFX.goal();
              if (this.isOnline) {
                this.scores.splice(s.owner, 1, this.scores.at(s.owner) + 1);
                Core.toast(s.owner === 0 ? '🟢 P1 ট্যাংক ধ্বংস করেছে! +১' : '🔴 P2 ট্যাংক ধ্বংস করেছে! +১');
                this.setupBattle();
              } else if (this.is2P) {
                cancelAnimationFrame(this.raf);
                return this.api.onWin(s.owner === 0 ? '🟢 P1 (3D Tank Commander)' : '🔴 P2 (3D Tank Commander)');
              } else {
                if (s.owner === 0) {
                  this.scores.splice(0, 1, this.scores.at(0) + 200 * this.level);
                  if (this.level < 15) {
                    this.api.unlockLevel(this.level + 1);
                    Core.toast(`🎉 Sector ${this.level} Cleared!`);
                    this.level++;
                    this.setupBattle();
                  } else {
                    cancelAnimationFrame(this.raf);
                    return this.api.onWin('P1 (3D Tank War General - 15 Sectors!)');
                  }
                } else {
                  Core.toast('💥 আপনার ট্যাংক ধ্বংস হয়েছে! আবার চেষ্টা করুন');
                  this.setupBattle();
                }
              }
            }
          }
        }

        if (this.isOnline && now - this.lastSync > 38) {
          this.lastSync = now;
          this.api.syncMove({
            type: 'sync',
            t0x: Math.round(this.tanks.at(0).x),
            hps: new Array(this.tanks.at(0).hp, this.tanks.at(1).hp),
            scores: this.scores,
            bunkers: this.bunkers,
            shells: this.shells.map((s) => ({ x: Math.round(s.x), y: Math.round(s.y), vy: s.vy, owner: s.owner }))
          });
        }
      } else {
        this.shells.forEach((s) => { s.y += s.vy; });
      }
    }

    const ctx = this.ctx;
    ctx.save();
    if (this.flipView) { ctx.translate(340, ch); ctx.rotate(Math.PI); }

    const sky = ctx.createLinearGradient(0, 0, 0, ch);
    sky.addColorStop(0, '#091a14'); sky.addColorStop(0.2, '#064e3b'); sky.addColorStop(1, '#022c22');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 340, ch);

    const fieldTop = Math.round(ch * 0.11);
    const fieldBot = ch - 8;
    ctx.fillStyle = '#065f46';
    ctx.beginPath();
    ctx.moveTo(46, fieldTop); ctx.lineTo(294, fieldTop);
    ctx.lineTo(332, fieldBot); ctx.lineTo(8, fieldBot);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 3; ctx.stroke();

    ctx.strokeStyle = 'rgba(253, 224, 71, 0.16)'; ctx.lineWidth = 1.2;
    for (let i = 1; i < 6; i++) {
      ctx.beginPath(); ctx.moveTo(46 + (248 * i) / 6, fieldTop); ctx.lineTo(8 + (324 * i) / 6, fieldBot); ctx.stroke();
    }
    for (let y = fieldTop + 40; y < fieldBot - 10; y += 44) {
      const ratio = (y - fieldTop) / (fieldBot - fieldTop);
      ctx.beginPath(); ctx.moveTo(46 - 38 * ratio, y); ctx.lineTo(294 + 38 * ratio, y); ctx.stroke();
    }

    this.bunkers.forEach((bk) => {
      ctx.fillStyle = '#334155'; ctx.fillRect(bk.x, bk.y + 6, bk.w, bk.h);
      ctx.fillStyle = '#94a3b8'; ctx.fillRect(bk.x, bk.y, bk.w, bk.h - 4);
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 1.5; ctx.strokeRect(bk.x, bk.y, bk.w, bk.h);
    });

    const drawTank3D = (t, isBottom) => {
      const sc = isBottom ? 1.08 : 0.86;
      ctx.save(); ctx.translate(t.x, t.y); ctx.scale(sc, sc);
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(0, 14, 26, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1e293b'; ctx.fillRect(-24, -12, 8, 26); ctx.fillRect(16, -12, 8, 26);
      ctx.fillStyle = t.color; ctx.beginPath(); ctx.roundRect(-18, -14, 36, 28, 6); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = t.turret; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-3.5, isBottom ? -26 : 0, 7, 26);
      ctx.fillStyle = '#0f172a'; ctx.fillRect(-22, isBottom ? 20 : -26, 44, 5);
      ctx.fillStyle = '#22c55e'; ctx.fillRect(-22, isBottom ? 20 : -26, (t.hp / t.maxHp) * 44, 5);
      ctx.restore();
    };
    drawTank3D(this.tanks.at(1), false);
    drawTank3D(this.tanks.at(0), true);

    ctx.fillStyle = '#fde047';
    this.shells.forEach((s) => { ctx.beginPath(); ctx.arc(s.x, s.y, 5.5, 0, Math.PI * 2); ctx.fill(); });

    Core.updateAndDrawParticles(ctx, this.particles);
    ctx.restore();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
