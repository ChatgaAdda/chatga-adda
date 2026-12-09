window.GameModules = window.GameModules || {};
window.GameModules.tug = {
  iv: null,
  init(ctx) {
    const isOnline = ctx.mode === 'online';
    const isBot = ctx.mode === 'offline_bot';
    let pos = 0, over = false, p1Rounds = 0, p2Rounds = 0;

    ctx.stage.innerHTML = `
      <div style="width:100%; max-width:380px; text-align:center; padding:12px;">
        <div style="background:#7f1d1d; padding:16px; border-radius:16px; border:2px solid #f43f5e; margin-bottom:14px;">
          <div style="font-weight:900; color:#fecdd3; margin-bottom:8px;">🔴 PLAYER 2 ZONE</div>
          <button id="tugP2Btn" style="width:100%; padding:18px; border:none; border-radius:14px; background:#e11d48; color:#fff; font-size:20px; font-weight:900; cursor:pointer;">👆 TAP TO PULL UP!</button>
        </div>

        <div style="background:#0f172a; border-radius:16px; padding:16px; border:2px solid #facc15; position:relative; height:170px; overflow:hidden;">
          <div style="position:absolute; left:0; right:0; top:50%; height:3px; background:#facc15;"></div>
          <div id="tugRope" style="position:absolute; left:50%; top:50%; transform:translate(-50%, -50%); transition:top 0.08s;">
            <div style="width:14px; height:110px; background:#d97706; border-radius:8px; margin:auto;"></div>
            <div style="width:34px; height:34px; background:#fde047; border-radius:50%; margin:-72px auto 0; border:4px solid #dc2626; box-shadow:0 0 16px #fde047;"></div>
          </div>
        </div>

        <div style="background:#0c4a6e; padding:16px; border-radius:16px; border:2px solid #38bdf8; margin-top:14px;">
          <button id="tugP1Btn" style="width:100%; padding:18px; border:none; border-radius:14px; background:#0284c7; color:#fff; font-size:20px; font-weight:900; cursor:pointer;">👇 TAP TO PULL DOWN!</button>
          <div style="font-weight:900; color:#bae6fd; margin-top:8px;">🔵 PLAYER 1 ZONE</div>
        </div>
      </div>
    `;

    const rope = document.getElementById('tugRope');
    const b1 = document.getElementById('tugP1Btn');
    const b2 = document.getElementById('tugP2Btn');

    ctx.setTurn(isOnline ? 'Tap Fast to Pull!' : 'Tap Rapidly!', '#b45309');

    const updateUI = () => {
      rope.style.top = (50 + pos * 0.42) + '%';
      if (isOnline) {
        ctx.updateScore(p1Rounds, p2Rounds, `P1 Wins: ${p1Rounds} | P2 Wins: ${p2Rounds}`);
      } else {
        ctx.updateScore(Math.max(0, pos), Math.max(0, -pos), `P1 Pull: ${Math.max(0, pos)} | P2 Pull: ${Math.max(0, -pos)}`);
      }
      if (!over && Math.abs(pos) >= 100) {
        if (isOnline) {
          if (pos >= 100) p1Rounds++;
          else p2Rounds++;
          SFX.goal();
          Core.toast(pos >= 100 ? '🔵 P1 এই রাউন্ড জিতল! পরের রাউন্ড শুরু...' : '🔴 P2 এই রাউন্ড জিতল! পরের রাউন্ড শুরু...');
          pos = 0;
          rope.style.top = '50%';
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
      pos += dir * 7;
      SFX.click();
      updateUI();
      if (isOnline && !fromRemote) ctx.syncMove({ type: 'pull', dir });
    };

    b1.onclick = () => {
      if (isOnline && ctx.mySlot !== 0) return Core.toast('⚠️ আপনি Player 2 (উপরের লাল বাটন চাপুন)');
      pull(1);
    };

    b2.onclick = () => {
      if (isBot) return;
      if (isOnline && ctx.mySlot !== 1) return Core.toast('⚠️ আপনি Player 1 (নিচের নীল বাটন চাপুন)');
      pull(-1);
    };

    this.onRemoteMove = (st) => {
      if (st.type === 'pull') pull(st.dir, true);
      else if (st.type === 'round_reset') {
        pos = 0;
        p1Rounds = st.p1Rounds || 0;
        p2Rounds = st.p2Rounds || 0;
        rope.style.top = '50%';
        ctx.updateScore(p1Rounds, p2Rounds, `P1 Wins: ${p1Rounds} | P2 Wins: ${p2Rounds}`);
      }
    };

    if (isBot) {
      this.iv = setInterval(() => {
        if (!over && !window.isGamePaused) pull(-1, true);
      }, 210);
    } else if (isOnline) {
      this.iv = setInterval(() => {
        if (!over && !window.isGamePaused && window.onlineAutoBot) {
          pull(ctx.mySlot === 0 ? 1 : -1, false);
        }
      }, 220);
    }
    updateUI();
  },
  destroy() {
    clearInterval(this.iv);
  }
};
