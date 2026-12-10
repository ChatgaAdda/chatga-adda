window.GameModules = window.GameModules || {};
window.GameModules.tug = {
  iv: null,
  init(ctx) {
    const isOnline = ctx.mode === 'online';
    const isBot = ctx.mode === 'offline_bot';
    const flipView = isOnline && ctx.mySlot === 1;
    let pos = 0, over = false, p1Rounds = 0, p2Rounds = 0;

    ctx.stage.innerHTML = isOnline ? `
      <div style="width:100%; max-width:390px; text-align:center; padding:6px;">
        <div style="background:${flipView ? '#0c4a6e' : '#7f1d1d'}; padding:10px; border-radius:14px; border:2px solid ${flipView ? '#38bdf8' : '#f43f5e'}; margin-bottom:8px;">
          <div style="font-weight:900; color:#fff; font-size:14px;">${flipView ? '🔵 OPPONENT (P1)' : '🔴 OPPONENT (P2)'}</div>
        </div>
        <div style="background:#0f172a; border-radius:16px; border:2.5px solid #facc15; position:relative; height:245px; overflow:hidden;">
          <div style="position:absolute; left:0; right:0; top:18%; border-top:1.5px dashed rgba(244,63,94,0.6);"></div>
          <div style="position:absolute; left:0; right:0; top:50%; height:3px; background:#facc15;"></div>
          <div style="position:absolute; left:0; right:0; top:82%; border-top:1.5px dashed rgba(56,189,248,0.6);"></div>
          <div id="tugRope" style="position:absolute; left:50%; top:50%; transform:translate(-50%, -50%); transition:top 0.06s;">
            <div style="width:16px; height:210px; background:linear-gradient(180deg,#f59e0b,#b45309); border-radius:8px; margin:auto;"></div>
            <div style="width:36px; height:36px; background:#fde047; border-radius:50%; margin:-123px auto 0; border:4px solid #dc2626; box-shadow:0 0 18px #fde047;"></div>
          </div>
        </div>
        <div style="background:${flipView ? '#7f1d1d' : '#0c4a6e'}; padding:12px; border-radius:16px; border:2px solid ${flipView ? '#f43f5e' : '#38bdf8'}; margin-top:8px;">
          <button id="tugMyOnlineBtn" style="width:100%; padding:20px; border:none; border-radius:14px; background:${flipView ? '#e11d48' : '#0284c7'}; color:#fff; font-size:20px; font-weight:900; touch-action:manipulation;">👇 TAP FAST TO PULL!</button>
        </div>
      </div>
    ` : `
      <div style="width:100%; max-width:390px; text-align:center; padding:6px;">
        <div style="background:#7f1d1d; padding:10px; border-radius:14px; border:2px solid #f43f5e; margin-bottom:8px; transform:rotate(180deg);">
          <button id="tugP2Btn" style="width:100%; padding:18px; border:none; border-radius:12px; background:#e11d48; color:#fff; font-size:19px; font-weight:900; touch-action:manipulation;">👇 P2 TAP TO PULL!</button>
        </div>
        <div style="background:#0f172a; border-radius:16px; border:2.5px solid #facc15; position:relative; height:235px; overflow:hidden;">
          <div style="position:absolute; left:0; right:0; top:16%; border-top:1.5px dashed rgba(244,63,94,0.65);"></div>
          <div style="position:absolute; left:0; right:0; top:50%; height:3px; background:#facc15;"></div>
          <div style="position:absolute; left:0; right:0; top:84%; border-top:1.5px dashed rgba(56,189,248,0.65);"></div>
          <div id="tugRope" style="position:absolute; left:50%; top:50%; transform:translate(-50%, -50%); transition:top 0.06s;">
            <div style="width:16px; height:200px; background:linear-gradient(180deg,#f59e0b,#b45309); border-radius:8px; margin:auto;"></div>
            <div style="width:36px; height:36px; background:#fde047; border-radius:50%; margin:-118px auto 0; border:4px solid #dc2626; box-shadow:0 0 18px #fde047;"></div>
          </div>
        </div>
        <div style="background:#0c4a6e; padding:10px; border-radius:14px; border:2px solid #38bdf8; margin-top:8px;">
          <button id="tugP1Btn" style="width:100%; padding:18px; border:none; border-radius:12px; background:#0284c7; color:#fff; font-size:19px; font-weight:900; touch-action:manipulation;">👇 P1 TAP TO PULL!</button>
        </div>
      </div>
    `;

    const rope = document.getElementById('tugRope');
    ctx.setTurn(isOnline ? 'Tap Fast to Pull!' : 'Multi-Touch Tug!', '#b45309');

    const updateUI = () => {
      const visualPos = flipView ? -pos : pos;
      rope.style.top = (50 + visualPos * 0.34) + '%';
      if (isOnline) {
        ctx.updateScore(p1Rounds, p2Rounds, `P1 Wins: ${p1Rounds} | P2 Wins: ${p2Rounds}`);
      } else {
        ctx.updateScore(Math.max(0, pos), Math.max(0, -pos), `P1: ${Math.max(0, pos)} | P2: ${Math.max(0, -pos)}`);
      }
      if (!over && Math.abs(pos) >= 100) {
        if (isOnline) {
          if (pos >= 100) p1Rounds++; else p2Rounds++;
          SFX.goal();
          Core.toast(pos >= 100 ? '🔵 P1 রাউন্ড জিতল! পরের রাউন্ড...' : '🔴 P2 রাউন্ড জিতল! পরের রাউন্ড...');
          pos = 0; rope.style.top = '50%';
          ctx.updateScore(p1Rounds, p2Rounds, `P1 Wins: ${p1Rounds} | P2 Wins: ${p2Rounds}`);
          ctx.syncMove({ type: 'round_reset', p1Rounds, p2Rounds });
        } else {
          over = true;
          ctx.onWin(pos >= 100 ? 'Player 1 (Blue)' : 'Player 2 (Red)');
        }
      }
    };

    const pull = (dir, fromRemote = false) => {
      if (over || window.isGamePaused) return;
      pos += dir * 6;
      SFX.click();
      updateUI();
      if (isOnline && !fromRemote) ctx.syncMove({ type: 'pull', dir });
    };

    const bindMultiTap = (el, fn) => {
      if (!el) return;
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); fn(); });
    };

    if (isOnline) {
      bindMultiTap(document.getElementById('tugMyOnlineBtn'), () => pull(ctx.mySlot === 0 ? 1 : -1, false));
    } else {
      bindMultiTap(document.getElementById('tugP1Btn'), () => pull(1));
      bindMultiTap(document.getElementById('tugP2Btn'), () => { if (!isBot) pull(-1); });
    }

    this.onRemoteMove = (st) => {
      if (st.type === 'pull') pull(st.dir, true);
      else if (st.type === 'round_reset') {
        pos = 0; p1Rounds = st.p1Rounds || 0; p2Rounds = st.p2Rounds || 0;
        rope.style.top = '50%';
        ctx.updateScore(p1Rounds, p2Rounds, `P1 Wins: ${p1Rounds} | P2 Wins: ${p2Rounds}`);
      }
    };

    if (isBot) {
      this.iv = setInterval(() => { if (!over && !window.isGamePaused) pull(-1, true); }, 200);
    } else if (isOnline) {
      this.iv = setInterval(() => {
        if (!over && !window.isGamePaused && window.onlineAutoBot) pull(ctx.mySlot === 0 ? 1 : -1, false);
      }, 210);
    }
    updateUI();
  },
  destroy() { clearInterval(this.iv); }
};
