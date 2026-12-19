// ===== キー入力・タッチ入力 =====
const Input = {
  keys: Object.create(null),
  pressed: Object.create(null),
  tk: Object.create(null),        // タッチボタンが作る仮想キー
  tpressed: Object.create(null),
  pts: new Map(),                 // 押されているタッチ位置
  touchBtns: [],                  // UI が毎フレーム登録する { key, x, y, w, h }
  touchMode: false,
  clicks: [],
  mouse: { x: -1, y: -1 },

  init(canvas) {
    const block = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'];
    window.addEventListener('keydown', (e) => {
      if (block.includes(e.code)) e.preventDefault();
      if (!this.keys[e.code]) this.pressed[e.code] = true;
      this.keys[e.code] = true;
      Sound.unlock();
    });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    window.addEventListener('blur', () => { this.keys = Object.create(null); this.pts.clear(); this.tk = Object.create(null); });
    const toCanvas = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) * canvas.width / r.width, y: (e.clientY - r.top) * canvas.height / r.height };
    };
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      Sound.unlock();
      const p = toCanvas(e);
      if (e.pointerType === 'touch') {
        if (!this.touchMode) { this.touchMode = true; this.goFullscreen(); }
        this.pts.set(e.pointerId, p);
        try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 非対応 */ }
        this.applyTouches();
      }
      this.clicks.push(p);
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = toCanvas(e);
      if (e.pointerType === 'touch') {
        if (this.pts.has(e.pointerId)) { this.pts.set(e.pointerId, p); this.applyTouches(); }
      } else {
        this.mouse = p;
      }
    });
    const end = (e) => {
      if (e.pointerType === 'touch') { this.pts.delete(e.pointerId); this.applyTouches(); }
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.pts.clear(); this.tk = Object.create(null); } });
  },

  goFullscreen() {
    try {
      const el = document.documentElement;
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (req && !document.fullscreenElement) {
        const r = req.call(el);
        if (r && r.then) r.then(() => { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); }).catch(() => {});
      }
    } catch (err) { /* 全画面にできない環境 */ }
  },

  // タッチ位置からボタンの押下状態を更新
  applyTouches() {
    const next = Object.create(null);
    for (const p of this.pts.values()) {
      for (const b of this.touchBtns) {
        if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) next[b.key] = true;
      }
    }
    for (const k in next) if (!this.tk[k]) this.tpressed[k] = true;
    this.tk = next;
  },

  setTouchButtons(list) {
    this.touchBtns = list;
    if (!list.length && this.pts.size === 0) this.tk = Object.create(null);
  },

  down(...codes) { return codes.some(c => this.keys[c] || this.tk[c]); },
  hit(...codes) { return codes.some(c => this.pressed[c] || this.tpressed[c]); },
  endFrame() { this.pressed = Object.create(null); this.tpressed = Object.create(null); this.clicks.length = 0; },

  get accel() { return this.down('ArrowUp', 'KeyW'); },
  get brake() { return this.down('ArrowDown', 'KeyS'); },
  get steer() { return (this.down('ArrowRight', 'KeyD') ? 1 : 0) - (this.down('ArrowLeft', 'KeyA') ? 1 : 0); },
  get drift() { return this.down('Space'); },
  get itemHit() { return this.hit('ShiftLeft', 'ShiftRight', 'KeyX'); },
  get accelHit() { return this.hit('ArrowUp', 'KeyW'); },

  // メニュー用
  get ok() { return this.hit('Enter', 'NumpadEnter', 'Space'); },
  get back() { return this.hit('Escape', 'Backspace'); },
  get up() { return this.hit('ArrowUp', 'KeyW'); },
  get downKey() { return this.hit('ArrowDown', 'KeyS'); },
  get left() { return this.hit('ArrowLeft', 'KeyA'); },
  get right() { return this.hit('ArrowRight', 'KeyD'); },
};
