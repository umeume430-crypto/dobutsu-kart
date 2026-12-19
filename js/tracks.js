// ===== コースデータと生成 =====
// コースは「セグメント（長さ・曲がる角度・道幅・路面）」の配列で定義する。
// turn: そのセグメントで曲がる角度（度）。正 = 右カーブ、負 = 左カーブ。0 = 直線。
// 合計が 360 度になるよう自動補正され、直線の長さを微調整してループを閉じる。

const TRACK_STEP = 4;      // 中心線の点の間隔（ワールド単位）
const TRACK_MARGIN = 26;   // 道の端から壁までの路肩の幅
const TRACK_WALL = 5;      // 壁の太さ
const TRACK_CURB = 3;      // 縁石の幅

const THEMES = {
  grass: {
    skyTop: '#2f7fe0', skyBottom: '#c4eaff', fog: [200, 228, 246],
    offroad: 'grass', outside: 'forest', road: 'asphalt',
    wall: '#f2f2f2', curbA: '#e23b3b', curbB: '#ffffff', offMul: 0.5,
    decor: ['tree', 'tree', 'bush', 'tree'], bg: 'hills', map: '#4caf50',
  },
  beach: {
    skyTop: '#1594e6', skyBottom: '#d8f4ff', fog: [212, 238, 250],
    offroad: 'beachsand', outside: 'sea', road: 'asphalt2',
    wall: '#c49a5a', curbA: '#ff8a00', curbB: '#ffffff', offMul: 0.55,
    decor: ['palm', 'palm', 'rock', 'parasol'], bg: 'sea', map: '#e8d29a',
  },
  autumn: {
    skyTop: '#e0743a', skyBottom: '#ffe2a8', fog: [250, 214, 170],
    offroad: 'leaves', outside: 'autumnforest', road: 'asphalt',
    wall: '#6b4528', curbA: '#ffd23a', curbB: '#3a2a1a', offMul: 0.5,
    decor: ['maple', 'maple', 'ginkgo', 'maple'], bg: 'autumn', map: '#b8682a',
  },
  snow: {
    skyTop: '#5f86c9', skyBottom: '#eaf2ff', fog: [226, 234, 250],
    offroad: 'snow', outside: 'snowfield', road: 'asphalt',
    wall: '#7f96bb', curbA: '#3a7be0', curbB: '#ffffff', offMul: 0.5,
    decor: ['pine', 'pine', 'snowman', 'pine'], bg: 'snowpeaks', map: '#dfe9f7',
  },
};

