// ===== HUD・メニュー描画 =====
const FONT = "'Hiragino Maru Gothic ProN','Yu Gothic UI','Meiryo',sans-serif";

function fmtTime(t) {
  if (t == null) return '--:--.--';
  const m = Math.floor(t / 60), s = t - m * 60;
  return String(m).padStart(2, '0') + ':' + s.toFixed(2).padStart(5, '0');
}

const UI = {
  buttons: [],

  text(g, str, x, y, size, color, align, stroke) {
    g.font = `bold ${size}px ${FONT}`;
    g.textAlign = align || 'left';
    g.textBaseline = 'middle';
    if (stroke) {
      g.lineWidth = Math.max(3, size * 0.14);
      g.strokeStyle = stroke;
      g.lineJoin = 'round';
      g.strokeText(str, x, y);
    }
    g.fillStyle = color || '#fff';
    g.fillText(str, x, y);
  },

  panel(g, x, y, w, h, fill, line) {
    Draw.rr(g, x, y, w, h, 14, fill || 'rgba(20,30,60,0.78)');
    g.lineWidth = 3; g.strokeStyle = line || 'rgba(255,255,255,0.7)'; g.stroke();
  },

  // ボタン（クリック領域も登録）
  button(g, id, label, x, y, w, h, selected) {
    this.buttons.push({ id, x, y, w, h });
    Draw.rr(g, x, y, w, h, h / 2, selected ? '#ffcf2e' : '#3a5ca8');
    g.lineWidth = 4; g.strokeStyle = selected ? '#fff' : '#9fb8f0'; g.stroke();
    this.text(g, label, x + w / 2, y + h / 2 + 1, h * 0.46, selected ? '#4a2a00' : '#fff', 'center');
  },

  clickedButton() {
    for (const c of Input.clicks) {
      for (const b of this.buttons) {
        if (c.x >= b.x && c.x <= b.x + b.w && c.y >= b.y && c.y <= b.y + b.h) return b.id;
      }
    }
    return null;
  },
  hoverButton() {
    const m = Input.mouse;
    for (const b of this.buttons) {
      if (m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h) return b.id;
    }
    return null;
  },

  // 背景（市松＋グラデ）
  menuBg(g, t, c1, c2) {
    const gr = g.createLinearGradient(0, 0, 0, 540);
    gr.addColorStop(0, c1 || '#2c6fd6'); gr.addColorStop(1, c2 || '#8fd0ff');
    g.fillStyle = gr; g.fillRect(0, 0, 960, 540);
    g.save();
    g.globalAlpha = 0.12; g.fillStyle = '#fff';
    const s = 60, off = (t * 30) % (s * 2);
    for (let y = -s * 2; y < 540 + s; y += s) {
      for (let x = -s * 2; x < 960 + s; x += s * 2) {
        g.fillRect(x + off + ((y / s) & 1 ? s : 0), y + off * 0.0, s, s);
      }
    }
    g.restore();
  },

  charFace(g, ci, x, y, size, view) {
    const img = CharSprites.get(ci, view == null ? 2 : view);
    const s = size / KART_SPRITE_W;
    g.drawImage(img, x - size / 2, y - KART_SPRITE_BASE * s, size, KART_SPRITE_H * s);
  },

  // ===== タイトル =====
  title(g, t, sel, best) {
    this.buttons = [];
    this.menuBg(g, t, '#1f4fb8', '#8fd8ff');
    // 流れるカート
    for (let i = 0; i < CHARACTERS.length; i++) {
      const x = ((t * 70 + i * 150) % 1300) - 170;
      this.charFace(g, i, x, 330 + Math.sin(t * 4 + i) * 3, 110, 1);
    }
    g.fillStyle = '#4caf50'; g.fillRect(0, 335, 960, 8);
    g.fillStyle = '#555'; g.fillRect(0, 343, 960, 6);
    const bob = Math.sin(t * 2) * 4;
    this.text(g, 'どうぶつカート', 480, 90 + bob, 78, '#ffe23a', 'center', '#b3200f');
    this.text(g, 'グランプリ', 480, 168 + bob, 64, '#fff', 'center', '#1a3a90');
    this.button(g, 'start', 'スタート', 360, 372, 240, 52, sel === 0);
    this.button(g, 'sound', Sound.enabled ? '音：ON' : '音：OFF', 620, 372, 140, 52, sel === 1);
    this.text(g, Input.touchMode
      ? '画面のボタンで そうさ：◀▶ ハンドル / アクセル / ドリフト（おしっぱなし） / アイテム'
      : '↑/W アクセル  ↓/S ブレーキ  ←→/AD ハンドル  Space ドリフト  Shift/X アイテム  Esc ポーズ', 480, 452, 17, '#fff', 'center', 'rgba(0,0,60,0.8)');
    // ベストタイム
    this.panel(g, 150, 470, 660, 56);
    TRACK_DEFS.forEach((d, i) => {
      const x = 170 + i * 160;
      this.text(g, d.name, x, 487, 13, '#cfe0ff');
      this.text(g, fmtTime(best[d.id]), x, 511, 19, best[d.id] != null ? '#ffe23a' : '#889');
    });
  },

  // ===== キャラ選択 =====
  select(g, t, sel) {
    this.buttons = [];
    this.menuBg(g, t, '#2a8a52', '#bff0c8');
    this.text(g, 'キャラクターをえらんでね', 480, 44, 38, '#fff', 'center', '#14572e');
    const cols = 4, cw = 130, ch = 124, gx = 40, gy = 92;
    CHARACTERS.forEach((c, i) => {
      const x = gx + (i % cols) * (cw + 12), y = gy + Math.floor(i / cols) * (ch + 14);
      this.buttons.push({ id: 'c' + i, x, y, w: cw, h: ch });
      const on = i === sel;
      Draw.rr(g, x, y, cw, ch, 14, on ? '#fff6c8' : 'rgba(255,255,255,0.65)');
      g.lineWidth = on ? 5 : 2; g.strokeStyle = on ? '#ff9a00' : '#777'; g.stroke();
      this.charFace(g, i, x + cw / 2, y + 88 + (on ? Math.sin(t * 8) * 3 : 0), 100, 2);
      this.text(g, c.name, x + cw / 2, y + 108, 16, '#333', 'center');
    });
    // 詳細
    const c = CHARACTERS[sel];
    this.panel(g, 620, 92, 300, 262);
    this.charFace(g, sel, 770, 330 + Math.sin(t * 3) * 3, 170, 0);
    this.text(g, `${c.name}（${c.animal}）`, 770, 130, 26, '#fff', 'center');
    // 能力値
    this.panel(g, 40, 384, 880, 100);
    const bars = [['速さ', c.speed, '#ff6a4a'], ['加速', c.accel, '#4ab0ff'], ['曲がりやすさ', c.handling, '#5ad06a']];
    bars.forEach((b, i) => {
      const y = 408 + i * 28;
      this.text(g, b[0], 70, y, 19, '#fff');
      for (let k = 0; k < 5; k++) {
        Draw.rr(g, 220 + k * 62, y - 10, 56, 20, 6, k < b[1] ? b[2] : 'rgba(255,255,255,0.2)');
      }
    });
    this.button(g, 'ok', 'けってい', 680, 396, 220, 48, true);
    this.text(g, '←→↑↓で選ぶ / Enterで決定 / Escでもどる', 480, 510, 17, '#fff', 'center', 'rgba(0,40,0,0.7)');
  },

  // ===== グランプリ選択 =====
  grandprix(g, t, thumbs, done, points) {
    this.buttons = [];
    this.menuBg(g, t, '#8a3ad0', '#f0c0ff');
    this.text(g, 'グランプリ', 480, 44, 40, '#fff', 'center', '#4a1a80');
    this.text(g, '4つのコースを走って、ポイントのいちばん多い人がゆうしょう！', 480, 86, 20, '#fff', 'center', '#4a1a80');
    TRACK_DEFS.forEach((d, i) => {
      const x = 40 + i * 225, y = 120;
      Draw.rr(g, x, y, 205, 250, 14, i === done ? '#fff6c8' : 'rgba(255,255,255,0.8)');
      g.lineWidth = i === done ? 5 : 2; g.strokeStyle = i === done ? '#ff9a00' : '#777'; g.stroke();
      this.text(g, `コース ${i + 1}`, x + 102, y + 24, 18, '#7a3ac0', 'center');
      this.text(g, d.name, x + 102, y + 52, 21, '#222', 'center');
      const th = thumbs[i];
      Draw.rr(g, x + 12, y + 72, 181, 90, 8, THEMES[d.theme].map);
      if (th) g.drawImage(th.canvas, x + 12 + (181 - 120) / 2, y + 72, 120, 90);
      g.fillStyle = '#333';
      this.text(g, d.desc, x + 102, y + 190, 13, '#444', 'center');
      this.text(g, `ベスト ${fmtTime(Storage.load()[d.id])}`, x + 102, y + 224, 15, '#555', 'center');
      if (i < done) this.text(g, '✔', x + 180, y + 24, 26, '#2a9a3a', 'center');
    });
    if (done > 0) {
      this.text(g, `ここまでのポイント: ${points} てん`, 480, 400, 24, '#fff', 'center', '#4a1a80');
    }
    this.button(g, 'go', done === 0 ? '出発！' : `コース ${done + 1} へ 出発！`, 330, 430, 300, 56, true);
  },

  // ===== レース画面 HUD =====
  hud(g, race, t) {
    const pl = race.player;
    const track = race.track;
    // 順位
    const rank = pl.rank;
    const rc = rank === 1 ? '#ffd23a' : rank <= 3 ? '#fff' : '#ddd';
    const tm = Input.touchMode;
    if (tm) {
      this.text(g, String(rank), 170, 56, 72, rc, 'center', '#1a1a60');
      this.text(g, ['st', 'nd', 'rd'][rank - 1] || 'th', 206, 70, 26, rc, 'left', '#1a1a60');
      this.text(g, '/ 8', 206, 40, 18, '#fff', 'left', '#1a1a60');
    } else {
      this.text(g, String(rank), 80, 470, 120, rc, 'center', '#1a1a60');
      this.text(g, ['st', 'nd', 'rd'][rank - 1] || 'th', 140, 490, 38, rc, 'left', '#1a1a60');
      this.text(g, '/ 8', 150, 440, 24, '#fff', 'left', '#1a1a60');
    }
    // ラップ・タイム
    this.panel(g, 700, 12, 250, 88, 'rgba(10,20,50,0.6)');
    const lap = Math.min(RACE_LAPS, Math.max(1, pl.lap));
    this.text(g, 'LAP', 718, 34, 20, '#cfe0ff');
    this.text(g, `${lap}/${RACE_LAPS}`, 800, 34, 30, '#fff');
    this.text(g, 'TIME', 718, 70, 20, '#cfe0ff');
    this.text(g, fmtTime(Math.max(0, race.time)), 790, 70, 30, '#fff');
    // アイテム枠
    Draw.rr(g, 20, 16, 84, 84, 16, 'rgba(10,20,50,0.6)');
    g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke();
    if (pl.rouletteTime > 0) {
      drawItemIcon(g, ITEM_KEYS[Math.floor(t * 18) % ITEM_KEYS.length], 62, 58, 62);
    } else if (pl.item) {
      const pop = 1 + Math.sin(t * 8) * 0.06;
      drawItemIcon(g, pl.item, 62, 58, 64 * pop);
      this.text(g, ITEM_INFO[pl.item].name, 62, 116, 15, '#fff', 'center', '#222');
    }
    // ミニマップ
    const mm = track.minimap;
    g.globalAlpha = 0.85;
    const mx = 780, my = tm ? 106 : 370;
    g.drawImage(mm.canvas, mx, my);
    g.globalAlpha = 1;
    for (const k of race.karts) {
      const x = mx + k.x * mm.sc + mm.offX, y = my + k.y * mm.sc + mm.offY;
      g.beginPath(); g.arc(x, y, k.isPlayer ? 6 : 4, 0, Math.PI * 2);
      g.fillStyle = k.char.color; g.fill();
      g.lineWidth = k.isPlayer ? 3 : 1.5; g.strokeStyle = k.isPlayer ? '#fff' : '#222'; g.stroke();
    }
    // 速度
    if (!tm) {
      this.text(g, String(Math.max(0, Math.round(pl.speed * 1.6))), 920, 350, 34, '#fff', 'right', '#1a1a60');
      this.text(g, 'km/h', 920, 374, 15, '#fff', 'right', '#1a1a60');
    }
    if (tm) this.touchControls(g);
    // ドリフトゲージ
    if (pl.drift) {
      const lv = pl.sparkLevel;
      const w = 160, x = 400, y = 500;
      Draw.rr(g, x, y, w, 14, 7, 'rgba(0,0,0,0.5)');
      const fill = Math.min(1, pl.driftCharge / DRIFT_ORANGE);
      Draw.rr(g, x, y, Math.max(8, w * fill), 14, 7, lv === 2 ? '#ff9a1a' : lv === 1 ? '#4ab0ff' : '#ddd');
    }
    // 逆走
    if (pl.wrongTime > 0.8 && Math.floor(t * 4) % 2 === 0) {
      this.text(g, 'ぎゃくそう！', 480, 150, 64, '#ff3a3a', 'center', '#fff');
    }
    // 雷フラッシュ
    if (race.flash > 0) { g.fillStyle = `rgba(255,255,255,${race.flash})`; g.fillRect(0, 0, 960, 540); }
    // バナー
    if (race.banner) {
      const b = race.banner;
      const s = Math.min(1, (99 - b.t < 90 ? 1 : 1));
      this.text(g, b.text, 480, 190, 60 * s, '#ffe23a', 'center', '#b3200f');
    }
    // カウントダウン
    if (race.state === 'countdown') {
      const c = race.countT;
      const rem = GO_AT - c;
      if (rem > 0 && rem <= 3) {
        const n = Math.ceil(rem);
        const frac = rem - Math.floor(rem - 1e-6) - 1 + 1;
        const sc = 1 + (1 - (rem % 1 || 1)) * 0.4;
        const col = ['#ff3a3a', '#ffcf2e', '#5ad06a'][3 - n] || '#fff';
        g.save(); g.translate(480, 230); g.scale(1.3 - 0.3 * (rem % 1 || 1) + 0 * frac * sc, 1.3 - 0.3 * (rem % 1 || 1));
        this.text(g, String(n), 0, 0, 160, col, 'center', '#fff');
        g.restore();
      }
    } else if (race.state === 'racing' && race.time < 1.2) {
      this.text(g, 'GO!', 480, 230, 150, '#5ad06a', 'center', '#fff');
    }
    // ゴール後メッセージ
    if (race.state === 'finish') {
      this.text(g, `${pl.rank}位でゴール！`, 480, 270, 44, '#fff', 'center', '#1a1a60');
      if (race.newBest) this.text(g, 'ベストタイム こうしん！', 480, 320, 28, '#ffe23a', 'center', '#b3200f');
    }
  },

  // スマホ用の操作ボタン（描画しつつ当たり判定を Input に登録）
  touchControls(g) {
    const defs = [
      { key: 'ArrowLeft', label: '◀', x: 16, y: 392, w: 132, h: 132, col: '#4a7ae0' },
      { key: 'ArrowRight', label: '▶', x: 160, y: 392, w: 132, h: 132, col: '#4a7ae0' },
      { key: 'ArrowUp', label: 'アクセル', x: 780, y: 396, w: 164, h: 128, col: '#3ac060' },
      { key: 'Space', label: 'ドリフト', x: 630, y: 420, w: 136, h: 104, col: '#e0a020' },
      { key: 'ArrowDown', label: 'ブレーキ', x: 630, y: 306, w: 136, h: 88, col: '#d04a4a' },
      { key: 'ShiftLeft', label: 'アイテム', x: 780, y: 286, w: 164, h: 98, col: '#a050d8' },
      { key: 'Escape', label: 'Ⅱ', x: 880, y: 10, w: 70, h: 0, col: '#555' },
    ];
    const pause = defs[defs.length - 1];
    pause.x = 440; pause.y = 8; pause.w = 80; pause.h = 44;
    for (const d of defs) {
      const on = !!Input.tk[d.key];
      g.globalAlpha = on ? 0.85 : 0.45;
      Draw.rr(g, d.x, d.y, d.w, d.h, 22, d.col);
      g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke();
      g.globalAlpha = on ? 1 : 0.9;
      const big = d.label.length <= 2;
      this.text(g, d.label, d.x + d.w / 2, d.y + d.h / 2, big ? Math.min(48, d.h * 0.4) : 24, '#fff', 'center', 'rgba(0,0,0,0.55)');
    }
    g.globalAlpha = 1;
    Input.setTouchButtons(defs);
  },

  pause(g, sel) {
    this.buttons = [];
    g.fillStyle = 'rgba(0,0,30,0.6)'; g.fillRect(0, 0, 960, 540);
    this.text(g, 'ポーズ', 480, 150, 64, '#fff', 'center', '#1a1a60');
    this.button(g, 'resume', 'さいかい', 340, 220, 280, 56, sel === 0);
    this.button(g, 'quit', 'タイトルへもどる', 340, 296, 280, 56, sel === 1);
  },

  // ===== レース結果 =====
  result(g, t, rows, totals, last) {
    this.buttons = [];
    this.menuBg(g, t, '#d08a1a', '#ffe9a8');
    this.text(g, 'レースけっか', 480, 36, 36, '#fff', 'center', '#7a4a00');
    rows.forEach((r, i) => {
      const y = 70 + i * 48;
      Draw.rr(g, 150, y, 660, 42, 10, r.isPlayer ? '#fff6a8' : 'rgba(255,255,255,0.8)');
      if (r.isPlayer) { g.lineWidth = 3; g.strokeStyle = '#ff9a00'; g.stroke(); }
      this.text(g, `${r.rank}`, 185, y + 22, 26, i < 3 ? '#d08a00' : '#555', 'center');
      this.charFace(g, r.charIdx, 245, y + 36, 46, 2);
      this.text(g, CHARACTERS[r.charIdx].name, 285, y + 22, 21, '#222');
      this.text(g, r.time != null ? fmtTime(r.time) : '---', 520, y + 22, 21, '#444');
      this.text(g, `+${r.points}`, 650, y + 22, 22, '#d03a1a', 'center');
      this.text(g, `計 ${totals[r.charIdx]}`, 760, y + 22, 19, '#555', 'center');
    });
    this.button(g, 'next', last ? 'そうごうけっかへ' : 'つぎのコースへ', 330, 466, 300, 52, true);
  },

  // ===== 総合結果 =====
  final(g, t, ranking, playerChar) {
    this.buttons = [];
    this.menuBg(g, t, '#3a2a90', '#f0b0ff');
    this.text(g, 'そうごうけっか', 480, 36, 38, '#ffe23a', 'center', '#2a1a60');
    // 表彰台
    const base = 330;
    const spots = [[480, 130, 1], [340, 95, 2], [620, 70, 3]];
    spots.forEach(([x, h, pos]) => {
      const r = ranking[pos - 1];
      g.fillStyle = pos === 1 ? '#ffd23a' : pos === 2 ? '#d0d6e0' : '#d08a50';
      Draw.rr(g, x - 70, base - h + 60, 140, h, 8, g.fillStyle);
      g.lineWidth = 3; g.strokeStyle = '#444'; g.stroke();
      this.text(g, String(pos), x, base - h + 100, 44, '#fff', 'center', '#444');
      const bob = pos === 1 ? Math.abs(Math.sin(t * 5)) * 14 : 0;
      this.charFace(g, r.charIdx, x, base - h + 60 - bob, 130, 2);
      this.text(g, CHARACTERS[r.charIdx].name, x, base - h + 130, 17, '#333', 'center');
    });
    // 全順位
    ranking.forEach((r, i) => {
      const col = i < 4 ? 0 : 1, row = i % 4;
      const x = 60 + col * 450, y = 400 + row * 28;
      this.text(g, `${i + 1}位 ${CHARACTERS[r.charIdx].name}`, x, y, 19, r.charIdx === playerChar ? '#ffe23a' : '#fff', 'left', '#2a1a60');
      this.text(g, `${r.total}てん`, x + 330, y, 19, r.charIdx === playerChar ? '#ffe23a' : '#fff', 'right', '#2a1a60');
    });
    this.button(g, 'title', 'タイトルへ', 800, 470, 140, 44, true);
    const you = ranking.findIndex(r => r.charIdx === playerChar) + 1;
    this.text(g, you === 1 ? 'ゆうしょう！おめでとう！' : `あなたは ${you}位 でした`, 480, 76, 30, '#fff', 'center', '#2a1a60');
  },
};
