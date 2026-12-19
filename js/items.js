// ===== アイテム =====
const ITEM_INFO = {
  carrot: { name: 'ダッシュにんじん' },
  acorn: { name: 'どんぐり弾' },
  bee: { name: 'おいかけ蜂' },
  mud: { name: 'どろだんご' },
  barrier: { name: 'くるくるバリア' },
  thunder: { name: 'かみなり雲' },
};
const ITEM_KEYS = Object.keys(ITEM_INFO);

// 順位ごとの出現率（順位が低いほど強いアイテム）
const ITEM_ODDS = [
  { acorn: 40, mud: 35, barrier: 25 },
  { acorn: 30, mud: 25, barrier: 15, carrot: 20, bee: 10 },
  { acorn: 25, mud: 15, barrier: 15, carrot: 25, bee: 20 },
  { acorn: 20, mud: 10, barrier: 10, carrot: 35, bee: 25 },
  { acorn: 15, mud: 10, barrier: 10, carrot: 40, bee: 25 },
  { acorn: 10, mud: 5, barrier: 5, carrot: 45, bee: 30, thunder: 5 },
  { acorn: 10, carrot: 45, bee: 30, thunder: 15 },
  { carrot: 45, bee: 30, thunder: 25 },
];

function rollItem(rank) {
  const odds = ITEM_ODDS[clamp(rank, 1, 8) - 1];
  let total = 0;
  for (const k in odds) total += odds[k];
  let r = Math.random() * total;
  for (const k in odds) { r -= odds[k]; if (r <= 0) return k; }
  return 'carrot';
}

class ItemSystem {
  constructor(race) {
    this.race = race;
    this.boxes = race.track.boxes.map(b => ({ x: b.x, y: b.y, active: true, timer: 0 }));
    this.objs = [];
  }

  update(dt) {
    const race = this.race, track = race.track;
    for (const b of this.boxes) {
      if (!b.active) { b.timer -= dt; if (b.timer <= 0) b.active = true; }
    }
    for (const k of race.karts) {
      if (k.rouletteTime > 0) {
        k.rouletteTime -= dt;
        if (k.isPlayer && Math.random() < 0.5) Sound.play('roulette');
        if (k.rouletteTime <= 0) {
          k.item = k.rouletteItem;
          if (k.isPlayer) Sound.play('item');
        }
      }
      for (const b of this.boxes) {
        if (!b.active) continue;
        const dx = k.x - b.x, dy = k.y - b.y;
        if (dx * dx + dy * dy < 30) {
          b.active = false; b.timer = 3;
          race.effect('box', b);
          if (k.isPlayer) Sound.play('box');
          if (!k.item && k.rouletteTime <= 0) {
            k.rouletteItem = rollItem(k.rank);
            k.rouletteTime = 1.2;
          }
        }
      }
    }

    for (const o of this.objs) {
      o.age += dt; o.life -= dt;
      if (o.type === 'acorn') {
        o.x += Math.cos(o.ang) * o.speed * dt;
        o.y += Math.sin(o.ang) * o.speed * dt;
        o.idx = trackNearest(track, o.x, o.y, o.idx, 20);
        const p = track.pts[o.idx];
        const off = (o.x - p.x) * p.nx + (o.y - p.y) * p.ny;
        if (Math.abs(off) > p.hw + TRACK_MARGIN) {
          // 壁で跳ね返る
          o.bounces++;
          if (o.bounces > 3) { o.dead = true; race.effect('puff', o); continue; }
          const vx = Math.cos(o.ang), vy = Math.sin(o.ang);
          const vn = vx * p.nx + vy * p.ny;
          o.ang = Math.atan2(vy - 2 * vn * p.ny, vx - 2 * vn * p.nx);
          const lim = (p.hw + TRACK_MARGIN - 0.5) * Math.sign(off);
          const along = (o.x - p.x) * p.tx + (o.y - p.y) * p.ty;
          o.x = p.x + p.nx * lim + p.tx * along;
          o.y = p.y + p.ny * lim + p.ty * along;
        }
      } else if (o.type === 'bee') {
        this.updateBee(o, dt);
      }
      // 当たり判定
      for (const k of race.karts) {
        if (o.dead) break;
        if (k === o.owner && o.age < 0.6) continue;
        if (o.type === 'mud' && k.z > 2) continue;
        const dx = k.x - o.x, dy = k.y - o.y;
        const r = k.radius + (o.type === 'mud' ? 2.8 : 2.2);
        if (dx * dx + dy * dy < r * r) {
          o.dead = true;
          if (k.hit(race)) race.effect('hit', k);
          else race.effect('puff', o);
        }
      }
    }
    // アイテム同士の相殺（弾と罠）
    for (let i = 0; i < this.objs.length; i++) {
      const a = this.objs[i];
      if (a.dead || a.type === 'mud') continue;
      for (let j = 0; j < this.objs.length; j++) {
        const b = this.objs[j];
        if (i === j || b.dead) continue;
        const dx = a.x - b.x, dy = a.y - b.y;
        if (dx * dx + dy * dy < 16) { a.dead = b.dead = true; race.effect('puff', a); }
      }
    }
    this.objs = this.objs.filter(o => !o.dead && o.life > 0);
  }

