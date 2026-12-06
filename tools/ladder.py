"""AIの強さの階段を確認する。同じ seed・同じ編成で、青/赤のAIレベルを変えたときの青の勝率。
使い方: python tools/ladder.py [1ミッションあたりの試合数] [seed] [diff]   ※全4ミッション合計
レベル: 0=易 1=普通 2=難以上。赤が強いほど青の勝率は下がり、青が強いほど上がるはず。"""
import subprocess, sys, os, re
here = os.path.dirname(os.path.abspath(__file__))
n = sys.argv[1] if len(sys.argv) > 1 else '100'
seed = sys.argv[2] if len(sys.argv) > 2 else '4242'
diff = sys.argv[3] if len(sys.argv) > 3 else 'normal'
def run(bl, rl):
    out = subprocess.run([sys.executable, '-I', os.path.join(here, 'sim.py'), n, seed, 'all', diff, 'start', '', 'bl=%d&rl=%d' % (bl, rl)], capture_output=True, timeout=1500).stdout.decode('utf-8', 'replace')
    w = l = err = stall = 0
    for m in re.finditer(r'win=(\d+) lose=(\d+) .*?stall=(\d+).*?errors=(\d+)', out): w += int(m.group(1)); l += int(m.group(2)); stall += int(m.group(3)); err += int(m.group(4))
    return w, l, stall, err
print('青の勝率（青AI, 赤AI）  diff=%s n=%s×4ミッション seed=%s' % (diff, n, seed))
for bl, rl in [(1, 0), (1, 1), (1, 2), (0, 1), (2, 1), (0, 2), (2, 0)]:
    w, l, st, er = run(bl, rl); t = max(1, w + l)
    print('  青lv%d vs 赤lv%d: 青勝率 %5.1f%%  (%d勝 %d敗, 停滞%d, 例外%d)' % (bl, rl, 100.0 * w / t, w, l, st, er), flush=True)
