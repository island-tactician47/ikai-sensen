// 戦闘の生成（DOM なし）: ランダムマップ・ミッション・敵編成・自軍の配置。engine.js の後に読む。
(function (G) {
  const IK = G.IK, H = IK.hex, E = IK.engine, B = {};
  IK.battle = B;
  const D = t => IK.UNITS[t];
  const pick = (s, arr) => arr[Math.floor(E.rand(s) * arr.length)];
  // 広さ（IK.W/IK.H）を切り替える。戦闘の生成・再開・検査の入口で必ず呼ぶ（H.inMap などがこの値を見る）
  B.setSize = function (size) { const z = IK.SIZES[size] || IK.SIZES.S; IK.W = z.w; IK.H = z.h; return z; };
  B.zoneOf = s => IK.SIZES[(s.opts && s.opts.size) || 'S'] || IK.SIZES.S;

  // 出撃コスト＝基本コストだけ（強化しても編成の入り方は変わらない）。敵の量は「戦力値」で決める（強化の一部を上乗せ）
  B.unitCost = (type, upg) => D(type).cost;
  B.deckCost = deck => deck.reduce((a, x) => a + B.unitCost(x.type, x.upg), 0);
  B.power = (type, upg) => D(type).cost + IK.POWER_UPG * IK.upgCost(upg);
  B.deckPower = deck => deck.reduce((a, x) => a + B.power(x.type, x.upg), 0);

  // 地形テーマ（マップの型）。frac: [森, 山, 水, 都市] が盤全体に占める割合の目安、blob: 塊の平均の大きさ（小マップの基準）。
  // 地形は 1 マスずつ散らさず、塊で置く。feat は型ごとの目玉（river＝大河、range＝山脈、lake＝中央の湖）
  B.THEMES = {
    forest:   { name: '森林',   frac: [0.30, 0.05, 0.03, 0.04], blob: [14, 4, 3, 3] },
    mountain: { name: '山岳',   frac: [0.10, 0.20, 0.04, 0.04], blob: [6, 12, 3, 3], feat: 'range' },
    river:    { name: '河川',   frac: [0.12, 0.08, 0.00, 0.05], blob: [6, 5, 3, 3], feat: 'river' },
    urban:    { name: '市街',   frac: [0.07, 0.05, 0.03, 0.16], blob: [5, 4, 3, 6] },
    mixed:    { name: '混合',   frac: [0.15, 0.10, 0.05, 0.07], blob: [8, 6, 4, 4] },
    lakeside: { name: '中央湖', frac: [0.14, 0.07, 0.00, 0.06], blob: [7, 5, 3, 3], feat: 'lake' },
    wild:     { name: '荒野',   frac: [0.06, 0.05, 0.02, 0.04], blob: [4, 4, 3, 3] },
  };
  const THEME_KEYS = Object.keys(B.THEMES);

  function connected(tiles, from, goals, noBridge) {   // noBridge: 橋を使えない部隊（重戦車など）でもつながるか
    const seen = { [H.key(from.q, from.r)]: 1 }, st = [from];
    while (st.length) {
      const p = st.pop();
      for (const n of H.neighbors(p.q, p.r)) {
        const k = H.key(n.q, n.r);
        if (H.inMap(n.q, n.r) && !seen[k] && tiles[k] !== 'water' && tiles[k] !== 'mountain' && !(noBridge && tiles[k] === 'bridge')) { seen[k] = 1; st.push(n); }
      }
    }
    return goals.every(g => seen[H.key(g.q, g.r)]);
  }

  // 固定マップ: 文字の配列から地形・本陣・砦を読む。砦は占領ミッションでだけ拠点になる（他では補給の砦）
  const CH = { b: 'bridge', '.': 'plain', f: 'forest', m: 'mountain', w: 'water', c: 'city', F: 'fort', H: 'plain' };
  B.fixedMap = function (id, mission) {
    const M = IK.MAPS[id], tiles = {}, points = []; let hq = null;
    M.rows.forEach((line, row) => [...line].forEach((ch, c) => {
      const p = H.fromOffset(c, row); tiles[H.key(p.q, p.r)] = CH[ch];
      if (ch === 'F' && (mission === 'capture' || mission === 'holdout')) points.push({ q: p.q, r: p.r, owner: null });
      if (ch === 'H') hq = p;
    }));
    return { tiles, hq, points, theme: id };
  };
  // 固定マップの検査（9×11、本陣 1 つ、拠点 3 つ、陸路で本陣⇔拠点⇔敵陣、配置できるマスが十分）。問題の一覧を返す
  B.validateMap = function (id) {
    B.setSize('S');
    const M = IK.MAPS[id], bad = [];
    if (M.rows.length !== IK.H || M.rows.some(r => r.length !== IK.W)) { bad.push('寸法が 9×11 ではない'); return bad; }
    if (!M.rows.every(r => typeof r === 'string' && [...r].every(ch => Object.prototype.hasOwnProperty.call(CH, ch)))) { bad.push('未知の文字がある'); return bad; }
    const m = B.fixedMap(id, 'capture');
    if (M.rows.join('').split('H').length !== 2 || M.rows[IK.H - 1].indexOf('H') < 0) bad.push('本陣が最下行に 1 つではない');
    if (m.points.length !== 3) bad.push('拠点が 3 つではない（' + m.points.length + '）');
    const top = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(c => H.fromOffset(c, 0)).filter(p => m.tiles[H.key(p.q, p.r)] !== 'water' && m.tiles[H.key(p.q, p.r)] !== 'mountain');
    if (!top.length || !connected(m.tiles, m.hq, m.points.concat([top[Math.floor(top.length / 2)]]))) bad.push('本陣から拠点・敵陣へ陸路がつながっていない');
    let deploy = 0; for (let row = 7; row < IK.H; row++) for (let c = 0; c < IK.W; c++) { const p = H.fromOffset(c, row), t = m.tiles[H.key(p.q, p.r)]; if (t !== 'water' && t !== 'mountain' && !(p.q === m.hq.q && p.r === m.hq.r)) deploy++; }
    if (deploy < 10) bad.push('配置できるマスが 10 未満（' + deploy + '）');
    let enemyRow = 0; for (let row = 0; row < 4; row++) for (let c = 0; c < IK.W; c++) { const p = H.fromOffset(c, row), t = m.tiles[H.key(p.q, p.r)]; if (t !== 'water' && t !== 'mountain') enemyRow++; }
    if (enemyRow < 14) bad.push('敵の配置に使える上4行のマスが 14 未満（' + enemyRow + '）');
    return bad;
  };

  // 広さに応じた拠点の数と、占領の拠点の位置。S は従来どおり（乱数の消費順も同じ）
  const fortCount = () => IK.W === 9 && IK.H === 11 ? 3 : IK.W >= 20 ? 6 : 4;
  function genMap(s, theme, mission) {
    const T = B.THEMES[theme], W = IK.W, Hh = IK.H, small = W === 9 && Hh === 11, N = W * Hh, K = N / 99, sk = Math.sqrt(K);
    const rnd = () => E.rand(s), ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)), off = (c, row) => H.fromOffset(c, row), kk = (c, row) => { const p = off(c, row); return H.key(p.q, p.r); };
    for (let tries = 0; tries < 60; tries++) {
      const tiles = {}, hqc = 2 + Math.floor(rnd() * (W - 4)), hq = off(hqc, Hh - 1);
      for (let row = 0; row < Hh; row++) for (let c = 0; c < W; c++) tiles[kk(c, row)] = 'plain';
      // 種のマスから、ランダムに隣へ広げて塊にする。over に含まれる地形の上にだけ置く。置けた数を返す
      const grow = (type, size, k0, lo, hi, over) => {
        const cells = [k0], set = new Set(cells); let guard = size * 14;
        while (cells.length < size && guard-- > 0) {
          const [q, r] = cells[Math.floor(rnd() * cells.length)].split(',').map(Number), ns = H.neighbors(q, r), n = ns[Math.floor(rnd() * ns.length)], kn = H.key(n.q, n.r), rowN = H.toOffset(n.q, n.r).row;
          if (!set.has(kn) && rowN >= lo && rowN <= hi && over.includes(tiles[kn])) { set.add(kn); cells.push(kn); }
        }
        if (type === 'water' && cells.length < 3) return 0;   // 池は 3 マス以上（単独の水マスは作らない）
        for (const k of cells) tiles[k] = type;
        return cells.length;
      };
      const blob = (type, size, lo, hi, over) => {
        for (let a = 0; a < 12; a++) { const k0 = kk(ri(0, W - 1), ri(lo, hi)); if (over.includes(tiles[k0])) return grow(type, size, k0, lo, hi, over); }
        return 0;
      };
      const count = type => { let n = 0; for (const k in tiles) if (tiles[k] === type) n++; return n; };
      const fill = (type, frac, mean, minS, maxS, lo, hi, over, extra) => {
        let have = count(type); const target = Math.round(frac * N) + (extra || 0);
        for (let g = 0; g < 60 && have < target; g++) have += blob(type, Math.max(minS, Math.min(maxS, Math.round(mean * (0.6 + rnd() * 0.8)))), lo, hi, over);
      };
      // 川・山脈: 左右に伸びる帯。渡れる所（浅瀬は必ず 1 つ、橋は水の帯の幅が 1〜2 マスの所）を残す
      const band = (centerRow) => {
        const lo = Math.max(3, centerRow - 1), hi = Math.min(Hh - 4, centerRow + 1), cols = []; let row = Math.max(lo, Math.min(hi, centerRow));
        for (let c = 0; c < W; c++) { const prev = row; row = Math.max(lo, Math.min(hi, row + [-1, 0, 0, 1][Math.floor(rnd() * 4)])); const a = c === 0 ? row : Math.min(prev, row), b2 = c === 0 ? row : Math.max(prev, row), rows = []; for (let rr = a; rr <= b2; rr++) rows.push(rr); cols.push(rows); }
        return cols;
      };
      // 渡河点・峠の列。端と渡河点の間に、水が 1 マスだけ残らないよう、端から 2 列・互いに 3 列離す
      const pickCols = n => { let best = []; for (let a = 0; a < 40 && best.length < n; a++) { const out = []; for (let g = 0; g < 40 && out.length < n; g++) { const c = ri(2, W - 3); if (out.every(o => Math.abs(o - c) >= 3)) out.push(c); } if (out.length > best.length) best = out; } return best; };
      if (T.feat === 'river') {
        const nr = 1 + (K > 2.5 ? 1 : 0) + (K > 8 ? 1 : 0), fords = 1 + (K > 4 ? 1 : 0), bridges = 1 + (K > 2 ? 1 : 0) + (K > 8 ? 1 : 0);
        for (let i = 0; i < nr; i++) {
          const cols = band(Math.round(Hh * (0.25 + 0.5 * (i + 0.5) / nr)) + (nr === 1 ? ri(-1, 1) : 0));
          cols.forEach((rows, c) => rows.forEach(rr => { tiles[kk(c, rr)] = 'water'; }));
          const cross = pickCols(fords + bridges);
          cross.forEach((c, n) => cols[c].forEach(rr => { tiles[kk(c, rr)] = (n >= fords && cols[c].length <= 2) ? 'bridge' : 'plain'; }));
        }
      } else if (T.feat === 'range') {
        const cols = band(Math.round(Hh * 0.45) + ri(-1, 1));
        cols.forEach((rows, c) => rows.forEach(rr => { tiles[kk(c, rr)] = 'mountain'; }));
        const passes = 1 + (K > 2.5 ? 1 : 0) + (K > 8 ? 1 : 0);
        pickCols(passes).forEach(c => cols[c].forEach(rr => { tiles[kk(c, rr)] = 'plain'; }));
      } else if (T.feat === 'lake') {
        grow('water', Math.round(0.10 * N), kk(Math.floor(W / 2), Math.floor(Hh / 2) + ri(-1, 1)), 3, Hh - 4, ['plain']);
      }
      fill('mountain', T.frac[1], T.blob[1] * sk, 3, 400, 2, Hh - 3, ['plain']);
      fill('water', T.frac[2], T.blob[2] * sk, 3, 400, 2, Hh - 3, ['plain']);
      fill('forest', T.frac[0], T.blob[0] * sk, 3, 400, 0, Hh - 1, ['plain']);
      for (let row = 0; row < Hh; row++) for (let c = 0; c < W; c++) if (tiles[kk(c, row)] === 'plain' && rnd() < 0.02) tiles[kk(c, row)] = 'forest';   // 木立ち（ばらばらに少し）
      // 都市は 2〜7 マスの塊（村・町・都市）。自軍側に偏らせず、盤の全体に置く
      { const urban = theme === 'urban', extra = (2 + (urban ? 2 : 0)) * Math.round(K); let have = count('city'), target = Math.round(T.frac[3] * N) + extra;
        for (let g = 0; g < 60 && have < target; g++) have += blob('city', ri(urban ? 3 : 2, 7), 3, Hh - 3, ['plain', 'forest']); }
      for (let row = 0; row < Hh; row++) for (let c = 0; c < W; c++) { const k = kk(c, row), t = tiles[k]; if ((row <= 1 || row >= Hh - 2) && (t === 'mountain' || t === 'water' || t === 'bridge')) tiles[k] = 'forest'; }
      tiles[H.key(hq.q, hq.r)] = 'plain';
      const points = [];
      if (mission === 'capture' || mission === 'holdout') {
        const n = fortCount(), bands = small ? [[1, 2], [3, 5], [6, 7]] : Array.from({ length: n }, (_, i) => [1 + Math.floor(i * (W - 2) / n), Math.max(1 + Math.floor(i * (W - 2) / n), Math.floor((i + 1) * (W - 2) / n))]);
        for (const [a, b] of bands) {
          let p = null;   // 水・橋・山の上には置かない（川を分断して、単独の水や橋の孤立ができるため）
          for (let g = 0; g < 40; g++) { const c = a + Math.floor(rnd() * (b - a + 1)), row = 2 + Math.floor(rnd() * (Hh - 6)); p = off(c, row); const t = tiles[H.key(p.q, p.r)]; if (t !== 'water' && t !== 'bridge' && t !== 'mountain') break; }
          tiles[H.key(p.q, p.r)] = 'fort'; points.push({ q: p.q, r: p.r, owner: null });
        }
      }
      const c0 = Math.floor(W / 2) - 2, top = [0, 1, 2, 3].map(i => off(c0 + i, 0));
      if (connected(tiles, hq, points.concat(top), true)) return { tiles, hq, points, theme };   // 橋を使わなくても（重戦車でも）本陣・拠点・敵陣へ歩いて行けること
    }
    // 60回失敗したら、必ずつながる平らな地図にする
    const tiles = {}, hq = off(Math.floor(W / 2), Hh - 1), points = [];
    for (let row = 0; row < Hh; row++) for (let c = 0; c < W; c++) tiles[kk(c, row)] = (c + row) % 5 === 0 ? 'forest' : 'plain';
    if (mission === 'capture' || mission === 'holdout') {
      const spots = small ? [[1, 4], [4, 3], [7, 4]] : Array.from({ length: fortCount() }, (_, i) => [1 + Math.floor((i + 0.5) * (W - 2) / fortCount()), 3 + (i % 2) * Math.floor(Hh * 0.3)]);
      for (const [c, row] of spots) { const p = off(c, row); tiles[H.key(p.q, p.r)] = 'fort'; points.push({ q: p.q, r: p.r, owner: null }); }
    }
    tiles[H.key(hq.q, hq.r)] = 'plain';
    return { tiles, hq, points, theme, fallback: true };
  }
  B.diagMap = (seed, theme, mission, size) => { B.setSize(size); return genMap({ seed: seed | 0 }, theme, mission); };   // 地形の検査用（tools/mapdiag）


  // ---- 自軍の配置: 前寄りの部隊ほど前（敵側）のマスへ
  // 初期配置: 本陣の前に固まって並べる（横一列にしない）。本陣に近い順に、部隊の数ぶんのマスを選び、その中で前線の部隊ほど上（敵側）に置く
  function deploy(s, deck) {
    const hqc = H.toOffset(s.hq.q, s.hq.r).c, center = H.fromOffset(hqc, IK.H - 3), cands = [];
    for (let row = IK.H - 4; row < IK.H; row++) for (let c = 0; c < IK.W; c++) {
      const p = H.fromOffset(c, row);
      if (p.q === s.hq.q && p.r === s.hq.r) continue;
      cands.push({ p, row, d: H.dist(p, center), side: Math.abs(c - hqc) });
    }
    cands.sort((a, b) => a.d - b.d || a.row - b.row || a.side - b.side);
    const order = deck.map((x, i) => ({ x, i })).sort((a, b) => D(b.x.type).front - D(a.x.type).front || a.i - b.i);
    const blob = cands.filter(c => { const t = s.tiles[H.key(c.p.q, c.p.r)]; return t !== 'water' && t !== 'mountain'; }).slice(0, deck.length + 4);   // 固まりの中のマス（地形で使えないマスは飛ばす）
    blob.sort((a, b) => a.row - b.row || a.side - b.side);
    const rest = cands.filter(c => !blob.includes(c));   // 固まりに入らなかったマス（部隊が地形に合わないときの予備）
    const pool = blob.concat(rest);
    for (const { x, i: ord } of order) {
      const i = pool.findIndex(c => E.fits(s, x.type, c.p.q, c.p.r) && !E.unitAt(s, c.p.q, c.p.r));
      if (i < 0) { s.stats.deployDropped = (s.stats.deployDropped || 0) + 1; continue; }
      const c = pool.splice(i, 1)[0], u = E.spawn(s, x.type, c.p.q, c.p.r, x.upg); u.rid = ord;   // rid: 手持ち（連戦の名簿）の番号
      if (Number.isFinite(x.hp) && x.hp > 0 && x.hp < 1) u.hp = Math.max(1, Math.round(u.maxhp * x.hp));   // 連戦: 消耗したまま出撃
    }
  }

  // ---- 敵編成
  // 難・極の編成の個性: 自軍が同じ種類（装甲・空・歩兵・砲兵）に偏っているほど、敵が対策の部隊を混ぜる。敵の総コストは変えず、選ぶ種類の重みだけを動かす
  // （追加の乱数は難・極のときだけ使う。易・普通の編成は変わらない）
  const COUNTERS = { armor: ['mage', 'spider', 'catapult', 'ballista'], air: ['wyvern', 'griffon', 'ranger', 'mage'], foot: ['wolf', 'knight', 'assassin'], arty: ['wolf', 'wyvern', 'assassin', 'spider'] };
  const EXTRA_W = { assassin: 1.2, giant: 0.8, spider: 1.2 };   // 基本の編成には入れず、傾向（奇襲・巨獣）か対策のときだけ出る敵
  B.counterOf = function (deck) {
    const sh = { armor: 0, air: 0, foot: 0, arty: 0 }; let tot = 0;
    for (const e of deck || []) {
      const d = IK.UNITS[e && e.type]; if (!d || d.side !== 'blue' || d.noDeck) continue;
      const b = IK.UNITS[d.elite || e.type], cls = b.kind === 'air' ? 'air' : b.kind === 'foot' ? 'foot' : (b.armor >= 2 ? 'armor' : 'arty');
      sh[cls] += b.cost; tot += b.cost;
    }
    if (!tot) return null;
    const cls = Object.keys(sh).sort((x, y) => sh[y] - sh[x])[0], share = sh[cls] / tot;
    if (share <= 0.4) return null;   // 混成（偏りが 4 割以下）には対策を入れない
    return { cls, types: COUNTERS[cls], share, p: Math.min(IK.COUNTER_MAX, 0.8 * (share - 0.4) + 0.04) };   // 偏りが大きいほど、最大で選ぶ部隊の COUNTER_MAX まで対策を選ぶ
  };
  const BASE_W = { skel: 3, guard: 1.5, wolf: 1.5, catapult: 1, knight: 2, ranger: 1, mage: 2, healer: 1, ballista: 1.5, golem: 1, wyvern: 1.5, griffon: 1.2, dragon: 1, sorcerer: 1, illusionist: 1, pyro: 1, banner: 0.8 };   // banner: 旗手（v0.21）。新しい戦闘だけ（s.opts.rally）、キャンペーンには出さない、1 戦闘に 2 体まで
  // eliteRate: 上位が混ざる率（1=すべて上位）。0 のときは乱数を余分に使わない（既存の seed の編成が変わらない）
  function compose(s, budget, tendency, eliteRate, counter) {
    const out = [], has = {}; let rem = budget; eliteRate = eliteRate || 0;
    const zz = B.zoneOf(s), maxN = zz.groups ? zz.maxEnemy : 60;   // 敵の数の上限（広い地図は塊の数に応じて）
    if (eliteRate >= 1) rem = Math.max(rem, 3);   // 最も安い上位のコスト。予算が足りなくても敵が 0 体にならない
    const cost = t => (eliteRate >= 1 && IK.ELITE_OF[t]) ? D(IK.ELITE_OF[t]).cost : D(t).cost;
    for (let g = 0; g < maxN; g++) {
      const opts = Object.keys(BASE_W).concat(Object.keys(EXTRA_W).filter(t => tendency.w[t] !== undefined || (counter && counter.types.includes(t)))).filter(t => cost(t) <= rem && !(t === 'pyro' && s.opts.stage) && !(t === 'banner' && (s.opts.stage || !s.opts.rally || (has.banner || 0) >= 2)) && !((t === 'sorcerer' || t === 'illusionist' || t === 'pyro') && s.opts.diff !== 'hard' && s.opts.diff !== 'extreme') && !((t === 'healer' && (has.healer || 0) >= 2) || (t === 'ranger' && (has.ranger || 0) >= 3)));
      if (!opts.length) break;
      const w = t => (BASE_W[t] !== undefined ? BASE_W[t] : EXTRA_W[t]) * (tendency.w[t] !== undefined ? tendency.w[t] : 1);
      let pool = opts;
      if (counter && E.rand(s) < counter.p) { const co = opts.filter(t => counter.types.includes(t)); if (co.length) pool = co; }   // 対策を選ぶ番
      let x = E.rand(s) * pool.reduce((a, t) => a + w(t), 0), type = pool[0];
      for (const t of pool) { x -= w(t); if (x <= 0) { type = t; break; } }
      let real = type;
      if (eliteRate > 0 && IK.ELITE_OF[type] && D(IK.ELITE_OF[type]).cost <= rem && (eliteRate >= 1 || E.rand(s) < eliteRate)) real = IK.ELITE_OF[type];
      out.push(real); has[type] = (has[type] || 0) + 1; rem -= D(real).cost;
    }
    return out;
  }
  function placeEnemy(s, type, rowMax, extra) {
    const cells = [];
    for (let row = 0; row <= rowMax; row++) for (let c = 0; c < IK.W; c++) cells.push(H.fromOffset(c, row));
    const ok = cells.filter(p => E.fits(s, type, p.q, p.r) && E.cellsAt(type, p.q, p.r).every(x => !E.unitAt(s, x.q, x.r)));
    if (!ok.length) return null;
    const want = Math.min(rowMax, D(type).front) * (rowMax / 3);
    let best = null;
    for (const p of ok) { const sc = Math.abs(H.toOffset(p.q, p.r).row - want) + E.rand(s) * 1.6; if (!best || sc < best.sc) best = { p, sc }; }
    return E.spawn(s, type, best.p.q, best.p.r, null, extra);
  }
  // ---- 広い地図: 敵を塊に分けて離れた場所に置く。塊の部隊は dorm（待機）で、自軍が近づく・攻撃される・（防衛は）時間が来ると動き出す
  function groundReach(s) {   // 本陣から陸路で行ける所（敵の塊を、攻め込めない飛び地に置かない）
    const seen = new Set([H.key(s.hq.q, s.hq.r)]), st = [s.hq];
    while (st.length) { const p = st.pop(); for (const n of H.neighbors(p.q, p.r)) { const k = H.key(n.q, n.r), t = s.tiles[k]; if (!seen.has(k) && t !== 'water' && t !== 'mountain') { seen.add(k); st.push(n); } } }
    return seen;
  }
  function placeNear(s, type, center, reach, used) {
    const cand = [];
    for (let row = 0; row < IK.H; row++) for (let c = 0; c < IK.W; c++) {
      const p = H.fromOffset(c, row), k = H.key(p.q, p.r);
      if (!reach.has(k) || !E.fits(s, type, p.q, p.r) || !E.cellsAt(type, p.q, p.r).every(x => H.inMap(x.q, x.r) && !E.unitAt(s, x.q, x.r))) continue;
      cand.push({ p, d: H.dist(p, center) });
    }
    if (!cand.length) return null;
    cand.sort((a, b) => a.d - b.d || a.p.q - b.p.q || a.p.r - b.p.r);
    return E.spawn(s, type, cand[0].p.q, cand[0].p.r);
  }
  function placeGroups(s, list, z, anchors, wakeAt) {
    const reach = groundReach(s), n = Math.max(1, Math.min(z.groups, Math.floor((list.length + anchors.length) / 2)));
    const sorted = list.slice().sort((a, b) => D(b).cost - D(a).cost), buckets = Array.from({ length: n }, () => []);
    sorted.forEach((t, i) => { const r = Math.floor(i / n); buckets[r % 2 ? n - 1 - (i % n) : i % n].push(t); });   // コストの大きい順に蛇行して配る（塊の強さを揃える）
    const centers = [];
    const cells = [...reach].map(k => { const [q, r] = k.split(',').map(Number); return { q, r }; }).filter(p => { const o = H.toOffset(p.q, p.r); return o.row >= 1 && o.row <= IK.H - 4 - IK.WAKE_DIST - 3 && o.c >= 1 && o.c <= IK.W - 2; });   // 自軍の配置（下4行）から WAKE_DIST+余裕だけ離す（開始直後に起きない）
    const far = p => centers.length ? Math.min(...centers.map(c => H.dist(c, p))) : 99;
    for (let g = 0; g < n; g++) {
      let c = g === 0 && anchors[0] ? { q: anchors[0].q, r: anchors[0].r } : null;
      if (!c) {
        let best = null;
        for (let t = 0; t < 40 && cells.length; t++) { const p = cells[Math.floor(E.rand(s) * cells.length)], sc = Math.min(far(p), 12) + E.rand(s); if (!best || sc > best.sc) best = { p, sc }; }
        c = best ? best.p : H.fromOffset(Math.floor(IK.W / 2), 2);
      }
      centers.push(c);
    }
    const groups = [];
    centers.forEach((c, g) => {
      const id = g + 1; groups.push({ id, active: false, wakeTurn: wakeAt ? wakeAt(g) : null });
      if (g === 0) for (const a of anchors) { a.grp = id; a.dorm = true; }
      for (const t of buckets[g]) { const u = placeNear(s, t, c, reach); if (!u) { s.stats.dropped++; continue; } u.grp = id; u.dorm = true; }
    });
    s.groups = groups;
  }
  B.bossMul = type => (D(type).boss ? IK.BOSS_HP || 1 : 1);   // ボスの HP の全体倍率（旗艦の精鋭・通常の敵は対象外）
  function placeBoss(s, type, hpMul) {
    const extra = { hpMul: hpMul * B.bossMul(type) };
    const free = (p, terrain) => (!terrain || E.fits(s, type, p.q, p.r)) && E.cellsAt(type, p.q, p.r).every(x => H.inMap(x.q, x.r) && !E.unitAt(s, x.q, x.r));
    const order = [];
    const cx = Math.floor(IK.W / 2); for (const row of [2, 3, 1, 4, 0, 5, 6]) for (let d = 0; d <= cx + 1; d++) for (const c of d ? [cx - d, cx + d] : [cx]) if (c >= 0 && c < IK.W) order.push(H.fromOffset(c, row));
    for (const p of order) if (free(p, true)) return E.spawn(s, type, p.q, p.r, null, extra);
    for (const p of order) if (free(p, false)) { // 地形が合う場所がなければ、空いている場所の足元を平地にする
      for (const x of E.cellsAt(type, p.q, p.r)) s.tiles[H.key(x.q, x.r)] = 'plain';
      return E.spawn(s, type, p.q, p.r, null, extra);
    }
    throw new Error('ボスを置く場所がない');
  }

  // opts: { seed, mission:'capture'|'annihilate'|'flagship'|'defense', diff, deck:[{type,upg}], theme? }
  B.create = function (opts) {
    const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
    if (opts.map && !own(IK.MAPS, opts.map)) throw new Error('unknown map');
    if (opts.event && !own(IK.EVENTS, opts.event)) throw new Error('unknown event');
    if (opts.mission && !own(IK.MISSIONS, opts.mission)) throw new Error('unknown mission');
    if (opts.diff && !own(IK.DIFF, opts.diff)) throw new Error('unknown diff');
    const stage = opts.stage ? IK.CAMPAIGN.find(x => x.id === opts.stage) : null;
    if (opts.stage && !stage) throw new Error('unknown stage ' + opts.stage);
    if (stage) opts = Object.assign({}, opts, { seed: stage.seed, mission: stage.mission, diff: stage.diff, map: stage.map, event: stage.event, theme: stage.theme || opts.theme, size: stage.size || opts.size });
    if (opts.size !== undefined && opts.size !== null && !own(IK.SIZES, opts.size)) throw new Error('unknown size');
    const size = opts.map ? 'S' : (stage && !stage.size) ? 'S' : (opts.size || 'S'), z = B.setSize(size);   // 固定マップと、手書きの面（c1〜c12）は小のまま。追加の面は size を持つ
    const seed = opts.seed | 0, diff = IK.DIFF[opts.diff || 'normal'], mtype = opts.mission || 'annihilate', M = IK.MISSIONS[mtype];
    const s = { seed, aseed: (seed ^ 0x5bd1e995) | 0, tiles: {}, units: [], side: 'blue', turn: 1, winner: null, reason: null, nextId: 1, log: [], waves: [],
      stats: { dead: { blue: 0, red: 0 }, deadN: { blue: 0, red: 0 }, enemyCost: 0, lost: {}, killed: {}, weakKills: 0, dropped: 0 }, flagDead: false, opts: { seed, mission: mtype, diff: opts.diff || 'normal', deck: opts.deck, theme: opts.theme || null, map: opts.map || null, stage: stage ? stage.id : null, size, run: opts.run === true ? true : undefined, runN: opts.run === true ? (opts.runN | 0) : undefined, runId: opts.run === true ? (opts.runId | 0) : undefined, persona: opts.persona !== undefined && opts.persona !== null ? (opts.persona | 0) : undefined, cmd: typeof opts.cmd === 'string' && own(IK.COMMANDERS, opts.cmd) ? opts.cmd : undefined, hc: Array.isArray(opts.hc) && opts.hc.length ? [...new Set(opts.hc.filter(k => typeof k === 'string' && own(IK.HANDICAPS, k)))].sort() : undefined, daily: typeof opts.daily === 'string' ? opts.daily : undefined, flank: opts.flank === 0 || opts.flank === false ? undefined : 1, rally: opts.rally === 0 || opts.rally === false ? undefined : 1 } };   // flank: 包囲（v0.19）。新しい戦闘は有効。リプレイは元の戦闘の設定に合わせる（E.replayOpts）
    const theme = opts.theme || pick(s, THEME_KEYS);
    const map = opts.map ? B.fixedMap(opts.map, mtype) : genMap(s, theme, mtype);
    s.tiles = map.tiles; s.hq = map.hq; s.theme = opts.map ? map.theme : theme;
    const evRoll = E.rand(s), evPick = Math.floor(E.rand(s) * 4); // 乱数の消費数は opts.event の有無に関わらず同じ
    s.opts.event = opts.event !== undefined && opts.event !== null ? opts.event : (evRoll < IK.EVENT_CHANCE ? ['fog', 'storm', 'reinforce', 'night'][evPick] : evRoll < IK.EVENT_CHANCE + IK.EVENT_CHANCE2 ? ['rain', 'supply', 'airraid', 'collapse'][evPick] : 'none');
    if (s.opts.event === 'collapse' && !Object.keys(s.tiles).some(k => s.tiles[k] === 'bridge')) s.opts.event = 'rain';   // 橋がなければ豪雨
    s.mission = { type: mtype, name: M.name, turns: (stage && stage.turns) || Math.round(M.turns * z.turns), points: map.points, flagId: null };
    if (s.opts.hc && s.opts.hc.includes('turns') && !M.hold) s.mission.turns = Math.max(4, Math.round(s.mission.turns * 0.75));   // 縛り: 短期決戦
    deploy(s, opts.deck);
    if (stage && !stage.gen) { stageEnemies(s, stage, diff); setupMission(s); return finish(s); }
    const cost = (stage && stage.eb) || IK.EB_FIXED || B.deckPower(opts.deck);   // EB_FIXED は検査用（敵の量を編成に依らず固定して、部隊の強さだけを比べる。通常は 0）   // 強化した分だけ敵も少し増える（POWER_UPG）
    let budget = cost * diff.enemy * M.enemyMul * IK.ENEMY_SCALE * z.enemy * (M.hold && diff.defMul ? diff.defMul : 1);
    const tend = pick(s, IK.TENDENCY), bossHp = diff.boss >= 2 ? IK.BOSS_HP_EXTREME : 1;
    const hunt = IK.MISSIONS[mtype].minBoss && diff.boss, bosses = Object.keys(IK.UNITS).filter(t => D(t).boss && !D(t).campOnly && (hunt || !D(t).huntOnly));   // 討伐専用のボスは討伐戦でだけ
    const enemies = [];
    let flag = null;
    if (IK.MISSIONS[mtype].flag) {
      const pool0 = bosses.filter(t => D(t).cost <= Math.max(9, budget * 0.9)), pool1 = hunt ? pool0.filter(t => D(t).huntOnly) : pool0, type = diff.boss ? ((stage && stage.boss) || pick(s, pool1.length ? pool1 : pool0)) : 'general';   // 討伐は専用のボスから（予算に収まらなければ通常のボス）
      flag = placeBoss(s, type, diff.boss ? bossHp : 1); s.mission.flagId = flag.id; budget -= D(type).cost;
    } else if (diff.boss && !M.hold) {
      const type = (stage && stage.boss) || pick(s, bosses.filter(t => D(t).cost <= Math.max(9, budget * 0.8)));
      const b = placeBoss(s, type, bossHp); budget -= D(type).cost; s.bossId = b.id; enemies.push(type);
    } else if (diff.boss && M.hold) {
      const type = (stage && stage.boss) || pick(s, bosses.filter(t => D(t).cost <= Math.max(9, budget * 0.5)));
      s.waves.push({ turn: Math.max(3, Math.floor(s.mission.turns / 2)), types: [type], boss: true, hpMul: bossHp * B.bossMul(type) }); budget -= D(type).cost;
    }
    let rb = 0; // 増援イベント: 予算の 25% を 3 ターン目の増援に回す（総量は変えない）
    if (s.opts.event === 'reinforce' || s.opts.event === 'airraid') { rb = budget * 0.25; budget -= rb; }
    const counter = diff.counter && IK.COUNTER ? B.counterOf(s.opts.deck) : null; s.counter = counter ? counter.cls : null;   // 難・極: 自軍の偏りへの対策（作戦説明に出す）
    const list = compose(s, Math.max(2, budget), tend, diff.elite, counter);
    const anchors = [flag, s.bossId ? E.get(s, s.bossId) : null].filter(Boolean);   // 旗艦・ボスは最初の塊の中心に置く
    if (M.hold) {
      const first = Math.ceil(list.length * 0.4);
      if (z.groups) placeGroups(s, list.slice(0, first), z, [], g => Math.round(3 * z.turns) + g * Math.round(2 * z.turns));   // 防衛は塊も時間が来れば動き出す
      else list.slice(0, first).forEach(t => { if (!placeEnemy(s, t, 3)) s.stats.dropped++; });
      const rest = list.slice(first), turns = [2, 3, 5, 7].map(t => Math.round(t * z.turns)).filter(t => t < s.mission.turns);
      rest.forEach((t, i) => { const w = s.waves.find(x => x.turn === turns[i % turns.length] && !x.boss); if (w) w.types.push(t); else s.waves.push({ turn: turns[i % turns.length], types: [t] }); });
    } else if (z.groups) placeGroups(s, list, z, anchors, null);
    else list.forEach(t => { if (!placeEnemy(s, t, 3)) s.stats.dropped++; });
    if (s.opts.event === 'reinforce') s.waves.push({ turn: Math.round(3 * z.turns), types: compose(s, Math.max(2, rb), tend, diff.elite, counter), event: true });
    if (s.opts.event === 'airraid') s.waves.push({ turn: Math.round(3 * z.turns), types: Array.from({ length: Math.max(2, Math.min(8, Math.round(rb / D('wyvern').cost))) }, (_, i) => (diff.elite > 0.5 && i % 3 === 2 ? 'griffon' : 'wyvern')), event: true });
    s.tend = tend; s.flagUnit = flag;
    setupMission(s);
    return finish(s);
  };
  // 新しいミッションの設定（出口・司令部・輸送隊・拠点の持ち主）。敵を置いたあとで、新しいミッションのときだけ乱数を使う
  function setupMission(s) {
    const m = s.mission, reach = groundReach(s), free = p => !E.unitAt(s, p.q, p.r) && s.tiles[H.key(p.q, p.r)] !== 'water' && s.tiles[H.key(p.q, p.r)] !== 'mountain';
    if (m.type === 'escort' || m.type === 'escape') {   // 出口: 一番上の行の、本陣から陸路で行ける連続した 3 マス
      let row0 = []; for (let c = 0; c < IK.W; c++) { const p = H.fromOffset(c, 0); if (reach.has(H.key(p.q, p.r)) && s.tiles[H.key(p.q, p.r)] !== 'water') row0.push(p); }
      { const dry = row0.filter(p => s.tiles[H.key(p.q, p.r)] !== 'bridge'); if (dry.length >= 3) row0 = dry; }   // 橋のマスは出口にしない（橋を渡れない重戦車が、出口で終われなくなるため）
      let ex = [];
      if (row0.length) { const mid = Math.floor(E.rand(s) * row0.length); ex = row0.slice(Math.max(0, Math.min(row0.length - 3, mid - 1)), Math.max(0, Math.min(row0.length - 3, mid - 1)) + 3); }
      if (!ex.length) { const p = H.fromOffset(Math.floor(IK.W / 2), 0); s.tiles[H.key(p.q, p.r)] = 'plain'; ex = [p]; }
      m.exit = ex.map(p => ({ q: p.q, r: p.r })); for (const p of m.exit) { const k = H.key(p.q, p.r); if (s.tiles[k] === 'water' || s.tiles[k] === 'mountain') s.tiles[k] = 'plain'; }
      for (const p of m.exit) { const o = E.unitAt(s, p.q, p.r); if (o && o.side === 'red' && s.units.filter(x => x.side === 'red').length > 1) s.units.splice(s.units.indexOf(o), 1); }   // 出口に最初から敵が立たない（戦果には数えない。敵が 1 体だけのときは残す）
    }
    if (m.type === 'escort') {   // 輸送隊: 本陣の隣のあいているマス
      const cells = H.ring(s.hq, 1, 2).filter(p => H.inMap(p.q, p.r) && free(p)).sort((a, b) => H.dist(a, s.hq) - H.dist(b, s.hq));
      const p = cells[0] || H.ring(s.hq, 1, 4).find(q => H.inMap(q.q, q.r) && free(q));
      const c = E.spawn(s, 'convoy', p.q, p.r); m.convoyId = c.id; c.done = false;
    }
    if (m.type === 'escape') { m.need = Math.max(1, Math.ceil(s.units.filter(u => u.side === 'blue').length * 0.5)); s.escaped = 0; }
    if (m.type === 'raid') {   // 敵司令部: 上 3 行の、本陣から陸路で行けるあいているマス（砦にする）
      const cand = []; for (let row = 1; row <= 2; row++) for (let c = 1; c < IK.W - 1; c++) { const p = H.fromOffset(c, row); if (reach.has(H.key(p.q, p.r)) && free(p)) cand.push(p); }
      const p = cand.length ? cand[Math.floor(E.rand(s) * cand.length)] : H.fromOffset(Math.floor(IK.W / 2), 1);
      s.tiles[H.key(p.q, p.r)] = 'fort'; m.target = { q: p.q, r: p.r };
      for (const o of s.units.filter(u => u.side === 'red' && H.dist(u, p) === 0)) if (s.units.filter(x => x.side === 'red').length > 1) s.units.splice(s.units.indexOf(o), 1);
    }
    if (m.type === 'holdout') for (const p of m.points) p.owner = 'blue';
    if (m.type === 'rescue') {   // 孤立部隊（§9w）: 敵側（上の約 4 割の行）の、本陣から陸路で行けるあいているマス。なるべく敵の隣を避け、本陣から遠め
      const rows = Math.max(3, Math.floor(IK.H * 0.4)), reds = s.units.filter(u => u.side === 'red');
      const near = p => reds.some(u => E.cells(u).some(c => H.dist(c, p) <= 1));
      let cand = []; for (let row = 1; row < rows; row++) for (let c = 0; c < IK.W; c++) { const p = H.fromOffset(c, row); if (reach.has(H.key(p.q, p.r)) && free(p) && s.tiles[H.key(p.q, p.r)] !== 'bridge') cand.push(p); }
      const calm = cand.filter(p => !near(p)); if (calm.length) cand = calm;
      const far = cand.filter(p => H.dist(p, s.hq) >= Math.max(4, Math.round(IK.H * 0.55))); if (far.length) cand = far;
      let p = cand.length ? cand[Math.floor(E.rand(s) * cand.length)] : null;
      if (!p) { const all = []; for (let row = 1; row < IK.H; row++) for (let c = 0; c < IK.W; c++) { const q = H.fromOffset(c, row); if (reach.has(H.key(q.q, q.r)) && free(q) && H.dist(q, s.hq) >= 2) all.push(q); } p = all[0] || H.ring(s.hq, 1, 4).find(q => H.inMap(q.q, q.r) && free(q)); }   // 念のための退避（ふつうは通らない）
      const c = E.spawn(s, 'survivor', p.q, p.r); c.strand = 1; m.survId = c.id; m.d0 = H.dist(c, s.hq);
    }
  }
  // キャンペーン: 面で決めた敵・増援・旗艦・ボスをそのまま置く
  function stageEnemies(s, stage, diff) {
    const bossHp = diff.boss >= 2 ? IK.BOSS_HP_EXTREME : 1;
    if (stage.flag) { const f = placeBoss(s, stage.flag, D(stage.flag).boss ? bossHp : 1); s.mission.flagId = f.id; s.flagUnit = f; }
    if (stage.boss) { const b = placeBoss(s, stage.boss, bossHp); s.bossId = b.id; }
    const en = stage.enemies.slice(0, Math.max(1, Math.round(stage.enemies.length * (IK.STAGE_ENEMY_MUL || 1))));   // 面の敵の数の全体倍率（リストの後ろから外す）
    for (const t of en) if (!placeEnemy(s, t, 3)) s.stats.dropped++;
    for (const w of stage.waves || []) s.waves.push({ turn: w.turn, types: w.types.slice() });
    if (s.opts.event === 'reinforce') s.waves.push({ turn: 3, types: ['skel', 'skel', 'knight'], event: true });
    s.tend = { name: '固定' };
  }
  // 敵の総コスト（進行率の分母。ボス・旗艦・波を含む）と、作戦説明用の情報
  function finish(s) {
    s.stats.enemyCost = s.units.filter(u => u.side === 'red').reduce((a, u) => a + (D(u.type).cost || 1), 0) +
      s.waves.reduce((a, w) => a + w.types.reduce((b, t) => b + (D(t).cost || 1), 0), 0);
    for (const u of s.units) u.done = u.side !== s.side || !!u.strand;
    const flag = s.flagUnit;
    s.intel = { groups: (s.groups || []).length, tendency: (s.tend || { name: '固定' }).name, theme: B.THEMES[s.theme] ? B.THEMES[s.theme].name : IK.MAPS[s.theme].name, boss: !!(s.bossId || s.waves.some(w => w.boss) || (flag && D(flag.type).boss)),
      seen: s.units.filter(u => u.side === 'red').map(u => u.type).sort().slice(0, 3) };
    return s;
  }

  // 所持・上限から出撃編成を自動で作る（検査・初期編成用）
  B.autoDeck = function (s, owned, cap, slots, upgs) {
    const deck = []; let c = 0; const types = owned.slice();
    for (let g = 0; g < 80 && deck.length < slots; g++) {
      const ok = types.filter(t => c + B.unitCost(t, upgs && upgs[t]) <= cap);
      if (!ok.length) break;
      const t = ok[Math.floor(E.arand(s) * ok.length)]; deck.push({ type: t, upg: Object.assign({}, upgs && upgs[t]) }); c += B.unitCost(t, upgs && upgs[t]);
    }
    return deck;
  };
  B.randomMission = (s, diff) => pick(s, IK.missionsFor(diff || (s.opts && s.opts.diff) || 'easy'));
})(globalThis);
