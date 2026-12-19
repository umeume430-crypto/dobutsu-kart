// ===== レース進行 =====
const RACE_LAPS = 3;
const GO_AT = 3.6;          // カウントダウン開始から GO までの秒数
const FIXED_DT = 1 / 60;
const GP_POINTS = [15, 12, 10, 8, 6, 4, 2, 1];

class Race {
  // grid: 前から順のキャラ番号
  constructor(track, playerChar, grid) {
    this.track = track;
    this.karts = grid.map((ci) => new Kart(ci, ci === playerChar));
    this.player = this.karts.find(k => k.isPlayer);
    const N = track.n;
    this.karts.forEach((k, i) => {
      if (!k.isPlayer) AI.setup(k, i);
      const back = 14 + i * 9;
      const idx = (N - Math.round(back / TRACK_STEP)) % N;
      const p = track.pts[idx];
      const lat = (i % 2 === 0 ? -0.38 : 0.38) * p.hw;
      k.x = p.x + p.nx * lat; k.y = p.y + p.ny * lat;
      k.heading = k.moveAngle = p.ang;
      k.idx = idx;
      k.progress = p.s - track.length;
    });
    this.items = new ItemSystem(this);
    this.particles = [];
    this.state = 'countdown';
    this.countT = 0;
    this.time = 0;
    this.acc = 0;
    this.finishWait = 0;
    this.finishedCount = 0;
    this.flash = 0;
    this.banner = null;       // { text, t }
    this.accelPressT = -99;
    this.pendingItem = false;
    this.pendingDrift = false;
    this.newBest = false;
    const pl = this.player;
    this.cam = { x: pl.x, y: pl.y, angle: pl.heading, h: Renderer.CAM_H };
    this.updateCamera(1, true);
    this.computeRanks();
  }