const TRACK_DEFS = [
  {
    id: 'harappa', name: 'はらっぱサーキット', desc: '初心者向けの ゆるい楕円コース',
    theme: 'grass', song: 'harappa', width: 62,
    segments: [
      { len: 600, turn: 0 },
      { len: 350, turn: 30 },
      { len: 550, turn: 150 },
      { len: 350, turn: 0 },
      { len: 300, turn: -25 },
      { len: 300, turn: 25 },
      { len: 350, turn: 0 },
      { len: 330, turn: 90 },
      { len: 120, turn: 0 },
      { len: 330, turn: 90 },
      { len: 500, turn: 0 },
    ],
    boxes: [0.12, 0.42, 0.7],
  },
  {
    id: 'beach', name: 'すなはまビーチ', desc: '砂地とS字カーブの海辺コース',
    theme: 'beach', song: 'beach', width: 58,
    segments: [
      { len: 450, turn: 0 },
      { len: 300, turn: 90 },
      { len: 250, turn: 0, surface: 'sand' },
      { len: 280, turn: -75, surface: 'sand' },
      { len: 280, turn: 75 },
      { len: 280, turn: -75 },
      { len: 280, turn: 75, surface: 'sand' },
      { len: 300, turn: 90 },
      { len: 400, turn: 0 },
      { len: 260, turn: 60 },
      { len: 260, turn: -60, surface: 'sand' },
      { len: 300, turn: 90 },
      { len: 300, turn: 0, surface: 'sand' },
      { len: 300, turn: 90 },
      { len: 250, turn: 0 },
    ],
    boxes: [0.1, 0.38, 0.62, 0.86],
  },
  {
    id: 'momiji', name: 'もみじ山道', desc: '急カーブとヘアピンの山道',
    theme: 'autumn', song: 'momiji', width: 54,
    segments: [
      { len: 450, turn: 0 },
      { len: 180, turn: 90 },
      { len: 300, turn: 0 },
      { len: 290, turn: 180 },
      { len: 280, turn: 0 },
      { len: 290, turn: -180 },
      { len: 250, turn: 0 },
      { len: 200, turn: 100 },
      { len: 250, turn: -40 },
      { len: 300, turn: 0 },
      { len: 210, turn: 120 },
      { len: 350, turn: 0 },
      { len: 300, turn: -90 },
      { len: 280, turn: 180 },
      { len: 250, turn: 0 },
    ],
    boxes: [0.08, 0.36, 0.6, 0.84],
  },
  {
    id: 'yukiyama', name: 'ゆきやまロード', desc: 'つるつる氷の 長いさいごのコース',
    theme: 'snow', song: 'yukiyama', width: 60,
    segments: [
      { len: 350, turn: 0 },
      { len: 350, turn: 80 },
      { len: 150, turn: 0, surface: 'ice' },
      { len: 300, turn: -60, surface: 'ice' },
      { len: 300, turn: 60, surface: 'ice' },
      { len: 350, turn: 100 },
      { len: 800, turn: 0 },
      { len: 250, turn: -90 },
      { len: 320, turn: 180, surface: 'ice' },
      { len: 300, turn: 0 },
      { len: 280, turn: -70 },
      { len: 280, turn: 70, surface: 'ice' },
      { len: 350, turn: 90 },
      { len: 120, turn: 0, surface: 'ice' },
      { len: 350, turn: 90 },
      { len: 300, turn: -50 },
      { len: 300, turn: -40 },
      { len: 100, turn: 0 },
    ],
    boxes: [0.07, 0.3, 0.52, 0.74, 0.9],
  },
];

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function integrateSegments(segs, turnScale) {
  let x = 0, y = 0, a = 0;
  const out = [];
  segs.forEach((seg, si) => {
    const n = Math.max(1, Math.round(seg.len / TRACK_STEP));
    const step = seg.len / n;
    const dA = (seg.turn * turnScale * Math.PI / 180) / n;
    for (let k = 0; k < n; k++) {
      a += dA / 2;
      x += Math.cos(a) * step;
      y += Math.sin(a) * step;
      a += dA / 2;
      out.push({ x, y, seg: si });
    }
  });
  return out;
}

