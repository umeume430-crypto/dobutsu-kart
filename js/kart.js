// ===== カートの物理 =====
const DRIFT_BLUE = 1.0;     // この時間ドリフトすると青火花
const DRIFT_ORANGE = 2.3;   // オレンジ火花

function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

class Kart {
  constructor(charIdx, isPlayer) {
    this.charIdx = charIdx;
    this.char = CHARACTERS[charIdx];
    this.isPlayer = isPlayer;
    const c = this.char;
    this.maxSpeed = 92 + c.speed * 4.5;      // 約 96〜115
    this.accelRate = 24 + c.accel * 9;       // 約 33〜69
    this.turnRate = 1.5 + c.handling * 0.2;  // 約 1.7〜2.5 rad/s
    this.radius = 2.6;

    this.x = 0; this.y = 0; this.z = 0; this.vz = 0;
    this.heading = 0; this.moveAngle = 0; this.speed = 0;
    this.drift = 0; this.driftCharge = 0; this.driftWanted = false;
    this.boostTime = 0; this.spinTime = 0; this.spinAngle = 0;
    this.shrinkTime = 0; this.shieldTime = 0; this.invuln = 0;
    this.item = null; this.rouletteTime = 0; this.rouletteItem = null;
    this.idx = -1; this.offset = 0; this.surface = 'road';
    this.lap = 0; this.maxLap = 0; this.progress = 0;
    this.finished = false; this.finishTime = 0; this.lapStart = 0; this.lapTimes = [];
    this.rank = 1; this.wrongTime = 0; this.bumpCd = 0; this.stuckTime = 0;
    this.speedMul = 1;
    this.steerVis = 0;
    this.ai = null;
  }

  get sparkLevel() {
    if (!this.drift) return 0;
    return this.driftCharge >= DRIFT_ORANGE ? 2 : this.driftCharge >= DRIFT_BLUE ? 1 : 0;
  }

  boost(time) {
    this.boostTime = Math.max(this.boostTime, time);
    this.speed = Math.max(this.speed, this.maxSpeed * 1.12);
  }

  // 攻撃を受けた。バリアで防げたら false
  hit(race) {
    if (this.invuln > 0 || this.spinTime > 0) return false;
    if (this.shieldTime > 0) {
      this.shieldTime = 0;
      if (this.isPlayer) Sound.play('block');
      race.effect('block', this);
      return false;
    }
    this.spinTime = 1.2;
    this.drift = 0;
    this.boostTime = 0;
    this.speed *= 0.35;
    this.vz = 30;
    if (this.isPlayer) Sound.play('hit');
    return true;
  }

  update(dt, inp, race) {
    const track = race.track;
    // タイマー類
    this.boostTime = Math.max(0, this.boostTime - dt);
    this.shrinkTime = Math.max(0, this.shrinkTime - dt);
    this.shieldTime = Math.max(0, this.shieldTime - dt);
    this.invuln = Math.max(0, this.invuln - dt);
    this.bumpCd = Math.max(0, this.bumpCd - dt);

    let maxS = this.maxSpeed * this.speedMul;
    let grip = 10;
    let surfMul = 1;
    switch (this.surface) {
      case 'sand': surfMul = 0.8; grip = 7; break;
      case 'ice': grip = 1.5; break;
      case 'off': surfMul = track.theme.offMul; grip = 6; break;
      default: break;
    }
    if (this.boostTime > 0) { surfMul = Math.max(surfMul, 1); maxS *= 1.3; }
    if (this.shrinkTime > 0) maxS *= 0.65;
    maxS *= surfMul;

    if (this.spinTime > 0) {
      this.spinTime -= dt;
      this.spinAngle += dt * 14;
      this.speed -= this.speed * 2.2 * dt;
      if (this.spinTime <= 0) { this.spinAngle = 0; this.invuln = 0.6; }
    } else {
      // アクセル・ブレーキ
      if (inp.accel) {
        if (this.speed < maxS) {
          const a = this.boostTime > 0 ? this.accelRate * 3 : this.accelRate * (1 - 0.45 * Math.max(0, this.speed) / maxS);
          this.speed = Math.min(maxS, this.speed + a * dt);
        }
      } else if (inp.brake) {
        if (this.speed > 0) this.speed = Math.max(0, this.speed - 110 * dt);
        else this.speed = Math.max(-28, this.speed - 40 * dt);
      } else {
        const fr = 28 * dt;
        this.speed = Math.abs(this.speed) <= fr ? 0 : this.speed - Math.sign(this.speed) * fr;
      }
      if (this.speed > maxS) this.speed -= (this.speed - maxS) * 2.5 * dt;
      if (this.boostTime > 0 && inp.accel) this.speed = Math.max(this.speed, maxS * 0.98);

      const sf = clamp(Math.abs(this.speed) / 30, 0, 1) * Math.sign(this.speed);
      const steer = inp.steer;

      // ドリフト開始（ジャンプ）
      if (inp.driftHit && this.z === 0 && this.speed > 30) {
        this.vz = 34; this.z = 0.01;
        this.driftWanted = true;
        if (this.isPlayer) Sound.play('hop');
      }
      if (!inp.drift) this.driftWanted = false;

      if (this.drift) {
        if (!inp.drift || this.speed < 25 || this.surface === 'wall') {
          // ミニターボ
          const lv = this.sparkLevel;
          if (lv === 2) { this.boost(1.3); if (this.isPlayer) Sound.play('turbo2'); }
          else if (lv === 1) { this.boost(0.6); if (this.isPlayer) Sound.play('turbo1'); }
          this.drift = 0; this.driftCharge = 0;
        } else {
          const into = steer * this.drift; // -1..1
          const turn = this.drift * this.turnRate * (0.6 + 0.42 * into);
          this.heading += turn * sf * dt;
          this.driftCharge += dt * (0.7 + 0.6 * Math.max(0, into));
        }
      } else {
        this.heading += steer * this.turnRate * sf * dt;
      }
      this.steerVis += (steer - this.steerVis) * Math.min(1, dt * 10);
    }

    // 縦方向（ジャンプ）
    if (this.z > 0 || this.vz > 0) {
      this.z += this.vz * dt;
      this.vz -= 300 * dt;
      if (this.z <= 0) {
        this.z = 0; this.vz = 0;
        // 着地時にドリフト判定
        if (this.driftWanted && inp.drift && Math.abs(inp.steer) > 0.2 && this.speed > 30 && this.spinTime <= 0) {
          this.drift = Math.sign(inp.steer);
          this.driftCharge = 0;
        }
        this.driftWanted = false;
      }
    }

    // グリップ（進行方向が向きに追いつく）
    let g = grip;
    if (this.drift) g = this.surface === 'ice' ? 1.3 : 3.2;
    if (this.spinTime > 0) g = 0.5;
    const d = angDiff(this.heading, this.moveAngle);
    this.moveAngle += d * Math.min(1, g * dt);

    this.x += Math.cos(this.moveAngle) * this.speed * dt;
    this.y += Math.sin(this.moveAngle) * this.speed * dt;

    race.updateKartTrack(this);

    // 逆走チェック
    const p = track.pts[this.idx];
    const dot = Math.cos(this.heading) * p.tx + Math.sin(this.heading) * p.ty;
    if (dot < -0.3 && this.speed > 8 && !this.finished) this.wrongTime += dt; else this.wrongTime = 0;

    // スタック判定（CPU用）
    if (Math.abs(this.speed) < 4) this.stuckTime += dt; else this.stuckTime = 0;
  }
}
