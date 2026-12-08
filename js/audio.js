// 効果音（WebAudio で合成。外部ファイルなし）。設定でオン/オフ。環境が未対応でも例外を出さない。
(function (G) {
  const IK = G.IK, A = {};
  IK.audio = A;
  let ctx = null;
  function ac() {
    if (!ctx) { const C = G.AudioContext || G.webkitAudioContext; if (!C) return null; ctx = new C(); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(c, t0, f, dur, type, vol, f2) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(c, t0, dur, vol, ftype, freq) {
    const n = Math.max(1, Math.floor(c.sampleRate * dur)), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = b; f.type = ftype; f.frequency.value = freq; g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(c.destination); s.start(t0);
  }
  const SOUNDS = {
    select(c, t) { tone(c, t, 700, 0.06, 'sine', 0.12); },
    move(c, t) { noise(c, t, 0.12, 0.08, 'lowpass', 500); },
    shot(c, t) { noise(c, t, 0.14, 0.2, 'highpass', 1800); tone(c, t, 200, 0.1, 'square', 0.06, 80); },
    slash(c, t) { noise(c, t, 0.1, 0.18, 'bandpass', 2500); },
    hit(c, t) { tone(c, t, 180, 0.12, 'square', 0.14, 70); noise(c, t, 0.08, 0.1, 'lowpass', 900); },
    boom(c, t) { noise(c, t, 0.4, 0.3, 'lowpass', 700); tone(c, t, 90, 0.35, 'sine', 0.25, 35); },
    miss(c, t) { tone(c, t, 900, 0.14, 'sine', 0.08, 400); },
    turn(c, t) { tone(c, t, 520, 0.1, 'triangle', 0.12); tone(c, t + 0.1, 780, 0.14, 'triangle', 0.12); },
    start(c, t) { [392, 523, 659].forEach((f, i) => tone(c, t + i * 0.09, f, 0.16, 'triangle', 0.13)); },
    win(c, t) { [523, 659, 784, 1046].forEach((f, i) => tone(c, t + i * 0.13, f, 0.25, 'triangle', 0.14)); },
    lose(c, t) { [392, 330, 262].forEach((f, i) => tone(c, t + i * 0.18, f, 0.3, 'sawtooth', 0.08)); },
  };
  // ---- BGM（生成。外部ファイルなし）。設定でオン/オフ。mode: 'home' | 'battle' | 'boss' | 'off'
  const MUSIC = {
    home:   { bpm: 72,  root: 110, arp: [0, 7, 12, 10, 7, 5, 3, 5], bass: [0, null, null, null, 5, null, null, null], pad: [0, 3, 7], wave: 'sine',     vol: 0.032, bars: 56, progs: [[0, 8, 5, 10], [0, 5, 8, 7], [0, 3, 8, 10], [5, 8, 0, 7]] },
    // 戦闘: 10 曲（TRACKS）。戦闘ごとに seed から 1 曲が決まる
    battle: { bpm: 88, root: 98, vol: 0.034, bars: 64, tracks: true },
    boss:   { bpm: 132, root: 87,  arp: [0, 1, 7, 6, 0, 3, 6, 1], bass: [0, 0, 1, 0, 6, 6, 1, 0], pad: [0, 6], wave: 'sawtooth', vol: 0.024, hat: true, bars: 96, progs: [[0, 1, 0, 6], [0, 6, 1, 0], [0, 1, 5, 6], [6, 5, 1, 0]] },
  };
  // ---- 戦闘の BGM 10 曲。譜面は純粋な関数 trackEvents(曲, step) で作る（試験・試聴できるように公開）。曲は戦闘ごとに seed から決まる。
  // 旋律は「音階の度数」で書く（0 = 主音、7 = 1 オクターブ上。'.' は休み）。4 小節 × 8 分音符 = 32 個。強拍（1・3 拍目）は、その小節の和音の構成音へ寄せる。
  const SC = { minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], harm: [0, 2, 3, 5, 7, 8, 11], major: [0, 2, 4, 5, 7, 9, 11], lydian: [0, 2, 4, 6, 7, 9, 11], penta: [0, 3, 5, 7, 10] };
  const DR = {   // 太鼓（8 分音符 8 個。1 = 鳴らす）
    march: { kick: [1, 0, 0, 0, 1, 0, 0, 0], snare: [0, 0, 1, 0, 0, 0, 1, 0], ghost: [0, 0, 0, 1, 0, 0, 0, 1] },
    rock:  { kick: [1, 0, 0, 0, 1, 0, 1, 0], snare: [0, 0, 1, 0, 0, 0, 1, 0], ghost: [0, 0, 0, 0, 0, 1, 0, 0] },
    drive: { kick: [1, 0, 1, 0, 1, 0, 1, 0], snare: [0, 0, 1, 0, 0, 0, 1, 0], ghost: [0, 0, 0, 0, 0, 0, 0, 1] },
    taiko: { kick: [1, 0, 0, 1, 1, 0, 0, 0], tom: [0, 0, 0, 0, 0, 1, 0, 1], snare: [0, 0, 0, 0, 0, 0, 0, 0], ghost: [0, 0, 0, 0, 0, 0, 0, 0] },
    heavy: { kick: [1, 0, 1, 0, 1, 0, 1, 0], tom: [0, 0, 0, 1, 0, 0, 0, 1], snare: [0, 0, 0, 0, 1, 0, 0, 0], ghost: [0, 0, 0, 0, 0, 0, 0, 0] },
    sparse: { kick: [1, 0, 0, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0], ghost: [0, 0, 0, 0, 0, 0, 0, 0] },
  };
  const BS = {   // 低音（8 分音符 8 個。和音の根音からの半音。null は休み）
    march: [0, null, 7, null, 0, null, 7, null], drive: [0, 0, 12, 0, 0, 0, 12, 0], pulse: [0, null, null, null, 0, null, null, null], ost: [0, null, 0, 7, null, 0, null, 5],
    walk: [0, null, 3, null, 5, null, 3, null], off: [null, 0, null, 0, null, 0, null, 0], power: [0, null, 0, null, 0, null, 0, null],
  };
  const LAY = {   // 区間（8 小節ごと）の編成。mel 旋律の並び（4 小節ずつ）／ drum・bass の強さ／ dbl 1 オクターブ上の重ね／ calm 静かな区間／ roll 最後の小節の小太鼓の連打／ hat ハイハット
    std: [
      { mel: [], drum: 1, bass: 0.5 }, { mel: ['A', 'A'], drum: 1, bass: 1 }, { mel: ['B', 'B'], drum: 1, bass: 1 }, { mel: ['A', 'B'], drum: 1, bass: 1, dbl: 1 },
      { mel: ['A', 'B'], drum: 0.4, bass: 0.5, calm: 1, dbl: 1 }, { mel: ['A', 'A'], drum: 1, bass: 1, dbl: 1 }, { mel: ['B', 'A'], drum: 1, bass: 1, roll: 1 }, { mel: ['A', 'B'], drum: 1, bass: 1, dbl: 1, roll: 1, hat: 1 }],
    calm: [
      { mel: [], drum: 0.5, bass: 0.5 }, { mel: ['A', 'A'], drum: 0.6, bass: 0.8 }, { mel: ['B', 'B'], drum: 0.6, bass: 0.8 }, { mel: ['A', 'B'], drum: 0.8, bass: 1, dbl: 1 },
      { mel: ['A', 'B'], drum: 0.3, bass: 0.4, calm: 1 }, { mel: ['A', 'A'], drum: 0.8, bass: 1, dbl: 1 }, { mel: ['B', 'A'], drum: 0.8, bass: 1 }, { mel: ['A', 'B'], drum: 1, bass: 1, dbl: 1, roll: 1 }],
    build: [
      { mel: [], drum: 1, bass: 1, hat: 1 }, { mel: ['A', 'A'], drum: 1, bass: 1, hat: 1 }, { mel: ['B', 'B'], drum: 1, bass: 1, hat: 1 }, { mel: ['A', 'B'], drum: 1, bass: 1, hat: 1, dbl: 1 },
      { mel: ['A', 'B'], drum: 0.5, bass: 0.6, calm: 1, dbl: 1 }, { mel: ['A', 'A'], drum: 1, bass: 1, hat: 1, dbl: 1, roll: 1 }, { mel: ['B', 'B'], drum: 1, bass: 1, hat: 1, dbl: 1 }, { mel: ['A', 'B'], drum: 1, bass: 1, hat: 1, dbl: 1, roll: 1 }],
  };
  const mel = t => t.trim().split(/\s+/).map(x => x === '.' ? null : +x);
  // name 名前 / bpm / root 主音の周波数 / bars 小節数（約 3 分で 1 周） / sc 音階 / ms 旋律の音階 / ch・ch2 和音の度数（1 小節ごと 4 つ。後半の 4 小節は ch2）/ dr 太鼓 / bs 低音 / lead 旋律の音色・長さ・音量 / dbl 重ねの音色 / lay 区間の編成 / A・B 旋律
  const TRACKS = [
    { name: '行進曲', bpm: 88, root: 98, bars: 64, sc: 'minor', ch: [0, 3, 5, 4], dr: 'march', bs: 'march', lead: ['sawtooth', 1.9, 0.62], dbl: 'triangle', lay: 'std',
      A: mel('4 . . 4 6 . 4 .  5 . . 5 7 . 5 .  7 . 6 . 4 . 2 .  6 . 4 . 1 . . .'), B: mel('7 . . 6 4 . 6 .  7 . 5 . 3 . 5 .  6 . 5 . 4 . 2 .  1 . 4 . 4 . . .') },
    { name: '疾走', bpm: 136, root: 92.5, bars: 96, sc: 'minor', ch: [0, 5, 3, 4], ch2: [0, 3, 6, 4], dr: 'drive', bs: 'drive', lead: ['square', 1.2, 0.42], dbl: 'triangle', lay: 'build',
      A: mel('0 . 2 4 7 . 4 2  5 . 7 9 7 . 5 .  3 . 5 7 5 . 3 .  4 . 6 8 6 . 4 .'), B: mel('9 . 7 . 4 . 7 .  9 . 7 . 5 . 4 .  7 . 5 . 3 . 5 .  6 . 4 . 1 . 4 .') },
    { name: '荒野の斥候', bpm: 76, root: 87.3, bars: 56, sc: 'minor', ms: 'penta', ch: [0, 0, 5, 4], ch2: [0, 3, 5, 4], dr: 'sparse', bs: 'pulse', lead: ['triangle', 2.6, 0.9], dbl: 'sine', lay: 'calm',
      A: mel('. . 0 . . 2 . .  3 . . . 2 . 0 .  . . 0 . . 2 . 4  3 . . . 1 . . .'), B: mel('. . 5 . . 4 . .  3 . . 2 . . 1 .  . . 2 . 3 . . .  4 . 3 . . . 0 .') },
    { name: '砲兵の鼓動', bpm: 96, root: 82.4, bars: 72, sc: 'dorian', ch: [0, 3, 0, 4], ch2: [0, 3, 6, 4], dr: 'taiko', bs: 'ost', lead: ['sawtooth', 1.4, 0.5], dbl: 'triangle', lay: 'std',
      A: mel('0 . . 0 2 . . 4  3 . . 3 4 . . 2  0 . . 0 2 . . 4  5 . 4 . 2 . 0 .'), B: mel('4 . . 4 5 . . 7  6 . . 5 4 . . 2  4 . . 4 5 . . 7  9 . 7 . 5 . 4 .') },
    { name: '夜襲', bpm: 112, root: 77.8, bars: 80, sc: 'phrygian', ch: [0, 1, 0, 6], ch2: [0, 3, 1, 0], dr: 'rock', bs: 'off', lead: ['square', 1.3, 0.4], dbl: 'sine', lay: 'build',
      A: mel('7 . . 8 7 . 4 .  6 . . 5 4 . . .  7 . . 8 9 . 8 .  7 . 5 . 4 . . .'), B: mel('4 . 5 . 4 . 1 .  0 . . 1 . 4 . .  4 . 5 . 6 . 4 .  3 . 1 . 0 . . .') },
    { name: '凱旋の序曲', bpm: 100, root: 98, bars: 72, sc: 'major', ch: [0, 4, 5, 3], ch2: [0, 3, 4, 0], dr: 'rock', bs: 'march', lead: ['sawtooth', 1.7, 0.6], dbl: 'triangle', lay: 'std',
      A: mel('0 . 2 . 4 . 7 .  6 . 4 . 2 . 4 .  5 . 7 . 9 . 7 .  6 . 4 . 3 . 2 .'), B: mel('7 . 7 . 9 . 11 .  9 . 7 . 4 . 7 .  5 . 7 . 9 . 7 .  4 . 2 . 0 . . .') },
    { name: '要塞の守り', bpm: 80, root: 87.3, bars: 56, sc: 'harm', ch: [0, 3, 5, 4], ch2: [0, 5, 3, 4], dr: 'heavy', bs: 'power', lead: ['square', 2.4, 0.55], dbl: 'triangle', lay: 'calm',
      A: mel('0 . . . 2 . . .  3 . . . 4 . . .  5 . . . 4 . . .  2 . . . 1 . . .'), B: mel('7 . . . 6 . . .  5 . . . 4 . . .  3 . 4 . 5 . 6 .  4 . . . . . . .') },
    { name: '異界の霧', bpm: 84, root: 98, bars: 56, sc: 'lydian', ch: [0, 1, 4, 0], ch2: [0, 1, 0, 4], dr: 'sparse', bs: 'pulse', lead: ['sine', 1.1, 1.1], dbl: 'sine', lay: 'calm', moct: 1,
      A: mel('4 . . 2 . . 6 .  4 . . 2 . . 1 .  4 . . 6 . . 9 .  8 . . 6 . . 4 .'), B: mel('9 . . 8 . . 6 .  4 . . 2 . . 4 .  6 . . 4 . . 2 .  1 . . 0 . . . .') },
    { name: '鋼鉄の追撃', bpm: 132, root: 82.4, bars: 96, sc: 'phrygian', ch: [0, 1, 3, 1], ch2: [0, 1, 0, 6], dr: 'drive', bs: 'off', lead: ['sawtooth', 1.2, 0.45], dbl: 'triangle', lay: 'build',
      A: mel('7 . 8 7 4 . 7 .  8 . 9 8 7 . 4 .  7 . 8 7 4 . 3 .  4 . 5 . 6 . 8 .'), B: mel('9 . 8 . 7 . 8 .  9 . 10 . 9 . 8 .  7 . 8 . 7 . 4 .  5 . 4 . 3 . . .') },
    { name: '最後の砦', bpm: 92, root: 92.5, bars: 64, sc: 'minor', ch: [0, 5, 3, 4], ch2: [5, 3, 4, 0], dr: 'march', bs: 'walk', lead: ['sawtooth', 1.8, 0.62], dbl: 'triangle', lay: 'build',
      A: mel('4 . 5 . 6 . 7 .  9 . 7 . 6 . 4 .  5 . 6 . 7 . 9 .  11 . 9 . 7 . . .'), B: mel('7 . . 7 9 . 11 .  12 . 11 . 9 . 7 .  6 . 7 . 9 . 7 .  6 . 4 . 4 . . .') },
  ];
  A.trackCount = () => TRACKS.length;
  A.trackName = i => (TRACKS[i] || TRACKS[0]).name;
  const tsec = T => T.bars * 8 * 60 / T.bpm / 2;
  A.trackSeconds = i => tsec(TRACKS[i]);
  const degPitch = (sc, d) => { const n = sc.length, k = ((d % n) + n) % n; return sc[k] + 12 * Math.floor(d / n); };
  // 1 ステップ（8 分音符）の音の一覧。['kick'|'snare'|'tom'|'ghost'|'hat'] か、['bass'|'mel'|'dbl'|'pad', 半音, 音量の倍率]
  function trackEvents(ti, step) {
    const T = TRACKS[ti] || TRACKS[0], sc = SC[T.sc], ms = SC[T.ms || T.sc], dr = DR[T.dr], bsp = BS[T.bs], lay = LAY[T.lay], i = step % 8, bar = Math.floor(step / 8) % T.bars, sec = Math.floor(bar / 8) % lay.length, pb = bar % 8, S = lay[sec], ev = [];
    const deg = ((pb >= 4 && T.ch2) ? T.ch2 : T.ch)[pb % 4], off = degPitch(sc, deg);
    if (S.drum) {
      if (dr.kick[i]) ev.push(['kick', 0, S.drum]);
      if (dr.tom && dr.tom[i] && !S.calm) ev.push(['tom', 0, S.drum]);
      if (!S.calm && dr.snare[i]) ev.push(['snare', 0, S.drum]);
      if (!S.calm && dr.ghost[i]) ev.push(['ghost', 0, S.drum]);
      if (S.roll && pb === 7 && i >= 4) ev.push(['snare', 0, 0.9]);
      if (S.hat && i % 2 === 1) ev.push(['hat', 0, 1]);
    }
    const bn = bsp[i]; if (S.bass && bn !== null && !(S.calm && i % 4)) ev.push(['bass', off + bn, S.bass * (bn === 7 ? 0.8 : 1)]);
    if (i === 0 && pb % 2 === 0) ev.push(['pad', off, 1]);
    if (S.mel.length && sec !== 0) {
      const ph = T[S.mel[Math.floor(pb / 4) % S.mel.length]], d = ph[(pb % 4) * 8 + i];
      if (d !== null && d !== undefined) {
        let p = degPitch(ms, d) + (T.moct ? 12 : 0);
        if (i === 0 || i === 4) {   // 強拍は、その小節の和音の構成音（根音・3 度・5 度）へ寄せる
          const tones = [off, degPitch(sc, deg + 2), degPitch(sc, deg + 4)].map(x => ((x % 12) + 12) % 12);
          for (const k of [0, 1, -1, 2, -2, 3, -3]) if (tones.includes((((p + k) % 12) + 12) % 12)) { p += k; break; }
        }
        ev.push(['mel', p, S.calm ? 0.6 : 1]); if (S.dbl) ev.push(['dbl', p + 12, 1]);
      }
    }
    return ev;
  }
  A.trackEvents = trackEvents;
  A.trackSpec = i => { const T = TRACKS[i] || TRACKS[0]; return { name: T.name, bpm: T.bpm, root: T.root, bars: T.bars, lead: T.lead, dbl: T.dbl, moct: T.moct || 0, vol: MUSIC.battle.vol }; };   // 試聴用の書き出し（tools/render_bgm.py）に使う
  function trackPlay(c, T, t, step, eighth) {
    const vol = MUSIC.battle.vol, [lw, ld, lv] = T.lead;
    for (const [k, x, v] of trackEvents(TRACKS.indexOf(T), step)) {
      if (k === 'kick') tone(c, t, 130, 0.16, 'sine', vol * 3.0 * v, 42);
      else if (k === 'tom') tone(c, t, 95, 0.2, 'sine', vol * 2.4 * v, 55);
      else if (k === 'snare') noise(c, t, 0.1, vol * 1.8 * v, 'highpass', 1800);
      else if (k === 'ghost') noise(c, t, 0.05, vol * 0.8 * v, 'highpass', 2600);
      else if (k === 'hat') noise(c, t, 0.04, 0.02, 'highpass', 6500);
      else if (k === 'bass') { tone(c, t, hz(T.root, x), eighth * 1.7, 'square', vol * v); tone(c, t, hz(T.root / 2, x), eighth * 1.9, 'sine', vol * 1.6 * v); }
      else if (k === 'pad') { tone(c, t, hz(T.root * 2, x), eighth * 14, 'triangle', vol * 0.4); tone(c, t, hz(T.root * 2, x + 7), eighth * 14, 'triangle', vol * 0.3); }
      else if (k === 'mel') tone(c, t, hz(T.root * 2, x), eighth * ld, lw, vol * lv * v);
      else if (k === 'dbl') tone(c, t, hz(T.root * 2, x), eighth * 1.7, T.dbl, vol * 0.9 * v);
    }
  }
  let mMode = 'off', mTimer = null, mStep = 0, mNext = 0, mVar = 0;
  const hz = (root, semi) => root * Math.pow(2, semi / 12);
  function mTick() {
    try {
      const c = ac(), m = MUSIC[mMode]; if (!c || !m) return;
      if (!mNext || mNext < c.currentTime) mNext = c.currentTime + 0.05;
      const T = m.tracks ? TRACKS[mVar] : null, eighth = 60 / (T ? T.bpm : m.bpm) / 2;
      while (mNext < c.currentTime + 0.5) {
        if (T) { trackPlay(c, T, mNext, mStep, eighth); mNext += eighth; mStep++; continue; }
        // 約 3 分で 1 周。8 小節ごとの「区間」で和音の進行・旋律の向き・音の厚みを変える（0 区間目は和音と低音だけの導入、4 区間ごとに低音と打楽器が抜ける静かな区間）
        const i = mStep % 8, bar = Math.floor(mStep / 8) % m.bars, sec = Math.floor(bar / 8), pb = bar % 8;
        const off = m.progs[sec % m.progs.length][pb % 4], calm = sec % 4 === 3, v = (sec + (pb >= 4 ? 1 : 0)) % 4;
        let a = (v === 1 || v === 3) ? m.arp[7 - i] : m.arp[i], b = calm ? null : m.bass[i];
        if (a !== null && a !== undefined) a += off + ((v === 2 && i >= 4) || (v === 3 && i < 4) || calm ? 12 : 0);
        if (sec === 0 && pb < 4) a = null;
        if (b !== null && b !== undefined) b += off;
        if (a !== null && a !== undefined) tone(c, mNext, hz(m.root * 2, a), eighth * 1.6, m.wave, m.vol);
        if (b !== null && b !== undefined) tone(c, mNext, hz(m.root, b), eighth * 1.8, mMode === 'home' ? 'sine' : 'square', m.vol * 1.1);
        if (i === 0) for (const p of m.pad) tone(c, mNext, hz(m.root * 2, p + off), eighth * 7, 'triangle', m.vol * 0.45);
        if (m.hat && sec > 0 && !calm && i % 2 === 1) noise(c, mNext, 0.04, 0.025, 'highpass', 6000);
        mNext += eighth; mStep++;
      }
    } catch (e) { /* BGM が鳴らなくても進行を止めない */ }
  }
  A.music = function (mode, variant) {   // variant: 戦闘の曲を決める数（seed など）。同じ数なら同じ曲
    const v = mode === 'battle' && Number.isFinite(variant) ? ((Math.floor(variant) % TRACKS.length) + TRACKS.length) % TRACKS.length : mVar;
    if (mode === mMode && mTimer && v === mVar) return;
    mVar = v; mMode = MUSIC[mode] ? mode : 'off'; mStep = 0; mNext = 0;
    if (mTimer) { clearInterval(mTimer); mTimer = null; }
    try { if (mMode === 'off' || (IK.meta && IK.meta.get().settings.music === false)) return; mTimer = setInterval(mTick, 200); mTick(); } catch (e) { mTimer = null; }
  };
  A.musicRefresh = function () { const m = mMode; mMode = 'off'; A.music(m === 'off' ? 'home' : m); };   // 設定を変えたあとに呼ぶ（オフなら止まり、オンなら再開する）
  A.musicMode = () => (mTimer ? mMode : 'off');
  A.musicTrack = () => mVar;
  // iOS などは、最初のタップのあとでないと音が出ない。最初の操作でBGMを始める
  if (G.document) G.document.addEventListener('pointerdown', () => { try { if (mMode !== 'off' && !mTimer) A.musicRefresh(); else if (ctx && ctx.state === 'suspended') ctx.resume(); } catch (e) { /* 無視 */ } }, { passive: true });
  A.play = function (name) {
    try {
      if (IK.meta && !IK.meta.get().settings.sound) return;
      const c = ac(); if (!c || !SOUNDS[name]) return;
      SOUNDS[name](c, c.currentTime + 0.005);
    } catch (e) { /* 音が鳴らなくても進行を止めない */ }
  };
})(globalThis);
