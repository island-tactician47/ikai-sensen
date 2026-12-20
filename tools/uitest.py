"""疑似タップのUIテスト。python tools/uitest.py [flow|deck|shop|watch|boss|meta|all]"""
import subprocess, os, tempfile, re, sys
EDGE = next(c for c in ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe'] if os.path.exists(c))
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace(chr(92),'/')
tests = ['flow','deck','shop','watch','boss','meta','feat','big','beamui','burstui','jumpui','perf','bossaim'] if (len(sys.argv)<2 or sys.argv[1]=='all') else [sys.argv[1]]
bad = 0
for T in tests:
    r = subprocess.run([EDGE,'--headless=new','--disable-gpu','--no-sandbox','--user-data-dir='+tempfile.mkdtemp(),'--allow-file-access-from-files','--window-size=390,844','--virtual-time-budget=400000','--dump-dom','file:///%s/tools/uitest.html?t=%s'%(root,T)],capture_output=True,timeout=500)
    dom = r.stdout.decode('utf-8','replace'); m = re.search(r'data-result="([^"]*)"', dom); e = re.search(r'data-err="([^"]*)"', dom)
    lines = m.group(1).replace(' | ','\n').split('\n') if m else ['NO RESULT']
    f = [l for l in lines if l.startswith('FAIL') or l=='NO RESULT']; bad += len(f) + (1 if e else 0)
    print('== %s: %d pass, %d fail, errors: %s'%(T, len(lines)-len(f), len(f), e.group(1) if e else 'none'))
    for l in (lines if f else []): print('  '+l)
print('TOTAL FAIL', bad)
