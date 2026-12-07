"""キャンペーン追加面（c13〜c120）の較正。6 並列で全面を測り、12 面ごとの帯の勝率を出す。
使い方: python tools/calib.py [1面あたりの試合数=4] [seed=11]   （PYTHONIOENCODING=utf-8。約 5 分）"""
import sys, subprocess, re, os, tempfile, concurrent.futures as cf
n = sys.argv[1] if len(sys.argv) > 1 else '4'; seed = sys.argv[2] if len(sys.argv) > 2 else '11'
HERE = os.path.dirname(os.path.abspath(__file__))
def run(k):
    lo = 13 + k * 9; ids = ','.join('c%d' % i for i in range(lo, lo + 9))
    r = subprocess.run([sys.executable, os.path.join(HERE, 'sim.py'), n, seed, 'stage:' + ids, 'normal', 'start', '', ''], capture_output=True, timeout=600, env=dict(os.environ, PYTHONIOENCODING='utf-8'))
    return r.stdout.decode('utf-8', 'replace')
res = {}; err = 0
with cf.ThreadPoolExecutor(12) as ex:
    for out in ex.map(run, range(12)):
        for l in out.splitlines():
            m = re.match(r'c(\d+) .*?win=(\d+) lose=(\d+)', l)
            if m: res[int(m.group(1))] = (int(m.group(2)), int(m.group(3)))
            m2 = re.search(r'errors=(\d+)', l)
            if m2 and 'TOTAL' not in l: err += int(m2.group(1))
print(len(res), '面 / 例外', err)
for a in range(13, 121, 12):
    b = a + 11; w = sum(res[i][0] for i in range(a, b + 1) if i in res); t = sum(sum(res[i]) for i in range(a, b + 1) if i in res)
    print('c%d-%d: %d/%d = %d%%' % (a, b, w, t, 100 * w // max(1, t)))

import json
json.dump(res, open(os.environ.get('CALIB_OUT', os.path.join(tempfile.gettempdir(), 'calib.json')), 'w'))