// DOM を使わない形状生成（中心線・幅・路面・ボックス・装飾）
function buildTrackGeometry(def) {
  const theme = THEMES[def.theme];
  const segs = def.segments.map(s => Object.assign({}, s));
  const totalTurn = segs.reduce((t, s) => t + s.turn, 0);
  const turnScale = (totalTurn >= 0 ? 360 : -360) / totalTurn;

  let pts = integrateSegments(segs, turnScale);
  let end = pts[pts.length - 1];

  // 直線の長さを最小ノルムで調整してループを閉じる
  const straights = [];
  {
    let a = 0;
    segs.forEach((s, i) => {
      if (s.turn === 0) straights.push({ i, c: Math.cos(a), s: Math.sin(a) });
      a += s.turn * turnScale * Math.PI / 180;
    });
  }
  // 短くなりすぎた直線は固定して残りで解き直す（アクティブセット法）
  let active = straights.slice();
  for (let iter = 0; iter < 4 && active.length >= 2; iter++) {
    let m00 = 0, m01 = 0, m11 = 0;
    for (const st of active) { m00 += st.c * st.c; m01 += st.c * st.s; m11 += st.s * st.s; }
    const det = m00 * m11 - m01 * m01;
    if (Math.abs(det) < 1e-6) break;
    const rx = -end.x, ry = -end.y;
    const l0 = (m11 * rx - m01 * ry) / det;
    const l1 = (-m01 * rx + m00 * ry) / det;
    const next = [];
    for (const st of active) {
      const nl = segs[st.i].len + st.c * l0 + st.s * l1;
      segs[st.i].len = Math.max(40, nl);
      if (nl > 40) next.push(st);
    }
    pts = integrateSegments(segs, turnScale);
    end = pts[pts.length - 1];
    if (Math.hypot(end.x, end.y) < 0.01) break;
    active = next;
  }
  const N = pts.length;
  for (let i = 0; i < N; i++) {
    pts[i].x -= end.x * (i + 1) / N;
    pts[i].y -= end.y * (i + 1) / N;
  }
  // 最後の点(=原点)を先頭に
  const last = pts.pop();
  last.seg = 0;
  pts.unshift(last);

  // 接線・法線・幅・路面
  const rawW = pts.map(p => segs[p.seg].width || def.width);
  let s = 0;
  for (let i = 0; i < N; i++) {
    const p = pts[i];
    const a = pts[(i - 1 + N) % N], b = pts[(i + 1) % N];
    let tx = b.x - a.x, ty = b.y - a.y;
    const l = Math.hypot(tx, ty) || 1;
    tx /= l; ty /= l;
    p.tx = tx; p.ty = ty;
    p.nx = -ty; p.ny = tx;          // 右方向
    p.ang = Math.atan2(ty, tx);
    let w = 0;
    for (let k = -12; k <= 12; k++) w += rawW[(i + k + N) % N];
    p.hw = w / 25 / 2;
    p.surf = segs[p.seg].surface || 'road';
    p.s = s;
    s += Math.hypot(b.x - p.x, b.y - p.y);
  }
  const length = s;

  // 曲率（先読み用）
  for (let i = 0; i < N; i++) {
    let d = pts[(i + 6) % N].ang - pts[(i - 6 + N) % N].ang;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    pts[i].curv = d / 48; // rad / unit
  }

  // アイテムボックス
  const boxes = [];
  for (const f of def.boxes) {
    const i = Math.floor(f * N) % N;
    const p = pts[i];
    for (const lat of [-0.6, -0.2, 0.2, 0.6]) {
      boxes.push({ x: p.x + p.nx * lat * p.hw, y: p.y + p.ny * lat * p.hw, idx: i });
    }
  }

  // 範囲
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }

  // 装飾（木など）を壁の外に配置
  const rnd = mulberry32(def.id.length * 977 + N);
  const decor = [];
  const clearOf = (x, y, need) => {
    for (let j = 0; j < N; j += 2) {
      const q = pts[j];
      const dx = x - q.x, dy = y - q.y;
      const lim = q.hw + need;
      if (dx * dx + dy * dy < lim * lim) return false;
    }
    return true;
  };
  for (let i = 0; i < N; i += 7) {
    const p = pts[i];
    for (const side of [-1, 1]) {
      if (rnd() < 0.35) continue;
      const off = p.hw + TRACK_MARGIN + TRACK_WALL + 6 + rnd() * 50;
      const x = p.x + p.nx * off * side, y = p.y + p.ny * off * side;
      if (!clearOf(x, y, TRACK_MARGIN + TRACK_WALL + 4)) continue;
      decor.push({ x, y, type: theme.decor[Math.floor(rnd() * theme.decor.length)], size: 0.8 + rnd() * 0.5 });
    }
  }
  // 遠くの装飾
  for (let k = 0; k < 120; k++) {
    const x = minX - 300 + rnd() * (maxX - minX + 600);
    const y = minY - 300 + rnd() * (maxY - minY + 600);
    if (!clearOf(x, y, TRACK_MARGIN + TRACK_WALL + 20)) continue;
    decor.push({ x, y, type: theme.decor[Math.floor(rnd() * theme.decor.length)], size: 1 + rnd() * 0.8 });
  }

  return { def, theme, pts, n: N, length, boxes, decor, minX, minY, maxX, maxY, segs };
}

