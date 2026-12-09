window.GameModules = window.GameModules || {};
window.GameModules.penalty = {
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.mySlot = api.mySlot || 0;
    const isOffline2P = api.mode === 'offline_p2';
    const showTopCtrl = isOffline2P || (this.isOnline && this.mySlot === 1);
    const showBotCtrl = !this.isOnline || this.mySlot === 0;
    const topRot = isOffline2P ? 'rotate(180deg)' : 'none';
    api.controls.innerHTML = '';
    api.stage.innerHTML =
      '<div style="width:100%; max-width:356px; margin:0 auto;">' +
        '<div style="display:' + (showTopCtrl ? 'block' : 'none') + '; transform:' + topRot + '; background:#0f172a; border:1.5px solid #ef4444; border-radius:12px; padding:6px 8px; margin-bottom:6px; text-align:center;">' +
          '<div id="penTopRole" style="font-size:11px; font-weight:800; color:#fca5a5; margin-bottom:5px;">🔴 P2 (রাঙ্গুনিয়া): গোলকিপার (ডাইভ দিন)</div>' +
          '<div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px;">' +
            '<button class="pad-btn" style="padding:8px; font-size:13px;" onclick="GameModules.penalty.pick(1,0)">⬅️ বামে</button>' +
            '<button class="pad-btn" style="padding:8px; font-size:13px;" onclick="GameModules.penalty.pick(1,1)">⬆️ মাঝে</button>' +
            '<button class="pad-btn" style="padding:8px; font-size:13px;" onclick="GameModules.penalty.pick(1,2)">➡️ ডানে</button>' +
          '</div>' +
        '</div>' +
        '<canvas id="penCanvas" width="350" height="290" style="width:100%; display:block; border:3px solid #f59e0b; border-radius:16px;"></canvas>' +
        '<div style="display:' + (showBotCtrl ? 'block' : 'none') + '; background:#0f172a; border:1.5px solid #10b981; border-radius:14px; padding:8px; margin-top:6px; text-align:center;">' +
          '<div id="penBotRole" style="font-size:11.5px; font-weight:900; color:#86efac; margin-bottom:6px;">🟢 P1 (রাউজান): স্ট্রাইকার (শট নিন)</div>' +
          '<div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:10px;">' +
            '<button class="pad-btn" style="padding:11px 6px; font-size:14px;" onclick="GameModules.penalty.pick(0,0)">⬅️ বামে</button>' +
            '<button class="pad-btn" style="padding:11px 6px; font-size:14px;" onclick="GameModules.penalty.pick(0,1)">⬆️ মাঝে</button>' +
            '<button class="pad-btn" style="padding:11px 6px; font-size:14px;" onclick="GameModules.penalty.pick(0,2)">➡️ ডানে</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    this.canvas = document.getElementById('penCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.scores = new Array(0, 0);
    this.shots = new Array(0, 0);
    this.striker = 0;
    this.choices = new Array(null, null);
    this.ballPos = { x: 175, y: 242, r: 14, rot: 0 };
    this.keeperPos = { x: 175, y: 98, dive: 0 };
    this.particles = new Array();
    this.animating = false;
    this.updateRoles();
    this.draw();
  },
  updateRoles() {
    this.api.setTurn('Round ' + (Math.min(this.shots.at(0), this.shots.at(1)) + 1) + '/5', '#15803d');
    if (this.api.updateScore) {
      this.api.updateScore(this.scores.at(0), this.scores.at(1), 'P1: ' + this.scores.at(0) + ' ⚽ P2: ' + this.scores.at(1));
    }
    const botEl = document.getElementById('penBotRole');
    const topEl = document.getElementById('penTopRole');
    if (botEl) {
      botEl.innerText = this.striker === 0 ? '🟢 P1 (Bottom): স্ট্রাইকার — কোন দিকে শট নেবেন?' : '🟢 P1 (Bottom): গোলকিপার — কোন দিকে ডাইভ দেবেন?';
    }
    if (topEl) {
      topEl.innerText = this.striker === 1 ? '🔴 P2 (Top): স্ট্রাইকার — কোন দিকে শট নেবেন?' : '🔴 P2 (Top): গোলকিপার — কোন দিকে ডাইভ দেবেন?';
    }
  },
  onRemoteState(st) {
    if (!st || this.animating) return;
    if (typeof st.pIdx === 'number' && typeof st.dir === 'number') {
      this.choices.splice(st.pIdx, 1, st.dir);
      if (this.choices.at(0) !== null && this.choices.at(1) !== null) {
        const sDir = this.choices.at(this.striker);
        const kDir = this.choices.at(1 - this.striker);
        this.choices = new Array(null, null);
        this.animateShot(sDir, kDir);
      } else {
        Core.toast('⚡ প্রতিপক্ষ তার চাল লক করেছে! এবার আপনি বাছুন');
      }
    }
  },
  pick(pIdx, dir) {
    if (this.isOnline && pIdx !== this.mySlot) return;
    if (this.animating || this.choices.at(pIdx) !== null || window.isGamePaused) return;
    SFX.click();
    this.choices.splice(pIdx, 1, dir);
    if (this.isOnline) {
      this.api.syncMove({ pIdx, dir });
    } else if (this.api.mode === 'offline_bot' && pIdx === 0) {
      this.choices.splice(1, 1, Math.floor(Math.random() * 3));
    }
    if (this.choices.at(0) !== null && this.choices.at(1) !== null) {
      const sDir = this.choices.at(this.striker);
      const kDir = this.choices.at(1 - this.striker);
      this.choices = new Array(null, null);
      this.animateShot(sDir, kDir);
    } else {
      Core.toast('✅ আপনার চাল লক হয়েছে! প্রতিপক্ষের অপেক্ষায়...');
    }
  },
  animateShot(sDir, kDir) {
    this.animating = true;
    const xs = new Array(88, 175, 262);
    const tx = xs.at(sDir);
    const kx = xs.at(kDir);
    const diveTarget = kDir === 0 ? -0.95 : kDir === 2 ? 0.95 : 0;
    let step = 0;
    SFX.move();
    const iv = setInterval(() => {
      step++;
      this.ballPos.x += (tx - this.ballPos.x) * 0.22;
      this.ballPos.y += (82 - this.ballPos.y) * 0.22;
      this.ballPos.r = Math.max(9.5, 14 - step * 0.3);
      this.ballPos.rot += 0.45;
      this.keeperPos.x += (kx - this.keeperPos.x) * 0.22;
      this.keeperPos.dive += (diveTarget - this.keeperPos.dive) * 0.22;
      this.draw();
      if (step >= 15) {
        clearInterval(iv);
        this.shots.splice(this.striker, 1, this.shots.at(this.striker) + 1);
        if (sDir !== kDir) {
          SFX.goal();
          this.scores.splice(this.striker, 1, this.scores.at(this.striker) + 1);
          Core.spawnParticles(this.particles, tx, 82, '#fde047', 26);
          Core.toast('⚽ GOOOAL!! দুর্দান্ত গোল!');
        } else {
          SFX.capture();
          Core.spawnParticles(this.particles, kx, 88, '#38bdf8', 18);
          Core.toast('🧤 অসাধারণ সেভ! গোলকিপার বল ধরে ফেলেছেন!');
        }
        this.updateRoles();
        this.draw();
        setTimeout(() => {
          this.ballPos = { x: 175, y: 242, r: 14, rot: 0 };
          this.keeperPos = { x: 175, y: 98, dive: 0 };
          this.animating = false;
          if (this.shots.at(0) >= 5 && this.shots.at(1) >= 5 && this.scores.at(0) !== this.scores.at(1)) {
            const winTxt = this.isOnline
              ? (this.scores.at(0) > this.scores.at(1) ? 'P1 (Bottom)' : 'P2 (Top)')
              : (this.scores.at(0) > this.scores.at(1) ? 'P1 (রাউজান)' : 'P2 (রাঙ্গুনিয়া)');
            return this.api.onWin(winTxt);
          }
          this.striker = 1 - this.striker;
          this.updateRoles();
          this.draw();
        }, 900);
      }
    }, 30);
  },
  drawHumanGoalkeeper(ctx, x, y, diveAngle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(diveAngle);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 26, 20, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-10, 6, 8, 18);
    ctx.fillRect(2, 6, 8, 18);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(-13, -16, 26, 24, 6);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-13, -10);
    ctx.lineTo(-27, -22);
    ctx.moveTo(13, -10);
    ctx.lineTo(27, -22);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-28, -23, 5.5, 0, Math.PI * 2);
    ctx.arc(28, -23, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.arc(0, -24, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(0, -26, 8.5, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },
  drawFootball(ctx, x, y, r, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(2, r + 2, r * 0.9, r * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 1, 0, 0, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.8, '#e2e8f0');
    grad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
      const px = Math.cos(a) * (r * 0.42);
      const py = Math.sin(a) * (r * 0.42);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
      const px = Math.cos(a) * (r * 0.85);
      const py = Math.sin(a) * (r * 0.85);
      ctx.beginPath();
      ctx.arc(px, py, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  },
  draw() {
    const ctx = this.ctx;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 350, 55);
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(40, 22, 10, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(310, 22, 10, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#15803d' : '#166534';
      ctx.fillRect(0, 55 + i * 40, 350, 40);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(30, 55, 290, 145);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(175, 242, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(55, 42, 240, 75);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let nx = 55; nx <= 295; nx += 15) {
      ctx.beginPath(); ctx.moveTo(nx, 42); ctx.lineTo(nx, 117); ctx.stroke();
    }
    for (let ny = 42; ny <= 117; ny += 15) {
      ctx.beginPath(); ctx.moveTo(55, ny); ctx.lineTo(295, ny); ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.strokeRect(55, 42, 240, 75);
    this.drawHumanGoalkeeper(ctx, this.keeperPos.x, this.keeperPos.y, this.keeperPos.dive);
    this.drawFootball(ctx, this.ballPos.x, this.ballPos.y, this.ballPos.r, this.ballPos.rot);
    Core.updateAndDrawParticles(ctx, this.particles);
  },
  destroy() {}
};
