"""ホーム系画面のスクリーンショット。python tools/screen.py home|deck|shop|help|settings out.png [tab]"""
import subprocess, sys, os, tempfile
EDGE = next(c for c in ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe'] if os.path.exists(c))
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace(chr(92),'/')
s, out = sys.argv[1], sys.argv[2]; tab = sys.argv[3] if len(sys.argv) > 3 else 'up'
url = 'file:///%s/tools/screen.html?s=%s&tab=%s'%(root,s,tab)
fr = os.path.join(tempfile.mkdtemp(), 'frame.html')
open(fr,'w',encoding='utf-8').write('<body style="margin:0;background:#333"><iframe src="%s" style="width:390px;height:860px;border:0;display:block"></iframe></body>'%url)
subprocess.run([EDGE,'--headless=new','--disable-gpu','--no-sandbox','--user-data-dir='+tempfile.mkdtemp(),'--allow-file-access-from-files','--hide-scrollbars','--virtual-time-budget=3000','--window-size=520,900','--screenshot='+out,'file:///'+fr.replace(chr(92),'/')],capture_output=True,timeout=120); print(out)
