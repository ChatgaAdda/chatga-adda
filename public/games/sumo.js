window.GameModules = window.GameModules || {};

window.GameModules.sumo = {
  init(api) {
    this.api = api;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 340;
    this.canvas.height = 340;
    this.ctx = this.canvas.getContext('2d');
    api.stage.appendChild(this.canvas);

    api.controls.innerHTML = `
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
        <button class="btn-royal" style="height:82px; border:none; border-radius:14px; font-size:17px; font-weight:900; color:#fff;" ontouchstart="GameModules.sumo.push(0)" onclick="GameModules.sumo.push(0)">🔴 P1 (রাউজান)<br>TAP FAST!</button>
        <button class="btn-emerald" style="height:82px; border:none; border-radius:14px; font-size:17px; font-weight:900; color:#fff;" ontouchstart="GameModules.sumo.push(1)" onclick="GameModules.sumo.push(1)">🟢 P2 (চট্টগ্রাম)<br>TAP FAST!</button>
      </div>
    `;

    this.offsetY = 0; // Positive = P1 pushing P2 out top, Negative = P2 pushing P1 out bottom
    this.over = false;
    this.particles = [];
    this.api.setTurn('Tap to Push!', '#b45309');

    if (this.api.mode === 'offline_bot') {
      this.botTimer = setInterval(() => {
        if (!this.over) this.push(1);
      }, 210);
    }

    this.draw();
  },

  push(playerIdx) {
    if (this.over) return;
    SFX.click();
    this.offsetY += playerIdx === 0 ? -11 : 11;
    this.draw();
    this.api.syncMove({ offsetY: this.offsetY });

    if (this.offsetY <= -95) {
      this.over = true;
      Core.spawnParticles(this.particles, 170, 50, '#fde047', 28);
      this.draw();
      this.api.onWin('P1 (রাউজান)');
    } else if (this.offsetY >= 95) {
      this.over = true;
      Core.spawnParticles(this.particles, 170, 290, '#10b981', 28);
      this.draw();
      this.api.onWin('P2 (চট্টগ্রাম)');
    }
  },

  onRemoteState(st) {
    if (st && typeof st.offsetY === 'number') {
      this.offsetY = st.offsetY;
      this.draw();
    }
  },

  draw() {
    const ctx = this.ctx;
    ctx.fillStyle = '#04130f';
    ctx.fillRect(0, 0, 340, 340);

    // Circular Sumo Dohyo Ring
    ctx.save();
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath(); ctx.arc(170, 170, 130, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#dc2626';
    ctx.stroke();
    ctx.restore();

    // Center line
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(50, 170); ctx.lineTo(290, 170); ctx.stroke();

    // Wrestlers
    const p2Y = 142 + this.offsetY;
    const p1Y = 198 + this.offsetY;

    ctx.fillStyle = '#10b981';
    ctx.beginPath(); ctx.arc(170, p2Y, 26, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#064e3b'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('P2', 170, p2Y + 5);

    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(170, p1Y, 26, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.fillText('P1', 170, p1Y + 5);

    Core.updateAndDrawParticles(ctx, this.particles);
  },

  destroy() {
    clearInterval(this.botTimer);
  }
};
