/* 먹을까 말까 — adaptive chiptune theme.
   One 16-bar melody (128 eighth-note steps, ~32s at 120 BPM) re-arranged live per game state. */
const Music = (() => {
  const MELODY = [
    'E5:2 G5:1 E5:1 C5:2 D5:2', 'E5:2 C5:1 A4:1 A4:2 r:2', 'F5:2 A5:1 F5:1 C5:2 D5:1 E5:1', 'D5:3 B4:1 G4:2 r:2',
    'E5:2 G5:1 E5:1 C5:2 D5:2', 'E5:2 C5:1 A4:1 A4:2 B4:1 C5:1', 'D5:2 F5:1 A5:1 G5:2 F5:1 D5:1', 'C5:4 r:4',
    'A5:2 G5:1 E5:1 C5:2 E5:2', 'G5:2 E5:1 B4:1 B4:2 r:2', 'A5:2 F5:1 C5:1 F5:2 A5:2', 'G5:3 F5:1 E5:1 D5:1 B4:2',
    'E5:2 G5:1 E5:1 C5:2 D5:2', 'E5:2 C5:1 A4:1 A4:2 C5:2', 'D5:2 F5:2 B4:2 D5:2', 'C5:6 r:2',
  ];
  // one chord per half bar (4 steps)
  const CHORDS = 'C C Am Am F F G G C C Am Am F G C C Am Am Em Em F F G G C C Am Am Dm G C C'.split(' ');
  const TOTAL = 128;
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const toMidi = s => NOTE[s[0]] + 12 * (parseInt(s.slice(1), 10) + 1);
  const MEL = new Array(TOTAL).fill(null);
  { let p = 0; for (const bar of MELODY) for (const tok of bar.split(' ')) { const [n, l] = tok.split(':'); const len = +l; if (n !== 'r') MEL[p] = { m: toMidi(n), len }; p += len; } }
  const CH = { C: [0, 'M'], Am: [9, 'm'], F: [5, 'M'], G: [7, 'M'], Em: [4, 'm'], Dm: [2, 'm'] };

  // Arrangements. tr = semitones from C, minor = parallel minor (E, A, B flattened).
  const MODES = {
    normal: { label: '평소 걷기', key: 'C장조', bpm: 120, tr: 0, minor: false, lead: 'p50', leadVol: .09, bass: 'bounce', drums: 'basic' },
    good:   { label: '좋은 효과', key: 'D장조', bpm: 132, tr: 2, minor: false, lead: 'p125', leadVol: .09, bass: 'bounce', drums: 'basic', arp: true },
    bad:    { label: '나쁜 효과', key: 'C단조', bpm: 100, tr: 0, minor: true, lead: 'p25', leadVol: .085, bass: 'low', drums: 'half', vib: 22, oct: -12 },
    dash:   { label: '질주',     key: 'E장조', bpm: 172, tr: 4, minor: false, lead: 'p25', leadVol: .085, bass: 'run', drums: 'fast' },
    decide: { label: '고민 중',   key: 'C장조', bpm: 112, tr: 0, minor: false, lead: 'triangle', leadVol: .16, bass: 'pedal', drums: 'tick', stacc: true, oct: -12 },
    // tutorial opening: the same tune, but low on energy — slow, minor, sagging notes, gaps, a growling stomach
    hungry: { label: '배고픔',   key: 'C단조', bpm: 78,  tr: 0, minor: true, lead: 'triangle', leadVol: .15, bass: 'growl', drums: 'none', oct: -12, vib: 18, sag: true, gaps: true },
    over:   { label: '게임 오버', key: 'C단조', bpm: 66,  tr: 0, minor: true, lead: 'triangle', leadVol: .2, bass: 'low', drums: 'none', oct: -12 },
  };

  let ac = null, master = null, noise = null, waves = {};
  let enabled = false, running = false, timer = null, vol = 0.7;
  let step = 0, nextTime = 0, mode = 'normal', urgency = 0, hunger = 0;   // hunger: 0..1 filter laid over any arrangement
  const hist = [];
  let onEnd = null;   // player hook: called when a loop finishes (return 'stop' to stop there)

  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const mm = (m, minor) => { if (!minor) return m; const pc = ((m % 12) + 12) % 12; return (pc === 4 || pc === 9 || pc === 11) ? m - 1 : m; };
  const bpm = () => (mode === 'decide' ? MODES.decide.bpm + urgency * 56 : MODES[mode].bpm) * (mode === 'over' ? 1 : 1 - .14 * hunger);

  function pulse(d) {
    const N = 40, re = new Float32Array(N), im = new Float32Array(N);
    for (let n = 1; n < N; n++) { re[n] = Math.sin(2 * Math.PI * n * d) / (n * Math.PI); im[n] = (1 - Math.cos(2 * Math.PI * n * d)) / (n * Math.PI); }
    return ac.createPeriodicWave(re, im);
  }
  function init() {
    if (ac) return true;
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return false; }
    master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
    waves = { p125: pulse(.125), p25: pulse(.25), p50: pulse(.5) };
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const ch = noise.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    timer = setInterval(tick, 25);
    return true;
  }
  function osc(t, midi, dur, wave, vol, o = {}) {
    const s = ac.createOscillator(), g = ac.createGain();
    if (wave === 'triangle' || wave === 'square' || wave === 'sine') s.type = wave; else s.setPeriodicWave(waves[wave]);
    s.frequency.setValueAtTime(mtof(midi), t);
    if (o.bend) s.frequency.exponentialRampToValueAtTime(mtof(midi + o.bend), t + dur);
    if (o.vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 5.5; lg.gain.value = o.vib; l.connect(lg).connect(s.detune); l.start(t); l.stop(t + dur + .1); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006);
    g.gain.setTargetAtTime(vol * .65, t + .02, .06); g.gain.setTargetAtTime(0, t + Math.max(.02, dur * .9), .025);
    s.connect(g).connect(master); s.start(t); s.stop(t + dur + .2);
  }
  function hit(t, kind, vol = 1) {
    if (kind === 'kick') {
      const s = ac.createOscillator(), g = ac.createGain(); s.type = 'sine';
      s.frequency.setValueAtTime(150, t); s.frequency.exponentialRampToValueAtTime(42, t + .12);
      g.gain.setValueAtTime(.45 * vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .16);
      s.connect(g).connect(master); s.start(t); s.stop(t + .2); return;
    }
    const src = ac.createBufferSource(); src.buffer = noise;
    const f = ac.createBiquadFilter(), g = ac.createGain();
    const len = kind === 'snare' ? .11 : kind === 'tick' ? .015 : .03;
    if (kind === 'snare') { f.type = 'bandpass'; f.frequency.value = 1800; g.gain.setValueAtTime(.18 * vol, t); }
    else if (kind === 'tick') { f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = 6; g.gain.setValueAtTime(.5 * vol, t); }
    else { f.type = 'highpass'; f.frequency.value = 7000; g.gain.setValueAtTime(.06 * vol, t); }
    g.gain.exponentialRampToValueAtTime(.001, t + len);
    src.connect(f).connect(g).connect(master); src.start(t, Math.random() * .5); src.stop(t + len + .02);
  }
  // stomach rumble: low filtered noise that wobbles, under a sagging low tone
  function growl(t) {
    const src = ac.createBufferSource(); src.buffer = noise; src.loop = true;
    const f = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
    f.type = 'lowpass'; f.frequency.value = 160; f.Q.value = 8;
    l.frequency.value = 11; lg.gain.value = 90; l.connect(lg).connect(f.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.55, t + .12); g.gain.setTargetAtTime(0, t + .55, .15);
    src.connect(f).connect(g).connect(master); src.start(t); src.stop(t + 1.3); l.start(t); l.stop(t + 1.3);
    osc(t + .05, 31, .7, 'triangle', .16, { bend: -4 });
  }
  function chordTones(name, minor, base) {
    const [r, q] = CH[name]; const iv = q === 'M' ? [0, 4, 7] : [0, 3, 7];
    return iv.map(i => mm(base + r + i, minor));
  }

  function scheduleStep(s, t) {
    const c = MODES[mode], d = 30 / bpm();
    const chord = CHORDS[Math.floor(s / 4) % 32];
    const n = MEL[s % TOTAL];
    // hunger filter: whatever is playing gets slower, sags at the end of long notes, runs out of breath, and the stomach growls
    const hf = mode === 'over' ? 0 : hunger, dv = 1 - .45 * hf;
    const tired = (c.gaps || hf >= .6) && (s % 16) >= 12;            // runs out of breath at the end of every 2 bars
    if (n && !tired) osc(t, mm(n.m, c.minor) + c.tr + (c.oct || 0), n.len * d * (c.stacc ? .28 : .92), c.lead, c.leadVol, { vib: (c.vib || 0) + 14 * hf, bend: (c.sag || hf > 0) && n.len >= 2 ? -1 : 0 });
    if (hf >= .5 && c.bass !== 'growl' && s % 32 === 14) growl(t);
    if (c.arp) { const tones = chordTones(chord, c.minor, 72 + c.tr); osc(t, tones[s % 3] + 12, d * .4, 'p125', .03); }
    const root = mm(48 + CH[chord][0], c.minor) + c.tr;
    switch (c.bass) {
      case 'bounce': osc(t, s % 2 ? root + 12 : root, d * .8, 'triangle', .26); break;
      case 'low': if (s % 4 === 0) osc(t, root - 12, d * 3.6, 'triangle', .3); break;
      case 'run': osc(t, root + [0, 7, 12, 7][s % 4], d * .85, 'triangle', .26); break;
      case 'pedal': if (s % 8 === 0) osc(t, 36 + c.tr, d * 7.5, 'triangle', .28); break;
      case 'growl': if (s % 8 === 0) osc(t, root - 12, d * 6, 'triangle', .22); if (s % 32 === 14) growl(t); break;
    }
    const H = (tt, k, v = 1) => hit(tt, k, v * dv);
    const b = s % 8;
    switch (c.drums) {
      case 'basic': if (b === 0 || b === 4) H(t, 'kick'); if (b === 2 || b === 6) H(t, 'snare'); H(t, 'hat', b % 2 ? .6 : 1); break;
      case 'half': if (b === 0) H(t, 'kick'); if (b === 4) H(t, 'snare', .8); if (b % 2 === 0) H(t, 'hat', .7); break;
      case 'fast': if (b % 4 === 0) H(t, 'kick'); if (b === 2 || b === 6) H(t, 'snare'); H(t, 'hat'); H(t + d / 2, 'hat', .6); break;
      case 'tick': if (s % 2 === 0 || urgency > .6) H(t, 'tick', s % 4 === 0 ? 1 : .55); if (urgency > .85) H(t + d / 2, 'tick', .4); break;
    }
  }
  function tick() {
    if (!ac || !running || !enabled) return;
    if (nextTime < ac.currentTime) nextTime = ac.currentTime + .03;
    while (nextTime < ac.currentTime + .12) {
      if (mode === 'over' && step >= 32) {
        const t = nextTime;
        for (const m of [48, 51, 55, 60]) osc(t, m, 2.6, 'triangle', .14);
        osc(t, 36, 2.6, 'triangle', .25);
        running = false; hist.push({ s: -1, t, mode });
        if (onEnd) { const f = onEnd; setTimeout(() => f('over'), Math.max(0, (t - ac.currentTime) * 1000) + 2700); }
        return;
      }
      hist.push({ s: step, t: nextTime, mode });
      if (hist.length > 64) hist.shift();
      scheduleStep(step, nextTime);
      nextTime += 30 / bpm();
      step = mode === 'over' ? step + 1 : (step + 1) % TOTAL;
      if (mode !== 'over' && step === 0 && onEnd) { if (onEnd('loop') === 'stop') { running = false; return; } }
    }
  }

  return {
    MODES, MEL, CHORDS, TOTAL,
    get enabled() { return enabled; },
    get mode() { return mode; },
    get bpm() { return Math.round(bpm()); },
    enable(on) {
      if (on && !init()) return false;
      enabled = !!on;
      if (!ac) return enabled;
      if (enabled) { ac.resume().catch(() => {}); running = mode !== 'over' || step < 32; nextTime = ac.currentTime + .05; master.gain.setTargetAtTime(.75 * vol, ac.currentTime, .05); }
      else master.gain.setTargetAtTime(0, ac.currentTime, .03);
      return enabled;
    },
    setMode(m, u = 0) {
      urgency = Math.max(0, Math.min(1, u));
      if (m === mode || !MODES[m]) return;
      const from = mode; mode = m;
      if (m === 'over') { step = 0; running = true; if (ac) nextTime = ac.currentTime + .25; }
      else if (from === 'over') { step = 0; running = true; if (ac) nextTime = ac.currentTime + .05; }
    },
    setVolume(v) {
      vol = Math.max(0, Math.min(1, +v || 0));
      if (ac && enabled) master.gain.setTargetAtTime(.75 * vol, ac.currentTime, .03);
    },
    setHunger(v) { hunger = Math.max(0, Math.min(1, +v || 0)); },
    get hunger() { return hunger; },
    restart() { step = 0; running = true; hist.length = 0; if (ac) nextTime = ac.currentTime + .05; },
    seek(s) { step = Math.max(0, Math.min(mode === 'over' ? 31 : TOTAL - 1, s | 0)); running = true; hist.length = 0; if (ac) nextTime = ac.currentTime + .05; },
    set onEnd(f) { onEnd = f; },
    get running() { return running; },
    sting(kind) {
      if (!ac || !enabled) return;
      const t = ac.currentTime + .02, tr = MODES[mode].tr;
      if (kind === 'good') [72, 76, 79, 84].forEach((m, i) => osc(t + i * .055, m + 12 + tr, .09, 'p125', .07));
      else if (kind === 'bad') { osc(t, 67, .14, 'square', .06); osc(t + .14, 61, .32, 'square', .06, { bend: -5 }); }
      else if (kind === 'level') [79, 84, 88].forEach((m, i) => osc(t + i * .08, m, i === 2 ? .3 : .08, 'p25', .07));
      else if (kind === 'coin') { osc(t, 88, .05, 'p50', .04); osc(t + .05, 95, .1, 'p50', .04); }
      else if (kind === 'death') { osc(t, 60, .5, 'square', .08, { bend: -24 }); hit(t, 'snare', 1.5); }
    },
    /* the step currently sounding, for visualisers */
    position() {
      if (!ac) return null;
      const now = ac.currentTime; let cur = null;
      for (const h of hist) { if (h.t <= now) cur = h; else break; }
      return cur;
    },
  };
})();
