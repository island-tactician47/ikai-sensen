"""戦勝点の収支（支出の合計と、1勝あたりの収入）。python tools/econ.py [試合数] [seed]"""
import subprocess, sys, os, tempfile, re
EDGE = next(c for c in ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe'] if os.path.exists(c))
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace(chr(92),'/')
n = sys.argv[1] if len(sys.argv) > 1 else '40'; seed = sys.argv[2] if len(sys.argv) > 2 else '1'
r = subprocess.run([EDGE,'--headless=new','--disable-gpu','--no-sandbox','--user-data-dir='+tempfile.mkdtemp(),'--allow-file-access-from-files','--virtual-time-budget=600000','--dump-dom','file:///%s/tools/econ.html?n=%s&seed=%s'%(root,n,seed)],capture_output=True,timeout=590)
m = re.search(r'data-result="([^"]*)"', r.stdout.decode('utf-8','replace'))
sys.stdout.reconfigure(errors='replace')
print(m.group(1).replace(' | ','\n') if m else 'NO RESULT')
