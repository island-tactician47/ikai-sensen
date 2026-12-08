"""戦闘 BGM（行進曲）を WAV に書き出して試聴する（ブラウザの音ではなく、同じ譜面を numpy で合成した近似）。
使い方: python tools/render_bgm.py 出力.wav [開始の小節 0〜63] [小節数]"""
import subprocess, sys, os, tempfile, re, json, wave
import numpy as np
EDGE = next(c for c in ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe'] if os.path.exists(c))
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace(chr(92),'/')
out = sys.argv[1]; frm = sys.argv[2] if len(sys.argv) > 2 else '0'; nb = sys.argv[3] if len(sys.argv) > 3 else '16'
r = subprocess.run([EDGE,'--headless=new','--disable-gpu','--no-sandbox','--user-data-dir='+tempfile.mkdtemp(),'--allow-file-access-from-files','--virtual-time-budget=20000','--dump-dom','file:///%s/tools/render_bgm.html?from=%s&n=%s' % (root, frm, nb)],capture_output=True,timeout=120)
t = r.stdout.decode('utf-8','replace'); sp = re.search(r'data-spec="([^"]*)"', t); st = re.search(r'data-steps="([^"]*)"', t)
if not sp or not st: print('NO RESULT'); sys.exit(1)
import html
spec = json.loads(html.unescape(sp.group(1))); steps = json.loads(html.unescape(st.group(1)).replace("'", '"'))
SR = 22050; eighth = 60 / spec['bpm'] / 2; hz = lambda base, semi: base * 2 ** (semi / 12); vol = spec['vol']; root_hz = spec['root']
n = int((len(steps) * eighth + 3) * SR); y = np.zeros(n)
rng = np.random.default_rng(1)
def osc(kind, f, d):
    tt = np.arange(int(d * SR)) / SR; ph = (tt * f) % 1.0
    if kind == 'sine': return np.sin(2 * np.pi * ph)
    if kind == 'square': return np.where(ph < 0.5, 1.0, -1.0)
    if kind == 'sawtooth': return 2 * ph - 1
    return 2 * np.abs(2 * ph - 1) - 1   # triangle
def put(t0, wave_, g, decay):
    i = int(t0 * SR); m = len(wave_); e = np.exp(np.linspace(0, np.log(0.0001 / max(g, 1e-6)) if g > 0 else 0, m)) * g
    y[i:i + m] += wave_[:m] * e[:m] if i + m <= n else 0
def tone(t0, f, d, kind, g, f2=None):
    if f2:   # 音程が滑り落ちる（バスドラム）
        tt = np.arange(int(d * SR)) / SR; fr = f * (f2 / f) ** (tt / d); w = np.sin(2 * np.pi * np.cumsum(fr) / SR)
    else: w = osc(kind, f, d)
    put(t0, w, g, d)
def noise(t0, d, g, cutoff):
    w = rng.uniform(-1, 1, int(d * SR)) * np.linspace(1, 0, int(d * SR)); k = np.fft.rfft(w); fr = np.fft.rfftfreq(len(w), 1 / SR); k[fr < cutoff] = 0; w = np.fft.irfft(k, len(w))
    i = int(t0 * SR); y[i:i + len(w)] += w * g
for k, ev in enumerate(steps):
    t = k * eighth
    for kind, x, v in ev:
        if kind == 'kick': tone(t, 130, 0.16, 'sine', vol * 3.0 * v, 42)
        elif kind == 'snare': noise(t, 0.1, vol * 1.8 * v, 1800)
        elif kind == 'ghost': noise(t, 0.05, vol * 0.8 * v, 2600)
        elif kind == 'hat': noise(t, 0.04, 0.02, 6500)
        elif kind == 'bass': tone(t, hz(root_hz, x), eighth * 1.7, 'square', vol * v); tone(t, hz(root_hz / 2, x), eighth * 1.9, 'sine', vol * 1.6 * v)
        elif kind == 'pad': tone(t, hz(root_hz * 2, x), eighth * 14, 'triangle', vol * 0.4); tone(t, hz(root_hz * 2, x + 7), eighth * 14, 'triangle', vol * 0.3)
        elif kind == 'mel': tone(t, hz(root_hz * 2, x), eighth * 1.9, 'sawtooth', vol * 0.62 * v)
        elif kind == 'dbl': tone(t, hz(root_hz * 2, x), eighth * 1.7, 'triangle', vol * 0.9 * v)
pk = float(np.max(np.abs(y))) or 1.0; y = y / pk * 0.8
with wave.open(out, 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y * 32767).astype('<i2').tobytes())
print('wrote', out, round(len(steps) * eighth), '秒', '元のピーク', round(pk, 3))
