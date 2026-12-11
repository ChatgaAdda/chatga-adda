window.GameModules = window.GameModules || {};
window.GameModules.sumo = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.isOffline2P = api.mode === 'offline_p2';
    this.mySlot = api.mySlot || 0;
    api.controls.innerHTML = '';

    if (this.isOffline2P) {
      api.stage.innerHTML =
        '<div style="width:100%; max-width:366px; margin:0 auto;">' +
          '<canvas id="archerCanvas" width="350" height="255" style="width:100%; display:block; border:3px solid #f59e0b; border-radius:16px;"></canvas>' +
          '<div style="display:grid; grid-template-columns:1fr 8px 1fr; gap:6px; align-items:center; margin-top:8px;">' +
            '<div id="arcBox0" style="background:rgba(6,78,59,0.92); border:2px solid #10b981; border-radius:12px; padding:7px;">' +
              '<div style="font-size:11px; font-weight:900; color:#86efac; margin-bottom:4px;">🟢 P1 • <span id="arcAngVal0">45</span>° / <span id="arcPwrVal0">65</span>%</div>' +
              '<input id="arcAng0" type="range" min="15" max="80" value="45" oninput="GameModules.sumo.updateAim2P(0)" style="width:100%; accent-color:#fde047; margin-bottom:4px;">' +
              '<input id="arcPwr0" type="range" min="30" max="100" value="65" oninput="GameModules.sumo.updateAim2P(0)" style="width:100%; accent-color:#10b981; margin-bottom:6px;">' +
              '<button class="btn-emerald" style="width:100%; height:40px; border:none; border-radius:10px; font-size:13px; font-weight:900; color:#fff;" onclick="GameModules.sumo.shootSlot(0)">🏹 P1 FIRE</button>' +
            '</div>' +
            '<div style="width:2px; height:105px; background:#f59e0b; margin:0 auto;"></div>' +
            '<div id="arcBox1" style="background:rgba(127,29,29,0.92); border:2px solid #ef4444; border-radius:12px; padding:7px;">' +
              '<div style="font-size:11px; font-weight:900; color:#fca5a5; margin-bottom:4px;">🔴 P2 • <span id="arcAngVal1">45</span>° / <span id="arcPwrVal1">65</span>%</div>' +
              '<input id="arcAng1" type="range" min="15" max="80" value="45" oninput="GameModules.sumo.updateAim2P(1)" style="width:100%; accent-color:#fde047; margin-bottom:4px;">' +
              '<input id="arcPwr1" type="range" min="30" max="100" value="65" oninput="GameModules.sumo.updateAim2P(1)" style="width:100%; accent-color:#ef4444; margin-bottom:6px;">' +
              '<button class="btn-royal" style="width:100%; height:40px; border:none; border-radius:10px; font-size:13px; font-weight:900; color:#fff;" onclick="GameModules.sumo.shootSlot(1)">🏹 P2 FIRE</button>' +
            '</div>' +
          '</div>' +
        '</div>';
    } else {
      api.stage.innerHTML =
        '<div style="width:100%; max-width:356px; margin:0 auto;">' +
          '<canvas id="archerCanvas" width="350" height="275" style="width:100%; display:block; border:3px solid #f59e0b; border-radius:16px;"></canvas>' +
          '<div id="arcCtrlBox" style="background:rgba(15,23,42,0.94); border:1.5px solid #f59e0b; border-radius:14px; padding:10px; margin-top:8px;">' +
            '<div style="display:flex; justify-content:space-between; font-size:12px; font-weight:900; color:#fde047; margin-bottom:6px;">' +
              '<span id="arcTurnTxt">🟢 P1-এর তীর ছোড়ার পালা</span>' +
              '<span id="arcWindTxt">🍃 বাতাস: 0</span>' +
            '</div>' +
            '<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:8px;">' +
              '<div>' +
                '<div style="font-size:11px; color:#86efac; font-weight:800;">🎯 Angle: <span id="arcAngVal">45</span>°</div>' +
                '<input id="arcAng" type="range" min="15" max="80" value="45" oninput="GameModules.sumo.updateAim()" style="width:100%; accent-color:#fde047;">' +
              '</div>' +
              '<div>' +
                '<div style="font-size:11px; color:#fca5a5; font-weight:800;">💪 Power: <span id="arcPwrVal">65</span>%</div>' +
                '<input id="arcPwr" type="range" min="30" max="100" value="65" oninput="GameModules.sumo.updateAim()" style="width:100%; accent-color:#ef4444;">' +
              '</div>' +
            '</div>' +
            '<button id="arcFireBtn" class="full-btn btn-gold" style="margin-bottom:0; padding:12px; font-size:15px;" onclick="GameModules.sumo.shoot()">🏹 তীর ছুড়ুন (FIRE ARROW)</button>' +
          '</div>' +
        '</div>';
    }
    this.canvas = document.getElementById('archerCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.hp = new Array(100, 100);
    this.roundWins = new Array(0, 0);
    this.turn = 0;
    this.wind = 0;
    this.arrow = null;
    this.particles = new Array();
    this.p1 = { x: 48, y: 215, ang: 45, pwr: 65 };
    this.p2 = { x: 302, y: 215, ang: 45, pwr: 65 };
    this.nextTurnSetup(0);
  },
  updateAim2P(slot) {
    const ang = Number(document.getElementById('arcAng' + slot).value);
    const pwr = Number(document.getElementById('arcPwr' + slot).value);
    document.getElementById('arcAngVal' + slot).innerText = ang;
    document.getElementById('arcPwrVal' + slot).innerText = pwr;
    if (slot === 0) { this.p1.ang = ang; this.p1.pwr = pwr; }
    else { this.p2.ang = ang; this.p2.pwr = pwr; }
    this.draw();
  },
  updateAim() {
    if (this.isOnline && this.turn !== this.mySlot) return;
    const ang = Number(document.getElementById('arcAng').value);
    const pwr = Number(document.getElementById('arcPwr').value);
    document.getElementById('arcAngVal').innerText = ang;
    document.getElementById('arcPwrVal').innerText = pwr;
    if (this.turn === 0) { this.p1.ang = ang; this.p1.pwr = pwr; }
    else { this.p2.ang = ang; this.p2.pwr = pwr; }
    this.draw();
  },
  nextTurnSetup(who) {
    this.turn = who;
    this.wind = Number(((Math.random() - 0.5) * 0.16).toFixed(3));
    this.applyTurnUI();
    if (this.isOnline) {
      this.api.syncMove({ type: 'turn', turn: this.turn, wind: this.wind, hp: this.hp, roundWins: this.roundWins });
    }
    if (this.api.mode === 'offline_bot' && who === 1) {
      setTimeout(() => this.botShoot(), 850);
    } else if (this.isOnline && window.onlineAutoBot && who === this.mySlot) {
      setTimeout(() => this.botShoot(), 850);
    }
  },
  applyTurnUI() {
    const windDir = this.wind > 0 ? '➡️ +' + Math.round(this.wind * 100) : '⬅️ ' + Math.round(this.wind * 100);
    const wEl = document.getElementById('arcWindTxt');
    if (wEl) wEl.innerText = '🍃 বাতাস: ' + windDir;

    if (this.isOffline2P) {
      const b0 = document.getElementById('arcBox0');
      const b1 = document.getElementById('arcBox1');
      if (b0) { b0.style.opacity = this.turn === 0 ? '1' : '0.45'; b0.style.pointerEvents = this.turn === 0 ? 'auto' : 'none'; }
      if (b1) { b1.style.opacity = this.turn === 1 ? '1' : '0.45'; b1.style.pointerEvents = this.turn === 1 ? 'auto' : 'none'; }
    } else {
      const isMyTurn = !this.isOnline || this.turn === this.mySlot;
      const ctrlBox = document.getElementById('arcCtrlBox');
      if (ctrlBox) {
        ctrlBox.style.opacity = isMyTurn ? '1' : '0.45';
        ctrlBox.style.pointerEvents = isMyTurn ? 'auto' : 'none';
      }
      const tEl = document.getElementById('arcTurnTxt');
      if (tEl) {
        if (this.isOnline) {
          tEl.innerText = isMyTurn
            ? (this.mySlot === 0 ? '🟢 আপনার পালা (বাম পাশ)' : '🔴 আপনার পালা (ডান পাশ)')
            : '⏳ প্রতিপক্ষ নিশানা ঠিক করছে...';
        } else {
          tEl.innerText = this.turn === 0 ? '🟢 P1 (রাউজান)-এর পালা' : '🔴 P2 (রাঙ্গুনিয়া)-এর পালা';
        }
      }
      const cur = this.turn === 0 ? this.p1 : this.p2;
      const aIn = document.getElementById('arcAng');
      const pIn = document.getElementById('arcPwr');
      if (aIn) aIn.value = cur.ang;
      if (pIn) pIn.value = cur.pwr;
      const aV = document.getElementById('arcAngVal');
      const pV = document.getElementById('arcPwrVal');
      if (aV) aV.innerText = cur.ang;
      if (pV) pV.innerText = cur.pwr;
    }

    this.api.setTurn(this.turn === 0 ? 'Turn: P1' : 'Turn: P2', this.turn === 0 ? '#15803d' : '#dc2626');
    if (this.api.updateScore) {
      if (this.isOnline) {
        this.api.updateScore(
          this.roundWins.at(0),
          this.roundWins.at(1),
          'P1: ' + this.roundWins.at(0) + ' (' + this.hp.at(0) + '%) | P2: ' + this.roundWins.at(1) + ' (' + this.hp.at(1) + '%)'
        );
      } else {
        this.api.updateScore(this.hp.at(0), this.hp.at(1), 'HP P1: ' + this.hp.at(0) + ' | P2: ' + this.hp.at(1));
      }
    }
    this.draw();
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'turn') {
      this.turn = st.turn;
      this.wind = st.wind;
      if (Array.isArray(st.hp)) this.hp = st.hp;
      if (Array.isArray(st.roundWins)) this.roundWins = st.roundWins;
      this.applyTurnUI();
    } else if (st.type === 'fire') {
      if (st.who === 0) { this.p1.ang = st.ang; this.p1.pwr = st.pwr; }
      else { this.p2.ang = st.ang; this.p2.pwr = st.pwr; }
      this.wind = st.wind;
      this.launchArrow(st.who, true);
    }
  },
  botShoot() {
    const botSlot = this.isOnline ? this.mySlot : 1;
    if (this.turn !== botSlot || this.arrow || window.isGamePaused) return;
    const shooter = botSlot === 0 ? this.p1 : this.p2;
    const windComp = Math.round(this.wind * 80);
    shooter.ang = Math.max(25, Math.min(70, 44 + (botSlot === 1 ? windComp : -windComp) + Math.floor((Math.random() - 0.5) * 10)));
    shooter.pwr = 64 + Math.floor((Math.random() - 0.5) * 12);
    this.launchArrow(botSlot, false);
  },
  shootSlot(slot) {
    if (this.arrow || window.isGamePaused || this.turn !== slot) return;
    this.launchArrow(slot, false);
  },
  shoot() {
    if (this.arrow || window.isGamePaused) return;
    if (this.api.mode === 'offline_bot' && this.turn === 1) return;
    if (this.isOnline && this.turn !== this.mySlot) return;
    this.launchArrow(this.turn, false);
  },
  launchArrow(who, isRemote) {
    SFX.move();
    const shooter = who === 0 ? this.p1 : this.p2;
    if (this.isOnline && !isRemote) {
      this.api.syncMove({ type: 'fire', who, ang: shooter.ang, pwr: shooter.pwr, wind: this.wind });
    }
    const rad = (shooter.ang * Math.PI) / 180;
    const speed = shooter.pwr * 0.145;
    const dir = who === 0 ? 1 : -1;
    this.arrow = {
      x: shooter.x + dir * 16,
      y: shooter.y - 18,
      vx: Math.cos(rad) * speed * dir,
      vy: -Math.sin(rad) * speed,
      owner: who
    };
    this.animateArrow();
  },
  animateArrow() {
    if (!this.arrow) return;
    if (!window.isGamePaused) {
      const a = this.arrow;
      a.vx += this.wind;
      a.vy += 0.24;
      a.x += a.vx;
      a.y += a.vy;
      const target = a.owner === 0 ? this.p2 : this.p1;
      const distHead = Math.hypot(a.x - target.x, a.y - (target.y - 26));
      const distBody = Math.hypot(a.x - target.x, a.y - (target.y - 8));
      if (distHead < 14 || distBody < 18) {
        const dmg = distHead < 14 ? 45 : 28;
        const opp = 1 - a.owner;
        this.hp.splice(opp, 1, Math.max(0, this.hp.at(opp) - dmg));
        SFX.capture();
        Core.spawnParticles(this.particles, a.x, a.y, distHead < 14 ? '#fde047' : '#ef4444', 24);
        Core.toast(distHead < 14 ? '🎯 HEADSHOT! -' + dmg + ' HP!' : '💥 তীর লেগেছে! -' + dmg + ' HP!');
        this.arrow = null;
        this.draw();
        if (this.hp.at(opp) <= 0) {
          if (this.isOnline) {
            this.roundWins.splice(a.owner, 1, this.roundWins.at(a.owner) + 1);
            SFX.goal();
            Core.toast(a.owner === 0 ? '🟢 P1 এই রাউন্ড জিতল! +১ পয়েন্ট' : '🔴 P2 এই রাউন্ড জিতল! +১ পয়েন্ট');
            this.hp = new Array(100, 100);
            this.applyTurnUI();
            return setTimeout(() => {
              if (a.owner === this.mySlot) this.nextTurnSetup(opp);
            }, 700);
          } else {
            if (this.api.updateScore) {
              this.api.updateScore(this.hp.at(0), this.hp.at(1), 'HP P1: ' + this.hp.at(0) + ' | P2: ' + this.hp.at(1));
            }
            const winTxt = a.owner === 0 ? 'P1 (রাউজান - Master Archer)' : 'P2 (রাঙ্গুনিয়া - Master Archer)';
            return this.api.onWin(winTxt);
          }
        }
        return setTimeout(() => {
          if (!this.isOnline || a.owner === this.mySlot) this.nextTurnSetup(opp);
        }, 600);
      }
      if (a.y >= 242 || a.x < -20 || a.x > 370) {
        SFX.click();
        Core.spawnParticles(this.particles, a.x, 240, '#94a3b8', 10);
        this.arrow = null;
        this.draw();
        return setTimeout(() => {
          if (!this.isOnline || a.owner === this.mySlot) this.nextTurnSetup(1 - a.owner);
        }, 500);
      }
    }
    this.draw();
    this.raf = requestAnimationFrame(() => this.animateArrow());
  },
  drawArcher(ctx, p, color, facingRight, showGuide) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-18, 0, 36, 30);
    ctx.fillStyle = color;
    ctx.fillRect(-20, -3, 40, 6);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-9, -24, 18, 24, 5);
    ctx.fill();
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.arc(0, -31, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, -32, 7.5, Math.PI, Math.PI * 2);
    ctx.fill();
    const dir = facingRight ? 1 : -1;
    const rad = (p.ang * Math.PI) / 180;
    ctx.rotate(facingRight ? -rad : rad);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(dir * 8, -14, 15, facingRight ? -1.1 : Math.PI - 1.1, facingRight ? 1.1 : Math.PI + 1.1);
    ctx.stroke();
    if (showGuide && !this.arrow) {
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
      ctx.setLineDash(new Array(4, 4));
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(dir * 16, -14);
      ctx.lineTo(dir * (25 + p.pwr * 0.45), -14);
      ctx.stroke();
      ctx.setLineDash(new Array());
    }
    ctx.restore();
  },
  draw() {
    const ctx = this.ctx;
    const sky = ctx.createLinearGradient(0, 0, 0, 245);
    sky.addColorStop(0, '#0f172a');
    sky.addColorStop(0.6, '#7c2d12');
    sky.addColorStop(1, '#f59e0b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 350, 280);
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(0, 245); ctx.lineTo(90, 150); ctx.lineTo(185, 220); ctx.lineTo(275, 140); ctx.lineTo(350, 245);
    ctx.fill();
    ctx.fillStyle = '#064e3b';
    ctx.fillRect(0, 242, 350, 38);
    ctx.fillStyle = '#0f172a'; ctx.fillRect(14, 14, 110, 12);
    ctx.fillStyle = '#10b981'; ctx.fillRect(14, 14, (this.hp.at(0) / 100) * 110, 12);
    ctx.strokeStyle = '#fff'; ctx.strokeRect(14, 14, 110, 12);
    ctx.fillStyle = '#0f172a'; ctx.fillRect(226, 14, 110, 12);
    ctx.fillStyle = '#ef4444'; ctx.fillRect(226, 14, (this.hp.at(1) / 100) * 110, 12);
    ctx.strokeStyle = '#fff'; ctx.strokeRect(226, 14, 110, 12);
    if (this.isOffline2P) {
      const windDir = this.wind > 0 ? '➡️ +' + Math.round(this.wind * 100) : '⬅️ ' + Math.round(this.wind * 100);
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🍃 বাতাস: ' + windDir, 175, 23);
    }
    this.drawArcher(ctx, this.p1, '#10b981', true, this.turn === 0);
    this.drawArcher(ctx, this.p2, '#ef4444', false, this.turn === 1);
    if (this.arrow) {
      const a = this.arrow;
      const angle = Math.atan2(a.vy, a.vx);
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(angle);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(10, 0); ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(7, -4); ctx.lineTo(7, 4); ctx.fill();
      ctx.restore();
    }
    Core.updateAndDrawParticles(ctx, this.particles);
  },
  destroy() {
    cancelAnimationFrame(this.raf);
    this.arrow = null;
  }
};
