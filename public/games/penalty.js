window.GameModules = window.GameModules || {};

window.GameModules.penalty = {
  init(api) {
    this.api = api;
    api.controls.innerHTML = '';
    api.stage.innerHTML = `
      <div style="width:100%; max-width:348px; margin:0 auto;">
        <div style="transform:rotate(180deg); background:#0f172a; border:1px solid #ef4444; border-radius:12px; padding:6px 8px; margin-bottom:6px; text-align:center;">
          <div id="penTopRole" style="font-size:11px; font-weight:800; color:#fca5a5; margin-bottom:4px;">🔴 P2 (রাঙ্গুনিয়া): গোলকিপার (ডাইভ দিন)</div>
          <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:6px;">
            <button onclick="GameModules.penalty.pick(1,0)" style="background:#ef4444; color:#fff; border:none; padding:8px; border-radius:8px; font-weight:800;">⬅️ বামে</button>
            <button onclick="GameModules.penalty.pick(1,1)" style="background:#f59e0b; color:#000; border:none; padding:8px; border-radius:8px; font-weight:800;">⬆️ মাঝে</button>
            <button onclick="GameModules.penalty.pick(1,2)" style="background:#3b82f6; color:#fff; border:none; padding:8px; border-radius:8px; font-weight:800;">➡️ ডানে</button>
          </div>
        </div>
        <canvas id="penCanvas" width="340" height="270" style="width:100%; display:block;"></canvas>
        <div style="background:#0f172a; border:1px solid #22c55e; border-radius:12px; padding:6px 8px; margin-top:6px; text-align:center;">
          <div id="penBotRole" style="font-size:11px; font-weight:800; color:#86efac; margin-bottom:4px;">🟢 P1 (রাউজান): স্ট্রাইকার (শট নিন)</div>
          <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:6px;">
            <button onclick="GameModules.penalty.pick(0,0)" style="background:#22c55e; color:#fff; border:none; padding:8px; border-radius:8px; font-weight:800;">⬅️ বামে</button>
            <button onclick="GameModules.penalty.pick(0,1)" style="background:#f59e0b; color:#000; border:none; padding:8px; border-radius:8px; font-weight:800;">⬆️ মাঝে</button>
            <button onclick="GameModules.penalty.pick(0,2)" style="background:#3b82f6; color:#fff; border:none; padding:8px; border-radius:8px; font-weight:800;">➡️ ডানে</button>
          </div>
        </div>
      </div>
    `;
        this.canvas = document.getElementById('penCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.scores = new Array(0, 0);
    this.shots = new Array(0, 0);
    this.striker = 0;
    this.choices = new Array(null, null);
    this.ballPos = { x: 170, y: 225 };
    this.keeperPos = { x: 170, y: 65 };
    this.particles = [];
    this.animating = false;
    this.updateRoles();
    this.draw();
  },

  updateRoles() {
    this.api.setTurn(`P1: ${this.scores[0]} | P2: ${this.scores[1]}`, '#15803d');
    document.getElementById('penBotRole').innerText = this.striker === 0 ? '🟢 P1 (রাউজান): স্ট্রাইকার (শট নিন)' : '🟢 P1 (রাউজান): গোলকিপার (ডাইভ দিন)';
    document.getElementById('penTopRole').innerText = this.striker === 1 ? '🔴 P2 (রাঙ্গুনিয়া): স্ট্রাইকার (শট নিন)' : '🔴 P2 (রাঙ্গুনিয়া): গোলকিপার (ডাইভ দিন)';
  },

  pick(pIdx, dir) {
    if (this.animating || this.choices[pIdx] !== null) return;
    SFX.click();
    this.choices[pIdx] = dir;

    if (this.api.mode === 'offline_bot' && pIdx === 0) {
      this.choices[1] = Math.floor(Math.random() * 3);
    }

    if (this.choices[0] !== null && this.choices[1] !== null) {
      const sDir = this.choices[this.striker];
      const kDir = this.choices[1 - this.striker];
      this.choices = new Array(null, null);
      this.animateShot(sDir, kDir);
    } else {
      Core.toast(`✅ P${pIdx + 1} লক করেছে! প্রতিপক্ষের অপেক্ষায়...`);
    }
  },

  animateShot(sDir, kDir) {
    this.animating = true;
    const xs = new Array(85, 170, 255);
    const tx = xs[sDir], kx = xs[kDir];
    let step = 0;
    SFX.move();
    const iv = setInterval(() => {
      step++;
      this.ballPos.x += (tx - this.ballPos.x) * 0.24;
      this.ballPos.y += (60 - this.ballPos.y) * 0.24;
      this.keeperPos.x += (kx - this.keeperPos.x) * 0.24;
      this.draw();
      if (step >= 14) {
        clearInterval(iv);
        this.shots[this.striker]++;
        if (sDir !== kDir) {
          SFX.goal();
          this.scores[this.striker]++;
          Core.spawnParticles(this.particles, tx, 60, '#fde047', 24);
          Core.toast('⚽ GOOOAL!! দারুণ গোল!');
        } else {
          SFX.capture();
          Core.toast('🧤 গোলকিপার সেভ করেছেন!');
        }
        this.draw();
        setTimeout(() => {
          this.ballPos = { x: 170, y: 225 };
          this.keeperPos = { x: 170, y: 65 };
          this.animating = false;
          if (this.shots[0] >= 5 && this.shots[1] >= 5 && this.scores[0] !== this.scores[1]) {
            return this.api.onWin(this.scores[0] > this.scores[1] ? 'P1 (রাউজান)' : 'P2 (রাঙ্গুনিয়া)');
          }
          this.striker = 1 - this.striker;
          this.updateRoles();
          this.draw();
        }, 800);
      }
    }, 30);
  },

  draw() {
    const ctx = this.ctx;
    ctx.fillStyle = '#065f46'; ctx.fillRect(0, 0, 340, 270);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.strokeRect(55, 30, 230, 52);
    ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(170, this.keeperPos.y, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(this.ballPos.x, this.ballPos.y, 10, 0, Math.PI * 2); ctx.fill();
    Core.updateAndDrawParticles(ctx, this.particles);
  },
  destroy() {}
};
