window.GameModules = window.GameModules || {};

window.GameModules.sumo = {
  init(api) {
    this.api = api;
    api.controls.innerHTML = '';
    api.stage.innerHTML =
      '<div style="width:100%; max-width:356px; margin:0 auto;">' +
        '<canvas id="archerCanvas" width="350" height="280" style="width:100%; display:block; border:3px solid #f59e0b; border-radius:16px;"></canvas>' +
        '<div style="background:rgba(15,23,42,0.94); border:1.5px solid #f59e0b; border-radius:14px; padding:10px; margin-top:8px;">' +
          '<div style="display:flex; justify-content:space-between; font-size:12px; font-weight:900; color:#fde047; margin-bottom:6px;">' +
            '<span id="arcTurnTxt">🟢 P1 (রাউজান)-এর তীর ছোড়ার পালা</span>' +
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
          '<button class="full-btn btn-gold" style="margin-bottom:0; padding:12px; font-size:15px;" onclick="GameModules.sumo.shoot()">🏹 তীর ছুড়ুন (FIRE ARROW)</button>' +
        '</div>' +
      '</div>';

    this.canvas = document.getElementById('archerCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.hp =;
    this.turn = 0;
    this.wind = 0;
    this.arrow = null;
    this.particles = [];
    this.p1 = { x: 48, y: 215, ang: 45, pwr: 65 };
    this.p2 = { x: 302, y: 215, ang: 45, pwr: 65 };
    this.nextTurnSetup(0);
  },

  updateAim() {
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
    const windDir = this.wind > 0 ? '➡️ +' + Math.round(this.wind * 100) : '⬅️ ' + Math.round(this.wind * 100);
    document.getElementById('arcWindTxt').innerText = '🍃 বাতাস: ' + windDir;
    document.getElementById('arcTurnTxt').innerText =
      who === 0 ? '🟢 P1 (রাউজান)-এর পালা' : '🔴 P2 (রাঙ্গুনিয়া)-এর পালা';

    const cur = who === 0 ? this.p1 : this.p2;
    document.getElementById('arcAng').value = cur.ang;
    document.getElementById('arcPwr').value = cur.pwr;
    document.getElementById('arcAngVal').innerText = cur.ang;
    document.getElementById('arcPwrVal').innerText = cur.pwr;

    this.api.setTurn(who === 0 ? 'Turn: P1' : 'Turn: P2', who === 0 ? '#15803d' : '#dc2626');
    if (this.api.updateScore) {
      this.api.updateScore(this.hp[0], this.hp[1], 'HP P1: ' + this.hp[0] + ' | P2: ' + this.hp[1]);
    }
    this.draw();

    if (this.api.mode === 'offline_bot' && who === 1) {
      setTimeout(() => this.botShoot(), 850);
    }
  },

  botShoot() {
    if (this.turn !== 1 || this.arrow || window.isGamePaused) return;
    this.p2.ang = 38 + Math.floor(Math.random() * 22);
    this.p2.pwr = 58 + Math.floor(Math.random() * 24);
    this.launchArrow(1);
  },

  shoot() {
    if (this.arrow || window.isGamePaused) return;
    if (this.api.mode === 'offline_bot' && this.turn === 1) return;
    this.launchArrow(this.turn);
  },


  launchArrow(who) {
    SFX.move();
    const shooter = who === 0 ? this.p1 : this.p2;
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
        this.hp[opp] = Math.max(0, this.hp[opp] - dmg);
        SFX.capture();
        Core.spawnParticles(this.particles, a.x, a.y, distHead < 14 ? '#fde047' : '#ef4444', 24);
        Core.toast(distHead < 14 ? '🎯 HEADSHOT! -' + dmg + ' HP!' : '💥 তীর লেগেছে! -' + dmg + ' HP!');
        this.arrow = null;
        this.draw();
        if (this.hp[opp] <= 0) {
          if (this.api.updateScore) {
            this.api.updateScore(this.hp[0], this.hp[1], 'HP P1: ' + this.hp[0] + ' | P2: ' + this.hp[1]);
          }
          return this.api.onWin(a.owner === 0 ? 'P1 (রাউজান - Master Archer)' : 'P2 (রাঙ্গুনিয়া - Master Archer)');
        }
        return setTimeout(() => this.nextTurnSetup(opp), 600);
      }

      if (a.y >= 242 || a.x < -20 || a.x > 370) {
        SFX.click();
        Core.spawnParticles(this.particles, a.x, 240, '#94a3b8', 10);
        this.arrow = null;
        this.draw();
        return setTimeout(() => this.nextTurnSetup(1 - a.owner), 500);
      }
    }
    this.draw();
    requestAnimationFrame(() => this.animateArrow());
  },


  drawArcher(ctx, p, color, facingRight, showGuide) {
    ctx.save();
    ctx.translate(p.x, p.y);

    // Pedestal Pillar
    ctx.fillStyle = '#334155';
    ctx.fillRect(-18, 0, 36, 30);
    ctx.fillStyle = color;
    ctx.fillRect(-20, -3, 40, 6);

    // Body & Tunic
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-9, -24, 18, 24, 5);
    ctx.fill();

    // Head & Archer Hood
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.arc(0, -31, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, -32, 7.5, Math.PI, Math.PI * 2);
    ctx.fill();

    // Bow Arc
    const dir = facingRight ? 1 : -1;
    const rad = (p.ang * Math.PI) / 180;
    ctx.rotate(facingRight ? -rad : rad);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(dir * 8, -14, 15, facingRight ? -1.1 : Math.PI - 1.1, facingRight ? 1.1 : Math.PI + 1.1);
    ctx.stroke();

    // Dotted Aim Guide
    if (showGuide && !this.arrow) {
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(dir * 16, -14);
      ctx.lineTo(dir * (25 + p.pwr * 0.45), -14);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  },


  draw() {
    const ctx = this.ctx;
    // Sunset Mountain Sky
    const sky = ctx.createLinearGradient(0, 0, 0, 245);
    sky.addColorStop(0, '#0f172a');
    sky.addColorStop(0.6, '#7c2d12');
    sky.addColorStop(1, '#f59e0b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 350, 280);

    // Distant Hills
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(0, 245); ctx.lineTo(90, 150); ctx.lineTo(185, 220); ctx.lineTo(275, 140); ctx.lineTo(350, 245);
    ctx.fill();

    // Ground Turf
    ctx.fillStyle = '#064e3b';
    ctx.fillRect(0, 242, 350, 38);

    // Health Bars on Canvas
    ctx.fillStyle = '#0f172a'; ctx.fillRect(14, 14, 110, 12);
    ctx.fillStyle = '#10b981'; ctx.fillRect(14, 14, (this.hp[0] / 100) * 110, 12);
    ctx.strokeStyle = '#fff'; ctx.strokeRect(14, 14, 110, 12);

    ctx.fillStyle = '#0f172a'; ctx.fillRect(226, 14, 110, 12);
    ctx.fillStyle = '#ef4444'; ctx.fillRect(226, 14, (this.hp[1] / 100) * 110, 12);
    ctx.strokeStyle = '#fff'; ctx.strokeRect(226, 14, 110, 12);

    this.drawArcher(ctx, this.p1, '#10b981', true, this.turn === 0);
    this.drawArcher(ctx, this.p2, '#ef4444', false, this.turn === 1);

    // Flying Arrow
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
  destroy() { this.arrow = null; }
};


