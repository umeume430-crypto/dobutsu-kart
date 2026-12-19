// ===== CPU =====
const AI = {
  setup(kart, i) {
    kart.ai = {
      line: (Math.random() - 0.5) * 0.6,   // 走行ラインのずらし（道幅比）
      skill: 0.955 + Math.random() * 0.04,
      itemTimer: 0,
      wobble: Math.random() * 10,
      reverseTime: 0,
      prevItem: null,
    };
  },

  // ラバーバンド：プレイヤーとの差で速さを調整
  speedMul(kart, race) {
    const ai = kart.ai;
    const pl = race.player;
    if (pl.finished || kart.finished) return ai.skill;
    const d = kart.progress - pl.progress;
    let m;
    if (d > 0) m = 1 - 0.13 * clamp(d / 350, 0, 1);
    else m = 1 + 0.1 * clamp(-d / 350, 0, 1);
    return ai.skill * m;
  },

  control(kart, race, dt) {
    const ai = kart.ai;
    const track = race.track;
    const N = track.n;
    const pts = track.pts;
    const inp = { accel: true, brake: false, steer: 0, drift: false, driftHit: false, useItem: false };
    if (race.state !== 'racing' && race.state !== 'finish') return inp;

    // 壁に詰まったら少しバック
    if (ai.reverseTime > 0) {
      ai.reverseTime -= dt;
      inp.accel = false; inp.brake = true;
      const p = pts[kart.idx];
      inp.steer = -Math.sign(angDiff(p.ang, kart.heading)) || 1;
      return inp;
    }
    if (kart.stuckTime > 1.2 && race.time > 1) { ai.reverseTime = 0.8; kart.stuckTime = 0; }

    ai.wobble += dt * 0.4;
    const look = Math.round((12 + Math.max(0, kart.speed) * 0.3) / TRACK_STEP);
    const ti = (kart.idx + look) % N;
    const p = pts[ti];
    // 先のカーブの内側を少し狙う
    const curvAhead = pts[(ti + 8) % N].curv;
    let lat = (ai.line + Math.sin(ai.wobble) * 0.15) * p.hw;
    lat += clamp(curvAhead * 55, -0.55, 0.55) * p.hw;
    lat = clamp(lat, -p.hw * 0.75, p.hw * 0.75);
    const tx = p.x + p.nx * lat, ty = p.y + p.ny * lat;
    const desired = Math.atan2(ty - kart.y, tx - kart.x);
    const diff = angDiff(desired, kart.heading);
    inp.steer = clamp(diff * 2.6, -1, 1);

    // 急カーブ手前では減速
    const far = pts[(kart.idx + look * 2) % N];
    const sharp = Math.abs(angDiff(far.ang, pts[kart.idx].ang));
    if (sharp > 1.3 && kart.speed > kart.maxSpeed * 0.78) inp.accel = false;
    if (Math.abs(diff) > 0.9 && kart.speed > 45) inp.accel = false;
    if (kart.surface === 'ice' && Math.abs(angDiff(kart.moveAngle, pts[kart.idx].ang)) > 0.5 && kart.speed > 60) inp.accel = false;

    // アイテム
    if (kart.item && kart.rouletteTime <= 0) {
      if (ai.prevItem !== kart.item) { ai.prevItem = kart.item; ai.itemTimer = 0.6 + Math.random() * 1.6; }
      ai.itemTimer -= dt;
      if (ai.itemTimer <= 0) inp.useItem = this.wantUseItem(kart, race, sharp);
    } else {
      ai.prevItem = null;
    }
    return inp;
  },

  wantUseItem(kart, race, sharp) {
    const ai = kart.ai;
    switch (kart.item) {
      case 'carrot': return sharp < 0.6 || ai.itemTimer < -4;
      case 'acorn': {
        for (const o of race.karts) {
          if (o === kart) continue;
          const dx = o.x - kart.x, dy = o.y - kart.y;
          const f = dx * Math.cos(kart.heading) + dy * Math.sin(kart.heading);
          const s = -dx * Math.sin(kart.heading) + dy * Math.cos(kart.heading);
          if (f > 15 && f < 160 && Math.abs(s) < 6) return true;
        }
        return ai.itemTimer < -7;
      }
      case 'mud': {
        for (const o of race.karts) {
          if (o === kart) continue;
          const d = kart.progress - o.progress;
          if (d > 10 && d < 80) return true;
        }
        return ai.itemTimer < -6;
      }
      case 'barrier': return true;
      case 'bee': return true;
      case 'thunder': return true;
      default: return true;
    }
  },
};
