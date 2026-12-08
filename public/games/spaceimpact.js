window.GameModules = window.GameModules || {};

const SpaceImpactGame = {
  init(api) {
    this.api = api;
    const container = api && api.stage ? api.stage : document.getElementById('arenaStage');
    const ctrlBox = api && api.controls ? api.controls : document.getElementById('arenaControls');
    if (!container) return;

    container.innerHTML = `
      <div style="background:#334155; padding:10px; border-radius:16px; border:3px solid #64748b; width:344px; margin:0 auto;">
        <div style="text-align:center; font-size:10px; font-weight:900; color:#cbd5e1; letter-spacing:1.5px; margin-bottom:4px;">NOKIA SPACE IMPACT • 10 STAGES</div>
        <canvas id="spaceCanvas" width="320" height="220" style="background:#9BBC0F; border:4px solid #0f380f; border-radius:6px; display:block; width:320px; height:220px; margin:0 auto;"></canvas>
      </div>
    `;
    this.canvas = document.getElementById('spaceCanvas');
    this.ctx = this.canvas.getContext('2d');

    if (ctrlBox) {
      ctrlBox.innerHTML = `
        <div style="display:flex; justify-content:space-between; font-size:11.5px; font-weight:800; color:#fde047; margin-bottom:6px;">
          <span id="spHud">Stage 1/10 • ❤️3 • ⚡2</span>
          <span id="spPlayer">P1 (রাউজান)</span>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
          <div style="display:grid; grid-template-columns:repeat(3, 44px); gap:4px;">
            <div></div><button class="btn-dark" style="padding:9px;" ontouchstart="SpaceImpactGame.keys.up=true" ontouchend="SpaceImpactGame.keys.up=false">⬆️</button><div></div>
            <button class="btn-dark" style="padding:9px;" ontouchstart="SpaceImpactGame.keys.left=true" ontouchend="SpaceImpactGame.keys.left=false">⬅️</button>
            <button class="btn-dark" style="padding:9px;" ontouchstart="SpaceImpactGame.keys.down=true" ontouchend="SpaceImpactGame.keys.down=false">⬇️</button>
            <button class="btn-dark" style="padding:9px;" ontouchstart="SpaceImpactGame.keys.right=true" ontouchend="SpaceImpactGame.keys.right=false">➡️</button>
          </div>
          <div style="display:flex; flex-direction:column; gap:6px; flex:1;">
            <button class="btn-royal" style="padding:12px; border:none; border-radius:10px; font-weight:900; color:#fff;" ontouchstart="SpaceImpactGame.fire()" onclick="SpaceImpactGame.fire()">🔥 FIRE</button>
            <button class="btn-gold" style="padding:10px; border:none; border-radius:10px; font-weight:900;" ontouchstart="SpaceImpactGame.fireBeam()" onclick="SpaceImpactGame.fireBeam()">⚡ LASER BEAM</button>
          </div>
        </div>
      `;
    }

    this.keys = { up: false, down: false, left: false, right: false };
    this.scores = new Array(0, 0);
    this.setupLevel(api && api.startLevel ? api.startLevel : 1);
    this.running = true;
    this.loop();
  },

  setupLevel(lvl) {
    this.stage = Math.min(10, Math.max(1, lvl));
    this.stageKills = 0;
    this.ship = { x: 24, y: 105, hp: 3, beams: 2 };
    this.bullets = []; this.enemies = []; this.boss = null; this.beamTimer = 0; this.tickCount = 0;
    this.updateHUD();
  },

  updateHUD() {
    if (this.api && this.api.setTurn) this.api.setTurn(`Score: ${this.scores[0]}`, '#0f380f');
    const h = document.getElementById('spHud');
    if (h) h.innerText = `Stage ${this.stage}/10 • ❤️${this.ship.hp} • ⚡${this.ship.beams}`;
  },

  fire() {
    if (!this.running || window.isGamePaused) return;
    SFX.move();
    this.bullets.push({ x: this.ship.x + 22, y: this.ship.y + 6, vx: 7.5 });
  },

  fireBeam() {
    if (!this.running || window.isGamePaused || this.ship.beams <= 0 || this.beamTimer > 0) return;
    SFX.goal();
    this.ship.beams--;
    this.beamTimer = 22;
    this.enemies = [];
    if (this.boss) { this.boss.hp -= 12; if (this.boss.hp <= 0) this.defeatBoss(); }
    this.updateHUD();
  },

  defeatBoss() {
    SFX.win();
    this.scores[0] += 200 * this.stage;
    this.boss = null;
    if (this.stage < 10) {
      if (this.api && this.api.unlockLevel) this.api.unlockLevel(this.stage + 1);
      Core.toast(`🎉 Stage ${this.stage} Boss Defeated!`);
      this.setupLevel(this.stage + 1);
    } else {
      this.running = false;
      if (this.api && this.api.onWin) this.api.onWin('P1 (Space Impact Master!)');
    }
  },

  loop() {
    if (!this.running) return;
    if (!window.isGamePaused) {
      this.tickCount++;
      if (this.keys.up) this.ship.y = Math.max(8, this.ship.y - 3.3);
      if (this.keys.down) this.ship.y = Math.min(196, this.ship.y + 3.3);
      if (this.keys.left) this.ship.x = Math.max(8, this.ship.x - 3.3);
      if (this.keys.right) this.ship.x = Math.min(180, this.ship.x + 3.3);
      if (this.beamTimer > 0) this.beamTimer--;

      if (!this.boss && this.stageKills >= 5 + this.stage * 2) {
        const hp = 16 + this.stage * 5;
        this.boss = { x: 255, y: 70, vy: 1.7, hp, maxHp: hp };
      } else if (!this.boss && this.tickCount % 42 === 0) {
        this.enemies.push({ x: 315, y: 15 + Math.random() * 180, vx: -2.6 - this.stage * 0.2 });
      }

      for (let i = this.bullets.length - 1; i >= 0; i--) {
        const b = this.bullets[i]; b.x += b.vx;
        if (b.x > 320) { this.bullets.splice(i, 1); continue; }
        if (this.boss && b.x > this.boss.x && b.y > this.boss.y && b.y < this.boss.y + 60) {
          this.boss.hp--; this.bullets.splice(i, 1);
          if (this.boss.hp <= 0) this.defeatBoss();
          continue;
        }
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const en = this.enemies[j];
          if (Math.abs(b.x - en.x) < 14 && Math.abs(b.y - en.y) < 14) {
            SFX.coin(); this.scores[0] += 20; this.stageKills++;
            this.enemies.splice(j, 1); this.bullets.splice(i, 1); this.updateHUD(); break;
          }
        }
      }

      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const en = this.enemies[i]; en.x += en.vx;
        if (en.x < -15) { this.enemies.splice(i, 1); continue; }
        if (Math.abs(en.x - this.ship.x) < 16 && Math.abs(en.y - this.ship.y) < 14) {
          SFX.capture(); this.enemies.splice(i, 1); this.ship.hp--; this.updateHUD();
          if (this.ship.hp <= 0) { Core.toast('💥 শিপ ধ্বংস হয়েছে!'); this.setupLevel(this.stage); }
        }
      }

      if (this.boss) {
        this.boss.y += this.boss.vy;
        if (this.boss.y < 10 || this.boss.y > 148) this.boss.vy *= -1;
      }
    }

    const ctx = this.ctx;
    ctx.fillStyle = '#9BBC0F'; ctx.fillRect(0, 0, 320, 220);
    ctx.fillStyle = '#0f380f';
    ctx.fillRect(this.ship.x, this.ship.y + 4, 18, 6);
    ctx.fillRect(this.ship.x + 4, this.ship.y, 8, 14);
    if (this.beamTimer > 0) ctx.fillRect(this.ship.x + 22, this.ship.y + 2, 300, 10);
    this.bullets.forEach((b) => ctx.fillRect(b.x, b.y, 7, 3));
    this.enemies.forEach((en) => { ctx.fillRect(en.x, en.y, 14, 12); ctx.clearRect(en.x + 3, en.y + 3, 3, 3); });
    if (this.boss) {
      ctx.fillRect(this.boss.x, this.boss.y, 44, 60);
      ctx.fillRect(210, 6, (this.boss.hp / this.boss.maxHp) * 100, 6);
    }
    requestAnimationFrame(() => this.loop());
  },

  destroy() { this.running = false; }
};

window.GameModules.spaceimpact = SpaceImpactGame;
