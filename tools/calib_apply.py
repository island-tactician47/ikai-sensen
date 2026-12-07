"""calib.py の帯ごとの勝率（引数: 9 個のパーセント）から、config.js の kappa を更新する。目標の勝率は 55→35% の漸減。"""
import sys, re, math
w = [min(0.92, max(0.08, float(x) / 100)) for x in sys.argv[1:10]]
target = [55, 52, 49, 46, 43, 41, 39, 37, 35]
p = 'js/config.js'; s = open(p, encoding='utf-8').read()
m = re.search(r"knots: \[\[13, ([\d.]+)\], \[18, ([\d.]+)\], \[30, ([\d.]+)\], \[42, ([\d.]+)\], \[54, ([\d.]+)\], \[66, ([\d.]+)\], \[78, ([\d.]+)\], \[90, ([\d.]+)\], \[102, ([\d.]+)\], \[114, ([\d.]+)\], \[120, ([\d.]+)\]\]", s)
k = [float(x) for x in m.groups()][1:10]
lg = lambda x: math.log(x / (1 - x))
new = [round(k[i] * min(1.5, max(0.67, math.exp((lg(w[i]) - lg(target[i] / 100)) / 5))), 2) for i in range(9)]   # 1 回の更新は 0.67〜1.5 倍まで（測定のばらつきで暴れないように）
# なめらかに（隣と平均を取りすぎない程度に、単調増加だけは保証）
for i in range(1, 9): new[i] = max(new[i], new[i - 1])
cs = [18, 30, 42, 54, 66, 78, 90, 102, 114]
txt = 'knots: [[13, %s], ' % new[0] + ', '.join('[%d, %s]' % (cs[i], new[i]) for i in range(9)) + ', [120, %s]]' % new[8]
s = s[:m.start()] + txt + s[m.end():]
open(p, 'w', encoding='utf-8', newline='\n').write(s)
print(new)