// 点 i 付近を探して最も近い点を返す（局所探索）
function trackNearest(track, x, y, hint, range) {
  const pts = track.pts, N = track.n;
  let best = hint, bd = Infinity;
  if (hint < 0) {
    for (let i = 0; i < N; i++) {
      const dx = x - pts[i].x, dy = y - pts[i].y;
      const d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  for (let k = -range; k <= range; k++) {
    const i = (hint + k + N) % N;
    const dx = x - pts[i].x, dy = y - pts[i].y;
    const d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

// ===== テクスチャ生成（ブラウザ専用） =====
function makePatternCanvas(type, seed) {
  const S = 64;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const g = c.getContext('2d');
  const rnd = mulberry32(seed || 7);
  const fill = (col) => { g.fillStyle = col; g.fillRect(0, 0, S, S); };
  const speckle = (cols, n, size) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = cols[Math.floor(rnd() * cols.length)];
      const sz = size * (0.5 + rnd());
      g.fillRect(Math.floor(rnd() * S), Math.floor(rnd() * S), sz, sz);
    }
  };
  const blobs = (cols, n, rmin, rmax) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = cols[Math.floor(rnd() * cols.length)];
      const x = rnd() * S, y = rnd() * S, r = rmin + rnd() * (rmax - rmin);
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
        g.beginPath(); g.arc(x + ox, y + oy, r, 0, Math.PI * 2); g.fill();
      }
    }
  };
  switch (type) {
    case 'grass':
      fill('#4fae3f');
      g.fillStyle = '#5cbd4a'; g.fillRect(0, 0, 32, 32); g.fillRect(32, 32, 32, 32);
      speckle(['#3f9a33', '#69c957', '#47a53a'], 120, 2);
      break;
    case 'forest':
      fill('#256b2a');
      blobs(['#1d5c22', '#2f7d34', '#357f2c'], 18, 5, 11);
      break;
    case 'asphalt':
      fill('#6e6e78');
      speckle(['#62626b', '#7a7a84', '#686872'], 260, 1.5);
      break;
    case 'asphalt2':
      fill('#7d7a78');
      speckle(['#71706e', '#8a8784', '#777471'], 260, 1.5);
      break;
    case 'sand':
      fill('#d9bc7c');
      speckle(['#cdae6e', '#e4c98c', '#c9a865'], 220, 2);
      g.strokeStyle = 'rgba(160,120,60,0.25)'; g.lineWidth = 1;
      for (let y = 6; y < S; y += 12) { g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(32, y + 4, 64, y); g.stroke(); }
      break;
    case 'beachsand':
      fill('#ecd79f');
      speckle(['#e0c88b', '#f5e3b3', '#d9c084'], 220, 2);
      break;
    case 'sea':
      fill('#2a8fd6');
      g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const x = rnd() * S, y = rnd() * S;
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 6, y - 3, x + 12, y); g.stroke();
      }
      speckle(['#2585cc', '#3399de'], 80, 3);
      break;
    case 'leaves':
      fill('#8a8a3a');
      speckle(['#7c7a30', '#9a9644', '#c0502a', '#e07a2a', '#e8b030'], 200, 2.5);
      break;
    case 'autumnforest':
      fill('#7a2e1a');
      blobs(['#a83a1e', '#c8561e', '#e08a20', '#6a2614', '#d4a020'], 22, 4, 10);
      break;
    case 'snow':
      fill('#eef3fb');
      speckle(['#dde6f3', '#ffffff', '#e4ebf7'], 200, 2.5);
      break;
    case 'snowfield':
      fill('#dfe8f6');
      blobs(['#cfdbee', '#f4f7fd', '#c4d2ea'], 16, 5, 12);
      break;
    case 'ice':
      fill('#a9dcf5');
      speckle(['#9bd2ef', '#c4e9fb', '#b7e2f8'], 160, 2);
      g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1.5;
      for (let i = 0; i < 7; i++) {
        const x = rnd() * S, y = rnd() * S;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + 10 + rnd() * 10, y + 3); g.stroke();
      }
      break;
    default:
      fill('#888');
  }
  return c;
}

