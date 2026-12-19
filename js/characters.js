// ===== キャラクターデータと描画 =====
const CHARACTERS = [
  { id: 'cat', name: 'ニャンタ', animal: 'ネコ', speed: 3, accel: 3, handling: 3, color: '#ff8a1f', fur: '#ffa445', dark: '#b85a08' },
  { id: 'tanuki', name: 'ポン吉', animal: 'タヌキ', speed: 3, accel: 4, handling: 2, color: '#a0703f', fur: '#b5844f', dark: '#5a3a1c' },
  { id: 'frog', name: 'ケロ美', animal: 'カエル', speed: 2, accel: 4, handling: 4, color: '#34b04a', fur: '#62cf5a', dark: '#1d7a2e' },
  { id: 'rabbit', name: 'ウサミ', animal: 'ウサギ', speed: 2, accel: 5, handling: 3, color: '#ff6fae', fur: '#ffc9e0', dark: '#c0407a' },
  { id: 'bear', name: 'ゴンタ', animal: 'クマ', speed: 5, accel: 1, handling: 2, color: '#5c3418', fur: '#704224', dark: '#341a08' },
  { id: 'fox', name: 'コンタ', animal: 'キツネ', speed: 4, accel: 3, handling: 3, color: '#f2c010', fur: '#f7b928', dark: '#b07a00' },
  { id: 'penguin', name: 'ペン太', animal: 'ペンギン', speed: 3, accel: 2, handling: 5, color: '#1e2c70', fur: '#23347e', dark: '#0e1640' },
  { id: 'pig', name: 'ブー助', animal: 'ブタ', speed: 4, accel: 2, handling: 3, color: '#ffb0c4', fur: '#ffc2d2', dark: '#d97a96' },
];

// スプライト: 160x140 のキャンバス、原点は下中央 (80,132)。ワールド 1 単位 = 20px
const KART_SPRITE_W = 160, KART_SPRITE_H = 140, KART_SPRITE_PPU = 20, KART_SPRITE_BASE = 132;

const Draw = {
  rr(g, x, y, w, h, r, fill) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); }
  },
  circle(g, x, y, r, fill) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); },
  ellipse(g, x, y, rx, ry, fill, rot) { g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); },
  poly(g, pts, fill) {
    g.beginPath(); g.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.closePath(); g.fillStyle = fill; g.fill();
  },
  outline(g, w) { g.lineWidth = w || 3; g.strokeStyle = 'rgba(30,20,20,0.85)'; g.stroke(); },
};

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (amt >= 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
  else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

// 耳など頭の後ろのパーツ
function drawEars(g, ch, view, x, y, r) {
  const fur = ch.fur, inner = ch.id === 'fox' ? '#fff3d6' : '#ffb3c6';
  const sides = view === 'side' ? [0.15] : [-1, 1];
  for (const d of sides) {
    const dx = view === 'side' ? -0.25 : d;
    switch (ch.id) {
      case 'cat':
        Draw.poly(g, [x + dx * r * 0.82, y - r * 0.3, x + dx * r * 0.92, y - r * 1.18, x + dx * r * 0.22, y - r * 0.86], fur);
        Draw.outline(g);
        if (view === 'front') Draw.poly(g, [x + dx * r * 0.74, y - r * 0.45, x + dx * r * 0.82, y - r * 0.98, x + dx * r * 0.36, y - r * 0.8], inner);
        break;
      case 'fox':
        Draw.poly(g, [x + dx * r * 0.9, y - r * 0.2, x + dx * r * 1.05, y - r * 1.45, x + dx * r * 0.18, y - r * 0.85], fur);
        Draw.outline(g);
        Draw.poly(g, [x + dx * r * 0.8, y - r * 0.4, x + dx * r * 0.93, y - r * 1.2, x + dx * r * 0.35, y - r * 0.82], view === 'front' ? inner : '#5a3000');
        break;
      case 'rabbit':
        Draw.ellipse(g, x + dx * r * 0.42, y - r * 1.35, r * 0.27, r * 0.78, fur, dx * 0.15);
        Draw.outline(g);
        if (view === 'front') Draw.ellipse(g, x + dx * r * 0.42, y - r * 1.32, r * 0.13, r * 0.6, inner, dx * 0.15);
        break;
      case 'bear':
        Draw.circle(g, x + dx * r * 0.74, y - r * 0.74, r * 0.36, fur); Draw.outline(g);
        Draw.circle(g, x + dx * r * 0.74, y - r * 0.74, r * 0.18, shade(ch.fur, -0.35));
        break;
      case 'tanuki':
        Draw.circle(g, x + dx * r * 0.72, y - r * 0.78, r * 0.3, '#4a3020'); Draw.outline(g);
        Draw.circle(g, x + dx * r * 0.72, y - r * 0.78, r * 0.14, '#d8b890');
        break;
      case 'pig':
        Draw.poly(g, [x + dx * r * 0.45, y - r * 0.82, x + dx * r * 1.02, y - r * 1.0, x + dx * r * 0.92, y - r * 0.38], fur);
        Draw.outline(g);
        break;
      case 'frog':
        Draw.circle(g, x + dx * r * 0.52, y - r * 0.78, r * 0.4, fur); Draw.outline(g);
        break;
      default: break;
    }
  }
}

function drawEye(g, x, y, r, lookX) {
  Draw.circle(g, x, y, r, '#fff');
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); Draw.outline(g, 2);
  Draw.circle(g, x + (lookX || 0) * r * 0.25, y + r * 0.1, r * 0.6, '#1a1a1a');
  Draw.circle(g, x + (lookX || 0) * r * 0.25 - r * 0.2, y - r * 0.15, r * 0.2, '#fff');
}

