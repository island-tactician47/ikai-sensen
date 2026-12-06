"""難しいAI(lv2)の機能を1つずつ切って、青lv2 vs 赤lv1 の青勝率を比べる。python tools/ablate.py [1ミッションの試合数] [seed] [off,off..を'+'区切り]"""
import subprocess, sys, os, re
here = os.path.dirname(os.path.abspath(__file__))
n = sys.argv[1] if len(sys.argv) > 1 else '100'; seed = sys.argv[2] if len(sys.argv) > 2 else '4242'
cases = (sys.argv[3].split(',') if len(sys.argv) > 3 and sys.argv[3] else ['', 'mem', 'thr', 'spot', 'expl', 'arty', 'scr', 'ord', 'best'])
side = sys.argv[4] if len(sys.argv) > 4 else 'blue'   # blue: 青lv2 vs 赤lv1 / red: 青lv1 vs 赤lv2（赤の勝率を出す）
def run(off):
    extra = ('bl=2&rl=1' if side == 'blue' else 'bl=1&rl=2') + (('&off=' + off.replace('+', ',')) if off else '')
    out = subprocess.run([sys.executable, '-I', os.path.join(here, 'sim.py'), n, seed, 'all', 'normal', 'start', '', extra], capture_output=True, timeout=1500).stdout.decode('utf-8', 'replace')
    w = l = 0
    for m in re.finditer(r'win=(\d+) lose=(\d+)', out): w += int(m.group(1)); l += int(m.group(2))
    return w, l
for off in cases:
    w, l = run(off); print('off=%-10s lv2側の勝率 %5.1f%% (%d-%d)' % (off or '(none)', (100.0 * w / max(1, w + l)) if side == 'blue' else (100.0 * l / max(1, w + l)), w if side == 'blue' else l, l if side == 'blue' else w), flush=True)
