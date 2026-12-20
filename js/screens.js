// ホーム系の画面（出撃設定・編成・強化と解禁・遊び方・設定）。DOM を使う。戦闘画面は ui.js。
(function (G) {
  const IK = G.IK, M = IK.meta, S = {};
  IK.screens = S;
  const $ = id => document.getElementById(id);
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const blue = () => IK.blueTypes();
  const rng = w => w.rmin === w.rmax ? w.rmin : w.rmin + '〜' + w.rmax;
  const icon = t => '<canvas class="ic" data-ic="' + t + '" width="88" height="88"></canvas>';
  function paintIcons(root) {
    root.querySelectorAll('canvas[data-ic]').forEach(c => {
      const x = c.getContext('2d'), k = IK.SIDES.blue.color; x.clearRect(0, 0, 88, 88);
      x.beginPath(); x.arc(44, 44, 40, 0, 7); x.fillStyle = k; x.fill(); IK.icons.draw(x, c.dataset.ic, 44, 42, 30, k);
    });
  }
  let lastTitle = null;
  function put(html) {
    const el = $('screen'); el.innerHTML = html; paintIcons(el); bindDetail(el);
    const t = (el.querySelector('.top b') || {}).textContent || '';   // 別の画面へ移ったときだけ、いちばん上から表示する（同じ画面の再描画＝購入などでは、位置を保つ）
    if (t !== lastTitle) { lastTitle = t; window.scrollTo(0, 0); }
    return el;
  }
  const chip = (cls, label, on, attr) => '<button class="chipb ' + (on ? 'on ' : '') + cls + '" ' + attr + '>' + label + '</button>';
  const unitLine = t => { const d = IK.UNITS[t]; return 'HP' + d.hp + ' 移' + d.mov + ' 視' + d.vis + ' 装' + d.armor + '　' + d.weapons.map(w => IK.WEAPONS[w].name + '(' + rng(IK.WEAPONS[w]) + ')').join('・'); };

  // ---- 部隊の詳細（編成・強化・解禁でアイコンをタップ）。強化は所有している種類だけ反映する
  S.unitDetail = function (t, plain) {
    const d = IK.UNITS[t], g = M.get(), own = g.owned.includes(t) && !plain, up = own ? M.upgOf(t) : {};   // 図鑑（plain）は、強化後ではなく基本の性能
    const hp = d.hp + (up.hp || 0) * IK.UPG.hp.step, mov = d.mov + (up.mov || 0), vis = d.vis;
    const am = 1 + (up.atk || 0) * IK.UPG.atk.step, accAdd = (up.acc || 0) * IK.UPG.acc.step;
    const ammo = d.ammo < 99 ? d.ammo + (up.ammo || 0) * IK.UPG.ammo.step : null;
    const bonus = (v, b, unit) => b ? ' <span class="up">(' + v + '+' + b + (unit || '') + ')</span>' : '';
    const feat = [];
    if (d.spotter) feat.push('観測役（視界内の標的への砲・狙撃銃・ロケットの命中 +' + Math.round(IK.SPOT_ACC * 100) + '%）'); if (d.fly) feat.push('回避' + Math.round((d.evade !== undefined ? d.evade : IK.AIR_EVADE) * 100) + '%（対空砲以外の攻撃の命中が下がる）'); if (d.fly) feat.push('飛行（地形の防御・移動制限を受けない）'); if (d.noTank) feat.push('山に入れない'); if (d.noBridge) feat.push('橋を渡れない（重量級）');
    if (d.ability) feat.push('特殊能力「' + IK.ABILITIES[d.ability].name + '」：' + IK.ABILITIES[d.ability].text + (IK.ABILITIES[d.ability].cd ? '（再使用まで' + IK.ABILITIES[d.ability].cd + 'ターン）' : ''));
    if (d.burst) feat.push('チャージ武器（着弾点指定）：攻撃を受けずに' + d.burst.charge + 'ターンしのぐと撃てる（動いても溜まる。攻撃を受けると0に戻る）。移動後は撃てない。射程' + d.burst.rmin + '〜' + d.burst.rmax + 'の好きなマスを選び、中心に' + (IK.WEAPONS[d.burst.weapon].eq || '') + '・周囲1マスに' + Math.round(IK.WEAPONS[d.burst.weapon].splash * 100) + '%（味方も当たる）。弾薬1発で1回');
    if (d.beam) feat.push('チャージ武器：攻撃を受けずに' + d.beam.charge + 'ターンしのぐと撃てる（動いても溜まる。攻撃を受けると0に戻る）。撃つと直線' + d.beam.len + 'マスの全部隊（味方も、視界外も）に' + (IK.WEAPONS[d.beam.weapon].eq || '戦車砲4発分') + '（命中99%）。山のマスで止まる（山の上には当たり、向こうには届かない）。弾薬1発で1回');
    if (d.jam) feat.push('ジャミング：周囲' + (typeof d.jam === 'number' ? d.jam : IK.JAM.R) + 'マスの敵は視界-' + IK.JAM.VIS + '、観測射撃（命中+）の恩恵もなくなる' + (d.hate ? '。敵に優先して狙われる' : ''));
    if (d.rally) feat.push('鼓舞：周囲' + IK.RALLY_R + 'マスの味方の通常攻撃・反撃のダメージ+' + Math.round(d.rally * 100) + '%（何体いても重ならない。旗手自身には効かない）。倒すと消える');
    if (d.supplier) feat.push('補給：行動で、隣り合う味方を1体選び、弾薬・燃料を満タンにしてHPを1/4回復（攻撃の代わり）。自身の弾薬・燃料は無限');
    if (d.heal) feat.push('隣接' + (d.healKinds ? (d.healKinds.includes('foot') ? '歩兵' : '車両・航空機') : '味方') + 'を毎ターン' + d.heal + '回復');
    if (d.elite) feat.push(d.native ? '上位ユニット（' + IK.UNITS[d.elite].name + 'の解禁が前提）' : '上位ユニット（元：' + IK.UNITS[d.elite].name + '）');
    const stat = (n, v) => '<div class="st"><small>' + n + '</small><b>' + v + '</b></div>';
    const ws = d.weapons.map(id => {
      const w = IK.WEAPONS[id], acc = Math.min(IK.ACC_MAX, w.acc + accAdd), atk = Math.round(w.atk * am * 10) / 10, tags = [];
      if (w.melee) tags.push('白兵'); if (w.recoil) tags.push('反動' + Math.round(w.recoil * 100) + '%（当てたダメージの分だけ自分も受ける）');
      if (w.cost === 'ammo') tags.push('弾薬を消費'); if (w.cost === 'mp') tags.push('魔力を消費'); if (w.moveFire === false) tags.push('移動後は撃てない');
      if (w.pierce >= 99) tags.push('装甲を無視'); else if (w.pierce >= 3) tags.push('装甲貫通' + w.pierce); if (w.spot) tags.push('観測射撃'); if (w.vsVeh) tags.push('車両に×' + w.vsVeh); if (w.vsFly) tags.push('飛行に×' + w.vsFly); if (w.antiAir) tags.push('飛行に必中'); if (w.vsGround) tags.push('地上に×' + w.vsGround);
      return '<div class="wp"><div class="wn"><b>' + esc(w.name) + '</b><span>射程 ' + rng(w) + '　命中 ' + Math.round(acc * 100) + '%' + (accAdd ? ' <span class="up">(+' + Math.round(accAdd * 100) + ')</span>' : '') + '　攻撃 ' + atk + '</span></div>' +
        (tags.length ? '<div class="mut">' + tags.join('・') + '</div>' : '') + '</div>';
    }).join('');
    const box = IK.ui.overlay('<h2>' + esc(d.name) + '</h2><div class="dtl"><div class="dhead">' + icon(t) + '<div class="mut">' + (d.side === 'red' ? '敵部隊　撃破 ' + ((g.kills && g.kills[t]) || 0) : (own ? '所有中' : '未解禁') + '　出撃コスト ' + (own ? M.unitCost(t) : d.cost)) + '</div></div>' +
      '<div class="grid">' + stat('HP', hp + bonus(d.hp, hp - d.hp)) + stat('装甲', d.armor) + stat('移動', mov + bonus(d.mov, mov - d.mov)) + stat('視界', vis + bonus(d.vis, vis - d.vis)) +
      (ammo !== null ? stat('弾薬', ammo + bonus(d.ammo, ammo - d.ammo)) : '') + (d.fuel < 99 ? stat('燃料', Math.round(d.fuel * IK.FUEL_MUL)) : '') + (d.mp ? stat('魔力', d.mp) : '') + stat('攻撃強化', '+' + Math.round((am - 1) * 100) + '%') + '</div>' +
      (feat.length ? '<div class="mut ft">' + feat.map(esc).join('<br>') + '</div>' : '') + '<div class="wps">' + ws + '</div></div>' +
      '<button class="pri" id="dclose">閉じる</button>');
    paintIcons(box); box.querySelector('#dclose').onclick = IK.ui.closeOverlay;
  };
  // 一覧のアイコン（canvas）をタップしたら詳細を開く
  function bindDetail(root, plain) { root.querySelectorAll('canvas[data-ic]').forEach(c => { c.style.cursor = 'pointer'; c.onclick = ev => { ev.stopPropagation(); S.unitDetail(c.dataset.ic, plain); }; }); }   // plain: 強化を反映しない基本の性能（図鑑）

  // ---- ホーム
  let homeSeed = '';   // ホームで指定したシード（空ならランダム）
  const sbtn = (k, label, val, off, wide) => '<button class="setb' + (wide ? ' wide' : '') + (off ? ' off' : '') + '"' + (off ? ' disabled' : '') + ' data-set="' + k + '"><small>' + label + '</small><b>' + val + '</b></button>';
  S.home = function () {
    if (IK.audio) IK.audio.music('home');
    const g = M.get(), v = M.validateDeck(g.deck), saved = M.hasBattle();
    const missions = [['random', 'ランダム']].concat(Object.keys(IK.MISSIONS).map(k => [k, IK.MISSIONS[k].name]));
    const el = put('<div class="home"><h1>異界戦線<small>（仮）</small></h1><div class="sub">現代の軍隊が、剣と魔法の世界へ。</div>' +
      '<div class="card"><div class="row"><b>戦勝点 ' + g.points + '</b><span>' + g.stats.wins + '勝 / ' + g.stats.battles + '戦</span></div>' +
      '<div class="setgrid">' + sbtn('diff', '難易度', '【' + IK.DIFF[g.diff].name + '】') + sbtn('mission', 'ミッション', '【' + (g.mission === 'random' ? 'ランダム' : IK.MISSIONS[g.mission].name) + '】') +
      sbtn('map', 'マップ', '【' + (g.map === 'random' ? 'ランダム' : IK.MAPS[g.map].name) + '】') + sbtn('size', '広さ', '【' + (g.map !== 'random' ? '小' : IK.SIZES[g.size].name) + '】', g.map !== 'random') +
      sbtn('hc', '縛り', '【' + (g.hc.length ? (g.hc.length === 1 ? IK.HANDICAPS[g.hc[0]].name : g.hc.length + '種') : 'なし') + '】') + sbtn('cmd', '指揮官', '【' + (g.cmd !== 'none' ? IK.COMMANDERS[g.cmd].name : 'なし') + '】') +
      sbtn('seed', 'シード', '【' + (homeSeed || 'ランダム') + '】', false, true) + '</div>' +
      '<div class="hint">' + IK.DIFF[g.diff].text + '／戦勝点 ×' + IK.DIFF[g.diff].mult + (g.map === 'random' ? '／' + IK.SIZES[g.size].text + '（×' + IK.SIZES[g.size].pts + '）' : '／固定マップは小のみ') + '</div>' +
      '<div class="lbl">出撃編成 <span class="mut">' + g.deck.length + '/' + g.slots + '枠　コスト ' + v.cost + '/' + v.cap + '</span></div><div class="deckrow">' + g.deck.map(t => icon(t)).join('') + '</div>' +
      (v.ok ? '' : '<div class="err">' + v.errors.join(' ／ ') + '</div>') +
      '<button class="pri big" id="go" ' + (v.ok ? '' : 'disabled') + '>出撃</button>' + (saved ? '<button class="big" id="resume">戦闘を再開する</button>' : '') + '</div>' +
      '<div class="sect">モード</div><button class="big camp" id="camp">キャンペーン <small>' + IK.CAMPAIGN.filter(c => g.camp[c.id]).length + '/' + IK.CAMPAIGN.length + '</small></button>' +
      '<div class="grid2"><button id="daily">日替わり <small>' + (g.daily.last === M.today() ? '達成' : '未達成') + (g.daily.streak ? '・' + g.daily.streak + '日連続' : '') + '</small></button><button id="run">連戦 <small>' + (g.run ? '第' + g.run.n + '戦' : '最高 ' + g.runBest + '勝') + '</small></button></div>' +
      '<div class="sect">メニュー</div>' +
      '<div class="grid3"><button id="deck">編成</button><button id="shop">強化・解禁</button><button id="ach">実績 <small>' + IK.ACH.filter(a => g.ach[a.id]).length + '/' + IK.ACH.length + '</small></button><button id="codex">図鑑 <small>' + Object.keys(IK.UNITS).filter(t => IK.UNITS[t].side === 'red' && !IK.UNITS[t].elite).filter(t => g.seen[t]).length + '/' + Object.keys(IK.UNITS).filter(t => IK.UNITS[t].side === 'red' && !IK.UNITS[t].elite).length + '</small></button><button id="rec">戦績</button><button id="help">遊び方</button></div><button class="sm" id="cfg">設定（効果音・BGM・引き継ぎコード）</button>' + '<details class="more tro"><summary>トロフィー（勝利した回数）</summary>' + trophyHtml(g) + '</details></div>');
    // ---- 設定ボタン: 現在の選択だけを 2 列に並べ、タップで小さなウィンドウから選ぶ
    const closePk = () => { $('ov').onclick = null; IK.ui.closeOverlay(); };
    const pk = (title, hint, opts, pick, keep) => {
      const box = IK.ui.overlay('<h2>' + title + '</h2>' + (hint ? '<p class="pkh">' + hint + '</p>' : '') + '<div class="pk">' + opts.map((o, i) => '<button data-i="' + i + '" class="' + (o.on ? 'on ' : '') + (o.lock ? 'lock' : '') + '"' + (o.tip ? ' title="' + esc(o.tip) + '"' : '') + '>' + esc(o.label) + (o.sub ? '<small>' + esc(o.sub) + '</small>' : '') + '</button>').join('') + '</div><button id="pkx">' + (keep ? '決定' : '閉じる') + '</button>');
      box.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { pick(opts[+b.dataset.i]); });
      box.querySelector('#pkx').onclick = () => { closePk(); S.home(); };
      $('ov').onclick = e => { if (e.target === $('ov')) { closePk(); S.home(); } };
    };
    const done = () => { M.put(); closePk(); S.home(); };
    el.querySelectorAll('[data-set]').forEach(b => b.onclick = () => {
      const k = b.dataset.set;
      if (k === 'diff') pk('難易度', '', Object.keys(IK.DIFF).map(d => ({ k: d, label: IK.DIFF[d].name, sub: '戦勝点 ×' + IK.DIFF[d].mult, on: g.diff === d, tip: IK.DIFF[d].text })), o => { g.diff = o.k; done(); });
      else if (k === 'mission') pk('ミッション', '', [['random', 'ランダム']].concat(Object.keys(IK.MISSIONS).map(m => [m, IK.MISSIONS[m].name])).map(([m, n]) => ({ k: m, label: n, on: g.mission === m, tip: m === 'random' ? '' : IK.MISSIONS[m].text })), o => { g.mission = o.k; done(); });
      else if (k === 'map') pk('マップ', '固定マップは広さが小のみ', [['random', 'ランダム']].concat(Object.keys(IK.MAPS).map(m => [m, IK.MAPS[m].name])).map(([m, n]) => ({ k: m, label: n, on: g.map === m, tip: m === 'random' ? '' : IK.MAPS[m].text })), o => { g.map = o.k; done(); });
      else if (k === 'size') pk('広さ', '戦勝点は広いほど増える', Object.keys(IK.SIZES).filter(z => z !== 'XL' || M.xlOpen()).map(z => ({ k: z, label: IK.SIZES[z].name, sub: '×' + IK.SIZES[z].pts, on: g.size === z, tip: IK.SIZES[z].text })), o => { g.size = o.k; done(); });
      else if (k === 'hc') {
        const open = () => pk('縛り（複数可）', '効いている縛り 1 つにつき、勝利時の戦勝点が +' + Math.round(IK.HC_BONUS * 100) + '%', Object.keys(IK.HANDICAPS).map(h => ({ k: h, label: IK.HANDICAPS[h].name, sub: IK.HANDICAPS[h].text, on: g.hc.includes(h) })), o => { const i = g.hc.indexOf(o.k); if (i >= 0) g.hc.splice(i, 1); else g.hc.push(o.k); g.hc.sort(); M.put(); open(); }, true);
        open();
      } else if (k === 'cmd') pk('指揮官', '戦勝点で解禁。選ぶと自軍全体が強くなる（日替わり・連戦には付かない）', [{ k: 'none', label: 'なし', on: g.cmd === 'none' }].concat(Object.keys(IK.COMMANDERS).map(c => ({ k: c, label: IK.COMMANDERS[c].name, sub: g.cmdOwned[c] ? '解禁済み' : IK.COMMANDERS[c].price + '点', on: g.cmd === c, lock: !g.cmdOwned[c], tip: IK.COMMANDERS[c].text }))), o => {
        const c = o.k; if (c === 'none' || g.cmdOwned[c]) { M.setCmd(c); closePk(); S.home(); return; }
        const d = IK.COMMANDERS[c], box = IK.ui.overlay('<h2>' + d.name + 'を解禁</h2><p>' + d.text + '</p><p>' + d.price + ' 点（所持 ' + g.points + ' 点）</p><button class="pri" id="yes" ' + (g.points >= d.price ? '' : 'disabled') + '>解禁して任命する</button><button id="no">やめる</button>');
        $('ov').onclick = null; box.querySelector('#yes').onclick = () => { if (M.buyCmd(c)) { closePk(); S.home(); } }; box.querySelector('#no').onclick = () => { closePk(); S.home(); };
      });
      else if (k === 'seed') {
        const box = IK.ui.overlay('<h2>シード</h2><p>空欄でランダム。同じシード・マップ・ミッションなら地形が同じになります。</p><input id="seedin" class="seedin" inputmode="numeric" maxlength="7" placeholder="例 12345" value="' + esc(homeSeed) + '"><button class="pri" id="sok">決定</button><button id="sno">ランダムに戻す</button>');
        box.querySelector('#sok').onclick = () => { homeSeed = ($('seedin').value || '').replace(/[^0-9]/g, ''); closePk(); S.home(); };
        box.querySelector('#sno').onclick = () => { homeSeed = ''; closePk(); S.home(); };
        $('ov').onclick = e => { if (e.target === $('ov')) { closePk(); S.home(); } };
      }
    });
    $('go').onclick = () => {
      const typed = homeSeed, seed = typed ? parseInt(typed, 10) : Math.floor(Math.random() * 1e6), ml = IK.missionsFor(g.diff, true), m = g.mission === 'random' ? ml[seed % ml.length] : g.mission;
      if (!ml.includes(m)) { IK.ui.overlay('<h2>ボス討伐は難・極のみ</h2><p>難易度を「難」か「極」にしてください。</p><button id="ok">閉じる</button>').querySelector('#ok').onclick = IK.ui.closeOverlay; return; }
      IK.ui.begin({ seed, mission: m, diff: g.diff, map: g.map === 'random' ? null : g.map, size: g.map === 'random' ? g.size : 'S', deck: M.deckFor(g.map === 'random' ? g.size : 'S'), hc: g.hc.slice(), cmd: g.cmd !== 'none' ? g.cmd : undefined }, true);
    };
    if (saved) $('resume').onclick = () => { if (!IK.ui.resume()) S.home(); };
    $('camp').onclick = S.campaign; $('ach').onclick = S.ach; $('daily').onclick = S.daily; $('run').onclick = () => (g.run && g.run.phase === 'reward') ? S.runReward() : S.run();
    $('codex').onclick = S.codex; $('rec').onclick = S.records; $('deck').onclick = S.deck; $('shop').onclick = () => S.shop('up'); $('help').onclick = S.help; $('cfg').onclick = S.settings;
    { const rf = M.takeRefund(); if (rf) IK.ui.overlay('<h2>索敵の強化を廃止しました</h2><p>戦車・自走砲などの視界を固定したため、索敵の強化をなくしました。投資した分の戦勝点 <b>+' + rf + '</b> を返しました。</p><button class="pri" id="ok">閉じる</button>').querySelector('#ok').onclick = IK.ui.closeOverlay; }
  };
  function trophyHtml(g) {
    let h = '<div class="card"><div class="lbl">トロフィー（勝利した回数）</div><table class="tro"><tr><th></th>' + Object.keys(IK.DIFF).map(k => '<th>' + IK.DIFF[k].name + '</th>').join('') + '</tr>';
    for (const m in IK.MISSIONS) h += '<tr><td>' + IK.MISSIONS[m].name + '</td>' + Object.keys(IK.DIFF).map(d => { const n = g.trophies[m + ':' + d] || 0; return '<td class="' + (n ? 'got' : '') + '">' + (n ? '★' + n : '－') + '</td>'; }).join('') + '</tr>';
    return h + '</table></div>';
  }

  // ---- 編成
  S.deck = function () {
    const g = M.get(); let dk = g.deck.slice(), xd = g.xdeck.slice(), pnote = '';
    const render = () => {
      const cost = M.deckCost(dk), cap = M.cap();
      const el = put('<div class="page"><div class="stick2"><div class="top"><button id="back">← ホーム</button><b>編成</b></div>' +
        '<div class="card"><div class="row"><span>出撃枠 <b>' + dk.length + '/' + g.slots + '</b></span><span>コスト <b class="' + (cost > cap ? 'bad' : '') + '">' + cost + '/' + cap + '</b></span></div>' +
        '<div class="deckrow">' + (dk.map((t, i) => '<div class="slot">' + icon(t) + '<small>' + esc(IK.UNITS[t].name) + '</small><button class="rm" data-rm="' + i + '" aria-label="外す">×</button></div>').join('') || '<span class="mut">タップで追加</span>') + '</div></div></div>' +
        '<div class="card"><div class="row"><button id="auto">おまかせ編成</button><button id="clear">空にする</button></div></div>' +
        '<div class="card"><div class="row"><b>保存した編成</b><span class="mut">タップで呼び出し</span></div><div class="presets">' + [0, 1, 2].map(i => { const p = g.presets[i]; return '<div><button data-pl="' + i + '" ' + (p ? '' : 'disabled') + '>' + (i + 1) + '：' + (p ? p.length + '部隊 コスト' + M.deckCost(p) : '空') + '</button><button data-ps="' + i + '" ' + (dk.length ? '' : 'disabled') + '>' + (p ? '上書き保存' : '保存') + '</button></div>'; }).join('') + '</div>' + (pnote ? '<div class="mut">' + pnote + '</div>' : '') + '</div>' +
        (M.xlOpen() ? '<div class="card"><div class="row"><span>極大マップの増援 <b>' + xd.length + '/' + IK.META.xlSlots + '</b></span><span>コスト <b>' + M.deckCost(xd) + '/' + IK.META.xlCap + '</b></span></div><div class="mut">極大マップのときだけ、上の編成に足して出撃します</div><div class="deckrow">' + (xd.map((t, i) => '<div class="slot">' + icon(t) + '<small>' + esc(IK.UNITS[t].name) + '</small><button class="rm" data-xrm="' + i + '" aria-label="外す">×</button></div>').join('') || '<span class="mut">下の「増援＋」で追加</span>') + '</div></div>' : '') +
        '<div class="list">' + g.owned.map(t => {
          const d = IK.UNITS[t], c = M.unitCost(t), n = dk.filter(x => x === t).length, can = dk.length < g.slots && cost + c <= cap, xcan = xd.length < IK.META.xlSlots && M.deckCost(xd) + c <= IK.META.xlCap;
          return '<div class="item">' + icon(t) + '<div class="body"><b>' + esc(d.name) + '</b> <span class="cost">コスト' + c + '</span> <span class="mut">×' + n + '</span><div class="sub">' + unitLine(t) + '</div></div>' + (M.xlOpen() ? '<button data-xadd="' + t + '" ' + (xcan ? '' : 'disabled') + '>増援＋</button>' : '') + '<button data-add="' + t + '" ' + (can ? '' : 'disabled') + '>＋</button></div>';
        }).join('') + '</div></div>');
      const apply = () => { M.setDeck(dk); render(); };
      $('back').onclick = S.home;
      el.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { dk.push(b.dataset.add); apply(); });
      el.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { dk.splice(+b.dataset.rm, 1); apply(); });
      el.querySelectorAll('[data-xadd]').forEach(b => b.onclick = () => { xd.push(b.dataset.xadd); M.setXDeck(xd); render(); });
      el.querySelectorAll('[data-xrm]').forEach(b => b.onclick = () => { xd.splice(+b.dataset.xrm, 1); M.setXDeck(xd); render(); });
      el.querySelectorAll('[data-pl]').forEach(b => b.onclick = () => {   // 呼び出し: 確認なしの 1 タップ。合わなくなった部隊は後ろから外して知らせる
        const r = M.loadPreset(+b.dataset.pl); dk = g.deck.slice();
        pnote = !r.ok ? '呼び出せませんでした（持っている部隊・枠・コスト上限に合いません）' : r.dropped.length ? '枠・コスト上限・所持に合わない ' + r.dropped.map(t => esc(IK.UNITS[t].name)).join('・') + ' を外しました' : '';
        render();
      });
      el.querySelectorAll('[data-ps]').forEach(b => b.onclick = () => {   // 保存: 空きなら 1 タップ。すでに入っていて違う編成なら上書きの確認
        const i = +b.dataset.ps, p = g.presets[i], same = p && p.length === dk.length && p.every((t, k) => t === dk[k]);
        const save = () => { M.savePreset(i); pnote = ''; render(); };
        if (!p || same) return save();
        const box = IK.ui.overlay('<h2>編成' + (i + 1) + 'を上書きしますか？</h2><p>いまの保存（' + p.length + '部隊）は消えます。</p><button class="warn" id="yes">上書きする</button><button id="no">やめる</button>');
        box.querySelector('#yes').onclick = () => { IK.ui.closeOverlay(); save(); }; box.querySelector('#no').onclick = IK.ui.closeOverlay;
      });
      $('clear').onclick = () => { dk = []; g.deck = []; M.put(); render(); };
      $('auto').onclick = () => { dk = IK.battle.autoDeck({ aseed: Date.now() | 0 }, g.owned, cap, g.slots, g.upg).map(x => x.type); apply(); };
    };
    render();
  };

  // ---- 強化・解禁・拡張
  S.shop = function (tab) {
    const g = M.get();
    const tabs = '<div class="chips">' + [['up', '強化'], ['unlock', '解禁'], ['ext', '枠・上限']].map(([k, n]) => chip('', n, tab === k, 'data-t="' + k + '"')).join('') + '</div>';
    let body = '';
    if (tab === 'up') {
      body = '<div class="list">' + g.owned.map(t => {
        const d = IK.UNITS[t], u = M.upgOf(t);
        return '<div class="item col"><div class="row">' + icon(t) + '<div class="body"><b>' + esc(d.name) + '</b> <span class="cost">コスト' + M.unitCost(t) + '</span><div class="sub">HP ' + (d.hp + (u.hp || 0) * IK.UPG.hp.step) + '　移動 ' + (d.mov + (u.mov || 0)) + '　視界 ' + d.vis + '　攻撃 +' + Math.round((u.atk || 0) * IK.UPG.atk.step * 100) + '%</div></div></div>' +
          '<div class="upg">' + Object.keys(IK.UPG).filter(k => IK.upgApplies(t, k)).map(k => {
            const U = IK.UPG[k], lv = u[k] || 0, c = M.upgNext(t, k), pips = U.costs.map((_, i) => '<i class="' + (i < lv ? 'f' : '') + '"></i>').join('');
            return '<div class="ur"><span>' + U.name + '</span><span class="pips">' + pips + '</span><button data-up="' + t + ':' + k + '" ' + (c === null || g.points < c ? 'disabled' : '') + '>' + (c === null ? '最大' : c + '点') + '</button></div>';
          }).join('') + '</div></div>';
      }).join('') + '</div><div class="mut note">命中は1段で+5ポイント（上限98%）。移動は1違うだけで戦い方が変わるため高価です。索敵は強化できません（部隊ごとに固定）。強化しても出撃コストは変わりません（敵の数だけ、強化に応じて少し増えます）。</div>';
    } else if (tab === 'unlock') {
      const locked = blue().filter(t => !g.owned.includes(t)).sort((a, b) => (IK.UNITS[a].native ? 2 : IK.UNITS[a].elite ? 1 : 0) - (IK.UNITS[b].native ? 2 : IK.UNITS[b].elite ? 1 : 0));   // 上位は基本部隊のあと、上位だけの部隊（人型ロボ）はいちばん下
      body = '<div class="list">' + (locked.map(t => {
        const d = IK.UNITS[t], c = M.unlockCost(t), need = d.elite && !g.owned.includes(d.elite);   // 上位は元の兵科が前提
        return '<div class="item">' + icon(t) + '<div class="body"><b>' + esc(d.name) + '</b> ' + (d.elite ? '<span class="cost">上位</span> ' : '') + '<span class="cost">コスト' + d.cost + '</span><div class="sub">' + unitLine(t) + (need ? '<br>先に「' + esc(IK.UNITS[d.elite].name) + '」の解禁が必要' : '') + '</div></div><button data-ul="' + t + '" ' + (need || g.points < c ? 'disabled' : '') + '>' + c + '点</button></div>';
      }).join('') || '<div class="mut">すべて解禁済みです</div>') + '</div>';
    } else {
      const sc = M.slotNext(), cc = M.capNext();
      body = '<div class="list"><div class="item"><div class="body"><b>出撃枠</b> ' + g.slots + ' → ' + (sc === null ? '最大' : g.slots + 1) + '<div class="sub">操作量の上限として最大' + IK.META.slotsMax + '枠</div></div><button id="bslot" ' + (sc === null || g.points < sc ? 'disabled' : '') + '>' + (sc === null ? '最大' : sc + '点') + '</button></div>' +
        '<div class="item"><div class="body"><b>コスト上限</b> ' + M.cap() + ' → ' + (cc === null ? '最大' : M.cap() + IK.META.capStep) + '<div class="sub">強い部隊を多く出すための枠。最大' + IK.META.capMax + '</div></div><button id="bcap" ' + (cc === null || g.points < cc ? 'disabled' : '') + '>' + (cc === null ? '最大' : cc + '点') + '</button></div></div>';
    }
    const el = put('<div class="page"><div class="top stick"><button id="back">← ホーム</button><b>強化・解禁</b><span class="pts">' + g.points + '点</span></div>' + tabs + body + '</div>');
    $('back').onclick = S.home;
    el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => S.shop(b.dataset.t));
    el.querySelectorAll('[data-up]').forEach(b => b.onclick = () => { const [t, k] = b.dataset.up.split(':'); M.buyUpg(t, k); revalidate(); S.shop(tab); achNote(); });
    el.querySelectorAll('[data-ul]').forEach(b => b.onclick = () => { M.buyUnlock(b.dataset.ul); S.shop(tab); achNote(); });
    if ($('bslot')) $('bslot').onclick = () => { M.buySlot(); S.shop(tab); achNote(); };
    if ($('bcap')) $('bcap').onclick = () => { M.buyCap(); S.shop(tab); achNote(); };
  };
  // 強化でコストが増えて上限を超えたら、後ろから外す
  function achNote() { const n = M.takeNewAch(); if (n.length) { const b = IK.ui.overlay('<h2>実績を達成</h2><p>' + n.map(a => '<b style="color:#9be08d">' + esc(a.name) + '</b>' + (a.reward ? ' +' + a.reward + '点' : '')).join('<br>') + '</p><button class="pri" id="ok">閉じる</button>'); b.querySelector('#ok').onclick = IK.ui.closeOverlay; } }
  function revalidate() { const g = M.get(); while (g.deck.length && !M.validateDeck(g.deck).ok) g.deck.pop(); M.put(); }

  // ---- キャンペーン（全120面。10面ごとの章で切り替える。前の面をクリアすると次が開く）
  let campCh = null;
  S.campaign = function () {
    const g = M.get(), N = IK.CAMPAIGN.length, per = 10, chs = Math.ceil(N / per);
    if (campCh === null || campCh >= chs) { const f = IK.CAMPAIGN.findIndex(c => !g.camp[c.id]); campCh = Math.floor((f < 0 ? N - 1 : f) / per); }   // 最初は、まだクリアしていない最初の面がある章
    const lo = campCh * per, list = IK.CAMPAIGN.slice(lo, lo + per);
    const tabs = '<div class="deckrow" style="flex-wrap:wrap;gap:4px;margin:6px 0">' + Array.from({ length: chs }, (_, ch) => { const all = IK.CAMPAIGN.slice(ch * per, ch * per + per).every(c => g.camp[c.id]); return '<button class="' + (ch === campCh ? 'pri' : '') + '" style="padding:4px 9px" data-ch="' + ch + '">' + (ch + 1) + (all ? '★' : '') + '</button>'; }).join('') + '</div>';
    const rows = list.map((c, k) => {
      const i = lo + k, open = M.stageOpen(c.id), done = !!g.camp[c.id], m = IK.MISSIONS[c.mission], d = M.stageDeck(c);
      const where = c.map ? IK.MAPS[c.map].name : IK.battle.THEMES[c.theme].name + '（ランダム地形）';
      return '<div class="card stage ' + (open ? '' : 'lock') + '"><div class="row"><b>' + (i + 1) + '. ' + esc(c.name) + '</b><span class="mut">' + (done ? '★クリア済' : open ? '挑戦可' : '未開放') + '</span></div>' +
        (open ? '<div class="mut">' + esc(c.story) + '</div><div class="mut">' + m.name + '・' + IK.DIFF[c.diff].name + '・' + where + (c.size ? '・広さ' + IK.SIZES[c.size].name : '') + (c.event !== 'none' ? '・' + IK.EVENTS[c.event].name : '') + (c.boss ? '・ボス：' + IK.UNITS[c.boss].name : '') + '　編成 ' + c.slots + '枠/コスト' + c.cap + 'まで</div>' +
          '<div class="mut">初回報酬：' + c.reward.points + '点' + (c.reward.unlock ? '＋' + IK.UNITS[c.reward.unlock].name + '解禁' : '') + '</div>' +
          (d.trimmed ? '<div class="err">編成が面の上限を超えるため、後ろの部隊は外れます（' + d.deck.length + '部隊で出撃）</div>' : '') +
          '<button class="pri" data-st="' + c.id + '" ' + (d.deck.length ? '' : 'disabled') + '>' + (done ? 'もう一度' : '出撃') + '</button>' : '') + '</div>';
    }).join('');
    const el = put('<div class="page"><div class="top"><button id="back">← ホーム</button><b>キャンペーン 第' + (campCh + 1) + '章 <small>' + IK.CAMPAIGN.filter(c => g.camp[c.id]).length + '/' + N + '</small></b></div>' + tabs + rows + '</div>');
    $('back').onclick = S.home;
    el.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => { campCh = +b.dataset.ch; S.campaign(); });
    el.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { const c = M.stage(b.dataset.st); IK.ui.begin({ stage: c.id, deck: M.stageDeck(c).deck, cmd: M.get().cmd !== 'none' ? M.get().cmd : undefined }, true); });
  };

  // ---- 日替わりチャレンジ
  const deckLine = list => list.map(e => icon(e.type)).join('');
  S.daily = function () {
    const g = M.get(), date = M.today(), d = M.dailyDef(date), done = g.daily.last === date, m = IK.MISSIONS[d.mission];
    const next = IK.DAILY.base + IK.DAILY.streakStep * Math.min(IK.DAILY.streakMax, (g.daily.last === M.prevDate(date) ? g.daily.streak : 0));
    const el = put('<div class="page"><div class="top"><button id="back">← ホーム</button><b>日替わり ' + date + '</b></div><div class="card">' +
      '<div class="row"><b>' + m.name + '</b><span class="mut">' + IK.DIFF[d.diff].name + '・広さ' + IK.SIZES[d.size].name + (d.event !== 'none' ? '・' + IK.EVENTS[d.event].name : '') + '</span></div><div class="mut">' + m.text + '</div>' +
      '<div class="lbl">今日の編成（全員同じ。強化なし。コスト ' + d.cost + '）</div><div class="deckrow">' + deckLine(d.deck) + '</div>' +
      '<div class="lbl">報酬 <span class="mut">' + (done ? '今日は受け取り済み（何度でも挑戦できます）' : '初めて勝つと +' + next + ' 点（連続日数が増えるほど増える）') + '</span></div>' +
      '<div class="mut">連続 ' + g.daily.streak + ' 日　通算 ' + g.daily.total + ' 日達成</div>' +
      '<button class="pri big" id="dgo">出撃</button></div></div>');
    $('back').onclick = S.home; $('dgo').onclick = () => IK.ui.begin(M.dailyOpts(date), true);
  };

  // ---- 連戦モード
  const hpTag = e => (e.hp === null || e.hp === undefined ? 100 : Math.round(e.hp * 100)) + '%';
  const rosterHtml = r => '<div class="deckrow">' + r.roster.map(e => '<span class="rost">' + icon(e.type) + '<small>' + hpTag(e) + '</small></span>').join('') + '</div>';
  S.run = function () {
    const g = M.get(); let notice = '';
    if (g.run && g.run.phase === 'fight' && !M.runFightLive()) { const o = M.runAbandon(); if (o) notice = '<div class="err">出撃した戦闘を放棄したため、連戦は終了しました（' + o.score + '勝・+' + o.points + '点）</div>'; }
    const r = g.run, v = M.validateDeck(g.deck);
    if (!r) {
      const el = put('<div class="page"><div class="top"><button id="back">← ホーム</button><b>連戦</b></div><div class="card">' + notice + '<div class="mut">現在の編成で、戦いを勝ち進みます。ミッションと難易度は戦闘ごとに変わり、だんだん厳しくなります。部隊は消耗したまま次へ進み、倒された部隊は戻りません。勝つたびに報酬を3つの中から選びます。負けるか、あきらめると終了し、勝った数に応じた戦勝点が入ります（1戦ごとの戦勝点はありません）。</div>' +
        '<div class="lbl">出撃する編成 <span class="mut">最高記録 ' + g.runBest + '勝</span></div><div class="deckrow">' + g.deck.map(t => icon(t)).join('') + '</div>' + (v.ok ? '' : '<div class="err">' + v.errors.join(' ／ ') + '</div>') +
        '<button class="pri big" id="rgo" ' + (v.ok ? '' : 'disabled') + '>連戦を始める</button></div></div>');
      $('back').onclick = S.home; $('rgo').onclick = () => { if (M.runStart()) IK.ui.begin(M.runOpts(), true); };
      return;
    }
    const o = M.runOpts(), mm = IK.MISSIONS[o.mission];
    const el = put('<div class="page"><div class="top"><button id="back">← ホーム</button><b>連戦 第' + r.n + '戦</b></div><div class="card"><div class="row"><b>' + r.score + '勝</b><span class="mut">最高 ' + g.runBest + '勝　いま終了すると +' + M.runPoints(r.score) + '点</span></div>' + rosterHtml(r) +
      '<div class="mut">強化ボーナス：HP+' + r.bonus.hp + '段　攻撃+' + r.bonus.atk + '段　命中+' + r.bonus.acc + '段' + (r.fallen.length ? '　倒された部隊 ' + r.fallen.length + '体' : '') + '</div>' +
      '<div class="lbl">次の戦い <span class="mut">' + mm.name + '・' + IK.DIFF[o.diff].name + '・広さ' + IK.SIZES[o.size].name + '</span></div><div class="mut">' + mm.text + '</div>' +
      (r.phase === 'fight' ? '<div class="mut">出撃中の戦闘があります。途中で捨てる（別の戦闘を始める）と、連戦は敗北で終了します。</div><button class="pri big" id="rgo">戦闘を再開する</button>' : '<button class="pri big" id="rgo">第' + r.n + '戦へ出撃</button>') + '<button class="warn" id="rquit">あきらめて終了</button></div></div>');
    $('back').onclick = S.home; $('rgo').onclick = () => { if (r.phase === 'fight') { if (!IK.ui.resume()) S.run(); } else IK.ui.begin(M.runOpts(), true); };
    $('rquit').onclick = () => { const box = IK.ui.overlay('<h2>連戦を終了しますか？</h2><p>' + r.score + '勝ぶんの戦勝点 <b>+' + M.runPoints(r.score) + '</b> を受け取って終わります。</p><button class="warn" id="yes">終了する</button><button id="no">続ける</button>'); box.querySelector('#yes').onclick = () => { IK.ui.closeOverlay(); M.runQuit(); S.home(); }; box.querySelector('#no').onclick = IK.ui.closeOverlay; };
  };
  const rewardText = c => ({ heal: '全部隊の体力を満タンにする', recruit: '新しい部隊を加える：' + (c.type ? IK.UNITS[c.type].name : ''), hp: '全部隊のHPを1段強化する（以後ずっと）', atk: '全部隊の攻撃を1段強化する（以後ずっと）', acc: '全部隊の命中を1段強化する（以後ずっと）', revive: '倒された部隊を1体復活させる：' + (c.type ? IK.UNITS[c.type].name : '') + '（体力60%）' }[c.k]);
  S.runReward = function () {
    const g = M.get(), r = g.run; if (!r || r.phase !== 'reward') { S.home(); return; }
    const cs = M.runChoices();
    const el = put('<div class="page"><div class="top"><button id="back">← ホーム</button><b>連戦 ' + r.score + '勝　報酬を選ぶ</b></div><div class="card">' + rosterHtml(r) + '</div>' +
      cs.map((c, i) => '<div class="card"><div class="row"><b>' + IK.RUN.rewards[c.k] + '</b></div><div class="mut">' + rewardText(c) + '</div><button class="pri" data-rw="' + i + '">これにする</button></div>').join('') + '</div>');
    $('back').onclick = S.home; el.querySelectorAll('[data-rw]').forEach(b => b.onclick = () => { if (M.runPick(+b.dataset.rw)) S.run(); });
  };

  // ---- 実績
  // ---- 図鑑（敵は出会うまで「？」。連合軍はいつでも見られる）
  S.codex = function () {
    const g = M.get(), U = IK.UNITS, ids = t => Object.keys(U).filter(k => !U[k].elite && !U[k].noDeck && U[k].side === t);
    const blue = ids('blue'), red = ids('red').filter(k => !U[k].boss), boss = ids('red').filter(k => U[k].boss);
    const eli = t => Object.keys(U).filter(k => U[k].elite && U[k].side === t);   // 次世代（上位）
    const kc = t => U[t].side === 'red' ? '<small class="kc">撃破 ' + ((g.kills && g.kills[t]) || 0) + '</small>' : '';   // 敵の撃破数
    const cell = (t, known) => known ? '<div class="cdx">' + icon(t) + '<small>' + esc(U[t].name) + '</small>' + kc(t) + '</div>' : '<div class="cdx"><div class="unk">？</div><small>未遭遇</small></div>';
    const seenN = [...red, ...boss, ...eli('red')].filter(t => g.seen[t] || g.bossKilled[t]).length;
    const el = put('<div class="page"><div class="top"><button id="back">← ホーム</button><b>図鑑</b></div>' +
      '<div class="card"><div class="lbl">連合軍 <span class="mut">タップで性能</span></div><div class="cdxg">' + blue.map(t => cell(t, true)).join('') + '</div><div class="lbl">次世代 <span class="mut">上位部隊</span></div><div class="cdxg">' + eli('blue').map(t => cell(t, true)).join('') + '</div></div>' +
      '<div class="card"><div class="lbl">王国軍 <span class="mut">戦うと載る（' + seenN + '/' + (red.length + boss.length + eli('red').length) + '）</span></div><div class="cdxg">' + red.map(t => cell(t, g.seen[t])).join('') + '</div><div class="lbl">次世代 <span class="mut">戦うと載る</span></div><div class="cdxg">' + eli('red').map(t => cell(t, g.seen[t])).join('') + '</div>' +
      '<div class="lbl">ボス</div><div class="cdxg">' + boss.map(t => cell(t, g.seen[t] || g.bossKilled[t])).join('') + '</div></div></div>');
    $('back').onclick = S.home; paintIcons(el); bindDetail(el, true);
  };
  // ---- 戦績
  S.records = function () {
    const g = M.get(), r = g.rec, st = g.stats, rate = st.battles ? Math.round(st.wins / st.battles * 100) : 0;
    const fast = Object.keys(IK.MISSIONS).map(m => '<tr><td>' + IK.MISSIONS[m].name + '</td><td>' + (r.fast[m] ? r.fast[m] + ' ターン' : '－') + '</td></tr>').join('');
    const el = put('<div class="page"><div class="top"><button id="back">← ホーム</button><b>戦績</b></div><div class="card">' +
      '<div class="row"><span>戦闘</span><b>' + st.battles + ' 戦 ' + st.wins + ' 勝（' + rate + '%）</b></div><div class="row"><span>投了</span><b>' + st.resigns + '</b></div>' +
      '<div class="row"><span>撃破した敵</span><b>' + r.kills + '</b></div><div class="row"><span>失った部隊</span><b>' + r.lost + '</b></div>' +
      '<div class="row"><span>無傷の勝利</span><b>' + r.perfect + '</b></div><div class="row"><span>連勝（現在 / 最高）</span><b>' + r.streak + ' / ' + r.best + '</b></div>' +
      '<div class="row"><span>連戦の最高記録</span><b>' + g.runBest + ' 勝</b></div><div class="row"><span>日替わり（連続 / 通算）</span><b>' + g.daily.streak + ' / ' + g.daily.total + ' 日</b></div></div>' +
      '<div class="card"><div class="lbl">ミッション別の最短勝利</div><table class="tbl">' + fast + '</table></div></div>');
    $('back').onclick = S.home;
  };
  S.ach = function () {
    const g = M.get();
    const el = put('<div class="page"><div class="top"><button id="back">← ホーム</button><b>実績 ' + IK.ACH.filter(a => g.ach[a.id]).length + '/' + IK.ACH.length + '</b></div>' +
      IK.ACH.map(a => '<div class="card ach ' + (g.ach[a.id] ? 'got' : '') + '"><div class="row"><b>' + (g.ach[a.id] ? '★ ' : '☆ ') + esc(a.name) + '</b><span class="mut">' + (a.reward ? '+' + a.reward + '点' : '称号') + '</span></div><div class="mut">' + esc(a.text) + '</div></div>').join('') + '</div>');
    $('back').onclick = S.home;
  };

  // ---- 遊び方
  S.help = function () {
    const el = put('<div class="page"><div class="top"><button id="back">← ホーム</button><b>遊び方</b></div><div class="card text">' +
      '<h3>流れ</h3><p>手持ちの部隊から出撃枠に編成して出撃します。よく使う編成は、編成画面で 3 つまで保存でき、ボタン 1 つで呼び出せます。戦闘中の生産はありません。勝つと戦勝点がもらえ、強化・解禁・枠の拡大に使います。</p>' +
      '<h3>操作</h3><p>部隊を選ぶ→青いマスへ移動→武器を選び赤枠の敵をタップして攻撃。移動後は取り消せます。全員動かしたら「ターン終了」。敵のターン中は、下の「敵ターン 速さ」ボタンで x1・x2・x4 に切り替えられます（設定の「敵ターンの速さ」と同じ）。戦闘中に画面の上の帯（ターンと目標。右端に「i」）をタップすると、作戦情報（勝利条件・敵の傾向と指揮官・偵察情報・視界内の敵・撃破した敵）をいつでも見直せます。</p>' +
      '<h3>拡大・縮小</h3><p>盤の下の「－」「＋」で縮小・拡大します。真ん中の札は今の大きさで、押すと標準に戻ります（広い地図では、標準のときに押すと全体が見える大きさ）。スマホは 2 本指でつまんで広げる・狭める、PC は Ctrl＋マウスのホイール（トラックパッドのピンチ）・キーの ＋／－／0 でも変えられ、拡大した盤はマウスでつかんで動かせます。</p>' +
      '<h3>武器</h3><p>白兵（射程1）は強い代わりに、命中すると自分も反動を受けます。射撃は射程2〜3、榴弾砲・大弩などは2〜5（多連装弾は2〜4）。近すぎると撃てません。撃たれた側は生き残れば反撃します。</p>' +
      '<h3>包囲</h3><p>攻撃する敵の隣に、攻撃する部隊とは別の味方がいると、ダメージが上がります（1体で+15%、2体以上で+30%）。前衛で敵に張り付き、砲兵や戦車で撃つと効きます。敵も同じなので、敵の群れの真ん中に飛び込むと、反撃も攻撃も重くなります。予想に「包囲+15%」、反撃が重いときは「反撃-n(包囲)」と出ます。直線・着弾点の武器と自爆には効きません。</p>' +
      '<h3>旗手（敵）</h3><p>敵の<b>旗手</b>は、周囲' + IK.RALLY_R + 'マスの味方を鼓舞し、通常攻撃と反撃のダメージを+' + Math.round(IK.UNITS.banner.rally * 100) + '%にします（盤に金の点線の網で出ます）。旗手自身は弱いので、先に倒すと敵の攻撃が軽くなります。傾向が「物量」「重装」の戦闘で出ます（キャンペーンには出ません）。</p>' +
      '<h3>索敵</h3><p>暗いマスは視界の外で、敵は見えず狙えません。見失った敵は、最後に見た位置に薄い絵と「?」が残ります（そこを見に行って、いなければ消えます）。見えている敵をタップすると、その敵が次の手番に動ける所（赤い塗り）と撃てる所（赤枠）が出ます。下の「敵の射程」ボタンを押すと、見えている敵全部が撃てるマスを赤い網で表示します（もう一度押すと消えます）。視界は味方で共有。偵察車・ドローンなどが遠くまで見えます。戦車・重戦車・自走砲・ロケット砲の視界は 2 で固定（強化できません）なので、見つけるのは偵察役に任せます。</p>' +
      '<h3>チャージ武器</h3><p>レールガン車などは、攻撃を受けずに3ターンしのぐと撃てます（動いていても溜まります。攻撃を受けると0に戻ります）。味方のレールガン車と大臼砲は、溜まった状態で出撃するので1ターン目から撃てます。撃つと、6方向のどれかへ直線5マスの全部隊に戦車砲4発分（命中99%）。味方も、視界の外にも当たります。山のマスで止まり、山の上の部隊には当たりますが、その向こうには届きません。「直線を撃つ」で方向のマスをタップし、「発射！」で撃ちます。次世代レールガン車は2ターンで溜まり、次世代戦車砲4発分を撃ちます（直線は5マスのまま）。大臼砲は、射程3〜5の好きなマスに撃ち込みます（中心は戦車砲3発分、周囲1マスは60%、味方も当たる）。動いたあとは撃てません。敵の大魔導師（難・極）も同じ技を使います。溜めた敵は早めに攻撃して、溜めを崩しましょう。</p>' +
      '<h3>ジャミング</h3><p>電子戦車の周囲2マスにいる敵は、視界が1下がり、観測射撃の恩恵も受けられません。敵の幻術師（難・極）も同じ力を持ちます。</p>' +
      '<h3>補給</h3><p>本陣の周囲・街・砦で弾薬・燃料が満タン。街と砦では体力も回復します。<b>補給部隊</b>を選んで「補給」ボタンを押すと、隣り合う味方のうち補給が要る部隊が緑の枠になります。タップした1体の弾薬・燃料を満タンにし、体力を1/4回復します（攻撃の代わり。自身の弾薬・燃料は無限）。</p><h3>デコイ</h3><p>補給部隊は 1 戦に 1 回、動く前に「デコイ設置」で、動けるマスにデコイを置けます（置くと補給部隊は行動済み）。デコイは補給部隊と同じ HP・機動・視界で、敵からは同じように狙われます。銃はなく、次のターンから動いて<b>自爆</b>できます。周囲 1 マスの<b>敵も味方も</b>に戦車砲 2.5 発分（命中 99%）。置いたターンは動けません。</p>' +
      '<h3>広いマップ</h3><p>ホームで広さ（小・中・大）を選べます。広いと機動力の高い部隊が活き、敵は塊に分かれて待ち構えます。塊は、自軍が近づく・攻撃される・（防衛は）時間が来ると動き出し、一度に全部が襲ってくることはありません。敵が増えるぶん戦勝点も増え、ターン数と燃料も増えます。「全体表示」ボタンで地図全体を見られます。</p>' +
      '<h3>ミッション</h3><p>占領：砦をすべて確保。殲滅：敵を全滅。旗艦撃破：敵の旗艦を倒す（難以上はボス）。防衛：指定ターン耐える。<br>敗北：本陣のマスで敵の地上部隊にターンを終えられる／全滅／ターン切れ。<b>飛行部隊は占領できません。</b></p>' +
      '<h3>戦闘後の活躍表</h3><p>結果の画面に、部隊ごとの与ダメージ・撃破数・受けたダメージの表が出ます。★は与ダメージがいちばん多かった部隊、✕は倒れた部隊です。次の編成を考えるときの目安にしてください（デコイなど召喚した部隊は数えません）。</p>' +
      '<h3>投了</h3><p>勝ち目がなければ投了できます。得られる戦勝点は、勝利の基本点の1/4×進行率です。</p>' +
      '<h3>ボス</h3><p>複数マスにまたがる巨大な敵。黄色い点の弱点に射程が届く位置から撃つと大ダメージです。ヒュドラは首が切れるほど弱まりますが、2ターンごとに1本再生します。浮遊城は動きませんが、ワイバーンを呼びます。</p>' +
      '<h3>地形と相性</h3><p>車両（戦車・機械化歩兵・自走砲など）は、森・都市・砦の遮蔽が弱くなり（7割）、森では進むのに余分に1かかります。歩兵は、森・都市・山・砦に入ると、車両の攻撃に少し強くなります（1.3倍）。大弩・投石・投岩・巨人の棍棒は、車両に大きなダメージを与えます。開けた場所では戦車は今までどおり強い。</p>' +
      '<h3>観測射撃</h3><p>偵察車・ドローン・特殊部隊は「観測役」。その視界の中の標的には、砲・狙撃銃・ロケットの命中が上がります（予想に「観測」と出ます）。観測役が前に出て、砲兵が後ろから撃つ使い方が活きます。</p>' +
      '<h3>戦場イベント</h3><p>濃霧：全部隊の視界が1減る。嵐：飛行部隊は命中が下がり、移動も1減る。増援：3ターン目に敵の増援が来る。</p>' +
      '<h3>日替わり・連戦</h3><p>日替わり：日付で条件（ミッション・イベント・編成）が決まる、全員同じ挑戦です。強化なしの固定編成で戦い、1日1回、初めて勝つと戦勝点がもらえます（連続日数でボーナス）。連戦：現在の編成で戦いを勝ち進みます。部隊は消耗したまま次へ進み、勝つたびに報酬を3つから選びます。負けるかあきらめると終了で、勝った数に応じた戦勝点が入ります。</p>' +
      '<h3>新しいミッション・地形</h3><p>護衛：輸送隊を出口（金色のマス）まで。脱出：半数以上を出口から脱出。拠点防衛：最初は自軍の拠点を守る。強襲：敵司令部（赤いマス）を占領。救出：敵陣の孤立部隊（「救」の札）の隣で地上部隊がターンを終えると合流、本陣（周囲 1 マスも可）まで連れ帰る。合流までは敵から見えない。橋は川を渡れます（重戦車は渡れません）。森にいる地上部隊は、近づくか、撃たれるまで見えません。夜間は視界が大きく減ります。</p>' +
      '<h3>キャンペーン・マップ・実績</h3><p>キャンペーンは全120面（10面ごとの章。第13面からは広さ・地形・敵編成・ボスが面ごとに変わる）で、前の面をクリアすると次が開きます。初回クリアで戦勝点と新部隊がもらえます。ホームでは固定マップを選べ、シードを入れると同じ地形を遊べます（戦闘後にシードが表示されます）。実績を達成すると戦勝点がもらえます。</p>' +
      '<button id="tut">チュートリアルをもう一度</button></div></div>');
    $('back').onclick = S.home; $('tut').onclick = () => { S.home(); IK.ui.tutorial(); };
  };

  // ---- 設定
  S.settings = function () {
    const g = M.get();
    const el = put('<div class="page"><div class="top"><button id="back">← ホーム</button><b>設定</b></div><div class="card">' +
      '<div class="row"><span>効果音</span><button id="snd">' + (g.settings.sound ? 'オン' : 'オフ') + '</button></div>' +
      '<div class="row"><span>BGM</span><button id="bgm">' + (g.settings.music ? 'オン' : 'オフ') + '</button></div>' +
      '<div class="row"><span>移動アニメ</span><button id="anim">' + (g.settings.anim ? 'オン' : 'オフ') + '</button></div>' +
      '<div class="row"><span>敵ターンの速さ</span><button id="aispd">' + ({ 1: '普通', 2: '速い', 4: 'とても速い' })[g.settings.aiSpd] + '</button></div></div>' +
      '<div class="card"><div class="lbl">引き継ぎコード</div><textarea id="code" rows="4" spellcheck="false"></textarea>' +
      '<div class="row"><button id="exp">書き出す</button><button id="imp">読み込む</button></div><div class="mut" id="msg"></div></div>' +
      '<div class="card"><button class="warn" id="rst">データを初期化</button></div></div>');
    $('back').onclick = S.home;
    $('bgm').onclick = () => { g.settings.music = !g.settings.music; M.put(); if (IK.audio) { if (g.settings.music) IK.audio.musicRefresh(); else IK.audio.music('off'); } S.settings(); };
    $('snd').onclick = () => { g.settings.sound = !g.settings.sound; M.put(); S.settings(); if (g.settings.sound && IK.audio) IK.audio.play('select'); };
    $('anim').onclick = () => { g.settings.anim = !g.settings.anim; M.put(); S.settings(); };
    $('aispd').onclick = () => { const L = IK.AI_SPEEDS; g.settings.aiSpd = L[(L.indexOf(g.settings.aiSpd) + 1) % L.length]; M.put(); S.settings(); };   // 敵ターンの速さ（§9t）。戦闘中は下のボタンでも切り替えられる
    $('exp').onclick = () => { $('code').value = M.exportCode(); $('msg').textContent = 'このコードを保存しておくと、別の端末で読み込めます。'; };
    $('imp').onclick = () => { $('msg').textContent = M.importCode($('code').value) ? '読み込みました。' : '読み込めませんでした（コードが違うか、古い形式です）。'; };
    $('rst').onclick = () => { const b = IK.ui.overlay('<h2>初期化しますか？</h2><p>戦勝点・強化・解禁がすべて消えます。</p><button class="warn" id="y">初期化する</button><button id="n">やめる</button>'); b.querySelector('#y').onclick = () => { M.reset(); IK.ui.closeOverlay(); S.home(); }; b.querySelector('#n').onclick = IK.ui.closeOverlay; };
  };
})(globalThis);
