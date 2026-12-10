window.GameModules = window.GameModules || {};
window.GameModules.dots = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.is2P = api.mode === 'offline_p2' || this.isOnline;
    this.isBot = api.mode === 'offline_bot';
    this.mySlot = api.mySlot || 0;
    this.area = 0; // 0: Temple, 1: Sculpture, 2: Jungle, 3: Riverfront (সবগুলো আনলকড)
    this.scores = new Array(0, 0);
    this.lastSync = 0;

    api.stage.innerHTML =
      '<div style="display:grid; grid-template-columns:repeat(4,1fr); gap:4px; margin-bottom:6px; width:340px;">' +
        '<button id="ctgArea0" onclick="GameModules.dots.setArea(0)" style="padding:5px 2px; border-radius:8px; border:1.5px solid #fde047; background:#065f46; color:#fde047; font-size:10.5px; font-weight:900; cursor:pointer;">🏛️ মন্দির</button>' +
        '<button id="ctgArea1" onclick="GameModules.dots.setArea(1)" style="padding:5px 2px; border-radius:8px; border:1px solid #334155; background:#0f172a; color:#cbd5e1; font-size:10.5px; font-weight:800; cursor:pointer;">🗿 ভাস্কর্য</button>' +
        '<button id="ctgArea2" onclick="GameModules.dots.setArea(2)" style="padding:5px 2px; border-radius:8px; border:1px solid #334155; background:#0f172a; color:#cbd5e1; font-size:10.5px; font-weight:800; cursor:pointer;">⛰️ জঙ্গল</button>' +
        '<button id="ctgArea3" onclick="GameModules.dots.setArea(3)" style="padding:5px 2px; border-radius:8px; border:1px solid #334155; background:#0f172a; color:#cbd5e1; font-size:10.5px; font-weight:800; cursor:pointer;">🌊 নদী তীর</button>' +
      '</div>' +
      '<canvas id="ctgRunCanvas" width="340" height="390" style="border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>';

    const slot = this.isOnline ? this.mySlot : 0;
    api.controls.innerHTML =
      '<div style="display:grid; grid-template-columns:1fr 1fr 1fr 1fr 1.25fr; gap:6px;">' +
        `<button class="pad-btn" style="height:52px; font-size:20px;" onpointerdown="GameModules.dots.moveLane(${slot},-1)">◀</button>` +
        `<button class="pad-btn" style="height:52px; font-size:18px;" onpointerdown="GameModules.dots.jump(${slot})">⬆️</button>` +
        `<button class="pad-btn" style="height:52px; font-size:18px;" onpointerdown="GameModules.dots.slide(${slot})">⬇️</button>` +
        `<button class="pad-btn" style="height:52px; font-size:20px;" onpointerdown="GameModules.dots.moveLane(${slot},1)">▶</button>` +
        `<button class="fire-btn" style="height:52px; border-radius:12px; font-size:14px;" onpointerdown="GameModules.dots.shoot(${slot})">🔫 FIRE</button>` +
      '</div>';

    this.canvas = document.getElementById('ctgRunCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();

    let sx = 0, sy = 0;
    this.canvas.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
    this.canvas.addEventListener('pointerup', (e) => {
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.hypot(dx, dy) < 18) { this.shoot(slot); return; }
      if (Math.abs(dx) > Math.abs(dy)) this.moveLane(slot, dx > 0 ? 1 : -1);
      else if (dy < 0) this.jump(slot);
      else this.slide(slot);
    });

    this.setupMission();
    this.raf = requestAnimationFrame(() => this.loop());
  },
  setArea(idx) {
    SFX.click();
    this.area = idx;
    for (let i = 0; i < 4; i++) {
      const b = document.getElementById('ctgArea' + i);
      if (b) {
        b.style.border = i === idx ? '1.5px solid #fde047' : '1px solid #334155';
        b.style.background = i === idx ? '#065f46' : '#0f172a';
        b.style.color = i === idx ? '#fde047' : '#cbd5e1';
      }
    }
  },
  setupMission() {
    this.roadOffset = 0;
    this.speed = 6.2;
    this.targetCoins = 60;
    this.timeLeft = 120; // ২ মিনিটের পূর্ণাঙ্গ মিশন
    this.bearDist = 36;
    this.runners = new Array(
      { lane: 1, x: 170, jumpZ: 0, vz: 0, slideT: 0, ropeT: 0, coins: 0, dist: 0, col: '#10b981' },
      { lane: 2, x: 245, jumpZ: 0, vz: 0, slideT: 0, ropeT: 0, coins: 0, dist: 0, col: '#38bdf8' }
    );
    this.obstacles = new Array();
    this.coins = new Array();
    this.bullets = new Array();
    this.tick = 0;
    this.updateHUD();
  },
  moveLane(slot, dir, fromRemote = false) {
    if (window.isGamePaused) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    const r = this.runners.at(slot);
    if (!r || r.ropeT > 0) return;
    SFX.click();
    r.lane = Math.max(0, Math.min(2, r.lane + dir));
    if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'lane', slot, lane: r.lane });
  },
  jump(slot, fromRemote = false) {
    if (window.isGamePaused) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    const r = this.runners.at(slot);
    if (r && r.jumpZ === 0 && r.ropeT === 0) {
      SFX.move(); r.vz = 12.6; r.slideT = 0;
      if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'jump', slot });
    }
  },
  slide(slot, fromRemote = false) {
    if (window.isGamePaused) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    const r = this.runners.at(slot);
    if (r && r.ropeT === 0) {
      SFX.click(); r.slideT = 36; r.jumpZ = 0; r.vz = 0;
      if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'slide', slot });
    }
  },
  shoot(slot, fromRemote = false) {
    if (window.isGamePaused) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    const r = this.runners.at(slot);
    if (!r) return;
    SFX.move();
    this.bullets.push({ lane: r.lane, z: 0.88, owner: slot });
    if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'shoot', slot, lane: r.lane });
  },
  updateHUD() {
    const r0 = this.runners.at(0);
    const mm = String(Math.floor(this.timeLeft / 60)).padStart(2, '0');
    const ss = String(this.timeLeft % 60).padStart(2, '0');
    if (this.isOnline) {
      this.api.setTurn('🐻 Online Temple Run', '#991b1b');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `P1: ${this.scores.at(0)} | P2: ${this.scores.at(1)}`);
    } else if (this.is2P || this.isBot) {
      this.api.setTurn(`⏱ ${mm}:${ss}`, '#991b1b');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🔵 ${this.scores.at(0)} | 🔴 ${this.isBot ? 'Bot' : 'P2'}: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`⏱ ${mm}:${ss} • 🐻${Math.max(0, Math.round(this.bearDist))}m`, '#991b1b');
      this.api.updateScore(r0.coins, 0, `🪙 ${r0.coins}/${this.targetCoins} • Pts: ${this.scores.at(0)}`);
    }
  },
  onRemoteState(st) {
    if (!st) return;
    if (st.type === 'lane') this.runners.at(st.slot).lane = st.lane;
    else if (st.type === 'jump') this.jump(st.slot, true);
    else if (st.type === 'slide') this.slide(st.slot, true);
    else if (st.type === 'shoot') this.bullets.push({ lane: st.lane, z: 0.88, owner: st.slot });
    else if (st.type === 'sync' && this.mySlot === 1) {
      if (Array.isArray(st.scores)) this.scores = st.scores;
      if (Array.isArray(st.obstacles)) this.obstacles = st.obstacles;
      if (Array.isArray(st.coins)) this.coins = st.coins;
      if (typeof st.r0Lane === 'number') this.runners.at(0).lane = st.r0Lane;
      this.updateHUD();
    }
  },
  loop() {
    if (!this.canvas) return;
    const now = performance.now();
    const laneX = new Array(95, 170, 245);
    if (!window.isGamePaused) {
      this.tick++;
      const dynSpeed = this.speed + Math.min(2.8, (120 - this.timeLeft) * 0.02);
      this.roadOffset = (this.roadOffset + dynSpeed * 1.6) % 40;

      if (!this.isOnline && this.tick % 60 === 0) {
        this.timeLeft--;
        if (this.bearDist < 42) this.bearDist += 0.5;
        if (this.timeLeft <= 0) {
          if (this.is2P || this.isBot) {
            cancelAnimationFrame(this.raf);
            return this.api.onWin(this.scores.at(0) >= this.scores.at(1) ? (this.isBot ? 'You (Chattogram Hero!)' : '🔵 P1 Winner!') : (this.isBot ? 'Bot AI' : '🔴 P2 Winner!'));
          }
          SFX.win(); cancelAnimationFrame(this.raf);
          return this.api.onWin('P1 (2-Minute Temple Run Champion!)');
        }
      }

      this.runners.forEach((r, idx) => {
        r.x += (laneX.at(r.lane) - r.x) * 0.28;
        if (r.ropeT > 0) {
          r.ropeT--;
          r.jumpZ = 52 + Math.sin(this.tick * 0.25) * 6;
          if (r.ropeT === 0) { r.jumpZ = 20; r.vz = 4.5; }
        } else if (r.jumpZ > 0 || r.vz !== 0) {
          r.jumpZ += r.vz; r.vz -= 0.72;
          if (r.jumpZ <= 0) { r.jumpZ = 0; r.vz = 0; }
        }
        if (r.slideT > 0) r.slideT--;
        r.dist += dynSpeed * 0.22;
        this.scores.splice(idx, 1, Math.floor(r.dist + r.coins * 25));
      });

      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        if (this.tick % 32 === 0) {
          const ln = Math.floor(Math.random() * 3);
          const kinds = new Array('rock', 'tree', 'enemy', 'snake', 'rope_river');
          const kd = kinds.at(Math.floor(Math.random() * kinds.length));
          this.obstacles.push({ lane: ln, z: 0.05, kind: kd });
        }
        if (this.tick % 20 === 0) {
          this.coins.push({ lane: Math.floor(Math.random() * 3), z: 0.05 });
        }

        if (this.isBot) {
          const bot = this.runners.at(1);
          const ob = this.obstacles.find((o) => o.lane === bot.lane && o.z > 0.62 && o.z < 0.85);
          if (ob) {
            if (ob.kind === 'rock' || ob.kind === 'rope_river') this.jump(1, true);
            else if (ob.kind === 'tree') this.slide(1, true);
            else this.shoot(1, true);
          }
        }

        for (let b = this.bullets.length - 1; b >= 0; b--) {
          const bl = this.bullets.at(b);
          bl.z -= 0.05;
          if (bl.z < 0.05) { this.bullets.splice(b, 1); continue; }
          for (let o = this.obstacles.length - 1; o >= 0; o--) {
            const ob = this.obstacles.at(o);
            if ((ob.kind === 'enemy' || ob.kind === 'snake') && ob.lane === bl.lane && Math.abs(ob.z - bl.z) < 0.1) {
              SFX.goal();
              Core.spawnParticles(this.particles, laneX.at(ob.lane), 108 + ob.z * 275, '#fde047', 20);
              this.runners.at(bl.owner).coins += 2;
              this.obstacles.splice(o, 1);
              this.bullets.splice(b, 1);
              break;
            }
          }
        }

        const runnerCount = (this.is2P || this.isBot) ? 2 : 1;
        for (let i = this.coins.length - 1; i >= 0; i--) {
          const cn = this.coins.at(i);
          cn.z += 0.017;
          if (cn.z > 1.1) { this.coins.splice(i, 1); continue; }
          if (cn.z > 0.84 && cn.z < 0.96) {
            for (let idx = 0; idx < runnerCount; idx++) {
              const r = this.runners.at(idx);
              if (r.lane === cn.lane) {
                SFX.coin(); r.coins++;
                Core.spawnParticles(this.particles, r.x, 325, '#fde047', 8);
                this.coins.splice(i, 1); break;
              }
            }
          }
        }

        for (let i = this.obstacles.length - 1; i >= 0; i--) {
          const ob = this.obstacles.at(i);
          ob.z += 0.017;
          if (ob.z > 1.12) { this.obstacles.splice(i, 1); continue; }
          if (ob.z > 0.84 && ob.z < 0.95) {
            for (let idx = 0; idx < runnerCount; idx++) {
              const r = this.runners.at(idx);
              if (ob.kind === 'rope_river') {
                if (r.lane === ob.lane && r.jumpZ > 15 && r.ropeT === 0) {
                  r.ropeT = 36; r.coins += 3; SFX.goal();
                  Core.spawnParticles(this.particles, r.x, 290, '#38bdf8', 14);
                  if (idx === 0 && !this.isOnline) Core.toast('🪢 দড়ি ধরে নদী পার হচ্ছেন! +3 Coins');
                  continue;
                }
                if (r.ropeT > 0) continue;
              } else if (r.lane !== ob.lane) continue;

              const dodged = (ob.kind === 'rock' && r.jumpZ > 24) || (ob.kind === 'tree' && r.slideT > 0);
              if (!dodged) {
                SFX.capture();
                Core.spawnParticles(this.particles, r.x, 335, '#ef4444', 22);
                r.coins = Math.max(0, r.coins - 2);
                this.obstacles.splice(i, 1);
                if (idx === 0 && !this.is2P && !this.isBot && !this.isOnline) {
                  this.bearDist -= 14;
                  if (this.bearDist <= 0) {
                    Core.toast('🐻 ভালুক আপনাকে ধরে ফেলেছে! আবার চেষ্টা করুন');
                    this.setupMission(); return;
                  }
                  Core.toast('🐻 সাবধান! ভালুক একদম কাছে চলে এসেছে!');
                }
                break;
              }
            }
          }
        }

        if (!this.isOnline && !this.is2P && !this.isBot && this.runners.at(0).coins >= this.targetCoins) {
          SFX.win(); cancelAnimationFrame(this.raf);
          return this.api.onWin('P1 (Chattogram Temple Mission Complete!)');
        }
        this.updateHUD();
        if (this.isOnline && now - this.lastSync > 45) {
          this.lastSync = now;
          this.api.syncMove({ type: 'sync', scores: this.scores, r0Lane: this.runners.at(0).lane, obstacles: this.obstacles, coins: this.coins });
        }
      }
    }
    const ctx = this.ctx;
    const sky = ctx.createLinearGradient(0, 0, 0, 115);
    if (this.area === 0) { sky.addColorStop(0, '#7c2d12'); sky.addColorStop(1, '#fde68a'); }
    else if (this.area === 1) { sky.addColorStop(0, '#064e3b'); sky.addColorStop(1, '#fcd34d'); }
    else if (this.area === 2) { sky.addColorStop(0, '#065f46'); sky.addColorStop(1, '#a7f3d0'); }
    else { sky.addColorStop(0, '#0284c7'); sky.addColorStop(1, '#bae6fd'); }
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 340, 115);

    // পাশের ব্যাকগ্রাউন্ড ল্যান্ডমার্ক (মন্দির / ভাস্কর্য / জঙ্গল / নদী তীর)
    if (this.area === 0) {
      // ১. ঐতিহ্যবাহী পিরামিড মন্দিরের চূড়া
      ctx.fillStyle = '#b45309';
      ctx.beginPath(); ctx.moveTo(15, 110); ctx.lineTo(52, 34); ctx.lineTo(89, 110); ctx.fill();
      ctx.beginPath(); ctx.moveTo(251, 110); ctx.lineTo(288, 34); ctx.lineTo(325, 110); ctx.fill();
      ctx.fillStyle = '#fde047'; ctx.fillRect(49, 24, 6, 12); ctx.fillRect(285, 24, 6, 12);
    } else if (this.area === 1) {
      // ২. গোল্ডেন স্মৃতিস্তম্ভ ও মশাল ভাস্কর্য
      ctx.fillStyle = '#1e293b'; ctx.fillRect(36, 86, 36, 24); ctx.fillRect(268, 86, 36, 24);
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(54, 48, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(48, 56, 12, 30);
      ctx.beginPath(); ctx.moveTo(58, 58); ctx.lineTo(74, 38); ctx.lineTo(70, 35); ctx.lineTo(54, 55); ctx.fill();
      ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(73, 34, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.moveTo(286, 34); ctx.lineTo(268, 110); ctx.lineTo(304, 110); ctx.fill();
    } else if (this.area === 2) {
      // ৩. পাহাড় ও ঘন জঙ্গল
      ctx.fillStyle = '#065f46';
      ctx.beginPath(); ctx.moveTo(0, 110); ctx.lineTo(65, 48); ctx.lineTo(140, 110); ctx.lineTo(230, 44); ctx.lineTo(340, 110); ctx.fill();
    } else {
      // ৪. কর্ণফুলী নদী ও সেতু
      ctx.fillStyle = '#0369a1'; ctx.fillRect(0, 82, 340, 28);
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(0, 82); ctx.quadraticCurveTo(170, 52, 340, 82); ctx.stroke();
    }

    const areaTitles = new Array('🏛️ CHATTOGRAM TEMPLE', '🗿 VICTORY SCULPTURE', '⛰️ HILL & JUNGLE', '🌊 KARNAPHULI RIVER');
    ctx.fillStyle = 'rgba(4,19,15,0.88)'; ctx.fillRect(76, 10, 188, 22);
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 1.5; ctx.strokeRect(76, 10, 188, 22);
    ctx.fillStyle = '#fde047'; ctx.font = 'bold 10.5px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(areaTitles.at(this.area), 170, 25);

    ctx.fillStyle = this.area === 3 ? '#d97706' : '#14532d';
    ctx.fillRect(0, 108, 340, 282);

    ctx.fillStyle = '#334155';
    ctx.beginPath(); ctx.moveTo(120, 108); ctx.lineTo(220, 108); ctx.lineTo(328, 390); ctx.lineTo(12, 390); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 4; ctx.stroke();

    ctx.strokeStyle = 'rgba(253,224,71,0.35)'; ctx.lineWidth = 2;
    ctx.setLineDash(new Array(12, 16)); ctx.lineDashOffset = -this.roadOffset;
    new Array(0.33, 0.67).forEach((r) => {
      ctx.beginPath(); ctx.moveTo(120 + 100 * r, 108); ctx.lineTo(12 + 316 * r, 390); ctx.stroke();
    });
    ctx.setLineDash(new Array());

    const projX = (lane, z) => (136 + lane * 34) + (laneX.at(lane) - (136 + lane * 34)) * z;

    this.coins.forEach((cn) => {
      const y = 108 + cn.z * 275, x = projX(cn.lane, cn.z), rad = 5 + cn.z * 9;
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.8; ctx.stroke();
    });

    // বড় ও স্পষ্ট বিপদসমূহ (3D Shadow সহ)
    this.obstacles.forEach((ob) => {
      const y = 108 + ob.z * 275, x = projX(ob.lane, ob.z), sc = 0.42 + ob.z * 0.92;
      ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
      if (ob.kind === 'rope_river') {
        ctx.fillStyle = '#0284c7'; ctx.fillRect(-105, -12, 210, 26);
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(0, -95); ctx.lineTo(Math.sin(this.tick * 0.15) * 16, -14); ctx.stroke();
        ctx.fillStyle = '#fde047'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🪢 JUMP ROPE', 0, -24);
      } else if (ob.kind === 'rock') {
        ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.arc(0, -6, 28, Math.PI, 0); ctx.fill();
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(0, -18, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('JUMP ⬆️', 0, 10);
      } else if (ob.kind === 'tree') {
        ctx.fillStyle = '#451a03'; ctx.fillRect(-32, -62, 6, 66); ctx.fillRect(26, -62, 6, 66);
        ctx.fillStyle = '#991b1b'; ctx.fillRect(-34, -60, 68, 28);
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2; ctx.strokeRect(-34, -60, 68, 28);
        ctx.fillStyle = '#fde047'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('SLIDE ⬇️', 0, -42);
      } else if (ob.kind === 'snake') {
        ctx.font = '42px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🐍', 0, -4);
      } else {
        ctx.font = '44px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('👹', 0, -4);
      }
      ctx.restore();
    });

    ctx.fillStyle = '#fde047';
    this.bullets.forEach((bl) => {
      ctx.beginPath(); ctx.arc(projX(bl.lane, bl.z), 108 + bl.z * 275, 6, 0, Math.PI * 2); ctx.fill();
    });

    const drawRunner = (r, baseY) => {
      const y = baseY - r.jumpZ;
      const isSlide = r.slideT > 0;
      const runBob = Math.sin(this.tick * 0.35) * 3;
      ctx.save();
      ctx.translate(r.x, y + (isSlide ? 12 : runBob));
      if (isSlide) ctx.scale(1.18, 0.55);

      if (r.ropeT > 0) {
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(0, -28); ctx.lineTo(0, -90); ctx.stroke();
      }

      ctx.save(); ctx.rotate(-0.45);
      ctx.fillStyle = '#1e293b'; ctx.fillRect(-22, -26, 8, 34);
      ctx.fillStyle = '#94a3b8'; ctx.fillRect(-20, -34, 4, 10);
      ctx.restore();

      ctx.fillStyle = r.col; ctx.beginPath(); ctx.roundRect(-13, -18, 26, 26, 7); ctx.fill();
      ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(0, -28, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#064e3b'; ctx.fillRect(-10, -35, 20, 6);

      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(14, -6); ctx.lineTo(24, -46); ctx.stroke();
      const wave = Math.sin(this.tick * 0.25) * 2.5;
      ctx.fillStyle = '#006a4e'; ctx.fillRect(24, -46, 26, 16);
      ctx.fillStyle = '#f42a41'; ctx.beginPath(); ctx.arc(36, -38 + wave * 0.3, 5, 0, Math.PI * 2); ctx.fill();

      ctx.restore();
    };

    if (this.is2P || this.isBot) drawRunner(this.runners.at(1), 312);
    drawRunner(this.runners.at(0), 354);

    // পেছনে তাড়া করা হিংস্র ভালুক (সব অফলাইন মোডে দেখা যাবে)
    if (!this.isOnline) {
      const bearY = 362 + Math.max(0, this.bearDist * 0.7);
      ctx.font = '40px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('🐻', this.runners.at(0).x, Math.min(386, bearY));
    }

    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
