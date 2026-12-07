window.GameModules = window.GameModules || {};

window.GameModules.penalty = {
  init(api) {
    this.api = api;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 340;
    this.canvas.height = 360;
    this.ctx = this.canvas.getContext('2d');
    api.stage.appendChild(this.canvas);

    api.controls.innerHTML = `
      <div id="penHint" style="font-size:13px; color:#fde047; font-weight:800; margin-bottom:8px;">⚽ যেকোনো দিকে শট বা সেভ করতে বাটনে চাপুন!</div>
      <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px;">
        <button class="btn-emerald" style="padding:12px; border:none; border-radius:10px; font-weight:900; color:#fff;" onclick="GameModules.penalty.chooseDir(0)">⬅️ বামে (Left)</button>
        <button class="btn-gold" style="padding:12px; border:none; border-radius:10px; font-weight:900;" onclick="GameModules.penalty.chooseDir(1)">⬆️ মাঝে (Center)</button>
        <button class="btn-royal" style="padding:12px; border:none; border-radius:10px; font-weight:900; color:#fff;" onclick="GameModules.penalty.chooseDir(2)">➡️ ডানে (Right)</button>
      </div>
    `;

    this.scores = new Array(0, 0);
    this.shots = new Array(0, 0);
    this.turn = 0; // 0 = P1 shoots, 1 = P2 shoots
    this.phase = 'shoot'; // 'shoot' or 'dive'
    this.shootChoice = 1;
    this.ballPos = { x: 170, y: 295 };
    this.keeperPos = { x: 170, y: 95 };
    this.particles = [];
    this.animating = false;

    this.updateUI();
    this.draw();
  },

  updateUI() {
    this.api.setTurn(`P1: ${this.scores[0]} | P2: ${this.scores[1]}`, this.turn === 0 ? '#15803d' : '#dc2626');
    const hint = document.getElementById('penHint');
    if (!hint) return;
    if (this.api.mode === 'offline_bot') {
      hint.innerText = this.turn === 0 ? '⚽ আপনার শট! গোলপোস্টের দিক সিলেক্ট করুন' : '🧤 আপনি গোলকিপার! ডাইভ দেওয়ার দিক সিলেক্ট করুন';
    } else {
      hint.innerText = this.phase === 'shoot'
        ? `⚽ P${this.turn + 1} শট নেবে (প্রতিপক্ষ না দেখে দিক সিলেক্ট করুন)`
        : `🧤 P${(1 - this.turn) + 1} গোলকিপার! সেভ করার দিক সিলেক্ট করুন`;
    }
  },

  chooseDir(dir) {
    if (this.animating) return;
    SFX.click();

    if (this.api.mode === 'offline_bot') {
      const botDir = Math.floor(Math.random() * 3);
      if (this.turn === 0) this.animateShot(dir, botDir);
      else this.animateShot(botDir, dir);
      return;
    }

    if (this.phase === 'shoot') {
      this.shootChoice = dir;
      this.phase = 'dive';
      this.updateUI();
    } else {
      this.phase = 'shoot';
      this.animateShot(this.shootChoice, dir);
    }
  },

  animateShot(sDir, kDir) {
    this.animating = true;
    const targets = new Array(85, 170, 255);
    const tx = targets[sDir];
    const kx = targets[kDir];
    let step = 0;

    SFX.move();
    const iv = setInterval(() => {
      step++;
      this.ballPos.x += (tx - this.ballPos.x) * 0.22;
      this.ballPos.y += (85 - this.ballPos.y) * 0.22;
      this.keeperPos.x += (kx - this.keeperPos.x) * 0.22;
      this.draw();

      if (step >= 16) {
        clearInterval(iv);
        this.shots[this.turn] += 1;
        if (sDir !== kDir) {
          SFX.goal();
          this.scores[this.turn] += 1;
          Core.spawnParticles(this.particles, tx, 85, '#fde047', 26);
          Core.toast('⚽ GOOOAL!! দারুণ গোল!');
        } else {
          SFX.capture();
          Core.toast('🧤 অসাধারণ সেভ করেছেন গোলকিপার!');
        }
        this.draw();

        setTimeout(() => {
          this.ballPos = { x: 170, y: 295 };
          this.keeperPos = { x: 170, y: 95 };
          this.animating = false;

          if (this.shots[0] >= 5 && this.shots[1] >= 5 && this.scores[0] !== this.scores[1]) {
            const win = this.scores[0] > this.scores[1] ? 'P1 (রাউজান)' : 'P2 (চট্টগ্রাম)';
            return this.api.onWin(win);
          }

          this.turn = 1 - this.turn;
          this.updateUI();
          this.draw();
        }, 900);
      }
    }, 30);
  },

  draw() {
    const ctx = this.ctx;
    // Stadium turf stripes
    ctx.fillStyle = '#065f46';
    ctx.fillRect(0, 0, 340, 360);
    ctx.fillStyle = '#047857';
    for (let y = 0; y < 360; y += 60) ctx.fillRect(0, y, 340, 30);

    // Goalpost
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.strokeRect(55, 45, 230, 65);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(55, 45, 230, 65);

    // Penalty box & spot
    ctx.lineWidth = 2;
    ctx.strokeRect(30, 45, 280, 150);
    ctx.beginPath(); ctx.arc(170, 295, 5, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();

    // Goalkeeper
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath(); ctx.arc(this.keeperPos.x, this.keeperPos.y, 16, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.stroke();

    // Football
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(this.ballPos.x, this.ballPos.y, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2; ctx.stroke();

    Core.updateAndDrawParticles(ctx, this.particles);
  },

  destroy() {}
};
