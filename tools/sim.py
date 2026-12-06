"""AI同士をヘッドレスEdgeで対戦。キャンペーンは mission に stage:all か stage:c3 のように指定。使い方: python tools/sim.py [試合数] [seed] [mission|all] [diff|all] [owned=start|all] [上書き 例 DMG_SCALE:0.5,ENEMY_SCALE:1.3]"""
import subprocess, sys, os, tempfile, re
EDGE = next(c for c in ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe'] if os.path.exists(c))
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace(chr(92),'/')
a = sys.argv[1:] + [None]*7
n, seed, mission, diff, owned, ovr = a[0] or '10', a[1] or '1', a[2] or 'annihilate', a[3] or 'normal', a[4] or 'start', a[5]
stage = mission[6:] if mission.startswith('stage:') else None
url = 'file:///%s/tools/sim.html?n=%s&seed=%s&mission=%s&diff=%s&owned=%s%s%s'%(root,n,seed,mission,diff,owned,('&o='+ovr) if ovr else '',('&stage='+stage) if stage else '')+(('&'+a[6]) if a[6] else '')
r = subprocess.run([EDGE,'--headless=new','--disable-gpu','--no-sandbox','--user-data-dir='+tempfile.mkdtemp(),'--allow-file-access-from-files','--virtual-time-budget=600000','--dump-dom',url],capture_output=True,timeout=590)
m = re.search(r'data-result="([^"]*)"', r.stdout.decode('utf-8','replace'))
print(m.group(1).replace(' | ','\n') if m else 'NO RESULT')