function drawHead(g, ch, view, x, y, r) {
  drawEars(g, ch, view, x, y, r);
  // 頭
  Draw.circle(g, x, y, r, ch.fur);
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); Draw.outline(g);
  if (view === 'back') {
    // 後頭部の模様
    if (ch.id === 'penguin') Draw.ellipse(g, x, y + r * 0.1, r * 0.75, r * 0.7, ch.fur);
    if (ch.id === 'tanuki') Draw.ellipse(g, x, y + r * 0.5, r * 0.5, r * 0.3, shade(ch.fur, -0.2));
    if (ch.id === 'frog') { for (const d of [-1, 1]) { Draw.circle(g, x + d * r * 0.52, y - r * 0.78, r * 0.4, ch.fur); } }
    Draw.ellipse(g, x - r * 0.35, y - r * 0.4, r * 0.25, r * 0.15, 'rgba(255,255,255,0.3)', -0.5);
    return;
  }
  if (view === 'front') {
    // 顔
    switch (ch.id) {
      case 'penguin':
        Draw.circle(g, x - r * 0.3, y - r * 0.05, r * 0.45, '#fff');
        Draw.circle(g, x + r * 0.3, y - r * 0.05, r * 0.45, '#fff');
        Draw.ellipse(g, x, y + r * 0.35, r * 0.6, r * 0.45, '#fff');
        break;
      case 'fox':
        Draw.ellipse(g, x, y + r * 0.45, r * 0.75, r * 0.45, '#fff8e8');
        break;
      case 'tanuki':
        Draw.ellipse(g, x - r * 0.38, y, r * 0.32, r * 0.26, '#4a3020', -0.3);
        Draw.ellipse(g, x + r * 0.38, y, r * 0.32, r * 0.26, '#4a3020', 0.3);
        Draw.ellipse(g, x, y + r * 0.45, r * 0.4, r * 0.3, '#f0dcc0');
        break;
      case 'bear':
        Draw.ellipse(g, x, y + r * 0.42, r * 0.42, r * 0.32, '#c89a6a');
        break;
      case 'rabbit':
        Draw.ellipse(g, x, y + r * 0.42, r * 0.4, r * 0.28, '#fff');
        break;
      default: break;
    }
    // 目
    if (ch.id === 'frog') {
      drawEye(g, x - r * 0.52, y - r * 0.78, r * 0.3, 0);
      drawEye(g, x + r * 0.52, y - r * 0.78, r * 0.3, 0);
    } else {
      drawEye(g, x - r * 0.36, y - r * 0.05, r * 0.2, 0);
      drawEye(g, x + r * 0.36, y - r * 0.05, r * 0.2, 0);
    }
    // ほっぺ
    if (ch.id !== 'penguin' && ch.id !== 'tanuki') {
      Draw.ellipse(g, x - r * 0.62, y + r * 0.3, r * 0.15, r * 0.09, 'rgba(255,90,120,0.55)');
      Draw.ellipse(g, x + r * 0.62, y + r * 0.3, r * 0.15, r * 0.09, 'rgba(255,90,120,0.55)');
    }
    // 鼻・口
    g.lineWidth = 2; g.strokeStyle = '#3a1a1a';
    switch (ch.id) {
      case 'pig':
        Draw.ellipse(g, x, y + r * 0.38, r * 0.32, r * 0.22, '#ff8fab');
        g.beginPath(); g.ellipse(x, y + r * 0.38, r * 0.32, r * 0.22, 0, 0, Math.PI * 2); Draw.outline(g, 2);
        Draw.ellipse(g, x - r * 0.11, y + r * 0.38, r * 0.06, r * 0.1, '#7a2a40');
        Draw.ellipse(g, x + r * 0.11, y + r * 0.38, r * 0.06, r * 0.1, '#7a2a40');
        break;
      case 'penguin':
        Draw.poly(g, [x - r * 0.22, y + r * 0.22, x + r * 0.22, y + r * 0.22, x, y + r * 0.52], '#ffa31a');
        Draw.outline(g, 2);
        break;
      case 'frog':
        g.beginPath(); g.arc(x, y + r * 0.05, r * 0.6, 0.25 * Math.PI, 0.75 * Math.PI); g.stroke();
        break;
      default:
        Draw.ellipse(g, x, y + r * 0.28, r * 0.12, r * 0.08, ch.id === 'rabbit' || ch.id === 'cat' ? '#ff7a9a' : '#2a1a1a');
        g.beginPath();
        g.moveTo(x, y + r * 0.34); g.lineTo(x, y + r * 0.46);
        g.arc(x - r * 0.12, y + r * 0.46, r * 0.12, 0, Math.PI * 0.9);
        g.moveTo(x, y + r * 0.46);
        g.arc(x + r * 0.12, y + r * 0.46, r * 0.12, Math.PI, Math.PI * 0.1, true);
        g.stroke();
        if (ch.id === 'cat') {
          g.lineWidth = 1.5;
          for (const d of [-1, 1]) for (const k of [-1, 1]) {
            g.beginPath(); g.moveTo(x + d * r * 0.35, y + r * 0.35); g.lineTo(x + d * r * 0.95, y + r * (0.3 + k * 0.12)); g.stroke();
          }
        }
    }
    return;
  }
  // 横向き（右向き）
  const ex = x + r * 0.45, ey = y - r * 0.08;
  if (ch.id === 'frog') drawEye(g, x + r * 0.3, y - r * 0.8, r * 0.3, 1);
  switch (ch.id) {
    case 'pig':
      Draw.ellipse(g, x + r * 0.98, y + r * 0.25, r * 0.16, r * 0.24, '#ff8fab');
      g.beginPath(); g.ellipse(x + r * 0.98, y + r * 0.25, r * 0.16, r * 0.24, 0, 0, Math.PI * 2); Draw.outline(g, 2);
      break;
    case 'penguin':
      Draw.ellipse(g, x + r * 0.35, y + r * 0.05, r * 0.55, r * 0.6, '#fff');
      Draw.poly(g, [x + r * 0.85, y + r * 0.1, x + r * 1.35, y + r * 0.28, x + r * 0.85, y + r * 0.42], '#ffa31a');
      break;
    case 'fox':
      Draw.poly(g, [x + r * 0.5, y + r * 0.05, x + r * 1.35, y + r * 0.35, x + r * 0.45, y + r * 0.75], '#fff8e8');
      Draw.circle(g, x + r * 1.3, y + r * 0.33, r * 0.1, '#2a1a1a');
      break;
    case 'bear': case 'tanuki':
      Draw.ellipse(g, x + r * 0.85, y + r * 0.35, r * 0.3, r * 0.24, ch.id === 'bear' ? '#c89a6a' : '#f0dcc0');
      Draw.circle(g, x + r * 1.08, y + r * 0.28, r * 0.09, '#2a1a1a');
      if (ch.id === 'tanuki') Draw.ellipse(g, ex, ey, r * 0.3, r * 0.24, '#4a3020');
      break;
    default:
      Draw.circle(g, x + r * 0.98, y + r * 0.25, r * 0.09, ch.id === 'frog' ? '#1d7a2e' : '#ff7a9a');
  }
  if (ch.id !== 'frog') drawEye(g, ex, ey, r * 0.2, 1);
  Draw.ellipse(g, x + r * 0.55, y + r * 0.42, r * 0.14, r * 0.08, 'rgba(255,90,120,0.5)');
}

