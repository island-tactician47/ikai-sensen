// データと調整値。ユニットの差はここだけで表す。名前空間は IK。
(function (G) {
  const IK = G.IK = G.IK || {};
  IK.W = 9; IK.H = 11; IK.ZOC = true;
  // マップの広さ（fuel は燃料の最大値の倍率。広いと燃料が足りなくなるため）。w×h は六角マスの列×行、enemy は敵の量の倍率、turns はターン数の倍率、pts は戦勝点（基本点）の倍率、groups は敵の塊の数（0=すべて最初から動く）
  IK.SIZES = {
    S: { name: '小', w: 9,  h: 11, enemy: 1,   turns: 1,   pts: 1,   fuel: 1,   groups: 0, text: '従来の広さ（9×11）' },
    M: { name: '中', w: 15, h: 18, enemy: 1.15, turns: 1.5, pts: 1.6, fuel: 1.6, groups: 3, text: '約2.7倍（15×18）。敵は塊に分かれて待ち構える' },
    L: { name: '大', w: 22, h: 26, enemy: 1.1, turns: 2.4, pts: 2.4, fuel: 2.4, groups: 5, text: '約5.8倍（22×26）。機動力の高い部隊が活きる' },
  };
  IK.WAKE_DIST = 6;   // 敵の塊は、自軍がこの距離まで近づく（または攻撃を受ける）と動き出す   // 支配圏: 視界内の敵に隣り合うマスに入ると移動が止まる
IK.VERSION = '0.6';

  IK.TERRAIN = {
    plain:    { name: '平地', cost: 1, def: 0,   color: '#8d9b7c' },
    forest:   { name: '森',   cost: 2, def: 0.2, color: '#667d5e' },
    mountain: { name: '山',   cost: 3, def: 0.3, color: '#8a857c', noTank: true },
    water:    { name: '水',   cost: 99, def: 0,  color: '#5f7f9b' },
    city:     { name: '都市', cost: 1, def: 0.2, color: '#a89f90' }, // 補給・回復
    bridge:   { name: '橋',   cost: 1, def: 0,   color: '#9a8466' }, // 川・池を渡れる所（ランダムマップに数か所）
    fort:     { name: '砦',   cost: 1, def: 0.3, color: '#988a72' }, // 補給・回復（占領ミッションの拠点）
  };

  IK.SIDES = {
    blue: { name: '連合軍', sub: '現代装備', color: '#3d7bd9' },
    red:  { name: '王国軍', sub: '剣と魔法', color: '#cf4a3c' },
  };

  // 武器: rmin,rmax 射程 / atk 攻撃力 / acc 命中率 / pierce 貫通（装甲を減らす。99=魔法で装甲無視）
  //       recoil 反動（命中時、与ダメージ×この割合を自分も受ける。白兵戦）/ cost 消費する資源 'ammo'|'mp'（なし=無制限）
  //       moveFire:false 移動後は撃てない / melee 白兵 / vsFly 飛行への倍率 / vsGround 地上への倍率
  IK.WEAPONS = {
    // 連合軍
    bayonet:  { name: '銃剣',     rmin: 1, rmax: 1, atk: 5, acc: 0.85, pierce: 0, recoil: 0.3, melee: true },
    rifle:    { name: '小銃',     rmin: 2, rmax: 3, atk: 4, acc: 0.70, pierce: 0 },
    cannon:   { name: '戦車砲',   rmin: 2, rmax: 3, atk: 8, acc: 0.75, pierce: 3, cost: 'ammo' },
    mg:       { name: '機銃',     rmin: 1, rmax: 1, atk: 3, acc: 0.90, pierce: 0 },
    howitzer: { name: '榴弾砲',   rmin: 2, rmax: 4, atk: 9, acc: 0.65, pierce: 4, cost: 'ammo', moveFire: false },
    sniperrifle:{ name: '狙撃銃', rmin: 3, rmax: 5, atk: 9, acc: 0.80, pierce: 2, cost: 'ammo', moveFire: false },
    atmissile:{ name: '対戦車ミサイル', rmin: 2, rmax: 3, atk: 9, acc: 0.75, pierce: 5, cost: 'ammo', vsFly: 0.3 },
    pistol:   { name: '拳銃',     rmin: 1, rmax: 1, atk: 2, acc: 0.60, pierce: 0 },
    rocket:   { name: 'ロケット', rmin: 2, rmax: 3, atk: 6, acc: 0.70, pierce: 2, cost: 'ammo' },
    gun:      { name: '機関砲',   rmin: 1, rmax: 1, atk: 3, acc: 0.90, pierce: 0 },
    barrage:  { name: '多連装弾', rmin: 2, rmax: 4, atk: 7, acc: 0.60, pierce: 2, cost: 'ammo', moveFire: false },
    aagun:    { name: '対空砲',   rmin: 1, rmax: 3, atk: 4, acc: 0.80, pierce: 1, vsFly: 1.8, vsGround: 0.5 },
    dronegun: { name: '小型銃',   rmin: 1, rmax: 1, atk: 2, acc: 0.60, pierce: 0 },
    // 王国軍
    bone:     { name: '骨剣',     rmin: 1, rmax: 1, atk: 4, acc: 0.80, pierce: 0, recoil: 0.25, melee: true },
    sword:    { name: '長剣',     rmin: 1, rmax: 1, atk: 6, acc: 0.85, pierce: 0, recoil: 0.25, melee: true },
    bow:      { name: '騎射',     rmin: 2, rmax: 3, atk: 3, acc: 0.65, pierce: 1, cost: 'ammo' },
    shortbow: { name: '短弓',     rmin: 2, rmax: 3, atk: 2, acc: 0.65, pierce: 0 },
    fireball: { name: '火球',     rmin: 2, rmax: 3, atk: 7, acc: 0.80, pierce: 99, cost: 'mp' },
    staff:    { name: '杖打',     rmin: 1, rmax: 1, atk: 2, acc: 0.90, pierce: 0 },
    claw:     { name: '牙爪',     rmin: 1, rmax: 1, atk: 8, acc: 0.85, pierce: 1, recoil: 0.2, melee: true },
    breath:   { name: 'ブレス',   rmin: 2, rmax: 3, atk: 6, acc: 0.75, pierce: 1, cost: 'ammo' },
    axe:      { name: '戦斧',     rmin: 1, rmax: 1, atk: 5, acc: 0.80, pierce: 1, recoil: 0.25, melee: true },
    ballista: { name: '大弩',     rmin: 2, rmax: 4, atk: 7, acc: 0.70, pierce: 3, cost: 'ammo', moveFire: false },
    dagger:   { name: '短剣',     rmin: 1, rmax: 1, atk: 2, acc: 0.85, pierce: 0, recoil: 0.2, melee: true },
    fist:     { name: '巨拳',     rmin: 1, rmax: 1, atk: 6, acc: 0.80, pierce: 1, recoil: 0.1, melee: true },
    talon:    { name: '鉤爪',     rmin: 1, rmax: 1, atk: 4, acc: 0.85, pierce: 0, recoil: 0.2, melee: true },
    spit:     { name: '毒液',     rmin: 2, rmax: 3, atk: 3, acc: 0.70, pierce: 0 },
    lance:    { name: '騎槍',     rmin: 1, rmax: 1, atk: 6, acc: 0.85, pierce: 1, recoil: 0.2, melee: true },
    javelin:  { name: '投槍',     rmin: 2, rmax: 3, atk: 3, acc: 0.70, pierce: 0, cost: 'ammo' },
    greatsword:{ name: '大剣',    rmin: 1, rmax: 1, atk: 8, acc: 0.85, pierce: 1, recoil: 0.2, melee: true },
    fang:     { name: '牙',       rmin: 1, rmax: 1, atk: 5, acc: 0.85, pierce: 0, recoil: 0.2, melee: true },
    stone:    { name: '投石',     rmin: 3, rmax: 5, atk: 8, acc: 0.60, pierce: 3, cost: 'ammo', moveFire: false },
    darkbolt: { name: '闇弾',     rmin: 1, rmax: 3, atk: 5, acc: 0.85, pierce: 99, cost: 'mp' },
    // 敵専用ボス
    deathbolt:{ name: '死の波動', rmin: 2, rmax: 3, atk: 7, acc: 0.80, pierce: 99 },
    touch:    { name: '死の接触', rmin: 1, rmax: 1, atk: 5, acc: 0.90, pierce: 99 },
    elderclaw:{ name: '古竜の爪', rmin: 1, rmax: 1, atk: 9, acc: 0.85, pierce: 2, recoil: 0.1, melee: true },
    elderbreath:{ name: '古竜の息', rmin: 2, rmax: 4, atk: 7, acc: 0.75, pierce: 2 },
    stomp:    { name: '地響き',   rmin: 1, rmax: 2, atk: 10, acc: 0.75, pierce: 1 },
    hydrabite:{ name: '大顎',     rmin: 1, rmax: 1, atk: 9, acc: 0.85, pierce: 1, recoil: 0.1, melee: true },
    venom:    { name: '毒の息',   rmin: 2, rmax: 3, atk: 5, acc: 0.75, pierce: 99 },
    castlegun:{ name: '城砲',     rmin: 2, rmax: 4, atk: 8, acc: 0.70, pierce: 2 },
    flak:     { name: '対空火',   rmin: 1, rmax: 2, atk: 4, acc: 0.80, pierce: 0 },
  };

  // 部隊。vis 視界（歩兵=3が基準、索敵用は4〜5。山の上は+1）
  // hp 体力 / mov 移動 / armor 装甲 / weapons 武器 / ammo 弾薬 / fuel 燃料 / mp 魔力（99=無制限）
  // fly 飛行 / noTank 山に入れない / heal 隣接の味方を毎ターン回復 healKinds 対象（なければ全員） / supplier 補給部隊（行動で隣の味方を1体選び、弾薬・燃料を満タン・HP+1/4）
  // cost 出撃コスト（敵は敵編成の予算計算に使う）/ kind 兵種 foot|veh|air|mon / front 配置の前寄り度(大きいほど前)
  // cells 占有マス（ボス。[0,0] が基準マス）/ weak 弱点マス（その位置が射程に入る攻撃は weakMul 倍）
  // boss 敵専用ボス / flagship 旗艦 / summon 毎ターン呼ぶ部隊 / ward 周囲2マスの味方の被ダメージ軽減 / phase2 HP半分で強化
  IK.UNITS = {
    // ---- 連合軍（プレイアブル）
    inf:   { side: 'blue', name: '歩兵',     kind: 'foot', vis: 3, hp: 20, mov: 3, armor: 0, weapons: ['bayonet', 'rifle'], ammo: 99, fuel: 99, cost: 1, front: 2 },
    mech:  { side: 'blue', name: '機械化歩兵', kind: 'veh',  vis: 3, hp: 24, mov: 5, armor: 2, weapons: ['gun', 'rifle'], ammo: 99, fuel: 14, cost: 2, front: 2, noTank: true },
    tank:  { side: 'blue', name: '戦車',     kind: 'veh',  vis: 3, hp: 28, mov: 4, armor: 4, weapons: ['cannon', 'mg'], ammo: 6,  fuel: 16, cost: 3, front: 3, noTank: true },
    art:   { side: 'blue', name: '自走砲',   kind: 'veh',  vis: 2, hp: 16,  mov: 2, armor: 1, weapons: ['howitzer', 'pistol'], ammo: 4,  fuel: 12, cost: 3, front: 0, noTank: true },
    mlrs:  { side: 'blue', name: 'ロケット砲', kind: 'veh', vis: 2, hp: 14, mov: 2, armor: 0, weapons: ['barrage', 'pistol'], ammo: 3, fuel: 12, cost: 4, front: 0, noTank: true },
    aa:    { side: 'blue', name: '対空車',   kind: 'veh',  vis: 3, hp: 18,  mov: 4, armor: 2, weapons: ['aagun', 'mg'], ammo: 99, fuel: 14, cost: 2, front: 1, noTank: true },
    heli:  { side: 'blue', name: '攻撃ヘリ', kind: 'air',  vis: 3, hp: 20, mov: 5, armor: 2, weapons: ['rocket', 'gun'], ammo: 5,  fuel: 14, fly: true, cost: 3, front: 1 },
    scout: { side: 'blue', name: '偵察車',   kind: 'veh',  vis: 4, hp: 12,  mov: 6, armor: 1, weapons: ['mg'], ammo: 99, fuel: 14, cost: 1, front: 1, noTank: true },
    drone: { side: 'blue', name: 'ドローン', kind: 'air',  vis: 5, hp: 6,  mov: 7, armor: 0, weapons: ['dronegun'], ammo: 99, fuel: 10, fly: true, cost: 2, front: 1 },
    sniper:{ side: 'blue', name: '狙撃兵',   kind: 'foot', vis: 3, hp: 12, mov: 3, armor: 0, weapons: ['sniperrifle', 'pistol'], ammo: 5, fuel: 99, cost: 3, front: 0 },
    atinf: { side: 'blue', name: '対戦車兵', kind: 'foot', vis: 3, hp: 16, mov: 3, armor: 0, weapons: ['atmissile', 'pistol'], ammo: 4, fuel: 99, cost: 2, front: 2 },
    convoy:  { side: 'blue', name: '輸送隊', kind: 'veh',  vis: 2, hp: 24,  mov: 3, armor: 2, weapons: [], ammo: 99, fuel: 99, convoy: true, noDeck: true, cost: 3, front: 1 },
    supply:  { side: 'blue', name: '補給部隊', kind: 'veh',  vis: 3, hp: 16,  mov: 4, armor: 1, weapons: ['pistol'], ammo: 99, fuel: 99, supplier: true, cost: 3, front: 1 },
    // ---- 王国軍（敵）
    skel:  { side: 'red', name: '骸骨兵',   kind: 'foot', vis: 2, hp: 12,  mov: 3, armor: 0, weapons: ['bone'], ammo: 99, fuel: 99, cost: 1, front: 2 },
    guard: { side: 'red', name: '重装兵',   kind: 'foot', vis: 2, hp: 24, mov: 2, armor: 3, weapons: ['axe'], ammo: 99, fuel: 99, cost: 2, front: 3 },
    knight:{ side: 'red', name: '騎士',     kind: 'foot', vis: 3, hp: 22, mov: 4, armor: 1, weapons: ['sword', 'bow'], ammo: 3, fuel: 99, cost: 2, front: 2 },
    ranger:{ side: 'red', name: '斥候',     kind: 'foot', vis: 4, hp: 12,  mov: 5, armor: 0, weapons: ['shortbow'], ammo: 99, fuel: 99, cost: 1, front: 1 },
    mage:  { side: 'red', name: '魔導士',   kind: 'foot', vis: 3, hp: 14,  mov: 3, armor: 0, weapons: ['fireball', 'staff'], ammo: 99, fuel: 99, mp: 5, cost: 3, front: 0 },
    healer:{ side: 'red', name: '癒し手',   kind: 'foot', vis: 2, hp: 14,  mov: 3, armor: 0, weapons: ['staff'], ammo: 99, fuel: 99, heal: 6, cost: 2, front: 0 },
    wolf:  { side: 'red', name: '狼騎兵',   kind: 'mon',  vis: 3, hp: 18, mov: 7, armor: 0, weapons: ['fang'], ammo: 99, fuel: 99, cost: 2, front: 3 },
    catapult:{ side: 'red', name: '投石器', kind: 'mon',  vis: 2, hp: 18, mov: 2, armor: 1, weapons: ['stone', 'dagger'], ammo: 3, fuel: 99, cost: 4, front: 0 },
    ballista:{ side: 'red', name: '弩砲',   kind: 'mon',  vis: 2, hp: 14,  mov: 2, armor: 1, weapons: ['ballista', 'dagger'], ammo: 3, fuel: 99, cost: 3, front: 0 },
    golem: { side: 'red', name: 'ゴーレム', kind: 'mon',  vis: 2, hp: 40, mov: 2, armor: 5, weapons: ['fist'], ammo: 99, fuel: 99, cost: 4, front: 3, noTank: true },
    wyvern:{ side: 'red', name: 'ワイバーン', kind: 'air', vis: 3, hp: 18,  mov: 6, armor: 0, weapons: ['talon', 'spit'], ammo: 99, fuel: 99, fly: true, cost: 2, front: 2 },
    griffon:{ side: 'red', name: 'グリフォン騎兵', kind: 'air', vis: 3, hp: 24, mov: 6, armor: 1, weapons: ['lance', 'javelin'], ammo: 3, fuel: 99, fly: true, cost: 3, front: 2 },
    dragon:{ side: 'red', name: '竜騎兵',   kind: 'air',  vis: 3, hp: 32, mov: 5, armor: 3, weapons: ['claw', 'breath'], ammo: 3, fuel: 99, fly: true, cost: 4, front: 2 },
    // 旗艦（通常サイズの精鋭。難以上ではボスに置き換わる）
    general:{ side: 'red', name: '魔王軍将', kind: 'foot', vis: 4, hp: 48, mov: 4, armor: 3, weapons: ['greatsword', 'darkbolt'], ammo: 99, fuel: 99, mp: 4, cost: 8, front: 1, flagship: true },
    // ---- 敵専用ボス（難以上）
    lich:  { side: 'red', name: '死霊王',   kind: 'foot', vis: 4, hp: 44, mov: 3, armor: 1, weapons: ['deathbolt', 'touch'], ammo: 99, fuel: 99, cost: 9, front: 0, boss: true, flagship: true,
             summon: 'skel', summonMax: 6, ward: 0.25 },
    elder: { side: 'red', name: '古竜',     kind: 'air',  vis: 4, hp: 60, mov: 5, armor: 3, weapons: ['elderclaw', 'elderbreath'], ammo: 99, fuel: 99, fly: true, cost: 12, front: 2, boss: true, flagship: true,
             cells: [[0, 0], [1, 0], [0, 1]], weak: [0, 0], weakMul: 1.6, phase2: { mov: 1, atk: 1.25 } },
    colossus:{ side: 'red', name: '巨像', kind: 'mon',  vis: 3, hp: 88, mov: 1, armor: 6, weapons: ['stomp'], ammo: 99, fuel: 99, cost: 14, front: 3, boss: true, flagship: true, noTank: true,
             cells: [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]], weak: [0, 0], weakMul: 1.7 },
  };

  // ヒュドラ・浮遊城（ボス）。heads: 首の数（攻撃力 × 残りの首/首の数。HP が 25% 減るごとに 1 本切れ、2 ターンごとに 1 本再生）
  IK.UNITS.hydra = { side: 'red', name: 'ヒュドラ', kind: 'mon', vis: 3, hp: 76, mov: 3, armor: 2, weapons: ['hydrabite', 'venom'], ammo: 99, fuel: 99, cost: 11, front: 3, boss: true, flagship: true, noTank: true,
    cells: [[0, 0], [1, 0], [-1, 0], [0, -1]], weak: [0, 0], weakMul: 1.5, heads: 3, regen: 4 };
  IK.UNITS.floater = { side: 'red', name: '浮遊城', kind: 'air', vis: 4, hp: 96, mov: 0, armor: 4, weapons: ['castlegun', 'flak'], ammo: 99, fuel: 99, fly: true, cost: 13, front: 0, boss: true, flagship: true,
    cells: [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]], weak: [0, 0], weakMul: 1.5, summon: 'wyvern', summonMax: 3, summonEvery: 2 };

  // ---- 上位ユニット（各兵科の最大強化を上回る攻撃と防御）。元の部隊から生成する。
  // HP +ELITE_HP（最大強化は +20）／装甲 +2／武器は攻撃 ×ELITE_ATK（最大強化は ×1.4）・命中 +5pt・貫通 +1／弾薬・魔力 +2／回復量 ×1.5／出撃コスト ×2+1
  // 連合軍は 8 兵科（歩兵・機械化・戦車・自走砲・ロケット砲・対空・ヘリ・偵察）、王国軍は全 11 種。id は 元のid + 'E'
  IK.ELITE_HP = 24; IK.ELITE_ATK = 1.6;
  IK.ELITE_BASES = ['inf', 'mech', 'tank', 'art', 'mlrs', 'aa', 'heli', 'scout', 'skel', 'guard', 'knight', 'ranger', 'mage', 'healer', 'ballista', 'golem', 'wyvern', 'griffon', 'dragon', 'sniper', 'atinf', 'wolf', 'catapult'];   // 名前は「次世代」＋元の名前

  IK.ELITE_OF = {};   // 元の id → 上位の id
  IK.ELITE_BASES.forEach(b => {
    const base = IK.UNITS[b], id = b + 'E', ws = base.weapons.map(w => {
      const W = IK.WEAPONS[w], wid = w + 'E';
      if (!IK.WEAPONS[wid]) IK.WEAPONS[wid] = Object.assign({}, W, { name: W.name + '改', atk: Math.round(W.atk * IK.ELITE_ATK), acc: Math.min(0.95, Math.round((W.acc + 0.05) * 100) / 100), pierce: W.pierce >= 99 ? 99 : W.pierce + 1 });
      return wid;
    });
    IK.UNITS[id] = Object.assign({}, base, { name: '次世代' + base.name, elite: b, hp: base.hp + IK.ELITE_HP, armor: base.armor + 2, weapons: ws, cost: base.cost * 2 + 1,
      ammo: base.ammo < 99 ? base.ammo + 2 : base.ammo });
    if (base.mp) IK.UNITS[id].mp = base.mp + 2;
    if (base.heal) IK.UNITS[id].heal = Math.round(base.heal * 1.5);
    IK.ELITE_OF[b] = id;
  });

  // 固定マップ（9列×11行。奇数行は右へ半マスずれる）。. 平地 f 森 m 山 w 水 c 街 F 砦（占領ミッションの拠点）H 本陣（最下行）
  IK.MAPS = {
    plains: { name: '草原', text: '見通しのよい平原。基本の戦い方を学ぶ', rows: [
      '...f..f..',
      '.f.....f.',
      '....c....',
      '..F...F..',
      '.f.....f.',
      '....F....',
      '.c.....c.',
      '..f...f..',
      '....f....',
      '.f.....f.',
      '....H....'] },
    peaks: { name: '山岳', text: '戦車の入れない山が両翼をふさぐ。中央の道が要', rows: [
      '..m...m..',
      '.mm.f.mm.',
      'm..F.F..m',
      '..m.c.m..',
      '.f.....f.',
      'm...F...m',
      '..m...m..',
      '.f..c..f.',
      '..m...m..',
      '.....f...',
      '....H....'] },
    lake: { name: '湖', text: '二つの池に挟まれた中央の砦。左右の岸から回り込む', rows: [
      '...f.f...',
      '.f.....f.',
      '..F...F..',
      '...c.c...',
      '.f.www.f.',
      '..f.F.f..',
      '.c.www.c.',
      '..f...f..',
      '....f....',
      '.f.....f.',
      '....H....'] },
    road: { name: '街道', text: '街が並ぶ一本道。補給を取りながら押す', rows: [
      '.f..c..f.',
      '..f.c.f..',
      '.F..c..F.',
      '..f...f..',
      '.f..c..f.',
      '....F....',
      '..f.c.f..',
      '.f..c..f.',
      '..f...f..',
      '.f..c..f.',
      '....H....'] },
    isles: { name: '島', text: '水に囲まれた陸地。空と橋が勝負を決める', rows: [
      '..w...w..',
      '.fw.c.wf.',
      '.wF...Fw.',
      'w..w.w..w',
      '.f.wFw.f.',
      'ww.....ww',
      '.c.w.w.c.',
      '..f.w.f..',
      '.w.....w.',
      '.f..c..f.',
      '....H....'] },
    gate: { name: '異界の門', text: '山の門を抜けた先に敵の砦。ここが決戦場', rows: [
      'mm.f.f.mm',
      'm.......m',
      '..mF.Fm..',
      '.m.....m.',
      'f..m.m..f',
      '....F....',
      '.f.....f.',
      '..c...c..',
      '..f...f..',
      '.f.....f.',
      '....H....'] },
  };

  // キャンペーン（全12面）。cap/slots はその面での編成の上限（自分の上限が低ければそちら）
  // enemies 敵の初期配置 / waves 増援 / flag 旗艦 / boss 追加のボス / reward 初回クリアの報酬（points, unlock）。diff はAIの強さと戦勝点の倍率に使う
  IK.CAMPAIGN = [
    { id: 'c1', name: '上陸作戦', story: '異界の草原に降り立った連合軍。まずは近くの砦を確保して足場を作れ。', mission: 'capture', diff: 'easy', map: 'plains', seed: 101, event: 'none', cap: 10, slots: 5,
      enemies: ['skel', 'skel', 'skel', 'skel', 'knight', 'knight'], waves: [], reward: { points: 10 } },
    { id: 'c2', name: '霧の街道', story: '濃い霧が立ちこめる街道。視界が利かない中、潜む敵を一掃せよ。', mission: 'annihilate', diff: 'easy', map: 'road', seed: 102, event: 'fog', cap: 12, slots: 5,
      enemies: ['skel', 'skel', 'ranger', 'knight', 'knight'], waves: [], reward: { points: 8, unlock: 'mech' } },
    { id: 'c3', name: '湖畔の橋頭堡', story: '二つの池に挟まれた砦を取れば、敵の補給線を断てる。', mission: 'capture', diff: 'normal', map: 'lake', seed: 103, event: 'none', cap: 14, slots: 5,
      enemies: ['skel', 'skel', 'skel', 'guard', 'guard', 'knight', 'knight', 'ballista'], waves: [], reward: { points: 10, unlock: 'aa' } },
    { id: 'c4', name: '山間の砦を守れ', story: '補給路の要を守り抜け。敵は波状に押し寄せる。', mission: 'defense', diff: 'normal', map: 'peaks', seed: 104, event: 'none', cap: 14, slots: 6, turns: 8,
      enemies: ['guard', 'knight', 'skel', 'skel', 'skel', 'skel'], waves: [{ turn: 2, types: ['skel', 'skel', 'ranger', 'ranger'] }, { turn: 3, types: ['knight', 'mage'] }, { turn: 5, types: ['guard', 'wyvern'] }, { turn: 7, types: ['knight', 'mage'] }], reward: { points: 12, unlock: 'supply' } },
    { id: 'c5', name: '翼の群れ', story: '島々の空を覆う飛行部隊。対空の備えがなければ落とされる。', mission: 'annihilate', diff: 'normal', map: 'isles', seed: 105, event: 'storm', cap: 16, slots: 6,
      enemies: ['wyvern', 'wyvern', 'wyvern', 'wyvern', 'griffon', 'griffon', 'griffon', 'ranger', 'mage', 'mage'], waves: [], reward: { points: 12, unlock: 'heli' } },
    { id: 'c6', name: '魔王軍将の陣', story: '異界の門の前に陣取る魔王軍将。護衛ごと討ち取れ。', mission: 'flagship', diff: 'hard', map: 'gate', seed: 106, event: 'none', cap: 18, slots: 7, flag: 'general',
      enemies: ['guard', 'guard', 'guard', 'knight', 'knight', 'knight', 'mage', 'healer', 'ballista'], waves: [], reward: { points: 25 } },
    { id: 'c7', name: '沼の主', story: '首が何本も生える沼の主。首を落としても数ターンで生え変わる。', mission: 'flagship', diff: 'hard', map: 'road', seed: 107, event: 'fog', cap: 20, slots: 8, flag: 'hydra',
      enemies: ['skel', 'skel', 'skel', 'skel', 'healer', 'ranger', 'knight', 'knight', 'knight'], waves: [], reward: { points: 20, unlock: 'mlrs' } },
    { id: 'c8', name: '竜と巨像', story: '異界の門の最奥。古竜と巨像を倒し、この世界の戦いを終わらせろ。', mission: 'flagship', diff: 'extreme', map: 'gate', seed: 108, event: 'reinforce', cap: 24, slots: 8, flag: 'elder', boss: 'colossus',
      enemies: ['knight', 'knight', 'mage', 'mage', 'mage', 'healer', 'guard', 'guard', 'dragon'], waves: [], reward: { points: 40 } },
    // ---- 第2章（新たな脅威）。第8面でいったん決着したあとの戦い
    { id: 'c9', name: '補給線を守れ', story: '門を閉じたはずの異界から、まだ残党が湧き出してくる。前線へ物資を送る輸送隊を、敵陣の出口まで護衛せよ。', mission: 'escort', diff: 'normal', map: 'road', seed: 109, event: 'night', cap: 18, slots: 7,
      enemies: ['skel', 'skel', 'skel', 'wolf', 'wolf', 'wolf', 'knight', 'knight', 'ranger', 'mage', 'mage'], waves: [], reward: { points: 20, unlock: 'atinf' } },
    { id: 'c10', name: '包囲を破れ', story: '偵察隊が狼の群れに囲まれた。包囲網を抜け、半数以上を出口から脱出させろ。', mission: 'escape', diff: 'hard', map: 'plains', seed: 110, event: 'none', cap: 20, slots: 8,
      enemies: ['wolf', 'wolf', 'wolf', 'wolf', 'skel', 'skel', 'skel', 'knight', 'knight', 'knight', 'ranger', 'ranger', 'mage', 'mage'], waves: [], reward: { points: 28, unlock: 'sniper' } },
    { id: 'c11', name: '最後の砦', story: '山間の砦群が、夜の闇に紛れた攻城部隊に狙われている。砦を半数以上守り抜け。', mission: 'holdout', diff: 'hard', map: 'peaks', seed: 111, event: 'night', cap: 22, slots: 8, turns: 9,
      enemies: ['catapult', 'guard', 'guard', 'skel', 'skel', 'knight'], waves: [{ turn: 2, types: ['wolf', 'skel'] }, { turn: 4, types: ['catapult', 'knight', 'mage'] }, { turn: 6, types: ['guard', 'wolf', 'wolf'] }, { turn: 8, types: ['golem', 'mage'] }], reward: { points: 32 } },
    { id: 'c12', name: '敵司令部強襲', story: '異界の門の奥に、残党を率いる敵司令部が見つかった。短期決戦で司令部を占領し、戦いを終わらせろ。', mission: 'raid', diff: 'extreme', map: 'gate', seed: 112, event: 'reinforce', cap: 26, slots: 9, turns: 11,
      enemies: ['golem', 'guard', 'guard', 'catapult', 'knight', 'knight', 'wolf', 'wolf', 'mage', 'mage', 'healer', 'skel', 'skel'], waves: [], reward: { points: 50 } },
  ];

  // 実績（条件は meta.js）。reward は達成時の戦勝点
  IK.ACH = [
    { id: 'first_win',   name: '初陣',         text: '初めて勝利する', reward: 3 },
    { id: 'ten_wins',    name: '歴戦',         text: '通算10勝する', reward: 8 },
    { id: 'inf_only',    name: '歩兵の矜持',   text: '歩兵だけの編成で勝利する', reward: 6 },
    { id: 'no_heli',     name: '無傷の翼',     text: '攻撃ヘリを出撃させ、1機も失わずに勝利する', reward: 6 },
    { id: 'flawless',    name: '完全勝利',     text: '1部隊も失わずに勝利する', reward: 6 },
    { id: 'quick',       name: '電撃戦',       text: '5ターン以内に勝利する', reward: 5 },
    { id: 'weak_kill',   name: '急所',         text: 'ボスの弱点を突いて部隊を撃破する', reward: 5 },
    { id: 'boss_slayer', name: 'ボス殺し',     text: 'ボスを倒す', reward: 8 },
    { id: 'boss_all',    name: '五大の討伐者', text: '5種類のボスをすべて倒す', reward: 20 },
    { id: 'defender',    name: '鉄壁',         text: '防衛ミッションに勝利する', reward: 4 },
    { id: 'all_missions',name: '八つの戦場',   text: '8種類のミッションすべてで勝利する', reward: 8 },
    { id: 'extreme_win', name: '極みの戦士',   text: '難易度「極」で勝利する', reward: 15 },
    { id: 'collector',   name: '全部隊解禁',   text: '連合軍の全部隊（上位を除く）を解禁する', reward: 10 },
    { id: 'elite_first', name: '精鋭の証',     text: '上位部隊を初めて解禁する', reward: 5 },
    { id: 'elite_all',   name: '精鋭の軍団',   text: '連合軍の上位部隊をすべて解禁する', reward: 20 },
    { id: 'maxed',       name: '練磨',         text: '1つの部隊の強化をすべて最大にする', reward: 10 },
    { id: 'full_deck',   name: '大編成',       text: '出撃枠を10、コスト上限を50にする', reward: 10 },
    { id: 'camp_clear',  name: '異界の英雄',   text: 'キャンペーンの全12面をクリアする', reward: 30 },
    { id: 'resign',      name: '引き際',       text: '投了する（称号のみ。序盤の投了で点を稼げないよう報酬なし）', reward: 0 },
  ];

  // 戦場イベント（ランダム戦では 40% で 1 つ。キャンペーンは面ごとに指定）
  IK.EVENTS = {
    none:      { name: 'なし',   text: '' },
    fog:       { name: '濃霧',   text: '全部隊の視界が1減る' },
    storm:     { name: '嵐',     text: '飛行部隊は命中-20%・移動-1' },
    reinforce: { name: '増援',   text: '3ターン目に敵の増援が来る' },
    night:     { name: '夜間',   text: '全部隊の視界が2減る（最低1）。森に潜む部隊はさらに見つけにくい' },
  };
  IK.FOREST_REVEAL = 2;   // 森にいる地上部隊は、味方の部隊がこの距離以内に来るか、撃ったあとでないと見えない
  IK.EVENT_CHANCE = 0.4; IK.STORM_ACC = 0.8;

  // 初期の手持ち（連合）と出撃の初期編成
  IK.blueTypes = () => Object.keys(IK.UNITS).filter(t => IK.UNITS[t].side === 'blue' && !IK.UNITS[t].noDeck);   // 編成・解禁の対象（輸送隊などは除く）
  IK.START_OWNED = ['inf', 'scout', 'tank', 'art'];
  IK.START_DECK = ['inf', 'inf', 'tank', 'art', 'scout'];

  // ---- 強化（部隊の種類ごと）。costs は 1 段ごとの必要ポイント
  IK.ACC_MAX = 0.98;
  IK.UPG = {
    hp:  { name: 'HP',   step: 4,    costs: [1, 1, 2, 2, 3] },
    atk: { name: '攻撃', step: 0.08, costs: [1, 2, 2, 3, 4] },
    acc: { name: '命中', step: 0.05, costs: [1, 2, 2, 3, 4] },   // 命中率 +5 ポイント／段（上限 ACC_MAX）
    ammo:{ name: '弾数', step: 1,    costs: [1, 2, 3, 4] },   // 最大弾数 +1／段（弾薬を使う部隊だけ）
    mov: { name: '移動', step: 1,    costs: [6, 12] },
    vis: { name: '索敵', step: 1,    costs: [5, 10] },
  };
  // 強化した部隊の出撃コスト加算: floor((hp+atk+acc)/5) + mov + vis
  // その強化項目が部隊に意味を持つか（弾数は弾薬を使う部隊だけ）
  IK.upgApplies = (t, k) => k !== 'ammo' || IK.UNITS[t].ammo < 99;
  IK.upgCost = function (u) { u = u || {}; return Math.floor(((u.hp || 0) + (u.atk || 0) + (u.acc || 0)) / 5) + (u.mov || 0) + (u.vis || 0); };

  // ---- 成長の価格（戦勝点）
  IK.POINT_SCALE = 0.5;   // 1戦で得る戦勝点の全体倍率。全部そろえるのに必要な勝利数（寿命）を決める。tools/econ.py で収支を確認
  IK.META = {
    slotsStart: 5, slotsMax: 10, slotCosts: [20, 30, 45, 60, 80],
    capStart: 14, capMax: 50, capStep: 4, capCosts: [10, 14, 18, 22, 26, 30, 34, 38, 42],
    unlock: { mech: 8, aa: 8, supply: 12, drone: 12, heli: 16, mlrs: 20, atinf: 10, sniper: 14,
      sniperE: 60, atinfE: 50, infE: 40, scoutE: 40, mechE: 50, aaE: 55, tankE: 80, artE: 80, mlrsE: 90, heliE: 100 },   // 上位（元の兵科の解禁が前提）
    sameKindMax: 99, // 同種の部隊の出撃数の上限（99=制限なし）
  };

  // ---- ミッション
  // base 勝利の基本点 / turns ターン制限（防衛は耐える数）/ enemyMul 敵予算の倍率
  IK.MISSIONS = {
    capture:   { name: '占領',     base: 10, turns: 16, enemyMul: 1.12, text: '指定の砦をすべて確保する' },
    annihilate:{ name: '殲滅',     base: 10, turns: 16, enemyMul: 1.02, text: '敵部隊を全滅させる' },
    flagship:  { name: '旗艦撃破', base: 12, turns: 16, enemyMul: 1.15, text: '敵の旗艦を倒す' },
    defense:   { name: '防衛',     base: 14, turns: 10, enemyMul: 1.25, hold: true, text: 'ターン終了まで本陣を守り切る' },
    escort:    { name: '護衛',     base: 12, turns: 16, enemyMul: 0.95,  text: '輸送隊を敵陣側の出口（金色のマス）まで送り届ける。輸送隊が倒れたら負け' },
    escape:    { name: '脱出',     base: 14, turns: 14, enemyMul: 0.75, text: '部隊の半数以上を、敵陣側の出口（金色のマス）から脱出させる。出口に着いてターンを終えた部隊が脱出する' },
    holdout:   { name: '拠点防衛', base: 14, turns: 10, enemyMul: 1.15, hold: true, text: '最初は自軍の拠点（砦）を、ターン終了まで半数以上守る。全部奪われたら負け' },
    raid:      { name: '強襲',     base: 12, turns: 12, enemyMul: 1.05, text: '敵の司令部（赤いマス）を占領する。地上部隊がそのマスでターンを終えれば勝ち' },
  };
  // enemy 敵予算（自軍コスト比）/ boss ボスが出る / mult 戦勝点倍率 / ai AIの強さ(0〜2)
  IK.DIFF = {
    easy:    { name: '易',   enemy: 0.7, boss: 0, mult: 0.5, ai: 0, elite: 0, text: 'こちら有利' },
    normal:  { name: '普通', enemy: 1.0, boss: 0, mult: 1.0, ai: 1, elite: 0, text: '公平' },
    hard:    { name: '難',   enemy: 1.1, boss: 1, mult: 1.5, ai: 2, elite: 0.3, defMul: 1.2, text: '不利・ボスが出る' },
    extreme: { name: '極',   enemy: 1.35, boss: 2, mult: 2.0, ai: 2, elite: 1, defMul: 1.25, text: '大幅に不利・強化ボス' },
  };
  // 日替わりチャレンジ: 日付でシード・ミッション・イベント・編成が決まる（全員同じ。強化なし）。報酬は 1 日 1 回
  IK.DAILY = { base: 6, streakStep: 2, streakMax: 5, cap: 16, maxUnits: 6 };
  // 連戦モード: 戦闘を勝ち進む。部隊は消耗したまま次へ。戦闘のあとに報酬を 3 択で選ぶ。負けるか、あきらめると終了し、勝った数に応じた戦勝点が入る
  IK.RUN = { heal: 0.4, maxStage: 30, diffs: ['easy', 'normal', 'normal', 'hard', 'hard', 'extreme'], ptsA: 4, ptsB: 0.6,
    rewards: { heal: '全軍修理', recruit: '増援', hp: '訓練', atk: '兵器改良', acc: '照準調整', revive: '復員' } };
  IK.DMG_SCALE = 1.0;      // 全ダメージの倍率（HP を2倍にして表示の刻みを細かくした。1戦の長さの調整に使う）
  IK.STAGE_ENEMY_MUL = 0.85;   // キャンペーンの敵の数の倍率（シミュで調整）
  IK.POWER_UPG = 0.15;     // 強化の「戦力値」への換算率。出撃コストは強化で変わらず、敵の量だけが（強化コスト×この値）の分だけ増える
  IK.ENEMY_SCALE = 1.5;   // 敵予算の全体倍率（シミュで調整）
  IK.BOSS_HP_EXTREME = 1.25;
  // 敵編成の傾向（種類ごとの重み）
  IK.TENDENCY = [
    { name: '均衡',     w: {} },
    { name: '砲兵多め', w: { ballista: 3, mage: 3, skel: 0.7 } },
    { name: '航空特化', w: { wyvern: 3, griffon: 3, dragon: 2, skel: 0.5, guard: 0.3 } },
    { name: '物量',     w: { skel: 4, ranger: 1.5, guard: 0.5, golem: 0.2, dragon: 0.2 } },
    { name: '重装',     w: { guard: 3, golem: 3, knight: 2, skel: 0.7, wyvern: 0.4 } },
    { name: '機動',     w: { wolf: 3, knight: 2, griffon: 2, wyvern: 2, guard: 0.3, golem: 0.2, ballista: 0.5 } },
    { name: '攻城',     w: { catapult: 3, ballista: 2.5, mage: 2, golem: 1.5, skel: 0.7, wyvern: 0.5 } },
  ];

  IK.HQ_RESUPPLY = 1;     // 本陣の何マス以内で補給
  IK.FOG = true; IK.MOUNTAIN_VIS = 1;
  IK.CITY_HEAL = 4; IK.MP_REGEN = 1;
  IK.RED_AMMO_REGEN = 1;  // 敵は補給拠点を持たないので、弾薬を毎ターンこの分だけ回復（魔力は MP_REGEN）
})(globalThis);
