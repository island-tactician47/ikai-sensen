"""ユニットのアイコン一覧を画像にする。python tools/icons.py out.png [all|elite]"""
import subprocess, os, tempfile, sys
EDGE = next(c for c in ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe'] if os.path.exists(c))
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace(chr(92),'/'); out = sys.argv[1]; st = sys.argv[2] if len(sys.argv) > 2 else 'all'
size = '1100,1000' if st == 'all' else '1080,820'
subprocess.run([EDGE,'--headless=new','--disable-gpu','--no-sandbox','--user-data-dir='+tempfile.mkdtemp(),'--allow-file-access-from-files','--window-size='+size,'--screenshot='+out,'file:///%s/tools/icons.html?set=%s'%(root,st)],capture_output=True,timeout=120); print(out)