  effect(type, o) {
    const add = (n, col, opt) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, sp = (opt.sp || 20) * (0.4 + Math.random());
        this.particles.push({
          x: o.x, y: o.y, z: (opt.z || 2) + Math.random() * 2,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 10 + Math.random() * 20,
          life: opt.life || 0.6, max: opt.life || 0.6,
          color: Array.isArray(col) ? col[(Math.random() * col.length) | 0] : col,
          size: opt.size || 0.6, star: opt.star,
        });
      }
    };
    switch (type) {
      case 'box': add(12, ['#ff5a5a', '#ffd23a', '#5ad06a', '#4ab0ff', '#d070ff'], { sp: 25, size: 0.5, z: 3 }); break;
      case 'hit': add(8, ['#ffe23a', '#fff'], { sp: 14, size: 0.9, star: true, z: 4, life: 0.8 }); break;
      case 'puff': add(8, ['#ddd', '#bbb'], { sp: 10, size: 0.8, life: 0.5 }); break;
      case 'block': add(10, ['#7fe0ff', '#fff'], { sp: 18, size: 0.6, z: 3 }); break;
      default: break;
    }
  }

  playerInput() {
    const inp = {
      accel: Input.accel, brake: Input.brake, steer: Input.steer,
      drift: Input.drift, driftHit: this.pendingDrift, useItem: this.pendingItem,
    };
    this.pendingDrift = false;
    this.pendingItem = false;
    return inp;
  }

  // 1フレームに1回呼ぶ
  update(dt) {
    if (Input.itemHit) this.pendingItem = true;
    if (Input.hit('Space')) this.pendingDrift = true;
    if (this.state === 'countdown') {
      const prev = this.countT;
      this.countT += dt;
      if (Input.accelHit) this.accelPressT = this.countT;
      for (const m of [GO_AT - 3, GO_AT - 2, GO_AT - 1]) if (prev < m && this.countT >= m) Sound.play('count');
      if (this.countT >= GO_AT) this.startRace();
      this.pendingItem = false;
    } else if (this.state === 'racing' && this.time < 0.3 && Input.accelHit && this.accelPressT < GO_AT - 0.6 && !this.player.startDashed) {
      // GO 直後に押した場合のスタートダッシュ
      this.player.boost(0.8);
      this.player.startDashed = true;
      this.effect('puff', this.player);
      Sound.play('turbo1');
    }
    this.acc += dt;
    let n = 0;
    while (this.acc >= FIXED_DT && n < 5) {
      this.step(FIXED_DT);
      this.acc -= FIXED_DT;
      n++;
    }
    if (n >= 5) this.acc = 0;
    if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
    this.flash = Math.max(0, this.flash - dt);

    // サウンド
    const pl = this.player;
    if (this.state === 'countdown') {
      Sound.engineUpdate(Input.accel ? 0.5 + Math.random() * 0.2 : 0.05, false);
    } else if (this.state !== 'done') {
      Sound.engineUpdate(pl.speed / pl.maxSpeed, pl.boostTime > 0);
      Sound.driftSet(pl.drift && pl.z === 0 ? pl.sparkLevel + 1 : 0);
    }
  }

  startRace() {
    this.state = 'racing';
    Sound.play('go');
    const pl = this.player;
    // GO の直前（0.6秒以内）にアクセルを押していればスタートダッシュ
    if (Input.accel && this.accelPressT >= GO_AT - 0.6) {
      pl.boost(1.0);
      pl.startDashed = true;
      Sound.play('turbo1');
    }
    for (const k of this.karts) {
      if (!k.isPlayer && Math.random() < 0.5) k.boost(0.5 + Math.random() * 0.4);
    }
  }

  step(h) {
    const racing = this.state === 'racing' || this.state === 'finish';
    if (racing) this.time += h;
    for (const k of this.karts) {
      let inp;
      if (!racing) {
        inp = { accel: false, brake: false, steer: 0, drift: false, driftHit: false, useItem: false };
      } else if (k.isPlayer && !k.finished) {
        inp = this.playerInput();
      } else {
        inp = AI.control(k, this, h);
      }
      if (!racing) continue;
      k.speedMul = (k.ai && !k.isPlayer) ? AI.speedMul(k, this) : 1;
      k.update(h, inp, this);
      if (inp.useItem && k.item && k.rouletteTime <= 0 && k.spinTime <= 0) this.items.use(k);
    }
    if (racing) {
      this.collideKarts();
      this.items.update(h);
    }
    this.computeRanks();

    for (const p of this.particles) {
      p.x += p.vx * h; p.y += p.vy * h; p.z += p.vz * h; p.vz -= 60 * h;
      if (p.z < 0) { p.z = 0; p.vz *= -0.4; }
      p.life -= h;
    }
    this.particles = this.particles.filter(p => p.life > 0);

    if (this.state === 'finish') {
      this.finishWait += h;
      const all = this.karts.every(k => k.finished);
      if ((all && this.finishWait > 3.5) || this.finishWait >= 10) this.endRace();
    }
    this.updateCamera(h, false);
  }

  endRace() {
    this.state = 'done';
    Sound.engineStop();
    Sound.stopDrift();
  }

  updateKartTrack(k) {
    const track = this.track, N = track.n;
    const prev = k.idx;
    k.idx = trackNearest(track, k.x, k.y, prev, 14);
    let p = track.pts[k.idx];
    let off = (k.x - p.x) * p.nx + (k.y - p.y) * p.ny;
    const ao = Math.abs(off);
    if (ao <= p.hw) k.surface = p.surf;
    else k.surface = 'off';
    const limit = p.hw + TRACK_MARGIN - k.radius;
    if (ao > limit) {
      const side = Math.sign(off);
      k.x -= p.nx * (ao - limit) * side;
      k.y -= p.ny * (ao - limit) * side;
      let vx = Math.cos(k.moveAngle) * k.speed, vy = Math.sin(k.moveAngle) * k.speed;
      const vn = vx * p.nx + vy * p.ny;
      if (vn * side > 0) {
        vx -= 1.6 * vn * p.nx; vy -= 1.6 * vn * p.ny;
        const sp = Math.hypot(vx, vy);
        const hard = Math.abs(vn) / (Math.abs(k.speed) + 1);
        if (k.speed >= 0) {
          k.speed = sp * (1 - 0.5 * hard) * 0.85;
          k.moveAngle = Math.atan2(vy, vx);
        } else {
          k.speed *= 0.5;
        }
        if (k.bumpCd <= 0 && Math.abs(vn) > 15) {
          if (k.isPlayer) Sound.play('bump');
          k.bumpCd = 0.3;
        }
      }
    }
    // 周回判定
    if (prev > N * 0.7 && k.idx < N * 0.3) k.lap++;
    else if (prev < N * 0.3 && k.idx > N * 0.7) k.lap--;
    p = track.pts[k.idx];
    const along = (k.x - p.x) * p.tx + (k.y - p.y) * p.ty;
    k.progress = (k.lap - 1) * track.length + p.s + along;
    if (k.lap > k.maxLap) {
      k.maxLap = k.lap;
      this.onLap(k);
    }
  }

  onLap(k) {
    if (k.lap >= 2) {
      k.lapTimes.push(this.time - k.lapStart);
      k.lapStart = this.time;
    }
    if (k.lap > RACE_LAPS) {
      k.finished = true;
      k.finishTime = this.time;
      this.finishedCount++;
      if (k.isPlayer) {
        this.state = 'finish';
        AI.setup(k, 0);
        k.ai.skill = 0.92;
        Sound.play('goal');
        Sound.stopDrift();
        Sound.music('result');
        this.banner = { text: 'ゴール！', t: 99 };
        this.newBest = Storage.saveBest(this.track.def.id, this.time);
      }
      return;
    }
    if (k.isPlayer && k.lap >= 2) {
      if (k.lap === RACE_LAPS) {
        this.banner = { text: 'ファイナルラップ！', t: 2.5 };
        Sound.setTempo(1.12);
      } else {
        this.banner = { text: `ラップ ${k.lap}/${RACE_LAPS}`, t: 1.8 };
      }
      Sound.play('lap');
    }
  }

  collideKarts() {
    const ks = this.karts;
    for (let i = 0; i < ks.length; i++) {
      for (let j = i + 1; j < ks.length; j++) {
        const a = ks[i], b = ks[j];
        const ra = a.radius * (a.shrinkTime > 0 ? 0.6 : 1), rb = b.radius * (b.shrinkTime > 0 ? 0.6 : 1);
        const dx = b.x - a.x, dy = b.y - a.y;
        const d2 = dx * dx + dy * dy, rr = ra + rb;
        if (d2 >= rr * rr || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d, ny = dy / d, ov = (rr - d) / 2;
        // 小さい方が大きく押される
        const wa = a.shrinkTime > 0 && !(b.shrinkTime > 0) ? 1.6 : b.shrinkTime > 0 && !(a.shrinkTime > 0) ? 0.4 : 1;
        a.x -= nx * ov * wa; a.y -= ny * ov * wa;
        b.x += nx * ov * (2 - wa); b.y += ny * ov * (2 - wa);
        // 小さいカートは踏まれるとスピン
        if (a.shrinkTime > 0 && !(b.shrinkTime > 0)) { if (a.hit(this)) this.effect('hit', a); }
        else if (b.shrinkTime > 0 && !(a.shrinkTime > 0)) { if (b.hit(this)) this.effect('hit', b); }
        a.speed *= 0.985; b.speed *= 0.985;
      }
    }
  }

  computeRanks() {
    const sorted = this.karts.slice().sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    sorted.forEach((k, i) => { k.rank = i + 1; });
    this.order = sorted;
  }

  updateCamera(h, snap) {
    const k = this.player;
    const target = k.moveAngle + angDiff(k.heading, k.moveAngle) * 0.55;
    const cam = this.cam;
    let dist = Renderer.CAM_DIST;
    let ang;
    if (snap) cam.angle = target;
    else cam.angle += angDiff(target, cam.angle) * Math.min(1, h * 6);
    ang = cam.angle;
    // スタート前はカメラが回り込む演出
    if (this.state === 'countdown') {
      const o = Math.max(0, 1 - this.countT / (GO_AT - 1));
      const e = o * o * (3 - 2 * o);
      ang = cam.angle + e * Math.PI * 0.9;
      dist += e * 30;
      cam.h = Renderer.CAM_H + e * 8;
    } else {
      cam.h = Renderer.CAM_H;
    }
    cam.drawAngle = ang;
    cam.x = k.x - Math.cos(ang) * dist;
    cam.y = k.y - Math.sin(ang) * dist;
  }

  // 描画用のシーン
  scene() {
    return {
      track: this.track,
      cam: { x: this.cam.x, y: this.cam.y, angle: this.cam.drawAngle, h: this.cam.h },
      karts: this.karts, items: this.items, particles: this.particles, time: this.time + this.countT,
    };
  }

  // 結果（順位順）
  results() {
    return this.order.map((k, i) => ({
      charIdx: k.charIdx, isPlayer: k.isPlayer, rank: i + 1,
      time: k.finished ? k.finishTime : null, points: GP_POINTS[i],
    }));
  }
}

// ===== ベストタイム保存 =====
const Storage = {
  KEY: 'dkgp_best',
  load() {
    try { return JSON.parse(localStorage.getItem(this.KEY) || '{}') || {}; } catch (e) { return {}; }
  },
  saveBest(id, time) {
    const all = this.load();
    if (all[id] == null || time < all[id]) {
      all[id] = time;
      try { localStorage.setItem(this.KEY, JSON.stringify(all)); } catch (e) { /* 保存できない */ }
      return true;
    }
    return false;
  },
};
