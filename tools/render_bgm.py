"""戦闘 BGM を WAV に書き出して試聴する（ブラウザの音ではなく、同じ譜面を numpy で合成した近似）。
使い方: python tools/render_bgm.py 出力.wav 曲の番号|all [開始の小節 既定8] [小節数 既定8]
  all: 全曲を、開始の小節から小節数ずつ、間に無音をはさんでつなげる"""
import subprocess, sys, os, tempfile, re, json, wave, html
import numpy as np
EDGE = next(c for c in ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe'] if os.path.exists(c))
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace(chr(92),'/')
out = sys.argv[1]; which = sys.argv[2] if len(sys.argv) > 2 else '0'; frm = sys.argv[3] if len(sys.argv) > 3 else '8'; nb = sys.argv[4] if len(sys.argv) > 4 else '8'
SR = 22050
def score(ti):
    r = subprocess.run([EDGE,'--headless=new','--disable-gpu','--no-sandbox','--user-data-dir='+tempfile.mkdtemp(),'--allow-file-access-from-files','--virtual-time-budget=20000','--dump-dom','file:///%s/tools/render_bgm.html?t=%s&from=%s&n=%s' % (root, ti, frm, nb)],capture_output=True,timeout=120)
    t = r.stdout.decode('utf-8','replace'); sp = re.search(r'data-spec="([^"]*)"', t); st = re.search(r'data-steps="([^"]*)"', t)
    if not sp or not st: raise SystemExit('NO RESULT (track %s)' % ti)
    return json.loads(html.unescape(sp.group(1))), json.loads(html.unescape(st.group(1)).replace("'", '"'))
def synth(spec, steps):
    eighth = 60 / spec['bpm'] / 2; hz = lambda base, semi: base * 2 ** (semi / 12); vol = spec['vol']; rh = spec['root']; lw, ld, lv = spec['lead']
    n = int((len(steps) * eighth + 3) * SR); y = np.zeros(n); rng = np.random.default_rng(1)
    def osc(kind, f, d):
        ph = (np.arange(int(d * SR)) / SR * f) % 1.0
        if kind == 'sine': return np.sin(2 * np.pi * ph)
        if kind == 'square': return np.where(ph < 0.5, 1.0, -1.0)
        if kind == 'sawtooth': return 2 * ph - 1
        return 2 * np.abs(2 * ph - 1) - 1
    def tone(t0, f, d, kind, g, f2=None):
        tt = np.arange(int(d * SR)) / SR
        w = np.sin(2 * np.pi * np.cumsum(f * (f2 / f) ** (tt / d)) / SR) if f2 else osc(kind, f, d)
        i = int(t0 * SR); e = np.exp(np.linspace(0, np.log(0.0001 / max(g, 1e-6)), len(w))) * g; y[i:i + len(w)] += w * e
    def noise(t0, d, g, cutoff):
        w = rng.uniform(-1, 1, int(d * SR)) * np.linspace(1, 0, int(d * SR)); k = np.fft.rfft(w); k[np.fft.rfftfreq(len(w), 1 / SR) < cutoff] = 0; w = np.fft.irfft(k, len(w)); i = int(t0 * SR); y[i:i + len(w)] += w * g
    for k, ev in enumerate(steps):
        t = k * eighth
        for kind, x, v in ev:
            if kind == 'kick': tone(t, 130, 0.16, 'sine', vol * 3.0 * v, 42)
            elif kind == 'tom': tone(t, 95, 0.2, 'sine', vol * 2.4 * v, 55)
            elif kind == 'snare': noise(t, 0.1, vol * 1.8 * v, 1800)
            elif kind == 'ghost': noise(t, 0.05, vol * 0.8 * v, 2600)
            elif kind == 'hat': noise(t, 0.04, 0.02, 6500)
            elif kind == 'bass': tone(t, hz(rh, x), eighth * 1.7, 'square', vol * v); tone(t, hz(rh / 2, x), eighth * 1.9, 'sine', vol * 1.6 * v)
            elif kind == 'pad': tone(t, hz(rh * 2, x), eighth * 14, 'triangle', vol * 0.4); tone(t, hz(rh * 2, x + 7), eighth * 14, 'triangle', vol * 0.3)
            elif kind == 'mel': tone(t, hz(rh * 2, x), eighth * ld, lw, vol * lv * v)
            elif kind == 'dbl': tone(t, hz(rh * 2, x), eighth * 1.7, spec['dbl'], vol * 0.9 * v)
    return y[:int((len(steps) * eighth + 1.0) * SR)]
tracks = range(10) if which == 'all' else [int(which)]; parts = []; names = []
for ti in tracks:
    spec, steps = score(ti); y = synth(spec, steps); pk = float(np.max(np.abs(y))) or 1.0; parts.append(y / pk * 0.8); parts.append(np.zeros(int(1.2 * SR))); names.append('%d %s %dBPM' % (ti, spec['name'], spec['bpm']))
y = np.concatenate(parts)
with wave.open(out, 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y * 32767).astype('<i2').tobytes())
print('wrote', out, round(len(y) / SR), '秒:', ' / '.join(names))
