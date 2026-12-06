import subprocess, os, tempfile
EDGE = next(c for c in ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe'] if os.path.exists(c))
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace(chr(92),'/')
for n in (180, 192, 512):
    out = '%s/icon-%d.png'%(root,n)
    subprocess.run([EDGE,'--headless=new','--disable-gpu','--no-sandbox','--user-data-dir='+tempfile.mkdtemp(),'--allow-file-access-from-files','--hide-scrollbars','--force-device-scale-factor=1','--window-size=%d,%d'%(n,n+0),'--screenshot='+out,'file:///%s/tools/mkicon.html?n=%d'%(root,n)],capture_output=True,timeout=120); print(out, os.path.getsize(out))
