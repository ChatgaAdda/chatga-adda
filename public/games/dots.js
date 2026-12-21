window.GameModules = window.GameModules || {};
window.GameModules.dots = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.isPass2P = api.mode === 'offline_p2';
    this.isBot = api.mode === 'offline_bot';
    this.mySlot = api.mySlot || 0;
    this.p2Turn = 0;
    this.p2Names = new Array('Player 1', 'Player 2');
    this.distList = new Array(0, 0);
    this.timeSec = new Array(0, 0);
    this.gameEnded = false;
    this.targetDist = 2000;
    this.lastSync = 0;

    api.stage.innerHTML = `<canvas id="ctgRunCanvas" width="355" height="495" style="width:100%; max-width:375px; height:auto; border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    api.controls.innerHTML = '';

    this.canvas = document.getElementById('ctgRunCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();

    let sx = 0, sy = 0;
    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      sx = e.clientX;
      sy = e.clientY;
    });
    this.canvas.addEventListener('pointerup', (e) => {
      e.preventDefault();
      const slot = this.isPass2P ? this.p2Turn : (this.isOnline ? this.mySlot : 0);
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.hypot(dx, dy) < 16) return this.jump(slot);
      if (Math.abs(dx) > Math.abs(dy)) this.moveLane(slot, dx > 0 ? 1 : -1);
      else if (dy < 0) this.jump(slot);
      else this.slide(slot);
    });

    this.setupMission(true);
    this.raf = requestAnimationFrame(() => this.loop());
  },

  setupMission(resetAll = true) {
    this.roadOffset = 0;
    this.baseSpeed = 7.4;
    this.gameEnded = false;
    if (resetAll) {
      this.p2Turn = 0;
      this.distList = new Array(0, 0);
      this.timeSec = new Array(0, 0);
    } else {
      this.distList.splice(this.p2Turn, 1, 0);
      this.timeSec.splice(this.p2Turn, 1, 0);
    }
    this.runners = new Array(
      { lane: 1, x: 177.5, jumpZ: 0, vz: 0, slideT: 0, stunT: 0, coins: 0, col: '#10b981' },
      { lane: 1, x: 177.5, jumpZ: 0, vz: 0, slideT: 0, stunT: 0, coins: 0, col: '#38bdf8' }
    );
    if (this.isOnline || this.isBot) {
      this.runners.at(0).lane = 0;
      this.runners.at(0).x = 97;
      this.runners.at(1).lane = 2;
      this.runners.at(1).x = 258;
    }
    this.obstacles = new Array();
    this.coins = new Array();
    this.tick = 0;
    this.updateHUD();
  },
  moveLane(slot, dir, fromRemote = false) {
    if (window.isGamePaused || this.gameEnded) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    const r = this.runners.at(slot);
    if (!r || r.stunT > 0) return;
    SFX.click();
    r.lane = Math.max(0, Math.min(2, r.lane + dir));
    if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'lane', slot, lane: r.lane });
  },
  jump(slot, fromRemote = false) {
    if (window.isGamePaused || this.gameEnded) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    const r = this.runners.at(slot);
    if (r && r.jumpZ === 0 && r.stunT === 0) {
      SFX.move();
      r.vz = 14.2;
      r.slideT = 0;
      if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'jump', slot });
    }
  },
  slide(slot, fromRemote = false) {
    if (window.isGamePaused || this.gameEnded) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    const r = this.runners.at(slot);
    if (r && r.stunT === 0) {
      SFX.click();
      r.slideT = 36;
      r.jumpZ = 0;
      r.vz = 0;
      if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'slide', slot });
    }
  },
  fmtTime(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = (sec % 60).toFixed(1).padStart(4, '0');
    return `${m}:${s}s`;
  },

  updateHUD() {
    if (this.isPass2P) {
      const idx = this.p2Turn;
      this.api.setTurn(`🏃 ${this.p2Names.at(idx)} • ⏱ ${this.fmtTime(this.timeSec.at(idx))}`, idx === 0 ? '#059669' : '#2563eb');
      this.api.updateScore(Math.floor(this.distList.at(0)), Math.floor(this.distList.at(1)), `P1: ${Math.floor(this.distList.at(0))}m | P2: ${Math.floor(this.distList.at(1))}m`);
    } else if (this.isOnline || this.isBot) {
      this.api.setTurn(`🏁 Target: ${this.targetDist}m`, '#065f46');
      this.api.updateScore(Math.floor(this.distList.at(0)), Math.floor(this.distList.at(1)), `P1: ${Math.floor(this.distList.at(0))}m | P2: ${Math.floor(this.distList.at(1))}m`);
    } else {
      this.api.setTurn(`⏱ ${this.fmtTime(this.timeSec.at(0))} • 🪙 ${this.runners.at(0).coins}`, '#065f46');
      this.api.updateScore(Math.floor(this.distList.at(0)), 0, `${Math.floor(this.distList.at(0))} / ${this.targetDist}m`);
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'lane') this.runners.at(st.slot).lane = st.lane;
    else if (st.type === 'jump') this.jump(st.slot, true);
    else if (st.type === 'slide') this.slide(st.slot, true);
    else if (st.type === 'sync' && this.mySlot === 1) {
      if (Array.isArray(st.distList)) this.distList = st.distList;
      if (Array.isArray(st.timeSec)) this.timeSec = st.timeSec;
      if (Array.isArray(st.obstacles)) this.obstacles = st.obstacles;
      if (Array.isArray(st.coins)) this.coins = st.coins;
      if (st.r0) Object.assign(this.runners.at(0), st.r0);
      this.updateHUD();
    }
  },
  loop() {
    if (!this.canvas || this.gameEnded) return;
    const now = performance.now();
    const laneX = new Array(97, 177.5, 258);
    if (!window.isGamePaused) {
      this.tick++;
      const activeList = this.isPass2P ? new Array(this.p2Turn) : ((this.isOnline || this.isBot) ? new Array(0, 1) : new Array(0));
      activeList.forEach((idx) => {
        const r = this.runners.at(idx);
        r.x += (laneX.at(r.lane) - r.x) * 0.28;
        if (r.jumpZ > 0 || r.vz !== 0) {
          r.jumpZ += r.vz;
          r.vz -= 0.72;
          if (r.jumpZ <= 0) { r.jumpZ = 0; r.vz = 0; }
        }
        if (r.slideT > 0) r.slideT--;
        if (r.stunT > 0) r.stunT--;
        const curSpd = r.stunT > 0 ? 3.2 : this.baseSpeed;
        this.distList.splice(idx, 1, this.distList.at(idx) + curSpd * 0.44);
        this.timeSec.splice(idx, 1, this.timeSec.at(idx) + 1 / 60);
      });
      const leadIdx = this.isPass2P ? this.p2Turn : 0;
      const leadSpd = this.runners.at(leadIdx).stunT > 0 ? 3.2 : this.baseSpeed;
      this.roadOffset = (this.roadOffset + leadSpd * 1.75) % 42;

      if (this.isBot || (this.isOnline && window.onlineAutoBot)) {
        const bSlot = this.isBot ? 1 : this.mySlot;
        const bot = this.runners.at(bSlot);
        const ob = this.obstacles.find((o) => o.lane === bot.lane && o.z > 0.60 && o.z < 0.84);
        if (ob) {
          if (ob.kind === 'boulder' || ob.kind === 'stream' || ob.kind === 'log') this.jump(bSlot, false);
          else if (ob.kind === 'bamboo') this.slide(bSlot, false);
        }
      }

      if (!this.isOnline || this.mySlot === 0) {
        if (this.tick % 32 === 0) {
          const kinds = new Array('boulder', 'bamboo', 'log', 'stream');
          this.obstacles.push({ lane: Math.floor(Math.random() * 3), z: 0.05, kind: kinds.at(Math.floor(Math.random() * kinds.length)) });
        }
        if (this.tick % 18 === 0) this.coins.push({ lane: Math.floor(Math.random() * 3), z: 0.05 });

        for (let i = this.coins.length - 1; i >= 0; i--) {
          const cn = this.coins.at(i); cn.z += 0.018;
          if (cn.z > 1.1) { this.coins.splice(i, 1); continue; }
          if (cn.z > 0.84 && cn.z < 0.96) {
            for (const idx of activeList) {
              const r = this.runners.at(idx);
              if (r.lane === cn.lane) {
                SFX.coin(); r.coins++;
                this.distList.splice(idx, 1, this.distList.at(idx) + 18);
                Core.spawnParticles(this.particles, r.x, 415, '#fde047', 8);
                this.coins.splice(i, 1); break;
              }
            }
          }
        }

        for (let i = this.obstacles.length - 1; i >= 0; i--) {
          const ob = this.obstacles.at(i); ob.z += 0.018;
          if (ob.z > 1.12) { this.obstacles.splice(i, 1); continue; }
          if (ob.z > 0.82 && ob.z < 0.94) {
            for (const idx of activeList) {
              const r = this.runners.at(idx);
              if (r.lane !== ob.lane || r.stunT > 0) continue;
              const dodged = ((ob.kind === 'boulder' || ob.kind === 'stream' || ob.kind === 'log') && r.jumpZ > 22) || (ob.kind === 'bamboo' && r.slideT > 0);
              if (!dodged) {
                SFX.capture(); r.stunT = 48;
                Core.spawnParticles(this.particles, r.x, 425, '#ef4444', 18);
                this.obstacles.splice(i, 1); break;
              }
            }
          }
        }

        this.updateHUD();
        if (this.isPass2P) {
          const idx = this.p2Turn;
          if (this.distList.at(idx) >= this.targetDist) {
            SFX.goal();
            if (idx === 0) {
              const t0 = this.fmtTime(this.timeSec.at(0));
              this.p2Turn = 1;
              Core.toast(`🏁 Player 1 শেষ করেছেন (${t0})! এবার Player 2-এর পালা!`);
              this.setupMission(false);
            } else {
              this.gameEnded = true; cancelAnimationFrame(this.raf);
              const t0 = this.timeSec.at(0), t1 = this.timeSec.at(1);
              const res = `P1: ${this.fmtTime(t0)} | P2: ${this.fmtTime(t1)}`;
              return this.api.onWin(t0 <= t1 ? `🏃 Player 1 জয়ী! (${res})` : `🏃 Player 2 জয়ী! (${res})`);
            }
          }
        } else {
          for (const idx of activeList) {
            if (this.distList.at(idx) >= this.targetDist) {
              this.gameEnded = true; cancelAnimationFrame(this.raf);
              const label = this.isOnline ? (idx === 0 ? 'P1 (2000m First!)' : 'P2 (2000m First!)') : (idx === 0 ? `আপনি (${this.fmtTime(this.timeSec.at(0))})` : 'Bot AI');
              return this.api.onWin(label);
            }
          }
        }
        if (this.isOnline && now - this.lastSync > 40) {
          this.lastSync = now;
          this.api.syncMove({ type: 'sync', distList: this.distList, timeSec: this.timeSec, r0: this.runners.at(0), obstacles: this.obstacles, coins: this.coins });
        }
      }
    }

    const ctx = this.ctx;
    const sky = ctx.createLinearGradient(0, 0, 0, 130);
    sky.addColorStop(0, '#022c22'); sky.addColorStop(0.55, '#065f46'); sky.addColorStop(1, '#fcd34d');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 355, 130);

    ctx.fillStyle = '#064e3b';
    ctx.beginPath(); ctx.moveTo(0, 125); ctx.lineTo(75, 52); ctx.lineTo(165, 125); ctx.fill();
    ctx.fillStyle = '#047857';
    ctx.beginPath(); ctx.moveTo(115, 125); ctx.lineTo(215, 44); ctx.lineTo(320, 125); ctx.fill();
    ctx.fillStyle = '#065f46';
    ctx.beginPath(); ctx.moveTo(230, 125); ctx.lineTo(315, 62); ctx.lineTo(355, 125); ctx.fill();

    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(290, 42, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(4,19,15,0.85)'; ctx.fillRect(38, 10, 279, 24);
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 1.5; ctx.strokeRect(38, 10, 279, 24);
    ctx.fillStyle = '#fde047'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
    const curIdx = this.isPass2P ? this.p2Turn : 0;
    const rem = Math.max(0, Math.round(this.targetDist - this.distList.at(curIdx)));
    ctx.fillText(this.isPass2P ? `🏔️ ${this.p2Names.at(curIdx)} • বাকি: ${rem}m` : `🏔️ চাটগাঁ পাহাড়ি ট্রেইল • বাকি: ${rem}m`, 177.5, 25);

    ctx.fillStyle = '#14532d'; ctx.fillRect(0, 124, 355, 371);
    ctx.fillStyle = '#334155';
    ctx.beginPath(); ctx.moveTo(124, 124); ctx.lineTo(231, 124); ctx.lineTo(343, 495); ctx.lineTo(12, 495); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 4; ctx.stroke();

    ctx.strokeStyle = 'rgba(253,224,71,0.35)'; ctx.lineWidth = 2;
    ctx.setLineDash(new Array(14, 18)); ctx.lineDashOffset = -this.roadOffset;
    new Array(0.33, 0.67).forEach((r) => { ctx.beginPath(); ctx.moveTo(124 + 107 * r, 124); ctx.lineTo(12 + 331 * r, 495); ctx.stroke(); });
    ctx.setLineDash(new Array());

    const projX = (lane, z) => (142 + lane * 35.5) + (laneX.at(lane) - (142 + lane * 35.5)) * z;
    this.coins.forEach((cn) => {
      const y = 124 + cn.z * 355, x = projX(cn.lane, cn.z), rad = 5 + cn.z * 9.5;
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.8; ctx.stroke();
    });

    this.obstacles.forEach((ob) => {
      const y = 124 + ob.z * 355, x = projX(ob.lane, ob.z), sc = 0.45 + ob.z * 0.96;
      ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
      if (ob.kind === 'boulder') {
        ctx.fillStyle = '#64748b'; ctx.beginPath(); ctx.arc(0, -10, 25, Math.PI, 0); ctx.fill();
        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2; ctx.stroke();
      } else if (ob.kind === 'bamboo') {
        ctx.fillStyle = '#15803d'; ctx.fillRect(-34, -64, 7, 68); ctx.fillRect(27, -64, 7, 68);
        ctx.fillStyle = '#22c55e'; ctx.fillRect(-38, -58, 76, 16);
      } else if (ob.kind === 'stream') {
        ctx.fillStyle = '#0284c7'; ctx.fillRect(-34, -10, 68, 20);
        ctx.strokeStyle = '#bae6fd'; ctx.lineWidth = 2; ctx.strokeRect(-34, -10, 68, 20);
      } else {
        ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.roundRect(-32, -18, 64, 20, 8); ctx.fill();
        ctx.strokeStyle = '#b45309'; ctx.lineWidth = 2; ctx.stroke();
      }
      ctx.restore();
    });

    const drawRunner = (r, baseY) => {
      const y = baseY - r.jumpZ, isSlide = r.slideT > 0, bob = Math.sin(this.tick * 0.35) * 3;
      ctx.save(); ctx.translate(r.x, y + (isSlide ? 12 : bob));
      if (r.stunT > 0 && this.tick % 6 < 3) ctx.globalAlpha = 0.45;
      if (isSlide) ctx.scale(1.18, 0.55);
      ctx.fillStyle = r.col; ctx.beginPath(); ctx.roundRect(-13, -18, 26, 26, 7); ctx.fill();
      ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(0, -28, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#064e3b'; ctx.fillRect(-10, -35, 20, 6);
      ctx.restore();
    };

    if (this.isPass2P) drawRunner(this.runners.at(this.p2Turn), 462);
    else if (this.isOnline && this.mySlot === 1) { drawRunner(this.runners.at(0), 410); drawRunner(this.runners.at(1), 462); }
    else { if (this.isOnline || this.isBot) drawRunner(this.runners.at(1), 410); drawRunner(this.runners.at(0), 462); }

    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};

