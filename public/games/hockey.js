window.GameModules = window.GameModules || {};
window.GameModules.hockey = {
  raf: null,
  init(ctx) {
    const isOnline = ctx.mode === 'online';
    const isBot = ctx.mode === 'offline_bot';
    const flipView = isOnline && ctx.mySlot === 1;
    const winTarget = isOnline ? 9999 : 5;
    let s1 = 0, s2 = 0, over = false;
    let lastNetSend = 0, lastMalletSend = 0;

    ctx.stage.innerHTML = `<canvas id="hockeyCanvas" width="380" height="520" style="border-radius:16px; border:2px solid #22c55e; touch-action:none;"></canvas>`;
    const canvas = document.getElementById('hockeyCanvas');
    const c = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height, goalW = 130;
    const m1 = { x: W / 2, y: H - 70, r: 24, vx: 0, vy: 0 };
    const m2 = { x: W / 2, y: 70, r: 24, vx: 0, vy: 0 };
    const puck = { x: W / 2, y: H / 2, r: 15, vx: 0, vy: 0 };
    const netPuck = { x: W / 2, y: H / 2 };
    const particles = new Array();

    const resetPuck = () => {
      puck.x = W / 2;
      puck.y = H / 2;
      puck.vx = 0;
      puck.vy = 0;
      netPuck.x = puck.x;
      netPuck.y = puck.y;
    };

    ctx.setTurn(isOnline ? 'Air Hockey Live' : 'Drag Mallet to Strike!', '#15803d');

    const handleMove = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      let nx = ((clientX - rect.left) / rect.width) * W;
      let ny = ((clientY - rect.top) / rect.height) * H;
      if (flipView) {
        nx = W - nx;
        ny = H - ny;
      }

      const now = performance.now();
      if (isOnline) {
        if (ctx.mySlot === 0) {
          const tx = Math.max(m1.r, Math.min(W - m1.r, nx));
          const ty = Math.max(H / 2 + m1.r, Math.min(H - m1.r, ny));
          m1.vx = tx - m1.x; m1.vy = ty - m1.y;
          m1.x = tx; m1.y = ty;
          if (now - lastMalletSend > 40) {
            lastMalletSend = now;
            ctx.syncMove({ type: 'mallet', slot: 0, x: Math.round(m1.x), y: Math.round(m1.y) });
          }
        } else {
          const tx = Math.max(m2.r, Math.min(W - m2.r, nx));
          const ty = Math.max(m2.r, Math.min(H / 2 - m2.r, ny));
          m2.vx = tx - m2.x; m2.vy = ty - m2.y;
          m2.x = tx; m2.y = ty;
          if (now - lastMalletSend > 40) {
            lastMalletSend = now;
            ctx.syncMove({ type: 'mallet', slot: 1, x: Math.round(m2.x), y: Math.round(m2.y) });
          }
        }
      } else {
        if (ny >= H / 2 || isBot) {
          const tx = Math.max(m1.r, Math.min(W - m1.r, nx));
          const ty = Math.max(H / 2 + m1.r, Math.min(H - m1.r, ny));
          m1.vx = tx - m1.x; m1.vy = ty - m1.y;
          m1.x = tx; m1.y = ty;
        } else {
          const tx = Math.max(m2.r, Math.min(W - m2.r, nx));
          const ty = Math.max(m2.r, Math.min(H / 2 - m2.r, ny));
          m2.vx = tx - m2.x; m2.vy = ty - m2.y;
          m2.x = tx; m2.y = ty;
        }
      }
    };

    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (let i = 0; i < e.touches.length; i++) {
        handleMove(e.touches.item(i).clientX, e.touches.item(i).clientY);
      }
    }, { passive: false });

    canvas.addEventListener('mousemove', (e) => {
      if (e.buttons === 1 || isBot || isOnline) handleMove(e.clientX, e.clientY);
    });

    this.onRemoteMove = (st) => {
      if (!st) return;
      if (st.type === 'mallet') {
        if (st.slot === 0) { m1.x = st.x; m1.y = st.y; }
        else { m2.x = st.x; m2.y = st.y; }
      } else if (st.type === 'puck' && ctx.mySlot === 1) {
        netPuck.x = st.px;
        netPuck.y = st.py;
        puck.vx = st.vx;
        puck.vy = st.vy;
        if (s1 !== st.s1 || s2 !== st.s2) {
          s1 = st.s1;
          s2 = st.s2;
          ctx.updateScore(s1, s2);
          SFX.goal();
        }
      }
    };

    const collideMallet = (m) => {
      const dx = puck.x - m.x, dy = puck.y - m.y;
      const dist = Math.hypot(dx, dy);
      if (dist < puck.r + m.r && dist > 0) {
        const nx = dx / dist, ny = dy / dist;
        puck.x = m.x + nx * (puck.r + m.r + 1);
        puck.y = m.y + ny * (puck.r + m.r + 1);
        const power = Math.min(13, Math.max(6.5, Math.hypot(m.vx, m.vy) * 1.15));
        puck.vx = nx * power + m.vx * 0.3;
        puck.vy = ny * power + m.vy * 0.3;
        SFX.move();
        Core.spawnParticles(particles, puck.x, puck.y, '#fde047', 12);
      }
    };

    const loop = (now) => {
      if (over) return;
      if (window.isGamePaused) {
        this.raf = requestAnimationFrame(loop);
        return;
      }

      if (isBot) {
        const tx = puck.y < H / 2 ? puck.x : W / 2;
        const ty = puck.y < H / 2 ? Math.min(H / 2 - 30, puck.y - 10) : 70;
        m2.vx = (tx - m2.x) * 0.08;
        m2.vy = (ty - m2.y) * 0.08;
        m2.x = Math.max(m2.r, Math.min(W - m2.r, m2.x + m2.vx));
        m2.y = Math.max(m2.r, Math.min(H / 2 - m2.r, m2.y + m2.vy));
      } else if (isOnline && window.onlineAutoBot) {
        const myM = ctx.mySlot === 0 ? m1 : m2;
        const inMyHalf = ctx.mySlot === 0 ? (puck.y > H / 2) : (puck.y < H / 2);
        const tx = inMyHalf ? puck.x : W / 2;
        const ty = inMyHalf
          ? (ctx.mySlot === 0 ? Math.max(H / 2 + 30, puck.y + 10) : Math.min(H / 2 - 30, puck.y - 10))
          : (ctx.mySlot === 0 ? H - 70 : 70);
        myM.vx = (tx - myM.x) * 0.12;
        myM.vy = (ty - myM.y) * 0.12;
        myM.x = Math.max(myM.r, Math.min(W - myM.r, myM.x + myM.vx));
        myM.y = ctx.mySlot === 0
          ? Math.max(H / 2 + myM.r, Math.min(H - myM.r, myM.y + myM.vy))
          : Math.max(myM.r, Math.min(H / 2 - myM.r, myM.y + myM.vy));
        if (now - lastMalletSend > 50) {
          lastMalletSend = now;
          ctx.syncMove({ type: 'mallet', slot: ctx.mySlot, x: Math.round(myM.x), y: Math.round(myM.y) });
        }
      }

      if (!isOnline || ctx.mySlot === 0) {
        puck.x += puck.vx;
        puck.y += puck.vy;
        puck.vx *= 0.992;
        puck.vy *= 0.992;

        if (puck.x - puck.r < 0) { puck.x = puck.r; puck.vx *= -0.9; SFX.click(); }
        if (puck.x + puck.r > W) { puck.x = W - puck.r; puck.vx *= -0.9; SFX.click(); }

        const inGoalX = Math.abs(puck.x - W / 2) < goalW / 2;
        let scored = false;
        if (puck.y - puck.r < 0) {
          if (inGoalX) {
            s1++;
            scored = true;
            SFX.goal();
            Core.spawnParticles(particles, puck.x, 12, '#38bdf8', 28);
            resetPuck();
          } else {
            puck.y = puck.r;
            puck.vy *= -0.9;
          }
        }
        if (puck.y + puck.r > H) {
          if (inGoalX) {
            s2++;
            scored = true;
            SFX.goal();
            Core.spawnParticles(particles, puck.x, H - 12, '#f43f5e', 28);
            resetPuck();
          } else {
            puck.y = H - puck.r;
            puck.vy *= -0.9;
          }
        }

        collideMallet(m1);
        collideMallet(m2);
        m1.vx *= 0.5; m1.vy *= 0.5;
        m2.vx *= 0.5; m2.vy *= 0.5;

        ctx.updateScore(s1, s2);
        if (isOnline && (scored || now - lastNetSend > 50)) {
          lastNetSend = now;
          ctx.syncMove({
            type: 'puck',
            px: Math.round(puck.x),
            py: Math.round(puck.y),
            vx: Number(puck.vx.toFixed(2)),
            vy: Number(puck.vy.toFixed(2)),
            s1,
            s2
          });
        }
      } else {
        puck.x += puck.vx;
        puck.y += puck.vy;
        puck.vx *= 0.992;
        puck.vy *= 0.992;
        puck.x += (netPuck.x - puck.x) * 0.35;
        puck.y += (netPuck.y - puck.y) * 0.35;
      }

      if (!isOnline && (s1 >= winTarget || s2 >= winTarget)) {
        over = true;
        ctx.onWin(s1 >= winTarget ? 'Player 1 (Blue)' : 'Player 2 (Red)');
      }

      c.save();
      if (flipView) {
        c.translate(W, H);
        c.rotate(Math.PI);
      }

      c.fillStyle = '#071b16';
      c.fillRect(0, 0, W, H);
      c.strokeStyle = 'rgba(255,255,255,0.2)';
      c.lineWidth = 3;
      c.beginPath(); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke();
      c.beginPath(); c.arc(W / 2, H / 2, 48, 0, Math.PI * 2); c.stroke();

      c.fillStyle = '#fde047';
      c.fillRect(W / 2 - goalW / 2, 0, goalW, 8);
      c.fillRect(W / 2 - goalW / 2, H - 8, goalW, 8);

      const drawDisc = (obj, color, ring) => {
        c.fillStyle = color;
        c.beginPath(); c.arc(obj.x, obj.y, obj.r, 0, Math.PI * 2); c.fill();
        c.strokeStyle = ring; c.lineWidth = 3; c.stroke();
      };
      drawDisc(m1, '#0284c7', '#bae6fd');
      drawDisc(m2, '#e11d48', '#fecdd3');
      drawDisc(puck, '#facc15', '#ffffff');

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
