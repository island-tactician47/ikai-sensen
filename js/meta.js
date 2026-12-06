// 成長・保存（DOM なし）: 戦勝点、手持ち、出撃編成、強化、解禁、枠・コスト上限、トロフィー、自動セーブ、引き継ぎコード。
(function (G) {
  const IK = G.IK, M = {};
  IK.meta = M;
  const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const KEY = 'ikai.save.v1', BKEY = 'ikai.battle.v1', VERSION = 1;
  const mem = {};
  const store = {
    get(k) { try { const v = G.localStorage.getItem(k); return v === null ? (mem[k] === undefined ? null : mem[k]) : v; } catch (e) { return mem[k] === undefined ? null : mem[k]; } },
    set(k, v) { mem[k] = v; try { G.localStorage.setItem(k, v); } catch (e) { /* 保存できない環境ではメモリのみ */ } },
    del(k) { delete mem[k]; try { G.localStorage.removeItem(k); } catch (e) { /* */ } },
  };
  M.store = store;

  M.defaults = () => ({ v: VERSION, points: 0, owned: IK.START_OWNED.slice(), upg: {}, deck: IK.START_DECK.slice(), slots: IK.META.slotsStart, capLevel: 0,
    diff: 'easy', mission: 'random', map: 'random', size: 'S', trophies: {}, stats: { battles: 0, wins: 0, resigns: 0 }, settings: { sound: true, anim: true }, tutorial: false, lastOpts: null, camp: {}, ach: {}, bossKilled: {} });
  let save = null;
  function sanitize(x) {
    const d = M.defaults(); x = Object.assign(d, x && typeof x === 'object' ? x : {});
    // 旧版の工兵・衛生兵は補給部隊に統合した（所持・編成・強化を引き継ぐ。強化は大きいほうを取る）
    const OLD = { medic: 'supply', engineer: 'supply' }, remap = a => Array.isArray(a) ? a.map(t => (typeof t === 'string' && hasOwn(OLD, t)) ? OLD[t] : t) : a;
    x.owned = remap(x.owned); x.deck = remap(x.deck);
    if (x.upg && typeof x.upg === 'object' && !Array.isArray(x.upg)) for (const o in OLD) if (hasOwn(x.upg, o)) {
      const a = x.upg[o] && typeof x.upg[o] === 'object' ? x.upg[o] : {}, b = x.upg.supply && typeof x.upg.supply === 'object' ? x.upg.supply : {}, mx = {};
      for (const k in IK.UPG) mx[k] = Math.max(a[k] | 0, b[k] | 0);
      x.upg.supply = mx; delete x.upg[o];
    }
    x.owned = (Array.isArray(x.owned) ? x.owned : []).filter((t, i, a) => typeof t === 'string' && hasOwn(IK.UNITS, t) && IK.UNITS[t].side === 'blue' && a.indexOf(t) === i);
    for (const t of IK.START_OWNED) if (!x.owned.includes(t)) x.owned.push(t);
    x.slots = Math.max(IK.META.slotsStart, Math.min(IK.META.slotsMax, x.slots | 0));
    x.capLevel = Math.max(0, Math.min(IK.META.capCosts.length, x.capLevel | 0));
    const num = v => Number.isFinite(+v) ? Math.max(0, Math.floor(+v)) : 0, has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    x.points = num(x.points);
    const st = x.stats && typeof x.stats === 'object' ? x.stats : {};
    x.stats = { battles: num(st.battles), wins: num(st.wins), resigns: num(st.resigns) };
    const tro = {}, tr = x.trophies && typeof x.trophies === 'object' ? x.trophies : {};
    for (const m in IK.MISSIONS) for (const d in IK.DIFF) { const n = num(has(tr, m + ':' + d) ? tr[m + ':' + d] : 0); if (n) tro[m + ':' + d] = n; }
    x.trophies = tro;
    const se = x.settings && typeof x.settings === 'object' ? x.settings : {};
    x.settings = { sound: se.sound !== false, anim: se.anim !== false };
    x.tutorial = x.tutorial === true; x.lastOpts = null;
    const flags = (src, ids) => { const o = {}, s0 = src && typeof src === 'object' ? src : {}; for (const id of ids) if (has(s0, id) && s0[id] === true) o[id] = true; return o; };
    x.camp = flags(x.camp, IK.CAMPAIGN.map(c => c.id)); x.ach = flags(x.ach, IK.ACH.map(a => a.id));
    x.bossKilled = flags(x.bossKilled, Object.keys(IK.UNITS).filter(t => IK.UNITS[t].boss));
    for (const c of IK.CAMPAIGN) if (x.camp[c.id] && c.reward.unlock && !x.owned.includes(c.reward.unlock)) { x.owned.push(c.reward.unlock); }
    x.owned = x.owned.filter(t => !IK.UNITS[t].elite || x.owned.includes(IK.UNITS[t].elite));   // 上位は元の兵科の所有が前提（引き継ぎコードの抜け道を塞ぐ）
    const up = {};
    for (const t of x.owned) { const u = (x.upg && x.upg[t]) || {}; up[t] = {}; for (const k in IK.UPG) up[t][k] = IK.upgApplies(t, k) ? Math.max(0, Math.min(IK.UPG[k].costs.length, u[k] | 0)) : 0; }
    x.upg = up;
    x.deck = (Array.isArray(x.deck) ? x.deck : []).filter(t => x.owned.includes(t)).slice(0, x.slots);
    { const cap = IK.META.capStart + IK.META.capStep * x.capLevel; let c = 0; x.deck = x.deck.filter(t => (c += IK.UNITS[t].cost) <= cap || (c -= IK.UNITS[t].cost, false)); }   // 移行でコストが増えて上限を超えたら、入らない部隊を外す
    if (typeof x.diff !== 'string' || !has(IK.DIFF, x.diff)) x.diff = 'easy';
    if (x.mission !== 'random' && (typeof x.mission !== 'string' || !has(IK.MISSIONS, x.mission))) x.mission = 'random';
    if (x.map !== 'random' && (typeof x.map !== 'string' || !has(IK.MAPS, x.map))) x.map = 'random';
    if (typeof x.size !== 'string' || !has(IK.SIZES, x.size)) x.size = 'S';
    return x;
  }
  M.get = function () {
    if (save) return save;
    let raw = null; try { raw = JSON.parse(store.get(KEY)); } catch (e) { raw = null; }
    save = sanitize(raw); return save;
  };
  M.put = function () { store.set(KEY, JSON.stringify(save)); };
  M.reset = function () { save = sanitize(null); M.put(); store.del(BKEY); return save; };

  M.cap = () => IK.META.capStart + IK.META.capStep * M.get().capLevel;
  M.slots = () => M.get().slots;
  M.upgOf = t => M.get().upg[t] || {};
  M.unitCost = t => IK.battle.unitCost(t);
  M.deckCost = types => types.reduce((a, t) => a + M.unitCost(t), 0);
  M.validateDeck = function (types) {
    const g = M.get(), cost = M.deckCost(types), errors = [];
    if (!types.length) errors.push('編成が空です');
    if (types.length > g.slots) errors.push('出撃枠（' + g.slots + '）を超えています');
    if (cost > M.cap()) errors.push('コスト上限（' + M.cap() + '）を超えています');
    if (types.some(t => !g.owned.includes(t))) errors.push('未解禁の部隊が含まれています');
    return { ok: !errors.length, cost, cap: M.cap(), errors };
  };
  M.setDeck = function (types) { const v = M.validateDeck(types); if (!v.ok) return v; M.get().deck = types.slice(); M.put(); return v; };
  // 出撃用: [{type, upg}]
  M.deckList = () => M.get().deck.map(t => ({ type: t, upg: Object.assign({}, M.upgOf(t)) }));

  // ---- 購入
  M.upgNext = (t, k) => { const lv = M.upgOf(t)[k] || 0, c = IK.UPG[k].costs; return lv >= c.length ? null : c[lv]; };
  M.buyUpg = function (t, k) {
    const g = M.get(), c = IK.upgApplies(t, k) ? M.upgNext(t, k) : null;
    if (!g.owned.includes(t) || c === null || g.points < c) return false;
    g.points -= c; g.upg[t][k] = (g.upg[t][k] || 0) + 1; M.put(); M.checkAch(); return true;
  };
  M.unlockCost = t => IK.META.unlock[t];
  M.buyUnlock = function (t) {
    const g = M.get(), c = M.unlockCost(t);
    if (c === undefined || g.owned.includes(t) || g.points < c) return false;
    if (IK.UNITS[t].elite && !g.owned.includes(IK.UNITS[t].elite)) return false;   // 上位は元の兵科の解禁が前提
    g.points -= c; g.owned.push(t); g.upg[t] = {}; M.put(); M.checkAch(); return true;
  };
  M.slotNext = () => { const g = M.get(), i = g.slots - IK.META.slotsStart; return i >= IK.META.slotCosts.length ? null : IK.META.slotCosts[i]; };
  M.buySlot = function () { const g = M.get(), c = M.slotNext(); if (c === null || g.points < c) return false; g.points -= c; g.slots++; M.put(); M.checkAch(); return true; };
  M.capNext = () => { const g = M.get(); return g.capLevel >= IK.META.capCosts.length ? null : IK.META.capCosts[g.capLevel]; };
  M.buyCap = function () { const g = M.get(), c = M.capNext(); if (c === null || g.points < c) return false; g.points -= c; g.capLevel++; M.put(); M.checkAch(); return true; };

  // ---- 戦勝点。投了・敗北は 勝利基本点 ×1/4 ×進行率
  M.calcPoints = function (s) {
    const MI = IK.MISSIONS[s.mission.type], DF = IK.DIFF[s.opts.diff], SC = IK.POINT_SCALE === undefined ? 1 : IK.POINT_SCALE, base = MI.base * DF.mult * SC * ((IK.SIZES[s.opts.size || 'S'] || IK.SIZES.S).pts), turnsMax = s.mission.turns;
    if (s.winner === 'blue') {
      const deckCost = IK.battle.deckCost(s.opts.deck) || 1;
      const early = Math.max(0, Math.floor((turnsMax - s.turn) / 2)) * DF.mult * SC, kills = Math.floor(s.stats.dead.red / 4) * DF.mult * SC,
        lossless = Math.round(4 * Math.max(0, 1 - s.stats.dead.blue / deckCost)) * DF.mult * SC;
      const total = Math.max(1, Math.round(base + early + kills + lossless));
      return { kind: 'win', total, base, early, kills, lossless };
    }
    const prog = IK.engine.progress(s);
    return { kind: s.reason === 'resign' ? 'resign' : 'lose', total: Math.round(base * 0.25 * prog), base: base * 0.25, progress: prog };
  };
  // ---- 実績。判定は戦闘の結果反映（M.award）と購入のときだけ（観戦・リプレイでは付与しない）
  const BOSSES = () => Object.keys(IK.UNITS).filter(t => IK.UNITS[t].boss);
  const maxedType = (g, t) => Object.keys(IK.UPG).every(k => !IK.upgApplies(t, k) || ((g.upg[t] || {})[k] || 0) >= IK.UPG[k].costs.length);
  const ACH_TESTS = {
    first_win: (g, s) => g.stats.wins >= 1,
    ten_wins: g => g.stats.wins >= 10,
    inf_only: (g, s) => s && s.winner === 'blue' && s.opts.deck.length > 0 && s.opts.deck.every(x => x.type === 'inf'),
    no_heli: (g, s) => s && s.winner === 'blue' && s.opts.deck.some(x => x.type === 'heli') && !s.stats.lost.heli,
    flawless: (g, s) => s && s.winner === 'blue' && s.stats.deadN.blue === 0,
    quick: (g, s) => s && s.winner === 'blue' && s.turn <= 5,
    weak_kill: (g, s) => s && s.stats.weakKills > 0,
    boss_slayer: (g, s) => s && Object.keys(s.stats.killed).some(t => IK.UNITS[t] && IK.UNITS[t].boss),
    boss_all: g => BOSSES().every(t => g.bossKilled[t]),
    defender: (g, s) => s && s.winner === 'blue' && s.mission.type === 'defense',
    all_missions: g => Object.keys(IK.MISSIONS).every(m => Object.keys(IK.DIFF).some(d => g.trophies[m + ':' + d])),
    extreme_win: (g, s) => s && s.winner === 'blue' && s.opts.diff === 'extreme',
    collector: g => Object.keys(IK.UNITS).filter(t => IK.UNITS[t].side === 'blue' && !IK.UNITS[t].elite).every(t => g.owned.includes(t)),
    elite_first: g => g.owned.some(t => IK.UNITS[t] && IK.UNITS[t].elite),
    elite_all: g => Object.keys(IK.UNITS).filter(t => IK.UNITS[t].side === 'blue' && IK.UNITS[t].elite).every(t => g.owned.includes(t)),
    maxed: g => g.owned.some(t => maxedType(g, t)),
    full_deck: g => g.slots >= IK.META.slotsMax && g.capLevel >= IK.META.capCosts.length,
    camp_clear: g => IK.CAMPAIGN.every(c => g.camp[c.id]),
    resign: (g, s) => s && s.reason === 'resign',
  };
  // 新しく達成した実績を付与して返す（報酬の戦勝点も加える）。s は戦闘の結果（購入時は省略）
  M.checkAch = function (s) {
    const g = M.get(), out = [];
    for (const a of IK.ACH) {
      if (g.ach[a.id] || !ACH_TESTS[a.id]) continue;
      let ok = false; try { ok = !!ACH_TESTS[a.id](g, s || null); } catch (e) { ok = false; }
      if (ok) { g.ach[a.id] = true; g.points += a.reward; out.push(a); }
    }
    if (out.length) { M.put(); M.newAch = (M.newAch || []).concat(out); }
    return out;
  };
  M.takeNewAch = function () { const o = M.newAch || []; M.newAch = []; return o; };

  // ---- キャンペーン
  M.stage = id => IK.CAMPAIGN.find(c => c.id === id) || null;
  M.stageOpen = id => { const i = IK.CAMPAIGN.findIndex(c => c.id === id); return i === 0 || (i > 0 && !!M.get().camp[IK.CAMPAIGN[i - 1].id]); };
  // 面の上限に合わせて編成を後ろから外す（出撃枠・コスト上限は、自分の上限と面の上限の小さいほう）
  M.stageDeck = function (st) {
    const g = M.get(), slots = Math.min(g.slots, st.slots), cap = Math.min(M.cap(), st.cap), deck = M.deckList();
    const out = []; let c = 0;
    for (const d of deck) { const k = IK.battle.unitCost(d.type, d.upg); if (out.length >= slots || c + k > cap) break; out.push(d); c += k; } // 入らなくなったら、後ろはすべて外す
    return { deck: out, trimmed: out.length < deck.length, slots, cap };
  };

  // 戦闘の結果を保存へ反映（1 戦につき 1 回）
  M.award = function (s) {
    if (s.awarded) return s.awarded;
    const g = M.get(), p = M.calcPoints(s); g.points += p.total; g.stats.battles++;
    if (p.kind === 'win') { g.stats.wins++; const k = s.mission.type + ':' + s.opts.diff; g.trophies[k] = (g.trophies[k] || 0) + 1; }
    if (p.kind === 'resign') g.stats.resigns++;
    for (const t in s.stats.killed) if (IK.UNITS[t] && IK.UNITS[t].boss) g.bossKilled[t] = true;
    const st = s.opts.stage ? M.stage(s.opts.stage) : null;
    if (st && p.kind === 'win' && !g.camp[st.id]) { // 初回クリアだけ報酬
      g.camp[st.id] = true; g.points += st.reward.points || 0; p.stage = { first: true, points: st.reward.points || 0, unlock: null };
      if (st.reward.unlock && !g.owned.includes(st.reward.unlock)) { g.owned.push(st.reward.unlock); g.upg[st.reward.unlock] = {}; p.stage.unlock = st.reward.unlock; }
    }
    p.ach = M.checkAch(s); M.takeNewAch();
    M.put(); M.clearBattle(); s.awarded = p; return p;
  };

  // ---- 自動セーブ（戦闘の途中再開）
  M.saveBattle = function (s) { if (s && !s.winner) { s.ver = IK.VERSION; store.set(BKEY, IK.engine.serialize(s)); } };
  function validBattle(b) {
    if (!b || b.ver !== IK.VERSION || !Array.isArray(b.units) || !b.tiles || !b.mission || !b.hq || !b.opts || !Array.isArray(b.log) || !Array.isArray(b.waves) || (b.groups !== undefined && !(Array.isArray(b.groups) && b.groups.every(g => g && typeof g === 'object' && Number.isFinite(g.id))))) return false;
    const o = b.opts, evOk = typeof o.event === 'string' && hasOwn(IK.EVENTS, o.event), isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
    if (!isObj(o) || !isObj(b.stats) || !isObj(b.tiles) || !isObj(b.mission) || !isObj(b.hq) || !Array.isArray(o.deck) || !Array.isArray(b.mission.points || []) || !Object.values(b.tiles).every(t => typeof t === 'string' && hasOwn(IK.TERRAIN, t))) return false;
    if (!b.waves.every(w => isObj(w) && Array.isArray(w.types) && w.types.every(t => typeof t === 'string' && hasOwn(IK.UNITS, t)))) return false;
    if (!evOk || (o.size !== undefined && !hasOwn(IK.SIZES, o.size)) || (o.stage && !IK.CAMPAIGN.some(c => c.id === o.stage)) || (o.map && !hasOwn(IK.MAPS, o.map)) || !Number.isFinite(b.mission.turns) || !b.stats) return false;
    return b.units.every(u => isObj(u) && typeof u.type === 'string' && hasOwn(IK.UNITS, u.type) && (u.side === 'blue' || u.side === 'red') && [u.hp, u.maxhp, u.q, u.r, u.ammo, u.fuel].every(Number.isFinite)) && hasOwn(IK.MISSIONS, b.mission.type) && hasOwn(IK.DIFF, o.diff);
  }
  // 壊れた・古いセーブは捨てて null を返す
  M.loadBattle = function () {
    let b = null; try { const raw = store.get(BKEY); b = raw ? IK.engine.restore(raw) : null; if (b && !validBattle(b)) b = null; if (b) IK.battle.setSize(b.opts.size); } catch (e) { b = null; }
    if (!b && store.get(BKEY) !== null) store.del(BKEY);
    return b;
  };
  M.hasBattle = () => !!M.loadBattle();
  M.clearBattle = () => store.del(BKEY);

  // ---- 引き継ぎコード
  M.exportCode = () => btoa(unescape(encodeURIComponent(JSON.stringify(M.get()))));
  M.importCode = function (code) {
    try { const x = JSON.parse(decodeURIComponent(escape(atob(String(code).trim())))); if (!x || x.v !== VERSION) return false; save = sanitize(x); M.put(); return true; } catch (e) { return false; }
  };
})(globalThis);
