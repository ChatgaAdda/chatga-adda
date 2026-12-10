window.GameModules = window.GameModules || {};
window.GameModules.dots = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(15, Math.max(1, api.startLevel || 1));
    this.scores = new Array(0, 0);
    this.lastSync = 0;

    api.stage.innerHTML = `<canvas id="race3dCanvas" width="340" height="415" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    if (api.mode === 'offline_p2') {
      api.controls.innerHTML =
        '<div style="display:grid; grid-template-columns:1fr 1fr 1fr 1fr; gap:8px;">' +
          '<button class="pad-btn" style="height:52px;" onpointerdown="GameModules.dots.steer(0,-1)">🔵 ◀</button>' +
          '<button class="pad-btn" style="height:52px;" onpointerdown="GameModules.dots.steer(0,1)">🔵 ▶</button>' +
          '<button class="pad-btn" style="height:52px;" onpointerdown="GameModules.dots.steer(1,-1)">🔴 ◀</button>' +
          '<button class="pad-btn" style="height:52px;" onpointerdown="GameModules.dots.steer(1,1)">🔴 ▶</button>' +
        '</div>';
    } else {
      const slot = this.isOnline ? this.mySlot : 0;
      api.controls.innerHTML =
        '<div style="display:grid; grid-template-columns:1fr 1.2fr 1fr; gap:10px;">' +
          `<button class="pad-btn" style="height:54px; font-size:24px;" onpointerdown="GameModules.dots.steer(${slot},-1)">◀ LEFT</button>` +
          `<button class="fire-btn" style="height:54px; border-radius:14px; font-size:15px;" onpointerdown="GameModules.dots.boost(${slot})">🔥 NITRO</button>` +
          `<button class="pad-btn" style="height:54px; font-size:24px;" onpointerdown="GameModules.dots.steer(${slot},1)">RIGHT ▶</button>` +
        '</div>';
    }

    this.canvas = document.getElementById('race3dCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.setupRace();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupRace() {
    this.roadOffset = 0;
    this.speed = 5.5 + this.level * 0.35;
    this.targetDist = 1200 + this.level * 300;
    this.cars = new Array(
      { lane: 1, x: 130, dist: 0, nitro: 0, color: '#38bdf8' },
      { lane: 2, x: 210, dist: 0, nitro: 0, color: '#f43f5e' }
    );
    this.traffic = new Array();
    this.coins = new Array();
    this.tick = 0;
    this.updateHUD();
  },
  steer(slot, dir, fromRemote = false) {
    if (window.isGamePaused) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    const c = this.cars.at(slot);
    if (!c) return;
    SFX.click();
    c.lane = Math.max(0, Math.min(3, c.lane + dir));
    if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'lane', slot, lane: c.lane });
  },
  boost(slot, fromRemote = false) {
    if (window.isGamePaused) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    const c = this.cars.at(slot);
    if (c && c.nitro <= 0) {
      SFX.move();
      c.nitro = 45;
      if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'boost', slot });
    }
  },
  updateHUD() {
    const c0 = this.cars.at(0), c1 = this.cars.at(1);
    if (this.isOnline) {
      this.api.setTurn('Online 3D Race', '#0284c7');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `P1: ${this.scores.at(0)}m | P2: ${this.scores.at(1)}m`);
    } else if (this.is2P) {
      this.api.setTurn(`Race to ${this.targetDist}m`, '#0284c7');
      this.api.updateScore(Math.floor(c0.dist), Math.floor(c1.dist), `🔵 ${Math.floor(c0.dist)}m | 🔴 ${Math.floor(c1.dist)}m`);
    } else {
      this.api.setTurn(`Track ${this.level}/15`, '#0284c7');
      this.api.updateScore(Math.floor(c0.dist), 0, `Dist: ${Math.floor(c0.dist)}/${this.targetDist}m`);
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'lane') this.cars.at(st.slot).lane = st.lane;
    else if (st.type === 'boost') this.cars.at(st.slot).nitro = 45;
    else if (st.type === 'sync' && this.mySlot === 1) {
      if (Array.isArray(st.scores)) this.scores = st.scores;
      if (Array.isArray(st.traffic)) this.traffic = st.traffic;
      if (typeof st.c0Lane === 'number') this.cars.at(0).lane = st.c0Lane;
      this.updateHUD();
    }
  },
  loop() {
    if (!this.canvas) return;
    const now = performance.now();
    const laneX = new Array(88, 142, 198, 252);
    if (!window.isGamePaused) {
      this.tick++;
      this.roadOffset = (this.roadOffset + this.speed * 1.6) % 40;
      this.cars.forEach((c, idx) => {
        c.x += (laneX.at(c.lane) - c.x) * 0.25;
        const spd = this.speed + (c.nitro > 0 ? 4.5 : 0);
        if (c.nitro > 0) c.nitro--;
        c.dist += spd * 0.45;
        this.scores.splice(idx, 1, Math.floor(c.dist));
      });

      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        if (this.tick % Math.max(26, 48 - this.level) === 0) {
          const ln = Math.floor(Math.random() * 4);
          const cols = new Array('#ef4444', '#eab308', '#a855f7', '#10b981');
          this.traffic.push({ lane: ln, z: 0.05, color: cols.at(ln) });
        }
        if (this.tick % 38 === 0) this.coins.push({ lane: Math.floor(Math.random() * 4), z: 0.05 });

        if (!this.is2P) {
          const bot = this.cars.at(1);
          const danger = this.traffic.find((t) => t.lane === bot.lane && t.z > 0.55 && t.z < 0.88);
          if (danger) bot.lane = (bot.lane + 1) % 4;
        }

        for (let i = this.traffic.length - 1; i >= 0; i--) {
          const tr = this.traffic.at(i);
          tr.z += 0.014 + this.level * 0.0008;
          if (tr.z > 1.15) { this.traffic.splice(i, 1); continue; }
          if (tr.z > 0.84 && tr.z < 0.98) {
            this.cars.forEach((c, idx) => {
              if (!this.is2P && idx === 1) return;
              if (c.lane === tr.lane) {
                SFX.capture();
                Core.spawnParticles(this.particles, c.x, 355, '#ef4444', 20);
                c.dist = Math.max(0, c.dist - 90);
                this.traffic.splice(i, 1);
                if (!this.is2P) Core.toast('💥 ট্রাফিক ধাক্কা! -90m');
              }
            });
          }
        }

        for (let i = this.coins.length - 1; i >= 0; i--) {
          const cn = this.coins.at(i);
          cn.z += 0.015;
          if (cn.z > 1.1) { this.coins.splice(i, 1); continue; }
          if (cn.z > 0.85 && cn.z < 0.98 && this.cars.at(0).lane === cn.lane) {
            SFX.coin();
            this.cars.at(0).dist += 60;
            this.coins.splice(i, 1);
          }
        }

        if (!this.isOnline) {
          const c0 = this.cars.at(0), c1 = this.cars.at(1);
          if (c0.dist >= this.targetDist || (this.is2P && c1.dist >= this.targetDist)) {
            SFX.win();
            if (!this.is2P && this.level < 15) {
              this.api.unlockLevel(this.level + 1);
              Core.toast(`🏆 Track ${this.level} Won!`);
              this.level++;
              this.setupRace();
            } else {
              cancelAnimationFrame(this.raf);
              return this.api.onWin(c0.dist >= c1.dist ? '🔵 P1 (3D Turbo Champion!)' : '🔴 P2 (3D Turbo Champion!)');
            }
          }
        }
        this.updateHUD();
        if (this.isOnline && now - this.lastSync > 55) {
          this.lastSync = now;
          this.api.syncMove({ type: 'sync', scores: this.scores, c0Lane: this.cars.at(0).lane, traffic: this.traffic });
        }
      }
    }

    const ctx = this.ctx;
    const sky = ctx.createLinearGradient(0, 0, 0, 120);
    sky.addColorStop(0, '#090d16'); sky.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 340, 120);
    ctx.fillStyle = '#064e3b'; ctx.fillRect(0, 115, 340, 300);

    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.moveTo(125, 115); ctx.lineTo(215, 115); ctx.lineTo(325, 415); ctx.lineTo(15, 415); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 4; ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2;
    ctx.setLineDash(new Array(14, 14)); ctx.lineDashOffset = -this.roadOffset;
    new Array(0.25, 0.5, 0.75).forEach((r) => {
      ctx.beginPath(); ctx.moveTo(125 + 90 * r, 115); ctx.lineTo(15 + 310 * r, 415); ctx.stroke();
    });
    ctx.setLineDash(new Array());

    const projX = (lane, z) => (136 + lane * 22) + (laneX.at(lane) - (136 + lane * 22)) * z;

    this.coins.forEach((cn) => {
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(projX(cn.lane, cn.z), 115 + cn.z * 300, 4 + cn.z * 8, 0, Math.PI * 2); ctx.fill();
    });

    this.traffic.forEach((tr) => {
      const sc = 0.28 + tr.z * 0.75;
      ctx.save(); ctx.translate(projX(tr.lane, tr.z), 115 + tr.z * 300); ctx.scale(sc, sc);
      ctx.fillStyle = tr.color; ctx.beginPath(); ctx.roundRect(-20, -28, 40, 46, 8); ctx.fill();
      ctx.fillStyle = '#0f172a'; ctx.fillRect(-15, -18, 30, 14);
      ctx.fillStyle = '#ef4444'; ctx.fillRect(-16, 12, 10, 5); ctx.fillRect(6, 12, 10, 5);
      ctx.restore();
    });

    const drawCar = (c, yPos) => {
      ctx.save(); ctx.translate(c.x, yPos);
      if (c.nitro > 0) {
        ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.moveTo(-10, 24); ctx.lineTo(0, 44); ctx.lineTo(10, 24); ctx.fill();
      }
      ctx.fillStyle = c.color; ctx.beginPath(); ctx.roundRect(-20, -26, 40, 50, 9); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#0f172a'; ctx.fillRect(-15, -14, 30, 16);
      ctx.fillStyle = '#fde047'; ctx.fillRect(-16, -26, 9, 5); ctx.fillRect(7, -26, 9, 5);
      ctx.restore();
    };
    if (this.is2P || !this.isOnline) drawCar(this.cars.at(1), 315);
    drawCar(this.cars.at(0), 368);

    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
