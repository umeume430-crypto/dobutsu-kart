// ===== サウンド（Web Audio API でプログラム生成） =====
const Sound = (() => {
  let ctx = null, master = null, musicBus = null, sfxBus = null, noiseBuf = null;
  let pulse25 = null, pulse12 = null;
  let enabled = true;
  try { enabled = localStorage.getItem('dkgp_sound') !== 'off'; } catch (e) { /* 使えない環境 */ }

  // ---------- 曲データ（1トークン = 8分音符、'-' = のばす、'.' = 休み） ----------
  const SONGS = {
    title: {
      bpm: 128, leadWave: 'p25',
      lead: 'E5 - G5 - C6 - B5 A5  G5 - E5 - C5 - D5 E5  F5 - A5 - D6 - C6 B5  A5 - G5 - - - . .  E5 - G5 - C6 - E6 -  D6 - C6 - A5 - G5 -  F5 - E5 - D5 - G5 -  C5 - - - . . . .',
      bass: 'C3 . G3 . C3 . G3 .  C3 . G3 . C3 . G3 .  F2 . C3 . F2 . C3 .  G2 . D3 . G2 . D3 .  C3 . G3 . C3 . G3 .  A2 . E3 . A2 . E3 .  F2 . C3 . G2 . D3 .  C3 . G3 . C3 - - .',
      drums: 'k . h . s . h .  k . h k s . h h',
    },
    harappa: {
      bpm: 152, leadWave: 'square',
      lead: 'F5 . F5 G5 A5 - C6 -  A5 - G5 F5 G5 - - .  D5 . D5 E5 F5 - A5 -  G5 - F5 E5 F5 - - .  A#5 - A#5 - A5 - A5 -  G5 - G5 A5 G5 F5 E5 -  F5 - A5 - C6 - D6 -  C6 - A5 - G5 - - .',
      bass: 'F2 . F3 . F2 . F3 .  C3 . C4 . C3 . C4 .  D3 . D4 . D3 . D4 .  C3 . C4 . C3 . C4 .  A#2 . A#3 . A#2 . A#3 .  C3 . C4 . C3 . C4 .  F2 . F3 . F2 . F3 .  C3 . C4 . E3 . G3 .',
      drums: 'k . h k s . h .  k . h k s . h s',
    },
    beach: {
      bpm: 138, leadWave: 'triangle',
      lead: 'B5 . G5 . D5 G5 . B5  A5 . F#5 . D5 - . .  C6 . A5 . E5 A5 . C6  B5 . G5 . D5 - . .  E5 G5 . E5 G5 . A5 B5  A5 - G5 - E5 - D5 -  C5 E5 . G5 . A5 . B5  A5 . F#5 . G5 - . .',
      bass: 'G2 . . D3 G2 . D3 .  D3 . . A2 D3 . A2 .  A2 . . E3 A2 . E3 .  G2 . . D3 G2 . D3 .  C3 . . G2 C3 . G2 .  A2 . . E3 A2 . E3 .  C3 . . G2 C3 . G2 .  D3 . . A2 G2 . D3 .',
      drums: 'k . h s . h k h',
    },
    momiji: {
      bpm: 144, leadWave: 'p25',
      lead: 'A5 - C6 - D6 - E6 -  D6 C6 A5 - G5 - A5 -  E5 - G5 - A5 - C6 -  A5 G5 E5 - D5 - E5 -  A5 - A5 C6 D6 - D6 E6  G6 - E6 - D6 - C6 -  D6 - C6 A5 G5 - E5 G5  A5 - - - . . . .',
      bass: 'A2 . E3 . A2 . E3 .  A2 . E3 . G2 . D3 .  E2 . B2 . G2 . D3 .  A2 . E3 . A2 . E3 .  F2 . C3 . F2 . C3 .  C3 . G3 . C3 . G3 .  G2 . D3 . G2 . D3 .  A2 . E3 . A2 - . .',
      drums: 'k . h . s . h h  k k h . s . h .',
    },
    yukiyama: {
      bpm: 156, leadWave: 'p12',
      lead: 'D5 - F5 - A5 - D6 -  C6 - A5 - F5 - G5 A5  A#5 - A5 - G5 - F5 -  E5 - F5 - G5 - A5 -  D6 - D6 E6 F6 - E6 D6  C6 - A5 - C6 - D6 -  A#5 - A5 G5 F5 - E5 F5  D5 - - - A4 - C#5 -',
      bass: 'D2 D3 D2 D3 D2 D3 D2 D3  F2 F3 F2 F3 F2 F3 F2 F3  A#1 A#2 A#1 A#2 A#1 A#2 A#1 A#2  C2 C3 C2 C3 A1 A2 A1 A2  D2 D3 D2 D3 D2 D3 D2 D3  F2 F3 F2 F3 C2 C3 C2 C3  A#1 A#2 A#1 A#2 G1 G2 G1 G2  D2 D3 D2 D3 A1 A2 A1 A2',
      drums: 'k h s h k k s h',
    },
    result: {
      bpm: 116, leadWave: 'p25',
      lead: 'C5 - E5 - G5 - C6 -  B5 - G5 - E5 - G5 -  A5 - F5 - C6 - A5 -  G5 - - - - - . .  E5 - G5 - C6 - E6 -  D6 - B5 - G5 - B5 -  C6 - G5 - E5 - D5 -  C5 - - - - - . .',
      bass: 'C3 . G2 . C3 . G2 .  G2 . D3 . G2 . D3 .  F2 . C3 . F2 . C3 .  G2 . D3 . G2 . B2 .  C3 . G2 . C3 . G2 .  G2 . D3 . G2 . D3 .  F2 . C3 . G2 . G2 .  C3 . G2 . C3 - - .',
      drums: 'k . h . s . h .',
    },
  };

  const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
  function noteFreq(name) {
    const m = /^([A-G]#?)(-?\d)$/.exec(name);
    if (!m) return 0;
    const midi = 12 * (parseInt(m[2], 10) + 1) + NOTE[m[1]];
    return 440 * Math.pow(2, (midi - 69) / 12);
  }
  function parseTrack(str, isDrum) {
    const tok = str.trim().split(/\s+/);
    const ev = new Array(tok.length).fill(null);
    for (let i = 0; i < tok.length; i++) {
      const t = tok[i];
      if (t === '-' || t === '.') continue;
      if (isDrum) { ev[i] = t; continue; }
      let n = 1;
      while (tok[i + n] === '-') n++;
      ev[i] = { f: noteFreq(t), steps: n };
    }
    return ev;
  }
  const compiled = {};
  for (const k in SONGS) {
    const s = SONGS[k];
    compiled[k] = { bpm: s.bpm, leadWave: s.leadWave, lead: parseTrack(s.lead), bass: parseTrack(s.bass), drums: parseTrack(s.drums, true) };
  }

  function makePulse(duty) {
    const n = 32, re = new Float32Array(n), im = new Float32Array(n);
    for (let k = 1; k < n; k++) im[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
    return ctx.createPeriodicWave(re, im);
  }

  function unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = enabled ? 0.55 : 0; master.connect(ctx.destination);
      musicBus = ctx.createGain(); musicBus.gain.value = 0.32; musicBus.connect(master);
      sfxBus = ctx.createGain(); sfxBus.gain.value = 0.8; sfxBus.connect(master);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      pulse25 = makePulse(0.25); pulse12 = makePulse(0.125);
      if (wantSong) startSong(wantSong);
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  function setWave(o, type) {
    if (type === 'p25') o.setPeriodicWave(pulse25);
    else if (type === 'p12') o.setPeriodicWave(pulse12);
    else o.type = type;
  }

  function tone(freq, dur, opt) {
    if (!ctx) return;
    opt = opt || {};
    const t = opt.when || ctx.currentTime;
    const o = ctx.createOscillator();
    setWave(o, opt.type || 'square');
    o.frequency.setValueAtTime(freq, t);
    if (opt.slide) o.frequency.exponentialRampToValueAtTime(opt.slide, t + dur);
    const g = ctx.createGain();
    const v = opt.vol == null ? 0.2 : opt.vol;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.006);
    g.gain.setValueAtTime(v, t + dur * (opt.hold == null ? 0.5 : opt.hold));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(opt.bus || sfxBus);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(dur, opt) {
    if (!ctx) return;
    opt = opt || {};
    const t = opt.when || ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = opt.filter || 'bandpass'; f.frequency.value = opt.freq || 1500; f.Q.value = opt.q || 1;
    if (opt.slide) f.frequency.exponentialRampToValueAtTime(opt.slide, t + dur);
    const g = ctx.createGain(); const v = opt.vol == null ? 0.2 : opt.vol;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(opt.bus || sfxBus);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
  }

  // ---------- BGM ----------
  let wantSong = null, song = null, step = 0, nextTime = 0, timer = null, tempoMul = 1;
  function startSong(id) {
    stopTimer();
    song = compiled[id]; step = 0; nextTime = ctx.currentTime + 0.08;
    timer = setInterval(schedule, 25);
  }
  function stopTimer() { if (timer) clearInterval(timer); timer = null; song = null; }
  function schedule() {
    if (!song || !ctx) return;
    const stepDur = 60 / (song.bpm * tempoMul) / 2;
    if (nextTime < ctx.currentTime - 0.2) nextTime = ctx.currentTime + 0.02;
    while (nextTime < ctx.currentTime + 0.15) {
      const l = song.lead[step % song.lead.length];
      if (l) tone(l.f, l.steps * stepDur * 0.92, { type: song.leadWave, vol: 0.16, when: nextTime, bus: musicBus, hold: 0.7 });
      const b = song.bass[step % song.bass.length];
      if (b) tone(b.f, b.steps * stepDur * 0.85, { type: 'triangle', vol: 0.32, when: nextTime, bus: musicBus, hold: 0.6 });
      const d = song.drums[step % song.drums.length];
      if (d === 'k') tone(150, 0.14, { type: 'sine', vol: 0.5, slide: 40, when: nextTime, bus: musicBus, hold: 0.1 });
      else if (d === 's') noise(0.12, { freq: 1800, vol: 0.28, when: nextTime, bus: musicBus });
      else if (d === 'h') noise(0.04, { filter: 'highpass', freq: 7000, vol: 0.12, when: nextTime, bus: musicBus });
      nextTime += stepDur;
      step++;
    }
  }

  // ---------- エンジン・ドリフト（連続音） ----------
  let eng = null, drift = null;
  function engineStart() {
    if (!ctx || eng) return;
    const o1 = ctx.createOscillator(); o1.type = 'sawtooth';
    const o2 = ctx.createOscillator(); o2.type = 'square';
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700;
    const g = ctx.createGain(); g.gain.value = 0;
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(sfxBus);
    o1.frequency.value = 50; o2.frequency.value = 25;
    o1.start(); o2.start();
    eng = { o1, o2, g, f };
  }
  function engineUpdate(ratio, boost) {
    if (!eng) return;
    const t = ctx.currentTime;
    const fr = 45 + Math.max(0, ratio) * 95 + (boost ? 30 : 0);
    eng.o1.frequency.setTargetAtTime(fr, t, 0.05);
    eng.o2.frequency.setTargetAtTime(fr * 0.5, t, 0.05);
    eng.f.frequency.setTargetAtTime(500 + ratio * 900, t, 0.05);
    eng.g.gain.setTargetAtTime(0.05 + Math.min(1, Math.abs(ratio)) * 0.04, t, 0.05);
  }
  function engineStop() {
    if (!eng) return;
    const e = eng; eng = null;
    e.g.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
    setTimeout(() => { try { e.o1.stop(); e.o2.stop(); } catch (err) { /* 停止済み */ } }, 200);
    stopDrift();
  }
  function driftSet(level) {
    if (!ctx) return;
    if (!drift) {
      const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2500; f.Q.value = 4;
      const g = ctx.createGain(); g.gain.value = 0;
      src.connect(f); f.connect(g); g.connect(sfxBus); src.start();
      drift = { src, f, g };
    }
    const t = ctx.currentTime;
    drift.g.gain.setTargetAtTime(level > 0 ? 0.06 : 0, t, 0.03);
    drift.f.frequency.setTargetAtTime(level >= 2 ? 3800 : level >= 1 ? 3000 : 2200, t, 0.05);
  }
  function stopDrift() {
    if (!drift) return;
    const d = drift; drift = null;
    d.g.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
    setTimeout(() => { try { d.src.stop(); } catch (err) { /* 停止済み */ } }, 150);
  }

  // ---------- 効果音 ----------
  const SFX = {
    count() { tone(523, 0.25, { type: 'square', vol: 0.25 }); },
    go() { tone(1046, 0.6, { type: 'square', vol: 0.25 }); },
    select() { tone(880, 0.08, { vol: 0.15 }); tone(1320, 0.1, { vol: 0.15, when: ctx.currentTime + 0.06 }); },
    move() { tone(660, 0.05, { vol: 0.1 }); },
    cancel() { tone(440, 0.1, { vol: 0.15, slide: 300 }); },
    box() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.08, { vol: 0.13, when: ctx.currentTime + i * 0.04 })); },
    roulette() { tone(1200 + Math.random() * 400, 0.03, { vol: 0.06 }); },
    item() { tone(1046, 0.08, { vol: 0.15 }); tone(1568, 0.15, { vol: 0.15, when: ctx.currentTime + 0.08 }); },
    use() { noise(0.25, { freq: 800, slide: 3000, vol: 0.2 }); tone(400, 0.15, { type: 'triangle', slide: 900, vol: 0.15 }); },
    hit() { tone(700, 0.5, { type: 'square', slide: 80, vol: 0.2 }); noise(0.3, { freq: 600, vol: 0.25 }); },
    bump() { tone(120, 0.12, { type: 'square', slide: 60, vol: 0.25 }); noise(0.1, { freq: 400, vol: 0.2 }); },
    hop() { tone(300, 0.08, { type: 'triangle', slide: 600, vol: 0.15 }); },
    turbo1() { tone(300, 0.35, { type: 'sawtooth', slide: 900, vol: 0.12 }); noise(0.3, { freq: 1200, slide: 4000, vol: 0.15 }); },
    turbo2() { tone(300, 0.6, { type: 'sawtooth', slide: 1400, vol: 0.14 }); noise(0.5, { freq: 1200, slide: 5000, vol: 0.18 }); },
    shield() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.12, { type: 'triangle', vol: 0.15, when: ctx.currentTime + i * 0.05 })); },
    block() { tone(1500, 0.2, { type: 'triangle', slide: 600, vol: 0.2 }); },
    thunder() { noise(1.0, { filter: 'lowpass', freq: 900, slide: 100, vol: 0.5 }); tone(80, 0.8, { type: 'sawtooth', slide: 30, vol: 0.2 }); },
    lap() { [659, 784, 1046].forEach((f, i) => tone(f, 0.12, { vol: 0.16, when: ctx.currentTime + i * 0.1 })); },
    goal() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, i === 5 ? 0.6 : 0.14, { vol: 0.2, when: ctx.currentTime + i * 0.12 })); },
  };

  return {
    unlock,
    get enabled() { return enabled; },
    setEnabled(b) {
      enabled = b;
      try { localStorage.setItem('dkgp_sound', b ? 'on' : 'off'); } catch (e) { /* 保存できない */ }
      if (master) master.gain.setTargetAtTime(b ? 0.55 : 0, ctx.currentTime, 0.02);
    },
    play(name) { if (ctx && SFX[name]) SFX[name](); },
    music(id) {
      tempoMul = 1;
      if (wantSong === id && song) return;
      wantSong = id;
      if (ctx) startSong(id);
    },
    stopMusic() { wantSong = null; stopTimer(); },
    setTempo(m) { tempoMul = m; },
    engineStart, engineUpdate, engineStop, driftSet, stopDrift,
  };
})();