function buildTrackTextures(track) {
  const pad = 240;
  const ox = Math.floor(track.minX - pad), oy = Math.floor(track.minY - pad);
  const mw = Math.ceil(track.maxX + pad) - ox, mh = Math.ceil(track.maxY + pad) - oy;
  const c = document.createElement('canvas');
  c.width = mw; c.height = mh;
  const g = c.getContext('2d');
  const th = track.theme, pts = track.pts, N = track.n;
  const pat = (type, seed) => g.createPattern(makePatternCanvas(type, seed), 'repeat');

  g.save();
  g.translate(-ox, -oy);
  g.fillStyle = pat(th.outside, 11);
  g.fillRect(ox, oy, mw, mh);

  const strip = (extra, style) => {
    g.fillStyle = style;
    const CH = 30;
    for (let i0 = 0; i0 < N; i0 += CH) {
      g.beginPath();
      for (let k = 0; k <= CH; k++) {
        const p = pts[(i0 + k) % N]; const w = p.hw + extra;
        if (k === 0) g.moveTo(p.x - p.nx * w, p.y - p.ny * w); else g.lineTo(p.x - p.nx * w, p.y - p.ny * w);
      }
      for (let k = CH; k >= 0; k--) {
        const p = pts[(i0 + k) % N]; const w = p.hw + extra;
        g.lineTo(p.x + p.nx * w, p.y + p.ny * w);
      }
      g.closePath();
      g.fill();
    }
  };
  // 壁 → 路肩 → 縁石 → 道
  strip(TRACK_MARGIN + TRACK_WALL, th.wall);
  // 壁の影
  strip(TRACK_MARGIN + 1.5, 'rgba(0,0,0,0.35)');
  strip(TRACK_MARGIN, pat(th.offroad, 23));
  // 縁石（交互の色）
  for (let i = 0; i < N; i += 3) {
    g.fillStyle = (i / 3) % 2 === 0 ? th.curbA : th.curbB;
    g.beginPath();
    for (const side of [-1, 1]) {
      const a = pts[i], b = pts[(i + 3) % N];
      const wi = a.hw + TRACK_CURB, wb = b.hw + TRACK_CURB;
      g.moveTo(a.x + a.nx * a.hw * side, a.y + a.ny * a.hw * side);
      g.lineTo(b.x + b.nx * b.hw * side, b.y + b.ny * b.hw * side);
      g.lineTo(b.x + b.nx * wb * side, b.y + b.ny * wb * side);
      g.lineTo(a.x + a.nx * wi * side, a.y + a.ny * wi * side);
      g.closePath();
    }
    g.fill();
  }
  // 道（路面ごと）
  const roadPats = { road: pat(th.road, 31), sand: pat('sand', 37), ice: pat('ice', 41) };
  {
    let i0 = 0;
    while (i0 < N) {
      const surf = pts[i0].surf;
      let i1 = i0;
      while (i1 < N && pts[i1].surf === surf && i1 - i0 < 30) i1++;
      g.fillStyle = roadPats[surf] || roadPats.road;
      g.beginPath();
      for (let k = i0; k <= i1; k++) {
        const p = pts[k % N];
        if (k === i0) g.moveTo(p.x - p.nx * p.hw, p.y - p.ny * p.hw); else g.lineTo(p.x - p.nx * p.hw, p.y - p.ny * p.hw);
      }
      for (let k = i1; k >= i0; k--) { const p = pts[k % N]; g.lineTo(p.x + p.nx * p.hw, p.y + p.ny * p.hw); }
      g.closePath();
      g.fill();
      i0 = i1;
    }
  }
  // 白い端線
  g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 1.2;
  for (const side of [-1, 1]) {
    g.beginPath();
    for (let i = 0; i <= N; i++) {
      const p = pts[i % N]; const w = p.hw - 2;
      const x = p.x + p.nx * w * side, y = p.y + p.ny * w * side;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  // スタートライン（チェッカー）
  {
    const p = pts[0];
    const cells = 12, rows = 2, cw = (p.hw * 2) / cells, rh = 3;
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < cells; k++) {
        g.fillStyle = (r + k) % 2 ? '#111' : '#fff';
        const l0 = -p.hw + k * cw, l1 = l0 + cw;
        const f0 = -r * rh, f1 = f0 + rh;
        g.beginPath();
        g.moveTo(p.x + p.nx * l0 + p.tx * f0, p.y + p.ny * l0 + p.ty * f0);
        g.lineTo(p.x + p.nx * l1 + p.tx * f0, p.y + p.ny * l1 + p.ty * f0);
        g.lineTo(p.x + p.nx * l1 + p.tx * f1, p.y + p.ny * l1 + p.ty * f1);
        g.lineTo(p.x + p.nx * l0 + p.tx * f1, p.y + p.ny * l0 + p.ty * f1);
        g.closePath(); g.fill();
      }
    }
  }
  g.restore();

  const data = g.getImageData(0, 0, mw, mh);
  track.tex = new Uint32Array(data.data.buffer);
  track.mw = mw; track.mh = mh; track.ox = ox; track.oy = oy;

  // マップ外のパターン
  const oc = makePatternCanvas(th.outside, 11);
  track.outTex = new Uint32Array(oc.getContext('2d').getImageData(0, 0, 64, 64).data.buffer);

  // ミニマップ
  track.minimap = buildMinimap(track, 170, 170);
  track.thumb = buildMinimap(track, 120, 90);
}

