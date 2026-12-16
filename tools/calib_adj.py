"""calib.py の面ごとの測定（JSON）から、config.js の IK.CAMP_ADJ（面ごとの敵予算の補正）を更新する。
使い方: python tools/calib_adj.py <calib.json> [<前回の json（欠けた面の穴埋め）>]   目標の勝率は c13 の 55% から c120 の 35% へ直線で下げる"""
import sys, json, math, re
r = {int(k): v for k, v in json.load(open(sys.argv[1])).items()}
if len(sys.argv) > 2:
    for k, v in json.load(open(sys.argv[2])).items():
        r.setdefault(int(k), v)
p = 'js/config.js'; s = open(p, encoding='utf-8').read()
m = re.search(r"IK\.CAMP_ADJ = (\{.*?\});", s); old = json.loads(m.group(1))
lg = lambda x: math.log(x / (1 - x))
new = {}
for i in range(13, 121):
    cur = old.get('c%d' % i, 1.0)
    if i in r:
        w, l = r[i]; q = (w + 0.5) / (w + l + 1); t = (55 - 20 * (i - 13) / 107) / 100
        cur = cur * (1 + 0.7 * (math.exp((lg(q) - lg(t)) / 4) - 1))
    new['c%d' % i] = round(min(1.8, max(0.5, cur)), 2)
txt = 'IK.CAMP_ADJ = ' + json.dumps({k: v for k, v in new.items() if abs(v - 1) >= 0.03}, separators=(',', ':')) + ';'
s = s[:m.start()] + txt + s[m.end():]
open(p, 'w', encoding='utf-8', newline='\n').write(s)
print(len([1 for v in new.values() if abs(v - 1) >= 0.03]), '面を補正 / 範囲', min(new.values()), max(new.values()))
