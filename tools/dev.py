"""よく使う検査・調整をまとめた入口（並列で速く回す）。使い方: python tools/dev.py <コマンド> [引数]

  gate                  変更後の総合検査（疑似タップ全部＋回帰の基準＋キャンペーン＋M/L＋service worker）。迷ったらこれ
  test [名前...]        疑似タップ（flow deck shop watch boss meta feat big）。名前なしで全部（並列）
  base [n] [seed]       普通・強化なしの勝率を回帰の基準（仕様書 §14）と比べる
  matrix [n] [seed]     ミッション×難易度（易・普通・難・極）の勝率の表。 n=100
  stage [n]             キャンペーンの代表の面（c1〜c12 と、c13 以降の節目）の勝率（AI の青、強化の想定つき）。 n=40
  campaign              キャンペーン追加面（c13〜c120）の全面を測り、12 面ごとの帯の勝率を出す（tools/calib.py。約 5 分）
  size [n]              広さ M・L を全部隊解禁で全ミッション・全難易度（例外・決着しない対戦の検査）。 n=10
  persona [n]           難の個性 4 種ごとの勝率
  tune KEY:VAL[,..] [diff] [n]   定数を上書きして勝率の表を出す（例: tune ENEMY_SCALE:1.4 normal）
  map <id> [n]          固定マップ（plains peaks lake road isles gate ford pass town）の勝率（普通）
  ladder [diff] [n]     AI の強さの階段（簡単＜普通＜難しい の順になるか）
  gen                   仕様書 §6 の表を config から再生成
  sw                    service worker の確認
  shot <出力.png> [クエリ]   スクリーンショット（390x844）。例: shot a.png "&size=L&pick=1"

共通: 環境変数 DEV_JOBS で並列数（既定 4）。出力は 1 行ずつの表。例外・決着しない対戦は ! で目立たせる。
"""
import subprocess, sys, os, re, tempfile, concurrent.futures as cf

try:
    sys.stdout.reconfigure(encoding='utf-8')
except Exception:
    pass

