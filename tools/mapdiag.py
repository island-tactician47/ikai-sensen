"""地形生成の検査（フォールバック率・単独の水・橋の置き方・地形の割合）。使い方: python tools/mapdiag.py [各組の本数] [mission]"""
import subprocess, sys, os, tempfile, re
EDGE = next(c for c in ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe'] if os.path.exists(c))
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace(chr(92),'/')
n = sys.argv[1] if len(sys.argv) > 1 else '60'; mission = sys.argv[2] if len(sys.argv) > 2 else 'capture'
url = 'file:///%s/tools/mapdiag.html?n=%s&mission=%s' % (root, n, mission)
r = subprocess.run([EDGE,'--headless=new','--disable-gpu','--no-sandbox','--user-data-dir='+tempfile.mkdtemp(),'--allow-file-access-from-files','--virtual-time-budget=300000','--dump-dom',url],capture_output=True,timeout=400)
m = re.search(r'data-result="([^"]*)"', r.stdout.decode('utf-8','replace'))
print(m.group(1).replace(' | ','\n') if m else 'NO RESULT')