function buildMinimap(track, W, H) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const pad = 12;
  const sw = track.maxX - track.minX, sh = track.maxY - track.minY;
  const sc = Math.min((W - pad * 2) / sw, (H - pad * 2) / sh);
  const offX = (W - sw * sc) / 2 - track.minX * sc, offY = (H - sh * sc) / 2 - track.minY * sc;
  const path = () => {
    g.beginPath();
    for (let i = 0; i <= track.n; i++) {
      const p = track.pts[i % track.n];
      const x = p.x * sc + offX, y = p.y * sc + offY;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
  };
  g.lineJoin = 'round';
  g.lineCap = 'round';
  path(); g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 9; g.stroke();
  path(); g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.stroke();
  // 路面色
  for (let i = 0; i < track.n; i++) {
    const p = track.pts[i];
    if (p.surf === 'road') continue;
    const q = track.pts[(i + 1) % track.n];
    g.strokeStyle = p.surf === 'ice' ? '#7fd0ff' : '#e0b860';
    g.lineWidth = 5;
    g.beginPath(); g.moveTo(p.x * sc + offX, p.y * sc + offY); g.lineTo(q.x * sc + offX, q.y * sc + offY); g.stroke();
  }
  const p0 = track.pts[0];
  g.strokeStyle = '#222'; g.lineWidth = 3;
  g.beginPath();
  g.moveTo((p0.x - p0.nx * 50) * sc + offX, (p0.y - p0.ny * 50) * sc + offY);
  g.lineTo((p0.x + p0.nx * 50) * sc + offX, (p0.y + p0.ny * 50) * sc + offY);
  g.stroke();
  return { canvas: c, sc, offX, offY };
}

function buildTrack(def) {
  const t = buildTrackGeometry(def);
  buildTrackTextures(t);
  return t;
}
