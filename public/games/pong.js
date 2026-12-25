window.GameModules = window.GameModules || {};
window.GameModules.pong = {
  raf: null,
  init(ctx) {
    const isOnline = ctx.mode === 'online';
    const isBot = ctx.mode === 'offline_bot';
    const flipView = isOnline && ctx.mySlot === 1;
    let mission = Math.min(20, Math.max(1, ctx.startLevel || 1));
    let winTarget = 10;
    let s1 = 0, s2 = 0, over = false;
    let lastNetSend = 0, lastPaddleSend = 0;

    if (ctx && ctx.unlockLevel) {
      for (let lv = 1; lv <= 20; lv++) ctx.unlockLevel(lv);
    }

    ctx.stage.innerHTML = `<canvas id="pongCanvas" width="380" height="480" style="width:100%; max-width:365px; height:auto; border-radius:16px; border:2px solid #38bdf8; touch-action:none;"></canvas>`;
    if (!isOnline) {
      ctx.controls.innerHTML = `<div id="pgMissionTxt" style="font-size:13px; font-weight:900; color:#fde047; padding-bottom:24px;">🏓 Mission ${mission}/20 • Bumper Curve Ping Pong (10 Goals)</div>`;
    } else {
      ctx.controls.innerHTML = '<div style="font-size:12px; font-weight:800; color:#38bdf8; padding-bottom:24px;">⚡ Curve Spin & Bumper Rally • First to 10 Goals!</div>';
    }
    const canvas = document.getElementById('pongCanvas');
    const c = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const p1 = { x: W / 2 - 44, px: W / 2 - 44, y: H - 24, w: 88, h: 13 };
    const p2 = { x: W / 2 - 44, px: W / 2 - 44, y: 11, w: 88, h: 13 };
    const bumpers = new Array({ x: 115, y: H / 2, r: 16 }, { x: 265, y: H / 2, r: 16 });
    const ball = { x: W / 2, y: H / 2, r: 8.5, vx: 4.5, vy: 5.6, spin: 0, trail: new Array() };
    const netBall = { x: W / 2, y: H / 2 };
    const particles = new Array();

    const resetBall = (dir = 1) => {
      ball.x = W / 2;
      ball.y = H / 2 + dir * 35;
      ball.spin = 0;
      ball.trail = new Array();
      const spdBoost = isOnline ? 1.1 : (1.06 + mission * 0.025);
      ball.vx = (Math.random() > 0.5 ? 1 : -1) * (3.2 + Math.random() * 1.4) * spdBoost;
      ball.vy = dir * 5.4 * spdBoost;
      netBall.x = ball.x;
      netBall.y = ball.y;
    };

    resetBall(1);
    ctx.setTurn(isOnline ? (ctx.mySlot === 0 ? 'Online (🔵 P1)' : 'Online (🔴 P2)') : 'First to 10 Goals!', '#0284c7');
    ctx.updateScore(0, 0, 'P1: 0/10 | P2: 0/10');

    const movePaddle = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      let nx = ((clientX - rect.left) / rect.width) * W;
      const ny = ((clientY - rect.top) / rect.height) * H;
      if (flipView) nx = W - nx;

      const now = performance.now();
      if (isOnline) {
        if (ctx.mySlot === 0) {
          p1.px = p1.x;
          p1.x = Math.max(4, Math.min(W - p1.w - 4, nx - p1.w / 2));
          if (now - lastPaddleSend > 20) {
            lastPaddleSend = now;
            ctx.syncMove({ type: 'paddle', slot: 0, x: Math.round(p1.x) });
          }
        } else {
          p2.px = p2.x;
          p2.x = Math.max(4, Math.min(W - p2.w - 4, nx - p2.w / 2));
          if (now - lastPaddleSend > 20) {
            lastPaddleSend = now;
            ctx.syncMove({ type: 'paddle', slot: 1, x: Math.round(p2.x) });
          }
        }
      } else {
        if (ny > H / 2 || isBot) {
          p1.px = p1.x;
          p1.x = Math.max(4, Math.min(W - p1.w - 4, nx - p1.w / 2));
        } else {
          p2.px = p2.x;
          p2.x = Math.max(4, Math.min(W - p2.w - 4, nx - p2.w / 2));
        }
      }
    };
    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      for (let i = 0; i < e.touches.length; i++) movePaddle(e.touches.item(i).clientX, e.touches.item(i).clientY);
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (let i = 0; i < e.touches.length; i++) movePaddle(e.touches.item(i).clientX, e.touches.item(i).clientY);
    }, { passive: false });

    canvas.addEventListener('mousemove', (e) => {
      if (e.buttons === 1 || isBot || isOnline) movePaddle(e.clientX, e.clientY);
    });

    this.onRemoteMove = (st) => {
      if (!st || over) return;
      if (st.type === 'win') {
        over = true;
        return ctx.onWin(st.winnerText);
      }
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
          ball.trail = new Array();
          ctx.updateScore(s1, s2, `P1: ${s1}/10 | P2: ${s2}/10`);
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
        const botSpd = Math.min(7.0, 4.1 + mission * 0.15);
        const target = ball.x - p2.w / 2;
        p2.px = p2.x;
        p2.x += Math.sign(target - p2.x) * Math.min(Math.abs(target - p2.x), botSpd);
        p2.x = Math.max(4, Math.min(W - p2.w - 4, p2.x));
      } else if (isOnline && window.onlineAutoBot) {
        const myPad = ctx.mySlot === 0 ? p1 : p2;
        const target = ball.x - myPad.w / 2;
        myPad.x += Math.sign(target - myPad.x) * Math.min(Math.abs(target - myPad.x), 5.8);
        myPad.x = Math.max(4, Math.min(W - myPad.w - 4, myPad.x));
        if (now - lastPaddleSend > 28) {
          lastPaddleSend = now;
          ctx.syncMove({ type: 'paddle', slot: ctx.mySlot, x: Math.round(myPad.x) });
        }
      }

      if (!isOnline || ctx.mySlot === 0) {
        ball.vx += ball.spin * 0.04;
        ball.spin *= 0.985;
        if (Math.abs(ball.vx) < 2.1) ball.vx = (ball.vx >= 0 ? 1 : -1) * 2.5;
        if (Math.abs(ball.vy) < 4.6) ball.vy = (ball.vy >= 0 ? 1 : -1) * 5.0;

        ball.x += ball.vx;
        ball.y += ball.vy;

        if (ball.x - ball.r <= 4) {
          ball.x = ball.r + 5;
          ball.vx = Math.abs(ball.vx);
          SFX.click();
        } else if (ball.x + ball.r >= W - 4) {
          ball.x = W - ball.r - 5;
          ball.vx = -Math.abs(ball.vx);
          SFX.click();
        }

        for (const bmp of bumpers) {
          const dx = ball.x - bmp.x;
          const dy = ball.y - bmp.y;
          const dist = Math.hypot(dx, dy);
          const minD = ball.r + bmp.r;
          if (dist > 0 && dist < minD) {
            const nx = dx / dist;
            const ny = dy / dist;
            ball.x = bmp.x + nx * (minD + 1);
            ball.y = bmp.y + ny * (minD + 1);
            const spd = Math.min(12, Math.hypot(ball.vx, ball.vy) * 1.06);
            ball.vx = nx * spd;
            ball.vy = ny * spd;
            SFX.coin();
            Core.spawnParticles(particles, bmp.x, bmp.y, '#a855f7', 12);
          }
        }
        if (ball.vy > 0 && ball.y + ball.r >= p1.y && ball.y - ball.r <= p1.y + p1.h && ball.x + ball.r >= p1.x && ball.x - ball.r <= p1.x + p1.w) {
          ball.y = p1.y - ball.r - 1;
          ball.vy = -Math.min(12.2, Math.abs(ball.vy) * 1.04);
          const hitOff = (ball.x - (p1.x + p1.w / 2)) / (p1.w / 2);
          const padVel = p1.x - p1.px;
          ball.spin = Math.max(-2.5, Math.min(2.5, padVel * 0.14));
          ball.vx = Math.max(-8.0, Math.min(8.0, hitOff * 6.5 + padVel * 0.25));
          SFX.move();
          Core.spawnParticles(particles, ball.x, p1.y, '#38bdf8', 15);
        }

        if (ball.vy < 0 && ball.y - ball.r <= p2.y + p2.h && ball.y + ball.r >= p2.y && ball.x + ball.r >= p2.x && ball.x - ball.r <= p2.x + p2.w) {
          ball.y = p2.y + p2.h + ball.r + 1;
          ball.vy = Math.min(12.2, Math.abs(ball.vy) * 1.04);
          const hitOff = (ball.x - (p2.x + p2.w / 2)) / (p2.w / 2);
          const padVel = p2.x - p2.px;
          ball.spin = Math.max(-2.5, Math.min(2.5, padVel * 0.14));
          ball.vx = Math.max(-8.0, Math.min(8.0, hitOff * 6.5 + padVel * 0.25));
          SFX.move();
          Core.spawnParticles(particles, ball.x, p2.y + p2.h, '#f43f5e', 15);
        }

        let scored = false;
        if (ball.y > H) {
          s2++;
          scored = true;
          SFX.goal();
          Core.spawnParticles(particles, ball.x, H - 10, '#f43f5e', 28);
          resetBall(-1);
        } else if (ball.y < 0) {
          s1++;
          scored = true;
          SFX.goal();
          Core.spawnParticles(particles, ball.x, 10, '#38bdf8', 28);
          resetBall(1);
        }

        ctx.updateScore(s1, s2, `P1: ${s1}/10 | P2: ${s2}/10`);
        if (isOnline && (scored || now - lastNetSend > 22)) {
          lastNetSend = now;
          ctx.syncMove({ type: 'ball', bx: Math.round(ball.x), by: Math.round(ball.y), vx: Number(ball.vx.toFixed(2)), vy: Number(ball.vy.toFixed(2)), s1, s2 });
        }
      } else {
        ball.x += ball.vx;
        ball.y += ball.vy;
        ball.x += (netBall.x - ball.x) * 0.55;
        ball.y += (netBall.y - ball.y) * 0.55;
        if (ball.vy < 0 && ball.y - ball.r <= p2.y + p2.h && ball.y + ball.r >= p2.y && ball.x + ball.r >= p2.x && ball.x - ball.r <= p2.x + p2.w) {
          ball.y = p2.y + p2.h + ball.r + 1;
          ball.vy = Math.abs(ball.vy);
        }
      }

      ball.trail.push({ x: ball.x, y: ball.y });
      if (ball.trail.length > 8) ball.trail.shift();

      if (s1 >= winTarget || s2 >= winTarget) {
        over = true;
        const winTxt = s1 >= winTarget ? '🔵 Player 1 (Ping Pong Master!)' : (isBot ? '🤖 Smart Bot' : '🔴 Player 2 (Red)');
        if (isOnline) ctx.syncMove({ type: 'win', winnerText: winTxt });
        else if (s1 >= winTarget && mission < 20) ctx.unlockLevel(mission + 1);
        return ctx.onWin(winTxt);
      }

      c.save();
      if (flipView) { c.translate(W, H); c.rotate(Math.PI); }

      const bg = c.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#071326'); bg.addColorStop(0.5, '#0b1d3a'); bg.addColorStop(1, '#071326');
      c.fillStyle = bg; c.fillRect(0, 0, W, H);

      c.strokeStyle = 'rgba(56,189,248,0.45)'; c.lineWidth = 3;
      c.strokeRect(3, 3, W - 6, H - 6);

      c.strokeStyle = 'rgba(253,224,71,0.28)'; c.lineWidth = 2; c.setLineDash(new Array(10, 8));
      c.beginPath(); c.moveTo(4, H / 2); c.lineTo(W - 4, H / 2); c.stroke(); c.setLineDash(new Array());
      c.beginPath(); c.arc(W / 2, H / 2, 46, 0, Math.PI * 2); c.stroke();

      bumpers.forEach((bmp) => {
        c.fillStyle = '#7e22ce'; c.beginPath(); c.arc(bmp.x, bmp.y, bmp.r, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#fde047'; c.lineWidth = 2.5; c.stroke();
      });

      c.fillStyle = '#38bdf8'; c.beginPath(); c.roundRect(p1.x, p1.y, p1.w, p1.h, 6); c.fill();
      c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; c.stroke();

      c.fillStyle = '#f43f5e'; c.beginPath(); c.roundRect(p2.x, p2.y, p2.w, p2.h, 6); c.fill();
      c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; c.stroke();

      ball.trail.forEach((tr, ti) => {
        c.fillStyle = `rgba(253, 224, 71, ${(ti + 1) * 0.06})`;
        c.beginPath(); c.arc(tr.x, tr.y, ball.r * ((ti + 1) / 9), 0, Math.PI * 2); c.fill();
      });

      c.fillStyle = '#fde047'; c.beginPath(); c.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; c.stroke();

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
