"""1 ターン目に目標へ届いてしまう面を探す（強化最大の全部隊で出撃したとき）。使い方: python tools/fastclear.py [max|none]"""
import subprocess, sys, os, tempfile, re
EDGE = next(c for c in ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe'] if os.path.exists(c))
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace(chr(92),'/')
upg = sys.argv[1] if len(sys.argv) > 1 else 'max'
url = 'file:///%s/tools/fastclear.html?upg=%s' % (root, upg)
r = subprocess.run([EDGE,'--headless=new','--disable-gpu','--no-sandbox','--user-data-dir='+tempfile.mkdtemp(),'--allow-file-access-from-files','--virtual-time-budget=300000','--dump-dom',url],capture_output=True,timeout=400)
m = re.search(r'data-result="([^"]*)"', r.stdout.decode('utf-8','replace'))
print(m.group(1).replace(' | ','\n').replace('&amp;','&').replace('&lt;','<').replace('&gt;','>') if m else 'NO RESULT')