  updateBee(o, dt) {
    const track = this.race.track, N = track.n;
    const t = o.target;
    o.z = 3 + Math.sin(o.age * 12) * 0.8;
    if (t && !t.finished) {
      const dx = t.x - o.x, dy = t.y - o.y;
      const dist = Math.hypot(dx, dy);
      if (o.homing || dist < 60) {
        o.homing = dist < 140;
        if (!o.homing) { o.fi = trackNearest(track, o.x, o.y, Math.floor(o.fi) % N, 30); return; }
        const sp = o.speed * dt;
        o.x += (dx / dist) * Math.min(sp, dist);
        o.y += (dy / dist) * Math.min(sp, dist);
        o.ang = Math.atan2(dy, dx);
        return;
      }
    } else if (o.life > 3) {
      o.life = 3;
    }
    // コースに沿って飛ぶ
    o.fi += (o.speed * dt) / TRACK_STEP;
    const i = Math.floor(o.fi) % N;
    const p = track.pts[i];
    o.lat *= Math.max(0, 1 - dt * 2);
    const nx = p.x + p.nx * o.lat, ny = p.y + p.ny * o.lat;
    o.ang = Math.atan2(ny - o.y, nx - o.x);
    o.x = nx; o.y = ny;
  }

  use(k) {
    const race = this.race;
    const type = k.item;
    if (!type) return;
    k.item = null;
    const c = Math.cos(k.heading), s = Math.sin(k.heading);
    switch (type) {
      case 'carrot':
        k.boost(1.6);
        if (k.isPlayer) Sound.play('turbo2');
        break;
      case 'acorn':
        this.objs.push({ type: 'acorn', x: k.x + c * 5, y: k.y + s * 5, z: 1.2, ang: k.heading, speed: Math.max(0, k.speed) + 130, life: 4, age: 0, owner: k, idx: k.idx, bounces: 0 });
        break;
      case 'bee': {
        const target = race.karts.find(o => o.rank === k.rank - 1 && !o.finished) || null;
        const p = race.track.pts[k.idx];
        const lat = (k.x - p.x) * p.nx + (k.y - p.y) * p.ny;
        this.objs.push({ type: 'bee', x: k.x + c * 4, y: k.y + s * 4, z: 3, ang: k.heading, speed: 185, life: 12, age: 0, owner: k, target, fi: k.idx, lat, homing: false });
        break;
      }
      case 'mud':
        this.objs.push({ type: 'mud', x: k.x - c * 7, y: k.y - s * 7, z: 0, life: 45, age: 0, owner: k });
        break;
      case 'barrier':
        k.shieldTime = 10;
        if (k.isPlayer) Sound.play('shield');
        break;
      case 'thunder':
        for (const o of race.karts) {
          if (o === k) continue;
          if (o.shieldTime > 0) { o.shieldTime = 0; race.effect('block', o); continue; }
          o.shrinkTime = 5;
          o.speed *= 0.5;
          o.drift = 0;
        }
        race.flash = 0.6;
        race.thunderBy = k;
        Sound.play('thunder');
        break;
      default: break;
    }
    if (k.isPlayer && type !== 'carrot' && type !== 'barrier' && type !== 'thunder') Sound.play('use');
  }
}

