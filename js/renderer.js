// ===== 疑似3D描画（Mode7風） =====
const Renderer = {
  W: 960, H: 540,
  LW: 480, LH: 270,        // 地面の内部解像度（半分）
  HZ: 92,                  // 地平線（内部解像度）
  FOCAL: 300,              // 焦点距離（内部解像度）
  CAM_H: 10, CAM_DIST: 26,
  DECOR_PPU: 8,

  init(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.low = document.createElement('canvas');
    this.low.width = this.LW; this.low.height = this.LH;
    this.lctx = this.low.getContext('2d');
    this.img = this.lctx.createImageData(this.LW, this.LH);
    this.buf = new Uint32Array(this.img.data.buffer);
    this.decorSprites = {};
    for (const t of ['tree', 'bush', 'palm', 'rock', 'parasol', 'maple', 'ginkgo', 'pine', 'snowman']) {
      this.decorSprites[t] = makeDecorSprite(t);
    }
    this.bgCache = {};
  },

  get HZF() { return this.HZ * 2; },
  get F() { return this.FOCAL * 2; },

  background(theme) {
    const key = theme.bg;
    if (!this.bgCache[key]) this.bgCache[key] = makePanorama(theme, this.HZF);
    return this.bgCache[key];
  },

  drawBackground(theme, angle, time) {
    const g = this.ctx, bg = this.background(theme);
    g.drawImage(bg.sky, 0, 0, this.W, this.HZF + 2);
    const wrap = (img, off, y) => {
      const pw = img.width;
      let ox = ((off % pw) + pw) % pw;
      g.drawImage(img, -ox, y || 0);
      if (pw - ox < this.W) g.drawImage(img, pw - ox, y || 0);
    };
    wrap(bg.clouds, angle * 380 + time * 6);
    wrap(bg.far, angle * 480);
    wrap(bg.near, angle * 600);
  },

  drawGround(track, cam) {
    const LW = this.LW, LH = this.LH, HZ = this.HZ, FOC = this.FOCAL;
    const buf = this.buf;
    const tex = track.tex, mw = track.mw, mh = track.mh, ox = track.ox, oy = track.oy;
    const out = track.outTex;
    const ca = Math.cos(cam.angle), sa = Math.sin(cam.angle);
    const fr = track.theme.fog[0], fg = track.theme.fog[1], fb = track.theme.fog[2];
    const camH = cam.h;
    const y0 = Math.floor(HZ);
    for (let y = y0; y < LH; y++) {
      const dy = y - HZ + 0.5;
      const dist = (camH * FOC) / dy;
      const k = dist / FOC;
      const stepX = -sa * k, stepY = ca * k;
      let wx = cam.x + ca * dist - ox - stepX * (LW / 2 - 0.5);
      let wy = cam.y + sa * dist - oy - stepY * (LW / 2 - 0.5);
      let row = y * LW;
      let fogT = (dist - 260) / 900;
      fogT = fogT < 0 ? 0 : fogT > 1 ? 1 : fogT;
      fogT = fogT * fogT * 0.9 + (fogT > 0.95 ? (fogT - 0.95) * 2 : 0);
      if (fogT >= 0.999) {
        const c = 0xff000000 | (fb << 16) | (fg << 8) | fr;
        for (let x = 0; x < LW; x++) buf[row + x] = c;
        continue;
      }
      if (fogT <= 0) {
        for (let x = 0; x < LW; x++) {
          const ix = Math.floor(wx), iy = Math.floor(wy);
          buf[row + x] = (ix >= 0 && iy >= 0 && ix < mw && iy < mh) ? tex[iy * mw + ix] : out[((iy & 63) << 6) | (ix & 63)];
          wx += stepX; wy += stepY;
        }
      } else {
        const it = 1 - fogT;
        const ar = fr * fogT, ag = fg * fogT, ab = fb * fogT;
        for (let x = 0; x < LW; x++) {
          const ix = Math.floor(wx), iy = Math.floor(wy);
          const c = (ix >= 0 && iy >= 0 && ix < mw && iy < mh) ? tex[iy * mw + ix] : out[((iy & 63) << 6) | (ix & 63)];
          const r = (c & 255) * it + ar, gg = ((c >> 8) & 255) * it + ag, b = ((c >> 16) & 255) * it + ab;
          buf[row + x] = 0xff000000 | (b << 16) | (gg << 8) | r;
          wx += stepX; wy += stepY;
        }
      }
    }
    this.lctx.putImageData(this.img, 0, 0);
    const g = this.ctx;
    g.imageSmoothingEnabled = false;
    g.drawImage(this.low, 0, y0, LW, LH - y0, 0, y0 * 2, this.W, (LH - y0) * 2);
    g.imageSmoothingEnabled = true;
  },

  project(cam, wx, wy, wz) {
    const dx = wx - cam.x, dy = wy - cam.y;
    const ca = Math.cos(cam.angle), sa = Math.sin(cam.angle);
    const f = dx * ca + dy * sa;
    if (f < 3) return null;
    const s = -dx * sa + dy * ca;
    const F = this.F;
    const sc = F / f;
    return { f, sc, sx: this.W / 2 + s * sc, sy: this.HZF + (cam.h - (wz || 0)) * sc, gy: this.HZF + cam.h * sc };
  },

  // scene: { track, cam, karts, items, particles, time, player }
  drawScene(scene) {
    const g = this.ctx;
    const track = scene.track, cam = scene.cam;
    this.drawBackground(track.theme, cam.angle, scene.time || 0);
    this.drawGround(track, cam);

    const list = [];
    const W = this.W;
    const add = (wx, wy, wz, kind, obj, maxF) => {
      const p = this.project(cam, wx, wy, wz);
      if (!p || p.f > (maxF || 1500)) return;
      if (p.sx < -500 || p.sx > W + 500) return;
      p.kind = kind; p.obj = obj;
      list.push(p);
    };
    for (const d of track.decor) add(d.x, d.y, 0, 'decor', d);
    // スタートゲート
    {
      const p0 = track.pts[0];
      add(p0.x, p0.y, 0, 'gate', p0);
    }
    if (scene.items) {
      for (const b of scene.items.boxes) if (b.active) add(b.x, b.y, 0, 'box', b, 900);
      for (const o of scene.items.objs) add(o.x, o.y, o.z || 0, o.type, o, 900);
    }
    for (const k of scene.karts) add(k.x, k.y, k.z, 'kart', k, 1100);
    if (scene.particles) for (const pt of scene.particles) add(pt.x, pt.y, pt.z, 'particle', pt, 600);

    list.sort((a, b) => b.f - a.f);
    const t = scene.time || 0;
    for (const p of list) {
      const fade = p.f > 900 ? Math.max(0, 1 - (p.f - 900) / 600) : 1;
      g.globalAlpha = fade;
      switch (p.kind) {
        case 'decor': this.drawDecor(p); break;
        case 'gate': this.drawGate(cam, p.obj); break;
        case 'box': this.drawBox(p, t); break;
        case 'kart': this.drawKart(p, cam, scene); break;
        case 'acorn': this.drawWorldIcon(p, 'acorn', 3.4, t); break;
        case 'bee': this.drawWorldIcon(p, 'bee', 4.2, t); break;
        case 'mud': this.drawMud(p); break;
        case 'particle': this.drawParticle(p); break;
        default: break;
      }
    }
    g.globalAlpha = 1;
  },

  drawDecor(p) {
    const d = p.obj, img = this.decorSprites[d.type];
    if (!img) return;
    const s = p.sc * d.size / this.DECOR_PPU;
    const w = img.width * s, h = img.height * s;
    if (w < 1) return;
    this.ctx.drawImage(img, p.sx - w / 2, p.gy - h, w, h);
  },

  drawGate(cam, p0) {
    const g = this.ctx;
    const w = p0.hw + 8;
    const a = this.project(cam, p0.x - p0.nx * w, p0.y - p0.ny * w, 0);
    const b = this.project(cam, p0.x + p0.nx * w, p0.y + p0.ny * w, 0);
    if (!a || !b) return;
    const H = 22;
    const at = a.gy - H * a.sc, bt = b.gy - H * b.sc;
    g.fillStyle = '#ddd'; g.strokeStyle = '#333'; g.lineWidth = 1.5;
    for (const q of [[a, at], [b, bt]]) {
      const pw = Math.max(2, 1.4 * q[0].sc);
      g.fillRect(q[0].sx - pw / 2, q[1], pw, q[0].gy - q[1]);
    }
    // 横断幕
    const bh = 5;
    g.beginPath();
    g.moveTo(a.sx, at); g.lineTo(b.sx, bt);
    g.lineTo(b.sx, bt + bh * b.sc); g.lineTo(a.sx, at + bh * a.sc);
    g.closePath();
    g.fillStyle = '#e8322e'; g.fill(); g.stroke();
    const cx = (a.sx + b.sx) / 2, cy = (at + bt) / 2 + (bh * (a.sc + b.sc) / 2) / 2;
    const fs = bh * (a.sc + b.sc) / 2 * 0.7;
    if (fs > 4) {
      g.font = `bold ${fs | 0}px sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#fff';
      g.fillText('START', cx, cy);
    }
  },

  drawBox(p, t) {
    const g = this.ctx;
    const b = p.obj;
    const size = 5.2 * p.sc;
    if (size < 2) return;
    const bob = Math.sin(t * 3 + b.x) * 0.6;
    const cy = p.gy - (3.2 + bob) * p.sc;
    // 影
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.beginPath(); g.ellipse(p.sx, p.gy, size * 0.45, size * 0.12, 0, 0, Math.PI * 2); g.fill();
    g.save();
    g.translate(p.sx, cy);
    g.rotate(Math.sin(t * 1.7 + b.y) * 0.35);
    const sq = size * (0.75 + 0.25 * Math.abs(Math.cos(t * 2.2 + b.x)));
    const hue = (t * 160 + b.x * 3) % 360;
    const grad = g.createLinearGradient(-sq / 2, -sq / 2, sq / 2, sq / 2);
    grad.addColorStop(0, `hsla(${hue},90%,65%,0.92)`);
    grad.addColorStop(0.5, `hsla(${(hue + 120) % 360},90%,65%,0.92)`);
    grad.addColorStop(1, `hsla(${(hue + 240) % 360},90%,65%,0.92)`);
    g.fillStyle = grad;
    Draw.rr(g, -sq / 2, -size / 2, sq, size, size * 0.15);
    g.fill();
    g.lineWidth = Math.max(1, size * 0.06); g.strokeStyle = 'rgba(255,255,255,0.9)'; g.stroke();
    if (size > 8) {
      g.font = `bold ${(size * 0.7) | 0}px sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = size * 0.08; g.strokeStyle = '#333';
      g.strokeText('?', 0, size * 0.04);
      g.fillStyle = '#fff'; g.fillText('?', 0, size * 0.04);
    }
    g.restore();
  },

  drawWorldIcon(p, type, size, t) {
    const g = this.ctx;
    const s = size * p.sc;
    if (s < 2) return;
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.beginPath(); g.ellipse(p.sx, p.gy, s * 0.4, s * 0.12, 0, 0, Math.PI * 2); g.fill();
    g.save();
    g.translate(p.sx, p.sy - s * 0.4);
    if (type === 'acorn') g.rotate(t * 12);
    drawItemIcon(g, type, 0, 0, s);
    g.restore();
  },

  drawMud(p) {
    const g = this.ctx;
    const s = p.sc;
    if (s < 0.3) return;
    g.fillStyle = '#5a3c20';
    g.beginPath(); g.ellipse(p.sx, p.gy, 3.6 * s, 1.1 * s, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#6b4a2a';
    g.beginPath(); g.ellipse(p.sx, p.gy - 0.8 * s, 2.4 * s, 1.4 * s, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#8a6440';
    g.beginPath(); g.ellipse(p.sx - 0.7 * s, p.gy - 1.3 * s, 0.9 * s, 0.5 * s, 0, 0, Math.PI * 2); g.fill();
  },

  drawParticle(p) {
    const g = this.ctx, pt = p.obj;
    const s = pt.size * p.sc;
    if (s < 0.5) return;
    g.globalAlpha *= Math.min(1, pt.life / pt.max * 2);
    g.fillStyle = pt.color;
    if (pt.star) {
      g.save(); g.translate(p.sx, p.sy); g.rotate(pt.life * 6);
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? s * 0.45 : s;
        const a = (i / 10) * Math.PI * 2;
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath(); g.fill(); g.restore();
    } else {
      g.beginPath(); g.arc(p.sx, p.sy, s, 0, Math.PI * 2); g.fill();
    }
  },

  drawKart(p, cam, scene) {
    const g = this.ctx, k = p.obj;
    const shrink = k.shrinkTime > 0 ? 0.6 : 1;
    const sc = p.sc * shrink;
    const t = scene.time || 0;
    // 影
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.beginPath(); g.ellipse(p.sx, p.gy, 3.4 * sc, 1.0 * sc, 0, 0, Math.PI * 2); g.fill();

    const viewDir = Math.atan2(k.y - cam.y, k.x - cam.x);
    const d = angDiff(k.heading + k.spinAngle, viewDir);
    const ad = Math.abs(d);
    const view = ad < Math.PI / 4 ? 0 : ad > Math.PI * 0.75 ? 2 : d > 0 ? 1 : 3;
    const img = CharSprites.get(k.charIdx, view);
    const s = sc / KART_SPRITE_PPU;
    const w = KART_SPRITE_W * s, h = KART_SPRITE_H * s;
    const baseY = p.sy;

    g.save();
    g.translate(p.sx, baseY);
    let rot = 0;
    if (view === 0 || view === 2) {
      if (k.drift) rot = k.drift * 0.12 * (view === 0 ? 1 : -1);
      else rot = k.steerVis * 0.05;
    }
    // 走行中の小さな揺れ
    const bounce = k.speed > 5 && k.z === 0 ? Math.sin(t * 40 + k.charIdx) * 0.15 * sc : 0;
    g.rotate(rot);
    g.drawImage(img, -w / 2, -KART_SPRITE_BASE * s + bounce, w, h);
    g.restore();

    // ドリフト火花
    if (k.drift && k.z === 0) {
      const lv = k.sparkLevel;
      const cols = lv === 2 ? ['#ffb020', '#ff6a00', '#fff2a0'] : lv === 1 ? ['#5ab8ff', '#2a7bff', '#d8f0ff'] : ['rgba(230,230,230,0.8)', 'rgba(200,200,200,0.7)'];
      for (const side of [-1, 1]) {
        const wx = p.sx + side * 2.6 * sc;
        const wy = p.gy - 0.2 * sc;
        const n = lv ? 6 : 3;
        for (let i = 0; i < n; i++) {
          g.fillStyle = cols[(Math.random() * cols.length) | 0];
          const r = (lv ? 0.35 : 0.5) * sc * (0.5 + Math.random());
          g.beginPath();
          g.arc(wx + (Math.random() - 0.5) * 1.6 * sc - k.drift * Math.random() * 1.5 * sc, wy - Math.random() * 1.6 * sc, r, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
    // ブースト炎
    if (k.boostTime > 0 && view === 0) {
      for (const side of [-1, 1]) {
        const fx = p.sx + side * 1.1 * sc, fy = baseY - 1.0 * sc;
        const fl = (1.2 + Math.random() * 0.8) * sc;
        g.fillStyle = 'rgba(255,120,20,0.9)';
        g.beginPath(); g.ellipse(fx, fy, 0.55 * sc, fl * 0.6, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,240,140,0.95)';
        g.beginPath(); g.ellipse(fx, fy, 0.3 * sc, fl * 0.35, 0, 0, Math.PI * 2); g.fill();
      }
    }
    // バリア
    if (k.shieldTime > 0) {
      const blink = k.shieldTime < 2 && Math.floor(t * 10) % 2 === 0;
      if (!blink) {
        const cy = baseY - 3.2 * sc, r = 4.4 * sc;
        g.fillStyle = 'rgba(120,220,255,0.22)';
        g.beginPath(); g.arc(p.sx, cy, r, 0, Math.PI * 2); g.fill();
        g.lineWidth = Math.max(1, 0.25 * sc); g.strokeStyle = 'rgba(80,200,255,0.9)'; g.stroke();
        g.strokeStyle = 'rgba(255,255,255,0.9)';
        g.beginPath(); g.arc(p.sx, cy, r * 0.8, t * 5, t * 5 + 1.4); g.stroke();
        g.beginPath(); g.arc(p.sx, cy, r * 0.8, t * 5 + Math.PI, t * 5 + Math.PI + 1.4); g.stroke();
      }
    }
    // かみなり雲（縮んでいる）
    if (k.shrinkTime > 0 && p.sc > 3) {
      drawItemIcon(g, 'thunder', p.sx, baseY - 8 * sc, 4 * p.sc);
    }
  },
};

// ===== 背景パノラマ =====
function makePanorama(theme, HZF) {
  const PW = 2048;
  const mk = (h) => { const c = document.createElement('canvas'); c.width = PW; c.height = h; return c; };
  const sky = document.createElement('canvas'); sky.width = 4; sky.height = HZF;
  {
    const g = sky.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, HZF);
    gr.addColorStop(0, theme.skyTop); gr.addColorStop(1, theme.skyBottom);
    g.fillStyle = gr; g.fillRect(0, 0, 4, HZF);
  }
  const rnd = mulberry32(theme.bg.length * 131);
  const profile = (base, amps) => {
    const ph = amps.map(() => rnd() * Math.PI * 2);
    return (x) => {
      let h = base;
      amps.forEach((a, i) => { h += a[1] * Math.sin((2 * Math.PI * a[0] * x) / PW + ph[i]); });
      return h;
    };
  };
  const ridge = (g, fn, color, bottom) => {
    g.fillStyle = color;
    g.beginPath(); g.moveTo(0, bottom);
    for (let x = 0; x <= PW; x += 4) g.lineTo(x, fn(x));
    g.lineTo(PW, bottom); g.closePath(); g.fill();
  };
  const clouds = mk(HZF);
  {
    const g = clouds.getContext('2d');
    const n = theme.bg === 'snowpeaks' ? 6 : 10;
    for (let i = 0; i < n; i++) {
      const x = (i / n) * PW + rnd() * 120, y = 20 + rnd() * (HZF * 0.4), s = 14 + rnd() * 18;
      g.fillStyle = theme.bg === 'autumn' ? 'rgba(255,240,220,0.85)' : 'rgba(255,255,255,0.9)';
      for (const ox of [0, PW, -PW]) {
        for (let k = 0; k < 5; k++) {
          g.beginPath(); g.arc(x + ox + (k - 2) * s * 0.9, y + (k % 2) * s * 0.25, s * (k === 2 ? 1.2 : 0.85), 0, Math.PI * 2); g.fill();
        }
      }
    }
  }
  const far = mk(HZF), near = mk(HZF);
  const fg = far.getContext('2d'), ng = near.getContext('2d');
  switch (theme.bg) {
    case 'hills':
      ridge(fg, profile(HZF - 55, [[3, 18], [7, 10], [13, 5]]), '#7d9fc9', HZF);
      ridge(ng, profile(HZF - 22, [[5, 9], [11, 5], [23, 2]]), '#3f9a43', HZF);
      for (let x = 0; x < PW; x += 18 + rnd() * 30) {
        const y = profile(HZF - 22, [[5, 9], [11, 5], [23, 2]]);
        ng.fillStyle = '#2f7d34';
        ng.beginPath(); ng.arc(x, HZF - 16 - rnd() * 10, 6 + rnd() * 6, 0, Math.PI * 2); ng.fill();
        void y;
      }
      break;
    case 'sea': {
      ridge(fg, profile(HZF - 18, [[4, 10], [9, 6]]), '#8fb4c8', HZF - 8);
      fg.fillStyle = '#1f7fd0'; fg.fillRect(0, HZF - 14, PW, 14);
      fg.strokeStyle = 'rgba(255,255,255,0.5)'; fg.lineWidth = 1;
      for (let i = 0; i < 80; i++) {
        const x = rnd() * PW, y = HZF - 12 + rnd() * 11;
        fg.beginPath(); fg.moveTo(x, y); fg.lineTo(x + 6 + rnd() * 10, y); fg.stroke();
      }
      // ヤシのシルエット
      for (let i = 0; i < 14; i++) {
        const x = rnd() * PW, h = 26 + rnd() * 20;
        ng.strokeStyle = '#1e5a2a'; ng.lineWidth = 3;
        ng.beginPath(); ng.moveTo(x, HZF); ng.quadraticCurveTo(x + 6, HZF - h / 2, x + 3, HZF - h); ng.stroke();
        ng.fillStyle = '#2a7a34';
        for (let k = 0; k < 5; k++) {
          ng.beginPath(); ng.ellipse(x + 3 + Math.cos(k * 1.3) * 9, HZF - h + Math.sin(k * 1.3) * 3, 11, 3, k * 1.3, 0, Math.PI * 2); ng.fill();
        }
      }
      break;
    }
    case 'autumn':
      ridge(fg, profile(HZF - 70, [[2, 22], [5, 14], [11, 6]]), '#9a6a8a', HZF);
      ridge(ng, profile(HZF - 34, [[4, 12], [9, 7], [19, 3]]), '#b8441e', HZF);
      for (let x = 0; x < PW; x += 6 + rnd() * 10) {
        ng.fillStyle = ['#d8601e', '#e8a020', '#a8301a', '#f0c030'][(rnd() * 4) | 0];
        ng.beginPath(); ng.arc(x, HZF - 4 - rnd() * 22, 4 + rnd() * 5, 0, Math.PI * 2); ng.fill();
      }
      break;
    case 'snowpeaks': {
      const fp = (x) => {
        let h = HZF - 30;
        h -= 50 * Math.abs(Math.sin((2 * Math.PI * 3 * x) / PW + 0.7));
        h -= 22 * Math.abs(Math.sin((2 * Math.PI * 7 * x) / PW + 1.9));
        return h;
      };
      ridge(fg, fp, '#8a9cc0', HZF);
      fg.save();
      fg.beginPath(); fg.moveTo(0, HZF);
      for (let x = 0; x <= PW; x += 4) fg.lineTo(x, fp(x));
      fg.lineTo(PW, HZF); fg.closePath(); fg.clip();
      ridge(fg, (x) => fp(x) + 16 + 6 * Math.sin(x * 0.05), '#f6f9ff', 0);
      fg.restore();
      // 手前は上が雪なので逆に塗る
      const fp2 = (x) => fp(x) + 18 + 6 * Math.sin(x * 0.05);
      fg.fillStyle = '#8a9cc0';
      fg.beginPath(); fg.moveTo(0, HZF);
      for (let x = 0; x <= PW; x += 4) fg.lineTo(x, Math.max(fp2(x), fp(x)));
      fg.lineTo(PW, HZF); fg.closePath(); fg.fill();
      for (let x = 0; x < PW; x += 10 + rnd() * 14) {
        const h = 14 + rnd() * 16;
        ng.fillStyle = '#2a5a40';
        ng.beginPath(); ng.moveTo(x - h * 0.35, HZF); ng.lineTo(x, HZF - h); ng.lineTo(x + h * 0.35, HZF); ng.closePath(); ng.fill();
        ng.fillStyle = '#f0f6ff';
        ng.beginPath(); ng.moveTo(x - h * 0.12, HZF - h * 0.66); ng.lineTo(x, HZF - h); ng.lineTo(x + h * 0.12, HZF - h * 0.66); ng.closePath(); ng.fill();
      }
      break;
    }
    default: break;
  }
  return { sky, clouds, far, near };
}

// ===== 装飾スプライト（PPU=8） =====
function makeDecorSprite(type) {
  const sizes = { tree: [120, 190], bush: [110, 64], palm: [150, 230], rock: [100, 60], parasol: [130, 150], maple: [130, 190], ginkgo: [110, 200], pine: [110, 210], snowman: [90, 130] };
  const [W, H] = sizes[type];
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.lineJoin = 'round';
  const cx = W / 2;
  const trunk = (w, h, col) => { Draw.rr(g, cx - w / 2, H - h, w, h, 3, col || '#7a4a22'); Draw.outline(g, 3); };
  const blob = (x, y, r, col) => {
    Draw.circle(g, x, y, r, col); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); Draw.outline(g, 3);
  };
  switch (type) {
    case 'tree': case 'maple': {
      trunk(18, 70);
      const cols = type === 'tree' ? ['#2f8a34', '#3fa544', '#57bf52'] : ['#c8361e', '#e0521e', '#f08a2a'];
      blob(cx - 26, 92, 30, cols[0]); blob(cx + 26, 92, 30, cols[0]);
      blob(cx, 60, 38, cols[1]);
      blob(cx, 96, 32, cols[1]);
      Draw.circle(g, cx - 12, 48, 12, cols[2]);
      break;
    }
    case 'bush':
      blob(cx - 28, 40, 22, '#2f8a34'); blob(cx + 28, 40, 22, '#2f8a34'); blob(cx, 32, 28, '#3fa544');
      Draw.circle(g, cx - 8, 22, 8, '#57bf52');
      g.fillStyle = '#ff6a8a'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(cx - 35 + i * 17, 36 + (i % 2) * 10, 4, 0, Math.PI * 2); g.fill(); }
      break;
    case 'palm': {
      g.strokeStyle = '#8a5a2a'; g.lineWidth = 14; g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx - 10, H - 4); g.quadraticCurveTo(cx + 26, H - 100, cx + 6, 60); g.stroke();
      g.strokeStyle = '#6a4018'; g.lineWidth = 2;
      for (let y = H - 20; y > 70; y -= 14) { g.beginPath(); g.moveTo(cx - 4 + (H - y) * 0.06, y); g.lineTo(cx + 10 + (H - y) * 0.06, y - 4); g.stroke(); }
      for (let k = 0; k < 7; k++) {
        const a = -Math.PI / 2 + (k - 3) * 0.55;
        g.save(); g.translate(cx + 6, 58); g.rotate(a + Math.PI / 2);
        Draw.ellipse(g, 0, -34, 10, 36, k % 2 ? '#2f9a3a' : '#3fb04a');
        g.beginPath(); g.ellipse(0, -34, 10, 36, 0, 0, Math.PI * 2); Draw.outline(g, 2);
        g.restore();
      }
      blob(cx, 66, 7, '#6a3a12'); blob(cx + 12, 68, 7, '#6a3a12');
      break;
    }
    case 'rock':
      Draw.poly(g, [8, H - 2, 18, 22, 46, 8, 78, 16, 94, H - 2], '#8a8a92'); Draw.outline(g, 3);
      Draw.poly(g, [24, 26, 46, 14, 60, 24, 40, 34], '#a8a8b0');
      break;
    case 'parasol':
      Draw.rr(g, cx - 3, 30, 6, H - 30, 2, '#eee'); Draw.outline(g, 2);
      for (let i = 0; i < 6; i++) {
        g.fillStyle = i % 2 ? '#fff' : '#ff4040';
        g.beginPath(); g.moveTo(cx, 18);
        g.arc(cx, 52, 60, Math.PI + (i / 6) * Math.PI, Math.PI + ((i + 1) / 6) * Math.PI);
        g.closePath(); g.fill();
      }
      g.beginPath(); g.arc(cx, 52, 60, Math.PI, 0); Draw.outline(g, 3);
      break;
    case 'ginkgo':
      trunk(16, 70);
      Draw.poly(g, [cx, 6, cx + 46, 150, cx - 46, 150], '#f2c21a'); Draw.outline(g, 3);
      Draw.poly(g, [cx, 30, cx + 20, 90, cx - 14, 90], '#ffe060');
      break;
    case 'pine': {
      trunk(14, 40, '#5a3a1a');
      const layers = [[170, 52], [125, 42], [82, 32], [44, 22]];
      for (const [y, w] of layers) {
        Draw.poly(g, [cx, y - 62, cx + w, y, cx - w, y], '#22603a'); Draw.outline(g, 3);
        Draw.poly(g, [cx, y - 62, cx + w * 0.45, y - 34, cx - w * 0.45, y - 34], '#f4f8ff');
      }
      break;
    }
    case 'snowman':
      blob(cx, H - 36, 34, '#f8fbff');
      blob(cx, H - 88, 24, '#f8fbff');
      Draw.rr(g, cx - 18, H - 128, 36, 22, 3, '#333'); Draw.rr(g, cx - 26, H - 110, 52, 6, 3, '#333');
      Draw.circle(g, cx - 8, H - 92, 3, '#222'); Draw.circle(g, cx + 8, H - 92, 3, '#222');
      Draw.poly(g, [cx, H - 86, cx + 18, H - 82, cx, H - 80], '#ff8a1a');
      Draw.rr(g, cx - 24, H - 70, 48, 8, 4, '#e23b3b');
      break;
    default: break;
  }
  return c;
}
