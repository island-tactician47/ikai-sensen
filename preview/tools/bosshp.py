"""敵の部隊（ボス・精鋭・次世代）が、最大強化の戦車の主砲の何発で倒れるか。使い方: python tools/bosshp.py [normal|hard|extreme]"""
import subprocess, sys, os, tempfile, re, html
EDGE = next(c for c in ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe'] if os.path.exists(c))
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace(chr(92),'/')
d = sys.argv[1] if len(sys.argv) > 1 else 'normal'
r = subprocess.run([EDGE,'--headless=new','--disable-gpu','--no-sandbox','--user-data-dir='+tempfile.mkdtemp(),'--allow-file-access-from-files','--virtual-time-budget=20000','--dump-dom','file:///%s/tools/bosshp.html?diff=%s' % (root, d)],capture_output=True,timeout=100)
m = re.search(r'data-result="([^"]*)"', r.stdout.decode('utf-8','replace'))
sys.stdout.reconfigure(errors='replace')
print(html.unescape(m.group(1)).replace(' | ', '  ').replace('  敵 種別', '\n敵 種別') if m else 'NO RESULT')