function drawWheel(g, x, y, w, h) {
  Draw.rr(g, x, y, w, h, Math.min(w, h) * 0.35, '#222');
  Draw.outline(g, 2);
  g.fillStyle = '#444';
  for (let k = 1; k < 4; k++) g.fillRect(x + 3, y + (h * k) / 4 - 1, w - 6, 2);
}

function drawKartSprite(g, ch, view) {
  const body = ch.color, dark = ch.dark, light = shade(ch.color, 0.35);
  g.lineJoin = 'round';
  if (view === 'back') {
    drawWheel(g, 12, 90, 30, 40);
    drawWheel(g, 118, 90, 30, 40);
    // 本体
    Draw.rr(g, 32, 76, 96, 46, 14, body); Draw.outline(g);
    Draw.rr(g, 38, 80, 84, 10, 5, light);
    Draw.rr(g, 28, 106, 104, 18, 8, dark); Draw.outline(g);
    // マフラー
    for (const mx of [58, 102]) { Draw.circle(g, mx, 113, 7, '#999'); Draw.circle(g, mx, 113, 4, '#333'); }
    // シート
    Draw.rr(g, 50, 52, 60, 32, 12, shade(body, -0.35)); Draw.outline(g);
    // 体
    Draw.ellipse(g, 80, 62, 25, 16, ch.fur);
    if (ch.id === 'fox') { // しっぽ
      Draw.ellipse(g, 118, 66, 12, 22, ch.fur, 0.6); Draw.ellipse(g, 126, 52, 6, 8, '#fff', 0.6);
    }
    drawHead(g, ch, 'back', 80, 36, 25);
  } else if (view === 'front') {
    drawWheel(g, 14, 96, 26, 34);
    drawWheel(g, 120, 96, 26, 34);
    Draw.rr(g, 36, 84, 88, 40, 14, body); Draw.outline(g);
    Draw.rr(g, 44, 110, 72, 14, 6, dark);
    // ライト
    Draw.circle(g, 52, 98, 6, '#fff7b0'); Draw.circle(g, 108, 98, 6, '#fff7b0');
    // 体と腕
    Draw.ellipse(g, 80, 70, 24, 16, ch.id === 'penguin' ? '#fff' : ch.fur);
    Draw.ellipse(g, 58, 76, 8, 6, ch.fur); Draw.ellipse(g, 102, 76, 8, 6, ch.fur);
    // ハンドル
    g.beginPath(); g.ellipse(80, 80, 18, 6, 0, 0, Math.PI * 2); g.lineWidth = 5; g.strokeStyle = '#333'; g.stroke();
    drawHead(g, ch, 'front', 80, 40, 25);
  } else {
    // 横（右向き）
    Draw.rr(g, 14, 84, 132, 34, 14, body); Draw.outline(g);
    Draw.poly(g, [120, 84, 150, 98, 146, 112, 120, 112], body);
    Draw.rr(g, 20, 104, 120, 12, 6, dark);
    Draw.rr(g, 40, 88, 50, 8, 4, light);
    Draw.rr(g, 30, 58, 26, 34, 10, shade(body, -0.35)); Draw.outline(g);
    Draw.ellipse(g, 72, 72, 22, 15, ch.fur);
    Draw.ellipse(g, 96, 80, 10, 6, ch.fur);
    for (const wx of [36, 122]) {
      Draw.circle(g, wx, 116, 17, '#222'); g.beginPath(); g.arc(wx, 116, 17, 0, Math.PI * 2); Draw.outline(g, 2);
      Draw.circle(g, wx, 116, 7, '#888');
    }
    if (ch.id === 'fox') Draw.ellipse(g, 26, 62, 9, 18, ch.fur, -0.9);
    drawHead(g, ch, 'side', 74, 40, 25);
  }
}

const CharSprites = {
  cache: {},
  // view: 0=後ろ 1=右向き 2=前 3=左向き
  get(charIdx, view) {
    const key = charIdx + '_' + view;
    if (this.cache[key]) return this.cache[key];
    const c = document.createElement('canvas');
    c.width = KART_SPRITE_W; c.height = KART_SPRITE_H;
    const g = c.getContext('2d');
    const ch = CHARACTERS[charIdx];
    if (view === 3) {
      g.translate(KART_SPRITE_W, 0); g.scale(-1, 1);
      drawKartSprite(g, ch, 'side');
    } else {
      drawKartSprite(g, ch, ['back', 'side', 'front'][view]);
    }
    this.cache[key] = c;
    return c;
  },
};
