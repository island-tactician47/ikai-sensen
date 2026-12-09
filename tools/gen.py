"""config.js から 仕様書.md の「部隊と武器」表を再生成する。python tools/gen.py
（ヘッドレス Edge で IK.UNITS 等を JSON として取り出す。表は <!--UNITS-->〜<!--/UNITS--> の間を置き換える）"""
import subprocess, os, tempfile, re, json, html
EDGE = next(c for c in ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe'] if os.path.exists(c))
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
r = subprocess.run([EDGE,'--headless=new','--disable-gpu','--no-sandbox','--user-data-dir='+tempfile.mkdtemp(),'--allow-file-access-from-files','--dump-dom','file:///%s/tools/dump.html'%root.replace(chr(92),'/')],capture_output=True,timeout=120)
m = re.search(r'data-result="([^"]*)"', r.stdout.decode('utf-8','replace')); d = json.loads(html.unescape(html.unescape(m.group(1))))
U, W = d['U'], d['W']
def rg(w): return str(w['rmin']) if w['rmin']==w['rmax'] else '%d〜%d'%(w['rmin'],w['rmax'])
def feats(u):
    f=[]
    if u.get('fly'): f.append('飛行')
    if u.get('noTank'): f.append('山に入れない')
    if u.get('noBridge'): f.append('橋を渡れない')
    if u.get('beam'): f.append('チャージ武器（攻撃を受けず%dターンで発射、直線%dマスに%s）'%(u['beam']['charge'],u['beam']['len'],W[u['beam']['weapon']].get('eq','戦車砲4発分')))
    if u.get('burst'): f.append('チャージ武器（着弾点指定。攻撃を受けず%dターンで発射・移動後は撃てない、射程%d〜%dの1マスを選ぶと中心に%s・周囲1マスに%d%%）'%(u['burst']['charge'],u['burst']['rmin'],u['burst']['rmax'],W[u['burst']['weapon']].get('eq',''),round(W[u['burst']['weapon']].get('splash',0)*100)))
    if u.get('jam'): f.append('ジャミング（周囲2マスの敵は視界-1・観測射撃なし）')
    if u.get('heal'): f.append('隣の%sを毎ターン+%d'%({'foot':'歩兵','veh':'','air':''}.get('foot') if u.get('healKinds')==['foot'] else ('車両・航空機' if u.get('healKinds') else '味方'),u['heal']))
    if u.get('supplier'): f.append('補給（行動で隣の味方 1 体を選び、弾薬・燃料を満タン、HP+1/4）')
    if u.get('ammo',99)<99: f.append('弾薬%d'%u['ammo'])
    if u.get('fuel',99)<99: f.append('燃料%d'%u['fuel'])
    if u.get('mp'): f.append('魔力%d（毎ターン+1）'%u['mp'])
    if u.get('cells'): f.append('%dマス'%len(u['cells']))
    if u.get('weak'): f.append('弱点（中心）×%s'%u['weakMul'])
    if u.get('summon'): f.append('毎ターン%s（最大%d）'%(U[u['summon']]['name'],u['summonMax']))
    if u.get('ward'): f.append('周囲2マスの味方の被ダメ-%d%%'%round(u['ward']*100))
    if u.get('phase2'): f.append('HP半分で移動+%d・攻撃×%s'%(u['phase2']['mov'],u['phase2']['atk']))
    if u.get('flagship') and not u.get('boss'): f.append('旗艦')
    return '、'.join(f)
out = ''
groups = [('連合軍（プレイアブル）',lambda u:u['side']=='blue'),('王国軍（敵）',lambda u:u['side']=='red' and not u.get('boss') and not u.get('flagship')),('旗艦・ボス（敵専用）',lambda u:u['side']=='red' and (u.get('boss') or u.get('flagship')))]
for title,f in groups:
    out += '**%s**\n\n| 部隊 | HP | 移動 | 視界 | 装甲 | コスト | 武器 | 特徴 |\n|---|---|---|---|---|---|---|---|\n'%title
    for k,u in U.items():
        if f(u): out += '| %s | %d | %d | %d | %d | %d | %s | %s |\n'%(u['name'],u['hp'],u['mov'],u['vis'],u['armor'],u['cost'],'・'.join(W[w]['name']+'('+rg(W[w])+')' for w in u['weapons']),feats(u))
    out += '\n'
out += '**武器**\n\n| 武器 | 射程 | 攻撃力 | 命中率 | 貫通 | 反動 | 消費 | 移動後に撃つ | 備考 |\n|---|---|---|---|---|---|---|---|---|\n'
for k,w in W.items():
    note=[]; 
    if w.get('vsFly'): note.append('飛行×%s'%w['vsFly'])
    if w.get('vsGround'): note.append('地上×%s'%w['vsGround'])
    if w.get('vsVeh'): note.append('車両×%s'%w['vsVeh'])
    out += '| %s | %s | %d | %d%% | %s | %s | %s | %s | %s |\n'%(w['name'],rg(w),w['atk'],round(w['acc']*100),'装甲無視' if w['pierce']>=99 else w['pierce'],('%d%%'%round(w['recoil']*100)) if w.get('recoil') else '－',{'ammo':'弾薬','mp':'魔力'}.get(w.get('cost'),'なし'),'不可' if w.get('moveFire') is False else '可','・'.join(note))
p = os.path.join(root,'仕様書.md'); s = open(p,encoding='utf-8').read()
a = s.index('<!--UNITS-->')+len('<!--UNITS-->'); b = s.index('<!--/UNITS-->')
open(p,'w',encoding='utf-8',newline='\n').write(s[:a]+'\n\n'+out+'\n'+s[b:]); print('updated', len(out))
