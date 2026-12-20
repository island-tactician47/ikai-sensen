// シミュレーション・コア（DOM なし）。移動・攻撃・反撃・補給・ミッション判定。戦闘の生成は battle.js。
// 乱数: E.rand は戦闘（命中・召喚）と生成専用。AI の評価は E.arand（別系統）を使う → 行動ログだけでリプレイできる。
(function (G) {
  const IK = G.IK, H = IK.hex, E = {};
  IK.engine = E;
  const D = u => IK.UNITS[u.type];

  function mul32(seed) {
    let t = (seed + 0x6D2B79F5) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return { seed: (seed + 0x6D2B79F5) | 0, v: ((t ^ (t >>> 14)) >>> 0) / 4294967296 };
  }
  E.rand = function (s) { const r = mul32(s.seed); s.seed = r.seed; return r.v; };
  E.arand = function (s) { const r = mul32(s.aseed = s.aseed === undefined ? 12345 : s.aseed); s.aseed = r.seed; return r.v; };

  // ---- 占有マス（ボスは複数マス）
  E.def = D;
  E.cellsAt = (type, q, r) => (IK.UNITS[type].cells || [[0, 0]]).map(c => ({ q: q + c[0], r: r + c[1] }));
  E.cells = u => E.cellsAt(u.type, u.q, u.r);
  E.big = u => !!D(u).cells;
  // a が pos にいると仮定したときの a の占有マスと u の占有マスの最短距離
  E.unitDist = function (a, pos, u) {
    let m = 99; const ac = E.cellsAt(a.type, pos.q, pos.r), uc = E.cells(u);
    for (const x of ac) for (const y of uc) { const d = H.dist(x, y); if (d < m) m = d; }
    return m;
  };
  E.ptDist = function (u, p) { let m = 99; for (const x of E.cells(u)) { const d = H.dist(x, p); if (d < m) m = d; } return m; };

  E.terrainAt = (s, q, r) => s.tiles[H.key(q, r)];
  E.unitAt = function (s, q, r) {
    for (const u of s.units) {
      if (u.q === q && u.r === r) return u;
      const cs = D(u).cells;
      if (cs) for (const c of cs) if (u.q + c[0] === q && u.r + c[1] === r) return u;
    }
    return null;
  };
  E.get = (s, id) => s.units.find(u => u.id === id) || null;
  E.phase2 = u => !!(D(u).phase2 && u.hp <= u.maxhp / 2);
  // 戦場イベントの補正はここに集約する（予想・実際・AI がすべて同じ値を使う）
  const evOf = s => (s.opts && s.opts.event) || 'none';
  E.movOf = (s, u) => u.strand ? 0 : Math.max(D(u).mov > 0 ? 1 : 0, u.mov + (E.phase2(u) ? D(u).phase2.mov : 0) - (evOf(s) === 'storm' && D(u).fly ? 1 : 0) - (evOf(s) === 'rain' && !D(u).fly ? 1 : 0) + (!D(u).fly ? ((cmdOf(s, u) || {}).mov || 0) : 0));
  const cmdOf = (s, u) => (u.side === 'blue' && s.opts && s.opts.cmd && IK.COMMANDERS[s.opts.cmd]) || null;   // 指揮官（自軍だけ）
  // 観測射撃: 同じ側の観測役（spotter）の視界に標的がいるか。標的が分かるときだけ（表示用の標的なしの呼び出しでは数えない）
  E.spotted = (s, w, a, t) => {
    if (!w.spot || !t || E.jammed(s, a)) return false;   // ジャミングの中の部隊は観測射撃の恩恵を受けない
    for (const o of s.units) if (o !== a && o.side === a.side && o.hp > 0 && D(o).spotter && E.unitDist(o, o.from || o, t) <= E.visOf(s, o)) return true;   // 視界と同じく、確定前の移動は元の位置で数える（動いて覗いて取り消す、をさせない）
    return false;
  };
  E.evadeOf = t => { const d = D(t); return d.fly ? (d.evade !== undefined ? d.evade : IK.AIR_EVADE) : 0; };   // 飛行の回避
  E.accOf = (s, w, a, t) => (t && w.antiAir && D(t).fly) ? 1 : Math.min(IK.ACC_MAX, (w.acc + (E.spotted(s, w, a, t) ? IK.SPOT_ACC : 0) + (a.accAdd || 0) + ((cmdOf(s, a) || {}).acc || 0) + ((a.buf && a.buf.acc) || 0)) * (evOf(s) === 'storm' && D(a).fly ? IK.STORM_ACC : 1) * (evOf(s) === 'rain' ? IK.RAIN_ACC : 1) * (t && t.buf && t.buf.evade ? 1 - t.buf.evade : 1) * (t ? 1 - E.evadeOf(t) : 1));
  E.headsMul = u => { const d = D(u); return d.heads ? Math.max(1 / d.heads, u.heads / d.heads) : 1; };

  function passable(type, terr) {
    const u = IK.UNITS[type];
    if (u.fly) return true;
    if (terr === 'water') return false;
    if (terr === 'mountain' && u.noTank) return false;
    if (terr === 'bridge' && u.noBridge) return false;
    return true;
  }
  E.passable = passable;
  // 相性の対象の車両（輸送隊は除く。護衛の勝率を動かさない）
  const isVeh = d => d.kind === 'veh' && !d.convoy;
  const stepCost = (type, terr) => { const d = IK.UNITS[type]; if (d.fly) return 1; const c = IK.TERRAIN[terr].cost; return IK.MATCHUP && isVeh(d) && terr === 'forest' ? Math.min(c + IK.VEH_FOREST, Math.max(c, d.mov)) : c; };   // 移動力が足りない車両（自走砲・ロケット砲）は +1 を受けない（森に入れなくなる詰みを避ける）
  // type が (q,r) を基準マスにして立てるか（全マスが地図内・通行可）。占有の判定は呼び出し側
  E.fits = function (s, type, q, r) {
    for (const c of E.cellsAt(type, q, r)) {
      if (!H.inMap(c.q, c.r) || !passable(type, E.terrainAt(s, c.q, c.r))) return false;
    }
    return true;
  };

  // ---- 部隊の生成。upg = { hp, atk, acc, mov, ammo }（段数。旧版の vis は無視する）
  const hcOf = (s, k) => !!(s.opts && Array.isArray(s.opts.hc) && s.opts.hc.includes(k));
  const hcAmmo = (s, d, v) => (d.side === 'blue' && hcOf(s, 'ammo')) ? Math.max(1, Math.ceil(v / 2)) : v;   // 縛り: 弾薬半分（自軍だけ）
  E.spawn = function (s, type, q, r, upg, extra) {
    const d = IK.UNITS[type], up = upg || {};
    const maxhp = Math.round((d.hp + (up.hp || 0) * IK.UPG.hp.step) * ((extra && extra.hpMul) || 1));
    const u = { id: s.nextId++, type, side: d.side, q, r, hp: maxhp, maxhp, mov: d.mov + (up.mov || 0), vis: d.vis, atkMul: 1 + (up.atk || 0) * IK.UPG.atk.step, accAdd: (up.acc || 0) * IK.UPG.acc.step,
      ammo: d.ammo < 99 ? hcAmmo(s, d, d.ammo + (up.ammo || 0) * IK.UPG.ammo.step) : d.ammo, maxAmmo: d.ammo < 99 ? hcAmmo(s, d, d.ammo + (up.ammo || 0) * IK.UPG.ammo.step) : d.ammo, fuel: d.fuel < 99 ? Math.round(d.fuel * IK.FUEL_MUL) : d.fuel, maxFuel: d.fuel < 99 ? Math.round(d.fuel * IK.FUEL_MUL) : d.fuel, mp: d.mp || 0, moved: false, done: false, from: null };
    if (d.heads) u.heads = d.heads;
    if (d.turrets && (IK.W > 9 || IK.H > 11)) u.tur = d.turrets.map(() => ({ chg: 0, hurt: 0, aim: null, aimT: 0 }));   // 砲塔は中・大マップだけ
    if (d.ability) { u.abil = IK.ABILITIES[d.ability].uses; u.cd = 0; }
    if (d.side === 'blue' && (d.beam || d.burst)) u.chg = (d.beam || d.burst).charge;   // 連合のチャージ武器（レールガン車・大臼砲）は溜まった状態で出撃する（v0.21.1）。王国の大魔導師・爆裂魔導士は 0 から
    if (extra && extra.by) u.by = extra.by;
    s.units.push(u); return u;
  };

  // 移動範囲: Map key -> コスト（自分の位置を含む）。敵は通れず、味方は通過のみ可。
  // ZOC（支配圏）: 視界内の敵（武器持ち）の占有マスに隣り合うマス。入ると移動が止まる（出る分には自由）。
  // 視界外の敵は含めない（移動範囲の欠け方で見えない敵の位置が漏れるため）。
  E.zocSet = function (s, side) {
    const z = new Set();
    if (!IK.ZOC) return z;
    for (const o of s.units) {
      if (o.side === side || !IK.UNITS[o.type].weapons.length || !E.canSee(s, side, o)) continue;
      for (const c of E.cells(o)) for (const n of H.neighbors(c.q, c.r)) z.add(H.key(n.q, n.r));
    }
    return z;
  };
  // real=true のときは、視界に関係なく実際の敵の位置で計算する（E.move の解決用）。通常は視界外の敵を「いない」ものとして扱い、
  // 移動範囲の欠けから見えない敵の位置が漏れないようにする（実際に敵がいて行けなかったときは E.move が敵の手前で止める）
  // viewSide を渡すと、その陣営から見えている部隊だけで計算する（画面用の敵の行動範囲。見えない部隊で範囲が欠けて位置が漏れないように）
  E.reach = function (s, u, real, viewSide) {
    const hid0 = viewSide ? (o => IK.FOG && o !== u && o.side !== viewSide && !E.canSee(s, viewSide, o)) : (o => !real && IK.FOG && o.side !== u.side && !E.canSee(s, u.side, o));
    // 速さ（v0.21.2）: 占有マスの表と「見えない部隊か」の答えを、この呼び出しの間だけ覚える（部隊は動かないので結果は同じ。表は s.units の順で先に出た部隊を優先し、E.unitAt と同じ）
    const occ = new Map(), hidMemo = new Map();
    for (const o of s.units) {
      const k0 = H.key(o.q, o.r); if (!occ.has(k0)) occ.set(k0, o);
      const cs = D(o).cells; if (cs) for (const c of cs) { const k = H.key(o.q + c[0], o.r + c[1]); if (!occ.has(k)) occ.set(k, o); }
    }
    const at = (q, r) => occ.get(H.key(q, r)) || null;
    const hid = o => { let v = hidMemo.get(o); if (v === undefined) { v = !!hid0(o); hidMemo.set(o, v); } return v; };
    const budget = Math.min(E.movOf(s, u), u.fuel), zoc = E.zocSet(s, u.side);
    const inZoc = (q, r) => E.cellsAt(u.type, q, r).some(c => zoc.has(H.key(c.q, c.r)));
    const best = { [H.key(u.q, u.r)]: 0 }, open = [{ q: u.q, r: u.r, c: 0 }];
    while (open.length) {
      open.sort((a, b) => a.c - b.c);
      const p = open.shift();
      if (p.c > best[H.key(p.q, p.r)]) continue;
      if (zoc.size && (p.q !== u.q || p.r !== u.r) && inZoc(p.q, p.r)) continue;   // ZOC に入ったら、そこで止まる
      for (const n of H.neighbors(p.q, p.r)) {
        if (!H.inMap(n.q, n.r) || !E.fits(s, u.type, n.q, n.r)) continue;
        let blocked = false;
        for (const cell of E.cellsAt(u.type, n.q, n.r)) { const o = at(cell.q, cell.r); if (o && o !== u && o.side !== u.side && !hid(o)) { blocked = true; break; } }
        if (blocked) continue;
        const c = p.c + stepCost(u.type, E.terrainAt(s, n.q, n.r)), k = H.key(n.q, n.r);
        if (c <= budget && (best[k] === undefined || c < best[k])) { best[k] = c; open.push({ q: n.q, r: n.r, c }); }
      }
    }
    const out = {};
    for (const k in best) {
      const [q, r] = k.split(',').map(Number); let free = true;
      for (const cell of E.cellsAt(u.type, q, r)) { const o = at(cell.q, cell.r); if (o && o !== u && !hid(o)) { free = false; break; } }
      if (free) out[k] = best[k];
    }
    return out;
  };

  // 画面用: 敵の部隊 u が次の手番に「動ける所（move）」と「撃てる所（hit）」。viewSide から見えている部隊だけで数える（戦闘の状態は変えない）。
  // 通常の武器だけ（対空専用・チャージ武器・ボスの砲塔は含まない。それぞれ専用の印がある）。移動後に撃てない武器は今の位置からだけ
  E.threat = function (s, u, viewSide) {
    const move = new Set(Object.keys(E.reach(s, u, false, viewSide))), hit = new Set(), ws = E.weaponsOf(u).filter(w => !w.airOnly && !w.beam);
    const k0 = H.key(u.q, u.r); move.add(k0);
    for (const k of move) {
      const [q, r] = k.split(',').map(Number), cs = E.cellsAt(u.type, q, r);
      for (const w of ws) {
        if (!E.usable(u, w, k !== k0)) continue;
        for (const c of cs) for (const p of H.ring(c, 0, w.rmax)) {
          const pk = H.key(p.q, p.r); if (hit.has(pk)) continue;
          let m = 99; for (const x of cs) { const d = H.dist(x, p); if (d < m) m = d; }
          if (m >= w.rmin && m <= w.rmax) hit.add(pk);
        }
      }
    }
    return { move, hit };
  };

  // ---- 武器
  E.weaponsOf = u => D(u).weapons.map(id => Object.assign({ id }, IK.WEAPONS[id]));
  E.usable = function (u, w, moved) {
    if (w.cost === 'ammo' && u.ammo <= 0) return false;
    if (w.cost === 'mp' && u.mp <= 0) return false;
    if (w.moveFire === false && (moved === undefined ? u.moved : moved)) return false;
    return true;
  };
  // a が aPos（省略時は現在地）から b を武器 w で撃てる距離か。占有マス同士の最短距離で測る
  E.inRange = function (w, a, b, aPos) { const d = E.unitDist(a, aPos || a, b); return d >= w.rmin && d <= w.rmax; };

  // ---- 索敵: 味方の視界の和。視界の外の敵は見えず、狙えない（反撃は視界に関係なく可）
  E.jamR = o => typeof D(o).jam === 'number' ? D(o).jam : IK.JAM.R;   // 部隊ごとのジャミング範囲（数値なら上位）
  E.jammed = (s, u) => IK.JAM && s.units.some(o => o.side !== u.side && o.hp > 0 && D(o).jam && E.unitDist(o, o, u) <= E.jamR(o));   // 敵のジャミング部隊の周囲
  E.visOf = (s, u) => Math.max(1, u.vis - (E.jammed(s, u) ? IK.JAM.VIS : 0) + (E.terrainAt(s, (u.from || u).q, (u.from || u).r) === 'mountain' ? IK.MOUNTAIN_VIS : 0) - (evOf(s) === 'fog' ? 1 : evOf(s) === 'night' ? 2 : 0) - (u.side === 'blue' && hcOf(s, 'vis') ? 1 : 0) + ((cmdOf(s, u) || {}).vis || 0));
  E.visSet = function (s, side) {
    const vp = u => u.from || u;   // 移動が未確定の間は、元の位置から見る（動かして覗き、取り消す偵察を防ぐ）
    s._vis = s._vis || {};
    // 署名＝自軍の部隊の（id・位置）の並びと、ジャミング部隊の（id・位置）の並び。前回と同じなら前回の視界を返す。
    // v0.21.2: 毎回文字列を作らず、前回の並びと数だけを見比べる（同じ・違うの判定は文字列のときと同じ）
    const c = s._vis[side];
    if (c) {
      let i = 0, j = 0, same = true;
      for (const u of s.units) {
        if (u.side === side) { const p = vp(u); if (c.o[i] !== u.id || c.o[i + 1] !== p.q || c.o[i + 2] !== p.r) { same = false; break; } i += 3; }
        else if (D(u).jam) { if (c.j[j] !== u.id || c.j[j + 1] !== u.q || c.j[j + 2] !== u.r) { same = false; break; } j += 3; }
      }
      if (same && i === c.o.length && j === c.j.length) return c.set;
    }
    const own = s.units.filter(u => u.side === side), o = [], j = [];
    for (const u of own) { const p = vp(u); o.push(u.id, p.q, p.r); }
    for (const u of s.units) if (u.side !== side && D(u).jam) j.push(u.id, u.q, u.r);   // ジャミング部隊の位置も、視界の計算に効く
    const set = new Set();
    for (const u of own) {
      for (const p of H.ring(vp(u), 0, E.visOf(s, u))) set.add(H.key(p.q, p.r));
    }
    s._vis[side] = { o, j, set }; return set;
  };
  // 画面用: 見失った敵の最後の位置（人のプレイヤーに見せる印）。memo = { id: { side, type, q, r, turn } } は呼ぶ側（UI）が持ち、戦闘の状態・保存・リプレイには入れない。
  // 見えている敵は位置を書き直す。見えていない敵は、記録した位置が今見えるマスなのに（森で隠れる規則も含め）そこにいなければ消す。返り値は今見えていない記録の一覧
  E.trackSeen = function (s, side, memo) {
    if (!IK.FOG) return [];
    const live = {};
    for (const u of s.units) if (u.side !== side && u.hp > 0) { live[u.id] = u; if (E.canSee(s, side, u)) memo[u.id] = { side: u.side, type: u.type, q: u.q, r: u.r, turn: s.turn }; }
    const out = [];
    for (const id of Object.keys(memo)) {
      const g = memo[id], u = live[id];
      if (u && E.canSee(s, side, u)) continue;
      if (!IK.UNITS[g.type] || E.canSee(s, side, { side: g.side, type: g.type, q: g.q, r: g.r })) { delete memo[id]; continue; }
      out.push({ id: +id, side: g.side, type: g.type, q: g.q, r: g.r, turn: g.turn });
    }
    return out;
  };
  E.canSee = function (s, side, u) {
    if (!IK.FOG || u.side === side) return true;
    if (u.strand) return false;   // 救出: 合流するまでの孤立部隊は、敵から見えない（§9w）
    const v = E.visSet(s, side);
    let inView = false;
    for (const c of E.cells(u)) if (v.has(H.key(c.q, c.r))) { inView = true; break; }
    if (!inView) return false;
    // 森に潜む地上部隊（1マス）: 近く（FOREST_REVEAL 以内）に味方が来るか、撃った直後でなければ見えない。隣り合えば必ず見える
    if (!u.lit && !D(u).fly && !D(u).boss && E.terrainAt(s, u.q, u.r) === 'forest') {
      let near = false;
      for (const o of s.units) if (o.side === side) { const p = o.from || o; if (H.dist(p, u) <= IK.FOREST_REVEAL) { near = true; break; } }
      if (!near) return false;
    }
    return true;
  };

  // pos から武器 w で撃てる敵
  E.targetsFor = function (s, u, pos, w, moved, known) {
    if (!E.usable(u, w, moved)) return [];
    return s.units.filter(o => o.side !== u.side && (known ? known.has(o) : E.canSee(s, u.side, o)) && (!w.airOnly || D(o).fly) && E.inRange(w, u, o, pos));
  };
  E.maxFuel = u => u.maxFuel !== undefined ? u.maxFuel : D(u).fuel;   // 広い地図は燃料が多い
  E.maxAmmo = u => u.maxAmmo !== undefined ? u.maxAmmo : D(u).ammo;   // 強化込みの最大弾数（古いセーブは種類の既定値）
  E.needsSupply = u => E.weaponsOf(u).some(w => (w.cost === 'ammo' && u.ammo <= 0) || (w.cost === 'mp' && u.mp <= 0));

  // 武器 w で攻撃側 a（体力 aHp）が、t に与えるダメージ（命中したとき）。a・t は現在の位置にいるものとして測る
  // 地形の遮蔽（被ダメージの減り）。attacker を渡すと、歩兵は車両の攻撃に対して遮蔽が強くなる（AI の位置取りでは渡さない）
  E.coverOf = function (s, t, q, r, attacker) {
    const def = IK.TERRAIN[E.terrainAt(s, q, r)].def; if (!IK.MATCHUP) return def;
    const td = D(t);
    if (isVeh(td)) return def * IK.COVER_VEH;
    if (td.kind === 'foot' && attacker && isVeh(D(attacker))) return def * IK.COVER_FOOT;
    return def;
  };
  // 包囲（v0.19、§9u）: 標的 t の隣に、a の味方（a 自身と t を除く。武器を持ち、待機中でない。デコイ・輸送隊は数えない）が何体いるか（最大 IK.FLANK.max）。新しく始めた戦闘だけ（s.opts.flank）
  E.flankOn = s => !!(IK.FLANK && s.opts && s.opts.flank);
  E.flankers = function (s, a, t) {
    const out = []; if (!E.flankOn(s) || !a || !t || a.side === t.side) return out;
    for (const o of s.units) {
      if (o.side !== a.side || o.id === a.id || o.id === t.id || o.hp <= 0 || o.dorm || D(o).decoy || !D(o).weapons.length) continue;
      if (E.unitDist(o, o, t) === 1) { out.push(o); if (out.length >= IK.FLANK.max) break; }
    }
    return out;
  };
  // 鼓舞（v0.21、§9y）: a の周囲 IK.RALLY_R マス以内に、a の味方の旗手（a 自身を除く。待機中でない）がいれば、その倍率（重ならない、最大の 1 つ）。新しく始めた戦闘だけ（s.opts.rally）
  E.rallyOn = s => !!(s.opts && s.opts.rally);
  E.rallyOf = function (s, a) {
    if (!a || !E.rallyOn(s)) return 0; let v = 0;
    for (const o of s.units) if (o.side === a.side && o.id !== a.id && o.hp > 0 && !o.dorm && D(o).rally && D(o).rally > v && E.unitDist(o, o, a) <= IK.RALLY_R) v = D(o).rally;
    return v;
  };
  E.flankMul = (s, a, t) => 1 + (IK.FLANK ? IK.FLANK.per : 0) * E.flankers(s, a, t).length;
  // area=true: 直線・着弾点・砲塔・自爆（包囲を数えない）
  E.dmgCalc = function (s, w, a, aHp, t, area) {
    const ad = D(a), td = D(t);
    let v = (IK.DMG_SCALE || 1) * w.atk * (a.atkMul || 1) * E.headsMul(a) * (E.phase2(a) ? ad.phase2.atk : 1) * ((a.buf && a.buf.atk) || 1) * (0.4 + 0.6 * aHp / a.maxhp);
    v *= Math.max(0.3, 1 - 0.1 * Math.max(0, td.armor + ((t.buf && t.buf.armor) || 0) - w.pierce));
    v *= ((t.buf && t.buf.take) || 1) * ((cmdOf(s, t) || {}).take || 1);
    if (!td.fly) v *= 1 - E.coverOf(s, t, t.q, t.r, a);
    if (IK.MATCHUP && w.vsVeh && isVeh(td)) v *= w.vsVeh;
    if (w.vsFly && td.fly) v *= w.vsFly;
    if (w.vsGround && !td.fly) v *= w.vsGround;
    if (td.weak) {
      const d = E.ptDist(a, { q: t.q + td.weak[0], r: t.r + td.weak[1] });
      if (d >= w.rmin && d <= w.rmax) v *= td.weakMul;
    }
    for (const o of s.units) if (o !== t && o.side === t.side && D(o).ward && H.dist(o, t) <= 2) { v *= 1 - D(o).ward; break; }
    if (!area) v *= E.flankMul(s, a, t) * (1 + E.rallyOf(s, a));
    return Math.max(1, Math.round(v));
  };
  E.weakHit = function (w, a, t) {
    const td = D(t); if (!td.weak) return false;
    const d = E.ptDist(a, { q: t.q + td.weak[0], r: t.r + td.weak[1] });
    return d >= w.rmin && d <= w.rmax;
  };
  const recoilOf = (w, dmg) => w.recoil ? Math.max(1, Math.round(dmg * w.recoil)) : 0;
  function spend(u, w) { if (w.cost === 'ammo') u.ammo--; else if (w.cost === 'mp') u.mp--; }
  // 防御側 d が、攻撃側 a へ返す武器（その距離で期待ダメージ最大）。移動はしていない扱い
  E.counterWeapon = function (s, d, a, aPos, dHp) {
    let best = null;
    for (const w of E.weaponsOf(d)) {
      if (!E.inRange(w, d, a) || !E.usable(d, w, false)) continue;
      const e = E.accOf(s, w, d, a) * E.dmgCalc(s, w, d, dHp, a);
      if (!best || e > best.e) best = { w, e };
    }
    return best && best.w;
  };
  // 予想（乱数なし）。a は（現在地の）pos から t を w で撃つ
  E.preview = function (s, a, pos, t, w) {
    const dmg = E.dmgCalc(s, w, a, a.hp, t), pv = { w, acc: E.accOf(s, w, a, t), dmg, recoil: recoilOf(w, dmg), kill: dmg >= t.hp, weak: E.weakHit(w, a, t), flank: E.flankers(s, a, t).length, rally: E.rallyOf(s, a), counter: null };
    if (!pv.kill) {
      const t2 = Object.assign({}, t, { hp: t.hp - dmg }); E.cutHeads(t2); // 被弾後の首の数・HP半分の強化を反映する
      const cw = E.counterWeapon(s, t2, a, pos, t2.hp);
      if (cw) { const cd = E.dmgCalc(s, cw, t2, t2.hp, a); pv.counter = { w: cw, acc: E.accOf(s, cw, t, a), dmg: cd, recoil: recoilOf(cw, cd), flank: E.flankers(s, t2, a).length, rally: E.rallyOf(s, t2) }; }
    }
    return pv;
  };

  const log = (s, a) => { if (s.log) s.log.push(a); };
  E.move = function (s, u, q, r) {
    const reach = E.reach(s, u), k = H.key(q, r);
    if (reach[k] === undefined) return false;
    let dest = { q, r }, cost = reach[k];
    if (IK.FOG) {   // 見えない敵に阻まれたら、実際に行ける中で目的地に最も近いマスで止まる（敵と接触＝強制確定）
      const real = E.reach(s, u, true);
      if (real[k] !== undefined) cost = real[k];
      else {
        let b = null;
        for (const kk in real) { const [a, c] = kk.split(',').map(Number), d = H.dist({ q: a, r: c }, { q, r }); if (!b || d < b.d || (d === b.d && real[kk] < b.c)) b = { d, c: real[kk], q: a, r: c }; }
        dest = { q: b.q, r: b.r }; cost = b.c;
      }
    }
    log(s, ['m', u.id, q, r]);   // 元の目的地を記録する（再生しても同じ結果になる）
    u.from = { q: u.q, r: u.r, fuel: u.fuel };
    if (dest.q !== u.q || dest.r !== u.r) { u.moved = true; if (D(u).fuel < 99) u.fuel -= cost; }   // 燃料 99 は無限（広い地図でも尽きない）
    u.q = dest.q; u.r = dest.r;
    if (E.inContact(s, u)) u.from = null;   // 敵と接触したら、その時点で移動は確定（取り消せない）
    return true;
  };
  // 敵（視界外でも）と隣り合っているか。接触した移動は強制確定になる
  E.inContact = function (s, u) {
    for (const c of E.cells(u)) for (const n of H.neighbors(c.q, c.r)) { const o = E.unitAt(s, n.q, n.r); if (o && o.side !== u.side) return true; }
    return false;
  };
  // 移動の確定: 取り消せなくなり、視界が新しい位置から更新される
  E.confirm = function (s, u) { if (!u.from) return false; log(s, ['c', u.id]); u.from = null; return true; };
  E.undo = function (s, u) {
    if (u.done || (!u.from && !u.abUndo)) return false;
    log(s, ['u', u.id]);
    if (u.abUndo) { const ab = u.abUndo; u.abil = Number.isFinite(ab.abil) ? ab.abil : (u.abil || 0) + 1; u.cd = Number.isFinite(ab.cd) ? ab.cd : 0; u.buf = null; u.abUndo = null; }   // 特殊能力も、使う前に戻す
    if (u.from) { u.q = u.from.q; u.r = u.from.r; u.fuel = u.from.fuel; u.moved = false; u.from = null; }
    return true;
  };
  // 特殊能力（自軍の手番・未行動の部隊。残り回数と再使用までのターンがあるとき）。ログ ['x', id]
  E.canAbility = function (s, u) { const d = D(u); return !!(d.ability && IK.ABILITIES[d.ability].kind !== 'jump' && IK.ABILITIES[d.ability].kind !== 'decoy' && u.side === s.side && !s.winner && !u.done && (u.abil || 0) > 0 && !(u.cd > 0) && !u.buf); };
  // ---- ブースト跳躍（次世代人型ロボ）。移動の代わりに 2 マス先へ跳ぶ。敵の支配圏（ZOC）を無視して着地でき、跳んだあとも撃てる。ログ ['j', id, q, r]
  E.canJump = function (s, u) { const d = D(u); return !!(d.ability && IK.ABILITIES[d.ability].kind === 'jump' && u.side === s.side && !s.winner && !u.done && !u.moved && !u.from && (u.abil || 0) > 0); };
  E.jumpCells = function (s, u) {
    const out = {}; if (!E.canJump(s, u)) return out;
    for (let dq = -2; dq <= 2; dq++) for (let dr = -2; dr <= 2; dr++) {
      const q = u.q + dq, r = u.r + dr; if ((dq || dr) && H.inMap(q, r) && H.dist(u, { q, r }) <= 2 && E.terrainAt(s, q, r) !== 'water' && E.fits(s, u.type, q, r) && !E.unitAt(s, q, r)) out[H.key(q, r)] = 0;
    }
    return out;
  };
  E.jump = function (s, u, q, r) {
    const cells = E.jumpCells(s, u); if (cells[H.key(q, r)] === undefined) return false;
    log(s, ['j', u.id, q, r]);
    u.abUndo = { abil: u.abil, cd: u.cd || 0 }; u.abil--;   // 取り消しで、位置と使用回数が戻る
    u.from = { q: u.q, r: u.r, fuel: u.fuel }; u.q = q; u.r = r; u.moved = true;
    if (E.inContact(s, u)) { u.from = null; u.abUndo = null; }   // 敵と接触したら確定（取り消せない）
    return true;
  };
  // ---- デコイ（補給部隊の特殊能力）。移動する前に、動けるマスの 1 つにデコイを置く（1 戦に 1 回・使うと補給部隊は行動済み）。ログ ['d', 補給部隊の id, q, r]
  // デコイは置いた補給部隊と同じ HP・機動・視界で、銃を持たない。置いたターンは動けず（置いてすぐ爆発はできない）、次の自軍ターンから、移動して自爆できる。
  // 自爆（ログ ['b', デコイの id]）: 周囲 1 マスの全部隊（敵も味方も・視界外も）に戦車砲 2.5 発分（命中 99%）。デコイは消える。召喚された部隊なので、倒れても戦果・損失に数えない
  E.canDecoy = (s, u) => { const d = D(u); return !!(d.ability && IK.ABILITIES[d.ability].kind === 'decoy' && u.side === s.side && !s.winner && !u.done && !u.moved && !u.from && (u.abil || 0) > 0); };
  E.decoyCells = function (s, u) {
    const out = {}; if (!E.canDecoy(s, u)) return out;
    const reach = E.reach(s, u);
    for (const k in reach) {
      const [q, r] = k.split(',').map(Number); if (q === u.q && r === u.r) continue;
      const o = E.unitAt(s, q, r); if (o && (o.side === u.side || E.canSee(s, u.side, o))) continue;   // 見えている部隊のいるマスは除く（見えない敵のマスは、タップしたときに置けないと分かる）
      if (E.fits(s, 'decoy', q, r)) out[k] = reach[k];
    }
    return out;
  };
  E.placeDecoy = function (s, u, q, r) {
    const cells = E.decoyCells(s, u); if (cells[H.key(q, r)] === undefined || E.unitAt(s, q, r)) return null;
    log(s, ['d', u.id, q, r]);
    u.abil--; u.done = true; u.from = null; u.abUndo = null;
    const d = E.spawn(s, 'decoy', q, r, null, { by: u.id });
    d.maxhp = u.maxhp; d.hp = u.maxhp; d.mov = u.mov; d.vis = u.vis; d.done = true;   // 置いた補給部隊と同じ性能（強化も）。置いたターンは動けない
    return d;
  };
  E.boomWeapon = () => Object.assign({ id: 'blast' }, IK.WEAPONS.blast);
  E.canBoom = (s, u) => !!(D(u).decoy && u.side === s.side && !s.winner && !u.done);
  E.boomTargets = (s, u) => s.units.filter(t => t !== u && E.cells(t).some(c => H.dist(c, u) <= 1));
  E.boom = function (s, u) {
    if (!E.canBoom(s, u)) return null;
    log(s, ['b', u.id]);
    const w = E.boomWeapon(), zone = H.ring(u, 0, 1), at = { q: u.q, r: u.r }, hits = [];
    for (const t of E.boomTargets(s, u)) {
      if (t.dorm && t.grp) E.wake(s, t.grp);
      const hit = E.rand(s) < w.acc, rec = { unit: t, hit, dmg: 0, killed: false, ally: t.side === u.side };
      if (hit) {
        const h0 = t.hp; rec.dmg = E.dmgCalc(s, w, u, u.maxhp, t, true); t.hp -= rec.dmg; E.tally(s, u, t, h0);   // 爆弾なので、デコイが傷ついていても威力は変わらない（最大 HP で計算）
        if (t.hp <= 0) { rec.killed = true; E.remove(s, t); } else { E.cutHeads(t); E.hurtCharge(t); if (t.tur) for (let i = 0; i < t.tur.length; i++) if (zone.some(c => { const p = E.turPos(t, i); return c.q === p.q && c.r === p.r; })) E.turHurt(t, i); }
      }
      hits.push(rec);
    }
    E.remove(s, u);
    E.checkWin(s);
    return { at, zone, hits };
  };
  E.ability = function (s, u) {
    if (!E.canAbility(s, u)) return false;
    const ab = IK.ABILITIES[D(u).ability];
    if (!ab.ends) u.abUndo = { abil: u.abil, cd: u.cd || 0 };   // 取り消しで、移動と一緒に使用回数・再使用までのターンも戻す（行動済みになる能力は取り消せない）
    u.abil--; u.cd = ab.cd || 0; u.buf = Object.assign({ kind: ab.kind }, ab.buf);
    log(s, ['x', u.id]);
    if (ab.ends) { u.done = true; u.from = null; }
    return true;
  };
  // ---- チャージ武器（直線）。動いていても溜まる。攻撃を受けない自軍ターンを charge 回しのぐと撃てる（攻撃を受けると 0 に戻る）。
  // 撃つと、隣のマスから len マスの直線上の全部隊（味方も・視界外も）に、戦車砲 4 発分の弾（命中 99%）。山のマスで止まる（山の上の部隊には当たる）。弾薬 1 発で 1 回。ログ ['f', id, 方向 0..5]
  // 状態: u.chg（溜めたターン数。charge 以上で発射できる）、u.hurt（攻撃を受けた。次のターン開始に溜めが増えない）
  E.chargeOf = u => D(u).beam || D(u).burst || null;   // 溜めて撃つ部隊（直線 beam・着弾点指定 burst）の溜めの定義
  E.chargeStateOf = u => { const b = E.chargeOf(u); return !b ? 'idle' : (u.chg || 0) >= b.charge ? 'ready' : 'charging'; };
  E.hurtCharge = function (u) { if (E.chargeOf(u) && u.hp > 0) { u.chg = 0; u.hurt = 1; } };   // 攻撃を受けると溜めが消える
  E.canFire = (s, u) => !!(E.chargeOf(u) && u.side === s.side && !s.winner && !u.done && E.chargeStateOf(u) === 'ready' && u.ammo > 0);
  E.beamWeapon = u => Object.assign({ id: D(u).beam.weapon }, IK.WEAPONS[D(u).beam.weapon]);
  E.beamCells = function (s, u, dir) {   // 方向 dir の直線のマス（山のマスまで。山の上の部隊には当たり、その向こうには届かない）
    const out = [], d = H.DIRS[dir]; let q = u.q, r = u.r;
    for (let k = 0; k < D(u).beam.len; k++) { q += d[0]; r += d[1]; if (!H.inMap(q, r)) break; out.push({ q, r }); if (E.terrainAt(s, q, r) === 'mountain') break; }
    return out;
  };
  E.beamHits = function (s, u, dir) {
    const out = [];
    for (const c of E.beamCells(s, u, dir)) { const o = E.unitAt(s, c.q, c.r); if (o && o !== u && !out.includes(o)) out.push(o); }
    return out;
  };
  E.fire = function (s, u, dir) {
    if (!D(u).beam || !E.canFire(s, u) || !(dir >= 0 && dir < 6)) return null;
    log(s, ['f', u.id, dir]);
    const cells = E.beamCells(s, u, dir), hits = [], w = E.beamWeapon(u);
    u.ammo--; u.lit = true; u.chg = 0; u.hurt = 0;
    for (const t of E.beamHits(s, u, dir)) {
      if (t.dorm && t.grp) E.wake(s, t.grp);
      const rr = E.rand(s), hit = (w.antiAir && D(t).fly) || rr < w.acc, rec = { unit: t, hit, dmg: 0, killed: false, ally: t.side === u.side };
      if (hit) {
        const h0 = t.hp; rec.dmg = E.dmgCalc(s, w, u, u.hp, t, true); t.hp -= rec.dmg; E.tally(s, u, t, h0);
        if (t.hp <= 0) { rec.killed = true; E.remove(s, t); } else { E.cutHeads(t); E.hurtCharge(t); if (t.tur) for (let i = 0; i < t.tur.length; i++) if (cells.some(c => { const p = E.turPos(t, i); return c.q === p.q && c.r === p.r; })) E.turHurt(t, i); }
      }
      hits.push(rec);
    }
    u.done = true; u.from = null; u.abUndo = null;
    E.checkWin(s);
    return { dir, cells, hits };
  };
  // ---- チャージ武器（着弾点指定 burst: { charge, rmin, rmax, weapon }）。大臼砲。溜めの規則は直線と同じ（E.chargeOf）。移動後は撃てない。
  // 射程 [rmin,rmax] の好きなマスを選ぶと、そのマスの部隊（中心）は満額、周囲 1 マスの部隊は weapon.splash 倍（味方も・視界外も。複数マスの部隊は 1 マスでも入れば当たる）。命中は E.accOf、乱数は標的ごとに 1 回。ログ ['k', id, q, r]
  E.canBurst = (s, u) => !!(D(u).burst && E.canFire(s, u) && !u.moved && !u.from);
  E.burstWeapon = u => Object.assign({ id: D(u).burst.weapon }, IK.WEAPONS[D(u).burst.weapon]);
  E.burstCenters = (s, u) => { const b = D(u).burst; return b ? H.ring(u, b.rmin, b.rmax) : []; };
  E.burstZone = (q, r) => H.ring({ q, r }, 0, 1);
  E.burstHits = function (s, u, q, r) {   // [{ unit, center }]（盤の順。中心のマスに 1 マスでも掛かる部隊は center）
    const zone = E.burstZone(q, r), out = [];
    for (const t of s.units) { if (t === u) continue; const cs = E.cells(t); if (cs.some(c => zone.some(z => z.q === c.q && z.r === c.r))) out.push({ unit: t, center: cs.some(c => c.q === q && c.r === r) }); }
    return out;
  };
  E.burstDmg = function (s, u, t, center) { const w = E.burstWeapon(u), d = E.dmgCalc(s, w, u, u.hp, t, true); return center ? d : Math.max(1, Math.round(d * w.splash)); };   // 予想と実際が同じ値を使う
  E.burst = function (s, u, q, r) {
    if (!E.canBurst(s, u) || !E.burstCenters(s, u).some(c => c.q === q && c.r === r)) return null;
    log(s, ['k', u.id, q, r]);
    const w = E.burstWeapon(u), zone = E.burstZone(q, r), hits = [];
    u.ammo--; u.lit = true; u.chg = 0; u.hurt = 0;
    for (const h of E.burstHits(s, u, q, r)) {
      const t = h.unit;
      if (t.dorm && t.grp) E.wake(s, t.grp);
      const hit = E.rand(s) < E.accOf(s, w, u, t), rec = { unit: t, hit, dmg: 0, killed: false, ally: t.side === u.side, center: h.center };
      if (hit) {
        const h0 = t.hp; rec.dmg = E.burstDmg(s, u, t, h.center); t.hp -= rec.dmg; E.tally(s, u, t, h0);
        if (t.hp <= 0) { rec.killed = true; E.remove(s, t); } else { E.cutHeads(t); E.hurtCharge(t); if (t.tur) for (let i = 0; i < t.tur.length; i++) if (zone.some(c => { const p = E.turPos(t, i); return c.q === p.q && c.r === p.r; })) E.turHurt(t, i); }
      }
      hits.push(rec);
    }
    u.done = true; u.from = null; u.abUndo = null;
    E.checkWin(s);
    return { at: { q, r }, cells: zone, hits };
  };
  // ---- ボスの砲塔（中・大マップ）。定義の turrets: [{ cell:[dx,dy], len, charge, weapon }]。u.tur[i] = { chg, hurt, aim(方向|null), aimT(狙った手番の turn) }
  // 溜め: 赤のターン開始ごとに、攻撃を受けていなければ +1（チャージ武器と同じ）。charge で「狙う」（ログ ['t', id, 砲塔, 方向]）→ 次の赤ターンに「撃つ」（ログ ['g', id, 砲塔]）。
  // 砲塔のマスが射程に入る攻撃・直線が当たると、溜めと狙いが消える（弱点マスと同じ考え方）
  E.turPos = (u, i) => { const c = D(u).turrets[i].cell; return { q: u.q + c[0], r: u.r + c[1] }; };
  E.turReady = (u, i) => !!(u.tur && u.tur[i] && u.tur[i].chg >= D(u).turrets[i].charge);
  E.turCells = function (s, u, i, dir) {   // 砲塔のマスから dir 方向へ len マス（山のマスまで。山の上の部隊には当たり、その向こうには届かない）。ボス自身のマスは数えない
    const t = D(u).turrets[i], p = E.turPos(u, i), d = H.DIRS[dir], out = []; let q = p.q, r = p.r;
    for (let k = 0; k < t.len; k++) { q += d[0]; r += d[1]; if (!H.inMap(q, r)) break; const own = E.cells(u).some(c => c.q === q && c.r === r); if (!own) out.push({ q, r }); if (E.terrainAt(s, q, r) === 'mountain') break; }
    return out;
  };
  E.turHits = function (s, u, i, dir) {
    const out = [];
    for (const c of E.turCells(s, u, i, dir)) { const o = E.unitAt(s, c.q, c.r); if (o && o !== u && !out.includes(o)) out.push(o); }
    return out;
  };
  E.turAim = function (s, u, i, dir) {
    if (s.winner || u.side !== s.side || !E.turReady(u, i) || u.tur[i].aim !== null || !(dir >= 0 && dir < 6)) return false;
    log(s, ['t', u.id, i, dir]); u.tur[i].aim = dir; u.tur[i].aimT = s.turn; return true;
  };
  E.canTurFire = (s, u, i) => !!(!s.winner && u.side === s.side && u.tur && u.tur[i] && u.tur[i].aim !== null && u.tur[i].aimT !== s.turn && E.turReady(u, i));
  E.turFire = function (s, u, i) {
    if (!E.canTurFire(s, u, i)) return null;
    log(s, ['g', u.id, i]);
    const T = u.tur[i], dir = T.aim, w = Object.assign({ id: D(u).turrets[i].weapon }, IK.WEAPONS[D(u).turrets[i].weapon]), cells = E.turCells(s, u, i, dir), hits = [];
    T.chg = 0; T.aim = null; T.hurt = 0; u.lit = true;
    for (const t of E.turHits(s, u, i, dir)) {
      if (t.dorm && t.grp) E.wake(s, t.grp);
      const rr = E.rand(s), hit = (w.antiAir && D(t).fly) || rr < w.acc, rec = { unit: t, hit, dmg: 0, killed: false, ally: t.side === u.side };
      if (hit) { const h0 = t.hp; rec.dmg = E.dmgCalc(s, w, u, u.hp, t, true); t.hp -= rec.dmg; E.tally(s, u, t, h0); if (t.hp <= 0) { rec.killed = true; E.remove(s, t); } else { E.cutHeads(t); E.hurtCharge(t); } }
      hits.push(rec);
    }
    E.checkWin(s);
    return { turret: i, dir, from: E.turPos(u, i), cells, hits };
  };
  E.turHurt = function (u, i) { if (u.tur && u.tur[i] && u.hp > 0) { u.tur[i].chg = 0; u.tur[i].aim = null; u.tur[i].hurt = 1; } };
  // 攻撃 a(武器 w) がボス t に当たったとき、射程に入る砲塔を止める
  E.turHitBy = function (w, a, t) { if (!t.tur) return; for (let i = 0; i < t.tur.length; i++) { const d = E.ptDist(a, E.turPos(t, i)); if (d >= w.rmin && d <= w.rmax) E.turHurt(t, i); } };
  E.wait = function (s, u) { log(s, ['w', u.id]); u.done = true; u.from = null; u.abUndo = null; };
  // 補給部隊の行動（攻撃の代わり）: 隣り合う味方を 1 体選んで、弾薬・燃料を満タンにし、HP を最大の 1/4 回復する。補給部隊自身の弾薬・燃料は無限
  const needSup = o => { const d = D(o); return o.hp < o.maxhp || (d.ammo < 99 && o.ammo < E.maxAmmo(o)) || (d.fuel < 99 && o.fuel < E.maxFuel(o)); };
  E.supplyTargets = function (s, u, pos) {
    if (!D(u).supplier) return [];
    return s.units.filter(o => o !== u && o.side === u.side && !D(o).decoy && needSup(o) && E.unitDist(u, pos || u, o) === 1);
  };
  // t を指定して 1 体に補給する。t を省くと隣の対象すべて（v0.5.1 までのログの再生用）
  E.supply = function (s, u, t) {
    if (!D(u).supplier || u.done) return null;
    const all = E.supplyTargets(s, u), ts = t === undefined ? all : all.filter(o => o === t); if (!ts.length) return null;
    log(s, t === undefined ? ['s', u.id] : ['s', u.id, t.id]);
    const res = ts.map(o => { const d = D(o), hp0 = o.hp; o.hp = Math.min(o.maxhp, o.hp + Math.ceil(o.maxhp / 4)); const rec = { unit: o, hp: o.hp - hp0, ammo: d.ammo < 99 && o.ammo < E.maxAmmo(o), fuel: d.fuel < 99 && o.fuel < E.maxFuel(o) }; if (d.ammo < 99) o.ammo = E.maxAmmo(o); if (d.fuel < 99) o.fuel = E.maxFuel(o); return rec; });
    u.done = true; u.from = null;
    return { targets: res };
  };
  // 補給で得られるものの大きさ（UI の予想と AI の評価で共用）
  E.supplyGain = function (o) { const d = D(o); return { hp: Math.min(o.maxhp, o.hp + Math.ceil(o.maxhp / 4)) - o.hp, ammo: d.ammo < 99 && o.ammo < E.maxAmmo(o), fuel: d.fuel < 99 && o.fuel < E.maxFuel(o) }; };

  // 攻撃。命中・反撃は seed 固定の乱数で決める。
  // 戻り値 { w, hit, dmg, recoil, weak, killed, selfKilled, counter: {w,hit,dmg,recoil}|null, counterKilled }
  E.attack = function (s, a, t, w) {
    if (!w || !E.usable(a, w) || !E.inRange(w, a, t)) return null;
    log(s, ['a', a.id, t.id, w.id]);
    const hpA = a.hp, hpT = t.hp;
    a.lit = true;   // 撃った部隊は、次の自軍ターンの開始まで見つかる（森に潜んでいても）
    if (t.dorm && t.grp) E.wake(s, t.grp);   // 攻撃を受けた塊は、その場で動き出す
    const res = { w, hit: E.rand(s) < E.accOf(s, w, a, t), dmg: 0, recoil: 0, weak: false, cut: 0, killed: false, selfKilled: false, counter: null, counterKilled: false };
    spend(a, w);
    if (res.hit) {
      res.weak = E.weakHit(w, a, t); res.flank = E.flankers(s, a, t).length; res.rally = E.rallyOf(s, a);
      const h0 = t.hp, ha0 = a.hp;
      res.dmg = E.dmgCalc(s, w, a, a.hp, t); t.hp -= res.dmg; E.tally(s, a, t, h0);
      if (t.hp > 0) E.turHitBy(w, a, t);
      res.recoil = recoilOf(w, res.dmg); a.hp -= res.recoil; E.tally(s, a, a, ha0);
      if (t.hp <= 0) { res.killed = true; if (res.weak) s.stats.weakKills++; E.remove(s, t); } else res.cut = E.cutHeads(t);
      if (a.hp <= 0) { res.selfKilled = true; E.remove(s, a); }
    }
    if (!res.killed && !res.selfKilled) {
      const cw = E.counterWeapon(s, t, a, a, t.hp);
      if (cw) t.lit = true;   // 反撃した部隊も見つかる
      if (cw) {
        const c = res.counter = { w: cw, hit: E.rand(s) < E.accOf(s, cw, t, a), dmg: 0, recoil: 0 };
        spend(t, cw);
        if (c.hit) {
          const ha1 = a.hp, ht1 = t.hp;
          c.dmg = E.dmgCalc(s, cw, t, t.hp, a); a.hp -= c.dmg; E.tally(s, t, a, ha1); c.recoil = recoilOf(cw, c.dmg); t.hp -= c.recoil; E.tally(s, t, t, ht1);
          if (a.hp <= 0) { res.counterKilled = true; E.remove(s, a); }
          if (t.hp <= 0) E.remove(s, t);
        }
      }
    }
    if (a.buf && a.buf.kind === 'att') a.buf = null; a.abUndo = null;   // 攻撃用の特殊能力は次の攻撃で使い切る
    if (!res.selfKilled && !res.counterKilled) { a.done = true; a.from = null; }
    for (const x of [a, t]) if (x.hp > 0 && s.units.includes(x)) { const n = E.cutHeads(x); if (x === t) res.cut = Math.max(res.cut, n); }
    if (a.hp < hpA) E.hurtCharge(a);
    if (t.hp < hpT) E.hurtCharge(t);   // 攻撃を受けた（反撃・反動を含む）部隊は溜めが消える
    E.checkWin(s);
    return res;
  };
  // ヒュドラ: HP が 25% 減るごとに首が 1 本切れる。切れた本数を返す
  E.cutHeads = function (u) { // 首の上限は HP で決まる。再生した首も、HP が低いままなら次の被弾で切れる
    const d = D(u); if (!d.heads || u.heads === undefined) return 0;
    const cap = Math.max(1, d.heads - Math.floor((1 - Math.max(0, u.hp) / u.maxhp) * 4)), n = Math.max(0, u.heads - cap);
    u.heads -= n; return n;
  };
  // 戦闘後の活躍表（v0.21.5）：青の部隊ごとの与ダメージ・撃破数・受けたダメージ。s.stats.u = { 部隊の id: { t: 種類, d: 与ダメ, k: 撃破, r: 受けた, e: 1 なら脱出 } }（JSON だけ。乱数・行動ログ・部隊には触れない）
  //   体力が hp0 から t.hp に減った直後に呼ぶ（src は撃った部隊。反動は本人、自軍への誤射も src）。実際に減った分だけ数える（余ったぶんは数えない）
  //   与ダメ・撃破は「敵（赤）への攻撃」だけ。受けたダメージは反動・誤射も含む。召喚された部隊（u.by：デコイなど）は数えない（E.remove の戦果と同じ）
  const perfOf = (s, u) => {
    let P = s.stats.u; if (!P || typeof P !== 'object' || Array.isArray(P)) P = s.stats.u = {};
    let e = P[u.id]; if (!e || typeof e !== 'object') e = P[u.id] = { t: u.type, d: 0, k: 0, r: 0 };
    return e;
  };
  E.tally = function (s, src, t, hp0) {
    const eff = Math.max(0, hp0) - Math.max(0, t.hp); if (!(eff > 0)) return;
    if (t.side === 'blue' && !t.by) perfOf(s, t).r += eff;
    if (src && src.side === 'blue' && t.side === 'red' && !src.by) { const e = perfOf(s, src); e.d += eff; if (t.hp <= 0 && !t.by) e.k++; }
  };
  // 活躍表の行（DOM なし。結果画面が使う）：盤にいる青の部隊と、記録のある部隊。[{ id, type, d, k, r, st: 'alive'|'dead'|'esc' }]（与ダメの多い順）。壊れた記録は捨てる
  E.perfRows = function (s) {
    const P = s.stats && s.stats.u && typeof s.stats.u === 'object' && !Array.isArray(s.stats.u) ? s.stats.u : {}, num = x => Number.isFinite(x) && x > 0 ? Math.round(x) : 0, rows = [], seen = new Set();
    for (const u of s.units) if (u.side === 'blue' && !u.by) { const e = P[u.id] && typeof P[u.id] === 'object' ? P[u.id] : {}; seen.add(String(u.id)); rows.push({ id: u.id, type: u.type, d: num(e.d), k: num(e.k), r: num(e.r), st: 'alive' }); }
    for (const id of Object.keys(P)) { if (rows.length >= 64) break; const e = P[id]; if (seen.has(id) || !e || typeof e !== 'object' || typeof e.t !== 'string' || !Object.prototype.hasOwnProperty.call(IK.UNITS, e.t) || IK.UNITS[e.t].side !== 'blue') continue; rows.push({ id: +id, type: e.t, d: num(e.d), k: num(e.k), r: num(e.r), st: e.e ? 'esc' : 'dead' }); }
    return rows.sort((a, b) => b.d - a.d || b.k - a.k || a.id - b.id);
  };
  E.remove = function (s, u) {
    const i = s.units.indexOf(u); if (i < 0) return;
    s.units.splice(i, 1);
    if (!u.by) { // 召喚された部隊は戦果に数えない
      s.stats.dead[u.side] += D(u).cost || 1; s.stats.deadN[u.side]++;
      const book = u.side === 'blue' ? s.stats.lost : s.stats.killed; book[u.type] = (book[u.type] || 0) + 1;
    }
    if (u.id === s.mission.flagId) s.flagDead = true;
  };

  // ---- ミッション判定
  function finish(s, winner, reason) { s.winner = winner; s.reason = reason; }
  const grounded = u => !D(u).fly && !D(u).decoy;   // デコイは占領・奇襲の目標を取れない
  const onPoint = (u, p) => E.cells(u).some(c => c.q === p.q && c.r === p.r);
  E.checkWin = function (s) {
    if (s.winner) return s.winner;
    const m = s.mission, blue = s.units.filter(u => u.side === 'blue' && !D(u).decoy && !u.strand), red = s.units.filter(u => u.side === 'red');   // 合流前の孤立部隊は戦力に数えない
    // 反動などの相打ちでは、ミッションの達成を全滅より先に見る（最後の1体が敵の最後の1体を倒して倒れても勝ち）
    if (m.type === 'capture' && m.points.every(p => p.owner === 'blue')) finish(s, 'blue', 'mission');
    else if (m.type === 'annihilate' && !red.length && !s.waves.length) finish(s, 'blue', 'mission');
    else if (IK.MISSIONS[m.type].flag && s.flagDead) finish(s, 'blue', 'mission');
    else if (IK.MISSIONS[m.type].hold && !red.length && !s.waves.length) finish(s, 'blue', 'mission');
    if (!s.winner && m.type === 'escort' && !E.get(s, m.convoyId)) finish(s, 'red', 'convoy');
    if (!s.winner && m.type === 'rescue' && !E.get(s, m.survId)) finish(s, 'red', 'survivor');
    if (!s.winner && m.type === 'holdout' && m.points.every(p => p.owner === 'red')) finish(s, 'red', 'forts');
    if (!s.winner && m.type === 'escape' && blue.length + (s.escaped || 0) < m.need) finish(s, 'red', 'wipe');
    if (!s.winner && !blue.length) finish(s, 'red', 'wipe');
    return s.winner;
  };
  // 手番を終える側の占領・本陣判定
  E.settle = function (s, side) {
    for (const p of s.mission.points || []) {
      const holder = s.units.find(u => u.side === side && grounded(u) && onPoint(u, p));
      if (holder) p.owner = side;
    }
    if (side === 'red' && s.units.some(u => u.side === 'red' && grounded(u) && onPoint(u, s.hq))) finish(s, 'red', 'hq');
    const m = s.mission;
    if (side === 'blue' && !s.winner) {
      if (m.type === 'escort') { const c = E.get(s, m.convoyId); if (c && m.exit.some(p => onPoint(c, p))) finish(s, 'blue', 'mission'); }
      else if (m.type === 'escape') {   // 出口でターンを終えた部隊は脱出する（倒れた扱いにしない）
        for (const u of s.units.filter(x => x.side === 'blue' && !D(x).decoy && m.exit.some(p => onPoint(x, p)))) { s.units.splice(s.units.indexOf(u), 1); s.escaped = (s.escaped || 0) + 1; if (!u.by) perfOf(s, u).e = 1; if (u.rid !== undefined) { (s.escapedRid = s.escapedRid || []).push(u.rid); (s.escapedHp = s.escapedHp || {})[u.rid] = u.hp / u.maxhp; } }
        if ((s.escaped || 0) >= m.need) finish(s, 'blue', 'mission');
      } else if (m.type === 'raid' && s.units.some(u => u.side === 'blue' && grounded(u) && onPoint(u, m.target))) finish(s, 'blue', 'mission');
      else if (m.type === 'rescue') {   // 救出（§9w）: 地上部隊が隣でターンを終えると合流。合流した孤立部隊が本陣（周囲 1 マスも可）でターンを終えれば勝ち
        const c = E.get(s, m.survId);
        if (c && c.strand && s.units.some(u => u !== c && u.side === 'blue' && grounded(u) && !D(u).rescue && E.cells(u).some(p => H.dist(p, c) <= 1))) { c.strand = 0; m.met = s.turn; s._vis = null; }
        else if (c && !c.strand && H.dist(c, s.hq) <= 1) finish(s, 'blue', 'mission');
      }
    }
  };
  E.resign = function (s) { if (s.winner) return; log(s, ['r']); finish(s, 'red', 'resign'); };

  // 進行率 0〜1（投了・敗北の点数に使う）
  E.progress = function (s) {
    if (s.winner === 'blue') return 1;
    const m = s.mission, kill = s.stats.enemyCost ? Math.min(1, s.stats.dead.red / s.stats.enemyCost) : 0;
    let mp = 0;
    if (m.type === 'capture') mp = m.points.filter(p => p.owner === 'blue').length / m.points.length;
    else if (m.type === 'annihilate') mp = kill;
    else if (IK.MISSIONS[m.type].flag) { const f = E.get(s, m.flagId); mp = f ? 1 - f.hp / f.maxhp : 1; }
    else if (IK.MISSIONS[m.type].hold) mp = Math.min(1, (s.turn - 1) / m.turns);
    else if (m.type === 'escort') { const c = E.get(s, m.convoyId); mp = c ? 1 - Math.min(...m.exit.map(p => H.dist(c, p))) / Math.max(1, H.dist(s.hq, m.exit[0])) : 0; }
    else if (m.type === 'escape') mp = Math.min(1, (s.escaped || 0) / m.need);
    else if (m.type === 'rescue') { const c = E.get(s, m.survId), d0 = Math.max(1, m.d0 || 1);
      if (c && c.strand) { const g = s.units.filter(u => u.side === 'blue' && grounded(u) && !D(u).rescue); mp = g.length ? 0.4 * Math.max(0, 1 - (Math.min(...g.map(u => H.dist(u, c))) - 1) / d0) : 0; }
      else if (c) mp = 0.5 + 0.5 * Math.max(0, 1 - (H.dist(c, s.hq) - 1) / d0); }
    else if (m.type === 'raid') { const g = s.units.filter(u => u.side === 'blue' && grounded(u)); mp = g.length ? 1 - Math.min(...g.map(u => H.dist(u, m.target))) / Math.max(1, H.dist(s.hq, m.target)) : 0; }
    return Math.max(kill, mp);
  };

  E.armyValue = (s, side) => s.units.filter(u => u.side === side).reduce((a, u) => a + (D(u).cost || 1) * u.hp / u.maxhp, 0);

  // 広い地図の敵の塊を動かす: 自軍が近づく・塊の誰かが傷ついた・（防衛の）時間が来た。乱数もログも使わず、状態だけで決まる
  E.wake = function (s, gid) { for (const u of s.units) if (u.grp === gid) u.dorm = false; const g = (s.groups || []).find(x => x.id === gid); if (g) g.active = true; };
  E.wakeCheck = function (s) {
    for (const g of s.groups || []) {
      if (g.active) continue;
      const mem = s.units.filter(u => u.grp === g.id);
      if (!mem.length) { g.active = true; continue; }
      const blues = s.units.filter(u => u.side === 'blue');
      if ((g.wakeTurn && s.turn >= g.wakeTurn) || mem.some(m => m.hp < m.maxhp || blues.some(b => E.unitDist(b, b, m) <= IK.WAKE_DIST))) E.wake(s, g.id);
    }
  };
  function spawnWave(s) {
    for (let i = s.waves.length - 1; i >= 0; i--) {
      const w = s.waves[i]; if (w.turn > s.turn) continue;
      const left = [];
      for (const type of w.types) {
        const cells = []; for (let row = 0; row <= (IK.UNITS[type].cells ? 3 : 1); row++) for (let c = 0; c < IK.W; c++) cells.push(H.fromOffset(c, row));
        const ok = cells.filter(p => E.fits(s, type, p.q, p.r) && E.cellsAt(type, p.q, p.r).every(c => !E.unitAt(s, c.q, c.r)));
        if (!ok.length) { left.push(type); continue; } // 置けなければ次のターンに持ち越す
        const p = ok[Math.floor(E.rand(s) * ok.length)], u = E.spawn(s, type, p.q, p.r, null, { hpMul: w.hpMul }); u.done = false;
      }
      if (left.length) { w.types = left; w.turn = s.turn + 1; } else s.waves.splice(i, 1);
    }
  }

  E.endTurn = function (s) {
    if (s.winner) return;
    log(s, ['e']);
    for (const u of s.units) if (u.side === s.side) { u.from = null; if (u.buf && u.buf.kind === 'att') u.buf = null; }   // 攻撃用の特殊能力はこのターンだけ
    E.settle(s, s.side); E.checkWin(s); if (s.winner) return;
    s.side = s.side === 'blue' ? 'red' : 'blue';
    if (s.side === 'blue') {
      s.turn++;
      if (s.turn > s.mission.turns) { const mm = s.mission; if (mm.type === 'defense') finish(s, 'blue', 'survive');
        else if (mm.type === 'holdout') { if (mm.points.filter(p => p.owner === 'blue').length >= Math.ceil(mm.points.length / 2)) finish(s, 'blue', 'survive'); else finish(s, 'red', 'timeout'); }
        else finish(s, 'red', 'timeout'); return; }
    }
    const side = s.side;
    for (const u of s.units) if (u.side === side) u.lit = false;
    const evT = Math.max(3, Math.round(s.mission.turns * 0.3)); s.note = null;
    if (evOf(s) === 'collapse' && side === 'blue' && s.turn === evT) {   // 橋が1本崩れる（誰も立っていない橋から E.rand で選ぶ）
      const bs = Object.keys(s.tiles).filter(k => s.tiles[k] === 'bridge' && !E.unitAt(s, ...k.split(',').map(Number))).sort();
      if (bs.length) { const k = bs[Math.floor(E.rand(s) * bs.length)]; s.tiles[k] = 'water'; s._vis = null; s.note = '橋が崩れた！'; }
    }
    const dropNow = evOf(s) === 'supply' && s.turn === evT;
    if (dropNow && side === 'blue') s.note = '補給投下！';
    if (side === 'red') { E.wakeCheck(s); spawnWave(s); }
    for (const u of s.units) {
      if (u.side !== side) continue;
      const d = D(u);
      u.done = !!u.strand; u.moved = false; u.from = null; u.abUndo = null;   // 合流前の孤立部隊は動かない
      if (u.tur) for (const T of u.tur) { if (T.hurt) T.hurt = 0; else T.chg = Math.min(T.chg + 1, d.turrets[0].charge); }   // 砲塔の溜め
      if (E.chargeOf(u)) { if (u.hurt) u.hurt = 0; else u.chg = Math.min((u.chg || 0) + 1, E.chargeOf(u).charge); }   // 攻撃を受けなかったターンは、溜めが 1 増える
      if (u.buf && u.buf.kind === 'def') u.buf = null; if (u.cd > 0) u.cd--;   // 防御用の特殊能力は次の自分のターンまで。再使用までの数を進める
      const cs = E.cells(u), onSupply = cs.some(c => { const t = E.terrainAt(s, c.q, c.r); return t === 'city' || t === 'fort'; });
      const nearHq = side === 'blue' && E.ptDist(u, s.hq) <= IK.HQ_RESUPPLY;
      if (nearHq || onSupply || dropNow) { u.ammo = E.maxAmmo(u); u.fuel = E.maxFuel(u); if (d.mp) u.mp = d.mp; }
      else {
        if (d.mp) u.mp = Math.min(d.mp, u.mp + IK.MP_REGEN);
        if (side === 'red' && d.ammo < 99 && !E.chargeOf(u)) u.ammo = Math.min(E.maxAmmo(u), u.ammo + IK.RED_AMMO_REGEN);
      }
      if (onSupply) u.hp = Math.min(u.maxhp, u.hp + IK.CITY_HEAL);
    }
    for (const h of s.units) {
      const hd = D(h); if (h.side !== side || !hd.heal) continue;
      for (const o of s.units) {
        if (o === h || o.side !== side || E.unitDist(h, h, o) !== 1) continue;
        if (hd.healKinds && !hd.healKinds.includes(D(o).kind)) continue;
        o.hp = Math.min(o.maxhp, o.hp + hd.heal);
      }
    }
    if (side === 'red') {
      for (const h of s.units) { // ヒュドラの再生: 2 ターンごとに首 1 本、毎ターン HP 回復
        const hd = D(h); if (h.side !== 'red' || !hd.heads) continue;
        h.hp = Math.min(h.maxhp, h.hp + (hd.regen || 0)); if (s.turn % 2 === 0 && h.heads < hd.heads) h.heads++;
      }
      for (const b of s.units.slice()) {
        const bd = D(b); if (b.side !== 'red' || !bd.summon || b.dorm) continue;   // 待機中の塊のボスは召喚しない
        if (s.units.filter(o => o.by === b.id).length >= bd.summonMax || (bd.summonEvery && s.turn % bd.summonEvery !== 0)) continue;
        const seen = {}, free = []; // 占有マス全体の周囲から探す（浮遊城は中心の隣がすべて自分のマス）
        for (const c of E.cells(b)) for (const p of H.neighbors(c.q, c.r)) { const k = H.key(p.q, p.r); if (seen[k]) continue; seen[k] = true; if (H.inMap(p.q, p.r) && E.fits(s, bd.summon, p.q, p.r) && !E.unitAt(s, p.q, p.r)) free.push(p); }
        if (!free.length) continue;
        const p = free[Math.floor(E.rand(s) * free.length)], n = E.spawn(s, bd.summon, p.q, p.r, null, { by: b.id }); n.done = true;
      }
    }
    E.checkWin(s);
  };

  // ---- 保存・再生
  E.serialize = s => JSON.stringify(s, (k, v) => (k === '_vis' ? undefined : v));
  E.restore = s => JSON.parse(s);
  // 行動ログを新しい戦闘へ再生する（opts は IK.battle.create の引数）
  E.replayOpts = o => Object.assign({}, o, { flank: o && o.flank ? 1 : 0, rally: o && o.rally ? 1 : 0 });   // 包囲の前（v0.18 まで）・旗手の前（v0.20.1 まで）の戦闘は、それなしで再生する
  E.replayTo = function (log, opts, n) {
    const s = IK.battle.create(E.replayOpts(opts)); s.log = [];
    for (let i = 0; i < Math.min(n === undefined ? log.length : n, log.length); i++) E.applyLog(s, log[i]);
    return s;
  };
  E.applyLog = function (s, a) {
    const u = typeof a[1] === 'number' ? E.get(s, a[1]) : null;
    if (typeof a[1] === 'number' && !u) return;
    if (a[0] === 'm') E.move(s, u, a[2], a[3]);
    else if (a[0] === 'u') E.undo(s, u);
    else if (a[0] === 'c') E.confirm(s, u);
    else if (a[0] === 'w') E.wait(s, u);
    else if (a[0] === 'x') E.ability(s, u);
    else if (a[0] === 'j') E.jump(s, u, a[2], a[3]);
    else if (a[0] === 'd') E.placeDecoy(s, u, a[2], a[3]);
    else if (a[0] === 'b') return E.boom(s, u);
    else if (a[0] === 'f') return E.fire(s, u, a[2]);
    else if (a[0] === 'k') return E.burst(s, u, a[2], a[3]);
    else if (a[0] === 't') E.turAim(s, u, a[2], a[3]);
    else if (a[0] === 'g') return E.turFire(s, u, a[2]);
    else if (a[0] === 's') { const t = a[2] === undefined ? undefined : s.units.find(x => x.id === a[2]); return a[2] !== undefined && !t ? null : E.supply(s, u, t); }
    else if (a[0] === 'a') { const t = E.get(s, a[2]); if (t) return E.attack(s, u, t, E.weaponsOf(u).find(w => w.id === a[3])); }
    else if (a[0] === 'e') E.endTurn(s);
    else if (a[0] === 'r') E.resign(s);
  };
})(globalThis);
