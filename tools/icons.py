import subprocess, os, tempfile, sys
EDGE = next(c for c in ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe'] if os.path.exists(c))
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace(chr(92),'/'); out = sys.argv[1]
subprocess.run([EDGE,'--headless=new','--disable-gpu','--no-sandbox','--user-data-dir='+tempfile.mkdtemp(),'--allow-file-access-from-files','--window-size=1100,600','--screenshot='+out,'file:///%s/tools/icons.html'%root],capture_output=True,timeout=120); print(out)
