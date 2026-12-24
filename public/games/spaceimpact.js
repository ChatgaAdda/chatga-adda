window.GameModules = window.GameModules || {};
const SpaceImpactGame = {
  init(api) {
    this.api = api;
    const container = api && api.stage ? api.stage : document.getElementById('arenaStage');
    const ctrlBox = api && api.controls ? api.controls : document.getElementById('arenaControls');
    if (!container) return;
    container.innerHTML =
      '<div style="background:linear-gradient(145deg,#334155,#1e293b); padding:9px; border-radius:16px; border:3px solid #94a3b8; width:100%; max-width:356px; margin:0 auto; box-shadow:0 8px 22px rgba(0,0,0,0.65);">' +
        '<div style="display:flex; justify-content:space-between; font-size:10.5px; font-weight:900; color:#fde047; margin-bottom:5px;">' +
          '<span>NOKIA SPACE IMPACT PRO</span>' +
          '<span id="spHud">Stage 1/10 • ❤️3 • ⚡2</span>' +
        '</div>' +
        '<canvas id="spaceCanvas" width="324" height="215" style="background:#9BBC0F; border:4px solid #0f380f; border-radius:8px; display:block; width:100%; height:auto; margin:0 auto;"></canvas>' +
      '</div>';
    this.canvas = document.getElementById('spaceCanvas');
    this.ctx = this.canvas.getContext('2d');
    if (ctrlBox) {
      ctrlBox.innerHTML =
        '<div style="padding:2px 6px 28px;">' +
          '<button class="full-btn btn-gold" style="height:40px; margin:0 0 14px 0; font-size:13.5px; border-radius:12px;" onpointerdown="SpaceImpactGame.fireBeam()" onclick="SpaceImpactGame.fireBeam()">⚡ MEGA LASER (বিশেষ অস্ত্র)</button>' +
          '<div style="display:flex; justify-content:space-between; align-items:center; gap:16px;">' +
            '<div style="display:grid; grid-template-columns:repeat(3, 56px); column-gap:12px; row-gap:22px;">' +
              '<div></div><button class="pad-btn" style="height:48px;" onpointerdown="SpaceImpactGame.keys.up=true" onpointerup="SpaceImpactGame.keys.up=false" onpointerleave="SpaceImpactGame.keys.up=false" onpointercancel="SpaceImpactGame.keys.up=false">▲</button><div></div>' +
              '<button class="pad-btn" style="height:48px;" onpointerdown="SpaceImpactGame.keys.left=true" onpointerup="SpaceImpactGame.keys.left=false" onpointerleave="SpaceImpactGame.keys.left=false" onpointercancel="SpaceImpactGame.keys.left=false">◀</button>' +
              '<button class="pad-btn" style="height:48px;" onpointerdown="SpaceImpactGame.keys.down=true" onpointerup="SpaceImpactGame.keys.down=false" onpointerleave="SpaceImpactGame.keys.down=false" onpointercancel="SpaceImpactGame.keys.down=false">▼</button>' +
              '<button class="pad-btn" style="height:48px;" onpointerdown="SpaceImpactGame.keys.right=true" onpointerup="SpaceImpactGame.keys.right=false" onpointerleave="SpaceImpactGame.keys.right=false" onpointercancel="SpaceImpactGame.keys.right=false">▶</button>' +
            '</div>' +
            '<button class="fire-btn" style="width:82px; height:82px; border-radius:50%; font-size:15px; flex-shrink:0;" onpointerdown="SpaceImpactGame.fire()" onclick="SpaceImpactGame.fire()">🔥<br>FIRE</button>' +
          '</div>' +
        '</div>';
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
    this.ship = { x: 22, y: 100, hp: 3, beams: 2 };
    this.bullets = new Array();
    this.enemies = new Array();
    this.boss = null;
    this.beamTimer = 0;
    this.tickCount = 0;
    this.updateHUD();
  },
  updateHUD() {
    if (this.api && this.api.setTurn) this.api.setTurn('Stage ' + this.stage + '/10', '#0f380f');
    if (this.api && this.api.updateScore) {
      this.api.updateScore(this.scores.at(0), 0, 'Score: ' + this.scores.at(0));
    }
    const h = document.getElementById('spHud');
    if (h) h.innerText = 'Stage ' + this.stage + '/10 • ❤️' + this.ship.hp + ' • ⚡' + this.ship.beams;
  },
  fire() {
    if (!this.running || window.isGamePaused) return;
    SFX.move();
    this.bullets.push({ x: this.ship.x + 24, y: this.ship.y + 6, vx: 8.2 });
  },
  fireBeam() {
    if (!this.running || window.isGamePaused || this.ship.beams <= 0 || this.beamTimer > 0) return;
    SFX.goal();
    this.ship.beams--;
    this.beamTimer = 24;
    this.enemies = new Array();
    if (this.boss) {
      this.boss.hp -= 14;
      if (this.boss.hp <= 0) this.defeatBoss();
    }
    this.updateHUD();
  },
  defeatBoss() {
    SFX.win();
    this.scores.splice(0, 1, this.scores.at(0) + 250 * this.stage);
    this.boss = null;
    if (this.stage < 10) {
      if (this.api && this.api.unlockLevel) this.api.unlockLevel(this.stage + 1);
      Core.toast('🎉 Stage ' + this.stage + ' Boss Defeated!');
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
      if (this.keys.up) this.ship.y = Math.max(8, this.ship.y - 3.6);
      if (this.keys.down) this.ship.y = Math.min(192, this.ship.y + 3.6);
      if (this.keys.left) this.ship.x = Math.max(8, this.ship.x - 3.6);
      if (this.keys.right) this.ship.x = Math.min(185, this.ship.x + 3.6);
      if (this.beamTimer > 0) this.beamTimer--;
      if (!this.boss && this.stageKills >= 6 + this.stage * 2) {
        const hp = 18 + this.stage * 6;
        this.boss = { x: 258, y: 68, vy: 1.8, hp, maxHp: hp };
      } else if (!this.boss && this.tickCount % 38 === 0) {
        this.enemies.push({ x: 320, y: 15 + Math.random() * 175, vx: -2.8 - this.stage * 0.22 });
      }
      for (let i = this.bullets.length - 1; i >= 0; i--) {
        const b = this.bullets.at(i);
        b.x += b.vx;
        if (b.x > 324) { this.bullets.splice(i, 1); continue; }
        if (this.boss && b.x > this.boss.x && b.y > this.boss.y && b.y < this.boss.y + 62) {
          this.boss.hp--;
          this.bullets.splice(i, 1);
          if (this.boss.hp <= 0) this.defeatBoss();
          continue;
        }
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const en = this.enemies.at(j);
          if (Math.abs(b.x - en.x) < 15 && Math.abs(b.y - en.y) < 15) {
            SFX.coin();
            this.scores.splice(0, 1, this.scores.at(0) + 25);
            this.stageKills++;
            this.enemies.splice(j, 1);
            this.bullets.splice(i, 1);
            this.updateHUD();
            break;
          }
        }
      }
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const en = this.enemies.at(i);
        en.x += en.vx;
        if (en.x < -15) { this.enemies.splice(i, 1); continue; }
        if (Math.abs(en.x - this.ship.x) < 16 && Math.abs(en.y - this.ship.y) < 14) {
          SFX.capture();
          this.enemies.splice(i, 1);
          this.ship.hp--;
          this.updateHUD();
          if (this.ship.hp <= 0) {
            Core.toast('💥 শিপ ধ্বংস হয়েছে!');
            this.setupLevel(this.stage);
          }
        }
      }
      if (this.boss) {
        this.boss.y += this.boss.vy;
        if (this.boss.y < 10 || this.boss.y > 145) this.boss.vy *= -1;
      }
    }
    const ctx = this.ctx;
    ctx.fillStyle = '#9BBC0F';
    ctx.fillRect(0, 0, 324, 215);
    ctx.fillStyle = '#0f380f';
    ctx.fillRect(this.ship.x, this.ship.y + 5, 22, 6);
    ctx.fillRect(this.ship.x + 5, this.ship.y, 10, 16);
    ctx.fillRect(this.ship.x + 14, this.ship.y + 3, 6, 10);
    if (this.beamTimer > 0) {
      ctx.fillRect(this.ship.x + 24, this.ship.y + 2, 300, 12);
    }
    this.bullets.forEach((b) => ctx.fillRect(b.x, b.y, 8, 3));
    this.enemies.forEach((en) => {
      ctx.fillRect(en.x, en.y, 15, 13);
      ctx.clearRect(en.x + 3, en.y + 3, 3, 3);
    });
    if (this.boss) {
      ctx.fillRect(this.boss.x, this.boss.y, 46, 62);
      ctx.clearRect(this.boss.x + 8, this.boss.y + 12, 8, 8);
      ctx.clearRect(this.boss.x + 8, this.boss.y + 42, 8, 8);
      ctx.fillRect(212, 6, (this.boss.hp / this.boss.maxHp) * 102, 7);
    }
    requestAnimationFrame(() => this.loop());
  },
  destroy() { this.running = false; }
};
window.GameModules.spaceimpact = SpaceImpactGame;

