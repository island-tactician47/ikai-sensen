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
  A.play = function (name) {
    try {
      if (IK.meta && !IK.meta.get().settings.sound) return;
      const c = ac(); if (!c || !SOUNDS[name]) return;
      SOUNDS[name](c, c.currentTime + 0.005);
    } catch (e) { /* 音が鳴らなくても進行を止めない */ }
  };
})(globalThis);
