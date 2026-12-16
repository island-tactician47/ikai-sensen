"""service worker の登録とキャッシュを、ローカル HTTP サーバー経由で確認する。
load イベントを遅らせるため /__slow.js だけ 8 秒待たせる（dump-dom が早く終わらないように）。"""
import subprocess, os, tempfile, re, time, sys, threading, http.server, functools
EDGE = next(c for c in ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe'] if os.path.exists(c))
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class H(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.startswith('/__slow.js'):
            time.sleep(8); self.send_response(200); self.send_header('Content-Type','application/javascript'); self.end_headers(); return
        return super().do_GET()
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8765), functools.partial(H, directory=root))
threading.Thread(target=srv.serve_forever, daemon=True).start()
try:
    r = subprocess.run([EDGE,'--headless=new','--disable-gpu','--no-sandbox','--user-data-dir='+tempfile.mkdtemp(),'--dump-dom','http://127.0.0.1:8765/tools/swcheck.html'],capture_output=True,timeout=120)
    m = re.search(r'data-result="([^"]*)"', r.stdout.decode('utf-8','replace')); print(m.group(1).replace(' | ','\n') if m else 'NO RESULT')
finally: srv.shutdown()
