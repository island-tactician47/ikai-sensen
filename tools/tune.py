"""敵予算の倍率を振って勝率を見る。python tools/tune.py mission diff n seed 倍率1,倍率2,..."""
import subprocess, sys, os, tempfile, re
EDGE = next(c for c in ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe'] if os.path.exists(c))
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace(chr(92),'/')
m, d, n, seed, mults = sys.argv[1:6]
for x in mults.split(','):
    url = 'file:///%s/tools/sim.html?n=%s&seed=%s&mission=%s&diff=%s&owned=start&o=MISSIONS.%s.enemyMul:%s'%(root,n,seed,m,d,m,x)
    r = subprocess.run([EDGE,'--headless=new','--disable-gpu','--no-sandbox','--user-data-dir='+tempfile.mkdtemp(),'--allow-file-access-from-files','--virtual-time-budget=600000','--dump-dom',url],capture_output=True,timeout=590)
    mm = re.search(r'data-result="([^"]*)"', r.stdout.decode('utf-8','replace'))
    print('mul', x, (mm.group(1).split(' | ')[0] if mm else 'NO RESULT'))
