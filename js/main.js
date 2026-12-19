// ===== 起動・画面遷移 =====
const Game = {
  state: 'title',
  t: 0,
  sel: 0,
  playerChar: 0,
  course: 0,
  totals: null,
  race: null,
  paused: false,
  pauseSel: 0,
  tracks: {},
  thumbs: [],
  rows: null,
  last: 0,

  init() {
    this.canvas = document.getElementById('game');
    this.g = this.canvas.getContext('2d');
    Input.init(this.canvas);
    Renderer.init(this.canvas);
    TRACK_DEFS.forEach((d, i) => { this.thumbs[i] = buildMinimap(buildTrackGeometry(d), 120, 90); });
    this.goTitle();
    requestAnimationFrame((ts) => { this.last = ts; this.loop(ts); });
  },

  getTrack(i) {
    const d = TRACK_DEFS[i];
    if (!this.tracks[d.id]) this.tracks[d.id] = buildTrack(d);
    return this.tracks[d.id];
  },

  goTitle() {
    this.state = 'title'; this.sel = 0; this.race = null; this.paused = false;
    Sound.engineStop();
    Sound.music('title');
  },

  startGP() {
    this.state = 'select'; this.sel = this.playerChar;
    Sound.play('select');
  },

  startRace() {
    const track = this.getTrack(this.course);
    // スタート順：初戦はランダム、以降はポイント順
    let grid = CHARACTERS.map((_, i) => i);
    if (this.course === 0) {
      for (let i = grid.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [grid[i], grid[j]] = [grid[j], grid[i]]; }
    } else {
      grid.sort((a, b) => this.totals[b] - this.totals[a] || a - b);
    }
    this.race = new Race(track, this.playerChar, grid);
    this.state = 'race'; this.paused = false;
    Sound.engineStart();
    Sound.music(TRACK_DEFS[this.course].song);
    Sound.setTempo(1);
  },

  finishRace() {
    const res = this.race.results();
    res.forEach((r) => { this.totals[r.charIdx] += r.points; });
    this.rows = res;
    this.state = 'result';
    Sound.stopDrift();
    Sound.engineStop();
    Sound.music('result');
  },

  loop(ts) {
    const dt = Math.min(0.05, (ts - this.last) / 1000);
    this.last = ts;
    this.t += dt;
    try {
      this.update(dt);
      this.draw();
    } catch (e) {
      console.error(e);
    }
    Input.endFrame();
    requestAnimationFrame((n) => this.loop(n));
  },

  menuNav(count, cols) {
    cols = cols || 1;
    if (Input.right && cols > 1) { this.sel = (this.sel + 1) % count; Sound.play('move'); }
    if (Input.left && cols > 1) { this.sel = (this.sel + count - 1) % count; Sound.play('move'); }
    if (Input.downKey) { this.sel = cols > 1 ? (this.sel + cols) % count : (this.sel + 1) % count; Sound.play('move'); }
    if (Input.up) { this.sel = cols > 1 ? (this.sel + count - cols) % count : (this.sel + count - 1) % count; Sound.play('move'); }
  },

  update(dt) {
    const click = UI.clickedButton();
    const hover = UI.hoverButton();
    switch (this.state) {
      case 'title': {
        if (Input.up || Input.downKey || Input.left || Input.right) { this.sel = 1 - this.sel; Sound.play('move'); }
        if (hover === 'start') this.sel = 0; else if (hover === 'sound') this.sel = 1;
        if (click === 'sound' || (Input.ok && this.sel === 1)) { Sound.setEnabled(!Sound.enabled); Sound.play('select'); }
        else if (click === 'start' || (Input.hit('Enter', 'NumpadEnter', 'Space') && this.sel === 0)) { this.startGP(); }
        Sound.music('title');
        break;
      }
      case 'select': {
        this.menuNav(8, 4);
        if (hover && hover[0] === 'c') this.sel = parseInt(hover.slice(1), 10);
        if (click && click[0] === 'c') { this.sel = parseInt(click.slice(1), 10); this.confirmChar(); }
        else if (click === 'ok' || Input.ok) this.confirmChar();
        if (Input.back) { this.goTitle(); Sound.play('cancel'); }
        break;
      }
      case 'gp': {
        if (click === 'go' || Input.ok) { Sound.play('select'); this.startRace(); }
        if (Input.back) { this.state = 'select'; this.sel = this.playerChar; Sound.play('cancel'); }
        break;
      }
      case 'race': this.updateRace(dt, click, hover); break;
      case 'result': {
        if (click === 'next' || Input.ok) {
          Sound.play('select');
          if (this.course >= TRACK_DEFS.length - 1) { this.makeFinal(); this.state = 'final'; Sound.music('result'); }
          else { this.course++; this.state = 'gp'; }
        }
        break;
      }
      case 'final': {
        if (click === 'title' || Input.ok) { Sound.play('select'); this.goTitle(); }
        break;
      }
      default: break;
    }
  },

  confirmChar() {
    this.playerChar = this.sel;
    this.totals = new Array(CHARACTERS.length).fill(0);
    this.course = 0;
    this.state = 'gp';
    Sound.play('select');
  },

  makeFinal() {
    this.ranking = CHARACTERS.map((_, i) => ({ charIdx: i, total: this.totals[i] }))
      .sort((a, b) => b.total - a.total || (a.charIdx === this.playerChar ? -1 : 1));
  },

  updateRace(dt, click, hover) {
    if (this.paused) {
      if (Input.up || Input.downKey) { this.pauseSel = 1 - this.pauseSel; Sound.play('move'); }
      if (hover === 'resume') this.pauseSel = 0; else if (hover === 'quit') this.pauseSel = 1;
      if (Input.hit('Escape') || click === 'resume' || (Input.hit('Enter', 'NumpadEnter', 'Space') && this.pauseSel === 0)) {
        this.paused = false; Sound.play('select');
        if (this.race.state !== 'done') Sound.engineStart();
      } else if (click === 'quit' || (Input.hit('Enter', 'NumpadEnter', 'Space') && this.pauseSel === 1)) {
        Sound.play('cancel'); this.goTitle();
      }
      return;
    }
    if (Input.hit('Escape')) {
      this.paused = true; this.pauseSel = 0;
      Sound.engineStop();
      return;
    }
    this.race.update(dt);
    if (this.race.state === 'done') this.finishRace();
  },

  draw() {
    const g = this.g;
    g.imageSmoothingEnabled = true;
    if (this.state !== 'race') Input.setTouchButtons([]);
    switch (this.state) {
      case 'title': UI.title(g, this.t, this.sel, Storage.load()); break;
      case 'select': UI.select(g, this.t, this.sel); break;
      case 'gp': UI.grandprix(g, this.t, this.thumbs, this.course, this.totals[this.playerChar]); break;
      case 'race':
        Renderer.drawScene(this.race.scene());
        UI.hud(g, this.race, this.t);
        if (this.paused) { Input.setTouchButtons([]); UI.pause(g, this.pauseSel); }
        else UI.buttons = [];
        break;
      case 'result': UI.result(g, this.t, this.rows, this.totals, this.course >= TRACK_DEFS.length - 1); break;
      case 'final': UI.final(g, this.t, this.ranking, this.playerChar); break;
      default: break;
    }
  },
};

window.addEventListener('load', () => Game.init());
