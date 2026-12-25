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
    this.gameEnded = false;
    this.lastSync = 0;

    if (api && api.unlockLevel) {
      for (let lv = 1; lv <= 15; lv++) api.unlockLevel(lv);
    }

    this.logThemes = new Array(
      { name: 'Classic Oak', outer: '#92400e', inner: '#fef3c7', ring: '#fde047' },
      { name: 'Emerald Dragon', outer: '#065f46', inner: '#d1fae5', ring: '#34d399' },
      { name: 'Cyber Neon', outer: '#1e3a8a', inner: '#dbeafe', ring: '#38bdf8' },
      { name: 'Royal Purple', outer: '#581c87', inner: '#f3e8ff', ring: '#c084fc' },
      { name: 'Crimson Boss', outer: '#991b1b', inner: '#fee2e2', ring: '#facc15' }
    );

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
          '<div style="display:flex; justify-content:space-between; font-size:12px; font-weight:800; color:#fde047; margin-bottom:6px;"><span id="knHud">Level 1/15 • 🗡️6</span><span>🍎 আপেল কাটলে +৩০ বোনাস!</span></div>' +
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
  normAng(a) {
    return ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  },
  angDiff(a, b) {
    let d = Math.abs(this.normAng(a) - this.normAng(b));
    return d > Math.PI ? Math.PI * 2 - d : d;
  },
  setupLevel(lvl) {
    const ch = this.canvas ? this.canvas.height : 380;
    this.level = Math.min(15, Math.max(1, lvl));
    this.curTheme = this.logThemes.at((this.level - 1) % this.logThemes.length);
    this.isBoss = this.level % 5 === 0;
    this.rot = 0;
    this.baseSpeed = (0.026 + this.level * 0.0026) * (this.level % 2 === 0 ? -1 : 1);
    this.rotSpeed = this.baseSpeed;
    this.logY = (this.is2P || this.isBot) ? Math.round(ch / 2) : 145;
    this.knivesLeft = (this.is2P || this.isBot) ? 14 : (5 + Math.floor(this.level / 2));
    this.stuck = new Array();
    this.shields = new Array();
    this.apples = new Array();
    this.flying = new Array();
    this.spinTick = 0;
    this.botTick = 0;

    const pre = (this.is2P || this.isBot) ? 2 : (this.level === 1 ? 0 : Math.min(4, Math.floor(this.level / 2)));
    for (let i = 0; i < pre; i++) {
      this.stuck.push({ ang: (Math.PI * 2 * i) / Math.max(1, pre), owner: -1 });
    }
    if (this.level >= 2) {
      this.apples.push({ ang: Math.PI / 2, active: true });
      if (this.level >= 5) this.apples.push({ ang: (3 * Math.PI) / 2, active: true });
    }
    if (!this.is2P && !this.isBot && this.level >= 4) {
      this.shields.push(Math.PI);
    }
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
      this.api.setTurn(`${this.curTheme.name} (${this.level}/15)`, '#991b1b');
      this.api.updateScore(this.scores.at(0), 0, `Score: ${this.scores.at(0)} | 🗡️${this.knivesLeft}`);
      const h = document.getElementById('knHud');
      if (h) h.innerText = (this.isBoss ? '👑 BOSS ' : '') + `Lvl ${this.level}/15 (${this.curTheme.name}) • 🗡️${this.knivesLeft}`;
    }
  },
  throwKnife(slot, fromRemote = false) {
    if (window.isGamePaused || this.gameEnded) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    if (this.flying.some((f) => f.owner === slot)) return;
    if (!this.is2P && !this.isBot && this.knivesLeft <= 0) return;
    const ch = this.canvas ? this.canvas.height : 380;
    SFX.move();
    this.flying.push(slot === 0 ? { y: ch - 46, vy: -19, owner: 0 } : { y: 46, vy: 19, owner: 1 });
    if (!this.is2P && !this.isBot) {
      this.knivesLeft--;
      this.updateHUD();
    }
    if (this.isOnline && !fromRemote) {
      this.api.syncMove({ type: 'throw', slot });
    }
  },
  onRemoteState(st) {
    if (!st || this.gameEnded) return;
    if (st.type === 'win') {
      this.gameEnded = true;
      cancelAnimationFrame(this.raf);
      return this.api.onWin(st.winnerText);
    }
    if (st.type === 'throw') this.throwKnife(st.slot, true);
    else if (st.type === 'sync' && this.mySlot === 1) {
      if (typeof st.rot === 'number') this.rot = st.rot;
      if (typeof st.rotSpeed === 'number') this.rotSpeed = st.rotSpeed;
      if (Array.isArray(st.stuck)) this.stuck = st.stuck;
      if (Array.isArray(st.apples)) this.apples = st.apples;
      if (Array.isArray(st.scores)) this.scores = st.scores;
      this.updateHUD();
    }
  },
  loop() {
    if (!this.canvas || this.gameEnded) return;
    const ch = this.canvas.height;
    const now = performance.now();
    if (!window.isGamePaused) {
      this.rot = this.normAng(this.rot + this.rotSpeed);

      if (this.isBot || (this.isOnline && window.onlineAutoBot)) {
        const botSlot = this.isBot ? 1 : this.mySlot;
        if (++this.botTick % 48 === 0) {
          const baseDir = botSlot === 0 ? 0 : Math.PI;
          const checkAng = this.normAng(baseDir - this.rot);
          const safe = !this.stuck.some((k) => this.angDiff(k.ang, checkAng) < 0.28);
          if (safe || Math.random() < 0.14) this.throwKnife(botSlot, !this.isOnline);
        }
      }

      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        this.spinTick++;
        if (this.level >= 2 && this.spinTick % 90 === 0) {
          this.rotSpeed = this.baseSpeed * (Math.random() > 0.4 ? -1 : 1) * (0.85 + Math.random() * 0.45);
        }

        for (let i = this.flying.length - 1; i >= 0; i--) {
          const fk = this.flying.at(i);
          fk.y += fk.vy;
          if ((fk.owner === 0 && fk.y <= this.logY + 48) || (fk.owner === 1 && fk.y >= this.logY - 48)) {
            this.flying.splice(i, 1);
            // Bottom knife hits local angle 0; Top knife hits local angle PI
            const baseImpactAng = fk.owner === 0 ? 0 : Math.PI;
            const hitAngle = this.normAng(baseImpactAng - this.rot);

            const hitKnife = this.stuck.some((k) => this.angDiff(k.ang, hitAngle) < 0.17);
            const hitShield = this.shields.some((ang) => this.angDiff(ang, hitAngle) < 0.28);

            if (hitKnife || hitShield) {
              SFX.capture();
              Core.spawnParticles(this.particles, 170, fk.owner === 0 ? this.logY + 52 : this.logY - 52, '#ef4444', 20);
              if (!this.is2P && !this.isBot) {
                Core.toast(hitShield ? '🛡️ ঢালে ধাক্কা লেগেছে!' : '💥 ছুরিতে ধাক্কা লেগেছে!');
                this.setupLevel(this.level);
                break;
              }
              this.scores.splice(fk.owner, 1, Math.max(0, this.scores.at(fk.owner) - 10));
              this.updateHUD();
            } else {
              SFX.coin();
              let appleBonus = 0;
              this.apples.forEach((ap) => {
                if (ap.active && this.angDiff(ap.ang, hitAngle) < 0.24) {
                  ap.active = false;
                  appleBonus += 30;
                  Core.toast('🍎 আপেল কাটা হয়েছে! +30 Bonus!');
                }
              });

              this.stuck.push({ ang: hitAngle, owner: fk.owner });
              this.scores.splice(fk.owner, 1, this.scores.at(fk.owner) + 20 + appleBonus);
              Core.spawnParticles(this.particles, 170, fk.owner === 0 ? this.logY + 48 : this.logY - 48, '#fde047', 12);
              this.updateHUD();

              if (!this.is2P && !this.isBot && this.knivesLeft === 0) {
                SFX.goal();
                if (this.level < 15) {
                  if (this.api.unlockLevel) this.api.unlockLevel(this.level + 1);
                  Core.toast(`🎉 ${this.curTheme.name} Cleared!`);
                  this.setupLevel(this.level + 1);
                  break;
                }
                this.gameEnded = true;
                cancelAnimationFrame(this.raf);
                return this.api.onWin('P1 (Knife Master - All 15 Levels!)');
              } else if ((this.is2P || this.isBot) && this.stuck.length >= 14) {
                this.gameEnded = true;
                SFX.win();
                cancelAnimationFrame(this.raf);
                const winTxt = this.scores.at(0) >= this.scores.at(1)
                  ? (this.isBot ? `🔵 আপনি জয়ী! (${this.scores.at(0)} vs ${this.scores.at(1)})` : `🔵 P1 জয়ী! (${this.scores.at(0)} vs ${this.scores.at(1)})`)
                  : (this.isBot ? `🤖 Smart Bot জয়ী! (${this.scores.at(1)} vs ${this.scores.at(0)})` : `🔴 P2 জয়ী! (${this.scores.at(1)} vs ${this.scores.at(0)})`);
                if (this.isOnline) this.api.syncMove({ type: 'win', winnerText: winTxt });
                return this.api.onWin(winTxt);
              }
            }
          }
        }
        if (this.isOnline && now - this.lastSync > 45) {
          this.lastSync = now;
          this.api.syncMove({ type: 'sync', rot: Number(this.rot.toFixed(3)), rotSpeed: this.rotSpeed, stuck: this.stuck, apples: this.apples, scores: this.scores });
        }
      } else {
        for (let i = this.flying.length - 1; i >= 0; i--) {
          const fk = this.flying.at(i);
          fk.y += fk.vy;
          if ((fk.owner === 0 && fk.y <= this.logY + 48) || (fk.owner === 1 && fk.y >= this.logY - 48)) this.flying.splice(i, 1);
        }
      }
    }

    const ctx = this.ctx;
    ctx.save();
    if (this.flipView) { ctx.translate(340, ch); ctx.rotate(Math.PI); }
    ctx.fillStyle = '#04130f'; ctx.fillRect(0, 0, 340, ch);

    // Apples on log
    this.apples.forEach((ap) => {
      if (!ap.active) return;
      ctx.save(); ctx.translate(170, this.logY); ctx.rotate(ap.ang + this.rot);
      ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(0, 56, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#22c55e'; ctx.fillRect(-2, 62, 5, 4);
      ctx.restore();
    });

    // Stuck knives
    this.stuck.forEach((k) => {
      ctx.save(); ctx.translate(170, this.logY); ctx.rotate(k.ang + this.rot);
      ctx.fillStyle = k.owner === 1 ? '#fca5a5' : '#cbd5e1'; ctx.fillRect(-2.5, 45, 5, 32);
      ctx.fillStyle = k.owner === 1 ? '#ef4444' : '#10b981'; ctx.fillRect(-4.5, 70, 9, 10);
      ctx.restore();
    });

    // Shields
    this.shields.forEach((ang) => {
      ctx.save(); ctx.translate(170, this.logY); ctx.rotate(ang + this.rot);
      ctx.fillStyle = '#dc2626'; ctx.fillRect(-15, 45, 30, 10); ctx.restore();
    });

    // Wooden Log
    ctx.save(); ctx.translate(170, this.logY); ctx.rotate(this.rot);
    ctx.fillStyle = this.curTheme.outer;
    ctx.beginPath(); ctx.arc(0, 0, 48, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = this.curTheme.ring; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = this.curTheme.inner; ctx.beginPath(); ctx.arc(0, 0, 33, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    const drawKnife = (y, top, col) => {
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(167.5, top ? y + 11 : y, 5, 30);
      ctx.fillStyle = col; ctx.fillRect(165.5, top ? y : y + 30, 9, 10);
    };
    if (!this.flying.some((f) => f.owner === 0) && (this.is2P || this.isBot || this.knivesLeft > 0)) drawKnife(ch - 52, false, '#10b981');
    if ((this.is2P || this.isBot) && !this.flying.some((f) => f.owner === 1)) drawKnife(10, true, '#ef4444');
    this.flying.forEach((fk) => drawKnife(fk.y, fk.owner === 1, fk.owner === 1 ? '#ef4444' : '#10b981'));
    Core.updateAndDrawParticles(ctx, this.particles);
    ctx.restore();
    if (!this.gameEnded) this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
