// 戦闘画面の入力・HUD・ターン進行・演出・リプレイ。ゲームロジックは engine / ai に任せる。ホーム系の画面は screens.js。
(function (G) {
  const IK = G.IK, H = IK.hex, E = IK.engine, R = IK.render, M = IK.meta;
  const $ = id => document.getElementById(id);
  const P = new URLSearchParams(location.search);
  const D = u => IK.UNITS[u.type];
  let s = null, player = 'blue', rp = null, wsel = null, tw = {}, mode = 'idle', sel = null, reach = null, targets = [], forecast = {}, inspect = null, inspectHq = false, inspectCell = null,
    busy = false, fx = [], timer = null, loop = 0, anim = {}, resultTimer = null, sizeKey = '', epoch = 0;
  const UI = {};
  IK.ui = UI;

  window.addEventListener('error', e => document.body.setAttribute('data-err', (document.body.getAttribute('data-err') || '') + e.message + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno + ' '));
  const snd = n => { if (IK.audio) IK.audio.play(n); };

  // ---- 画面切り替え・オーバーレイ
  UI.show = function (name) { $('battle').style.display = name === 'battle' ? '' : 'none'; $('screen').style.display = name === 'battle' ? 'none' : ''; if (name === 'battle') { R.layout(); if (IK.audio && s) { const f = s.mission && s.mission.flagId ? E.get(s, s.mission.flagId) : null, bs = s.bossId ? E.get(s, s.bossId) : null; IK.audio.music(((f && IK.UNITS[f.type].boss) || bs) ? 'boss' : 'battle', s.seed); } } };
  UI.overlay = function (html) { $('ovbox').innerHTML = html; $('ov').classList.add('on'); return $('ovbox'); };
  UI.closeOverlay = function () { $('ov').classList.remove('on'); };
  function banner(text, ms) { const b = $('banner'); b.textContent = text; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('on'), ms || 1300); }
  UI.banner = banner;

  // ---- 戦闘の開始・再開
  function reset() {
    bossSeen = null; lastSeen = {}; epoch++; clearTimeout(timer); clearTimeout(resultTimer); mode = 'idle'; sel = null; reach = null; targets = []; forecast = {}; inspect = null; inspectHq = false; inspectCell = null; busy = false; fx = []; anim = {}; rp = null;
  }
  // 広い地図は、本陣（自軍の配置）が見える位置から始める
  function focusStart() { if (!s || !bigMap()) return; const c = R.center(s.hq.q, s.hq.r); R.focus(c.x, c.y, true); }
  // opts: { seed, mission, diff, deck, size }。brief=true で開始前の作戦説明を出す
  UI.begin = function (opts, brief, force) {
    const g0 = M.get();   // 出撃中の連戦があるのに別の戦闘を始めると、連戦は敗北で終わる。確認する
    if (!force && g0.run && g0.run.phase === 'fight' && !(opts && opts.run === true && opts.runId === g0.run.id) && M.runFightLive()) {
      const box = UI.overlay('<h2>連戦が終了します</h2><p>出撃中の連戦の戦闘があります。別の戦闘を始めると、連戦は<b>敗北</b>で終了します（' + g0.run.score + '勝ぶんの戦勝点を受け取ります）。</p><button class="warn" id="yes">別の戦闘を始める</button><button id="no">やめる</button>');
      box.querySelector('#yes').onclick = () => { UI.closeOverlay(); M.runQuit(); UI.begin(opts, brief, true); };
      box.querySelector('#no').onclick = UI.closeOverlay; return;
    }
    reset(); R.resetZoom();
    try { s = IK.battle.create(opts); } catch (e) { s = null; UI.home(); UI.overlay('<h2>戦闘を始められません</h2><p>' + String(e.message || e).replace(/[<>&]/g, '') + '</p><button id="ok">閉じる</button>').querySelector('#ok').onclick = UI.closeOverlay; return; }
    player = 'blue';
    const g = M.get(); g.lastOpts = { mission: s.opts.mission, diff: s.opts.diff, seed: s.opts.seed }; M.put();
    if (s.opts.run) M.runBegin(s);   // 連戦: 出撃した（途中で捨てると敗北扱い）
    UI.show('battle'); R.layout(); refresh(); focusStart(); M.saveBattle(s); M.saveSeen(s, lastSeen);
    const go = () => { UI.closeOverlay(); banner('作戦開始', 900); snd('start'); };
    if (brief === false) { UI.closeOverlay(); return; }
    const m = IK.MISSIONS[s.opts.mission], df = IK.DIFF[s.opts.diff], it = s.intel, st = s.opts.stage ? M.stage(s.opts.stage) : null, ev = s.opts.event !== 'none' ? IK.EVENTS[s.opts.event] : null, turns = s.mission.turns;
    const box = UI.overlay('<h2>' + (st ? '第' + (IK.CAMPAIGN.indexOf(st) + 1) + '面 ' + st.name : m.name + '（' + df.name + '）') + '</h2>' + (st ? '<p class="story">' + st.story + '</p>' : '') + (ev ? '<p class="evtline"><b>戦場イベント：' + ev.name + '</b>　' + ev.text + '</p>' : '') + (s.units.some(u => u.side === 'blue' && IK.UNITS[u.type].noBridge) && Object.keys(s.tiles).some(k => s.tiles[k] === 'bridge') ? '<p class="evtline"><b>注意</b>　この地図には橋があります。重戦車は橋を渡れません（橋でしか渡れない川の向こうへは行けません）。</p>' : '') + '<p>' + (st ? m.name + '（' + df.name + '）　' : '') + m.text + (s.opts.mission === 'defense' ? '（' + turns + 'ターン）' : '（' + turns + 'ターン以内）') + '<br>敗北条件：本陣を敵の地上部隊に占領される／全滅<br>' +
      intelText() + (seedTag() ? '<br><span style="color:#8e97ab">' + seedTag() + '</span>' : '') + '</p><button class="pri" id="go">出撃</button>');
    box.querySelector('#go').onclick = () => { go(); if (!M.get().tutorial) tutorial(); };
  };
  // 作戦説明の偵察情報（地形・敵の傾向・指揮官・対策・塊・ボス・偵察）。戦闘中の「作戦情報」（HUD をタップ）でも同じ文を出す（v0.20.1）
  function intelText() {
    const it = s.intel || {}, P = IK.ai.persona(s, 'red');
    return '地形：' + (it.theme || themeName()) + (s.opts.size && s.opts.size !== 'S' ? '（' + IK.SIZES[s.opts.size].name + '・' + IK.W + '×' + IK.H + '）' : '') + '　敵の傾向：' + (it.tendency || '固定') + (P ? '<br>敵の指揮官：<b>' + P.name + '</b>（' + P.text + '）' : '') + (s.counter ? '<br>敵は自軍の偏り（' + ({ armor: '装甲', air: '航空', foot: '歩兵', arty: '砲兵・軽車両' })[s.counter] + '）への対策を混ぜている' : '') + (it.groups ? '<br>敵は' + it.groups + 'つの塊に分かれて待ち構えている（近づく・攻撃すると動き出す）' : '') + (it.boss ? '<br><b style="color:#ffcf4a">ボス級の敵がいる</b>' : '') + '<br>偵察情報：' + (it.seen || []).filter(t => IK.UNITS[t]).map(t => IK.UNITS[t].name).join('・') + ' など';
  }
  // 傾向で多めに出る敵（重みが 1 より大きい種類。重い順）。固定の編成（キャンペーン）は出さない
  function tendFoes() {
    const T = IK.TENDENCY.find(x => x.name === (s.intel && s.intel.tendency));
    if (!T) return '';
    const ks = Object.keys(T.w).filter(k => T.w[k] > 1 && IK.UNITS[k]).sort((a, b) => T.w[b] - T.w[a]);
    return ks.length ? ks.map(k => IK.UNITS[k].name).join('・') : '';
  }
  const countBy = types => { const m = {}; for (const t of types) if (IK.UNITS[t]) m[t] = (m[t] || 0) + 1; return Object.keys(m).sort((a, b) => m[b] - m[a] || (a < b ? -1 : 1)).map(t => IK.UNITS[t].name + (m[t] > 1 ? '×' + m[t] : '')).join('・'); };
  // 戦闘中の作戦情報（画面だけ。戦闘の状態・保存・リプレイは変えない）。見えていない敵の数や種類は出さない
  UI.intel = function () {
    if (!s || $('ov').classList.contains('on')) return;
    const m = IK.MISSIONS[s.mission.type], df = IK.DIFF[s.opts.diff], st = s.opts.stage ? M.stage(s.opts.stage) : null, ev = s.opts.event && s.opts.event !== 'none' ? IK.EVENTS[s.opts.event] : null, turns = s.mission.turns;
    const fog = IK.FOG && player === 'blue' && !rp;
    const vis = s.units.filter(u => u.side === 'red' && u.hp > 0 && (!fog || E.canSee(s, 'blue', u))).map(u => u.type);
    const killed = []; for (const t in s.stats.killed || {}) if (IK.UNITS[t] && IK.UNITS[t].side === 'red') for (let i = 0; i < Math.min(99, s.stats.killed[t] | 0); i++) killed.push(t);
    const blue = s.units.filter(u => u.side === 'blue' && u.hp > 0 && !D(u).noDeck), pend = blue.filter(u => !u.done && !u.dorm).length;
    const tf = tendFoes();
    const box = UI.overlay('<h2>作戦情報</h2><p class="intel">' + (st ? '第' + (IK.CAMPAIGN.indexOf(st) + 1) + '面 ' + st.name + '　' : '') + '<b>' + m.name + '（' + df.name + '）</b>　第' + Math.min(s.turn, turns) + '/' + turns + 'ターン<br>' + m.text + '<br>いまの状況：<b style="color:#ffe9a0">' + objective() + '</b><br>敗北条件：本陣を敵の地上部隊に占領される／全滅' + (ev ? '<br>戦場イベント：<b>' + ev.name + '</b>　' + ev.text : '') + '</p>' +
      '<p class="intel">' + intelText() + (tf ? '<br>この傾向で多めに出る敵：' + tf : '') + '</p>' +
      '<p class="intel">' + (fog ? '視界内の敵：' : '盤上の敵：') + (vis.length ? countBy(vis) : 'なし') + '<br>撃破した敵：' + (killed.length ? countBy(killed) : 'まだなし') + '（' + s.stats.deadN.red + '体）<br>自軍：残り ' + blue.length + ' 部隊' + (s.side === 'blue' && player === 'blue' && !rp ? '（未行動 ' + pend + '）' : '') + '・損失 ' + s.stats.deadN.blue + '</p>' +
      (seedTag() ? '<p class="intel" style="color:#8e97ab">' + seedTag() + '</p>' : '') + '<button id="ok">閉じる</button>');
    box.querySelector('#ok').onclick = UI.closeOverlay;
  };
  UI.resume = function () {
    const st = M.loadBattle(); if (!st) return false;
    reset(); s = st; s.log = s.log || []; player = 'blue'; lastSeen = M.loadSeen(s); UI.show('battle'); R.layout(); refresh(); focusStart(); UI.closeOverlay();
    if (s.side !== 'blue') aiRun();
    return true;
  };
  // 観戦（検査用）: 両軍 AI
  UI.watch = function (opts) { reset(); s = IK.battle.create(opts); player = 'none'; UI.show('battle'); R.layout(); refresh(); focusStart(); UI.closeOverlay(); aiRun(); };

  function tutorial() {
    const steps = ['<b>① 選ぶ</b><br>光っている自軍の部隊をタップします。', '<b>② 動く</b><br>青いマスをタップすると移動します。移動後は「取り消し」できます。', '<b>③ 撃つ</b><br>下のボタンで武器を選び、赤枠の敵をタップして攻撃します。全部動かしたら「ターン終了」。'];
    let i = 0;
    const show = () => { const b = UI.overlay('<h2>遊び方 ' + (i + 1) + '/3</h2><p>' + steps[i] + '</p><button class="pri" id="nx">' + (i < 2 ? '次へ' : 'はじめる') + '</button>'); b.querySelector('#nx').onclick = () => { if (++i < 3) show(); else { UI.closeOverlay(); M.get().tutorial = true; M.put(); } }; };
    show();
  }
  UI.tutorial = tutorial;

  // ---- 表示
  const rng = w => w.rmin === w.rmax ? w.rmin : w.rmin + '〜' + w.rmax;
  const wDesc = (w, u) => w.name + ' 射程' + rng(w) + ' 攻' + w.atk + ' 命中' + Math.round((u ? E.accOf(s, w, u) : w.acc) * 100) + '%' + (w.recoil ? ' 反動' + Math.round(w.recoil * 100) + '%' : '') + (w.cost === 'ammo' ? ' 弾' : w.cost === 'mp' ? ' 魔力' : '') + (w.moveFire === false ? ' 移動後不可' : '') + (w.pierce >= 99 ? ' 装甲無視' : w.pierce >= 3 ? ' 対装甲' : '') + (w.vsFly ? ' 対空' : '');
  function unitInfo(u) {
    const d = D(u), t = [];
    t.push('HP ' + u.hp + '/' + u.maxhp);
    if (d.ammo < 99) t.push('弾薬 ' + u.ammo + '/' + (u.maxAmmo === undefined ? d.ammo : u.maxAmmo));
    if (d.fuel < 99) t.push('燃料 ' + u.fuel + '/' + E.maxFuel(u));
    if (d.mp) t.push('魔力 ' + u.mp + '/' + d.mp);
    if (u.tur) t.push('砲塔 ' + u.tur.map(T => T.aim !== null ? '<b style="color:#ff6a5a">狙い済み</b>' : T.chg + '/' + d.turrets[0].charge).join(' '));
    if (E.chargeOf(u)) t.push(E.chargeStateOf(u) === 'ready' ? '<b style="color:#7fe9ff">発射できる</b>' : 'チャージ ' + (u.chg || 0) + '/' + E.chargeOf(u).charge);
    if (d.ability && u.side === 'blue') t.push('特殊「' + IK.ABILITIES[d.ability].name + '」残' + (u.abil || 0) + (u.cd > 0 ? '（あと' + u.cd + 'ターン）' : '') + (u.buf ? '　<b style="color:#ffcf4a">発動中</b>' : ''));
    const feat = [];
    if (d.fly) feat.push('飛行'); if (d.supplier) feat.push('行動で隣の味方の弾薬・燃料を満タン・HP+1/4（攻撃の代わり）'); if (d.heal) feat.push('隣接' + (d.healKinds ? (d.healKinds.includes('foot') ? '歩兵' : '車両・航空機') : '味方') + 'を毎ターン' + d.heal + '回復');
    if (d.decoy) feat.push('デコイ：銃はない。自爆すると周囲 1 マスの敵味方すべてに戦車砲 2.5 発分（命中 99%）。置いたターンは動けない');
    if (d.beam) feat.push('チャージ武器：攻撃を受けずに' + d.beam.charge + 'ターンしのぐと撃てる（動いても溜まる。攻撃を受けると0に戻る）。直線' + d.beam.len + 'マスの全部隊（味方も）に' + (IK.WEAPONS[d.beam.weapon].eq || '戦車砲4発分') + '・命中99%。山のマスで止まる（山の上には当たり、向こうには届かない）');
    if (d.burst) feat.push('チャージ武器（着弾点指定）：攻撃を受けずに' + d.burst.charge + 'ターンしのぐと撃てる（動いても溜まる。攻撃を受けると0に戻る）。移動後は撃てない。射程' + d.burst.rmin + '〜' + d.burst.rmax + 'の好きなマスを選ぶと、中心に' + (IK.WEAPONS[d.burst.weapon].eq || '') + '、周囲1マスに' + Math.round(IK.WEAPONS[d.burst.weapon].splash * 100) + '%（味方も当たる・命中' + Math.round(IK.WEAPONS[d.burst.weapon].acc * 100) + '%）');
    if (d.turrets) feat.push('砲塔（中・大マップ）：攻撃を受けずに' + d.turrets[0].charge + 'ターンで狙いを定め、次のターンに直線' + d.turrets[0].len + 'マスへ戦車砲3発分。砲塔のマスを射程に入れた攻撃で止まる');
    if (d.jam) feat.push('ジャミング：周囲' + (typeof d.jam === 'number' ? d.jam : IK.JAM.R) + 'マスの敵は視界-' + IK.JAM.VIS + '、観測射撃の恩恵がなくなる' + (d.hate ? '。敵に優先して狙われる' : ''));
    if (d.noTank) feat.push('山に入れない'); if (d.noBridge) feat.push('橋を渡れない（重量級）'); if (d.boss) feat.push('ボス'); if (d.flagship && !d.boss) feat.push('旗艦');
    if (d.weak) feat.push('弱点（黄点）に射程が届くと×' + d.weakMul); if (d.summon) feat.push('毎ターン' + IK.UNITS[d.summon].name + 'を呼ぶ'); if (d.ward) feat.push('周囲2マスの味方の被ダメージ-' + Math.round(d.ward * 100) + '%');
    if (d.rally) feat.push('鼓舞：周囲' + IK.RALLY_R + 'マスの味方の攻撃・反撃+' + Math.round(d.rally * 100) + '%（重ならない）。倒すと消える');
    if (E.rallyOf(s, u)) feat.push('<b style="color:#ffcf4a">鼓舞中：攻撃・反撃+' + Math.round(E.rallyOf(s, u) * 100) + '%</b>');
    if (d.heads) feat.push('首' + u.heads + '/' + d.heads + '本（切れた分だけ攻撃力低下。2ターンで1本再生）'); if (d.summonEvery) feat.push(d.summonEvery + 'ターンごとに召喚');
    if (d.rescue) feat.push(u.strand ? '孤立中：地上部隊が隣でターンを終えると合流（それまで動けず、敵からは見えない）' : '合流済み：本陣（周囲1マスも可）でターンを終えれば作戦成功');
    if (d.phase2) feat.push('HP半分で強化'); if (u.atkMul > 1.001) feat.push('攻撃+' + Math.round((u.atkMul - 1) * 100) + '%'); if (u.accAdd > 0.001) feat.push('命中+' + Math.round(u.accAdd * 100) + '%');
    return '<div class="t" style="color:' + (u.side === 'blue' ? '#8db7ff' : '#ff9d92') + '">' + d.name + '</div><div>' + t.join('　') + '</div><div class="sub">移動' + E.movOf(s, u) + '　視界' + E.visOf(s, u) + '　装甲' + d.armor + (feat.length ? '　' + feat.join('・') : '') + '<br>' + E.weaponsOf(u).map(w => wDesc(w, u)).join('<br>') + '</div>';
  }
  function objective() {
    const m = s.mission;
    if (m.type === 'capture') return '拠点 ' + m.points.filter(p => p.owner === 'blue').length + '/' + m.points.length;
    if (m.type === 'annihilate') { const n = s.units.filter(u => u.side === 'red' && E.canSee(s, 'blue', u)).length; return '撃破 ' + s.stats.deadN.red + '（視界内の敵 ' + n + '）'; }
    if (IK.MISSIONS[m.type].flag) { const f = E.get(s, m.flagId); return f && (player === 'none' || E.canSee(s, 'blue', f)) ? '旗艦HP ' + f.hp + '/' + f.maxhp : '旗艦：未発見'; }
    if (m.type === 'escort') { const c = E.get(s, m.convoyId); return (c ? '輸送隊HP ' + c.hp + '/' + c.maxhp + '・出口まで' + Math.min(...m.exit.map(p => H.dist(c, p))) + 'マス' : '輸送隊：全滅') + '・残り' + Math.max(0, m.turns - s.turn + 1) + 'T'; }
    if (m.type === 'rescue') { const c = E.get(s, m.survId); return (!c ? '孤立部隊：全滅' : c.strand ? '孤立部隊まで' + Math.min(99, ...s.units.filter(u => u.side === 'blue' && !D(u).fly && !D(u).rescue && !D(u).decoy).map(u => Math.max(0, H.dist(u, c) - 1))) + 'マス' : '合流！ 本陣まで' + Math.max(0, H.dist(c, s.hq) - 1) + 'マス・HP ' + c.hp + '/' + c.maxhp) + '・残り' + Math.max(0, m.turns - s.turn + 1) + 'T'; }
    if (m.type === 'escape') return '脱出 ' + (s.escaped || 0) + '/' + m.need + '・残り' + Math.max(0, m.turns - s.turn + 1) + 'T';
    if (m.type === 'raid') return '敵司令部まで' + Math.min(99, ...s.units.filter(u => u.side === 'blue' && !D(u).fly).map(u => H.dist(u, m.target))) + 'マス・残り' + Math.max(0, m.turns - s.turn + 1) + 'T';
    if (m.type === 'holdout') return '拠点 ' + m.points.filter(p => p.owner === 'blue').length + '/' + m.points.length + '・残り' + Math.max(0, m.turns - s.turn + 1) + 'T';
    return '残り ' + Math.max(0, m.turns - s.turn + 1) + 'ターン';
  }
  // 共有用の文字列。同じシード・マップ・ミッションなら地形と本陣・砦の位置が同じになる（敵の編成は編成コストと難易度でも変わる）
  const seedTag = () => s.opts.stage ? '' : 'シード ' + s.opts.seed + (s.opts.size && s.opts.size !== 'S' ? '・広さ' + IK.SIZES[s.opts.size].name : '') + '・' + (s.opts.map ? IK.MAPS[s.opts.map].name : (IK.battle.THEMES[s.theme] ? IK.battle.THEMES[s.theme].name : '')) + '・' + IK.MISSIONS[s.mission.type].name + '・' + IK.DIFF[s.opts.diff].name;
  function resultText() {
    const r = s.reason, w = s.winner === 'blue';
    if (w) return r === 'survive' ? '防衛成功' : '作戦成功';
    return { hq: '本陣を占領された', wipe: '部隊が全滅', timeout: 'ターン切れ', resign: '投了', convoy: '輸送隊が全滅', survivor: '孤立部隊が倒れた', forts: '拠点をすべて奪われた' }[r] || '敗北';
  }
  function info() {
    const el = $('info');
    if (rp) { el.innerHTML = '<div class="t">リプレイ</div><div class="sub">' + rp.n + ' / ' + rp.log.length + ' 手' + (s.winner ? '（決着）' : '') + '</div>'; return; }
    if (s.winner) { el.innerHTML = '<div class="t">' + resultText() + '</div>'; return; }
    if (busy) { el.innerHTML = '<div class="t">' + IK.SIDES[s.side].name + 'の行動中…</div>'; return; }
    const u = sel || inspect;
    if (u && s.units.includes(u)) { el.innerHTML = unitInfo(u) + (u === inspect && threatOne ? '<div class="sub" style="color:#ffb3a8">盤の赤：濃いマス＝次の手番に動ける所、赤枠＝撃てる所' + (u.dorm ? '（いまは待機中。近づくか撃つと動き出す）' : '') + '。対空専用・チャージ武器は含まない。</div>' : ''); return; }
    if (inspectCell && !inspectHq) { el.innerHTML = cellInfo(inspectCell); return; }
    if (inspectHq) { el.innerHTML = '<div class="t">本陣</div><div class="sub">敵の地上部隊がここでターンを終えると占領され、敗北。自軍の部隊が立っていれば占領されない。周囲1マスは補給（弾薬・燃料）。</div>'; return; }
    el.innerHTML = '<div class="t">' + IK.SIDES[s.side].name + 'のターン</div><div class="sub">光っている部隊をタップ → 青いマスへ移動 → 武器を選び、赤枠の敵をタップして攻撃。<br>補給：本陣の周囲・街・砦で弾薬燃料魔力が満タン、街と砦では体力も回復。暗いマスは視界の外で、敵は見えず狙えない。</div>';
  }
  // マスをタップしたときの説明（地形の名前・効果、占領地点・出口・司令部）
  function cellInfo(p) {
    const t = s.tiles[H.key(p.q, p.r)], T = IK.TERRAIN[t]; if (!T) return '';
    const pc = v => Math.round(v * 100);
    const eff = {
      plain: ['移動コスト 1。遮蔽なし。', '見通しがよく、戦車などの車両が一番動きやすい。'],
      forest: ['移動コスト 2（車両はさらに +' + IK.VEH_FOREST + '）。被ダメージ −' + pc(T.def) + '%（歩兵は車両の攻撃に対して ×' + IK.COVER_FOOT + '、車両は ×' + IK.COVER_VEH + '）。', '地上部隊は、味方が ' + IK.FOREST_REVEAL + ' マス以内に来るか、撃った直後でないと敵から見えない。'],
      mountain: ['移動コスト 3。被ダメージ −' + pc(T.def) + '%。戦車などの車両は入れない。', 'いる部隊の視界が +' + IK.MOUNTAIN_VIS + '。見張りに向く。'],
      water: ['移動コスト：通れない（飛行部隊だけ通れる）。', '橋があれば渡れる。'],
      city: ['移動コスト 1。被ダメージ −' + pc(T.def) + '%。', '補給（弾薬・燃料・魔力が満タン）と、HP の回復ができる。'],
      bridge: ['移動コスト 1。遮蔽なし。', '川や池を渡れる数少ない所。重戦車・レールガン車（次世代も）は渡れない。'],
      fort: ['移動コスト 1。被ダメージ −' + pc(T.def) + '%。', '補給と HP の回復ができる。占領ミッションの拠点になることがある。'],
    }[t] || [T.name, ''];
    let extra = '';
    for (const pt of s.mission.points || []) if (pt.q === p.q && pt.r === p.r) extra += '<br><b>占領地点</b>（' + (pt.owner === 'blue' ? '自軍が占領' : pt.owner === 'red' ? '敵が占領' : '未占領') + '）。地上部隊がターンの終わりまでいると占領できる。';
    for (const pt of s.mission.exit || []) if (pt.q === p.q && pt.r === p.r) extra += '<br><b>出口</b>。ここへ着いた部隊が脱出・護衛の対象になる。';
    if (s.mission.target && s.mission.target.q === p.q && s.mission.target.r === p.r) extra += '<br><b>敵の司令部</b>。ここを占領すると勝ち。';
    for (const g of lostFoes() || []) if (E.cellsAt(g.type, g.q, g.r).some(c => c.q === p.q && c.r === p.r)) extra += '<br><b>見失った敵</b>：' + IK.UNITS[g.type].name + '（第' + g.turn + 'ターンにここで見た）。今もいるとは限らない。'; 
    return '<div class="t">' + T.name + '</div><div class="sub">' + eff[0] + '<br>' + eff[1] + extra + '</div>';
  }
  const themeName = () => IK.battle.THEMES[s.theme] ? IK.battle.THEMES[s.theme].name : (IK.MAPS[s.theme] ? IK.MAPS[s.theme].name : '');
  function hud() {
    const c = IK.SIDES[s.side], m = IK.MISSIONS[s.mission.type], df = IK.DIFF[s.opts.diff];
    $('hud').innerHTML = '<span><b>' + Math.min(s.turn, s.mission.turns) + '</b>/' + s.mission.turns + 'T</span><span class="chip" style="background:' + c.color + '">' + (rp ? 'リプレイ' : c.name) + '</span><span>' + m.name + '・' + df.name + '</span><span class="chip" style="background:' + R.tileColor(s.theme, 'plain') + ';color:#10161f">' + themeName() + '</span>' + (s.opts.event && s.opts.event !== 'none' ? '<span class="evt">' + IK.EVENTS[s.opts.event].name + '</span>' : '') + '<span class="obj">' + objective() + '</span><span class="ib" title="作戦情報">i</span>';
    $('hud').onclick = UI.intel;   // HUD をタップすると作戦情報（v0.20.1）
  }
  function btn(label, cls, fn, dis) {
    const b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; b.disabled = !!dis; b.onclick = fn; $('btns').appendChild(b);
  }
  // 特殊能力。行動済みになる能力は取り消せないので確認を出す。それ以外は「取り消し」で、移動と一緒に使用回数ごと戻せる
  function doBurst() {
    const go = () => { UI.closeOverlay(); const a = sel, res = E.burst(s, a, burstAt.q, burstAt.r); showBurst(res); deselect(); refresh(); autosave(); checkEnd(); };
    const ally = E.burstHits(s, sel, burstAt.q, burstAt.r).filter(h => h.unit.side === sel.side).length;
    if (!ally) { go(); return; }
    const box = UI.overlay('<h2>味方を巻き込みます</h2><p>この範囲には味方が' + ally + '体います。撃つと味方にもダメージが入ります。</p><button class="warn" id="yes">それでも撃つ</button><button class="pri" id="no">やめる</button>');
    box.querySelector('#yes').onclick = go; box.querySelector('#no').onclick = UI.closeOverlay;
  }
  function doFire() {
    const go = () => { UI.closeOverlay(); const a = sel, res = E.fire(s, a, beamDir); showBeam(a, res); deselect(); refresh(); autosave(); checkEnd(); };
    const ally = E.beamHits(s, sel, beamDir).filter(t => t.side === sel.side).length;
    if (!ally) { go(); return; }
    const box = UI.overlay('<h2>味方を巻き込みます</h2><p>この直線には味方が' + ally + '体います。撃つと味方も即死します。</p><button class="warn" id="yes">それでも撃つ</button><button class="pri" id="no">やめる</button>');
    box.querySelector('#yes').onclick = go; box.querySelector('#no').onclick = UI.closeOverlay;
  }
  // デコイ: 「デコイ設置」→ 置けるマスをタップ → 「設置！」。自爆: 「自爆」→ 当たる部隊の予想を見て →「起爆！」
  function doDecoy() {
    if (!decoyAt) return;
    const a = sel, d = E.placeDecoy(s, a, decoyAt.q, decoyAt.r);
    if (!d) { banner('そのマスには置けません', 1100); wsel = null; decoyAt = null; reach = E.reach(s, a); setTargets(a, a); refresh(); return; }
    snd('start'); banner('デコイを設置', 900); deselect(); refresh(); autosave();
  }
  function doBoom() {
    const go = () => { UI.closeOverlay(); const a = sel, res = E.boom(s, a); showBoom(res); deselect(); refresh(); autosave(); checkEnd(); };
    const ally = E.boomTargets(s, sel).filter(t => t.side === sel.side).length;
    if (!ally) { go(); return; }
    const box = UI.overlay('<h2>味方を巻き込みます</h2><p>周囲 1 マスに味方が' + ally + '体います。爆発すると味方もダメージを受けます。</p><button class="warn" id="yes">それでも自爆</button><button class="pri" id="no">やめる</button>');
    box.querySelector('#yes').onclick = go; box.querySelector('#no').onclick = UI.closeOverlay;
  }
  function useAbility(ab) {
    const go = () => { UI.closeOverlay(); E.ability(s, sel); snd('start'); if (sel.done) deselect(); else setTargets(sel, mode === 'moved' ? sel : { q: sel.q, r: sel.r }, true); refresh(); autosave(); };   // 予想（命中・ダメージ）を発動後の値に更新する
    if (!ab.ends) { go(); return; }
    const box = UI.overlay('<h2>' + ab.name + '</h2><p>' + ab.text + '<br>使うとこの部隊は行動済みになり、取り消せません。</p><button class="pri" id="yes">使う</button><button id="no">やめる</button>');
    box.querySelector('#yes').onclick = go; box.querySelector('#no').onclick = UI.closeOverlay;
  }
  function buttons() {
    $('btns').innerHTML = '';
    if (rp) {
      btn(rp.playing ? '一時停止' : '再生', 'pri', () => { rp.playing = !rp.playing; if (rp.playing) rpTick(); refresh(); });
      btn('速度 x' + rp.speed, '', () => { rp.speed = rp.speed >= 4 ? 1 : rp.speed * 2; refresh(); });
      btn('最初から', '', () => { UI.replay(rp.src); });
      btn('閉じる', 'warn', () => { clearTimeout(timer); rp = null; UI.home(); });
      return;
    }
    if (s.winner) { return; }
    if (busy || player === 'none') { if (busy) spdBtn(); if (player === 'none') btn('ホームへ', '', () => { clearTimeout(timer); UI.home(); }); return; }   // 敵の行動中は速さだけ切り替えられる
    if (mode === 'moved' || mode === 'sel') {
      for (const w of E.weaponsOf(sel)) btn(w.name + ' 射' + rng(w) + (w.cost === 'ammo' ? ' 弾' + sel.ammo : w.cost === 'mp' ? ' 魔' + sel.mp : ''), w.id === wsel ? 'pri' : '', () => { wsel = w.id; setTargets(sel, sel, true); refresh(); }, !E.usable(sel, w));
    }
    if ((mode === 'moved' || mode === 'sel') && D(sel).supplier) {
      const n = E.supplyTargets(s, sel).length;
      btn('補給（' + n + '体から選ぶ）', wsel === 'supply' ? 'pri' : '', () => { wsel = 'supply'; setTargets(sel, sel, true); refresh(); }, !n);
    }
    if ((mode === 'moved' || mode === 'sel') && D(sel).beam) {   // チャージ武器: 撃てるときだけ「直線を撃つ」→ 方向のマスをタップ → 「発射！」
      if (E.canFire(s, sel)) { btn('直線を撃つ 弾' + sel.ammo, wsel === 'beam' ? 'pri' : '', () => { wsel = 'beam'; beamDir = null; setTargets(sel, sel, true); refresh(); }); if (wsel === 'beam' && beamDir !== null) btn('発射！', 'warn', doFire); }
      else btn('チャージ ' + Math.min(sel.chg || 0, D(sel).beam.charge) + '/' + D(sel).beam.charge + (sel.ammo <= 0 ? '（弾切れ）' : ''), '', () => {}, true);
    }
    if (mode === 'sel' && E.canBurst(s, sel)) {   // 着弾点指定（大臼砲）: 「着弾点を撃つ」→ 射程内のマスをタップ → 「発射！」（移動後は撃てない）
      btn('着弾点を撃つ 弾' + sel.ammo, wsel === 'burst' ? 'pri' : '', () => { wsel = 'burst'; burstAt = null; reach = null; setTargets(sel, sel, true); refresh(); });
      if (wsel === 'burst' && burstAt) btn('発射！', 'warn', doBurst);
    } else if ((mode === 'moved' || mode === 'sel') && D(sel).burst) btn(E.chargeStateOf(sel) === 'ready' && sel.ammo > 0 ? '移動後は撃てない' : 'チャージ ' + Math.min(sel.chg || 0, D(sel).burst.charge) + '/' + D(sel).burst.charge + (sel.ammo <= 0 ? '（弾切れ）' : ''), '', () => {}, true);
    if (mode === 'sel' && E.canDecoy(s, sel)) {   // デコイ設置: 押すと置けるマスが青くなり、タップで選んで「設置！」（もう一度押すと通常の移動に戻る）
      btn('特殊：デコイ設置 残' + sel.abil, wsel === 'decoy' ? 'pri' : '', () => { decoyAt = null; if (wsel === 'decoy') { wsel = null; reach = E.reach(s, sel); setTargets(sel, sel); } else { wsel = 'decoy'; reach = E.decoyCells(s, sel); targets = []; forecast = {}; } refresh(); });
      if (wsel === 'decoy' && decoyAt) btn('設置！', 'warn', doDecoy);
    }
    if ((mode === 'moved' || mode === 'sel') && D(sel).decoy && E.canBoom(s, sel)) {   // デコイの自爆: 周囲 1 マスの敵味方すべてにダメージ
      btn('自爆', wsel === 'boom' ? 'pri' : '', () => { wsel = wsel === 'boom' ? null : 'boom'; setTargets(sel, sel, true); refresh(); });
      if (wsel === 'boom') btn('起爆！', 'warn', doBoom);
    }
    if (mode === 'sel' && E.canJump(s, sel)) {   // ブースト跳躍: 押すと跳べるマスが青くなり、タップで跳ぶ（もう一度押すと通常の移動に戻る）
      btn('特殊：ブースト跳躍 残' + sel.abil, wsel === 'jump' ? 'pri' : '', () => { if (wsel === 'jump') { wsel = null; reach = E.reach(s, sel); setTargets(sel, sel); } else { wsel = 'jump'; reach = E.jumpCells(s, sel); targets = []; forecast = {}; } refresh(); });
    }
    if ((mode === 'moved' || mode === 'sel') && D(sel).ability && E.canAbility(s, sel)) {   // 特殊能力
      const ab = IK.ABILITIES[D(sel).ability];
      btn('特殊：' + ab.name + (ab.uses < 99 ? ' 残' + sel.abil : ''), '', () => useAbility(ab));
    }
    if (mode === 'moved') { btn('待機', '', () => { E.wait(s, sel); deselect(); refresh(); autosave(); }); if (sel.from || sel.abUndo) btn('取り消し', '', () => { E.undo(s, sel); deselect(); refresh(); autosave(); }); zoomBtn(); return; }
    if (mode === 'sel') { btn('選択解除', '', () => { deselect(); refresh(); }); if (sel.abUndo) btn('特殊を取り消す', '', () => { E.undo(s, sel); setTargets(sel, sel); refresh(); autosave(); }); btn('その場で待機', '', () => { E.wait(s, sel); deselect(); refresh(); autosave(); }); zoomBtn(); return; }
    { const pend = s.units.filter(x => x.side === 'blue' && x.hp > 0 && !x.done && !x.dorm);   // 部隊が多い戦闘（広い地図・8 部隊以上）: 次の未行動へ飛ぶ／残りを全員待機
      if (pend.length && (bigMap() || s.units.filter(x => x.side === 'blue').length >= 8)) {
        btn('次の未行動 ' + pend.length, '', () => { const i = sel ? pend.indexOf(sel) : -1; select(pend[(i + 1) % pend.length]); });
        btn('全員待機', '', () => { const b = UI.overlay('<h2>残り ' + pend.length + ' 部隊を待機させますか？</h2><p>動かさずに、その場で行動を終えます。</p><button class="warn" id="yes">全員待機</button><button id="no">戻る</button>'); b.querySelector('#yes').onclick = () => { UI.closeOverlay(); for (const x of pend) if (!x.done) E.wait(s, x); deselect(); refresh(); autosave(); }; b.querySelector('#no').onclick = UI.closeOverlay; });
      } }
    btn(dangerOn() ? '敵の射程：表示中' : '敵の射程', dangerOn() ? 'dz on' : 'dz', () => { const g = M.get(); g.settings.danger = !g.settings.danger; M.put(); refresh(); });   // 見えている敵が次の手番に撃てるマスを赤く塗る（切り替えは保存）
    btn('ターン終了', 'pri', endPlayerTurn);
    zoomBtn();
    btn('投了', 'tiny', askResign);   // 押し間違えないよう、小さく端に置く
  }
  // 倍率: 「－ 標準 ＋」。どの地図も縮小・拡大できる（v0.19）。真ん中の札は、標準なら（広い地図は）全体へ、それ以外は標準に戻す。いま画面の真ん中にある所を保つ
  // ほかに、2 本指のピンチ（スマホ）・Ctrl＋ホイールやトラックパッドのピンチ・キーの ＋／－／0（PC）・マウスで盤をつかんで動かす（PC）
  const bigMap = () => IK.W > 9 || IK.H > 11;
  function zoomBtn() {
    const std = R.zoomIsStd(), toFit = std && bigMap() && R.zoomFit() < R.zoomStd() - 0.05;
    btn('－', 'zm', () => { R.zoomStep(-1); refresh(); }, R.zoomAtLo());
    btn(R.zoomName(), 'zl', () => { if (toFit) R.zoomTo(R.zoomFit()); else R.zoomTo(R.zoomStd()); refresh(); }, std && !toFit);
    btn('＋', 'zm', () => { R.zoomStep(1); refresh(); }, R.zoomAtHi());
  }
  function deselect() { beamDir = null; burstAt = null; decoyAt = null; mode = 'idle'; sel = null; reach = null; targets = []; forecast = {}; }
  const autosave = () => { if (player === 'blue' && s && !s.winner) { M.saveBattle(s); M.saveSeen(s, lastSeen); } };   // 見失った敵の記録も一緒に（§9r）
  // keep=true: プレイヤーが選んだ武器を、標的がなくてもそのまま使う
  function setTargets(u, pos, keep) {
    if (wsel === 'boom' && D(u).decoy) {   // 自爆: 周囲 1 マスに当たる部隊（視界外の敵は出さない）
      targets = []; forecast = {};
      for (const t of E.boomTargets(s, u)) { if (t.side !== player && !E.canSee(s, player, t)) continue; targets.push(t); forecast[t.id] = (t.side === u.side ? '味方！' : '') + '-' + Math.min(E.dmgCalc(s, E.boomWeapon(), u, u.maxhp, t, true), t.hp) + ' 99%'; }
      return;
    }
    if (wsel === 'burst' && D(u).burst) {   // 着弾点指定: 選んだマスの範囲に当たる部隊（視界外の敵は出さない）。中心は満額、周囲は割合
      targets = []; forecast = {};
      if (burstAt) { const bw = E.burstWeapon(u); for (const h of E.burstHits(s, u, burstAt.q, burstAt.r)) { const t = h.unit; if (t.side !== player && !E.canSee(s, player, t)) continue; targets.push(t); forecast[t.id] = (t.side === u.side ? '味方！' : '') + '-' + Math.min(E.burstDmg(s, u, t, h.center), t.hp) + ' ' + Math.round(E.accOf(s, bw, u, t) * 100) + '%'; } }
      return;
    }
    if (wsel === 'beam' && D(u).beam) {   // チャージ武器: 選んだ方向の直線に当たる部隊（視界外の敵は出さない）
      targets = []; forecast = {};
      if (beamDir !== null) { const bw = E.beamWeapon(u); for (const t of E.beamHits(s, u, beamDir)) { if (t.side !== player && !E.canSee(s, player, t)) continue; targets.push(t); forecast[t.id] = (t.side === u.side ? '味方！' : '') + '-' + Math.min(E.dmgCalc(s, bw, u, u.hp, t, true), t.hp) + ' ' + Math.round((bw.antiAir && D(t).fly ? 1 : bw.acc) * 100) + '%'; } }
      return;
    }
    const ws = E.weaponsOf(u), wasSup = wsel === 'supply'; tw = {};
    for (const w of ws) tw[w.id] = E.targetsFor(s, u, pos, w);
    if (!keep) {
      let best = null;
      for (const w of ws) for (const t of tw[w.id]) { const pv = E.preview(s, u, pos, t, w), e = pv.acc * pv.dmg; if (!best || e > best.e) best = { e, id: w.id }; }
      if (!ws.some(w => w.id === wsel) || (!(tw[wsel] || []).length && best)) wsel = best ? best.id : (((ws.find(w => E.usable(u, w)) || ws[0]) || {}).id || null);   // 武器のない部隊（輸送隊）も選べる
    }
    const sup = D(u).supplier ? E.supplyTargets(s, u, pos) : [];   // 補給部隊: 隣の味方を 1 体選んで補給する（武器の代わり）
    if (!keep && sup.length && (wasSup || (mode === 'moved' && !Object.values(tw).some(a => a.length)))) wsel = 'supply';   // 選択直後は自動で補給にしない（味方をタップして選択を切り替えられるように）。移動後だけ自動
    if (wsel === 'supply') {
      targets = sup; forecast = {};
      for (const t of sup) { const g = E.supplyGain(t); forecast[t.id] = '補給' + (g.hp ? ' +' + g.hp : '') + (g.ammo ? ' 弾' : '') + (g.fuel ? ' 燃' : ''); }
      return;
    }
    const w = ws.find(x => x.id === wsel); targets = tw[wsel] || []; forecast = {};
    for (const t of targets) {
      const pv = E.preview(s, u, pos, t, w);
      let txt = (pv.weak ? '弱点! ' : '') + (pv.flank ? '包囲+' + Math.round(pv.flank * IK.FLANK.per * 100) + '% ' : '') + (pv.rally ? '鼓舞+' + Math.round(pv.rally * 100) + '% ' : '') + Math.round(pv.acc * 100) + '%' + (E.spotted(s, w, u, t) ? '(観測)' : '') + ' -' + Math.min(pv.dmg, t.hp);
      if (pv.counter) txt += ' 反撃-' + pv.counter.dmg + (pv.counter.flank ? '(包囲)' : '') + (pv.counter.rally ? '(鼓舞)' : '');
      if (pv.recoil) txt += ' 反動-' + pv.recoil;
      forecast[t.id] = txt;
    }
  }
  let decoyAt = null;   // デコイ設置: 選んだマス（画面だけの状態）
  let burstAt = null;   // 着弾点指定: 選んだ中心のマス（画面だけの状態）
  let beamDir = null;   // チャージ武器: 選んだ発射方向（画面だけの状態）
  let lastSeen = {};   // 画面だけの記録。見失った敵の最後の位置（E.trackSeen が更新する。戦闘の状態・リプレイには入れず、途中再開用に M.saveSeen で別に保存する）
  let bossSeen = null;   // 画面だけの記録。ボスが初めて見えたとき、一度だけ知らせる（戦闘の状態・保存・リプレイには入れない）
  function bossAlert() {
    if (!s || rp || player !== 'blue') return;
    const key = s.opts.seed + '|' + (s.opts.mission || '');
    if (bossSeen === key) return;
    const b = s.units.find(u => u.side === 'red' && IK.UNITS[u.type].boss && !u.dorm && E.canSee(s, 'blue', u));
    if (b) { bossSeen = key; banner('ボス出現：' + IK.UNITS[b.type].name, 1500); if (IK.audio) { IK.audio.play('boom'); IK.audio.music('boss'); } }
  }
  // 敵の行動範囲（画面だけ）: タップした敵 1 体（threatOne）と、「敵の射程」ボタンでの見えている敵全部の射程（dangerAll）。行動のたびに作り直す
  let threatOne = null, dangerAll = null;
  const dangerOn = () => !!M.get().settings.danger;
  // 敵ターンの速さ（v0.18、§9t）: AI が動く間の待ち時間と演出を 1/2・1/4 に縮める（画面だけ。結果・保存・リプレイは変わらない）
  const aiSpd = () => { const v = M.get().settings.aiSpd; return IK.AI_SPEEDS.includes(v) ? v : 1; };
  const fast = () => (busy && !rp ? aiSpd() : 1);   // いま縮める倍率（自分の手番・リプレイは 1）
  function spdBtn() { btn('敵ターン 速さ x' + aiSpd(), aiSpd() > 1 ? 'sp on' : 'sp', () => { const g = M.get(), L = IK.AI_SPEEDS; g.settings.aiSpd = L[(L.indexOf(aiSpd()) + 1) % L.length]; M.put(); refresh(); }); }
  function threats() {
    threatOne = null; dangerAll = null;
    if (!s || rp || player !== 'blue' || busy || s.winner) return;
    const foes = s.units.filter(u => u.side !== player && u.hp > 0 && E.canSee(s, player, u));
    if (inspect && foes.includes(inspect)) threatOne = E.threat(s, inspect, player);
    if (dangerOn()) { dangerAll = new Set(); for (const f of foes) for (const k of E.threat(s, f, player).hit) dangerAll.add(k); }
  }
  function refresh() { if (!s) return; threats(); hud(); info(); buttons(); draw(); bossAlert(); }
  UI.refresh = refresh;
  function lostFoes() { return fogOf() ? E.trackSeen(s, player, lastSeen) : null; }
  function fogOf() { return IK.FOG && player === 'blue' && !rp ? E.visSet(s, 'blue') : null; }
  function draw() { if (s) R.draw(s, { sel, reach, zoc: reach && sel ? E.zocSet(s, sel.side) : null, targets, forecast, supplyMode: wsel === 'supply' && mode !== 'idle', beam: wsel === 'beam' && sel && mode !== 'idle' ? { from: sel, dir: beamDir } : null, burst: wsel === 'burst' && sel && mode !== 'idle' ? { from: sel, at: burstAt } : null, ghost: wsel === 'decoy' && sel && mode !== 'idle' ? decoyAt : null, boomAt: wsel === 'boom' && sel && mode !== 'idle' ? sel : null, fx, now: performance.now(), vis: fogOf(), viewSide: player, pos: anim, lost: lostFoes(), threat: threatOne, danger: dangerAll }); }
  function animate() { if (loop) return; const f = () => { draw(); if (fx.some(x => performance.now() - x.t0 < (x.dur || 900)) || Object.keys(anim).length) loop = requestAnimationFrame(f); else { loop = 0; fx = []; draw(); } }; loop = requestAnimationFrame(f); }
  function visibleUnit(u) { const v = fogOf(); return !(v && u.side !== player && !E.canSee(s, player, u)); }
  function pop(u, text, color, dx) { if (!visibleUnit(u)) return; const c = R.unitCenter(u); fx.push({ kind: 'text', x: c.x + (dx || 0), y: c.y, text, color, t0: performance.now() }); animate(); }
  function ring(u, color, delay) { if (!visibleUnit(u)) return; const c = R.unitCenter(u); fx.push({ kind: 'ring', x: c.x, y: c.y, color, t0: performance.now() + (delay || 0), dur: 420 }); animate(); }
  function shot(a, t, color) { if (!visibleUnit(t) && !visibleUnit(a)) return; const x = R.unitCenter(a), y = R.unitCenter(t); fx.push({ kind: 'line', x: x.x, y: x.y, x2: y.x, y2: y.y, color, t0: performance.now(), dur: 240 }); animate(); }
  // 移動の補間: 状態は先に更新済み。見た目だけ from から現在地へ滑らせる
  function tween(u, from) {
    if (!from || !M.get().settings.anim || (from.q === u.q && from.r === u.r)) return;
    const a = R.center(from.q, from.r), t0 = performance.now(), dur = 180 / fast(), ep = epoch;
    const step = () => {
      if (ep !== epoch) return;
      const k = Math.min(1, (performance.now() - t0) / dur), b = R.unitCenter(u);
      if (k >= 1) { delete anim[u.id]; draw(); return; }
      anim[u.id] = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; draw(); requestAnimationFrame(step);
    };
    anim[u.id] = a; snd('move'); requestAnimationFrame(step);
  }
  // 補給の演出: 隣の味方ごとに緑のリングと回復量。補給部隊自身にも印を出す
  function showSupply(u, res) {
    if (!res) return;
    ring(u, '#7fd69a'); snd('select');
    res.targets.forEach((t, i) => { setTimeout(() => { ring(t.unit, '#7fd69a'); pop(t.unit, (t.hp ? '+' + t.hp : '補給') + (t.ammo ? ' 弾' : '') + (t.fuel ? ' 燃' : ''), '#7fd69a'); }, 120 * (i + 1) / fast()); });
  }
  function showAim(u) { ring(u, '#ff3b30'); pop(u, '狙いを定めた！', '#ff6a5a'); snd('boom'); }
  function showBeam(u, res) {
    if (!res) return;
    const ep = epoch, f = fast(), later = (ms, fn) => setTimeout(() => { if (ep === epoch) fn(); }, ms / f), a = res.from ? R.center(res.from.q, res.from.r) : R.unitCenter(u), last = res.cells[res.cells.length - 1];
    if (last) { const b = R.center(last.q, last.r); fx.push({ kind: 'line', x: a.x, y: a.y, x2: b.x, y2: b.y, color: '#7fe9ff', t0: performance.now(), dur: 450 }); animate(); }
    snd('shot');
    later(300, () => { for (const h of res.hits) { if (h.hit) ring(h.unit, h.ally ? '#ff2bd6' : '#7fe9ff'); pop(h.unit, h.hit ? '-' + h.dmg : 'MISS', h.ally ? '#ff7de9' : h.hit ? '#ffd24a' : '#cfd5e2'); } snd('boom'); });
  }
  function showBurst(res) {   // 着弾点指定の演出（リプレイ・AI も同じ）
    if (!res) return;
    const c = R.center(res.at.q, res.at.r);
    fx.push({ kind: 'ring', x: c.x, y: c.y, color: '#ffb347', t0: performance.now(), dur: 560 }); animate(); snd('shot');
    const ep = epoch; setTimeout(() => { if (ep !== epoch) return; snd('boom'); for (const h of res.hits) { if (h.hit) ring(h.unit, h.ally ? '#ff2bd6' : '#ffb347'); pop(h.unit, h.hit ? '-' + h.dmg : 'MISS', h.ally ? '#ff7de9' : h.hit ? '#ffd24a' : '#cfd5e2'); } }, 320 / fast());
  }
  function showBoom(res) {
    if (!res) return;
    const c = R.center(res.at.q, res.at.r);
    fx.push({ kind: 'ring', x: c.x, y: c.y, color: '#ff9a3c', t0: performance.now(), dur: 520 }); animate(); snd('boom');
    const ep = epoch; setTimeout(() => { if (ep !== epoch) return; for (const h of res.hits) { if (h.hit) ring(h.unit, h.ally ? '#ff2bd6' : '#ff9a3c'); pop(h.unit, h.hit ? '-' + h.dmg : 'MISS', h.ally ? '#ff7de9' : h.hit ? '#ffd24a' : '#cfd5e2'); } }, 250 / fast());
  }
  function showAttack(a, t, res) {
    if (!res) return;
    const ep = epoch, f = fast(), later = (ms, fn) => setTimeout(() => { if (ep === epoch) fn(); }, ms / f), melee = res.w.melee;
    const col = res.w.pierce >= 99 ? '#c58bff' : melee ? '#ffffff' : '#ffd24a';
    if (!melee) { shot(a, t, col); snd('shot'); } else snd('slash');
    later(melee ? 0 : 200, () => {
      if (res.hit) { ring(t, col); snd(res.killed ? 'boom' : 'hit'); } else snd('miss');
      pop(t, res.hit ? '-' + res.dmg : 'MISS', res.hit ? '#ffd24a' : '#cfd5e2');
      if (res.weak) pop(t, '弱点!', '#ffe14a', 28);
      if (res.flank) pop(t, '包囲!', '#ffb347', -28);
      if (res.rally && a.side === 'red') pop(a, '鼓舞!', '#ffcf4a', -28);
    });
    if (res.recoil) later(500, () => pop(a, '反動-' + res.recoil, '#ffa84a'));
    if (res.counter) {
      later(700, () => { if (!res.counter.w.melee) shot(t, a, '#ff9a8a'); if (res.counter.hit) { ring(a, '#ff7a6a'); snd('hit'); } pop(a, res.counter.hit ? '-' + res.counter.dmg : 'MISS', res.counter.hit ? '#ff7a6a' : '#cfd5e2'); });
      if (res.counter.recoil) later(950, () => pop(t, '反動-' + res.counter.recoil, '#ffa84a'));
    }
  }

  // ---- 決着・投了
  function checkEnd() { if (s.winner && !rp) { busy = false; refresh(); clearTimeout(resultTimer); resultTimer = setTimeout(showResult, 900); return true; } return false; }
  function showResult() {
    if (player === 'none') { refresh(); return; }
    const p = M.award(s), win = s.winner === 'blue', st = s.opts.stage ? M.stage(s.opts.stage) : null, nextSt = st && win ? IK.CAMPAIGN[IK.CAMPAIGN.indexOf(st) + 1] : null;
    const extra = (p.daily ? '<br><b style="color:#ffcf4a">日替わり達成！ +' + p.daily.points + '点（' + p.daily.streak + '日連続）</b>' : (s.opts.daily && win ? '<br><span style="color:#8e97ab">' + (s.opts.daily === M.today() ? '今日の報酬は受け取り済みです' : 'この日付の報酬は対象外です（今日の日替わりから挑戦してください）') + '</span>' : '')) + (p.stage ? '<br><b style="color:#ffcf4a">初回クリア！ +' + p.stage.points + '点' + (p.stage.unlock ? '　新部隊：' + IK.UNITS[p.stage.unlock].name : '') + '</b>' : '') + (p.xl ? '<br><b style="color:#7fe9ff">' + (p.xl.opened ? '極大マップが解禁されました！（広さの選択に出ます）' : '極大マップの解禁 ' + Math.min(p.xl.total, p.xl.need) + '/' + p.xl.need + '（+' + p.xl.add + '）') + '</b>' : '') + (p.ach && p.ach.length ? '<br>' + p.ach.map(a => '<b style="color:#9be08d">実績「' + a.name + '」' + (a.reward ? ' +' + a.reward + '点' : '') + '</b>').join('<br>') : '');
    if (IK.audio) IK.audio.music('off');
    if (win) banner('勝利！', 1100);
    snd(win ? 'win' : 'lose');
    if (s.opts.run && p.run) { runResult(p, win); return; }
    const rows = p.kind === 'win' ? '基本 ' + p.base + '　早期決着 +' + p.early + '　撃破 +' + p.kills + '　損耗なし +' + p.lossless + (p.quick ? '　短期決着 ×' + p.quick.f.toFixed(2) + '（基準' + p.quick.par + 'ターン未満）' : '') + (p.replay ? '　クリア済みの面 ×' + p.replay.f : '') : '基本の1/4 × 進行率 ' + Math.round(p.progress * 100) + '%';
    const box = UI.overlay('<h2>' + (win ? '勝利' : '敗北') + '：' + resultText() + '</h2><p>戦勝点 <b style="font-size:20px">+' + p.total + '</b><br><span style="color:#8e97ab">' + rows + '</span>' + extra + '<br>所持 ' + M.get().points + ' 点　撃破 ' + s.stats.deadN.red + '／損失 ' + s.stats.deadN.blue + (seedTag() ? '<br><span style="color:#8e97ab">' + seedTag() + '</span>' : '') + '</p>' + perfHtml() +
      (nextSt ? '<button class="pri" id="next">次の面へ（' + nextSt.name + '）</button>' : '') + '<button ' + (nextSt ? '' : 'class="pri" ') + 'id="again">' + (st ? 'もう一度挑む' : 'もう一度（同じ設定・別マップ）') + '</button><button id="rep">リプレイ</button><button id="home">ホームへ</button>');
    const stageGo = id => { const c = M.stage(id), d = M.stageDeck(c); if (!d.deck.length) { UI.home(); return; } UI.begin({ stage: id, deck: d.deck, cmd: M.get().cmd !== 'none' ? M.get().cmd : undefined }, true); };
    if (nextSt) box.querySelector('#next').onclick = () => stageGo(nextSt.id);
    box.querySelector('#again').onclick = () => { const o = s.opts; if (o.daily) UI.begin(M.dailyOpts(o.daily), true); else if (st) stageGo(st.id); else if (M.validateDeck(M.get().deck).ok) UI.begin({ seed: Math.floor(Math.random() * 1e6), mission: o.mission, diff: o.diff, map: o.map, size: o.size, deck: M.deckFor(o.size), hc: o.hc, cmd: o.cmd }); else UI.home(); };
    box.querySelector('#rep').onclick = () => { UI.closeOverlay(); UI.replay(s); };
    box.querySelector('#home').onclick = () => { UI.home(); };
  }
  // 戦闘後の活躍表（v0.21.5）：青の部隊ごとの与ダメージ・撃破・受けたダメージ（E.perfRows）。重なる種類は番号を付ける。★は与ダメ最多、✕は倒れた、脱は脱出
  function perfHtml() {
    const rows = E.perfRows(s); if (!rows.length) return '';
    const cnt = {}, tot = {}; rows.forEach(x => { tot[x.type] = (tot[x.type] || 0) + 1; });
    const top = rows[0].d > 0 ? rows[0].id : -1, num = x => x.toLocaleString('ja-JP');
    const body = rows.map(x => { const n = tot[x.type] > 1 ? (cnt[x.type] = (cnt[x.type] || 0) + 1) : '', nm = IK.UNITS[x.type].name + n, mark = x.id === top ? '★' : x.st === 'dead' ? '✕' : x.st === 'esc' ? '脱' : '';
      return '<tr' + (x.st === 'dead' ? ' class="dead"' : '') + '><td class="nm">' + mark + nm + '</td><td>' + num(x.d) + '</td><td>' + (x.k || '-') + '</td><td>' + num(x.r) + '</td></tr>'; }).join('');
    return '<div class="perf"><b>戦闘後の活躍表</b><div class="pf"><table><tr><th></th><th>与ダメージ</th><th>撃破</th><th>受けたダメージ</th></tr>' + body + '</table></div><span class="note">★与ダメージ最多　✕倒れた　脱 脱出　（デコイなど召喚した部隊は数えない）</span></div>';
  }
  // 連戦: 1 戦ごとの戦勝点はなし。勝てば報酬の選択へ、負けたら終了して戦勝点を受け取る
  function runResult(p, win) {
    const r = p.run, g = M.get();
    const box = r.over
      ? UI.overlay('<h2>' + (r.cleared ? '連戦 完全制覇！' : '連戦 終了') + '</h2><p>' + (win ? '' : resultText() + '<br>') + '<b style="font-size:20px">' + r.score + '勝</b>　戦勝点 <b style="color:#ffcf4a">+' + r.points + '</b><br><span style="color:#8e97ab">最高記録 ' + g.runBest + '勝　所持 ' + g.points + ' 点</span></p>' + perfHtml() + '<button class="pri" id="home">ホームへ</button><button id="rep">リプレイ</button>')
      : UI.overlay('<h2>勝利：' + resultText() + '</h2><p><b style="font-size:20px">連戦 ' + r.score + '勝</b><br><span style="color:#8e97ab">撃破 ' + s.stats.deadN.red + '／損失 ' + s.stats.deadN.blue + '</span></p>' + perfHtml() + '<button class="pri" id="reward">報酬を選ぶ</button><button id="rep">リプレイ</button><button id="home">ホームへ</button>');
    box.querySelector('#rep').onclick = () => { UI.closeOverlay(); UI.replay(s); };
    box.querySelector('#home').onclick = () => { UI.home(); };
    const rw = box.querySelector('#reward'); if (rw) rw.onclick = () => { UI.closeOverlay(); UI.show('home'); IK.screens.runReward(); };
  }
  function askResign() {
    const g = IK.MISSIONS[s.mission.type].base * IK.DIFF[s.opts.diff].mult * 0.25 * E.progress(s), r0 = s.opts.run ? M.get().run : null;
    const pt = r0 ? '<b>連戦が終了します。</b>ここまでの ' + r0.score + '勝ぶん（+' + M.runPoints(r0.score) + '点）を受け取ります。' : s.opts.daily ? '日替わりの戦勝点は出ません（勝ったときだけ）。' : '得られる戦勝点は約 <b>' + Math.round(g) + '</b>（勝利の基本点の1/4 × 進行率 ' + Math.round(E.progress(s) * 100) + '%）です。';
    const box = UI.overlay('<h2>投了しますか？</h2><p>この戦闘は敗北になります。' + pt + '</p><button class="warn" id="yes">投了する</button><button id="no">続ける</button>');
    box.querySelector('#yes').onclick = () => { UI.closeOverlay(); E.resign(s); deselect(); refresh(); checkEnd(); };
    box.querySelector('#no').onclick = UI.closeOverlay;
  }
  UI.home = function () { clearTimeout(timer); clearTimeout(resultTimer); rp = null; busy = false; UI.closeOverlay(); UI.show('home'); if (IK.screens) IK.screens.home(); };

  // ---- ターン進行
  function endPlayerTurn() {
    deselect(); const before = s.units.filter(u => u.side === 'red').length, sv = s.mission.type === 'rescue' ? E.get(s, s.mission.survId) : null, wasStrand = !!(sv && sv.strand);
    E.endTurn(s); refresh(); autosave();
    if (checkEnd()) return;
    snd('turn'); banner(wasStrand && !sv.strand ? '孤立部隊と合流！ 本陣へ連れ帰れ' : '敵のターン', wasStrand && !sv.strand ? 1400 : 900);
    if (s.units.filter(u => u.side === 'red').length > before && IK.MISSIONS[s.mission.type].hold) banner('敵の増援！', 1200);
    aiRun();
  }
  function aiRun() {
    busy = true; refresh();
    // 速さ（v0.21.2）: 見えない敵が見えない所で動くだけの行動（移動前も移動後も見えない）は、描き直さず待たずに次へ進む。
    // 行動の並びは同じ（AI.step を続けて呼ぶだけ）で、見える行動の前に必ず 1 度描く。ジャミング部隊は視界を変えるので飛ばさない
    const hiddenMove = a => {
      if (!a || a.kind !== 'move' || !a.unit || !a.from || a.unit.side === player || IK.UNITS[a.unit.type].jam || !fogOf()) return false;
      const u = a.unit;
      return !E.canSee(s, player, u) && !E.canSee(s, player, { side: u.side, type: u.type, q: a.from.q, r: a.from.r, lit: u.lit });
    };
    const tick = () => {
      if (s.winner) { busy = false; refresh(); checkEnd(); return; }
      let a = IK.ai.step(s);
      for (let n = 0, t0 = performance.now(); a && n < 300 && performance.now() - t0 < 10 && hiddenMove(a) && !s.winner; n++) a = IK.ai.step(s);
      if (!a) {
        E.endTurn(s);
        if (s.winner) { busy = false; refresh(); checkEnd(); return; }
        if (player === 'none' || s.side !== player) { refresh(); timer = setTimeout(tick, 300 / aiSpd()); }
        else { busy = false; refresh(); autosave(); banner(s.note ? s.note : 'あなたのターン ' + s.turn, s.note ? 1400 : 900); snd('turn'); }
        return;
      }
      if (a.kind === 'attack') { tween(a.unit, a.from); showAttack(a.unit, a.target, a.res); }
      else if (a.kind === 'supply') { tween(a.unit, a.from); showSupply(a.unit, a.res); }
      else if (a.kind === 'beam' || a.kind === 'turfire') { tween(a.unit, a.from); showBeam(a.unit, a.res); }
      else if (a.kind === 'burst') { showBurst(a.res); }
      else if (a.kind === 'aim') { tween(a.unit, a.from); showAim(a.unit); }
      else tween(a.unit, a.from);
      refresh();
      if (a.unit && visibleUnit(a.unit)) { const c = R.unitCenter(a.unit); R.focus(c.x, c.y, false); if (R.needsRedraw()) draw(); }   // 広い地図: 動いた敵が画面外ならそこへスクロール
      timer = setTimeout(tick, (a.kind === 'attack' || a.kind === 'beam' || a.kind === 'burst' || a.kind === 'turfire' ? 800 : a.kind === 'aim' ? 700 : a.kind === 'supply' ? 600 : (visibleUnit(a.unit) ? 320 : 40)) / aiSpd());
    };
    timer = setTimeout(tick, 400 / aiSpd());
  }

  // ---- リプレイ（行動ログを新しい戦闘へ再生）
  UI.replay = function (src) {
    reset(); const o = src.opts, log = src.log.slice();
    s = IK.battle.create(E.replayOpts(o)); s.log = []; player = 'none';
    rp = { src, log, n: 0, playing: true, speed: 1 }; UI.show('battle'); R.layout(); refresh(); focusStart(); rpTick();
  };
  function rpTick() {
    clearTimeout(timer); if (!rp || !rp.playing) return;
    if (rp.n >= rp.log.length) { rp.playing = false; refresh(); return; }
    const a = rp.log[rp.n++], u = typeof a[1] === 'number' ? E.get(s, a[1]) : null, from = u && { q: u.q, r: u.r };
    const t = a[0] === 'a' ? E.get(s, a[2]) : null;
    const res = E.applyLog(s, a);
    if (a[0] === 'm' && u) tween(u, from);
    refresh();
    if (a[0] === 's' && res && u) showSupply(u, res);
    if ((a[0] === 'f' || a[0] === 'g') && res && u) showBeam(u, res);
    if (a[0] === 'b' && res) showBoom(res);
    if (a[0] === 'k' && res) showBurst(res);
    if (a[0] === 't' && u) showAim(u);
    if (a[0] === 'a' && res && u && t) showAttack(u, t, res);   // 弾道・命中・ダメージの演出もリプレイで出す
    timer = setTimeout(rpTick, 450 / rp.speed);
  }

  // ---- 入力
  function onTap(ev) {
    if (gest.pinched || gest.panned) { gest.panned = false; return; }   // ピンチ・盤をつかんで動かした直後は、タップにしない
    if (!s || busy || s.winner || player === 'none' || rp) return;
    const p = R.pick(ev.clientX, ev.clientY); if (!p) return;
    let at = E.unitAt(s, p.q, p.r); const k = H.key(p.q, p.r);
    if (at && at.side !== player && !E.canSee(s, player, at)) at = null; // 視界の外の敵は見えない
    const atWeapon = () => E.weaponsOf(sel).find(w => w.id === wsel);
    const act = t => {   // 標的をタップ: 補給モードなら補給、そうでなければ攻撃
      const a = sel;
      if (wsel === 'boom' || wsel === 'decoy') return;   // 自爆・デコイ設置の途中は、標的をタップしても攻撃しない
      if (wsel === 'supply') { const res = E.supply(s, a, t); if (res) showSupply(a, res); deselect(); refresh(); autosave(); return; }
      const res = E.attack(s, a, t, atWeapon()); showAttack(a, t, res); deselect(); refresh(); autosave(); checkEnd();
    };
    if (mode === 'moved') {
      if (wsel === 'beam' && D(sel).beam) { beamTap(p); return; }
      if (at && targets.includes(at)) { act(at); }
      return;
    }
    if (mode === 'sel') {
      if (at === sel) { deselect(); refresh(); snd('select'); return; }   // もう一度タップで選択解除
      if (wsel === 'burst' && D(sel).burst) { if (at && at.side === player && !at.done && at !== sel && !E.burstCenters(s, sel).some(c => c.q === p.q && c.r === p.r)) { select(at); return; } burstTap(p); return; }   // 射程内のマスは着弾点（味方のいるマスでも選べる）。射程外の味方をタップすると選択が切り替わる
      if (wsel === 'beam' && D(sel).beam) { if (at && at.side === player && !at.done) { select(at); return; } beamTap(p); return; }   // ほかの味方をタップすると選択が切り替わる
      if (wsel === 'decoy' && reach && reach[k] !== undefined && !at) { decoyAt = { q: p.q, r: p.r }; refresh(); snd('select'); return; }   // 置くマスを選ぶ
      if (wsel === 'jump' && reach && reach[k] !== undefined && !at) { const from = { q: sel.q, r: sel.r }; E.jump(s, sel, p.q, p.r); tween(sel, from); mode = 'moved'; wsel = null; reach = null; setTargets(sel, sel); refresh(); snd('select'); if (!sel.from) banner('敵と接触！移動確定', 1100); return; }
      if (at && targets.includes(at)) { act(at); return; }
      if (reach && reach[k] !== undefined) { const from = { q: sel.q, r: sel.r }; E.move(s, sel, p.q, p.r); tween(sel, from); mode = 'moved'; reach = null; setTargets(sel, sel); refresh(); if (!sel.from && (p.q !== from.q || p.r !== from.r)) { banner('敵と接触！移動確定', 1100); snd('select'); } return; }
      if (at && at.side === player && !at.done && at !== sel) { select(at); return; }
      deselect(); inspect = at; inspectHq = !at && p.q === s.hq.q && p.r === s.hq.r; inspectCell = !at && !inspectHq ? { q: p.q, r: p.r } : null; refresh(); return;
    }
    if (at && at.side === player && !at.done) { select(at); return; }
    inspect = at; inspectHq = !at && p.q === s.hq.q && p.r === s.hq.r; inspectCell = !at && !inspectHq ? { q: p.q, r: p.r } : null; refresh();
  }
  // 射程内のマスをタップして着弾点を選ぶ。射程外なら着弾点の選択をやめる（動かさない）
  // 複数マスのボスは、描かれている体のどこをタップしても狙える（タップしたマスが射程外でも、その部隊の射程内のマスのうち、タップに一番近いマスを着弾点にする）
  function bigAimCell(p, ok) {
    const u = E.unitAt(s, p.q, p.r); if (!u || !E.big(u) || (u.side !== player && !E.canSee(s, player, u))) return null;   // 見えていない敵は、タップしても位置を明かさない
    let best = null; for (const c of E.cells(u)) if (ok(c) && (!best || H.dist(c, p) < H.dist(best, p))) best = c;
    return best;
  }
  function burstTap(p) {
    const aim = E.burstCenters(s, sel).some(c => c.q === p.q && c.r === p.r) ? p : bigAimCell(p, c => E.burstCenters(s, sel).some(z => z.q === c.q && z.r === c.r));
    if (aim) { burstAt = { q: aim.q, r: aim.r }; setTargets(sel, sel, true); refresh(); snd('select'); }
    else { wsel = null; burstAt = null; reach = E.reach(s, sel); setTargets(sel, sel); refresh(); }   // 着弾点の選択に入るとき reach を消しているので、戻すときに作り直す
  }
  // 直線のマスをタップして発射の方向を選ぶ。直線以外のマスなら、直線の選択をやめる（動かさない）
  function beamTap(p) {
    let d = [0, 1, 2, 3, 4, 5].find(x => E.beamCells(s, sel, x).some(c => c.q === p.q && c.r === p.r));
    if (d === undefined) {   // 複数マスのボスは、体のどのマスをタップしても、そのボスに当たる直線を選ぶ（味方を巻き込まない方向を優先）
      const u = E.unitAt(s, p.q, p.r);
      if (u && E.big(u) && (u.side === player || E.canSee(s, player, u))) { const ds = [0, 1, 2, 3, 4, 5].filter(x => E.beamHits(s, sel, x).includes(u)); d = ds.find(x => !E.beamHits(s, sel, x).some(t => t.side === sel.side)); if (d === undefined) d = ds[0]; }
    }
    if (d !== undefined) { beamDir = d; setTargets(sel, sel, true); refresh(); snd('select'); }
    else { wsel = null; beamDir = null; setTargets(sel, sel); refresh(); }
  }
  function select(u) { sel = u; wsel = null; beamDir = null; burstAt = null; decoyAt = null; inspect = null; inspectHq = false; inspectCell = null; mode = 'sel'; reach = E.reach(s, u); setTargets(u, u); refresh(); snd('select'); const c = R.unitCenter(u); R.focus(c.x, c.y, false); }

  // 倍率の操作（画面だけ。戦闘の状態には入れない）
  const gest = { pinch: null, pinched: false, drag: null, panned: false, wheelT: 0 };
  function zoomed(final) { if (!s) return; if (final) refresh(); else draw(); }
  function zoomGestures(board) {
    // 速さ（v0.21.2）: 大きい盤は見える範囲だけ描くので、描いた範囲から出そうになったらスクロールのあとで描き直す（1 フレームに 1 回まで）
    let scrollDraw = 0;
    board.addEventListener('scroll', () => { if (scrollDraw || !s || !R.needsRedraw()) return; scrollDraw = requestAnimationFrame(() => { scrollDraw = 0; draw(); }); }, { passive: true });
    const pt = (x, y) => { const r = board.getBoundingClientRect(); return { x: x - r.left - board.clientLeft, y: y - r.top - board.clientTop }; };
    const two = e => { const a = e.touches[0], b = e.touches[1]; return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, m: pt((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2) }; };
    // スマホ: 2 本指でつまむと拡大・縮小、そのまま動かすと盤も動く。指を全部離すまでタップにしない
    board.addEventListener('touchstart', e => {
      if (e.touches.length !== 2 || !s) return;
      e.preventDefault(); const g = two(e); gest.pinch = { d: g.d, v: R.zoomSize(), f: R.zoomFrac(g.m.x, g.m.y) }; gest.pinched = true;
    }, { passive: false });
    board.addEventListener('touchmove', e => {
      if (!gest.pinch || e.touches.length !== 2) return;
      e.preventDefault(); const g = two(e); R.zoomPin(gest.pinch.v * g.d / gest.pinch.d, gest.pinch.f, g.m.x, g.m.y); zoomed(false);
    }, { passive: false });
    const lift = e => { if (gest.pinch && e.touches.length < 2) { gest.pinch = null; zoomed(true); } if (!e.touches.length && gest.pinched) setTimeout(() => { gest.pinched = false; }, 120); };
    board.addEventListener('touchend', lift); board.addEventListener('touchcancel', lift);
    board.addEventListener('gesturestart', e => e.preventDefault());   // iOS の画面全体の拡大を止める
    // PC: Ctrl＋ホイール（トラックパッドのピンチも同じ）でマウスの位置を中心に拡大・縮小。ふつうのホイールは今までどおり盤のスクロール
    board.addEventListener('wheel', e => {
      if (!(e.ctrlKey || e.metaKey) || !s) return;
      e.preventDefault(); const p = pt(e.clientX, e.clientY), dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      if (R.zoomTo(R.zoomSize() * Math.exp(-Math.max(-60, Math.min(60, dy)) * 0.004), p.x, p.y)) zoomed(false);
      clearTimeout(gest.wheelT); gest.wheelT = setTimeout(() => zoomed(true), 150);
    }, { passive: false });
    // PC: マウスで盤をつかんで動かす（6px 以上動かしたら、タップにしない）
    board.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0) gest.drag = { x: e.clientX, y: e.clientY, l: board.scrollLeft, t: board.scrollTop, on: false }; });
    window.addEventListener('pointermove', e => {
      const d = gest.drag; if (!d || e.pointerType !== 'mouse') return;
      if (!d.on && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
      if (!d.on && board.scrollWidth <= board.clientWidth + 1 && board.scrollHeight <= board.clientHeight + 1) return;   // 動かす所がない
      d.on = true; gest.panned = true; board.scrollLeft = d.l - (e.clientX - d.x); board.scrollTop = d.t - (e.clientY - d.y);
    });
    window.addEventListener('pointerup', e => { if (e.pointerType === 'mouse' && gest.drag) { const was = gest.drag.on; gest.drag = null; if (was) setTimeout(() => { gest.panned = false; }, 0); } });
    // PC: キーの ＋／－ で 1 段、0 で標準（戦闘画面で、ウィンドウが開いていないとき）
    document.addEventListener('keydown', e => {
      if (!s || e.ctrlKey || e.metaKey || e.altKey || $('battle').style.display === 'none' || document.getElementById('ov').classList.contains('on')) return;
      const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (e.key === '+' || e.key === ';' || e.key === '=') { R.zoomStep(1); zoomed(true); }
      else if (e.key === '-') { R.zoomStep(-1); zoomed(true); }
      else if (e.key === '0') { R.zoomTo(R.zoomStd()); zoomed(true); }
    });
  }
  document.addEventListener('DOMContentLoaded', () => {
    R.init($('cv'));
    $('cv').addEventListener('pointerup', onTap);
    zoomGestures($('board'));
    window.addEventListener('resize', () => { const k = innerWidth + 'x' + innerHeight; if (k === sizeKey) return; sizeKey = k; R.layout(); if (s) draw(); });
    sizeKey = innerWidth + 'x' + innerHeight;
    if (P.get('screen') && IK.screens && IK.screens[P.get('screen')]) { const g = IK.meta.get(); if (P.get('slots')) { g.slots = +P.get('slots'); g.owned = IK.blueTypes().slice(0, 20); IK.meta.setDeck(IK.battle.autoDeck({ aseed: 3 }, g.owned, 99, g.slots, g.upg).map(x => x.type)); } IK.screens[P.get('screen')](); if (P.get('scroll')) setTimeout(() => window.scrollTo(0, +P.get('scroll')), 100); return; }   // 撮影用: ?screen=deck|shop&slots=10&scroll=400
    if (P.get('demo') !== null) { // 検査・撮影用: ?demo=ステップ数&size=S|M|L&mission=&diff=&seed=&pick=1&near=type
      const deck = IK.battle.autoDeck({ aseed: +(P.get('seed') || 7) }, IK.START_OWNED.concat(['heli', 'mech', 'aa', 'supply']), 18, 6);
      s = IK.battle.create({ seed: +(P.get('seed') || 7), mission: P.get('mission') || 'capture', diff: P.get('diff') || 'normal', deck, size: P.get('size') || undefined, theme: P.get('theme') || undefined }); player = P.get('side') || 'blue';
      if (P.get('nofog')) IK.FOG = false;   // 撮影用: 霧を消す
      if (P.get('zoom') !== null && P.get('zoom') !== '') setTimeout(() => { R.setZoom(+P.get('zoom')); refresh(); }, 50);   // 撮影用: 倍率（0＝全体）
      let n = +P.get('demo'), g = 0;
      while (n-- > 0 && !s.winner && g++ < 2000) { if (!IK.ai.step(s)) E.endTurn(s); }
      if (P.get('near')) {
        const me = s.units.find(x => x.side === s.side && x.type === P.get('near')), foe = s.units.find(x => x.side !== s.side);
        const spot = me && foe && H.ring(me, 2, 2).find(p => H.inMap(p.q, p.r) && !E.unitAt(s, p.q, p.r) && s.tiles[H.key(p.q, p.r)] !== 'water');
        if (spot) { foe.q = spot.q; foe.r = spot.r; me.done = false; select(me); }
      } else if (P.get('beam') !== null) {   // 検査・撮影用: チャージ済みのレールガン車を中央に置き、東へ直線上に敵と味方を並べて選ぶ
        const c0 = H.fromOffset(2, 6), g = E.spawn(s, 'rail', c0.q, c0.r); g.chg = IK.UNITS.rail.beam.charge; g.done = false; s.side = 'blue';
        [[2, 'skel'], [3, 'inf'], [5, 'knight']].forEach(([k, t]) => { const p = { q: c0.q + k, r: c0.r }; if (H.inMap(p.q, p.r) && !E.unitAt(s, p.q, p.r)) E.spawn(s, t, p.q, p.r); });
        s._vis = null; select(g); wsel = 'beam'; beamDir = +(P.get('beam') || 0); setTargets(g, g, true);
      } else if (P.get('burst') !== null) {   // 検査・撮影用: チャージ済みの大臼砲を中央に置き、東へ敵と味方を並べ、中心を選んだ状態にする
        const c0 = H.fromOffset(2, 6), g = E.spawn(s, 'bombard', c0.q, c0.r); g.chg = IK.UNITS.bombard.burst.charge; g.done = false; s.side = 'blue';
        [[3, 'skel'], [4, 'inf'], [4.5, 'knight']].forEach(([k, t]) => { const p = H.fromOffset(2 + Math.floor(k), k % 1 ? 7 : 6); if (H.inMap(p.q, p.r) && !E.unitAt(s, p.q, p.r)) E.spawn(s, t, p.q, p.r); });
        s._vis = null; select(g); wsel = 'burst'; burstAt = P.get('burst') === 'pick' ? H.fromOffset(5, 6) : null; setTargets(g, g, true);
      } else if (P.get('pick')) { const u = s.units.find(x => x.side === s.side && !x.done); if (u) select(u); }
      UI.show('battle'); UI.closeOverlay(); R.layout(); refresh(); return;
    }
    UI.show('home'); if (IK.screens) IK.screens.home();
    if (P.get('resume') !== null && M.hasBattle()) UI.resume();
  });
  UI.dbg = () => ({ s, mode, sel, busy, player, rp, fx, wsel, targets, forecast, reach });
})(globalThis);
