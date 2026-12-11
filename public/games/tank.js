window.GameModules = window.GameModules || {};
window.GameModules.tank = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.mySlot = api.mySlot || 0;
    this.level = Math.min(5, Math.max(1, api.startLevel || 1));

    for (let l = 1; l <= 5; l++) {
      this.api.unlockLevel(l);
    }

    api.stage.innerHTML = `<canvas id="tankCanvas" width="350" height="360" style="width:100%; max-width:375px; height:auto; border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    if (api.mode === 'offline_p2') {
      api.controls.innerHTML =
        '<div style="display:grid; grid-template-columns:1fr 10px 1fr; gap:6px; align-items:center;">' +
          '<div style="background:rgba(30,58,138,0.45); border:1.5px solid #38bdf8; border-radius:12px; padding:6px;">' +
            '<div style="font-size:10.5px; font-weight:900; color:#7dd3fc; margin-bottom:4px;">🔵 P1 • <span id="tkAng0">60°</span> / <span id="tkPwr0">65%</span></div>' +
            '<input type="range" min="15" max="85" value="60" oninput="GameModules.tank.setAim(0,this.value,null)" style="width:100%; margin-bottom:4px;">' +
            '<input type="range" min="30" max="100" value="65" oninput="GameModules.tank.setAim(0,null,this.value)" style="width:100%; margin-bottom:6px;">' +
            '<button class="fire-btn" style="width:100%; height:40px; border-radius:10px; font-size:13px;" onclick="GameModules.tank.fire(0)">🚀 P1 FIRE</button>' +
          '</div>' +
          '<div style="width:2px; height:102px; background:#f59e0b; margin:0 auto;"></div>' +
          '<div style="background:rgba(127,29,29,0.45); border:1.5px solid #f43f5e; border-radius:12px; padding:6px;">' +
            '<div style="font-size:10.5px; font-weight:900; color:#fda4af; margin-bottom:4px;">🔴 P2 • <span id="tkAng1">60°</span> / <span id="tkPwr1">65%</span></div>' +
            '<input type="range" min="15" max="85" value="60" oninput="GameModules.tank.setAim(1,this.value,null)" style="width:100%; margin-bottom:4px;">' +
            '<input type="range" min="30" max="100" value="65" oninput="GameModules.tank.setAim(1,null,this.value)" style="width:100%; margin-bottom:6px;">' +
            '<button class="fire-btn" style="width:100%; height:40px; border-radius:10px; font-size:13px;" onclick="GameModules.tank.fire(1)">🔥 P2 FIRE</button>' +
          '</div>' +
        '</div>';
    } else {
      const slot = this.isOnline ? this.mySlot : 0;
      api.controls.innerHTML =
        '<div style="padding:2px 4px;">' +
          '<div style="display:flex; justify-content:space-between; font-size:12px; font-weight:800; color:#fde047; margin-bottom:5px;">' +
            `<span>📐 Angle: <b id="tkAng${slot}">60°</b></span>` +
            `<span>💥 Power: <b id="tkPwr${slot}">65%</b></span>` +
          '</div>' +
          `<input type="range" min="15" max="85" value="60" oninput="GameModules.tank.setAim(${slot},this.value,null)" style="width:100%; margin-bottom:7px;">` +
          `<input type="range" min="30" max="100" value="65" oninput="GameModules.tank.setAim(${slot},null,this.value)" style="width:100%; margin-bottom:8px;">` +
          `<button class="fire-btn" style="width:100%; height:48px; border-radius:14px; font-size:15px;" onclick="GameModules.tank.fire(${slot})">🚀 FIRE CANNON</button>` +
        '</div>';
    }

    this.canvas = document.getElementById('tankCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.setupLevel(this.level);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupLevel(lvl) {
    this.level = Math.min(5, Math.max(1, lvl));
    this.turn = 0;
    this.shell = null;
    this.levelDone = false;
    this.wind = this.isOnline ? 0.015 : ((this.level - 1) * 0.015 * (Math.random() < 0.5 ? -1 : 1));
    const wallHeights = new Array(85, 115, 145, 175, 200);
    const hIdx = this.isOnline ? 1 : (this.level - 1);
    this.wall = { x: 166, y: 315 - wallHeights.at(hIdx), w: 18, h: wallHeights.at(hIdx) };
    this.tanks = new Array(
      { x: 54, y: 300, hp: 100, ang: 60, pwr: 65, col: '#38bdf8' },
      { x: 296, y: 300, hp: 100, ang: 60, pwr: 65, col: '#f43f5e' }
    );
    this.updateHUD();
  },
  setAim(slot, ang, pwr) {
    if (window.isGamePaused) return;
    if (this.isOnline && slot !== this.mySlot) return;
    const t = this.tanks.at(slot);
    if (!t) return;
    if (ang !== null) {
      t.ang = Number(ang);
      const el = document.getElementById('tkAng' + slot);
      if (el) el.innerText = t.ang + '°';
    }
    if (pwr !== null) {
      t.pwr = Number(pwr);
      const el = document.getElementById('tkPwr' + slot);
      if (el) el.innerText = t.pwr + '%';
    }
  },
  updateHUD() {
    const t0 = this.tanks.at(0), t1 = this.tanks.at(1);
    this.api.updateScore(t0.hp, t1.hp, `P1 HP: ${t0.hp}% | P2 HP: ${t1.hp}%`);
    if (this.isOnline) {
      const sideTxt = this.mySlot === 0 ? 'Your Turn (Left 🔵)' : 'Your Turn (Right 🔴)';
      this.api.setTurn(this.turn === this.mySlot ? sideTxt : 'Opponent Turn...', this.turn === 0 ? '#0284c7' : '#dc2626');
    } else if (this.is2P) {
      this.api.setTurn(this.turn === 0 ? '🔵 P1 Aim & Fire' : '🔴 P2 Aim & Fire', this.turn === 0 ? '#0284c7' : '#dc2626');
    } else {
      this.api.setTurn(`Arena ${this.level}/5 • ${this.turn === 0 ? 'Your Turn' : 'Bot Turn'}`, this.turn === 0 ? '#059669' : '#dc2626');
    }
  },
  fire(slot, fromRemote = false) {
    if (window.isGamePaused || this.shell || this.levelDone) return;
    if (slot !== this.turn) {
      if (!fromRemote) Core.toast(this.turn === 0 ? '⏳ এখন P1-এর চাল!' : '⏳ এখন P2-এর চাল!');
      return;
    }
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;

    const tk = this.tanks.at(slot);
    SFX.move();
    const rad = (tk.ang * Math.PI) / 180;
    const speed = tk.pwr * 0.145;
    const dir = slot === 0 ? 1 : -1;
    this.shell = {
      x: tk.x + dir * 20,
      y: tk.y - 10,
      vx: Math.cos(rad) * speed * dir,
      vy: -Math.sin(rad) * speed,
      owner: slot
    };
    if (this.isOnline && !fromRemote) {
      this.api.syncMove({ type: 'fire', slot, ang: tk.ang, pwr: tk.pwr, wind: this.wind });
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'fire') {
      if (typeof st.wind === 'number') this.wind = st.wind;
      const tk = this.tanks.at(st.slot);
      tk.ang = st.ang;
      tk.pwr = st.pwr;
      this.fire(st.slot, true);
    }
  },
  nextTurn() {
    if (this.levelDone) return;
    this.turn = 1 - this.turn;
    if (this.isOnline && this.mySlot === 0) {
      this.wind = Number(((Math.random() - 0.5) * 0.08).toFixed(3));
    }
    this.updateHUD();
    if (!this.is2P && this.turn === 1) {
      setTimeout(() => {
        if (this.levelDone || window.isGamePaused) return;
        const bot = this.tanks.at(1);
        bot.ang = 54 + Math.floor(Math.random() * 18);
        bot.pwr = 62 + Math.floor(Math.random() * 18);
        this.fire(1, true);
      }, 650);
    } else if (this.isOnline && window.onlineAutoBot && this.turn === this.mySlot) {
      setTimeout(() => {
        if (this.levelDone || window.isGamePaused) return;
        const me = this.tanks.at(this.mySlot);
        me.ang = 55 + Math.floor(Math.random() * 16);
        me.pwr = 64 + Math.floor(Math.random() * 16);
        this.fire(this.mySlot, false);
      }, 650);
    }
  },

  loop() {
    if (!this.canvas) return;
    if (!window.isGamePaused && this.shell) {
      const s = this.shell;
      s.x += s.vx;
      s.y += s.vy;
      s.vx += this.wind;
      s.vy += 0.16;

      const hitWall = s.x > this.wall.x && s.x < this.wall.x + this.wall.w && s.y > this.wall.y && s.y < 315;
      const hitGround = s.y >= 315 || s.x < 0 || s.x > 350;
      const targetSlot = 1 - s.owner;
      const target = this.tanks.at(targetSlot);
      const hitTank = Math.abs(s.x - target.x) < 24 && Math.abs(s.y - target.y) < 18;

      if (hitTank) {
        SFX.capture();
        Core.spawnParticles(this.particles, target.x, target.y, '#fde047', 26);
        this.shell = null;
        target.hp = Math.max(0, target.hp - 35);
        this.updateHUD();

        if (target.hp <= 0) {
          this.levelDone = true;
          SFX.goal();
          if (this.isOnline) {
            Core.toast(s.owner === 0 ? '🔵 P1 রাউন্ড জিতেছে! নতুন রাউন্ড...' : '🔴 P2 রাউন্ড জিতেছে! নতুন রাউন্ড...');
            setTimeout(() => { this.setupLevel(this.level); }, 1100);
          } else if (this.is2P) {
            cancelAnimationFrame(this.raf);
            return this.api.onWin(s.owner === 0 ? '🔵 P1 (Tank Commander!)' : '🔴 P2 (Tank Commander!)');
          } else if (s.owner === 0) {
            if (this.level < 5) {
              const nextLvl = this.level + 1;
              this.api.unlockLevel(nextLvl);
              Core.toast(`🎉 Arena ${this.level} Cleared! শুরু হচ্ছে Arena ${nextLvl}...`);
              setTimeout(() => { this.setupLevel(nextLvl); }, 900);
            } else {
              cancelAnimationFrame(this.raf);
              return this.api.onWin('🔵 P1 (Tank Battle Champion - 5 Arenas!)');
            }
          } else {
            Core.toast('💥 আপনার ট্যাংক ধ্বংস হয়েছে! আবার চেষ্টা করুন');
            setTimeout(() => { this.setupLevel(this.level); }, 900);
          }
        } else {
          this.nextTurn();
        }
      } else if (hitWall || hitGround) {
        SFX.click();
        Core.spawnParticles(this.particles, s.x, Math.min(315, s.y), '#94a3b8', 12);
        this.shell = null;
        this.nextTurn();
      }
    }
    const ctx = this.ctx;
    ctx.fillStyle = '#091a14';
    ctx.fillRect(0, 0, 350, 360);

    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    const windTxt = this.wind === 0 ? '🍃 Wind: Calm' : (this.wind > 0 ? `💨 Wind: ➡️ +${Math.round(this.wind * 100)}` : `💨 Wind: ⬅️ ${Math.round(this.wind * 100)}`);
    ctx.fillText(windTxt, 175, 22);

    ctx.fillStyle = '#64748b';
    ctx.fillRect(this.wall.x, this.wall.y, this.wall.w, this.wall.h);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(this.wall.x, this.wall.y, this.wall.w, this.wall.h);

    ctx.fillStyle = '#15803d';
    ctx.fillRect(0, 315, 350, 45);

    this.tanks.forEach((t, idx) => {
      const dir = idx === 0 ? 1 : -1;
      const rad = (t.ang * Math.PI) / 180;
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(Math.cos(rad) * 24 * dir, -4 - Math.sin(rad) * 24);
      ctx.stroke();

      ctx.fillStyle = t.col;
      ctx.beginPath();
      ctx.roundRect(-20, -6, 40, 20, 6);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-20, -20, 40, 5);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(-20, -20, (t.hp / 100) * 40, 5);
      ctx.restore();
    });

    if (this.shell) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(this.shell.x, this.shell.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
