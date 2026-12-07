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
  function put(html) { const el = $('screen'); el.innerHTML = html; paintIcons(el); bindDetail(el); return el; }
  const chip = (cls, label, on, attr) => '<button class="chipb ' + (on ? 'on ' : '') + cls + '" ' + attr + '>' + label + '</button>';
  const unitLine = t => { const d = IK.UNITS[t]; return 'HP' + d.hp + ' 移' + d.mov + ' 視' + d.vis + ' 装' + d.armor + '　' + d.weapons.map(w => IK.WEAPONS[w].name + '(' + rng(IK.WEAPONS[w]) + ')').join('・'); };

  // ---- 部隊の詳細（編成・強化・解禁でアイコンをタップ）。強化は所有している種類だけ反映する
  S.unitDetail = function (t) {
    const d = IK.UNITS[t], g = M.get(), own = g.owned.includes(t), up = own ? M.upgOf(t) : {};
    const hp = d.hp + (up.hp || 0) * IK.UPG.hp.step, mov = d.mov + (up.mov || 0), vis = d.vis + (up.vis || 0);
    const am = 1 + (up.atk || 0) * IK.UPG.atk.step, accAdd = (up.acc || 0) * IK.UPG.acc.step;
    const ammo = d.ammo < 99 ? d.ammo + (up.ammo || 0) * IK.UPG.ammo.step : null;
    const bonus = (v, b, unit) => b ? ' <span class="up">(' + v + '+' + b + (unit || '') + ')</span>' : '';
    const feat = [];
    if (d.fly) feat.push('飛行（地形の防御・移動制限を受けない）'); if (d.noTank) feat.push('山に入れない');
    if (d.supplier) feat.push('補給：行動で、隣り合う味方を1体選び、弾薬・燃料を満タンにしてHPを1/4回復（攻撃の代わり）。自身の弾薬・燃料は無限');
    if (d.heal) feat.push('隣接' + (d.healKinds ? (d.healKinds.includes('foot') ? '歩兵' : '車両・航空機') : '味方') + 'を毎ターン' + d.heal + '回復');
    if (d.elite) feat.push('上位ユニット（元：' + IK.UNITS[d.elite].name + '）');
    const stat = (n, v) => '<div class="st"><small>' + n + '</small><b>' + v + '</b></div>';
    const ws = d.weapons.map(id => {
      const w = IK.WEAPONS[id], acc = Math.min(IK.ACC_MAX, w.acc + accAdd), atk = Math.round(w.atk * am * 10) / 10, tags = [];
      if (w.melee) tags.push('白兵'); if (w.recoil) tags.push('反動' + Math.round(w.recoil * 100) + '%（当てたダメージの分だけ自分も受ける）');
      if (w.cost === 'ammo') tags.push('弾薬を消費'); if (w.cost === 'mp') tags.push('魔力を消費'); if (w.moveFire === false) tags.push('移動後は撃てない');
      if (w.pierce >= 99) tags.push('装甲を無視'); else if (w.pierce >= 3) tags.push('装甲貫通' + w.pierce); if (w.vsFly) tags.push('飛行に×' + w.vsFly); if (w.vsGround) tags.push('地上に×' + w.vsGround);
      return '<div class="wp"><div class="wn"><b>' + esc(w.name) + '</b><span>射程 ' + rng(w) + '　命中 ' + Math.round(acc * 100) + '%' + (accAdd ? ' <span class="up">(+' + Math.round(accAdd * 100) + ')</span>' : '') + '　攻撃 ' + atk + '</span></div>' +
        (tags.length ? '<div class="mut">' + tags.join('・') + '</div>' : '') + '</div>';
    }).join('');
    const box = IK.ui.overlay('<h2>' + esc(d.name) + '</h2><div class="dtl"><div class="dhead">' + icon(t) + '<div class="mut">' + (own ? '所有中' : '未解禁') + '　出撃コスト ' + (own ? M.unitCost(t) : d.cost) + '</div></div>' +
      '<div class="grid">' + stat('HP', hp + bonus(d.hp, hp - d.hp)) + stat('装甲', d.armor) + stat('移動', mov + bonus(d.mov, mov - d.mov)) + stat('視界', vis + bonus(d.vis, vis - d.vis)) +
      (ammo !== null ? stat('弾薬', ammo + bonus(d.ammo, ammo - d.ammo)) : '') + (d.fuel < 99 ? stat('燃料', d.fuel) : '') + (d.mp ? stat('魔力', d.mp) : '') + stat('攻撃強化', '+' + Math.round((am - 1) * 100) + '%') + '</div>' +
      (feat.length ? '<div class="mut ft">' + feat.map(esc).join('<br>') + '</div>' : '') + '<div class="wps">' + ws + '</div></div>' +
      '<button class="pri" id="dclose">閉じる</button>');
    paintIcons(box); box.querySelector('#dclose').onclick = IK.ui.closeOverlay;
  };
  // 一覧のアイコン（canvas）をタップしたら詳細を開く
  function bindDetail(root) { root.querySelectorAll('canvas[data-ic]').forEach(c => { c.style.cursor = 'pointer'; c.onclick = ev => { ev.stopPropagation(); S.unitDetail(c.dataset.ic); }; }); }

  // ---- ホーム
  S.home = function () {
    const g = M.get(), v = M.validateDeck(g.deck), saved = M.hasBattle();
    const missions = [['random', 'ランダム']].concat(Object.keys(IK.MISSIONS).map(k => [k, IK.MISSIONS[k].name]));
    const el = put('<div class="home"><h1>異界戦線<small>（仮）</small></h1><div class="sub">現代の軍隊が、剣と魔法の世界へ。</div>' +
      '<div class="card"><div class="row"><b>戦勝点 ' + g.points + '</b><span>' + g.stats.wins + '勝 / ' + g.stats.battles + '戦</span></div>' +
      '<div class="lbl">ミッション</div><div class="chips">' + missions.map(([k, n]) => chip('', n, g.mission === k, 'data-m="' + k + '"')).join('') + '</div>' +
      '<div class="lbl">マップ <span class="mut">' + (g.map === 'random' ? '毎回ランダムに生成' : IK.MAPS[g.map].text) + '</span></div><div class="chips">' + [['random', 'ランダム']].concat(Object.keys(IK.MAPS).map(k => [k, IK.MAPS[k].name])).map(([k, n]) => chip('', n, g.map === k, 'data-map="' + k + '"')).join('') + '</div>' +
      '<div class="lbl">難易度 <span class="mut">' + IK.DIFF[g.diff].text + '／戦勝点 ×' + IK.DIFF[g.diff].mult + '</span></div><div class="chips">' + Object.keys(IK.DIFF).map(k => chip('', IK.DIFF[k].name, g.diff === k, 'data-d="' + k + '"')).join('') + '</div>' +
      '<div class="lbl">広さ <span class="mut">' + (g.map !== 'random' ? '固定マップは小のみ' : IK.SIZES[g.size].text + '／戦勝点 ×' + IK.SIZES[g.size].pts) + '</span></div><div class="chips">' + Object.keys(IK.SIZES).map(k => chip('', IK.SIZES[k].name, (g.map !== 'random' ? 'S' : g.size) === k, g.map !== 'random' ? 'disabled' : 'data-sz="' + k + '"')).join('') + '</div>' +
      '<div class="lbl">出撃編成 <span class="mut">' + g.deck.length + '/' + g.slots + '枠　コスト ' + v.cost + '/' + v.cap + '</span></div><div class="deckrow">' + g.deck.map(t => icon(t)).join('') + '</div>' +
      (v.ok ? '' : '<div class="err">' + v.errors.join(' ／ ') + '</div>') +
      '<button class="pri big" id="go" ' + (v.ok ? '' : 'disabled') + '>出撃</button>' + (saved ? '<button class="big" id="resume">戦闘を再開する</button>' : '') + '</div>' +
      '<div class="row seedrow"><span class="mut">シード（空欄でランダム。同じシード・マップ・ミッションなら地形が同じ）</span><input id="seed" inputmode="numeric" maxlength="7" placeholder="例 12345"></div>' +
      '<div class="grid2"><button id="daily">日替わり <small>' + (g.daily.last === M.today() ? '達成' : '未達成') + (g.daily.streak ? '・' + g.daily.streak + '日連続' : '') + '</small></button><button id="run">連戦 <small>' + (g.run ? '第' + g.run.n + '戦' : '最高 ' + g.runBest + '勝') + '</small></button></div>' +
      '<button class="big camp" id="camp">キャンペーン <small>' + IK.CAMPAIGN.filter(c => g.camp[c.id]).length + '/' + IK.CAMPAIGN.length + '</small></button>' +
      '<div class="grid2"><button id="deck">編成</button><button id="shop">強化・解禁</button><button id="ach">実績 <small>' + IK.ACH.filter(a => g.ach[a.id]).length + '/' + IK.ACH.length + '</small></button><button id="help">遊び方</button><button id="cfg">設定</button></div>' + trophyHtml(g) + '</div>');
    el.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { g.mission = b.dataset.m; M.put(); S.home(); });
    el.querySelectorAll('[data-map]').forEach(b => b.onclick = () => { g.map = b.dataset.map; M.put(); S.home(); });
    el.querySelectorAll('[data-sz]').forEach(b => b.onclick = () => { g.size = b.dataset.sz; M.put(); S.home(); });
    el.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { g.diff = b.dataset.d; M.put(); S.home(); });
    $('go').onclick = () => {
      const typed = ($('seed').value || '').replace(/[^0-9]/g, ''), seed = typed ? parseInt(typed, 10) : Math.floor(Math.random() * 1e6), m = g.mission === 'random' ? Object.keys(IK.MISSIONS)[seed % Object.keys(IK.MISSIONS).length] : g.mission;
      IK.ui.begin({ seed, mission: m, diff: g.diff, map: g.map === 'random' ? null : g.map, size: g.map === 'random' ? g.size : 'S', deck: M.deckList() }, true);
    };
    if (saved) $('resume').onclick = () => { if (!IK.ui.resume()) S.home(); };
    $('camp').onclick = S.campaign; $('ach').onclick = S.ach; $('daily').onclick = S.daily; $('run').onclick = () => (g.run && g.run.phase === 'reward') ? S.runReward() : S.run();
    $('deck').onclick = S.deck; $('shop').onclick = () => S.shop('up'); $('help').onclick = S.help; $('cfg').onclick = S.settings;
  };
  function trophyHtml(g) {
    let h = '<div class="card"><div class="lbl">トロフィー（勝利した回数）</div><table class="tro"><tr><th></th>' + Object.keys(IK.DIFF).map(k => '<th>' + IK.DIFF[k].name + '</th>').join('') + '</tr>';
    for (const m in IK.MISSIONS) h += '<tr><td>' + IK.MISSIONS[m].name + '</td>' + Object.keys(IK.DIFF).map(d => { const n = g.trophies[m + ':' + d] || 0; return '<td class="' + (n ? 'got' : '') + '">' + (n ? '★' + n : '－') + '</td>'; }).join('') + '</tr>';
    return h + '</table></div>';
  }

  // ---- 編成
  S.deck = function () {
    const g = M.get(); let dk = g.deck.slice();
    const render = () => {
      const cost = M.deckCost(dk), cap = M.cap();
      const el = put('<div class="page"><div class="top"><button id="back">← ホーム</button><b>編成</b></div>' +
        '<div class="card"><div class="row"><span>出撃枠 <b>' + dk.length + '/' + g.slots + '</b></span><span>コスト <b class="' + (cost > cap ? 'bad' : '') + '">' + cost + '/' + cap + '</b></span></div>' +
        '<div class="deckrow">' + (dk.map((t, i) => '<div class="slot">' + icon(t) + '<small>' + esc(IK.UNITS[t].name) + '</small><button class="rm" data-rm="' + i + '" aria-label="外す">×</button></div>').join('') || '<span class="mut">タップで追加</span>') + '</div>' +
        '<div class="row"><button id="auto">おまかせ編成</button><button id="clear">空にする</button></div></div>' +
        '<div class="list">' + g.owned.map(t => {
          const d = IK.UNITS[t], c = M.unitCost(t), n = dk.filter(x => x === t).length, can = dk.length < g.slots && cost + c <= cap;
          return '<div class="item">' + icon(t) + '<div class="body"><b>' + esc(d.name) + '</b> <span class="cost">コスト' + c + '</span> <span class="mut">×' + n + '</span><div class="sub">' + unitLine(t) + '</div></div><button data-add="' + t + '" ' + (can ? '' : 'disabled') + '>＋</button></div>';
        }).join('') + '</div></div>');
      const apply = () => { M.setDeck(dk); render(); };
      $('back').onclick = S.home;
      el.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { dk.push(b.dataset.add); apply(); });
      el.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { dk.splice(+b.dataset.rm, 1); apply(); });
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
        return '<div class="item col"><div class="row">' + icon(t) + '<div class="body"><b>' + esc(d.name) + '</b> <span class="cost">コスト' + M.unitCost(t) + '</span><div class="sub">HP ' + (d.hp + (u.hp || 0) * IK.UPG.hp.step) + '　移動 ' + (d.mov + (u.mov || 0)) + '　視界 ' + (d.vis + (u.vis || 0)) + '　攻撃 +' + Math.round((u.atk || 0) * IK.UPG.atk.step * 100) + '%</div></div></div>' +
          '<div class="upg">' + Object.keys(IK.UPG).filter(k => IK.upgApplies(t, k)).map(k => {
            const U = IK.UPG[k], lv = u[k] || 0, c = M.upgNext(t, k), pips = U.costs.map((_, i) => '<i class="' + (i < lv ? 'f' : '') + '"></i>').join('');
            return '<div class="ur"><span>' + U.name + '</span><span class="pips">' + pips + '</span><button data-up="' + t + ':' + k + '" ' + (c === null || g.points < c ? 'disabled' : '') + '>' + (c === null ? '最大' : c + '点') + '</button></div>';
          }).join('') + '</div></div>';
      }).join('') + '</div><div class="mut note">命中は1段で+5ポイント（上限98%）。移動・索敵は1違うだけで戦い方が変わるため高価です。強化しても出撃コストは変わりません（敵の数だけ、強化に応じて少し増えます）。</div>';
    } else if (tab === 'unlock') {
      const locked = blue().filter(t => !g.owned.includes(t)).sort((a, b) => (IK.UNITS[a].elite ? 1 : 0) - (IK.UNITS[b].elite ? 1 : 0));
      body = '<div class="list">' + (locked.map(t => {
        const d = IK.UNITS[t], c = M.unlockCost(t), need = d.elite && !g.owned.includes(d.elite);   // 上位は元の兵科が前提
        return '<div class="item">' + icon(t) + '<div class="body"><b>' + esc(d.name) + '</b> ' + (d.elite ? '<span class="cost">上位</span> ' : '') + '<span class="cost">コスト' + d.cost + '</span><div class="sub">' + unitLine(t) + (need ? '<br>先に「' + esc(IK.UNITS[d.elite].name) + '」の解禁が必要' : '') + '</div></div><button data-ul="' + t + '" ' + (need || g.points < c ? 'disabled' : '') + '>' + c + '点</button></div>';
      }).join('') || '<div class="mut">すべて解禁済みです</div>') + '</div>';
    } else {
      const sc = M.slotNext(), cc = M.capNext();
      body = '<div class="list"><div class="item"><div class="body"><b>出撃枠</b> ' + g.slots + ' → ' + (sc === null ? '最大' : g.slots + 1) + '<div class="sub">操作量の上限として最大' + IK.META.slotsMax + '枠</div></div><button id="bslot" ' + (sc === null || g.points < sc ? 'disabled' : '') + '>' + (sc === null ? '最大' : sc + '点') + '</button></div>' +
        '<div class="item"><div class="body"><b>コスト上限</b> ' + M.cap() + ' → ' + (cc === null ? '最大' : M.cap() + IK.META.capStep) + '<div class="sub">強い部隊を多く出すための枠。最大' + IK.META.capMax + '</div></div><button id="bcap" ' + (cc === null || g.points < cc ? 'disabled' : '') + '>' + (cc === null ? '最大' : cc + '点') + '</button></div></div>';
    }
    const el = put('<div class="page"><div class="top"><button id="back">← ホーム</button><b>強化・解禁</b><span class="pts">' + g.points + '点</span></div>' + tabs + body + '</div>');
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

  // ---- キャンペーン（全12面。前の面をクリアすると次が開く）
  S.campaign = function () {
    const g = M.get();
    const rows = IK.CAMPAIGN.map((c, i) => {
      const open = M.stageOpen(c.id), done = !!g.camp[c.id], m = IK.MISSIONS[c.mission], d = M.stageDeck(c);
      return '<div class="card stage ' + (open ? '' : 'lock') + '"><div class="row"><b>' + (i + 1) + '. ' + esc(c.name) + '</b><span class="mut">' + (done ? '★クリア済' : open ? '挑戦可' : '未開放') + '</span></div>' +
        (open ? '<div class="mut">' + esc(c.story) + '</div><div class="mut">' + m.name + '・' + IK.DIFF[c.diff].name + '・' + IK.MAPS[c.map].name + (c.event !== 'none' ? '・' + IK.EVENTS[c.event].name : '') + '　編成 ' + c.slots + '枠/コスト' + c.cap + 'まで</div>' +
          '<div class="mut">初回報酬：' + c.reward.points + '点' + (c.reward.unlock ? '＋' + IK.UNITS[c.reward.unlock].name + '解禁' : '') + '</div>' +
          (d.trimmed ? '<div class="err">編成が面の上限を超えるため、後ろの部隊は外れます（' + d.deck.length + '部隊で出撃）</div>' : '') +
          '<button class="pri" data-st="' + c.id + '" ' + (d.deck.length ? '' : 'disabled') + '>' + (done ? 'もう一度' : '出撃') + '</button>' : '') + '</div>';
    }).join('');
    const el = put('<div class="page"><div class="top"><button id="back">← ホーム</button><b>キャンペーン</b></div>' + rows + '</div>');
    $('back').onclick = S.home;
    el.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { const c = M.stage(b.dataset.st); IK.ui.begin({ stage: c.id, deck: M.stageDeck(c).deck }, true); });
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
  S.ach = function () {
    const g = M.get();
    const el = put('<div class="page"><div class="top"><button id="back">← ホーム</button><b>実績 ' + IK.ACH.filter(a => g.ach[a.id]).length + '/' + IK.ACH.length + '</b></div>' +
      IK.ACH.map(a => '<div class="card ach ' + (g.ach[a.id] ? 'got' : '') + '"><div class="row"><b>' + (g.ach[a.id] ? '★ ' : '☆ ') + esc(a.name) + '</b><span class="mut">' + (a.reward ? '+' + a.reward + '点' : '称号') + '</span></div><div class="mut">' + esc(a.text) + '</div></div>').join('') + '</div>');
    $('back').onclick = S.home;
  };

  // ---- 遊び方
  S.help = function () {
    const el = put('<div class="page"><div class="top"><button id="back">← ホーム</button><b>遊び方</b></div><div class="card text">' +
      '<h3>流れ</h3><p>手持ちの部隊から出撃枠に編成して出撃します。戦闘中の生産はありません。勝つと戦勝点がもらえ、強化・解禁・枠の拡大に使います。</p>' +
      '<h3>操作</h3><p>部隊を選ぶ→青いマスへ移動→武器を選び赤枠の敵をタップして攻撃。移動後は取り消せます。全員動かしたら「ターン終了」。</p>' +
      '<h3>武器</h3><p>白兵（射程1）は強い代わりに、命中すると自分も反動を受けます。射撃は射程2〜3、榴弾砲などは2〜4。近すぎると撃てません。撃たれた側は生き残れば反撃します。</p>' +
      '<h3>索敵</h3><p>暗いマスは視界の外で、敵は見えず狙えません。視界は味方で共有。偵察車・ドローンなどが遠くまで見えます。</p>' +
      '<h3>補給</h3><p>本陣の周囲・街・砦で弾薬・燃料が満タン。街と砦では体力も回復します。<b>補給部隊</b>を選んで「補給」ボタンを押すと、隣り合う味方のうち補給が要る部隊が緑の枠になります。タップした1体の弾薬・燃料を満タンにし、体力を1/4回復します（攻撃の代わり。自身の弾薬・燃料は無限）。</p>' +
      '<h3>広いマップ</h3><p>ホームで広さ（小・中・大）を選べます。広いと機動力の高い部隊が活き、敵は塊に分かれて待ち構えます。塊は、自軍が近づく・攻撃される・（防衛は）時間が来ると動き出し、一度に全部が襲ってくることはありません。敵が増えるぶん戦勝点も増え、ターン数と燃料も増えます。「全体表示」ボタンで地図全体を見られます。</p>' +
      '<h3>ミッション</h3><p>占領：砦をすべて確保。殲滅：敵を全滅。旗艦撃破：敵の旗艦を倒す（難以上はボス）。防衛：指定ターン耐える。<br>敗北：本陣のマスで敵の地上部隊にターンを終えられる／全滅／ターン切れ。<b>飛行部隊は占領できません。</b></p>' +
      '<h3>投了</h3><p>勝ち目がなければ投了できます。得られる戦勝点は、勝利の基本点の1/4×進行率です。</p>' +
      '<h3>ボス</h3><p>複数マスにまたがる巨大な敵。黄色い点の弱点に射程が届く位置から撃つと大ダメージです。ヒュドラは首が切れるほど弱まりますが、2ターンごとに1本再生します。浮遊城は動きませんが、ワイバーンを呼びます。</p>' +
      '<h3>戦場イベント</h3><p>濃霧：全部隊の視界が1減る。嵐：飛行部隊は命中が下がり、移動も1減る。増援：3ターン目に敵の増援が来る。</p>' +
      '<h3>日替わり・連戦</h3><p>日替わり：日付で条件（ミッション・イベント・編成）が決まる、全員同じ挑戦です。強化なしの固定編成で戦い、1日1回、初めて勝つと戦勝点がもらえます（連続日数でボーナス）。連戦：現在の編成で戦いを勝ち進みます。部隊は消耗したまま次へ進み、勝つたびに報酬を3つから選びます。負けるかあきらめると終了で、勝った数に応じた戦勝点が入ります。</p>' +
      '<h3>新しいミッション・地形</h3><p>護衛：輸送隊を出口（金色のマス）まで。脱出：半数以上を出口から脱出。拠点防衛：最初は自軍の拠点を守る。強襲：敵司令部（赤いマス）を占領。橋は川を渡れます。森にいる地上部隊は、近づくか、撃たれるまで見えません。夜間は視界が大きく減ります。</p>' +
      '<h3>キャンペーン・マップ・実績</h3><p>キャンペーンは全12面（第9面から第2章）で、前の面をクリアすると次が開きます。初回クリアで戦勝点と新部隊がもらえます。ホームでは固定マップを選べ、シードを入れると同じ地形を遊べます（戦闘後にシードが表示されます）。実績を達成すると戦勝点がもらえます。</p>' +
      '<button id="tut">チュートリアルをもう一度</button></div></div>');
    $('back').onclick = S.home; $('tut').onclick = () => { S.home(); IK.ui.tutorial(); };
  };

  // ---- 設定
  S.settings = function () {
    const g = M.get();
    const el = put('<div class="page"><div class="top"><button id="back">← ホーム</button><b>設定</b></div><div class="card">' +
      '<div class="row"><span>効果音</span><button id="snd">' + (g.settings.sound ? 'オン' : 'オフ') + '</button></div>' +
      '<div class="row"><span>移動アニメ</span><button id="anim">' + (g.settings.anim ? 'オン' : 'オフ') + '</button></div></div>' +
      '<div class="card"><div class="lbl">引き継ぎコード</div><textarea id="code" rows="4" spellcheck="false"></textarea>' +
      '<div class="row"><button id="exp">書き出す</button><button id="imp">読み込む</button></div><div class="mut" id="msg"></div></div>' +
      '<div class="card"><button class="warn" id="rst">データを初期化</button></div></div>');
    $('back').onclick = S.home;
    $('snd').onclick = () => { g.settings.sound = !g.settings.sound; M.put(); S.settings(); if (g.settings.sound && IK.audio) IK.audio.play('select'); };
    $('anim').onclick = () => { g.settings.anim = !g.settings.anim; M.put(); S.settings(); };
    $('exp').onclick = () => { $('code').value = M.exportCode(); $('msg').textContent = 'このコードを保存しておくと、別の端末で読み込めます。'; };
    $('imp').onclick = () => { $('msg').textContent = M.importCode($('code').value) ? '読み込みました。' : '読み込めませんでした（コードが違うか、古い形式です）。'; };
    $('rst').onclick = () => { const b = IK.ui.overlay('<h2>初期化しますか？</h2><p>戦勝点・強化・解禁がすべて消えます。</p><button class="warn" id="y">初期化する</button><button id="n">やめる</button>'); b.querySelector('#y').onclick = () => { M.reset(); IK.ui.closeOverlay(); S.home(); }; b.querySelector('#n').onclick = IK.ui.closeOverlay; };
  };
})(globalThis);
