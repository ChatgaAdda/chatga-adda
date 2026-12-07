window.GameModules = window.GameModules || {};

window.GameModules.sumo = {
  init(api) {
    this.api = api;
    api.controls.innerHTML = '';
    api.stage.innerHTML = `
      <div style="width:100%; max-width:348px; margin:0 auto;">
        <button class="btn-royal" style="width:100%; height:72px; border:none; border-radius:14px; font-size:17px; font-weight:900; color:#fff; transform:rotate(180deg); margin-bottom:8px;" ontouchstart="GameModules.sumo.push(1)" onclick="GameModules.sumo.push(1)">🔴 P2 (রাঙ্গুনিয়া) • TAP FAST!</button>
        <canvas id="sumoCanvas" width="340" height="280" style="width:100%; display:block;"></canvas>
        <button class="btn-emerald" style="width:100%; height:72px; border:none; border-radius:14px; font-size:17px; font-weight:900; color:#fff; margin-top:8px;" ontouchstart="GameModules.sumo.push(0)" onclick="GameModules.sumo.push(0)">🟢 P1 (রাউজান) • TAP FAST!</button>
      </div>
    `;
    this.canvas = document.getElementById('sumoCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.offsetY = 0; this.over = false; this.particles = [];
    this.api.setTurn('Tap to Push!', '#b45309');
    if (this.api.mode === 'offline_bot') {
      this.botTimer = setInterval(() => { if (!this.over) this.push(1); }, 210);
    }
    this.draw();
  },

  push(pIdx) {
    if (this.over) return;
    SFX.click();
    this.offsetY += pIdx === 0 ? -11 : 11;
    this.draw();
    if (this.offsetY <= -85) {
      this.over = true; Core.spawnParticles(this.particles, 170, 40, '#fde047', 24); this.draw();
      this.api.onWin('P1 (রাউজান)');
    } else if (this.offsetY >= 85) {
      this.over = true; Core.spawnParticles(this.particles, 170, 240, '#ef4444', 24); this.draw();
      this.api.onWin('P2 (রাঙ্গুনিয়া)');
    }
  },

  onRemoteState() {},

  draw() {
    const ctx = this.ctx;
    ctx.fillStyle = '#04130f'; ctx.fillRect(0, 0, 340, 280);
    ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(170, 140, 115, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = '#dc2626'; ctx.stroke();

    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(170, 116 + this.offsetY, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('P2', 170, 120 + this.offsetY);

    ctx.fillStyle = '#10b981'; ctx.beginPath(); ctx.arc(170, 164 + this.offsetY, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText('P1', 170, 168 + this.offsetY);
    Core.updateAndDrawParticles(ctx, this.particles);
  },

  destroy() { clearInterval(this.botTimer); }
};