// アイテムのアイコン描画
function drawItemIcon(g, type, x, y, s) {
  g.save();
  g.translate(x, y);
  g.scale(s / 64, s / 64);
  g.lineJoin = 'round';
  switch (type) {
    case 'carrot':
      Draw.poly(g, [-8, -16, 8, -16, 0, 26], '#ff8a1a'); Draw.outline(g, 3);
      g.strokeStyle = '#c85a00'; g.lineWidth = 2;
      for (const yy of [-8, 0, 8]) { g.beginPath(); g.moveTo(-5 + (yy + 16) * 0.12, yy); g.lineTo(2, yy + 2); g.stroke(); }
      Draw.ellipse(g, -6, -22, 4, 9, '#3cb043', -0.5); Draw.ellipse(g, 0, -24, 4, 10, '#4ccc50', 0); Draw.ellipse(g, 6, -22, 4, 9, '#3cb043', 0.5);
      break;
    case 'acorn':
      Draw.ellipse(g, 0, 6, 15, 18, '#c07a32'); g.beginPath(); g.ellipse(0, 6, 15, 18, 0, 0, Math.PI * 2); Draw.outline(g, 3);
      Draw.ellipse(g, -5, 4, 4, 8, 'rgba(255,255,255,0.35)');
      Draw.rr(g, -18, -16, 36, 14, 7, '#6a4020'); Draw.outline(g, 3);
      g.fillStyle = '#4a2a10';
      for (let i = -14; i <= 14; i += 6) g.fillRect(i, -14, 2, 10);
      Draw.rr(g, -2, -24, 4, 9, 2, '#4a2a10');
      break;
    case 'bee':
      Draw.ellipse(g, -6, -14, 10, 7, 'rgba(230,245,255,0.9)', -0.5);
      Draw.ellipse(g, 6, -14, 10, 7, 'rgba(230,245,255,0.9)', 0.5);
      Draw.ellipse(g, 0, 4, 20, 14, '#ffd21a'); g.beginPath(); g.ellipse(0, 4, 20, 14, 0, 0, Math.PI * 2); Draw.outline(g, 3);
      g.fillStyle = '#222'; g.fillRect(-8, -9, 5, 26); g.fillRect(3, -9, 5, 26);
      Draw.poly(g, [-20, 2, -28, 4, -20, 7], '#222');
      Draw.circle(g, 13, 0, 3.5, '#222'); Draw.circle(g, 14, -1, 1.2, '#fff');
      break;
    case 'mud':
      Draw.ellipse(g, 0, 4, 22, 18, '#6b4a2a'); g.beginPath(); g.ellipse(0, 4, 22, 18, 0, 0, Math.PI * 2); Draw.outline(g, 3);
      Draw.circle(g, -8, -2, 5, '#8a6440'); Draw.circle(g, 6, 8, 4, '#55391e'); Draw.circle(g, 9, -6, 3, '#8a6440');
      Draw.ellipse(g, -6, -8, 6, 3, 'rgba(255,255,255,0.3)', -0.4);
      break;
    case 'barrier':
      g.beginPath(); g.arc(0, 0, 24, 0, Math.PI * 2); g.fillStyle = 'rgba(120,220,255,0.35)'; g.fill();
      g.lineWidth = 4; g.strokeStyle = '#3ac0ff'; g.stroke();
      g.lineWidth = 3; g.strokeStyle = '#ffffff';
      g.beginPath(); g.arc(0, 0, 16, -0.3, 1.8); g.stroke();
      g.beginPath(); g.arc(0, 0, 9, 2.6, 4.8); g.stroke();
      Draw.ellipse(g, -9, -11, 6, 3, 'rgba(255,255,255,0.8)', -0.6);
      break;
    case 'thunder':
      Draw.circle(g, -12, -4, 11, '#8a8f9c'); Draw.circle(g, 2, -10, 14, '#9aa0ad'); Draw.circle(g, 14, -2, 10, '#8a8f9c');
      Draw.rr(g, -22, -4, 44, 12, 6, '#8a8f9c');
      Draw.poly(g, [2, 4, -8, 20, 0, 20, -6, 32, 10, 14, 2, 14, 8, 4], '#ffe23a'); Draw.outline(g, 2);
      break;
    default: break;
  }
  g.restore();
}
