window.GameModules = window.GameModules || {};
window.GameModules.pong = {
  raf: null,
  init(ctx) {
    const isOnline = ctx.mode === 'online';
    const isBot = ctx.mode === 'offline_bot';
    const flipView = isOnline && ctx.mySlot === 1;
    let mission = Math.min(20, Math.max(1, ctx.startLevel || 1));
    let winTarget = isOnline ? 9999 : (2 + Math.ceil(mission / 4));
    let s1 = 0, s2 = 0, over = false;
    let lastNetSend = 0, lastPaddleSend = 0;

    ctx.stage.innerHTML = `<canvas id="pongCanvas" width="380" height="500" style="border-radius:16px; border:2px solid #38bdf8; touch-action:none;"></canvas>`;
    if (!isOnline) {
      ctx.controls.innerHTML = `<div id="pgMissionTxt" style="font-size:13px; font-weight:900; color:#fde047;">🏓 Mission ${mission}/20 • Target: ${winTarget} Goals</div>`;
    }
    const canvas = document.getElementById('pongCanvas');
    const c = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const p1 = { x: W / 2 - 42, y: H - 24, w: 84, h: 12 };
    const p2 = { x: W / 2 - 42, y: 12, w: 84, h: 12 };
    const ball = { x: W / 2, y: H / 2, r: 8, vx: 3.6, vy: 4.2 };
    const netBall = { x: W / 2, y: H / 2 };
    const particles = new Array();

    const resetBall = (dir = 1) => {
      ball.x = W / 2;
      ball.y = H / 2;
      const spdBoost = isOnline ? 1 : (1 + mission * 0.025);
      ball.vx = (Math.random() > 0.5 ? 1 : -1) * (2.6 + Math.random() * 1.4) * spdBoost;
      ball.vy = dir * 4.2 * spdBoost;
      netBall.x = ball.x;
      netBall.y = ball.y;
    };

    resetBall(1);
    ctx.setTurn(isOnline ? (ctx.mySlot === 0 ? 'Online (🔵 P1)' : 'Online (🔴 P2)') : `Mission ${mission}/20`, '#0284c7');
    ctx.updateScore(0, 0, isOnline ? 'P1: 0 | P2: 0' : `P1: 0/${winTarget} | P2: 0`);

    const movePaddle = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      let nx = ((clientX - rect.left) / rect.width) * W;
      const ny = ((clientY - rect.top) / rect.height) * H;
      if (flipView) nx = W - nx;

      const now = performance.now();
      if (isOnline) {
        if (ctx.mySlot === 0) {
          p1.x = Math.max(0, Math.min(W - p1.w, nx - p1.w / 2));
          if (now - lastPaddleSend > 28) {
            lastPaddleSend = now;
            ctx.syncMove({ type: 'paddle', slot: 0, x: Math.round(p1.x) });
          }
        } else {
          p2.x = Math.max(0, Math.min(W - p2.w, nx - p2.w / 2));
          if (now - lastPaddleSend > 28) {
            lastPaddleSend = now;
            ctx.syncMove({ type: 'paddle', slot: 1, x: Math.round(p2.x) });
          }
        }
      } else {
        if (ny > H / 2 || isBot) {
          p1.x = Math.max(0, Math.min(W - p1.w, nx - p1.w / 2));
        } else {
          p2.x = Math.max(0, Math.min(W - p2.w, nx - p2.w / 2));
        }
      }
    };

    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      for (let i = 0; i < e.touches.length; i++) {
        movePaddle(e.touches.item(i).clientX, e.touches.item(i).clientY);
      }
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (let i = 0; i < e.touches.length; i++) {
        movePaddle(e.touches.item(i).clientX, e.touches.item(i).clientY);
      }
    }, { passive: false });

    canvas.addEventListener('mousemove', (e) => {
      if (e.buttons === 1 || isBot || isOnline) movePaddle(e.clientX, e.clientY);
    });
    this.onRemoteMove = (st) => {
      if (!st) return;
      if (st.type === 'paddle') {
        if (st.slot === 0) p1.x = st.x;
        else p2.x = st.x;
      } else if (st.type === 'ball' && ctx.mySlot === 1) {
        netBall.x = st.bx;
        netBall.y = st.by;
        ball.vx = st.vx;
        ball.vy = st.vy;
        if (s1 !== st.s1 || s2 !== st.s2) {
          s1 = st.s1;
          s2 = st.s2;
          ball.x = netBall.x;
          ball.y = netBall.y;
          ctx.updateScore(s1, s2);
          SFX.goal();
        }
      }
    };

    const loop = (now) => {
      if (over) return;
      if (window.isGamePaused) {
        this.raf = requestAnimationFrame(loop);
        return;
      }

      if (isBot) {
        const botSpd = Math.min(5.6, 3.0 + mission * 0.12);
        const target = ball.x - p2.w / 2;
        p2.x += Math.sign(target - p2.x) * Math.min(Math.abs(target - p2.x), botSpd);
        p2.x = Math.max(0, Math.min(W - p2.w, p2.x));
      } else if (isOnline && window.onlineAutoBot) {
        const myPad = ctx.mySlot === 0 ? p1 : p2;
        const target = ball.x - myPad.w / 2;
        myPad.x += Math.sign(target - myPad.x) * Math.min(Math.abs(target - myPad.x), 4.5);
        myPad.x = Math.max(0, Math.min(W - myPad.w, myPad.x));
        if (now - lastPaddleSend > 40) {
          lastPaddleSend = now;
          ctx.syncMove({ type: 'paddle', slot: ctx.mySlot, x: Math.round(myPad.x) });
        }
      }

      if (!isOnline || ctx.mySlot === 0) {
        if (Math.abs(ball.vx) < 1.4) ball.vx = (ball.vx >= 0 ? 1 : -1) * 1.8;
        if (Math.abs(ball.vy) < 3.2) ball.vy = (ball.vy >= 0 ? 1 : -1) * 3.6;

        ball.x += ball.vx;
        ball.y += ball.vy;

        if (ball.x - ball.r <= 0) {
          ball.x = ball.r + 1;
          ball.vx = Math.abs(ball.vx);
          SFX.click();
        } else if (ball.x + ball.r >= W) {
          ball.x = W - ball.r - 1;
          ball.vx = -Math.abs(ball.vx);
          SFX.click();
        }

        if (ball.vy > 0 && ball.y + ball.r >= p1.y && ball.y - ball.r <= p1.y + p1.h && ball.x + ball.r >= p1.x && ball.x - ball.r <= p1.x + p1.w) {
          ball.y = p1.y - ball.r - 1;
          ball.vy = -Math.min(9.5, Math.abs(ball.vy) * 1.03);
          const hitOff = (ball.x - (p1.x + p1.w / 2)) / (p1.w / 2);
          ball.vx = Math.max(-6.5, Math.min(6.5, hitOff * 5.2 + (Math.random() - 0.5) * 0.6));
          SFX.move();
          Core.spawnParticles(particles, ball.x, p1.y, '#38bdf8', 12);
        }

        if (ball.vy < 0 && ball.y - ball.r <= p2.y + p2.h && ball.y + ball.r >= p2.y && ball.x + ball.r >= p2.x && ball.x - ball.r <= p2.x + p2.w) {
          ball.y = p2.y + p2.h + ball.r + 1;
          ball.vy = Math.min(9.5, Math.abs(ball.vy) * 1.03);
          const hitOff = (ball.x - (p2.x + p2.w / 2)) / (p2.w / 2);
          ball.vx = Math.max(-6.5, Math.min(6.5, hitOff * 5.2 + (Math.random() - 0.5) * 0.6));
          SFX.move();
          Core.spawnParticles(particles, ball.x, p2.y + p2.h, '#f43f5e', 12);
        }
        let scored = false;
        if (ball.y > H) {
          s2++;
          scored = true;
          SFX.goal();
          Core.spawnParticles(particles, ball.x, H - 10, '#f43f5e', 25);
          resetBall(-1);
        } else if (ball.y < 0) {
          s1++;
          scored = true;
          SFX.goal();
          Core.spawnParticles(particles, ball.x, 10, '#38bdf8', 25);
          resetBall(1);
        }

        ctx.updateScore(s1, s2, isOnline ? `P1: ${s1} | P2: ${s2}` : `P1: ${s1}/${winTarget} | P2: ${s2}`);
        if (isOnline && (scored || now - lastNetSend > 35)) {
          lastNetSend = now;
          ctx.syncMove({
            type: 'ball',
            bx: Math.round(ball.x),
            by: Math.round(ball.y),
            vx: Number(ball.vx.toFixed(2)),
            vy: Number(ball.vy.toFixed(2)),
            s1,
            s2
          });
        }
      } else {
        ball.x += ball.vx;
        ball.y += ball.vy;
        ball.x += (netBall.x - ball.x) * 0.35;
        ball.y += (netBall.y - ball.y) * 0.35;
        if (ball.vy < 0 && ball.y - ball.r <= p2.y + p2.h && ball.y + ball.r >= p2.y && ball.x + ball.r >= p2.x && ball.x - ball.r <= p2.x + p2.w) {
          ball.y = p2.y + p2.h + ball.r + 1;
          ball.vy = Math.abs(ball.vy);
        }
      }

      if (!isOnline && (s1 >= winTarget || s2 >= winTarget)) {
        if (s1 >= winTarget && mission < 20) {
          SFX.win();
          ctx.unlockLevel(mission + 1);
          Core.toast(`🎉 Mission ${mission} Cleared! পরবর্তী মিশন শুরু...`);
          mission += 1;
          winTarget = 2 + Math.ceil(mission / 4);
          s1 = 0; s2 = 0;
          ctx.setTurn(`Mission ${mission}/20`, '#0284c7');
          const mEl = document.getElementById('pgMissionTxt');
          if (mEl) mEl.innerText = `🏓 Mission ${mission}/20 • Target: ${winTarget} Goals`;
          resetBall(1);
        } else {
          over = true;
          ctx.onWin(s1 >= winTarget ? 'Player 1 (Ping Pong Master!)' : 'Player 2 (Red)');
        }
      }

      c.save();
      if (flipView) {
        c.translate(W, H);
        c.rotate(Math.PI);
      }

      c.fillStyle = '#06101f';
      c.fillRect(0, 0, W, H);
      c.strokeStyle = 'rgba(56,189,248,0.22)';
      c.setLineDash(new Array(8, 8));
      c.beginPath();
      c.moveTo(0, H / 2);
      c.lineTo(W, H / 2);
      c.stroke();
      c.setLineDash(new Array());

      c.fillStyle = '#38bdf8';
      c.fillRect(p1.x, p1.y, p1.w, p1.h);
      c.fillStyle = '#f43f5e';
      c.fillRect(p2.x, p2.y, p2.w, p2.h);

      c.fillStyle = '#fde047';
      c.beginPath();
      c.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      c.fill();

      Core.updateAndDrawParticles(c, particles);
      c.restore();

      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  },
  destroy() {
    cancelAnimationFrame(this.raf);
  }
};
