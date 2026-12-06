// 戦闘の生成（DOM なし）: ランダムマップ・ミッション・敵編成・自軍の配置。engine.js の後に読む。
(function (G) {
  const IK = G.IK, H = IK.hex, E = IK.engine, B = {};
  IK.battle = B;
  const D = t => IK.UNITS[t];
  const pick = (s, arr) => arr[Math.floor(E.rand(s) * arr.length)];

  B.unitCost = (type, upg) => D(type).cost + IK.upgCost(upg);
  B.deckCost = deck => deck.reduce((a, x) => a + B.unitCost(x.type, x.upg), 0);

  // 地形テーマ: [森, 山, 水, 都市] の出現率
  B.THEMES = {
    forest:   { name: '森林', p: [0.30, 0.06, 0.04, 0.04] },
    mountain: { name: '山岳', p: [0.10, 0.22, 0.05, 0.04] },
    river:    { name: '河川', p: [0.12, 0.08, 0.00, 0.05], river: true },
    urban:    { name: '市街', p: [0.07, 0.05, 0.04, 0.16] },
    mixed:    { name: '混合', p: [0.15, 0.10, 0.07, 0.07] },
  };
  const THEME_KEYS = Object.keys(B.THEMES);

  function connected(tiles, from, goals) {
    const seen = { [H.key(from.q, from.r)]: 1 }, st = [from];
    while (st.length) {
      const p = st.pop();
      for (const n of H.neighbors(p.q, p.r)) {
        const k = H.key(n.q, n.r);
        if (H.inMap(n.q, n.r) && !seen[k] && tiles[k] !== 'water' && tiles[k] !== 'mountain') { seen[k] = 1; st.push(n); }
      }
    }
    return goals.every(g => seen[H.key(g.q, g.r)]);
  }

  // 固定マップ: 文字の配列から地形・本陣・砦を読む。砦は占領ミッションでだけ拠点になる（他では補給の砦）
  const CH = { '.': 'plain', f: 'forest', m: 'mountain', w: 'water', c: 'city', F: 'fort', H: 'plain' };
  B.fixedMap = function (id, mission) {
    const M = IK.MAPS[id], tiles = {}, points = []; let hq = null;
    M.rows.forEach((line, row) => [...line].forEach((ch, c) => {
      const p = H.fromOffset(c, row); tiles[H.key(p.q, p.r)] = CH[ch];
      if (ch === 'F' && mission === 'capture') points.push({ q: p.q, r: p.r, owner: null });
      if (ch === 'H') hq = p;
    }));
    return { tiles, hq, points, theme: id };
  };
  // 固定マップの検査（9×11、本陣 1 つ、拠点 3 つ、陸路で本陣⇔拠点⇔敵陣、配置できるマスが十分）。問題の一覧を返す
  B.validateMap = function (id) {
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

  function genMap(s, theme, mission) {
    const T = B.THEMES[theme];
    for (let tries = 0; tries < 60; tries++) {
      const tiles = {}, hqc = 2 + Math.floor(E.rand(s) * 5), hq = H.fromOffset(hqc, IK.H - 1);
      const riverRow = 4 + Math.floor(E.rand(s) * 3), fords = [Math.floor(E.rand(s) * IK.W), Math.floor(E.rand(s) * IK.W)];
      for (let row = 0; row < IK.H; row++) for (let c = 0; c < IK.W; c++) {
        const p = H.fromOffset(c, row), x = E.rand(s), nearBase = row <= 1 || row >= IK.H - 2;
        let t = 'plain', a = 0;
        for (let i = 0; i < 4; i++) { a += T.p[i]; if (x < a) { t = ['forest', 'mountain', 'water', 'city'][i]; break; } }
        if (nearBase && (t === 'mountain' || t === 'water')) t = 'forest';
        if (T.river && row === riverRow) t = fords.includes(c) ? 'plain' : 'water';
        tiles[H.key(p.q, p.r)] = t;
      }
      tiles[H.key(hq.q, hq.r)] = 'plain';
      // 都市を数か所確実に置く（自軍側に偏らせない）
      const extra = 2 + (theme === 'urban' ? 2 : 0);
      for (let i = 0; i < extra; i++) {
        const c = Math.floor(E.rand(s) * IK.W), row = 3 + Math.floor(E.rand(s) * 6), p = H.fromOffset(c, row), k = H.key(p.q, p.r);
        if (tiles[k] === 'plain' || tiles[k] === 'forest') tiles[k] = 'city';
      }
      const points = [];
      if (mission === 'capture') {
        const cols = [[1, 2], [3, 5], [6, 7]];
        for (const [a, b] of cols) {
          const c = a + Math.floor(E.rand(s) * (b - a + 1)), row = 2 + Math.floor(E.rand(s) * 5), p = H.fromOffset(c, row);
          tiles[H.key(p.q, p.r)] = 'fort'; points.push({ q: p.q, r: p.r, owner: null });
        }
      }
      const top = [0, 1, 2, 3].map(i => H.fromOffset(2 + i, 0));
      if (connected(tiles, hq, points.concat(top))) return { tiles, hq, points, theme };
    }
    // 60回失敗したら、必ずつながる平らな地図にする
    const tiles = {}, hq = H.fromOffset(4, IK.H - 1), points = [];
    for (let row = 0; row < IK.H; row++) for (let c = 0; c < IK.W; c++) { const p = H.fromOffset(c, row); tiles[H.key(p.q, p.r)] = (c + row) % 5 === 0 ? 'forest' : 'plain'; }
    if (mission === 'capture') for (const [c, row] of [[1, 4], [4, 3], [7, 4]]) { const p = H.fromOffset(c, row); tiles[H.key(p.q, p.r)] = 'fort'; points.push({ q: p.q, r: p.r, owner: null }); }
    tiles[H.key(hq.q, hq.r)] = 'plain';
    return { tiles, hq, points, theme };
  }

  // ---- 自軍の配置: 前寄りの部隊ほど前（敵側）のマスへ
  function deploy(s, deck) {
    const cands = [];
    for (let row = 7; row < IK.H; row++) for (let c = 0; c < IK.W; c++) {
      const p = H.fromOffset(c, row);
      if (p.q === s.hq.q && p.r === s.hq.r) continue;
      cands.push({ p, row, d: Math.abs(c - H.toOffset(s.hq.q, s.hq.r).c) });
    }
    cands.sort((a, b) => a.row - b.row || a.d - b.d);
    const order = deck.map((x, i) => ({ x, i })).sort((a, b) => D(b.x.type).front - D(a.x.type).front || a.i - b.i);
    for (const { x } of order) {
      const i = cands.findIndex(c => E.fits(s, x.type, c.p.q, c.p.r) && !E.unitAt(s, c.p.q, c.p.r));
      if (i < 0) { s.stats.deployDropped = (s.stats.deployDropped || 0) + 1; continue; }
      const c = cands.splice(i, 1)[0]; E.spawn(s, x.type, c.p.q, c.p.r, x.upg);
    }
  }

  // ---- 敵編成
  const BASE_W = { skel: 3, guard: 1.5, knight: 2, ranger: 1, mage: 2, healer: 1, ballista: 1.5, golem: 1, wyvern: 1.5, griffon: 1.2, dragon: 1 };
  // eliteRate: 上位が混ざる率（1=すべて上位）。0 のときは乱数を余分に使わない（既存の seed の編成が変わらない）
  function compose(s, budget, tendency, eliteRate) {
    const out = [], has = {}; let rem = budget; eliteRate = eliteRate || 0;
    if (eliteRate >= 1) rem = Math.max(rem, 3);   // 最も安い上位のコスト。予算が足りなくても敵が 0 体にならない
    const cost = t => (eliteRate >= 1 && IK.ELITE_OF[t]) ? D(IK.ELITE_OF[t]).cost : D(t).cost;
    for (let g = 0; g < 60; g++) {
      const opts = Object.keys(BASE_W).filter(t => cost(t) <= rem && !((t === 'healer' && (has.healer || 0) >= 2) || (t === 'ranger' && (has.ranger || 0) >= 3)));
      if (!opts.length) break;
      const w = t => BASE_W[t] * (tendency.w[t] !== undefined ? tendency.w[t] : 1);
      let x = E.rand(s) * opts.reduce((a, t) => a + w(t), 0), type = opts[0];
      for (const t of opts) { x -= w(t); if (x <= 0) { type = t; break; } }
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
  function placeBoss(s, type, hpMul) {
    const extra = { hpMul };
    const free = (p, terrain) => (!terrain || E.fits(s, type, p.q, p.r)) && E.cellsAt(type, p.q, p.r).every(x => H.inMap(x.q, x.r) && !E.unitAt(s, x.q, x.r));
    const order = [];
    for (const row of [2, 3, 1, 4, 0, 5, 6]) for (const c of [4, 3, 5, 2, 6, 1, 7, 0, 8]) order.push(H.fromOffset(c, row));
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
    if (stage) opts = Object.assign({}, opts, { seed: stage.seed, mission: stage.mission, diff: stage.diff, map: stage.map, event: stage.event });
    const seed = opts.seed | 0, diff = IK.DIFF[opts.diff || 'normal'], mtype = opts.mission || 'annihilate', M = IK.MISSIONS[mtype];
    const s = { seed, aseed: (seed ^ 0x5bd1e995) | 0, tiles: {}, units: [], side: 'blue', turn: 1, winner: null, reason: null, nextId: 1, log: [], waves: [],
      stats: { dead: { blue: 0, red: 0 }, deadN: { blue: 0, red: 0 }, enemyCost: 0, lost: {}, killed: {}, weakKills: 0, dropped: 0 }, flagDead: false, opts: { seed, mission: mtype, diff: opts.diff || 'normal', deck: opts.deck, theme: opts.theme || null, map: opts.map || null, stage: stage ? stage.id : null } };
    const theme = opts.theme || pick(s, THEME_KEYS);
    const map = opts.map ? B.fixedMap(opts.map, mtype) : genMap(s, theme, mtype);
    s.tiles = map.tiles; s.hq = map.hq; s.theme = opts.map ? map.theme : theme;
    const evRoll = E.rand(s), evPick = Math.floor(E.rand(s) * 3); // 乱数の消費数は opts.event の有無に関わらず同じ
    s.opts.event = opts.event !== undefined && opts.event !== null ? opts.event : (evRoll < IK.EVENT_CHANCE ? ['fog', 'storm', 'reinforce'][evPick] : 'none');
    s.mission = { type: mtype, name: M.name, turns: (stage && stage.turns) || M.turns, points: map.points, flagId: null };
    deploy(s, opts.deck);
    if (stage) { stageEnemies(s, stage, diff); return finish(s); }
    const cost = B.deckCost(opts.deck);
    let budget = cost * diff.enemy * M.enemyMul * IK.ENEMY_SCALE * (mtype === 'defense' && diff.defMul ? diff.defMul : 1);
    const tend = pick(s, IK.TENDENCY), bossHp = diff.boss >= 2 ? IK.BOSS_HP_EXTREME : 1;
    const bosses = Object.keys(IK.UNITS).filter(t => D(t).boss);
    const enemies = [];
    let flag = null;
    if (mtype === 'flagship') {
      const type = diff.boss ? pick(s, bosses.filter(t => D(t).cost <= Math.max(9, budget * 0.9))) : 'general';
      flag = placeBoss(s, type, diff.boss ? bossHp : 1); s.mission.flagId = flag.id; budget -= D(type).cost;
    } else if (diff.boss && mtype !== 'defense') {
      const type = pick(s, bosses.filter(t => D(t).cost <= Math.max(9, budget * 0.8)));
      const b = placeBoss(s, type, bossHp); budget -= D(type).cost; s.bossId = b.id; enemies.push(type);
    } else if (diff.boss && mtype === 'defense') {
      const type = pick(s, bosses.filter(t => D(t).cost <= Math.max(9, budget * 0.5)));
      s.waves.push({ turn: Math.max(3, Math.floor(M.turns / 2)), types: [type], boss: true, hpMul: bossHp }); budget -= D(type).cost;
    }
    let rb = 0; // 増援イベント: 予算の 25% を 3 ターン目の増援に回す（総量は変えない）
    if (s.opts.event === 'reinforce') { rb = budget * 0.25; budget -= rb; }
    const list = compose(s, Math.max(2, budget), tend, diff.elite);
    if (mtype === 'defense') {
      const first = Math.ceil(list.length * 0.4);
      list.slice(0, first).forEach(t => { if (!placeEnemy(s, t, 3)) s.stats.dropped++; });
      const rest = list.slice(first), turns = [2, 3, 5, 7].filter(t => t < M.turns);
      rest.forEach((t, i) => { const w = s.waves.find(x => x.turn === turns[i % turns.length] && !x.boss); if (w) w.types.push(t); else s.waves.push({ turn: turns[i % turns.length], types: [t] }); });
    } else list.forEach(t => { if (!placeEnemy(s, t, 3)) s.stats.dropped++; });
    if (s.opts.event === 'reinforce') s.waves.push({ turn: 3, types: compose(s, Math.max(2, rb), tend, diff.elite), event: true });
    s.tend = tend; s.flagUnit = flag;
    return finish(s);
  };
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
    for (const u of s.units) u.done = u.side !== s.side;
    const flag = s.flagUnit;
    s.intel = { tendency: (s.tend || { name: '固定' }).name, theme: B.THEMES[s.theme] ? B.THEMES[s.theme].name : IK.MAPS[s.theme].name, boss: !!(s.bossId || s.waves.some(w => w.boss) || (flag && D(flag.type).boss)),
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
  B.randomMission = s => pick(s, Object.keys(IK.MISSIONS));
})(globalThis);
