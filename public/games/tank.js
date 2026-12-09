window.GameModules = window.GameModules || {};
window.GameModules.tank = {
  raf: null,
  botTimer: null,
  init(ctx) {
    const isOnline = ctx.mode === 'online';
    const isBot = ctx.mode === 'offline_bot';
    let turn = 0, hp1 = 100, hp2 = 100, p1Kills = 0, p2Kills = 0, over = false;
    let angle = 45, power = 65, shell = null;
    const t1 = { x: 58, y: 390 }, t2 = { x: 322, y: 390 };
    const particles = [];

    ctx.stage.innerHTML = `<canvas id="tankCanvas" width="380" height="450" style="border-radius:16px; border:2px solid #f59e0b;"></canvas>`;
    ctx.controls.innerHTML = `
      <div style="width:100%; max-width:380px; background:#0f172a; padding:10px; border-radius:14px; border:1px solid #334155;">
        <div style="display:flex; justify-content:space-between; font-size:12px; font-weight:800; margin-bottom:4px;">
          <span>📐 Angle: <b id="tkAngVal">45</b>°</span>
          <span>💥 Power: <b id="tkPowVal">65</b>%</span>
        </div>
        <input type="range" id="tkAng" min="15" max="80" value="45" style="width:100%; margin-bottom:6px;">
        <input type="range" id="tkPow" min="25" max="100" value="65" style="width:100%; margin-bottom:8px;">
        <button class="full-btn btn-gold" id="tkFireBtn" style="margin:0;">🚀 FIRE CANNON</button>
      </div>
    `;

    const canvas = document.getElementById('tankCanvas');
    const c = canvas.getContext('2d');
    const angInp = document.getElementById('tkAng');
    const powInp = document.getElementById('tkPow');
    const fireBtn = document.getElementById('tkFireBtn');

    angInp.oninput = () => { angle = Number(angInp.value); document.getElementById('tkAngVal').innerText = angle; };
    powInp.oninput = () => { power = Number(powInp.value); document.getElementById('tkPowVal').innerText = power; };

    const updateUI = () => {
      if (isOnline) {
        ctx.updateScore(p1Kills, p2Kills, `P1 Wins: ${p1Kills} (HP ${hp1}) | P2 Wins: ${p2Kills} (HP ${hp2})`);
      } else {
        ctx.updateScore(hp1, hp2, `P1 HP: ${hp1}% | P2 HP: ${hp2}%`);
      }
      ctx.setTurn(turn === 0 ? 'Player 1 Aim & Fire' : 'Player 2 Aim & Fire', turn === 0 ? '#0284c7' : '#e11d48');
    };

    const fire = (ang, pow, fromRemote = false) => {
      if (shell || over || window.isGamePaused) return;
      const shooter = turn === 0 ? t1 : t2;
      const dir = turn === 0 ? 1 : -1;
      const rad = (ang * Math.PI) / 180;
      const spd = pow * 0.135;
      shell = {
        x: shooter.x + dir * 20,
        y: shooter.y - 16,
        vx: Math.cos(rad) * spd * dir,
        vy: -Math.sin(rad) * spd
      };
      SFX.move();
      if (isOnline && !fromRemote) ctx.syncMove({ type: 'fire', ang, pow });
    };

    fireBtn.onclick = () => {
      if (shell || over || window.isGamePaused) return;
      if (isOnline && turn !== ctx.mySlot) return Core.toast('⏳ প্রতিপক্ষের ফায়ারের পালা!');
      if (isBot && turn === 1) return;
      fire(angle, power, false);
    };

    this.onRemoteMove = (st) => {
      if (st.type === 'fire') fire(st.ang, st.pow, true);
    };

    const nextTurn = () => {
      shell = null;
      if (hp1 <= 0 || hp2 <= 0) {
        if (isOnline) {
          if (hp2 <= 0) p1Kills++;
          else p2Kills++;
          SFX.goal();
          Core.toast(hp2 <= 0 ? '🔵 P1 ট্যাংক ধ্বংস করেছে! +১ পয়েন্ট (নতুন রাউন্ড)' : '🔴 P2 ট্যাংক ধ্বংস করেছে! +১ পয়েন্ট (নতুন রাউন্ড)');
          hp1 = 100;
          hp2 = 100;
          turn = 1 - turn;
          updateUI();
          return;
        } else {
          over = true;
          ctx.onWin(hp1 > 0 ? 'Player 1 Tank' : 'Player 2 Tank');
          return;
        }
      }
      turn = 1 - turn;
      updateUI();
      if (isBot && turn === 1) {
        clearTimeout(this.botTimer);
        this.botTimer = setTimeout(() => {
          if (window.isGamePaused) { nextTurn(); return; }
          const bAng = 42 + Math.floor(Math.random() * 18);
          const bPow = 58 + Math.floor(Math.random() * 20);
          fire(bAng, bPow, true);
        }, 850);
      }
    };

    updateUI();

    const loop = () => {
      if (over) return;
      if (window.isGamePaused) {
        this.raf = requestAnimationFrame(loop);
        return;
      }

      if (isOnline && window.onlineAutoBot && !shell && turn === ctx.mySlot) {
        const bAng = 42 + Math.floor(Math.random() * 18);
        const bPow = 58 + Math.floor(Math.random() * 20);
        fire(bAng, bPow, false);
      }

      if (shell) {
        shell.x += shell.vx;
        shell.y += shell.vy;
        shell.vy += 0.24;

        const target = turn === 0 ? t2 : t1;
        const dist = Math.hypot(shell.x - target.x, shell.y - (target.y - 10));
        const hitWall = shell.x > 175 && shell.x < 205 && shell.y > 275;

        if (dist < 28) {
          SFX.goal();
          Core.spawnParticles(particles, shell.x, shell.y, '#facc15', 30);
          if (turn === 0) hp2 = Math.max(0, hp2 - 35);
          else hp1 = Math.max(0, hp1 - 35);
          updateUI();
          nextTurn();
        } else if (hitWall || shell.y >= 400 || shell.x < 0 || shell.x > 380) {
          SFX.capture();
          Core.spawnParticles(particles, shell.x, shell.y, '#f97316', 18);
          nextTurn();
        }
      }

      c.fillStyle = '#0c192c';
      c.fillRect(0, 0, 380, 450);
      c.fillStyle = '#14532d';
      c.fillRect(0, 400, 380, 50);

      c.fillStyle = '#64748b';
      c.fillRect(176, 275, 28, 125);

      const drawTank = (t, color, dir) => {
        c.fillStyle = color;
        c.fillRect(t.x - 22, t.y - 14, 44, 14);
        c.beginPath(); c.arc(t.x, t.y - 14, 12, Math.PI, 0); c.fill();
        c.strokeStyle = '#fde047';
        c.lineWidth = 5;
        c.beginPath(); c.moveTo(t.x, t.y - 16); c.lineTo(t.x + dir * 24, t.y - 26); c.stroke();
      };
      drawTank(t1, '#0284c7', 1);
      drawTank(t2, '#e11d48', -1);

      if (shell) {
        c.fillStyle = '#fde047';
        c.beginPath(); c.arc(shell.x, shell.y, 6, 0, Math.PI * 2); c.fill();
      }

      Core.updateAndDrawParticles(c, particles);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  },
  destroy() {
    cancelAnimationFrame(this.raf);
    clearTimeout(this.botTimer);
  }
};
