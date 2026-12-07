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
    battle: { bpm: 104, root: 98,  arp: [0, null, 7, null, 3, null, 10, 7], bass: [0, 0, 7, 0, 5, 5, 3, 3], pad: [0, 7], wave: 'triangle', vol: 0.034, hat: true, bars: 80, progs: [[0, 5, 8, 7], [0, 8, 5, 7], [0, 3, 5, 10], [8, 7, 0, 5]] },
    boss:   { bpm: 132, root: 87,  arp: [0, 1, 7, 6, 0, 3, 6, 1], bass: [0, 0, 1, 0, 6, 6, 1, 0], pad: [0, 6], wave: 'sawtooth', vol: 0.024, hat: true, bars: 96, progs: [[0, 1, 0, 6], [0, 6, 1, 0], [0, 1, 5, 6], [6, 5, 1, 0]] },
  };
  let mMode = 'off', mTimer = null, mStep = 0, mNext = 0;
  const hz = (root, semi) => root * Math.pow(2, semi / 12);
  function mTick() {
    try {
      const c = ac(), m = MUSIC[mMode]; if (!c || !m) return;
      if (!mNext || mNext < c.currentTime) mNext = c.currentTime + 0.05;
      const eighth = 60 / m.bpm / 2;
      while (mNext < c.currentTime + 0.5) {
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
  A.music = function (mode) {
    if (mode === mMode && mTimer) return;
    mMode = MUSIC[mode] ? mode : 'off'; mStep = 0; mNext = 0;
    if (mTimer) { clearInterval(mTimer); mTimer = null; }
    try { if (mMode === 'off' || (IK.meta && IK.meta.get().settings.music === false)) return; mTimer = setInterval(mTick, 200); mTick(); } catch (e) { mTimer = null; }
  };
  A.musicRefresh = function () { const m = mMode; mMode = 'off'; A.music(m === 'off' ? 'home' : m); };   // 設定を変えたあとに呼ぶ（オフなら止まり、オンなら再開する）
  A.musicMode = () => (mTimer ? mMode : 'off');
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
