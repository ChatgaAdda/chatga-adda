window.GameModules = window.GameModules || {};
window.GameModules.dots = {
  raf: null,
  init(api) {
    this.api = api;
    this.isOnline = api.mode === 'online';
    this.isPass2P = api.mode === 'offline_p2';
    this.isBot = api.mode === 'offline_bot';
    this.mySlot = api.mySlot || 0;
    this.p2Turn = 0;
    this.p2Names = new Array('সৈকত', 'বিজয়');
    this.scores = new Array(0, 0);
    this.lastSync = 0;

    api.stage.innerHTML = `<canvas id="ctgRunCanvas" width="355" height="495" style="width:100%; max-width:375px; height:auto; border-radius:16px; border:2px solid #f59e0b; touch-action:none;"></canvas>`;
    api.controls.innerHTML = '';

    this.canvas = document.getElementById('ctgRunCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = new Array();

    let sx = 0, sy = 0;
    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      sx = e.clientX;
      sy = e.clientY;
    });
    this.canvas.addEventListener('pointerup', (e) => {
      e.preventDefault();
      const slot = this.isPass2P ? this.p2Turn : (this.isOnline ? this.mySlot : 0);
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.hypot(dx, dy) < 16) {
        this.shoot(slot);
        return;
      }
      if (Math.abs(dx) > Math.abs(dy)) this.moveLane(slot, dx > 0 ? 1 : -1);
      else if (dy < 0) this.jump(slot);
      else this.slide(slot);
    });

    this.setupMission(true);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  setupMission(resetAll = true) {
    this.roadOffset = 0;
    this.speed = 6.0;
    this.targetCoins = 60;
    this.timeLeft = 120;
    this.bearDist = 45;
    this.bearAlertT = 0;
    if (resetAll) {
      this.p2Turn = 0;
      this.scores = new Array(0, 0);
    } else {
      this.scores.splice(this.p2Turn, 1, 0);
    }
    this.runners = new Array(
      { lane: 1, x: 177.5, jumpZ: 0, vz: 0, slideT: 0, ropeT: 0, coins: 0, dist: 0, col: '#10b981', flag: 'BD' },
      { lane: 1, x: 177.5, jumpZ: 0, vz: 0, slideT: 0, ropeT: 0, coins: 0, dist: 0, col: '#38bdf8', flag: 'IN' }
    );
    if (this.isOnline || this.isBot) {
      this.runners.at(0).lane = 0;
      this.runners.at(0).x = 97;
      this.runners.at(1).lane = 2;
      this.runners.at(1).x = 258;
    }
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
      SFX.move();
      r.vz = 13.6;
      r.slideT = 0;
      if (this.isOnline && !fromRemote) this.api.syncMove({ type: 'jump', slot });
    }
  },
  slide(slot, fromRemote = false) {
    if (window.isGamePaused) return;
    if (this.isOnline && !fromRemote && slot !== this.mySlot) return;
    const r = this.runners.at(slot);
    if (r && r.ropeT === 0) {
      SFX.click();
      r.slideT = 38;
      r.jumpZ = 0;
      r.vz = 0;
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
      this.api.setTurn(this.mySlot === 0 ? '🇧🇩 You (P1) vs 🇮🇳 P2' : '🇮🇳 You (P2) vs 🇧🇩 P1', '#991b1b');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🇧🇩 P1: ${this.scores.at(0)} | 🇮🇳 P2: ${this.scores.at(1)}`);
    } else if (this.isPass2P) {
      const flag = this.p2Turn === 0 ? '🇧🇩' : '🇮🇳';
      const curName = this.p2Names.at(this.p2Turn);
      this.api.setTurn(`${flag} ${curName} • ⏱${mm}:${ss}`, this.p2Turn === 0 ? '#059669' : '#2563eb');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `সৈকত: ${this.scores.at(0)} | বিজয়: ${this.scores.at(1)}`);
    } else if (this.isBot) {
      this.api.setTurn(`⏱ ${mm}:${ss}`, '#991b1b');
      this.api.updateScore(this.scores.at(0), this.scores.at(1), `🇧🇩 ${this.scores.at(0)} | 🇮🇳 Bot: ${this.scores.at(1)}`);
    } else {
      this.api.setTurn(`⏱ ${mm}:${ss} • 🐻${Math.max(0, Math.round(this.bearDist))}m`, this.bearDist <= 18 ? '#dc2626' : '#065f46');
      this.api.updateScore(r0.coins, 0, `🪙 ${r0.coins}/${this.targetCoins} • স্কোর: ${this.scores.at(0)}`);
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
      if (st.r0) {
        this.runners.at(0).lane = st.r0.lane;
        this.runners.at(0).jumpZ = st.r0.jumpZ;
        this.runners.at(0).slideT = st.r0.slideT;
        this.runners.at(0).ropeT = st.r0.ropeT;
      }
      if (st.r1 && st.r1.ropeT > 0) {
        this.runners.at(1).ropeT = st.r1.ropeT;
      }
      this.updateHUD();
    }
  },
  finishPass2PTurn() {
    if (this.p2Turn === 0) {
      const s0 = this.scores.at(0);
      this.p2Turn = 1;
      Core.toast(`🇧🇩 সৈকত-এর স্কোর: ${s0}! এবার বিজয় 🇮🇳-এর পালা!`);
      this.setupMission(false);
    } else {
      SFX.win();
      cancelAnimationFrame(this.raf);
      const s0 = this.scores.at(0), s1 = this.scores.at(1);
      const resTxt = `সৈকত: ${s0} | বিজয়: ${s1}`;
      if (s0 > s1) return this.api.onWin(`🇧🇩 সৈকত বিজয়ী! (${resTxt})`);
      if (s1 > s0) return this.api.onWin(`🇮🇳 বিজয় জয়ী! (${resTxt})`);
      return this.api.onWin(`🤝 ড্র! (${resTxt})`);
    }
  },
  loop() {
    if (!this.canvas) return;
    const now = performance.now();
    const laneX = new Array(97, 177.5, 258);
    if (!window.isGamePaused) {
      this.tick++;
      if (this.bearAlertT > 0) this.bearAlertT--;
      const dynSpeed = this.speed + Math.min(2.4, (120 - this.timeLeft) * 0.02);
      this.roadOffset = (this.roadOffset + dynSpeed * 1.65) % 42;

      if (!this.isOnline && this.tick % 60 === 0) {
        this.timeLeft--;
        if (this.bearDist < 45) this.bearDist += 0.6;
        if (this.timeLeft <= 0) {
          if (this.isPass2P) return this.finishPass2PTurn();
          if (this.isBot) {
            cancelAnimationFrame(this.raf);
            return this.api.onWin(this.scores.at(0) >= this.scores.at(1) ? '🇧🇩 আপনি বিজয়ী!' : '🇮🇳 Bot AI');
          }
          SFX.win(); cancelAnimationFrame(this.raf);
          return this.api.onWin('🇧🇩 ২ মিনিটের মিশন জয়ী!');
        }
      }

      this.runners.forEach((r, idx) => {
        r.x += (laneX.at(r.lane) - r.x) * 0.28;
        if (r.ropeT > 0) {
          r.ropeT--;
          r.jumpZ = 60 + Math.sin(this.tick * 0.22) * 8;
          if (r.ropeT === 0) {
            r.jumpZ = 24;
            r.vz = 5.2;
          }
        } else if (r.jumpZ > 0 || r.vz !== 0) {
          r.jumpZ += r.vz;
          r.vz -= 0.7;
          if (r.jumpZ <= 0) { r.jumpZ = 0; r.vz = 0; }
        }
        if (r.slideT > 0) r.slideT--;
        if (!this.isPass2P || idx === this.p2Turn) {
          r.dist += dynSpeed * 0.22;
          this.scores.splice(idx, 1, Math.floor(r.dist + r.coins * 25));
        }
      });

      if (this.isBot || (this.isOnline && window.onlineAutoBot)) {
        const botSlot = this.isBot ? 1 : this.mySlot;
        const bot = this.runners.at(botSlot);
        const ob = this.obstacles.find((o) => o.lane === bot.lane && o.z > 0.62 && o.z < 0.85);
        if (ob) {
          if (ob.kind === 'rock' || ob.kind === 'rope_river') this.jump(botSlot, false);
          else if (ob.kind === 'tree') this.slide(botSlot, false);
          else this.shoot(botSlot, false);
        }
      }

      const canSim = !this.isOnline || this.mySlot === 0;
      if (canSim) {
        if (this.tick % 34 === 0) {
          const ln = Math.floor(Math.random() * 3);
          const kinds = new Array('rock', 'tree', 'enemy', 'snake', 'rope_river');
          const kd = kinds.at(Math.floor(Math.random() * kinds.length));
          this.obstacles.push({ lane: ln, z: 0.05, kind: kd });
        }
        if (this.tick % 20 === 0) {
          this.coins.push({ lane: Math.floor(Math.random() * 3), z: 0.05 });
        }

        for (let b = this.bullets.length - 1; b >= 0; b--) {
          const bl = this.bullets.at(b);
          bl.z -= 0.05;
          if (bl.z < 0.05) { this.bullets.splice(b, 1); continue; }
          for (let o = this.obstacles.length - 1; o >= 0; o--) {
            const ob = this.obstacles.at(o);
            if ((ob.kind === 'enemy' || ob.kind === 'snake') && ob.lane === bl.lane && Math.abs(ob.z - bl.z) < 0.1) {
              SFX.goal();
              Core.spawnParticles(this.particles, laneX.at(ob.lane), 130 + ob.z * 350, '#fde047', 20);
              this.runners.at(bl.owner).coins += 2;
              this.obstacles.splice(o, 1);
              this.bullets.splice(b, 1);
              break;
            }
          }
        }

        const activeIndices = new Array();
        if (this.isPass2P) {
          activeIndices.push(this.p2Turn);
        } else if (this.isOnline || this.isBot) {
          activeIndices.push(0, 1);
        } else {
          activeIndices.push(0);
        }

        for (let i = this.coins.length - 1; i >= 0; i--) {
          const cn = this.coins.at(i);
          cn.z += 0.017;
          if (cn.z > 1.1) { this.coins.splice(i, 1); continue; }
          if (cn.z > 0.84 && cn.z < 0.96) {
            for (const idx of activeIndices) {
              const r = this.runners.at(idx);
              if (r.lane === cn.lane) {
                SFX.coin(); r.coins++;
                Core.spawnParticles(this.particles, r.x, 415, '#fde047', 8);
                this.coins.splice(i, 1); break;
              }
            }
          }
        }

        for (let i = this.obstacles.length - 1; i >= 0; i--) {
          const ob = this.obstacles.at(i);
          ob.z += 0.017;
          if (ob.z > 1.12) { this.obstacles.splice(i, 1); continue; }
          if (ob.z > 0.80 && ob.z < 0.96) {
            for (const idx of activeIndices) {
              const r = this.runners.at(idx);
              if (ob.kind === 'rope_river') {
                if (r.lane === ob.lane && (r.jumpZ > 8 || r.vz > 0) && r.ropeT === 0) {
                  r.ropeT = 55;
                  r.coins += 3;
                  SFX.goal();
                  Core.spawnParticles(this.particles, r.x, 355, '#38bdf8', 16);
                  if (!this.isOnline) Core.toast('🪢 দড়ি ধরে দীর্ঘ পথ ঝুলে নদী পার হচ্ছেন! +3 কয়েন');
                  continue;
                }
                if (r.ropeT > 0) continue;
              } else if (r.lane !== ob.lane) continue;

              const dodged = (ob.kind === 'rock' && r.jumpZ > 22) || (ob.kind === 'tree' && r.slideT > 0);
              if (!dodged) {
                SFX.capture();
                Core.spawnParticles(this.particles, r.x, 425, '#ef4444', 22);
                r.coins = Math.max(0, r.coins - 2);
                this.obstacles.splice(i, 1);
                if (!this.isOnline && (this.isPass2P || idx === 0)) {
                  this.bearDist -= 15;
                  this.bearAlertT = 130;
                  if (this.bearDist <= 0) {
                    if (this.isPass2P) return this.finishPass2PTurn();
                    if (!this.isBot) {
                      Core.toast('🐻 ভাল্লুক আপনাকে ধরে ফেলেছে! আবার চেষ্টা করুন');
                      this.setupMission(true); return;
                    }
                  }
                  Core.toast('⚠️ সতর্কতা! ভাল্লুক একদম কাছাকাছি চলে এসেছে!');
                }
                break;
              }
            }
          }
        }

        if (!this.isOnline && !this.isPass2P && !this.isBot && this.runners.at(0).coins >= this.targetCoins) {
          SFX.win(); cancelAnimationFrame(this.raf);
          return this.api.onWin('🇧🇩 চট্টগ্রাম মিশন সম্পন্ন!');
        }
        this.updateHUD();
        if (this.isOnline && now - this.lastSync > 40) {
          this.lastSync = now;
          const r0 = this.runners.at(0), r1 = this.runners.at(1);
          this.api.syncMove({
            type: 'sync',
            scores: this.scores,
            r0: { lane: r0.lane, jumpZ: Math.round(r0.jumpZ), slideT: r0.slideT, ropeT: r0.ropeT },
            r1: { ropeT: r1.ropeT },
            obstacles: this.obstacles,
            coins: this.coins
          });
        }
      }
    }
    const ctx = this.ctx;
    const sky = ctx.createLinearGradient(0, 0, 0, 130);
    sky.addColorStop(0, '#064e3b'); sky.addColorStop(1, '#fcd34d');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 355, 130);

    ctx.fillStyle = '#065f46';
    ctx.beginPath(); ctx.moveTo(0, 125); ctx.lineTo(120, 66); ctx.lineTo(235, 66); ctx.lineTo(355, 125); ctx.fill();

    ctx.fillStyle = '#b45309';
    ctx.beginPath(); ctx.moveTo(14, 125); ctx.lineTo(52, 42); ctx.lineTo(90, 125); ctx.fill();
    ctx.fillStyle = '#fde047'; ctx.fillRect(49, 30, 6, 14);

    ctx.fillStyle = '#1e293b'; ctx.fillRect(280, 100, 44, 25);
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(302, 58, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(296, 66, 12, 34);
    ctx.beginPath(); ctx.moveTo(306, 68); ctx.lineTo(324, 44); ctx.lineTo(320, 41); ctx.lineTo(302, 65); ctx.fill();
    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(323, 40, 5, 0, Math.PI * 2); ctx.fill();

    if (this.bearAlertT > 0 || this.bearDist <= 22) {
      ctx.fillStyle = this.tick % 16 < 8 ? '#dc2626' : '#7f1d1d';
      ctx.fillRect(40, 10, 275, 25);
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 1.5; ctx.strokeRect(40, 10, 275, 25);
      ctx.fillStyle = '#fde047'; ctx.font = 'bold 11.5px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`⚠️ সতর্কতা: ভাল্লুক মাত্র ${Math.max(1, Math.round(this.bearDist))} মিটার দূরে!`, 177.5, 26);
    } else {
      ctx.fillStyle = 'rgba(4,19,15,0.85)'; ctx.fillRect(55, 10, 245, 25);
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 1.5; ctx.strokeRect(55, 10, 245, 25);
      ctx.fillStyle = '#fde047'; ctx.font = 'bold 11.5px sans-serif'; ctx.textAlign = 'center';
      const bannerTxt = this.isPass2P
        ? `${this.p2Turn === 0 ? '🇧🇩 সৈকত-এর পালা' : '🇮🇳 বিজয়-এর পালা'} (সোয়াইপ ও ট্যাপ)`
        : '🇧🇩 চট্টগ্রাম টেম্পল রান (সোয়াইপ ও ট্যাপ)';
      ctx.fillText(bannerTxt, 177.5, 26);
    }

    ctx.fillStyle = '#14532d'; ctx.fillRect(0, 124, 355, 371);
    ctx.fillStyle = '#334155';
    ctx.beginPath(); ctx.moveTo(124, 124); ctx.lineTo(231, 124); ctx.lineTo(343, 495); ctx.lineTo(12, 495); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 4; ctx.stroke();

    ctx.strokeStyle = 'rgba(253,224,71,0.35)'; ctx.lineWidth = 2;
    ctx.setLineDash(new Array(14, 18)); ctx.lineDashOffset = -this.roadOffset;
    new Array(0.33, 0.67).forEach((r) => {
      ctx.beginPath(); ctx.moveTo(124 + 107 * r, 124); ctx.lineTo(12 + 331 * r, 495); ctx.stroke();
    });
    ctx.setLineDash(new Array());

    const projX = (lane, z) => (142 + lane * 35.5) + (laneX.at(lane) - (142 + lane * 35.5)) * z;

    this.coins.forEach((cn) => {
      const y = 124 + cn.z * 355, x = projX(cn.lane, cn.z), rad = 5 + cn.z * 9.5;
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.8; ctx.stroke();
    });

    this.obstacles.forEach((ob) => {
      const y = 124 + ob.z * 355, x = projX(ob.lane, ob.z), sc = 0.45 + ob.z * 0.96;
      ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
      if (ob.kind === 'rope_river') {
        ctx.fillStyle = '#0284c7'; ctx.fillRect(-115, -18, 230, 38);
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(0, -110); ctx.lineTo(Math.sin(this.tick * 0.14) * 18, -14); ctx.stroke();
        ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(Math.sin(this.tick * 0.14) * 18, -14, 6, 0, Math.PI * 2); ctx.fill();
        ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('লাফ দিয়ে দড়ি ধরুন 🪢', 0, -28);
      } else if (ob.kind === 'rock') {
        ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.arc(0, -6, 28, Math.PI, 0); ctx.fill();
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(0, -18, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('লাফ দিন ⬆️', 0, 11);
      } else if (ob.kind === 'tree') {
        ctx.fillStyle = '#451a03'; ctx.fillRect(-32, -62, 6, 66); ctx.fillRect(26, -62, 6, 66);
        ctx.fillStyle = '#991b1b'; ctx.fillRect(-38, -60, 76, 28);
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2; ctx.strokeRect(-38, -60, 76, 28);
        ctx.fillStyle = '#fde047'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('স্লাইড করুন ⬇️', 0, -42);
      } else if (ob.kind === 'snake') {
        ctx.font = '44px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🐍', 0, -8);
        ctx.fillStyle = '#fde047'; ctx.font = 'bold 11px sans-serif'; ctx.fillText('গুলি করুন 🔫', 0, 10);
      } else {
        ctx.font = '46px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('👹', 0, -8);
        ctx.fillStyle = '#fde047'; ctx.font = 'bold 11px sans-serif'; ctx.fillText('গুলি করুন 🔫', 0, 10);
      }
      ctx.restore();
    });

    ctx.fillStyle = '#fde047';
    this.bullets.forEach((bl) => {
      ctx.beginPath(); ctx.arc(projX(bl.lane, bl.z), 124 + bl.z * 355, 6, 0, Math.PI * 2); ctx.fill();
    });

    const drawRunner = (r, baseY) => {
      const y = baseY - r.jumpZ;
      const isSlide = r.slideT > 0;
      const runBob = Math.sin(this.tick * 0.35) * 3;
      ctx.save();
      ctx.translate(r.x, y + (isSlide ? 12 : runBob));
      if (isSlide) ctx.scale(1.18, 0.55);

      if (r.ropeT > 0) {
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(0, -28); ctx.lineTo(0, -105); ctx.stroke();
      }

      ctx.save(); ctx.rotate(-0.45);
      ctx.fillStyle = '#1e293b'; ctx.fillRect(-22, -26, 8, 34);
      ctx.fillStyle = '#94a3b8'; ctx.fillRect(-20, -34, 4, 10);
      ctx.restore();

      ctx.fillStyle = r.col; ctx.beginPath(); ctx.roundRect(-13, -18, 26, 26, 7); ctx.fill();
      ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(0, -28, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#064e3b'; ctx.fillRect(-10, -35, 20, 6);

      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(14, -6); ctx.lineTo(24, -48); ctx.stroke();
      const wave = Math.sin(this.tick * 0.25) * 2;
      if (r.flag === 'IN') {
        ctx.fillStyle = '#ff9933'; ctx.fillRect(24, -48, 27, 6);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(24, -42, 27, 6);
        ctx.fillStyle = '#138808'; ctx.fillRect(24, -36, 27, 6);
        ctx.strokeStyle = '#000080'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(37.5, -39 + wave * 0.2, 2.5, 0, Math.PI * 2); ctx.stroke();
      } else {
        ctx.fillStyle = '#006a4e'; ctx.fillRect(24, -48, 27, 18);
        ctx.fillStyle = '#f42a41'; ctx.beginPath(); ctx.arc(36.5, -39 + wave * 0.25, 5.2, 0, Math.PI * 2); ctx.fill();
      }

      ctx.restore();
    };

    if (this.isPass2P) {
      drawRunner(this.runners.at(this.p2Turn), 462);
    } else if (this.isOnline && this.mySlot === 1) {
      drawRunner(this.runners.at(0), 410);
      drawRunner(this.runners.at(1), 462);
    } else {
      if (this.isOnline || this.isBot) drawRunner(this.runners.at(1), 410);
      drawRunner(this.runners.at(0), 462);
    }

    Core.updateAndDrawParticles(ctx, this.particles);
    this.raf = requestAnimationFrame(() => this.loop());
  },
  destroy() { cancelAnimationFrame(this.raf); this.canvas = null; }
};
