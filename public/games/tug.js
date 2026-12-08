window.GameModules = window.GameModules || {};

window.GameModules.tug = {
  init(api) {
    this.api = api;
    api.controls.innerHTML = '';
    api.stage.innerHTML =
      '<div style="width:100%; max-width:356px; margin:0 auto;">' +
        '<button class="btn-royal" style="width:100%; height:76px; border:none; border-radius:14px; font-size:17px; font-weight:900; color:#fff; transform:rotate(180deg); margin-bottom:8px;" ontouchstart="GameModules.tug.pull(1)" onclick="GameModules.tug.pull(1)">🔴 P2 (রাঙ্গুনিয়া) • PULL ROPE!</button>' +
        '<canvas id="tugCanvas" width="340" height="260" style="width:100%; display:block; border:3px solid #f59e0b; border-radius:14px;"></canvas>' +
        '<button class="btn-emerald" style="width:100%; height:76px; border:none; border-radius:14px; font-size:17px; font-weight:900; color:#fff; margin-top:8px;" ontouchstart="GameModules.tug.pull(0)" onclick="GameModules.tug.pull(0)">🟢 P1 (রাউজান) • PULL ROPE!</button>' +
      '</div>';
    this.canvas = document.getElementById('tugCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.ropeY = 0;
    this.taps = new Array(0, 0);
    this.over = false;
    this.particles = new Array();
    this.api.setTurn('Tug of War!', '#b45309');
    if (this.api.updateScore) this.api.updateScore(0, 0, 'P1: 0 | P2: 0');

    if (this.api.mode !== 'offline_p2') {
      this.botTimer = setInterval(() => {
        if (!this.over && !window.isGamePaused) this.pull(1);
      }, 210);
    }
    this.draw();
  },

  pull(pIdx) {
    if (this.over || window.isGamePaused) return;
    SFX.click();
    this.taps[pIdx]++;
    this.ropeY += pIdx === 0 ? 10 : -10;
    if (this.api.updateScore) {
      this.api.updateScore(this.taps[0], this.taps[1], 'P1: ' + this.taps[0] + ' | P2: ' + this.taps[1]);
    }
    this.draw();

    if (this.ropeY >= 78) {
      this.over = true;
      Core.spawnParticles(this.particles, 170, 200, '#22c55e', 26);
      this.draw();
      this.api.onWin('P1 (রাউজান)');
    } else if (this.ropeY <= -78) {
      this.over = true;
      Core.spawnParticles(this.particles, 170, 60, '#ef4444', 26);
      this.draw();
      this.api.onWin('P2 (রাঙ্গুনিয়া)');
    }
  },

  onRemoteState() {},

  draw() {
    const ctx = this.ctx;
    ctx.fillStyle = '#04130f';
    ctx.fillRect(0, 0, 340, 260);

    ctx.setLineDash(new Array(8, 6));
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(20, 130); ctx.lineTo(320, 130); ctx.stroke();
    ctx.setLineDash(new Array());

    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(170, 35 + this.ropeY); ctx.lineTo(170, 225 + this.ropeY); ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(170, 130 + this.ropeY, 10, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(170, 48 + this.ropeY, 20, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('P2', 170, 52 + this.ropeY);

    ctx.fillStyle = '#22c55e';
    ctx.beginPath(); ctx.arc(170, 212 + this.ropeY, 20, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText('P1', 170, 216 + this.ropeY);

    Core.updateAndDrawParticles(ctx, this.particles);
  },

  destroy() { clearInterval(this.botTimer); }
};
