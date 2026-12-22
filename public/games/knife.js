window.GameModules = window.GameModules || {};
window.GameModules.knife = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.isBot = api.mode === 'offline_bot';
    this.mySlot = api.mySlot || 0;
    this.flipView = this.isOnline && this.mySlot === 1;
    this.scores = new Array(0, 0);
    this.lastSync = 0;

    if (api.mode === 'offline_p2') {
      api.controls.innerHTML = '';
      api.stage.innerHTML =
        '<div style="width:100%; max-width:360px; margin:0 auto; display:flex; flex-direction:column; gap:8px; align-items:center;">' +
          '<button class="btn-royal" style="width:100%; height:54px; border:2px solid #fde047; border-radius:14px; font-size:16px; font-weight:900; color:#fff; transform:rotate(180deg);" onpointerdown="GameModules.knife.throwKnife(1)">🔴 P2 • THROW KNIFE 🗡️</button>' +
          '<canvas id="kn2pCanvas" width="340" height="350" style="width:100%; max-width:340px; height:auto; border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>' +
          '<button class="btn-emerald" style="width:100%; height:54px; border:2px solid #fde047; border-radius:14px; font-size:16px; font-weight:900; color:#fff; margin-bottom:14px;" onpointerdown="GameModules.knife.throwKnife(0)">🔵 P1 • THROW KNIFE 🗡️</button>' +
        '</div>';
    } else if (this.isOnline) {
      api.stage.innerHTML = `<canvas id="kn2pCanvas" width="340" height="380" style="width:100%; max-width:350px; height:auto; border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
      const cls = this.mySlot === 0 ? 'btn-emerald' : 'btn-royal';
      const lbl = this.mySlot === 0 ? '🔵 P1 (You) • THROW KNIFE 🗡️' : '🔴 P2 (You) • THROW KNIFE 🗡️';
      api.controls.innerHTML = `<div style="padding-bottom:24px;"><button class="${cls}" style="width:100%; height:56px; border:none; border-radius:14px; font-size:16px; font-weight:900; color:#fff;" onpointerdown="GameModules.knife.throwKnife(${this.mySlot})">${lbl}</button></div>`;
    } else {
      api.stage.innerHTML = `<canvas id="kn2pCanvas" width="340" height="380" style="width:100%; max-width:350px; height:auto; border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
      api.controls.innerHTML =
        '<div style="padding-bottom:24px;">' +
          '<div style="display:flex; justify-content:space-between; font-size:12px; font-weight:800; color:#fde047; margin-bottom:6px;"><span id="knHud">Level 1/15 • 🗡️6</span><span>⚠️ ছুরি এড়িয়ে মারুন!</span></div>' +
          '<button class="full-btn btn-gold" style="margin:0; padding:14px; font-size:16px;" onpointerdown="GameModules.knife.throwKnife(0)">🗡️ THROW KNIFE</button>' +
        '</div>';
    }

    this.canvas = document.getElementById('kn2pCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();
    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (api.mode === 'offline_p2') {
        const r = this.canvas.getBoundingClientRect();
        const y = (e.clientY - r.top) * (this.canvas.height / r.height);
        this.throwKnife(y < this.canvas.height / 2 ? 1 : 0);
      } else this.throwKnife(this.isOnline ? this.mySlot : 0);
    });
    this.setupLevel(api.startLevel || 1);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupLevel(lvl) {
    const ch = this.canvas ? this.canvas.height : 380;
    this.level = Math.min(15, Math.max(1, lvl));
    this.isBoss = this.level % 5 === 0;
    this.rot = 0;
    this.baseSpeed = (0.028 + this.level * 0.003) * (this.level % 2 === 0 ? -1 : 1);
    this.rotSpeed = this.baseSpeed;
    this.logY = (this.is2P || this.isBot) ? Math.round(ch / 2) : 140;
    this.knivesLeft = (this.is2P || this.isBot) ? 14 : (5 + Math.floor(this.level / 2));
    this.stuck = new Array();
    this.shields = new Array();
    this.flying = new Array();
    this.spinTick = 0;
    this.botTick = 0;
    const pre = (this.is2P || this.isBot) ? 2 : (this.level === 1 ? 0 : Math.min(5, Math.floor(this.level / 2)));
    for (let i = 0; i < pre; i++) this.stuck.push({ ang: (Math.PI * 2 * i) / Math.max(1, pre), owner: -1 });
    if (!this.is2P && !this.isBot && this.level >= 3) this.shields.push(Math.PI / 3);
    this.updateHUD();
  },
  updateHUD() {
    if (this.isOnline) {
      this.api.setTurn(this.mySlot === 0 ? 'Online (🔵 P1)' : 'Online (🔴 P2)', '#991b1b');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else if (this.is2P || this.isBot) {
      this.api.setTurn(this.isBot ? 'You (Bottom) vs Bot (Top)' : 'Face-to-Face 2P Battle', '#991b1b');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 P1: ${this.scores.at(0)} | 🔴 P2: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`Lvl ${this.level}/15`, '#991b1b');
      this.api.updateScore(this.scores.at(0), 0, `Score: ${this.scores.at(0)} | 🗡️${this.knivesLeft}`);
      const h = document.getElementById('knHud');
      if (h) h.innerText = (this.isBoss ? '👑 BOSS ' : '') + `Level ${this.level}/15 • 🗡️${this.knivesLeft}`;
    }
  },
  throwKnife(slot, fromRemote = false) {
    if (window.isGamePaused) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    if (this.flying.some((f) => f.owner === slot)) return;
    if (!this.is2P && !this.isBot && this.knivesLeft <= 0) return;
    const ch = this.canvas ? this.canvas.height : 380;
    SFX.move();
    this.flying.push(slot === 0 ? { y: ch - 46, vy: -18, owner: 0 } : { y: 46, vy: 18, owner: 1 });
    if (!this.is2P && !this.isBot) { this.knivesLeft--; this.updateHUD(); }
    if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'throw', slot });
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'throw') this.throwKnife(st.slot, true);
    else if (st.type === 'sync' && this.mySlot === 1) {
      if (typeof st.rot === 'number') this.rot = st.rot;
      if (typeof st.rotSpeed === 'number') this.rotSpeed = st.rotSpeed;
      if (Array.isArray(st.stuck)) this.stuck = st.stuck;
      if (Array.isArray(st.scores)) this.scores = st.scores;
      this.updateHUD();
    }
  },
  loop() {
    if (!this.canvas) return;
    const ch = this.canvas.height;
    const now = performance.now();
    if (!window.isGamePaused) {
      this.rot = (this.rot + this.rotSpeed + Math.PI * 4) % (Math.PI * 2);

      if (this.isBot || (this.isOnline && window.onlineAutoBot)) {
        const botSlot = this.isBot ? 1 : this.mySlot;
        if (++this.botTick % 45 === 0) {
          const checkAng = ((botSlot === 0 ? Math.PI / 2 : 3 * Math.PI / 2) - this.rot + Math.PI * 4) % (Math.PI * 2);
          const safe = !this.stuck.some((k) => Math.abs(((k.ang - checkAng + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.35);
          if (safe) this.throwKnife(botSlot, !this.isOnline);
        }
      }

      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        this.spinTick++;
        if (this.spinTick % 80 === 0) this.rotSpeed = this.baseSpeed * (Math.random() > 0.45 ? -1 : 1) * (0.85 + Math.random() * 0.6);

        for (let i = this.flying.length - 1; i >= 0; i--) {
          const fk = this.flying.at(i);
          fk.y += fk.vy;
          if ((fk.owner === 0 && fk.y <= this.logY + 50) || (fk.owner === 1 && fk.y >= this.logY - 50)) {
            this.flying.splice(i, 1);
            const hitAngle = ((fk.owner === 0 ? Math.PI / 2 : 3 * Math.PI / 2) - this.rot + Math.PI * 4) % (Math.PI * 2);
            const hitKnife = this.stuck.some((k) => Math.abs(((k.ang - hitAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.22);
            const hitShield = this.shields.some((ang) => Math.abs(((ang - hitAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.32);
            if (hitKnife || hitShield) {
              SFX.capture();
              Core.spawnParticles(this.particles, 170, fk.owner === 0 ? this.logY + 52 : this.logY - 52, '#ef4444', 20);
              if (!this.is2P && !this.isBot) { Core.toast('💥 ছুরিতে ধাক্কা লেগেছে!'); this.setupLevel(this.level); break; }
              this.scores.splice(fk.owner, 1, Math.max(0, this.scores.at(fk.owner) - 10));
              this.updateHUD();
            } else {
              SFX.coin();
              this.stuck.push({ ang: hitAngle, owner: fk.owner });
              this.scores.splice(fk.owner, 1, this.scores.at(fk.owner) + 20);
              Core.spawnParticles(this.particles, 170, fk.owner === 0 ? this.logY + 50 : this.logY - 50, '#fde047', 12);
              this.updateHUD();
              if (!this.is2P && !this.isBot && this.knivesLeft === 0) {
                SFX.goal();
                if (this.level < 15) { this.api.unlockLevel(this.level + 1); Core.toast(`🎉 Level ${this.level} Cleared!`); this.setupLevel(this.level + 1); break; }
                cancelAnimationFrame(this.raf);
                return this.api.onWin('P1 (Knife Master - 15 Levels!)');
              } else if ((this.is2P || this.isBot) && this.stuck.length >= 14) {
                SFX.goal();
                if (this.isOnline) { Core.toast('🪵 নতুন রাউন্ড...'); this.setupLevel(3); }
                else { cancelAnimationFrame(this.raf); return this.api.onWin(this.scores.at(0) >= this.scores.at(1) ? (this.isBot ? 'You (Knife Master!)' : '🔵 P1 (Bottom Winner!)') : (this.isBot ? 'Bot AI' : '🔴 P2 (Top Winner!)')); }
              }
            }
          }
        }
        if (this.isOnline && now - this.lastSync > 45) {
          this.lastSync = now;
          this.api.syncMove({ type: 'sync', rot: Number(this.rot.toFixed(3)), rotSpeed: this.rotSpeed, stuck: this.stuck, scores: this.scores });
        }
      } else {
        for (let i = this.flying.length - 1; i >= 0; i--) {
          const fk = this.flying.at(i);
          fk.y += fk.vy;
          if ((fk.owner === 0 && fk.y <= this.logY + 50) || (fk.owner === 1 && fk.y >= this.logY - 50)) this.flying.splice(i, 1);
        }
      }
    }
    const ctx = this.ctx;
    ctx.save();
    if (this.flipView) { ctx.translate(340, ch); ctx.rotate(Math.PI); }
    ctx.fillStyle = '#04130f'; ctx.fillRect(0, 0, 340, ch);
    this.stuck.forEach((k) => {
      ctx.save(); ctx.translate(170, this.logY); ctx.rotate(k.ang + this.rot);
      ctx.fillStyle = k.owner === 1 ? '#fca5a5' : '#cbd5e1'; ctx.fillRect(-3, 45, 6, 34);
      ctx.fillStyle = k.owner === 1 ? '#ef4444' : '#10b981'; ctx.fillRect(-5, 72, 10, 11);
      ctx.restore();
    });
    this.shields.forEach((ang) => {
      ctx.save(); ctx.translate(170, this.logY); ctx.rotate(ang + this.rot);
      ctx.fillStyle = '#dc2626'; ctx.fillRect(-16, 45, 32, 11); ctx.restore();
    });
    ctx.save(); ctx.translate(170, this.logY); ctx.rotate(this.rot);
    ctx.fillStyle = this.isBoss ? '#991b1b' : '#92400e';
    ctx.beginPath(); ctx.arc(0, 0, 48, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(0, 0, 33, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    const drawKnife = (y, top, col) => {
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(167, top ? y + 12 : y, 6, 30);
      ctx.fillStyle = col; ctx.fillRect(165, top ? y : y + 30, 10, 11);
    };
    if (!this.flying.some((f) => f.owner === 0) && (this.is2P || this.isBot || this.knivesLeft > 0)) drawKnife(ch - 52, false, '#10b981');
    if ((this.is2P || this.isBot) && !this.flying.some((f) => f.owner === 1)) drawKnife(10, true, '#ef4444');
    this.flying.forEach((fk) => drawKnife(fk.y, fk.owner === 1, fk.owner === 1 ? '#ef4444' : '#10b981'));
    Core.updateAndDrawParticles(ctx, this.particles);
    ctx.restore();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