EDGE = next(c for c in ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'] if os.path.exists(c))
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace(chr(92), '/')
JOBS = int(os.environ.get('DEV_JOBS', '4'))
UI_TESTS = ['flow', 'deck', 'shop', 'watch', 'boss', 'meta', 'feat', 'big', 'beamui', 'burstui', 'jumpui', 'perf', 'bossaim']
DIFFS = ['easy', 'normal', 'hard', 'extreme']
DNAME = {'easy': '易', 'normal': '普通', 'hard': '難', 'extreme': '極'}
MNAME = {'capture': '占領', 'annihilate': '殲滅', 'flagship': '旗艦', 'hunt': '討伐', 'defense': '防衛', 'escort': '護衛', 'escape': '脱出', 'holdout': '拠点', 'raid': '強襲'}
MORDER = ['capture', 'annihilate', 'flagship', 'hunt', 'defense', 'escort', 'escape', 'holdout', 'raid']
# 回帰の基準（普通・強化なし・小サイズ・seed 70000・100 戦。仕様書 §14）。±TOL ポイントを超えたら警告
BASE_NORMAL = {'capture': 34, 'annihilate': 47, 'flagship': 46, 'defense': 57, 'escort': 62, 'escape': 42, 'holdout': 44, 'raid': 37}   # v0.14.4（初期配置を固まりに）。v0.14.3 は 37/42/53/60/67/39/40/40
TOL = 6


def edge(url, budget, window=None, timeout=600):
    args = [EDGE, '--headless=new', '--disable-gpu', '--no-sandbox', '--user-data-dir=' + tempfile.mkdtemp(), '--allow-file-access-from-files', '--virtual-time-budget=%d' % budget]
    if window:
        args.append('--window-size=' + window)
    r = subprocess.run(args + ['--dump-dom', url], capture_output=True, timeout=timeout)
    return r.stdout.decode('utf-8', 'replace')


def sim(n=100, seed=70000, mission='all', diff='normal', owned='start', ovr=None, extra='upg=none'):
    """sim.html を 1 回回して、行ごとの結果（辞書の一覧）を返す。"""
    stage = mission[6:] if mission.startswith('stage:') else None
    url = 'file:///%s/tools/sim.html?n=%s&seed=%s&mission=%s&diff=%s&owned=%s' % (ROOT, n, seed, mission, diff, owned)
    if ovr:
        url += '&o=' + ovr
    if stage:
        url += '&stage=' + stage
    if extra:
        url += '&' + extra
    dom = edge(url, 600000, timeout=590)
    m = re.search(r'data-result="([^"]*)"', dom)
    if not m:
        return None
    rows = []
    for line in m.group(1).replace(' | ', '\n').split('\n'):
        mm = re.match(r'(\S+) (.+?): win=(\d+) lose=(\d+) \(hq=(\d+) wipe=(\d+) timeout=(\d+)\) stall=(\d+) avgTurn=([\d.]+)(?: dropped=\d+)? errors=(\d+)', line)
        if mm:
            k, label, w, lo, hq, wipe, to, st, at, er = mm.groups()
            rows.append(dict(key=k, label=label, win=int(w), lose=int(lo), timeout=int(to), stall=int(st), turns=float(at), errors=int(er), n=int(w) + int(lo) + int(st)))
        elif line.startswith('TOTAL'):
            rows.append(dict(key='TOTAL', errors=int(re.search(r'errors=(\d+)', line).group(1)), win=0, lose=0, timeout=0, stall=0, turns=0, n=0))
        elif line.startswith('seed '):
            rows.append(dict(key='ERR', msg=line, errors=1, win=0, lose=0, timeout=0, stall=0, turns=0, n=0))
    return rows


def pct(r):
    return '%3d%%' % round(100 * r['win'] / max(1, r['n']))


def cell(r, mark=''):
    flag = ('!e%d' % r['errors'] if r['errors'] else '') + ('!s%d' % r['stall'] if r['stall'] else '')
    return '%s%s%s' % (pct(r), mark, flag)


def pmap(fn, items):
    with cf.ThreadPoolExecutor(max_workers=JOBS) as ex:
        return list(ex.map(fn, items))


def mission_rows(rows):
    return {r['key']: r for r in rows if r['key'] not in ('TOTAL', 'ERR')}


def table(results, diffs):
    """results: {diff: rows}。ミッション×難易度の表を出す。"""
    ms = [m for m in MORDER if any(m in mission_rows(results[d] or []) for d in diffs)]
    print('%-6s' % '' + ''.join('%-8s' % DNAME[d] for d in diffs))
    for m in ms:
        line = '%-4s' % MNAME.get(m, m)
        for d in diffs:
            r = mission_rows(results[d] or []).get(m)
            line += '%-9s' % (cell(r) if r else '  - ')
        print(line)
    errs = sum(r['errors'] for d in diffs for r in (results[d] or []) if r['key'] != 'TOTAL')
    print('例外: %d' % errs)
    return errs


def cmd_matrix(n=100, seed=70000, ovr=None, diffs=None):
    diffs = diffs or DIFFS
    res = dict(zip(diffs, pmap(lambda d: sim(n, seed, 'all', d, 'start', ovr), diffs)))
    return table(res, diffs)


def cmd_base(n=100, seed=70000):
    rows = sim(n, seed, 'all', 'normal') or []
    mr = mission_rows(rows)
    bad = 0
    print('普通・強化なし（基準 ±%d）' % TOL)
    for m in MORDER:
        if m not in mr:
            continue
        r = mr[m]; got = round(100 * r['win'] / max(1, r['n'])); want = BASE_NORMAL.get(m)
        warn = want is not None and abs(got - want) > TOL
        moved = want is not None and got != want
        bad += 1 if warn or r['errors'] or r['stall'] else 0
        print('  %-4s %3d%%  基準 %s  %s%s' % (MNAME[m], got, ('%d%%' % want) if want is not None else '-', '!! ずれ' if warn else ('変化あり(%+d)' % (got - want) if moved else 'ok'), '  !例外/決着なし' if r['errors'] or r['stall'] else ''))
    return bad


STAGE_SAMPLE = ['c%d' % i for i in range(1, 13)] + ['c13', 'c24', 'c25', 'c48', 'c72', 'c96', 'c97', 'c120']   # 全面は時間がかかるので、gate は代表だけ
def cmd_stage(n=40):
    rows = sim(n, 300, 'stage:' + ','.join(STAGE_SAMPLE), 'normal', 'start', None, '') or []
    errs = 0
    line = ''
    for r in rows:
        if r['key'] == 'TOTAL':
            errs += r['errors']; continue
        line += '%s:%s ' % (r['key'], cell(r)); errs += r['errors']
    print(line); print('例外: %d' % errs)
    return errs


def cmd_size(n=10):
    jobs = [(z, d) for z in ('M', 'L', 'XL') for d in DIFFS]
    out = pmap(lambda j: (j, sim(n, 21, 'all', j[1], 'all', None, 'size=%s%s' % (j[0], '&cap=80&slots=16' if j[0] == 'XL' else ''))), jobs)
    bad = 0
    for (z, d), rows in out:
        rs = [r for r in (rows or []) if r['key'] != 'TOTAL']
        e = sum(r['errors'] for r in (rows or [])); s = sum(r['stall'] for r in rs)
        bad += (1 if e or s or rows is None else 0)
        print('  %s %-3s 例外 %d 決着なし %d%s' % (z, DNAME[d], e, s, '  !!' if e or s or rows is None else ''))
    return bad


def cmd_persona(n=100):
    res = pmap(lambda p: sim(n, 70000, 'all', 'hard', 'start', None, 'upg=none&persona=%d' % p), [1, 2, 3, 4])
    names = ['突撃', '包囲', '守り', '狙撃']
    print('%-6s' % '' + ''.join('%-8s' % x for x in names))
    ms = [m for m in MORDER if m in mission_rows(res[0] or [])]
    for m in ms:
        print('%-4s' % MNAME[m] + ''.join('%-9s' % cell(mission_rows(r or []).get(m, dict(win=0, n=1, errors=0, stall=0))) for r in res))


def run_ui(name):
    dom = edge('file:///%s/tools/uitest.html?t=%s' % (ROOT, name), 400000, '390,844', 500)
    m = re.search(r'data-result="([^"]*)"', dom); e = re.search(r'data-err="([^"]*)"', dom)
    lines = m.group(1).replace(' | ', '\n').split('\n') if m else ['NO RESULT']
    fails = [l for l in lines if l.startswith('FAIL') or l == 'NO RESULT']
    return name, len(lines) - len(fails), fails, (e.group(1) if e else None)


def cmd_test(names=None):
    names = names or UI_TESTS
    bad = 0
    for name, ok, fails, err in pmap(run_ui, names):
        print('  %-6s %3d pass %s%s' % (name, ok, ('%d FAIL' % len(fails)) if fails else '0 fail', ('  errors: ' + err) if err else ''))
        for l in fails:
            print('      ' + l[:200])
        bad += len(fails) + (1 if err else 0)
    print('疑似タップ: ' + ('すべて通った' if not bad else '%d 件の失敗' % bad))
    return bad


def cmd_run(script, *args):
    r = subprocess.run([sys.executable, '-I', os.path.join(ROOT, 'tools', script)] + list(args), capture_output=True, timeout=590, cwd=ROOT)
    return r.stdout.decode('utf-8', 'replace') + r.stderr.decode('utf-8', 'replace')


def cmd_sw():
    out = cmd_run('swcheck.py'); print(out.strip()); return 0 if 'caches=' in out else 1


def cmd_gate():
    bad = 0
    print('## 疑似タップ'); bad += cmd_test()
    print('\n## 回帰の基準（普通）'); bad += cmd_base()
    print('\n## キャンペーン'); bad += cmd_stage()
    print('\n## 広さ M・L（全部隊解禁）'); bad += cmd_size()
    print('\n## service worker'); bad += cmd_sw()
    print('\n==== 総合: ' + ('すべて問題なし' if not bad else '要確認 %d 件' % bad))
    return 1 if bad else 0


def main(argv):
    if not argv or argv[0] in ('-h', '--help', 'help'):
        print(__doc__); return 0
    c, a = argv[0], argv[1:]
    num = lambda i, d: int(a[i]) if len(a) > i and a[i].lstrip('-').isdigit() else d
    if c == 'gate': return cmd_gate()
    if c == 'test': return 1 if cmd_test(a or None) else 0
    if c == 'base': return 1 if cmd_base(num(0, 100), num(1, 70000)) else 0
    if c == 'matrix': return 1 if cmd_matrix(num(0, 100), num(1, 70000)) else 0
    if c == 'stage': return 1 if cmd_stage(num(0, 40)) else 0
    if c == 'campaign':
        import subprocess; return subprocess.call([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'calib.py')] + a[:2])
    if c == 'size': return 1 if cmd_size(num(0, 10)) else 0
    if c == 'persona': cmd_persona(num(0, 100)); return 0
    if c == 'tune':
        if not a: print('例: python tools/dev.py tune ENEMY_SCALE:1.4 normal 100'); return 2
        diffs = [a[1]] if len(a) > 1 and a[1] in DIFFS else DIFFS
        return 1 if cmd_matrix(num(2, 100), 70000, a[0], diffs) else 0
    if c == 'map':
        if not a: print('例: python tools/dev.py map ford'); return 2
        rows = sim(num(1, 60), 7000, 'all', 'normal', 'start', None, 'map=%s&upg=none' % a[0]) or []
        print(a[0] + ' (普通): ' + ' '.join('%s:%s' % (MNAME.get(r['key'], r['key']), cell(r)) for r in rows if r['key'] != 'TOTAL')); return 0
    if c == 'ladder': print(cmd_run('ladder.py', str(num(1, 40)) if len(a) > 1 else '40', '4242', a[0] if a else 'normal').strip()); return 0
    if c == 'gen': print(cmd_run('gen.py').strip()); return 0
    if c == 'sw': return cmd_sw()
    if c == 'shot':
        out = a[0] if a else os.path.join(tempfile.gettempdir(), 'ikai_shot.png')
        print(cmd_run('shot.py', '0', '390', '844', out, a[1] if len(a) > 1 else '').strip()); return 0
    print('知らないコマンド: %s\n' % c); print(__doc__); return 2


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
