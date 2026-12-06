"""index.html をスマホ幅等でスクリーンショット。使い方: python tools/shot.py demoSteps [幅] [高さ] [出力] [追加クエリ(例 &pick=1)]"""
import subprocess, sys, os, tempfile, re
EDGE = next(c for c in ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe'] if os.path.exists(c))
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace(chr(92),'/')
demo = sys.argv[1] if len(sys.argv)>1 else '0'; w = sys.argv[2] if len(sys.argv)>2 else '390'; h = sys.argv[3] if len(sys.argv)>3 else '844'
out = sys.argv[4] if len(sys.argv)>4 else os.path.join(tempfile.gettempdir(), 'ikai_shot.png'); extra = sys.argv[5] if len(sys.argv)>5 else ''
url = 'file:///%s/index.html?%sseed=7%s'%(root,('' if demo=='menu' else 'demo=%s&'%demo),extra)
common=[EDGE,'--headless=new','--disable-gpu','--no-sandbox','--user-data-dir='+tempfile.mkdtemp(),'--allow-file-access-from-files','--hide-scrollbars']
fr = os.path.join(tempfile.mkdtemp(), 'frame.html')
open(fr,'w',encoding='utf-8').write('<body style="margin:0;background:#333"><iframe src="%s" style="width:%spx;height:%spx;border:0;display:block"></iframe></body>'%(url,w,h))
subprocess.run(common+['--virtual-time-budget=3000','--window-size=%d,%d'%(int(w)+20,int(h)+10),'--screenshot='+out,'file:///'+fr.replace(chr(92),'/')],capture_output=True,timeout=120)
dom = subprocess.run(common+['--virtual-time-budget=3000','--dump-dom',url],capture_output=True,timeout=120).stdout.decode('utf-8','replace')
m = re.search(r'data-err="([^"]*)"', dom)
print('errors:', m.group(1) if m else 'none'); print('shot:', out)
