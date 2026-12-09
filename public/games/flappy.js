window.GameModules = window.GameModules || {};
window.GameModules.flappy = {
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.mySlot = api.mySlot || 0;
    this.lastSync = 0;
    const isOffline2P = api.mode === 'offline_p2';
    api.controls.innerHTML = '';
    if (isOffline2P) {
      api.stage.innerHTML =
        '<div style="width:100%; max-width:356px; margin:0 auto;">' +
          '<button class="btn-royal" style="width:100%; height:66px; border:none; border-radius:14px; font-size:16px; font-weight:900; color:#fff; transform:rotate(180deg); margin-bottom:6px;" ontouchstart="GameModules.flappy.flap(1)" onclick="GameModules.flappy.flap(1)">🔴 P2 (রাঙ্গুনিয়া) • TAP THRUST 🚀</button>' +
          '<canvas id="flappyCanvas" width="340" height="260" style="width:100%; display:block; border:3px solid #f59e0b; border-radius:14px;"></canvas>' +
          '<button class="btn-emerald" style="width:100%; height:66px; border:none; border-radius:14px; font-size:16px; font-weight:900; color:#fff; margin-top:6px;" ontouchstart="GameModules.flappy.flap(0)" onclick="GameModules.flappy.flap(0)">🔵 P1 (রাউজান) • TAP THRUST 🚀</button>' +
        '</div>';
    } else if (this.isOnline) {
      const btnCls = this.mySlot === 0 ? 'btn-emerald' : 'btn-royal';
      const btnLbl = this.mySlot === 0 ? '🔵 P1 (You) • TAP THRUST 🚀' : '🔴 P2 (You) • TAP THRUST 🚀';
      api.stage.innerHTML =
        '<div style="width:100%; max-width:356px; margin:0 auto;">' +
          '<div id="flHud" style="text-align:center; font-size:12px; font-weight:800; color:#fde047; margin-bottom:6px;">🛸 Online 1v1 • সময় শেষে সর্বোচ্চ স্কোর জয়ী!</div>' +
          '<canvas id="flappyCanvas" width="340" height="290" style="width:100%; display:block; border:3px solid #f59e0b; border-radius:14px;"></canvas>' +
          '<button class="' + btnCls + '" style="width:100%; height:68px; border:none; border-radius:14px; font-size:17px; font-weight:900; color:#fff; margin-top:8px;" ontouchstart="GameModules.flappy.flap(' + this.mySlot + ')" onclick="GameModules.flappy.flap(' + this.mySlot + ')">' + btnLbl + '</button>' +
        '</div>';
    } else {
      api.stage.innerHTML =
        '<div style="width:100%; max-width:356px; margin:0 auto;">' +
          '<div id="flHud" style="text-align:center; font-size:12px; font-weight:800; color:#fde047; margin-bottom:6px;">🛸 Level 1/12 • Target: 5 Gates</div>' +
          '<canvas id="flappyCanvas" width="340" height="305" style="width:100%; display:block; border:3px solid #f59e0b; border-radius:14px;"></canvas>' +
          '<button class="full-btn btn-gold" style="height:64px; font-size:17px; margin-top:8px; margin-bottom:0;" ontouchstart="GameModules.flappy.flap(0)" onclick="GameModules.flappy.flap(0)">🚀 TAP TO THRUST</button>' +
        '</div>';
    }
    this.canvas = document.getElementById('flappyCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.is2P = isOffline2P || this.isOnline;
    this.scores = new Array(0, 0);
    this.setupLevel(api.startLevel || 1);
    this.running = true;
    this.loop();
  },
  setupLevel(lvl) {
    this.level = this.isOnline ? 3 : Math.min(12, Math.max(1, lvl));
    const h = this.canvas.height;
    this.rockets = new Array(
      { y: h * 0.42, vy: 0, alive: true, score: this.isOnline ? this.scores.at(0) : 0, color: '#3b82f6' },
      { y: h * 0.58, vy: 0, alive: this.is2P, score: this.isOnline ? this.scores.at(1) : 0, color: '#ef4444' }
    );
    this.pipes = new Array();
    this.tick = 0;
    this.targetGates = 4 + this.level;
    this.updateHUD();
  },
  updateHUD() {
    if (this.is2P) {
      this.api.setTurn(this.isOnline ? 'Online Race' : '2P Battle', '#0284c7');
      if (this.api.updateScore) {
        this.api.updateScore(this.rockets.at(0).score, this.rockets.at(1).score, '🔵 P1: ' + this.rockets.at(0).score + ' | 🔴 P2: ' + this.rockets.at(1).score);
      }
    } else {
      this.api.setTurn('Lvl ' + this.level + '/12', '#0284c7');
      if (this.api.updateScore) {
        this.api.updateScore(this.rockets.at(0).score, 0, 'Gates: ' + this.rockets.at(0).score + '/' + this.targetGates);
      }
      const el = document.getElementById('flHud');
      if (el) el.innerText = '🛸 Level ' + this.level + '/12 • Target: ' + this.targetGates + ' Gates';
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'flap' && this.mySlot === 0) {
      const r = this.rockets.at(1);
      if (r && r.alive) r.vy = -5.2;
    } else if (st.type === 'sync' && this.mySlot === 1) {
      if (Array.isArray(st.rockets)) {
        this.rockets = st.rockets;
        this.scores = new Array(this.rockets.at(0).score, this.rockets.at(1).score);
        this.updateHUD();
      }
      if (Array.isArray(st.pipes)) this.pipes = st.pipes;
    }
  },
  flap(idx) {
    if (!this.running || window.isGamePaused) return;
    if (this.isOnline && idx !== this.mySlot) return;
    if (idx === 1 && !this.is2P) return;
    const r = this.rockets.at(idx);
    if (r && r.alive) {
      SFX.move();
      r.vy = -5.2;
      if (this.isOnline && this.mySlot === 1) {
        this.api.syncMove({ type: 'flap' });
      }
    }
  },
  loop() {
    if (!this.running) return;
    const h = this.canvas.height;
    const now = performance.now();
    if (!window.isGamePaused) {
      if (this.isOnline && window.onlineAutoBot) {
        const myR = this.rockets.at(this.mySlot);
        if (myR && myR.alive && myR.y > h * 0.55) {
          this.flap(this.mySlot);
        }
      }
      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        this.tick++;
        const spd = 2.4 + this.level * 0.16;
        const gap = Math.max(92, 128 - this.level * 2);
        if (this.tick % 85 === 0) {
          const topH = 35 + Math.random() * (h - gap - 70);
          this.pipes.push({ x: 345, topH, gap, passed: false });
        }
        this.rockets.forEach((r, idx) => {
          if (!r.alive) return;
          r.vy += 0.27;
          r.y += r.vy;
          if (r.y < 10 || r.y > h - 10) {
            r.alive = false;
            SFX.capture();
            if (this.isOnline) {
              const opp = this.rockets.at(1 - idx);
              opp.score += 3;
              this.scores = new Array(this.rockets.at(0).score, this.rockets.at(1).score);
            }
          }
        });
        for (let i = this.pipes.length - 1; i >= 0; i--) {
          const p = this.pipes.at(i);
          p.x -= spd;
          if (p.x < -40) { this.pipes.splice(i, 1); continue; }
          this.rockets.forEach((r, idx) => {
            if (!r.alive) return;
            if (p.x < 78 && p.x + 36 > 52) {
              if (r.y - 10 < p.topH || r.y + 10 > p.topH + p.gap) {
                r.alive = false;
                SFX.capture();
                if (this.isOnline) {
                  const opp = this.rockets.at(1 - idx);
                  opp.score += 3;
                  this.scores = new Array(this.rockets.at(0).score, this.rockets.at(1).score);
                }
              }
            }
            if (!p.passed && p.x + 36 < 52) {
              p.passed = true;
              r.score += 1;
              this.scores = new Array(this.rockets.at(0).score, this.rockets.at(1).score);
              SFX.coin();
              this.updateHUD();
            }
          });
        }
        if (this.isOnline) {
          if (!this.rockets.at(0).alive || !this.rockets.at(1).alive) {
            this.updateHUD();
            this.setupLevel(3);
          }
          if (now - this.lastSync > 50) {
            this.lastSync = now;
            this.api.syncMove({
              type: 'sync',
              rockets: this.rockets.map((r) => ({ y: Math.round(r.y), vy: Number(r.vy.toFixed(1)), alive: r.alive, score: r.score, color: r.color })),
              pipes: this.pipes.map((p) => ({ x: Math.round(p.x), topH: Math.round(p.topH), gap: p.gap, passed: p.passed }))
            });
          }
        } else if (this.is2P) {
          if (!this.rockets.at(0).alive && this.rockets.at(1).alive) {
            this.running = false;
            return this.api.onWin('🔴 P2 (রাঙ্গুনিয়া)');
          }
          if (!this.rockets.at(1).alive && this.rockets.at(0).alive) {
            this.running = false;
            return this.api.onWin('🔵 P1 (রাউজান)');
          }
          if (!this.rockets.at(0).alive && !this.rockets.at(1).alive) {
            this.setupLevel(1);
          }
        } else {
          if (this.rockets.at(0).score >= this.targetGates) {
            SFX.goal();
            if (this.level < 12) {
              this.api.unlockLevel(this.level + 1);
              Core.toast('🎉 Level ' + this.level + ' Cleared!');
              this.setupLevel(this.level + 1);
            } else {
              this.running = false;
              return this.api.onWin('P1 (Flappy Rocket Master!)');
            }
          } else if (!this.rockets.at(0).alive) {
            Core.toast('💥 ক্র্যাশ! লেভেল রিস্টার্ট হচ্ছে...');
            this.setupLevel(this.level);
          }
        }
      }
    }
    const ctx = this.ctx;
    ctx.fillStyle = '#031510';
    ctx.fillRect(0, 0, 340, h);
    ctx.fillStyle = '#10b981';
    this.pipes.forEach((p) => {
      ctx.fillRect(p.x, 0, 36, p.topH);
      ctx.fillRect(p.x, p.topH + p.gap, 36, h - (p.topH + p.gap));
    });
    this.rockets.forEach((r) => {
      if (!r.alive) return;
      ctx.fillStyle = r.color;
      ctx.beginPath(); ctx.arc(65, r.y, 11, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2; ctx.stroke();
    });
    requestAnimationFrame(() => this.loop());
  },
  destroy() { this.running = false; }
};
