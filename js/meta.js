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
    diff: 'easy', mission: 'random', map: 'random', size: 'S', trophies: {}, kills: {}, stats: { battles: 0, wins: 0, resigns: 0 }, settings: { sound: true, anim: true, music: true, danger: false, aiSpd: 1 }, tutorial: false, lastOpts: null, camp: {}, ach: {}, bossKilled: {}, daily: { last: '', streak: 0, total: 0 }, run: null, runBest: 0, xlProg: 0, xdeck: [], presets: [null, null, null], cmd: 'none', cmdOwned: {}, hc: [], rec: { kills: 0, lost: 0, streak: 0, best: 0, perfect: 0, fast: {} }, seen: {} });
  let save = null;
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const RUN_UPG = ['hp', 'atk', 'acc', 'ammo', 'mov'];   // 索敵の強化は廃止（v0.8）
  function cleanRun(r, x) {   // 連戦の途中経過。壊れていたら捨てる
    if (!r || typeof r !== 'object' || Array.isArray(r) || !Number.isFinite(r.id) || !Number.isFinite(r.n) || !Array.isArray(r.roster)) return null;
    const roster = r.roster.filter(e => e && typeof e === 'object' && typeof e.type === 'string' && hasOwn(IK.UNITS, e.type) && IK.UNITS[e.type].side === 'blue' && !IK.UNITS[e.type].noDeck).slice(0, IK.META.slotsMax).map(e => {
      const u = {}; for (const k of RUN_UPG) u[k] = IK.upgApplies(e.type, k) ? Math.max(0, Math.min(IK.UPG[k].costs.length, ((e.upg && e.upg[k]) | 0))) : 0;
      return { type: e.type, upg: u, hp: Number.isFinite(e.hp) ? Math.max(0.05, Math.min(1, e.hp)) : null };
    });
    if (!roster.length || (r.phase !== 'battle' && r.phase !== 'fight' && r.phase !== 'reward')) return null;
    const own = (Array.isArray(r.own) ? r.own : []).filter((t, i, a) => typeof t === 'string' && hasOwn(IK.UNITS, t) && IK.UNITS[t].side === 'blue' && !IK.UNITS[t].noDeck && !IK.UNITS[t].elite && a.indexOf(t) === i);
    if (!own.length) own.push(roster[0].type);
    const b = r.bonus && typeof r.bonus === 'object' ? r.bonus : {}, cl = v => Math.max(0, Math.min(4, v | 0));
    return { id: r.id | 0, n: Math.max(1, Math.min(IK.RUN.maxStage, r.n | 0)), score: Math.max(0, Math.min(IK.RUN.maxStage, r.score | 0)), phase: r.phase, roster, own, slots: Math.max(roster.length, Math.min(IK.META.slotsMax, (r.slots | 0) || IK.META.slotsStart)),
      bonus: { hp: cl(b.hp), atk: cl(b.atk), acc: cl(b.acc) }, fallen: (Array.isArray(r.fallen) ? r.fallen : []).filter(t => typeof t === 'string' && hasOwn(IK.UNITS, t) && IK.UNITS[t].side === 'blue' && !IK.UNITS[t].noDeck).slice(-6) };
  }
  function sanitize(x) {
    const d = M.defaults(); x = Object.assign(d, x && typeof x === 'object' ? x : {});
    // v0.8: 索敵の強化を廃止した。投資済みの分を戦勝点に返す（vf で一度だけ。旧セーブには vf がない。M.get が直後に保存する）
    if (!x.vf) {
      let ref = 0; const up0 = x.upg && typeof x.upg === 'object' && !Array.isArray(x.upg) ? x.upg : {};
      if (Array.isArray(x.owned)) for (const t of x.owned.filter((t, i, a) => typeof t === 'string' && a.indexOf(t) === i)) if (hasOwn(up0, t) && up0[t] && typeof up0[t] === 'object') ref += IK.VIS_REFUND[Math.max(0, Math.min(2, up0[t].vis | 0))];
      x.refund = Math.max(0, Math.floor(+x.refund) || 0) + ref; x.points = (Number.isFinite(+x.points) ? Math.max(0, Math.floor(+x.points)) : 0) + ref; x.vf = 1;
    }
    x.refund = Math.max(0, Math.min(1e6, Math.floor(+x.refund) || 0)); x.vf = 1;
    // 旧版の工兵・衛生兵は補給部隊に統合した（所持・編成・強化を引き継ぐ。強化は大きいほうを取る）
    const OLD = { medic: 'supply', engineer: 'supply' }, remap = a => Array.isArray(a) ? a.map(t => (typeof t === 'string' && hasOwn(OLD, t)) ? OLD[t] : t) : a;
    x.owned = remap(x.owned); x.deck = remap(x.deck);
    if (x.upg && typeof x.upg === 'object' && !Array.isArray(x.upg)) for (const o in OLD) if (hasOwn(x.upg, o)) {
      const a = x.upg[o] && typeof x.upg[o] === 'object' ? x.upg[o] : {}, b = x.upg.supply && typeof x.upg.supply === 'object' ? x.upg.supply : {}, mx = {};
      for (const k in IK.UPG) mx[k] = Math.max(a[k] | 0, b[k] | 0);
      x.upg.supply = mx; delete x.upg[o];
    }
    x.owned = (Array.isArray(x.owned) ? x.owned : []).filter((t, i, a) => typeof t === 'string' && hasOwn(IK.UNITS, t) && IK.UNITS[t].side === 'blue' && !IK.UNITS[t].noDeck && a.indexOf(t) === i);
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
    x.settings = { sound: se.sound !== false, anim: se.anim !== false, music: se.music !== false, danger: se.danger === true, aiSpd: IK.AI_SPEEDS.includes(se.aiSpd) ? se.aiSpd : 1 };   // aiSpd: 敵ターンの速さ（v0.18、§9t）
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
    { const dd = x.daily && typeof x.daily === 'object' && !Array.isArray(x.daily) ? x.daily : {};   // 日替わり・連戦の保存
      x.daily = { last: typeof dd.last === 'string' && DATE_RE.test(dd.last) ? dd.last : '', streak: Math.max(0, Math.min(99999, dd.streak | 0)), total: Math.max(0, Math.min(99999, dd.total | 0)) };
      x.runBest = Math.max(0, Math.min(IK.RUN.maxStage, x.runBest | 0)); x.run = cleanRun(x.run, x); }
    x.cmdOwned = flags(x.cmdOwned, Object.keys(IK.COMMANDERS)); x.cmd = typeof x.cmd === 'string' && has(x.cmdOwned, x.cmd) ? x.cmd : 'none';
    x.hc = (Array.isArray(x.hc) ? x.hc : []).filter((k, i, a) => typeof k === 'string' && has(IK.HANDICAPS, k) && a.indexOf(k) === i).sort();
    { const rc = x.rec && typeof x.rec === 'object' && !Array.isArray(x.rec) ? x.rec : {}, cl = v => Math.max(0, Math.min(1e9, Math.floor(+v) || 0)), fa = rc.fast && typeof rc.fast === 'object' && !Array.isArray(rc.fast) ? rc.fast : {}, fast = {};
      for (const m in IK.MISSIONS) if (has(fa, m)) { const n = cl(fa[m]); if (n >= 1 && n <= 999) fast[m] = n; }
      x.rec = { kills: cl(rc.kills), lost: cl(rc.lost), streak: cl(rc.streak), best: cl(rc.best), perfect: cl(rc.perfect), fast }; x.rec.best = Math.max(x.rec.best, x.rec.streak); }
    x.seen = flags(x.seen, Object.keys(IK.UNITS).filter(t => IK.UNITS[t].side === 'red'));
    { const kk = x.kills && typeof x.kills === 'object' && !Array.isArray(x.kills) ? x.kills : {}, o = {};   // 敵の種類ごとの撃破数（この版から数える）
      for (const t of Object.keys(IK.UNITS).filter(t => IK.UNITS[t].side === 'red')) if (has(kk, t)) { const n = Math.max(0, Math.min(1e9, Math.floor(+kk[t]) || 0)); if (n) o[t] = n; }
      x.kills = o; }
    if (typeof x.diff !== 'string' || !has(IK.DIFF, x.diff)) x.diff = 'easy';
    if (x.mission !== 'random' && (typeof x.mission !== 'string' || !has(IK.MISSIONS, x.mission))) x.mission = 'random';
    if (x.map !== 'random' && (typeof x.map !== 'string' || !has(IK.MAPS, x.map))) x.map = 'random';
    if (typeof x.size !== 'string' || !has(IK.SIZES, x.size)) x.size = 'S';
    x.xlProg = Math.min(IK.META.xlNeed * 4, num(x.xlProg));
    if (x.size === 'XL' && x.xlProg < IK.META.xlNeed) x.size = 'L';   // 極大は解禁してから
    { const xd = (Array.isArray(x.xdeck) ? x.xdeck : []).filter(t => typeof t === 'string' && x.owned.includes(t)).slice(0, IK.META.xlSlots); let cc = 0; x.xdeck = xd.filter(t => (cc += IK.battle.unitCost(t)) <= IK.META.xlCap); }   // 増援枠: 持っている部隊だけ・枠とコストの上限内
    // 保存した編成（v0.21.3）: 3 つまで。それぞれ「持っている連合の部隊の種類」の並び（なければ null）。枠の数まで
    { const src = Array.isArray(x.presets) ? x.presets : []; x.presets = [0, 1, 2].map(i => { const a = src[i]; if (!Array.isArray(a)) return null; const t = a.filter(k => typeof k === 'string' && has(IK.UNITS, k) && IK.UNITS[k].side === 'blue' && !IK.UNITS[k].noDeck && x.owned.includes(k)).slice(0, IK.META.slotsMax); return t.length ? t : null; }); }
    return x;
  }
  M.get = function () {
    if (save) return save;
    let raw = null; try { raw = JSON.parse(store.get(KEY)); } catch (e) { raw = null; }
    save = sanitize(raw); if (raw && typeof raw === 'object' && !raw.vf) M.put(); return save;   // 返金などの移行は、すぐ保存して二重に返さない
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
  // ---- 極大マップ: 解禁（大マップの勝利で貯める）と増援枠（極大のときだけ、通常の編成に足して出撃する）
  M.xlOpen = () => M.get().xlProg >= IK.META.xlNeed;
  M.validateXDeck = function (types) { const g = M.get(), cost = M.deckCost(types), errors = []; if (types.length > IK.META.xlSlots) errors.push('増援枠（' + IK.META.xlSlots + '）を超えています'); if (cost > IK.META.xlCap) errors.push('増援のコスト上限（' + IK.META.xlCap + '）を超えています'); if (types.some(t => !g.owned.includes(t))) errors.push('未解禁の部隊が含まれています'); return { ok: !errors.length, cost, cap: IK.META.xlCap, errors }; };
  M.setXDeck = function (types) { const v = M.validateXDeck(types); if (!v.ok) return v; M.get().xdeck = types.slice(); M.put(); return v; };
  M.deckFor = size => M.deckList().concat(size === 'XL' ? M.get().xdeck.map(t => ({ type: t, upg: Object.assign({}, M.upgOf(t)) })) : []);
  M.setDeck = function (types) { const v = M.validateDeck(types); if (!v.ok) return v; M.get().deck = types.slice(); M.put(); return v; };
  // ---- 保存した編成（3 つ）。保存は今の編成の種類の並びだけ（強化は部隊の種類ごとなので、呼び出すと今の強化が効く）
  // 呼び出しは 1 回で済ませる：今の枠・コスト上限・所持に合わなくなっていたら、後ろから入らない部隊を外す（M.fitDeck。外した部隊は dropped に返す）
  M.fitDeck = function (types) {
    const g = M.get(), cap = M.cap(), out = [], dropped = []; let c = 0;
    for (const t of types) { const k = M.unitCost(t); if (g.owned.includes(t) && out.length < g.slots && c + k <= cap) { out.push(t); c += k; } else dropped.push(t); }
    return { deck: out, dropped };
  };
  M.savePreset = function (i) {
    const g = M.get(); i = i | 0; if (i < 0 || i > 2 || !g.deck.length) return false;
    g.presets[i] = g.deck.slice(0, IK.META.slotsMax); M.put(); return true;
  };
  M.loadPreset = function (i) {
    const g = M.get(); i = i | 0; if (i < 0 || i > 2 || !g.presets[i]) return { ok: false, dropped: [] };
    const f = M.fitDeck(g.presets[i]); if (!f.deck.length) return { ok: false, dropped: f.dropped };
    const v = M.setDeck(f.deck); return { ok: v.ok, dropped: f.dropped, deck: f.deck };
  };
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
  M.buyCmd = function (id) {
    const g = M.get(), c = IK.COMMANDERS[id]; if (!c || g.cmdOwned[id] || g.points < c.price) return false;
    g.points -= c.price; g.cmdOwned[id] = true; g.cmd = id; M.put(); return true;
  };
  M.setCmd = function (id) { const g = M.get(); if (id !== 'none' && !g.cmdOwned[id]) return false; g.cmd = id; M.put(); return true; };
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
      // 短すぎる決着（目標へ 1〜2 ターンで届く面）で、同じ面を何度も回して稼げないようにする: 早期決着の加点は「基準ターン」までで止め、それより早い勝ちは戦勝点が減る（基準ターンなら満額）
      const par = Math.max(3, Math.round(turnsMax * IK.PAR_FRAC)), tt = Math.max(s.turn, par), quick = Math.min(1, Math.max(IK.QUICK_MIN, s.turn / par));
      const early = Math.max(0, Math.floor((turnsMax - tt) / 2)) * DF.mult * SC, kills = Math.floor(s.stats.dead.red / 4) * DF.mult * SC,
        lossless = Math.round(4 * Math.max(0, 1 - s.stats.dead.blue / deckCost)) * DF.mult * SC;
      const total = Math.max(1, Math.round((base + early + kills + lossless) * quick));
      return { kind: 'win', total, base, early, kills, lossless, quick: quick < 1 ? { f: quick, par, turn: s.turn } : null };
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
    all_missions: g => Object.keys(IK.MISSIONS).filter(m => !IK.MISSIONS[m].minBoss && !IK.MISSIONS[m].extra).every(m => Object.keys(IK.DIFF).some(d => g.trophies[m + ':' + d])),
    extreme_win: (g, s) => s && s.winner === 'blue' && s.opts.diff === 'extreme',
    collector: g => IK.blueTypes().filter(t => !IK.UNITS[t].elite).every(t => g.owned.includes(t)),
    elite_first: g => g.owned.some(t => IK.UNITS[t] && IK.UNITS[t].elite),
    elite_all: g => IK.blueTypes().filter(t => IK.UNITS[t].elite).every(t => g.owned.includes(t)),
    maxed: g => g.owned.some(t => maxedType(g, t)),
    full_deck: g => g.slots >= IK.META.slotsMax && g.capLevel >= IK.META.capCosts.length,
    camp_clear: g => IK.CAMPAIGN.slice(0, 12).every(c => g.camp[c.id]),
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
  M.takeRefund = function () { const g = M.get(), r = g.refund | 0; if (r) { g.refund = 0; M.put(); } return r; };   // 索敵強化の廃止で返した戦勝点（ホームで一度だけ知らせる）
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
    const g = M.get(), p = M.calcPoints(s);
    if (s.opts.run || s.opts.daily) { p.normalTotal = p.total; p.total = 0; }   // 連戦・日替わりでは、1戦ごとの通常の戦勝点は出ない（連戦は終了時に、日替わりは 1 日 1 回）
    if (s.opts.daily && p.kind === 'win' && s.opts.daily === M.today() && s.opts.daily > g.daily.last) {   // 今日の分だけ（古い日付で巻き戻して二重取りできない）
      const streak = g.daily.last === M.prevDate(s.opts.daily) ? g.daily.streak + 1 : 1, pts = IK.DAILY.base + IK.DAILY.streakStep * Math.min(IK.DAILY.streakMax, streak - 1);
      g.daily = { last: s.opts.daily, streak, total: g.daily.total + 1 }; p.total = pts; p.daily = { points: pts, streak };
    }
    if (p.kind === 'win' && !s.opts.stage && !s.opts.run && !s.opts.daily && s.opts.hc) {   // 縛りの戦勝点（効くものだけ）
      const bound = s.opts.hc.filter(k => (k !== 'ammo' || s.opts.deck.some(e => IK.UNITS[e.type] && IK.UNITS[e.type].ammo < 99)) && (k !== 'turns' || !IK.MISSIONS[s.mission.type].hold)).length;   // 短期決戦は防衛系では効かない
      if (bound) { const t0 = p.total; p.total = Math.round(p.total * (1 + IK.HC_BONUS * bound)); p.hc = { n: bound, bonus: p.total - t0 }; }
    }
    { const cs = s.opts.stage ? M.stage(s.opts.stage) : null;   // クリア済みの面を再び勝っても、戦勝点は割り引かれる（同じ面を何度も回して稼がない）
      if (p.kind === 'win' && cs && g.camp[cs.id]) { const t0 = p.total; p.total = Math.max(1, Math.round(p.total * IK.CAMP_REPLAY)); p.replay = { f: IK.CAMP_REPLAY, from: t0 }; } }
    g.points += p.total; g.stats.battles++;
    { const rc = g.rec, win = p.kind === 'win';   // 戦績（1 戦 1 回。観戦・リプレイでは増えない）
      rc.kills += s.stats.deadN.red; rc.lost += s.stats.deadN.blue;
      if (win) { rc.streak++; rc.best = Math.max(rc.best, rc.streak); if (!s.stats.deadN.blue) rc.perfect++; const f = rc.fast[s.mission.type]; if (!f || s.turn < f) rc.fast[s.mission.type] = Math.max(1, s.turn); } else rc.streak = 0;
      for (const t in s.stats.killed) if (IK.UNITS[t] && IK.UNITS[t].side === 'red') g.kills[t] = Math.min(1e9, (g.kills[t] || 0) + s.stats.killed[t]);   // 図鑑の撃破数（召喚された敵は数えない）
      for (const u of s.units) if (u.side === 'red' && !u.dorm) g.seen[u.type] = true;   // 待機中で一度も出会っていない敵は載らない
       for (const t in s.stats.killed) if (IK.UNITS[t] && IK.UNITS[t].side === 'red') g.seen[t] = true; }
    if (p.kind === 'win' && s.opts.size === 'L' && !s.opts.run && !s.opts.daily) { const was = M.xlOpen(), add = IK.META.xlPts[s.opts.diff] || 1; g.xlProg = Math.min(IK.META.xlNeed * 4, g.xlProg + add); p.xl = { add, total: g.xlProg, need: IK.META.xlNeed, opened: !was && M.xlOpen() }; }   // 大マップの勝利を数える（キャンペーンの大の面も含む）
    if (p.kind === 'win') { g.stats.wins++; const k = s.mission.type + ':' + s.opts.diff; g.trophies[k] = (g.trophies[k] || 0) + 1; }
    if (p.kind === 'resign') g.stats.resigns++;
    for (const t in s.stats.killed) if (IK.UNITS[t] && IK.UNITS[t].boss) g.bossKilled[t] = true;
    const st = s.opts.stage ? M.stage(s.opts.stage) : null;
    if (st && p.kind === 'win' && !g.camp[st.id]) { // 初回クリアだけ報酬
      g.camp[st.id] = true; g.points += st.reward.points || 0; p.stage = { first: true, points: st.reward.points || 0, unlock: null };
      if (st.reward.unlock && !g.owned.includes(st.reward.unlock)) { g.owned.push(st.reward.unlock); g.upg[st.reward.unlock] = {}; p.stage.unlock = st.reward.unlock; }
    }
    if (s.opts.run && g.run && g.run.id === s.opts.runId && g.run.n === (s.opts.runN | 0) && g.run.phase === 'fight') M.runAfter(s, g, p);
    p.ach = M.checkAch(s); M.takeNewAch();
    M.put(); M.clearBattle(); s.awarded = p; return p;
  };

  // ---- 日替わりチャレンジ
  const hash = str => { let h = 2166136261; for (const ch of String(str)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
  const lcg = seed => { let x = seed >>> 0; return () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; }; };
  const pad = n => String(n).padStart(2, '0');
  M.today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  M.prevDate = date => { const [y, m, d] = String(date).split('-').map(Number), t = new Date(y, m - 1, d - 1); return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()); };
  // 日付から決まる条件。全員同じ（強化なし・同じ編成・同じシード）
  M.dailyDef = function (date) {
    const rnd = lcg(hash('ikai-daily-' + date)), ms = IK.missionsFor('normal'), mission = ms[Math.floor(rnd() * ms.length)];   // 日替わりは普通なのでボス討伐は出ない
    const evs = ['none', 'none', 'fog', 'storm', 'reinforce', 'night', 'rain', 'supply', 'airraid', 'collapse'], event = evs[Math.floor(rnd() * evs.length)], size = rnd() < 0.25 ? 'M' : 'S';
    const pool = IK.blueTypes().filter(t => !IK.UNITS[t].elite), deck = []; let cost = 0;
    for (let guard = 0; guard < 60 && deck.length < IK.DAILY.maxUnits; guard++) {
      const t = pool[Math.floor(rnd() * pool.length)], c = IK.UNITS[t].cost;
      if (cost + c <= IK.DAILY.cap) { deck.push({ type: t, upg: {} }); cost += c; }
    }
    if (!deck.length) deck.push({ type: 'inf', upg: {} });
    return { date, seed: hash('ikai-seed-' + date) % 1000000, mission, diff: 'normal', size, event, deck, cost };
  };
  M.dailyOpts = date => { const d = M.dailyDef(date); return { seed: d.seed, mission: d.mission, diff: d.diff, size: d.size, event: d.event, deck: d.deck, daily: date }; };

  // ---- 連戦モード
  M.runUpg = (r, e) => { const u = Object.assign({}, e.upg); for (const k of ['hp', 'atk', 'acc']) u[k] = (u[k] || 0) + r.bonus[k]; return u; };
  M.runOpts = function () {
    const r = M.get().run; if (!r) return null;
    const rnd = lcg(hash('ikai-run-' + r.id + ':' + r.n)), diff = IK.RUN.diffs[Math.min(r.n - 1, IK.RUN.diffs.length - 1)], ms = IK.missionsFor(diff);
    return { seed: hash('ikai-runseed-' + r.id + ':' + r.n) % 1000000, mission: ms[Math.floor(rnd() * ms.length)], diff,
      size: r.n > 3 && r.n % 2 === 0 ? 'M' : 'S', deck: r.roster.map(e => ({ type: e.type, upg: M.runUpg(r, e), hp: e.hp })), run: true, runN: r.n, runId: r.id };
  };
  M.runStart = function () {
    const g = M.get(); if (g.run || !M.validateDeck(g.deck).ok) return false;
    g.run = { id: Math.floor(Math.random() * 1e9), n: 1, score: 0, phase: 'battle', own: g.owned.filter(t => !IK.UNITS[t].elite), slots: g.slots, roster: g.deck.map(t => ({ type: t, upg: Object.assign({}, M.upgOf(t)), hp: null })), bonus: { hp: 0, atk: 0, acc: 0 }, fallen: [] };
    { const b = M.loadBattle(); if (b && b.opts.run === true) M.clearBattle(); }   // 古い連戦の保存戦闘だけ消す
    M.put(); return true;
  };
  M.runPoints = score => Math.round((IK.RUN.ptsA * score + IK.RUN.ptsB * score * score) * IK.POINT_SCALE * 2);
  function runEnd(g, extra) { const r = g.run, pts = M.runPoints(r.score); g.points += pts; g.runBest = Math.max(g.runBest, r.score); g.run = null; return Object.assign({ over: true, score: r.score, points: pts }, extra || {}); }
  // 戦闘の結果を連戦に反映（M.award から 1 戦につき 1 回）
  M.runAfter = function (s, g, p) {
    const r = g.run;
    if (p.kind !== 'win') { const o = runEnd(g); p.run = o; p.total = o.points; return; }
    const by = new Map(); for (const u of s.units) if (u.side === 'blue' && u.rid !== undefined) by.set(u.rid, u);
    const esc = s.escapedRid || [], next = [], fallen = r.fallen.slice();
    r.roster.forEach((e, i) => {
      const u = by.get(i);
      if (u) next.push({ type: e.type, upg: e.upg, hp: Math.min(1, u.hp / u.maxhp + IK.RUN.heal) });
      else if (esc.includes(i)) next.push({ type: e.type, upg: e.upg, hp: Math.min(1, ((s.escapedHp && s.escapedHp[i]) || 1) + IK.RUN.heal) });
      else fallen.push(e.type);
    });
    r.roster = next; r.fallen = fallen.slice(-6); r.score++;
    if (!r.roster.length || r.score >= IK.RUN.maxStage) { const o = runEnd(g, { cleared: r.score >= IK.RUN.maxStage }); p.run = o; p.total = o.points; return; }
    r.phase = 'reward'; p.run = { over: false, score: r.score };
  };
  M.runQuit = function () { const g = M.get(); if (!g.run) return null; const o = runEnd(g), b = M.loadBattle(); if (b && b.opts.run === true) M.clearBattle(); M.put(); return o; };   // 連戦の保存戦闘だけ消す（通常戦の保存は残す）
  // 出撃した戦闘（phase 'fight'）。同じ連戦・同じ戦闘数の保存戦闘が残っていれば再開できる。残っていなければ捨てた扱い（敗北）
  M.runBegin = function (s) { const g = M.get(), r = g.run; if (r && r.id === s.opts.runId && r.n === s.opts.runN && r.phase === 'battle') { r.phase = 'fight'; M.put(); } };
  M.runFightLive = function () { const r = M.get().run, b = r && r.phase === 'fight' ? M.loadBattle() : null; return !!(b && b.opts.run === true && b.opts.runId === r.id && b.opts.runN === r.n); };
  M.runAbandon = function () { const g = M.get(); if (!g.run || g.run.phase !== 'fight' || M.runFightLive()) return null; const o = runEnd(g, { abandoned: true }); M.put(); return o; };
  // 報酬の 3 択（連戦の ID と戦闘数から決まる。読み込み直しても同じ）
  M.runChoices = function () {
    const g = M.get(), r = g.run; if (!r || r.phase !== 'reward') return [];
    const rnd = lcg(hash('ikai-reward-' + r.id + ':' + r.n)), room = r.roster.length < r.slots, pool = ['heal'];   // 候補は連戦の開始時の所持・枠（購入で引き直せない）
    for (const k of ['hp', 'atk', 'acc']) if (r.bonus[k] < 4) pool.push(k);
    if (room) pool.push('recruit', 'recruit'); if (room && r.fallen.length) pool.push('revive');
    const out = [];
    while (out.length < 3 && pool.length) { const k = pool.splice(Math.floor(rnd() * pool.length), 1)[0]; if (out.some(c => c.k === k)) continue; out.push({ k }); }
    const own = r.own;
    for (const c of out) { if (c.k === 'recruit') c.type = own[Math.floor(rnd() * own.length)]; if (c.k === 'revive') c.type = r.fallen[r.fallen.length - 1]; }
    return out;
  };
  M.runPick = function (i) {
    const g = M.get(), r = g.run, cs = M.runChoices(), c = cs[i | 0]; if (!r || !c) return false;
    if (c.k === 'heal') r.roster.forEach(e => { e.hp = 1; });
    else if (c.k === 'recruit') r.roster.push({ type: c.type, upg: Object.assign({}, M.upgOf(c.type)), hp: 1 });
    else if (c.k === 'revive') { r.fallen.pop(); r.roster.push({ type: c.type, upg: Object.assign({}, M.upgOf(c.type)), hp: 0.6 }); }
    else r.bonus[c.k]++;
    r.n++; r.phase = 'battle'; M.put(); return true;
  };

  // ---- 自動セーブ（戦闘の途中再開）
  M.saveBattle = function (s) { if (s && !s.winner) { s.ver = IK.VERSION; store.set(BKEY, IK.engine.serialize(s)); } };
  function validBattle(b) {
    if (!b || b.ver !== IK.VERSION || !Array.isArray(b.units) || !b.tiles || !b.mission || !b.hq || !b.opts || !Array.isArray(b.log) || !Array.isArray(b.waves) || (b.groups !== undefined && !(Array.isArray(b.groups) && b.groups.every(g => g && typeof g === 'object' && Number.isFinite(g.id))))) return false;
    const o = b.opts, evOk = typeof o.event === 'string' && hasOwn(IK.EVENTS, o.event), isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
    if (!isObj(o) || !isObj(b.stats) || !isObj(b.tiles) || !isObj(b.mission) || !isObj(b.hq) || !Array.isArray(o.deck) || !Array.isArray(b.mission.points || []) || !Object.values(b.tiles).every(t => typeof t === 'string' && hasOwn(IK.TERRAIN, t))) return false;
    if (!b.waves.every(w => isObj(w) && Array.isArray(w.types) && w.types.every(t => typeof t === 'string' && hasOwn(IK.UNITS, t)))) return false;
    const mm = b.mission, cellOk = c => isObj(c) && Number.isFinite(c.q) && Number.isFinite(c.r);   // 新しいミッションの追加項目
    if (((mm.type === 'capture' || mm.type === 'holdout') && !(Array.isArray(mm.points) && mm.points.length && mm.points.every(cellOk))) ||
      ((mm.type === 'escort' || mm.type === 'escape') && !(Array.isArray(mm.exit) && mm.exit.length && mm.exit.every(cellOk))) || (mm.type === 'raid' && !cellOk(mm.target)) || (mm.type === 'escape' && !Number.isFinite(mm.need)) || (mm.type === 'escort' && !Number.isFinite(mm.convoyId)) || (mm.type === 'rescue' && !Number.isFinite(mm.survId))) return false;
    if ((o.cmd !== undefined && !(typeof o.cmd === 'string' && hasOwn(IK.COMMANDERS, o.cmd))) || (o.hc !== undefined && !(Array.isArray(o.hc) && o.hc.every(k => typeof k === 'string' && hasOwn(IK.HANDICAPS, k)))) || (o.persona !== undefined && !Number.isFinite(o.persona)) || (o.run !== undefined && o.run !== true) || (o.run === true && !(Number.isFinite(o.runN) && Number.isFinite(o.runId))) || (o.daily !== undefined && !(typeof o.daily === 'string' && DATE_RE.test(o.daily)))) return false;
    if (!evOk || (o.size !== undefined && !hasOwn(IK.SIZES, o.size)) || (o.stage && !IK.CAMPAIGN.some(c => c.id === o.stage)) || (o.map && !hasOwn(IK.MAPS, o.map)) || !Number.isFinite(b.mission.turns) || !b.stats) return false;
    return b.units.every(u => isObj(u) && typeof u.type === 'string' && hasOwn(IK.UNITS, u.type) && (u.side === 'blue' || u.side === 'red') && [u.hp, u.maxhp, u.q, u.r, u.ammo, u.fuel].every(Number.isFinite) && (u.abil === undefined || Number.isFinite(u.abil)) && (u.cd === undefined || Number.isFinite(u.cd)) && (u.buf === undefined || u.buf === null || (isObj(u.buf) && Object.keys(u.buf).every(k => k === 'kind' ? (u.buf.kind === 'att' || u.buf.kind === 'def') : Number.isFinite(u.buf[k]))))) && hasOwn(IK.MISSIONS, b.mission.type) && hasOwn(IK.DIFF, o.diff);
  }
  // 壊れた・古いセーブは捨てて null を返す
  M.loadBattle = function () {
    let b = null, old = null; try { const raw = store.get(BKEY); b = raw ? IK.engine.restore(raw) : null; old = b; if (b && !validBattle(b)) b = null; if (b) IK.battle.setSize(b.opts.size); } catch (e) { b = null; }
    if (!b && store.get(BKEY) !== null) {
      // 版が古いだけで捨てる連戦の戦闘は、放棄（敗北扱い）にせず、戦闘前に戻す（プレイヤーが捨てたのではないので）
      const r = M.get().run;
      if (old && old.ver !== IK.VERSION && r && r.phase === 'fight' && old.opts && old.opts.run === true && old.opts.runId === r.id && old.opts.runN === r.n) { r.phase = 'battle'; M.put(); }
      store.del(BKEY);
    }
    return b;
  };
  M.hasBattle = () => !!M.loadBattle();
  M.clearBattle = () => { store.del(BKEY); store.del(SKEY); };
  // 見失った敵の記録（ui.js の lastSeen）も戦闘の保存と一緒に残す（v0.19.1、§9r）。戦闘の状態とは別の場所に置き、リプレイ・AI には入れない
  const SKEY = 'ikai.seen.v1';
  const seenTag = s => [s.opts.seed, s.opts.mission, s.opts.map || '', s.opts.size || 'S', s.opts.stage || '', s.opts.daily || '', s.opts.runId || '', s.opts.runN || '', s.opts.diff || ''].join('|');
  M.saveSeen = function (s, memo) {
    if (!s || s.winner || !memo) return; const m = {};
    for (const id of Object.keys(memo)) { const g = memo[id]; if (g) m[id] = { side: g.side, type: g.type, q: g.q, r: g.r, turn: g.turn }; }
    store.set(SKEY, JSON.stringify({ tag: seenTag(s), memo: m }));
  };
  M.loadSeen = function (s) {
    const out = {};
    try {
      const x = JSON.parse(store.get(SKEY) || 'null');
      if (!x || x.tag !== seenTag(s) || !x.memo || typeof x.memo !== 'object') return out;
      for (const id of Object.keys(x.memo)) {
        const g = x.memo[id];
        if (!/^\d+$/.test(id) || !g || (g.side !== 'red' && g.side !== 'blue') || typeof g.type !== 'string' || !hasOwn(IK.UNITS, g.type) || ![g.q, g.r, g.turn].every(Number.isFinite) || g.turn > s.turn || !IK.hex.inMap(g.q, g.r)) continue;
        out[id] = { side: g.side, type: g.type, q: g.q, r: g.r, turn: g.turn };
      }
    } catch (e) { /* 壊れた記録は捨てる */ }
    return out;
  };

  // ---- 引き継ぎコード
  M.exportCode = () => btoa(unescape(encodeURIComponent(JSON.stringify(M.get()))));
  M.importCode = function (code) {
    try { const x = JSON.parse(decodeURIComponent(escape(atob(String(code).trim())))); if (!x || x.v !== VERSION) return false; save = sanitize(x); M.put(); return true; } catch (e) { return false; }
  };
})(globalThis);
