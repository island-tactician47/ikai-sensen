// 貪欲法のAI（DOM なし）。step() は 1 アクションずつ進め、終わったら null を返す。
// 乱数は E.arand（AI 専用）。命中などの戦闘乱数を消費しないので、行動ログだけでリプレイできる。
(function (G) {
  const IK = G.IK, H = IK.hex, E = IK.engine, AI = {};
  IK.ai = AI;
  const D = u => IK.UNITS[u.type];
  const unitVal = u => (D(u).cost || 4) / u.maxhp; // 体力1あたりの価値
  // AIの強さ: 敵（赤）だけが難易度で変わる。青のAI（検査・観戦用）は常に標準＝シミュの物差しがぶれない
  const level = (s, side) => side === 'red' ? (IK.DIFF[(s.opts && s.opts.diff) || 'normal'] || IK.DIFF.normal).ai : 1;
  const other = side => side === 'blue' ? 'red' : 'blue';
  const grounded = u => !D(u).fly;

  // u の全 (移動先, 武器, 標的) を期待値で評価して最良の攻撃案を返す
  function bestAttack(s, u) {
    let best = null;
    const side = u.side, lv = level(s, side);
    const reach = E.reach(s, u), q0 = u.q, r0 = u.r, m0 = u.moved, ws = E.weaponsOf(u);
    const flagId = s.mission.flagId;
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
          if (lv >= 2 && t.hp < t.maxhp) score *= 1 + 0.4 * (1 - t.hp / t.maxhp); // 集中攻撃: 傷ついた敵を優先
          score -= pv.acc * pv.recoil * unitVal(u) * 0.9;
          if (pv.counter && lv >= 1) score -= (pv.kill ? 1 - pv.acc : 1) * pv.counter.acc * Math.min(u.hp, pv.counter.dmg) * unitVal(u) * 0.9;
          if (w.cost) score -= 0.15; // 弾薬・魔力は温存気味に
          score += IK.TERRAIN[E.terrainAt(s, q, r)].def * 0.5 + E.arand(s) * 0.01;
          if (!best || score > best.score) best = { score, q, r, t, w };
        }
      }
    }
    u.q = q0; u.r = r0; u.moved = m0;
    return best;
  }

  // 敵が次の手番に届く脅威（見えている敵だけ。移動+最大射程の円で概算）
  function threat(s, side, pos) {
    let t = 0;
    for (const o of s.units) {
      if (o.side === side || !E.canSee(s, side, o)) continue;
      const reachR = E.movOf(s, o) + Math.max(...E.weaponsOf(o).map(w => E.usable(o, w, false) ? w.rmax : 0));
      if (H.dist(o, pos) <= reachR) t += Math.max(...E.weaponsOf(o).map(w => w.atk)) * (o.hp / o.maxhp);
    }
    return t;
  }
  const SWEEP = [[4, 1], [1, 2], [7, 2], [4, 3]];
  function sweepGoal(s, u) {
    const pts = SWEEP.map(([c, r]) => H.fromOffset(c, r));
    const unseen = pts.filter(p => !s.units.some(o => o.side === u.side && H.dist(o, p) <= 2));
    const pool = unseen.length ? unseen : pts;
    return pool.sort((a, b) => H.dist(u, a) - H.dist(u, b))[0];
  }

  // u の目標地点（移動の行き先）
  function goalFor(s, u) {
    const d = D(u), side = u.side, foeSide = other(side), m = s.mission;
    const seen = s.units.filter(o => o.side === foeSide && E.canSee(s, side, o));
    const nearest = arr => arr.slice().sort((a, b) => H.dist(u, a) - H.dist(u, b))[0];
    if (side === 'red') {
      if (level(s, 'red') >= 2 && u.hp < u.maxhp * 0.4 && !d.heal) { // 撤退: 癒し手の近く、いなければ味方の後方へ
        const hl = s.units.filter(o => o.side === 'red' && D(o).heal && o !== u);
        if (hl.length) return nearest(hl);
      }
      if (m.type === 'capture' && grounded(u) && !d.boss) { // 奪われた砦を取り返す
        const lost = m.points.filter(p => p.owner === 'blue');
        if (lost.length && (!seen.length || H.dist(u, nearest(lost)) <= 4)) return nearest(lost);
      }
      if (d.heal) {
        const hurt = s.units.filter(o => o.side === side && o !== u && o.hp < o.maxhp);
        const pool = hurt.length ? hurt : s.units.filter(o => o.side === side && o !== u && !D(o).heal);
        const g = nearest(pool); if (g) return g;
      }
      if (m.type === 'defense' || !seen.length) return s.hq;
      return nearest(seen);
    }
    // 連合（検査用AI／観戦）
    if ((E.needsSupply(u) || (d.fuel < 99 && u.fuel <= E.movOf(s, u))) && s.hq) return s.hq;
    if (d.heal) {
      const hurt = s.units.filter(o => o.side === side && o !== u && o.hp < o.maxhp);
      const g = nearest(hurt.length ? hurt : s.units.filter(o => o.side === side && o !== u && !D(o).heal));
      if (g) return g;
    }
    if (m.type === 'capture' && grounded(u)) {
      const open = m.points.filter(p => p.owner !== 'blue');
      if (open.length) return nearest(open);
    }
    if (m.type === 'defense') return seen.length && H.dist(seen[0], s.hq) <= 8 ? nearest(seen) : s.hq;
    if (m.type === 'flagship') { const f = E.get(s, m.flagId); if (f && E.canSee(s, side, f)) return f; }
    if (seen.length) return nearest(seen);
    return sweepGoal(s, u);
  }

  function advance(s, u) {
    const d = D(u), side = u.side, goal = goalFor(s, u);
    if (!goal) return;
    const reach = E.reach(s, u), maxR = Math.max(...E.weaponsOf(u).map(w => w.rmax));
    let best = null;
    for (const k in reach) {
      const [q, r] = k.split(',').map(Number);
      let score = -H.dist({ q, r }, goal) + IK.TERRAIN[E.terrainAt(s, q, r)].def * 0.5 + E.arand(s) * 0.05;
      if (maxR > 1 && !d.heal) score += Math.min(H.dist({ q, r }, goal), maxR + 1) === maxR ? 1 : 0; // 射程ぎりぎりを好む
      // 赤は本陣のマスに入れれば占領＝勝ち
      if (level(s, side) >= 2 && !d.heal) { // 見えている敵の脅威が大きい場所は避ける（弱った部隊ほど）
        const th = threat(s, side, { q, r }), frail = 1 + 1.5 * (1 - u.hp / u.maxhp);
        score -= 0.06 * th * frail / Math.max(1, u.maxhp / 8);
      }
      if (u.side === 'red' && grounded(u) && E.cellsAt(u.type, q, r).some(c => c.q === s.hq.q && c.r === s.hq.r)) score += 50;
      // 青は拠点に乗って占領する
      if (u.side === 'blue' && s.mission.type === 'capture' && grounded(u) && s.mission.points.some(p => p.owner !== 'blue' && p.q === q && p.r === r)) score += 8;
      if (!best || score > best.score) best = { score, q, r };
    }
    if (best) E.move(s, u, best.q, best.r);
  }

  AI.step = function (s) {
    if (s.winner) return null;
    const side = s.side, foeSide = other(side), lv = level(s, side);
    const foes = s.units.filter(o => o.side === foeSide);
    const dd = u => foes.length ? Math.min(...foes.map(f => H.dist(u, f))) : 0;
    const todo = s.units.filter(u => u.side === side && !u.done).sort((a, b) => dd(a) - dd(b) || a.id - b.id);
    const u = todo[0];
    if (!u) return null;
    const from = { q: u.q, r: u.r };
    const atk = bestAttack(s, u);
    const skip = lv === 0 && atk && E.arand(s) < 0.25; // 易は取りこぼす
    if (atk && atk.score > -0.3 && !skip) {
      E.move(s, u, atk.q, atk.r);
      const res = E.attack(s, u, atk.t, atk.w);
      return { kind: 'attack', unit: u, from, target: atk.t, weapon: atk.w, res };
    }
    advance(s, u);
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
