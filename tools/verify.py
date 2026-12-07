"""全体の検証をまとめて回す入口（メモリを食わないよう、同時に動かすブラウザの数を絞る）。
使い方: python tools/verify.py [--jobs N] [--quick | --full] [--log 出力.txt]
  （何も付けない）  dev.py gate と同じ: 疑似タップ全部＋普通の勝率の基準＋キャンペーン代表＋M/L＋service worker
  --quick           疑似タップだけ（約 2 分）
  --full            gate に加えて、難・極を含む勝率の表（matrix 40 戦）も出す
  --jobs N          同時に動かすブラウザの数（既定 2。メモリ不足で止まるときは 1）
終了コード 0 ＝ すべて問題なし。出力は --log のファイルにも残す。"""
import os, sys, subprocess, time
HERE = os.path.dirname(os.path.abspath(__file__))
try:
    sys.stdout.reconfigure(encoding='utf-8')
except Exception:
    pass
a = sys.argv[1:]
if '-h' in a or '--help' in a:
    print(__doc__); sys.exit(0)
jobs = a[a.index('--jobs') + 1] if '--jobs' in a else '2'
log = a[a.index('--log') + 1] if '--log' in a else None
mode = 'quick' if '--quick' in a else 'full' if '--full' in a else 'gate'
env = dict(os.environ, DEV_JOBS=jobs, PYTHONIOENCODING='utf-8')
out = []
def run(title, args):
    t0 = time.time(); print('\n######## %s（同時 %s）' % (title, jobs), flush=True)
    p = subprocess.Popen([sys.executable, os.path.join(HERE, 'dev.py')] + args, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, env=env)
    lines = []
    for raw in p.stdout:
        l = raw.decode('utf-8', 'replace').rstrip(); lines.append(l); print(l, flush=True)
    p.wait(); out.extend(lines)
    print('-- %s: %s（%d 秒）' % (title, '問題なし' if p.returncode == 0 else '要確認', time.time() - t0), flush=True)
    return p.returncode
bad = 0
if mode == 'quick':
    bad += run('疑似タップ', ['test'])
else:
    bad += run('総合検査（gate）', ['gate'])
    if mode == 'full':
        bad += run('勝率の表（易・普通・難・極）', ['matrix', '40'])
print('\n==== 検証: ' + ('すべて問題なし' if not bad else '要確認 %d 件' % bad))
if log:
    open(log, 'w', encoding='utf-8').write('\n'.join(out))
sys.exit(1 if bad else 0)
