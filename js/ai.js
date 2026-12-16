// 貪欲法のAI（DOM なし）。step() は 1 アクションずつ進め、終わったら null を返す。
// 乱数は E.arand（AI 専用）。命中などの戦闘乱数を消費しないので、行動ログだけでリプレイできる。
(function (G) {
  const IK = G.IK, H = IK.hex, E = IK.engine, AI = {};
  IK.ai = AI;
  const D = u => IK.UNITS[u.type];
  const unitVal = u => (D(u).cost || 4) / u.maxhp; // 体力1あたりの価値
  // AIの強さ: 敵（赤）だけが難易度で変わる。青のAI（検査・観戦用）は常に標準＝シミュの物差しがぶれない
  // IK.AI_LEVEL = { blue, red } を入れると、検査用に両軍のAIの強さを指定できる（通常は未設定）
  const level = (s, side) => (IK.AI_LEVEL && IK.AI_LEVEL[side] != null) ? IK.AI_LEVEL[side] : side === 'red' ? (IK.DIFF[(s.opts && s.opts.diff) || 'normal'] || IK.DIFF.normal).ai : 1;
  const other = side => side === 'blue' ? 'red' : 'blue';
  // 敵の指揮官の個性: 難・極の赤AIだけ（易・普通と青のAIは従来どおり。乱数は使わず seed から決める）
  AI.personaIndex = s => { const o = s.opts || {}; if (o.persona !== undefined && o.persona !== null) return ((o.persona | 0) % IK.PERSONAS.length + IK.PERSONAS.length) % IK.PERSONAS.length; return (Math.imul((o.seed | 0) ^ 0x2545f491, 2654435761) >>> 0) % IK.PERSONAS.length; };
  AI.persona = (s, side) => (side === 'red' && level(s, 'red') >= 2 && !(IK.AI_OFF && IK.AI_OFF.persona)) ? IK.PERSONAS[AI.personaIndex(s)] : null;
  const grounded = u => !D(u).fly;

  // 速さ（v0.21.2）: 攻撃の評価（bestAttack）は、動いて撃てる範囲に見えている敵が 1 体もいない部隊では必ず「案なし」になる（乱数も使わない）ので、評価を飛ばす。
  // 見込み＝基準マス同士の距離 ≦ 移動力＋最長の射程＋自分の占有形の広がり＋敵の占有形の広がり（移動は 1 歩ごとに基準マスが 1 つ動くだけで、移動コストは 1 以上）。数が読めないときは飛ばさない
  const shapeCache = {};
  const shapeR = type => { let v = shapeCache[type]; if (v === undefined) { v = 0; for (const c of (IK.UNITS[type].cells || [])) v = Math.max(v, H.dist({ q: 0, r: 0 }, { q: c[0], r: c[1] })); shapeCache[type] = v; } return v; };
  function mayStrike(s, u, foes) {
    const ws = D(u).weapons;
    if (!ws.length || !foes.length) return false;
    let rm = 0; for (const id of ws) rm = Math.max(rm, IK.WEAPONS[id].rmax);
    const lim = E.movOf(s, u) + rm + shapeR(u.type);
    for (const o of foes) if (!(H.dist(u, o) > lim + shapeR(o.type))) return true;   // 数が読めない（NaN）ときも「見込みあり」になる
    return false;
  }

  // u の全 (移動先, 武器, 標的) を期待値で評価して最良の攻撃案を返す
  function bestAttack(s, u) {
    let best = null;
    const side = u.side, lv = level(s, side);
    const reach = E.reach(s, u), q0 = u.q, r0 = u.r, m0 = u.moved, ws = E.weaponsOf(u);
    const flagId = s.mission.flagId, P = AI.persona(s, side);
    const known = new Set(s.units.filter(o => o.side !== side && E.canSee(s, side, o)));   // 動く前に見えている敵だけを狙う（仮の移動先からの視界は使わない）
    for (const k in reach) {
      const [q, r] = k.split(',').map(Number), moved = (q !== q0 || r !== r0) || m0, pos = { q, r };
      u.q = q; u.r = r; u.moved = moved;
      for (const w of ws) {
        for (const t of E.targetsFor(s, u, pos, w, moved, known)) {
          const pv = E.preview(s, u, pos, t, w), dmg = Math.min(t.hp, pv.dmg);
          let score = pv.acc * dmg * unitVal(t);
          if (t.id === flagId && side === 'blue') score *= 1.8;
          if (pv.kill) score += pv.acc * (D(t).cost || 4) * 0.5;
          if (D(t).hate) score *= D(t).hate;
          if (D(t).rally && E.rallyOn(s) && lv >= 1) score *= 1.3;   // 旗手（鼓舞）は先に倒す   // ヘイトの高い部隊（次世代電子戦車）は優先して狙われる
          if (E.chargeOf(t) && (t.chg || 0) >= E.chargeOf(t).charge - 1) score *= 2.2;   // もうすぐ撃てる敵は、溜めを崩すために優先して撃つ
          if (lv >= 2 && t.hp < t.maxhp) score *= 1 + 0.4 * (1 - t.hp / t.maxhp); // 集中攻撃: 傷ついた敵を優先
          score -= pv.acc * pv.recoil * unitVal(u) * 0.9;
          if (pv.counter && lv >= 1) score -= (pv.kill ? 1 - pv.acc : 1) * pv.counter.acc * Math.min(u.hp, pv.counter.dmg) * unitVal(u) * 0.9;
          if (lv >= 2 && IK.AI_ON && IK.AI_ON.expo && TC) score -= 0.03 * threatReal(pos) * (1 + 1.5 * (1 - u.hp / u.maxhp)) * unitVal(u) * u.maxhp / 8;   // 撃った後に他の敵の射程に晒される分
          if (P && P.ranged && w.rmax > 1 && E.unitDist(u, pos, t) >= w.rmax) score += P.ranged * dmg * unitVal(t);   // 狙撃型: 射程いっぱいからの攻撃を好む
          if (P && P.prio !== 1 && (D(t).heal || (D(t).weapons || []).some(wn => IK.WEAPONS[wn] && IK.WEAPONS[wn].rmax >= 3))) score *= P.prio;
          if (w.cost) score -= 0.15; // 弾薬・魔力は温存気味に
          score += E.coverOf(s, u, q, r) * 0.5 + E.arand(s) * 0.01;
          if (!best || score > best.score) best = { score, q, r, t, w };
        }
      }
    }
    u.q = q0; u.r = r0; u.moved = m0;
    return best;
  }

  // ===== 難しいAI（lv>=2）用 =====
  // 検査用: IK.AI_OFF = { mem, thr, spot, expl, arty, scr, ord, expo } で難しいAIの機能を個別に切る（通常は未設定）
  const F = k => !(IK.AI_OFF && IK.AI_OFF[k]);   // 既定は有効。IK.AI_ON は既定で切っている機能（expo）を試すとき用
  const maxRange = u => Math.max(...E.weaponsOf(u).map(w => w.rmax));
  const isSpotter = u => D(u).vis >= 4;                                      // 索敵役（偵察車・斥候・ドローン）
  const fragile = u => !!E.chargeOf(u) || !!D(u).jam || !!D(u).rally || !!D(u).heal || !!D(u).supplier || maxRange(u) >= 3 || isSpotter(u);      // 守られるべき部隊（砲兵・魔導士・癒し手・索敵役）
  const isArty = u => maxRange(u) >= 4;
  const visFoes = (s, side) => s.units.filter(o => o.side !== side && E.canSee(s, side, o));

  // 記憶: 見失った敵の最後の位置。見えたら更新、その位置が今は見えているのにいなければ忘れる。5ターンで忘れる
  function remember(s, side) {
    s._memo = s._memo || {}; const mm = s._memo[side] = s._memo[side] || {};
    const vis = E.visSet(s, side);
    for (const o of s.units) if (o.side !== side && E.canSee(s, side, o)) mm[o.id] = { q: o.q, r: o.r, t: s.turn };
    for (const id in mm) {
      const o = E.get(s, +id);
      if (!o) { delete mm[id]; continue; }
      if (E.canSee(s, side, o)) continue;
      if (vis.has(H.key(mm[id].q, mm[id].r)) || s.turn - mm[id].t > 5) delete mm[id];
    }
  }
  const ghosts = (s, side) => { const mm = (s._memo && s._memo[side]) || {}; return Object.keys(mm).filter(id => { const o = E.get(s, +id); return o && !E.canSee(s, side, o); }).map(id => ({ id: +id, q: mm[id].q, r: mm[id].r, ghost: true })); };

  // 実際の脅威: 見えている敵が次の手番にどのマスをどれだけ撃てるか。敵の到達範囲は ZOC・占有込み（E.reach）で、移動後に撃てない武器は動かない場合だけ
  let TC = null, tcSig = '';
  function buildThreat(s, side) {
    const sig = ((s.opts && s.opts.seed) || 0) + ':' + ((s.opts && (s.opts.event || s.opts.map || s.opts.stage)) || '') + ':' + s.turn + side + s.units.map(u => u.id + ':' + u.q + ',' + u.r + ',' + u.hp).join('|');
    if (sig === tcSig && TC) return TC;
    TC = new Map(); tcSig = sig;
    for (const o of visFoes(s, side)) {
      const reach = E.reach(s, o), val = new Map(), hpf = o.hp / o.maxhp;
      for (const k in reach) {
        const [q, r] = k.split(',').map(Number), moved = q !== o.q || r !== o.r;
        for (const w of E.weaponsOf(o)) {
          if (!E.usable(o, w, moved)) continue;
          const v = w.atk * w.acc * hpf;
          for (const c of H.ring({ q, r }, w.rmin, w.rmax)) { const kk = H.key(c.q, c.r); if ((val.get(kk) || 0) < v) val.set(kk, v); }
        }
      }
      TC.set(o.id, val);
    }
    return TC;
  }
  const threatReal = pos => { let t = 0; if (!TC) return t; const k = H.key(pos.q, pos.r); for (const m of TC.values()) t += m.get(k) || 0; return t; };
  const nearestOf = (arr, p) => arr.reduce((b, o) => { const d = H.dist(o, p); return !b || d < b.d ? { o, d } : b; }, null);

  const SWEEP = [[4, 1], [1, 2], [7, 2], [4, 3]];
  // 広い地図: 地図全体に点を並べ、自軍が一度近づいた点は「調べ済み」にして、まだの点を順に探す
  function sweepGrid() {
    const pts = [];
    for (const fr of [0.08, 0.2, 0.32, 0.44, 0.56, 0.68]) for (const fc of [0.15, 0.4, 0.62, 0.85]) pts.push(H.fromOffset(Math.round((IK.W - 1) * fc), Math.round((IK.H - 1) * fr)));
    return pts;
  }
  function sweepGoal(s, u) {
    if (IK.W !== 9 || IK.H !== 11) {
      const pts = sweepGrid(), done = ((s._swept = s._swept || {})[u.side] = (s._swept[u.side] || {}));
      for (const p of pts) if (s.units.some(o => o.side === u.side && H.dist(o, p) <= 3)) done[H.key(p.q, p.r)] = 1;
      let pool = pts.filter(p => !done[H.key(p.q, p.r)]);
      if (!pool.length) { s._swept[u.side] = {}; pool = pts; }
      pool.sort((a, b) => H.dist(u, a) - H.dist(u, b));
      return pool[u.id % Math.min(pool.length, 3)];   // 近い 3 点に部隊を散らして、手分けして探す
    }
    const pts = SWEEP.map(([c, r]) => H.fromOffset(c, r));
    const unseen = pts.filter(p => !s.units.some(o => o.side === u.side && H.dist(o, p) <= 2));
    const pool = unseen.length ? unseen : pts;
    return pool.sort((a, b) => H.dist(u, a) - H.dist(u, b))[0];
  }

  // u の目標地点（移動の行き先）
  function goalFor(s, u) {
    const d = D(u), side = u.side, foeSide = other(side), m = s.mission;
    const smart = level(s, side) >= 2;
    const seenNow = s.units.filter(o => o.side === foeSide && E.canSee(s, side, o));
    const seen = smart && F('mem') ? seenNow.concat(ghosts(s, side)) : seenNow;   // 難しいAIは、見失った敵の最後の位置も追う
    const nearest = arr => arr.slice().sort((a, b) => H.dist(u, a) - H.dist(u, b))[0];
    if (side === 'red') {
      const Pr = AI.persona(s, 'red');
      if (level(s, 'red') >= 2 && u.hp < u.maxhp * (Pr ? Pr.retreat : 0.4) && !d.heal) { // 撤退: 癒し手の近く、いなければ味方の後方へ
        const hl = s.units.filter(o => o.side === 'red' && D(o).heal && o !== u);
        if (hl.length) return nearest(hl);
      }
      if (m.type === 'rescue') { const c = E.get(s, m.survId); if (c && !c.strand && E.canSee(s, side, c) && H.dist(u, c) <= 8) return c; }   // 救出: 合流した孤立部隊を追う
      if (m.type === 'capture' && grounded(u) && !d.boss) { // 奪われた砦を取り返す
        const lost = m.points.filter(p => p.owner === 'blue');
        if (lost.length && (!seen.length || H.dist(u, nearest(lost)) <= 4)) return nearest(lost);
      }
      if (d.heal) {
        const hurt = s.units.filter(o => o.side === side && o !== u && o.hp < o.maxhp);
        const pool = hurt.length ? hurt : s.units.filter(o => o.side === side && o !== u && !D(o).heal);
        const g = nearest(pool); if (g) return g;
      }
      if (m.type === 'holdout' && grounded(u)) { const f = m.points.filter(p => p.owner !== 'red'); if (f.length && (!seen.length || H.dist(u, nearest(f)) <= 6)) return nearest(f); }   // 拠点を奪いに来る
      if (m.type === 'raid' && !seen.length) return m.target;   // 敵司令部を守る
      if (IK.MISSIONS[m.type].hold || !seen.length) return s.hq;
      return nearest(seen);
    }
    // 連合（検査用AI／観戦）
    if ((E.needsSupply(u) || (d.fuel < 99 && u.fuel <= E.movOf(s, u))) && s.hq && !(IK.W > 9 && H.dist(u, s.hq) > 12 && !D(u).supplier)) return s.hq;   // 広い地図で本陣が遠いときは戻らず探索を続ける
    if (d.supplier) {   // 補給部隊: 補給が要る味方へ。いなければ前線の味方についていく
      const need = s.units.filter(o => o.side === side && o !== u && !D(o).supplier && (o.hp < o.maxhp || (D(o).ammo < 99 && o.ammo < E.maxAmmo(o)) || (D(o).fuel < 99 && o.fuel < E.maxFuel(o))));
      const g = nearest(need.length ? need : s.units.filter(o => o.side === side && o !== u && !D(o).supplier));
      if (g) return g;
    }
    if (m.type === 'rescue') {   // 救出（§9w）: 地上部隊は孤立部隊へ。合流したら孤立部隊は本陣へ、ほかは近くの敵を払いながら付き添う
      const c = E.get(s, m.survId);
      if (c && u === c) return H.dist(c, s.hq) <= 1 ? null : s.hq;
      if (c && c.strand && grounded(u)) { const f = seen.filter(o => H.dist(u, o) <= 3); return f.length ? nearest(f) : c; }
      if (c && !c.strand) { const f = seen.filter(o => H.dist(c, o) <= 5); return f.length ? nearest(f) : (H.dist(u, c) <= 2 ? s.hq : c); }
    }
    if (m.exit && (m.type === 'escape' || d.convoy)) { const ex = m.exit.slice().sort((a, b) => H.dist(u, a) - H.dist(u, b))[0]; if (d.convoy && s.turn < 9 && seen.some(o => H.dist(u, o) <= 3)) return null; return ex; }   // 脱出は全員が出口へ。輸送隊も出口へ（近くに敵が見えるときは待つ）
    if (m.type === 'escort') { if (seen.length) return nearest(seen); const ex = m.exit.slice().sort((a, b) => H.dist(u, a) - H.dist(u, b))[0]; return H.dist(u, ex) <= 3 ? null : ex; }   // 出口の近くでは立ちふさがらない   // 護衛の部隊: 敵を払いながら出口の方へ
    if (m.type === 'raid' && grounded(u)) return m.target;
    if (m.type === 'holdout') { const lost = m.points.filter(p => p.owner !== 'blue'); if (lost.length && grounded(u)) return nearest(lost); const near = seen.filter(f => m.points.some(p => H.dist(f, p) <= 6)); if (near.length) return nearest(near); return m.points[u.id % m.points.length]; }
    if (m.type === 'capture' && grounded(u)) {
      const open = m.points.filter(p => p.owner !== 'blue');
      if (open.length) return nearest(open);
    }
    if (IK.MISSIONS[m.type].hold && m.type !== 'holdout') return seen.length && H.dist(seen[0], s.hq) <= 8 ? nearest(seen) : s.hq;
    if (IK.MISSIONS[m.type].flag) { const f = E.get(s, m.flagId); if (f && E.canSee(s, side, f)) return f; if (smart && f) { const g = seen.find(x => x.id === f.id); if (g) return g; } }
    if (seen.length) return nearest(seen);
    return sweepGoal(s, u);
  }

  function advance(s, u) {
    const d = D(u), side = u.side, goal = goalFor(s, u), smart = level(s, side) >= 2, P = AI.persona(s, side);
    if (!goal) return;
    const reach = E.reach(s, u), maxR = maxRange(u);
    const rallyFr = d.rally && E.rallyOn(s) ? s.units.filter(o => o.side === side && o !== u && !o.dorm && !D(o).decoy && (D(o).weapons || []).length) : null;
    // 難しいAIの材料: 見えている敵・記憶した敵・味方の前線・今見えている範囲
    const foes = smart ? visFoes(s, side) : [], known = smart ? foes.concat(ghosts(s, side)) : [];
    const vis0 = smart ? E.visSet(s, side) : null, friends = smart ? s.units.filter(o => o.side === side && o !== u) : [];
    let front = 99;   // 味方の前衛（脆くない部隊）の、最も敵に近い距離
    const fInfo = [];   // 速さ（v0.21.2）: 味方ごとの「脆いか」「いちばん近い敵までの距離」を、マスごとに数え直さず 1 回だけ数える（難しいAIの前衛の壁・砲兵の位置取りで使う）
    if (smart && known.length) for (const f of friends) { const fr = fragile(f), nd = nearestOf(known, f).d; fInfo.push({ f, fr, nd }); if (!fr) front = Math.min(front, nd); }
    const bdSet = smart ? beamDangerSet(s, side) : null;   // 溜め中の敵の直線上のマス（マスごとに全部隊を調べ直さない）
    const spotNear = smart && F('spot') && isSpotter(u) && foes.length > 0, explore = smart && F('expl') && isSpotter(u) && !foes.length;
    let best = null;
    for (const k in reach) {
      const [q, r] = k.split(',').map(Number), p = { q, r };
      let score = (spotNear ? -0.15 : -1) * (P ? P.dist : 1) * H.dist(p, goal) + E.coverOf(s, u, q, r) * 0.5 * (P ? P.def : 1) + E.arand(s) * 0.05;
      if (maxR > 1 && !d.heal) score += Math.min(H.dist(p, goal), maxR + 1) === maxR ? 1 : 0; // 射程ぎりぎりを好む
      if (rallyFr) { let n = 0; for (const o of rallyFr) if (E.unitDist(o, o, { type: u.type, q, r }) <= IK.RALLY_R) n++; score += 0.7 * Math.min(4, n) + (H.dist(p, goal) <= 1 ? -1.5 : 0); }   // 旗手: 味方の多い所（鼓舞の範囲）に立ち、敵には張り付かない
      if (smart && bdSet.has(k)) score -= 4;   // 溜め中の敵の直線上は避ける
      if (smart) {
        // 実際の脅威（ZOC・占有込みの到達範囲）が大きい場所は避ける。弱った部隊・脆い部隊ほど強く
        const th = F('thr') ? threatReal(p) : 0, frail = 1 + 1.5 * (1 - u.hp / u.maxhp) + (fragile(u) ? 0.6 : 0);
        score -= 0.06 * (P ? P.thr : 1) * th * frail / Math.max(1, u.maxhp / 8);
        if (P && P.flank && foes.length && !d.heal) {   // 包囲型: 敵の近くで、味方から離れた側面に回る
          const nf = nearestOf(foes, p); if (nf.d <= 3) { let fm = 3; for (const f of friends) if (H.dist(f, nf.o) <= 3) fm = Math.min(fm, H.dist(p, f)); score += P.flank * Math.min(3, fm); }
        }
        if (spotNear) score -= 0.9 * Math.abs(nearestOf(foes, p).d - (u.vis - 1));            // 索敵役: 敵が見える距離（視界-1）を保つ
        if (explore) { let n = 0; for (const c of H.ring(p, 0, u.vis)) if (!vis0.has(H.key(c.q, c.r))) n++; score += 0.35 * n; }   // 探索: まだ見えていない範囲が広い場所
        if (F('arty') && isArty(u) && known.length) {                                                      // 砲兵: 前衛の後ろで、射程に敵が入る位置
          const dE = nearestOf(known, p).d;
          if (dE < front) score -= 0.8 * (front - dE);
          if (dE > maxR + 1) score -= 0.5 * (dE - (maxR + 1));
        }
        if (F('scr') && !fragile(u) && known.length) {                                                    // 前衛: 敵と脆い味方の間に立って壁になる（ZOC で止める）
          const dE = nearestOf(known, p).d; let cnt = 0;
          for (const fi of fInfo) if (fi.fr && H.dist(fi.f, p) <= 3 && dE < fi.nd) cnt++;
          score += 0.5 * Math.min(2, cnt);
        }
      }
      // 赤は本陣のマスに入れれば占領＝勝ち
      if (u.side === 'red' && grounded(u) && E.cellsAt(u.type, q, r).some(c => c.q === s.hq.q && c.r === s.hq.r)) score += 50;
      // 青は拠点に乗って占領する
      if (u.side === 'blue' && s.mission.type === 'capture' && grounded(u) && s.mission.points.some(p2 => p2.owner !== 'blue' && p2.q === q && p2.r === r)) score += 8;
      if (!best || score > best.score) best = { score, q, r };
    }
    if (best) E.move(s, u, best.q, best.r);
  }

  const needScore = o => (1 - o.hp / o.maxhp) * 2 + ((D(o).ammo < 99 && o.ammo < E.maxAmmo(o)) ? 1 : 0) + ((D(o).fuel < 99 && o.fuel < E.maxFuel(o)) ? 0.7 : 0);
  // 補給部隊: 到達できるマスのうち、隣の味方の「足りなさ」が最も大きいマスへ動いて補給する。なければ歩いて追従し、待機
  function supplyPlan(s, u) {
    const reach = E.reach(s, u), q0 = u.q, r0 = u.r, from = { q: q0, r: r0 };
    let best = null;
    for (const k in reach) {
      const [q, r] = k.split(',').map(Number), ts = E.supplyTargets(s, u, { q, r });
      if (!ts.length) continue;
      let tb = null; for (const o of ts) { const v = needScore(o); if (!tb || v > tb.v) tb = { o, v }; }   // 1 体だけ選べるので、その場所で一番足りない味方を選ぶ
      const sc = tb.v - 0.02 * H.dist({ q, r }, from);
      if (sc > 0.45 && (!best || sc > best.sc)) best = { q, r, sc, t: tb.o };
    }
    if (best) {
      E.move(s, u, best.q, best.r);
      const res = E.supply(s, u, best.t);
      if (res) return { kind: 'supply', unit: u, from, res };
    }
    advance(s, u);
    if (!u.done && s.units.includes(u)) E.wait(s, u);
    return { kind: 'move', unit: u, from };
  }
  // チャージ武器の部隊: 撃てるとき、味方を巻き込まず、敵（コストの合計）が 2 以上になる方向があれば撃つ。なければ通常の動き（溜めは動いても減らない）
  const bval = t => D(t).cost || 1;
  function beamFire(s, u, from) {
    if (!E.canFire(s, u)) return null;
    const side = u.side; let best = null;
    for (let dir = 0; dir < 6; dir++) {
      let v = 0, ally = false;
      for (const t of E.beamHits(s, u, dir)) { if (t.side === side) { ally = true; break; } if (E.canSee(s, side, t)) v += bval(t); }
      if (!ally && (!best || v > best.v)) best = { dir, v };
    }
    if (!best || best.v < 2) return null;
    const res = E.fire(s, u, best.dir);
    return res ? { kind: 'beam', unit: u, from, res } : null;
  }
  // 着弾点指定（大臼砲など）: 動く前の位置から、射程内の中心のマスを全部試す。見えている敵だけを数え（中心 1・周囲 splash）、味方が入る所は撃たない。価値 2 以上で撃つ
  function burstFire(s, u) {
    if (!E.canBurst(s, u)) return null;
    const side = u.side, sp = E.burstWeapon(u).splash; let best = null;
    for (const c of E.burstCenters(s, u)) {
      let v = 0, ally = false;
      for (const h of E.burstHits(s, u, c.q, c.r)) { if (h.unit.side === side) { ally = true; break; } if (E.canSee(s, side, h.unit)) v += bval(h.unit) * (h.center ? 1 : sp); }
      if (!ally && (!best || v > best.v)) best = { c, v };
    }
    if (!best || best.v < 2) return null;
    const res = E.burst(s, u, best.c.q, best.c.r);
    return res ? { kind: 'burst', unit: u, from: { q: u.q, r: u.r }, res } : null;
  }
  // 見えている溜め中の敵の直線上にいる（撃たれる）マスか
  // v0.21.2: 見えている「もうすぐ撃てる」敵の直線のマス全部（以前は、マスごとに全部隊を調べていた。結果は同じ）
  const beamDangerSet = (s, side) => {
    const set = new Set();
    for (const f of s.units) if (f.side !== side && D(f).beam && (f.chg || 0) >= D(f).beam.charge - 1 && E.canSee(s, side, f)) for (let d = 0; d < 6; d++) for (const c of E.beamCells(s, f, d)) set.add(H.key(c.q, c.r));
    return set;
  };
  AI.step = function (s) {
    if (s.winner) return null;
    const side = s.side, foeSide = other(side), lv = level(s, side);
    const foes = s.units.filter(o => o.side === foeSide);
    const ddMemo = new Map();   // 速さ: 部隊ごとの「いちばん近い敵までの距離」は 1 回だけ数える
    const dd = u => { let v = ddMemo.get(u); if (v === undefined) { v = foes.length ? Math.min(...foes.map(f => H.dist(u, f))) : 0; ddMemo.set(u, v); } return v; };
    if (lv >= 2) { remember(s, side); buildThreat(s, side); } else TC = null;   // 難しいAIだけ、記憶と実際の脅威を使う
    const spotFirst = lv >= 2 && F('ord') && !visFoes(s, side).length;   // 敵が見えないときは索敵役を先に動かし、見えた情報で残りの部隊が動く
    const todo = s.units.filter(u => u.side === side && !u.done && !u.dorm).sort((a, b) => (spotFirst ? (isSpotter(b) ? 1 : 0) - (isSpotter(a) ? 1 : 0) : 0) || dd(a) - dd(b) || a.id - b.id);
    if (!todo.length) return null;
    let u = todo[0], atk;
    const sup = todo.find(c => D(c).supplier && !c.dorm);   // 補給部隊（連合の検査用AI／観戦）は、補給できるなら先に補給する
    if (sup && side === 'blue') {
      const r = supplyPlan(s, sup);
      if (r) return r;
    }
    for (const c of s.units) if (c.side === side && c.tur && !c.dorm) for (let i = 0; i < c.tur.length; i++) {   // ボスの砲塔: 狙い済みなら撃つ。溜まったら、味方を巻き込まず敵が最も多い方向を狙う（撃つのは次のターン）
      const from = { q: c.q, r: c.r };
      if (E.canTurFire(s, c, i)) { const r = E.turFire(s, c, i); if (r) return { kind: 'turfire', unit: c, from, res: r }; }
      else if (E.turReady(c, i) && c.tur[i].aim === null) {
        let best = null;
        for (let dir = 0; dir < 6; dir++) { let v = 0, ally = false; for (const t of E.turHits(s, c, i, dir)) { if (t.side === side) { ally = true; break; } if (E.canSee(s, side, t)) v += bval(t); } if (!ally && v > 0 && (!best || v > best.v)) best = { dir, v }; }
        if (best && E.turAim(s, c, i, best.dir)) return { kind: 'aim', unit: c, from, turret: i, dir: best.dir };
      }
    }
    for (const c of todo) if (D(c).beam && !c.dorm && E.canFire(s, c)) { const r = beamFire(s, c, { q: c.q, r: c.r }); if (r) return r; }   // 撃てる部隊は、まず撃てる列を探す
    for (const c of todo) if (D(c).burst && !c.dorm && E.canBurst(s, c)) { const r = burstFire(s, c); if (r) return r; }   // 着弾点指定は動く前に撃つ（移動後は撃てない）
    if (lv >= 2 && F('best')) {   // 難しいAI: 全部隊の攻撃案を比べ、最も得な攻撃から順に実行する
      let bu = null, ba = null;
      const seenFoes = visFoes(s, side);   // bestAttack の known と同じ（動く前に見えている敵）
      for (const c of todo) { if (!mayStrike(s, c, seenFoes)) continue; const a = bestAttack(s, c); if (a && a.score > -0.3 && (!ba || a.score > ba.score)) { ba = a; bu = c; } }
      if (bu) { u = bu; atk = ba; } else atk = null;
    } else atk = mayStrike(s, u, visFoes(s, side)) ? bestAttack(s, u) : null;
    const from = { q: u.q, r: u.r };
    const skip = lv === 0 && atk && E.arand(s) < 0.25; // 易は取りこぼす
    if (atk && atk.score > -0.3 && !skip) {
      E.move(s, u, atk.q, atk.r);
      const res = E.attack(s, u, atk.t, atk.w);
      if (res) return { kind: 'attack', unit: u, from, target: atk.t, weapon: atk.w, res };
      if (!u.done && s.units.includes(u)) E.wait(s, u);   // 見えない敵に阻まれて届かなかった
      return { kind: 'move', unit: u, from };
    }
    advance(s, u);
    if (D(u).beam && !u.done && s.units.includes(u)) { const r = beamFire(s, u, from); if (r) return r; }   // 動いたあとの位置からも撃てる
    if (!u.done && s.units.includes(u)) E.wait(s, u);
    return { kind: 'move', unit: u, from };
  };

  // 1 ターン分を最後まで進める（検査用）
  AI.playTurn = function (s) {
    const side = s.side; let guard = 0;
    while (s.side === side && !s.winner && guard++ < 200) { if (!AI.step(s)) break; }
    if (!s.winner && s.side === side) E.endTurn(s);
  };
})(globalThis);
