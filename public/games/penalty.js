window.GameModules = window.GameModules || {};
window.GameModules.penalty = {
  raf: null,
  botTimer: null,
  init(ctx) {
    const isOnline = ctx.mode === 'online';
    const isBot = ctx.mode === 'offline_bot';
    const maxShots = isOnline ? 9999 : 5;
    let s1 = 0, s2 = 0, turn = 0, shots1 = 0, shots2 = 0;
    let phase = 'aim';
    let aimX = 190, aimDir = 1, keeperX = 190, keeperTarget = 190;
    let ball = { x: 190, y: 405, r: 13, vx: 0, vy: 0 };
    const particles = [];

    ctx.stage.innerHTML = `<canvas id="penCanvas" width="380" height="470" style="border-radius:16px; border:2px solid #22c55e; touch-action:none;"></canvas>`;
    ctx.controls.innerHTML = `<button class="full-btn btn-gold" id="penShootBtn" style="margin:0;">⚽ KICK BALL</button>`;
    const canvas = document.getElementById('penCanvas');
    const c = canvas.getContext('2d');
    const shootBtn = document.getElementById('penShootBtn');

    const updateLabel = () => {
      ctx.updateScore(s1, s2, `P1: ${s1} (${shots1}) | P2: ${s2} (${shots2})`);
      if (phase === 'over') return;
      ctx.setTurn(turn === 0 ? 'Player 1 Kick' : 'Player 2 Kick', turn === 0 ? '#0284c7' : '#e11d48');
    };

    const nextTurn = () => {
      if (!isOnline && shots1 >= maxShots && shots2 >= maxShots && s1 !== s2) {
        phase = 'over';
        ctx.onWin(s1 > s2 ? 'Player 1' : 'Player 2');
        return;
      }
      turn = 1 - turn;
      phase = 'aim';
      ball = { x: 190, y: 405, r: 13, vx: 0, vy: 0 };
      keeperX = 190;
      updateLabel();
      if (isBot && turn === 1) {
        clearTimeout(this.botTimer);
        this.botTimer = setTimeout(() => {
          if (window.isGamePaused) { nextTurn(); return; }
          aimX = 75 + Math.random() * 230;
          keeperTarget = 75 + Math.random() * 230;
          launchShot(aimX, keeperTarget, true);
        }, 900);
      }
    };

    const launchShot = (tx, kx, fromRemote = false) => {
      if (phase !== 'aim' || window.isGamePaused) return;
      phase = 'flying';
      aimX = tx;
      keeperTarget = kx;
      ball.vx = (tx - ball.x) / 28;
      ball.vy = (92 - ball.y) / 28;
      SFX.move();
      if (isOnline && !fromRemote) {
        ctx.syncMove({ type: 'shot', tx, kx });
      }
    };

    const triggerKick = () => {
      if (phase !== 'aim' || window.isGamePaused) return;
      if (isOnline && turn !== ctx.mySlot) return Core.toast('⏳ প্রতিপক্ষের শটের পালা!');
      if (isBot && turn === 1) return;
      const kx = 70 + Math.random() * 240;
      launchShot(aimX, kx, false);
    };

    shootBtn.onclick = triggerKick;
    canvas.onclick = triggerKick;

    this.onRemoteMove = (st) => {
      if (st.type === 'shot') {
        launchShot(st.tx, st.kx, true);
      }
    };

    updateLabel();

    const loop = () => {
      if (phase === 'over') return;
      if (window.isGamePaused) {
        this.raf = requestAnimationFrame(loop);
        return;
      }

      if (phase === 'aim') {
        aimX += aimDir * 4.5;
        if (aimX > 315) { aimX = 315; aimDir = -1; }
        if (aimX < 65) { aimX = 65; aimDir = 1; }

        if (isOnline && window.onlineAutoBot && turn === ctx.mySlot) {
          const tx = 75 + Math.random() * 230;
          const kx = 75 + Math.random() * 230;
          launchShot(tx, kx, false);
        }
      } else if (phase === 'flying') {
        ball.x += ball.vx;
        ball.y += ball.vy;
        keeperX += (keeperTarget - keeperX) * 0.14;

        if (ball.y <= 95) {
          phase = 'result';
          if (turn === 0) shots1++; else shots2++;
          const saved = Math.abs(ball.x - keeperX) < 34;
          const inPost = ball.x > 62 && ball.x < 318;
          if (inPost && !saved) {
            if (turn === 0) s1++; else s2++;
            SFX.goal();
            Core.spawnParticles(particles, ball.x, ball.y, '#fde047', 26);
            Core.toast('⚽ GOAL!! দুর্দান্ত শট!');
          } else {
            SFX.capture();
            Core.spawnParticles(particles, ball.x, ball.y, '#f43f5e', 18);
            Core.toast(saved ? '🧤 SAVED! গোলকিপার ধরে ফেলেছে!' : '❌ MISS! পোস্টের বাইরে!');
          }
          updateLabel();
          setTimeout(nextTurn, 1100);
        }
      }

      c.fillStyle = '#064e3b';
      c.fillRect(0, 0, 380, 470);
      c.fillStyle = 'rgba(255,255,255,0.06)';
      for (let y = 0; y < 470; y += 46) c.fillRect(0, y, 380, 23);

      c.strokeStyle = '#ffffff';
      c.lineWidth = 6;
      c.strokeRect(60, 48, 260, 52);

      c.fillStyle = '#f59e0b';
      c.fillRect(keeperX - 26, 82, 52, 16);
      c.fillStyle = '#fef3c7';
      c.beginPath(); c.arc(keeperX, 75, 9, 0, Math.PI * 2); c.fill();

      if (phase === 'aim') {
        c.strokeStyle = '#fde047';
        c.lineWidth = 3;
        c.beginPath(); c.arc(aimX, 85, 13, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.moveTo(aimX - 18, 85); c.lineTo(aimX + 18, 85); c.stroke();
      }

      c.fillStyle = '#ffffff';
      c.beginPath(); c.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#0f172a'; c.lineWidth = 2; c.stroke();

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
