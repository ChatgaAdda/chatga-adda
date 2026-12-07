window.GameModules = window.GameModules || {};

window.GameModules.spaceimpact = {
  init(api) {
    this.api = api;
    api.stage.innerHTML = `
      <div style="background:#334155; padding:12px; border-radius:18px; border:3px solid #64748b; box-shadow:0 10px 25px rgba(0,0,0,0.6);">
        <div style="text-align:center; font-size:10.5px; font-weight:900; color:#cbd5e1; letter-spacing:2px; margin-bottom:5px;">NOKIA SPACE IMPACT • CHATGA LCD</div>
        <canvas id="spaceCanvas" width="320" height="230" style="background:#9BBC0F; border:4px solid #0f380f; border-radius:6px; display:block;"></canvas>
      </div>
    `;
    this.canvas = document.getElementById('spaceCanvas');
    this.ctx = this.canvas.getContext('2d');

    api.controls.innerHTML = `
      <div style="display:flex; justify-content:space-between; font-size:12px; font-weight:800; color:#fde047; margin-bottom:8px;">
        <span id="spHud">❤️3 • ⚡Beam: 2</span>
        <span id="spPlayer">P1 (রাউজান)</span>
      </div>
      <div style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
        <div style="display:grid; grid-template-columns:repeat(3, 46px); gap:4px;">
          <div></div><button class="btn-dark" style="padding:10px; font-size:15px;" ontouchstart="GameModules.spaceimpact.keys.up=true" ontouchend="GameModules.spaceimpact.keys.up=false" onmousedown="GameModules.spaceimpact.keys.up=true" onmouseup="GameModules.spaceimpact.keys.up=false">⬆️</button><div></div>
          <button class="btn-dark" style="padding:10px; font-size:15px;" ontouchstart="GameModules.spaceimpact.keys.left=true" ontouchend="GameModules.spaceimpact.keys.left=false" onmousedown="GameModules.spaceimpact.keys.left=true" onmouseup="GameModules.spaceimpact.keys.left=false">⬅️</button>
          <button class="btn-dark" style="padding:10px; font-size:15px;" ontouchstart="GameModules.spaceimpact.keys.down=true" ontouchend="GameModules.spaceimpact.keys.down=false" onmousedown="GameModules.spaceimpact.keys.down=true" onmouseup="GameModules.spaceimpact.keys.down=false">⬇️</button>
          <button class="btn-dark" style="padding:10px; font-size:15px;" ontouchstart="GameModules.spaceimpact.keys.right=true" ontouchend="GameModules.spaceimpact.keys.right=false" onmousedown="GameModules.spaceimpact.keys.right=true" onmouseup="GameModules.spaceimpact.keys.right=false">➡️</button>
        </div>
        <div style="display:flex; flex-direction:column; gap:8px; flex:1;">
          <button class="btn-royal" style="padding:13px; border:none; border-radius:12px; font-weight:900; font-size:14px; color:#fff;" ontouchstart="GameModules.spaceimpact.fire()" onclick="GameModules.spaceimpact.fire()">🔥 FIRE</button>
          <button class="btn-gold" style="padding:11px; border:none; border-radius:12px; font-weight:900; font-size:13px;" ontouchstart="GameModules.spaceimpact.fireBeam()" onclick="GameModules.spaceimpact.fireBeam()">⚡ LASER BEAM</button>
        </div>
      </div>
    `;

    this.keys = { up: false, down: false, left: false, right: false };
    this.curPlayer = 0;
    this.scores = new Array(0, 0);

    this.keyDown = (e) => {
      if (e.key === 'ArrowUp') this.keys.up = true;
      if (e.key === 'ArrowDown') this.keys.down = true;
      if (e.key === 'ArrowLeft') this.keys.left = true;
      if (e.key === 'ArrowRight') this.keys.right = true;
      if (e.key === ' ') this.fire();
      if (e.key === 'b' || e.key === 'B') this.fireBeam();
    };
    this.keyUp = (e) => {
      if (e.key === 'ArrowUp') this.keys.up = false;
      if (e.key === 'ArrowDown') this.keys.down = false;
      if (e.key === 'ArrowLeft') this.keys.left = false;
      if (e.key === 'ArrowRight') this.keys.right = false;
    };
    window.addEventListener('keydown', this.keyDown);
    window.addEventListener('keyup', this.keyUp);

    this.startPlayer(0);
    this.running = true;
    this.loop();
  },
  window.GameModules = window.GameModules || {};

window.GameModules.spaceimpact = {
  init(api) {
    this.api = api;
    api.stage.innerHTML = `
      <div style="background:#334155; padding:12px; border-radius:18px; border:3px solid #64748b; box-shadow:0 10px 25px rgba(0,0,0,0.6);">
        <div style="text-align:center; font-size:10.5px; font-weight:900; color:#cbd5e1; letter-spacing:2px; margin-bottom:5px;">NOKIA SPACE IMPACT • CHATGA LCD</div>
        <canvas id="spaceCanvas" width="320" height="230" style="background:#9BBC0F; border:4px solid #0f380f; border-radius:6px; display:block;"></canvas>
      </div>
    `;
    this.canvas = document.getElementById('spaceCanvas');
    this.ctx = this.canvas.getContext('2d');

    api.controls.innerHTML = `
      <div style="display:flex; justify-content:space-between; font-size:12px; font-weight:800; color:#fde047; margin-bottom:8px;">
        <span id="spHud">❤️3 • ⚡Beam: 2</span>
        <span id="spPlayer">P1 (রাউজান)</span>
      </div>
      <div style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
        <div style="display:grid; grid-template-columns:repeat(3, 46px); gap:4px;">
          <div></div><button class="btn-dark" style="padding:10px; font-size:15px;" ontouchstart="GameModules.spaceimpact.keys.up=true" ontouchend="GameModules.spaceimpact.keys.up=false" onmousedown="GameModules.spaceimpact.keys.up=true" onmouseup="GameModules.spaceimpact.keys.up=false">⬆️</button><div></div>
          <button class="btn-dark" style="padding:10px; font-size:15px;" ontouchstart="GameModules.spaceimpact.keys.left=true" ontouchend="GameModules.spaceimpact.keys.left=false" onmousedown="GameModules.spaceimpact.keys.left=true" onmouseup="GameModules.spaceimpact.keys.left=false">⬅️</button>
          <button class="btn-dark" style="padding:10px; font-size:15px;" ontouchstart="GameModules.spaceimpact.keys.down=true" ontouchend="GameModules.spaceimpact.keys.down=false" onmousedown="GameModules.spaceimpact.keys.down=true" onmouseup="GameModules.spaceimpact.keys.down=false">⬇️</button>
          <button class="btn-dark" style="padding:10px; font-size:15px;" ontouchstart="GameModules.spaceimpact.keys.right=true" ontouchend="GameModules.spaceimpact.keys.right=false" onmousedown="GameModules.spaceimpact.keys.right=true" onmouseup="GameModules.spaceimpact.keys.right=false">➡️</button>
        </div>
        <div style="display:flex; flex-direction:column; gap:8px; flex:1;">
          <button class="btn-royal" style="padding:13px; border:none; border-radius:12px; font-weight:900; font-size:14px; color:#fff;" ontouchstart="GameModules.spaceimpact.fire()" onclick="GameModules.spaceimpact.fire()">🔥 FIRE</button>
          <button class="btn-gold" style="padding:11px; border:none; border-radius:12px; font-weight:900; font-size:13px;" ontouchstart="GameModules.spaceimpact.fireBeam()" onclick="GameModules.spaceimpact.fireBeam()">⚡ LASER BEAM</button>
        </div>
      </div>
    `;

    this.keys = { up: false, down: false, left: false, right: false };
    this.curPlayer = 0;
    this.scores = new Array(0, 0);

    this.keyDown = (e) => {
      if (e.key === 'ArrowUp') this.keys.up = true;
      if (e.key === 'ArrowDown') this.keys.down = true;
      if (e.key === 'ArrowLeft') this.keys.left = true;
      if (e.key === 'ArrowRight') this.keys.right = true;
      if (e.key === ' ') this.fire();
      if (e.key === 'b' || e.key === 'B') this.fireBeam();
    };
    this.keyUp = (e) => {
      if (e.key === 'ArrowUp') this.keys.up = false;
      if (e.key === 'ArrowDown') this.keys.down = false;
      if (e.key === 'ArrowLeft') this.keys.left = false;
      if (e.key === 'ArrowRight') this.keys.right = false;
    };
    window.addEventListener('keydown', this.keyDown);
    window.addEventListener('keyup', this.keyUp);

    this.startPlayer(0);
    this.running = true;
    this.loop();
  },
