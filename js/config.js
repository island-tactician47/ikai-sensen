// データと調整値。ユニットの差はここだけで表す。名前空間は IK。
(function (G) {
  const IK = G.IK = G.IK || {};
  IK.W = 9; IK.H = 11; IK.ZOC = true; IK.AIR_EVADE = 0.15;
  // マップの広さ。w×h は六角マスの列×行、enemy は敵の量の倍率、turns はターン数の倍率、pts は戦勝点（基本点）の倍率、groups は敵の塊の数（0=すべて最初から動く）
  IK.FUEL_MUL = 1.6;   // 燃料の最大値の倍率（広さに関係なく固定。旧・中マップの値）
  IK.SIZES = {
    S: { name: '小', w: 9,  h: 11, enemy: 1,   turns: 1,   pts: 1,   groups: 0, text: '従来の広さ（9×11）' },
    M: { name: '中', w: 15, h: 18, enemy: 1.15, turns: 1.5, pts: 1.6, groups: 3, maxEnemy: 42, text: '約2.7倍（15×18）。敵は塊に分かれて待ち構える' },
    L: { name: '大', w: 22, h: 26, enemy: 1.1, turns: 2.4, pts: 2.4, groups: 4, maxEnemy: 70, text: '約5.8倍（22×26）。機動力の高い部隊が活きる' },
    XL: { name: '極大', w: 30, h: 36, enemy: 1.1, turns: 3.6, pts: 4, groups: 7, maxEnemy: 120, text: '約10.9倍（30×36）。長い戦い。大マップで一定回数勝つと解禁' },
  };
  IK.WAKE_DIST = 6;   // 敵の塊は、自軍がこの距離まで近づく（または攻撃を受ける）と動き出す   // 支配圏: 視界内の敵に隣り合うマスに入ると移動が止まる
IK.VERSION = '0.9';   // 戦闘セーブの版（射程・視界の変更でログの再生が合わなくなるとき上げる）

  IK.TERRAIN = {
    plain:    { name: '平地', cost: 1, def: 0,   color: '#a3b07c' },
    forest:   { name: '森',   cost: 2, def: 0.2, color: '#4d7a55' },
    mountain: { name: '山',   cost: 3, def: 0.3, color: '#847b72', noTank: true },
    water:    { name: '水',   cost: 99, def: 0,  color: '#4a82b4' },
    city:     { name: '都市', cost: 1, def: 0.2, color: '#cfc7b3' }, // 補給・回復
    bridge:   { name: '橋',   cost: 1, def: 0,   color: '#a67f52' }, // 川・池を渡れる所（ランダムマップに数か所）
    fort:     { name: '砦',   cost: 1, def: 0.3, color: '#8c7457' }, // 補給・回復（占領ミッションの拠点）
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
    beamrifle:{ name: 'ビームライフル', rmin: 2, rmax: 3, atk: 7, acc: 0.80, pierce: 2, cost: 'ammo' },
    mechblade:{ name: 'ブレード', rmin: 1, rmax: 1, atk: 9, acc: 0.90, pierce: 1, recoil: 0.12, melee: true },
    shouldermsl:{ name: '肩ミサイル', rmin: 2, rmax: 4, atk: 10, acc: 0.75, pierce: 3, cost: 'ammo' },
    rifle:    { name: '小銃',     rmin: 2, rmax: 3, atk: 4, acc: 0.70, pierce: 0 },
    cannon:   { name: '戦車砲',   rmin: 2, rmax: 3, atk: 8, acc: 0.75, pierce: 3, cost: 'ammo' },
    mg:       { name: '機銃',     rmin: 1, rmax: 1, atk: 3, acc: 0.90, pierce: 0 },
    howitzer: { name: '榴弾砲', spot: true,   rmin: 2, rmax: 5, atk: 9, acc: 0.65, pierce: 4, cost: 'ammo', moveFire: false },
    sniperrifle:{ name: '狙撃銃', spot: true, rmin: 3, rmax: 5, atk: 9, acc: 0.80, pierce: 2, cost: 'ammo', moveFire: false },
    atmissile:{ name: '対戦車ミサイル', rmin: 2, rmax: 3, atk: 9, acc: 0.75, pierce: 5, cost: 'ammo', vsFly: 0.3 },
    mortar:   { name: '迫撃砲', spot: true,   rmin: 2, rmax: 3, atk: 6, acc: 0.65, pierce: 1, cost: 'ammo', moveFire: false },
    smg:      { name: '短機関銃', rmin: 1, rmax: 2, atk: 4, acc: 0.80, pierce: 1 },
    knife:    { name: '格闘ナイフ', rmin: 1, rmax: 1, atk: 4, acc: 0.85, pierce: 0, recoil: 0.2, melee: true },
    bigcannon:{ name: '重戦車砲', rmin: 2, rmax: 3, atk: 11, acc: 0.75, pierce: 5, cost: 'ammo' },
    pistol:   { name: '拳銃',     rmin: 1, rmax: 1, atk: 2, acc: 0.60, pierce: 0 },
    rocket:   { name: 'ロケット', spot: true, rmin: 2, rmax: 3, atk: 6, acc: 0.70, pierce: 2, cost: 'ammo' },
    gun:      { name: '機関砲',   rmin: 1, rmax: 1, atk: 3, acc: 0.90, pierce: 0 },
    barrage:  { name: '多連装弾', spot: true, rmin: 2, rmax: 4, atk: 9, acc: 0.75, pierce: 3, cost: 'ammo', moveFire: false },
    aamsl:    { name: '対空ミサイル', spot: false, rmin: 3, rmax: 5, atk: 8, acc: 0.85, pierce: 3, cost: 'ammo', moveFire: false, vsFly: 2.0, airOnly: true, antiAir: true },   // 飛行だけに撃てる（地上には撃てない）。飛行に必中
    aagun:    { name: '対空砲',   rmin: 1, rmax: 3, atk: 6, acc: 0.80, pierce: 1, vsFly: 1.8, vsGround: 0.5, antiAir: true },   // antiAir: 飛行の回避を無視して必中（命中 100%）
    dronegun: { name: '小型銃',   rmin: 1, rmax: 1, atk: 2, acc: 0.60, pierce: 0 },
    // 王国軍
    bone:     { name: '骨剣',     rmin: 1, rmax: 1, atk: 4, acc: 0.80, pierce: 0, recoil: 0.25, melee: true },
    flagspear:{ name: '旗槍',     rmin: 1, rmax: 1, atk: 4, acc: 0.80, pierce: 0, recoil: 0.25, melee: true },
    sword:    { name: '長剣',     rmin: 1, rmax: 1, atk: 6, acc: 0.85, pierce: 0, recoil: 0.25, melee: true },
    bow:      { name: '騎射',     rmin: 2, rmax: 3, atk: 3, acc: 0.65, pierce: 1, cost: 'ammo' },
    shortbow: { name: '短弓',     rmin: 2, rmax: 3, atk: 2, acc: 0.65, pierce: 0 },
    fireball: { name: '火球',     rmin: 2, rmax: 3, atk: 7, acc: 0.80, pierce: 99, cost: 'mp' },
    staff:    { name: '杖打',     rmin: 1, rmax: 1, atk: 2, acc: 0.90, pierce: 0 },
    claw:     { name: '牙爪',     rmin: 1, rmax: 1, atk: 8, acc: 0.85, pierce: 1, recoil: 0.2, melee: true },
    breath:   { name: 'ブレス',   rmin: 2, rmax: 3, atk: 6, acc: 0.75, pierce: 1, cost: 'ammo' },
    axe:      { name: '戦斧',     rmin: 1, rmax: 1, atk: 5, acc: 0.80, pierce: 1, recoil: 0.25, melee: true },
    ballista: { name: '大弩', vsVeh: 1.3,     rmin: 2, rmax: 5, atk: 7, acc: 0.70, pierce: 3, cost: 'ammo', moveFire: false },
    stab:     { name: '暗殺刃',   rmin: 1, rmax: 1, atk: 7, acc: 0.90, pierce: 1, recoil: 0.35, melee: true },
    club:     { name: '巨人の棍棒', vsVeh: 1.3, rmin: 1, rmax: 1, atk: 8, acc: 0.80, pierce: 1, recoil: 0.15, melee: true },
    boulder:  { name: '投岩', vsVeh: 1.3,     rmin: 2, rmax: 3, atk: 5, acc: 0.60, pierce: 2, cost: 'ammo' },
    spiderbite:{ name: '毒牙',    rmin: 1, rmax: 1, atk: 5, acc: 0.85, pierce: 99, recoil: 0.15, melee: true },
    dagger:   { name: '短剣',     rmin: 1, rmax: 1, atk: 2, acc: 0.85, pierce: 0, recoil: 0.2, melee: true },
    fist:     { name: '巨拳',     rmin: 1, rmax: 1, atk: 6, acc: 0.80, pierce: 1, recoil: 0.1, melee: true },
    talon:    { name: '鉤爪',     rmin: 1, rmax: 1, atk: 4, acc: 0.85, pierce: 0, recoil: 0.2, melee: true },
    spit:     { name: '毒液',     rmin: 2, rmax: 3, atk: 3, acc: 0.70, pierce: 0 },
    lance:    { name: '騎槍',     rmin: 1, rmax: 1, atk: 6, acc: 0.85, pierce: 1, recoil: 0.2, melee: true },
    javelin:  { name: '投槍',     rmin: 2, rmax: 3, atk: 3, acc: 0.70, pierce: 0, cost: 'ammo' },
    greatsword:{ name: '大剣',    rmin: 1, rmax: 1, atk: 8, acc: 0.85, pierce: 1, recoil: 0.2, melee: true },
    fang:     { name: '牙',       rmin: 1, rmax: 1, atk: 5, acc: 0.85, pierce: 0, recoil: 0.2, melee: true },
    stone:    { name: '投石', vsVeh: 1.3,     rmin: 3, rmax: 5, atk: 8, acc: 0.60, pierce: 3, cost: 'ammo', moveFire: false },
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
    bonebreath:{ name: '屍竜の息', rmin: 2, rmax: 4, atk: 8, acc: 0.75, pierce: 99 },
    shadowbolt:{ name: '影の矢',   rmin: 2, rmax: 3, atk: 8, acc: 0.80, pierce: 99 },
    bossbeam: { name: '砲塔',       rmin: 1, rmax: 5, atk: 24, acc: 0.99, pierce: 3, beam: true },   // ボスの砲塔: 戦車砲 3 発分
    railbeam: { name: 'レールガン', rmin: 1, rmax: 5, atk: 32, acc: 0.99, pierce: 3, beam: true, antiAir: true },   // 戦車砲（攻撃 8・貫通 3）4 発分
    sorcbeam: { name: '魔導砲',     rmin: 1, rmax: 5, atk: 32, acc: 0.99, pierce: 3, beam: true },
    irongun:  { name: '鉄砲',     rmin: 2, rmax: 4, atk: 9, acc: 0.70, pierce: 4 },
    flak:     { name: '対空火',   rmin: 1, rmax: 2, atk: 4, acc: 0.80, pierce: 0 },
  };

  // 部隊。vis 視界（歩兵=3が基準、索敵用は4〜5。山の上は+1）
  // hp 体力 / mov 移動 / armor 装甲 / weapons 武器 / ammo 弾薬 / fuel 燃料 / mp 魔力（99=無制限）
  // beam チャージ武器 { len 直線のマス数, charge 溜めに要る（攻撃を受けない）ターン数, weapon 弾の武器 }（動いても溜まる。弾薬 1 発で 1 回。直線上の全部隊に当たる。山のマスで止まる（山の上の部隊には当たる）。engine.js のチャージ武器）
  // jam ジャミング（IK.JAM の範囲の敵は視界 -1、観測射撃の恩恵がなくなる）
  // fly 飛行 / noTank 山に入れない / noBridge 橋を渡れない（重量級） / heal 隣接の味方を毎ターン回復 healKinds 対象（なければ全員） / supplier 補給部隊（行動で隣の味方を1体選び、弾薬・燃料を満タン・HP+1/4）
  // cost 出撃コスト（敵は敵編成の予算計算に使う）/ kind 兵種 foot|veh|air|mon / front 配置の前寄り度(大きいほど前)
  // cells 占有マス（ボス。[0,0] が基準マス）/ weak 弱点マス（その位置が射程に入る攻撃は weakMul 倍）
  // boss 敵専用ボス / flagship 旗艦 / summon 毎ターン呼ぶ部隊 / ward 周囲2マスの味方の被ダメージ軽減 / phase2 HP半分で強化
  IK.UNITS = {
    // ---- 連合軍（プレイアブル）
    inf:   { side: 'blue', name: '歩兵',     kind: 'foot', vis: 3, hp: 20, mov: 3, armor: 0, ability: 'dig', weapons: ['bayonet', 'rifle'], ammo: 99, fuel: 99, cost: 1, front: 2 },
    mech:  { side: 'blue', name: '機械化歩兵', kind: 'veh',  vis: 3, hp: 24, mov: 5, armor: 2, ability: 'charge', weapons: ['gun', 'rifle'], ammo: 99, fuel: 14, cost: 2, front: 2, noTank: true },
    tank:  { side: 'blue', name: '戦車',     kind: 'veh',  vis: 2, hp: 28, mov: 4, armor: 4, ability: 'charge', weapons: ['cannon', 'mg'], ammo: 6,  fuel: 16, cost: 3, front: 3, noTank: true },
    art:   { side: 'blue', name: '自走砲',   kind: 'veh',  vis: 2, hp: 16,  mov: 2, armor: 1, ability: 'barrage', weapons: ['howitzer', 'pistol'], ammo: 5,  fuel: 12, cost: 3, front: 0, noTank: true },
    mlrs:  { side: 'blue', name: 'ロケット砲', kind: 'veh', vis: 2, hp: 16, mov: 2, armor: 1, ability: 'barrage', weapons: ['barrage', 'pistol'], ammo: 4, fuel: 12, cost: 3, front: 0, noTank: true },
    sam:   { side: 'blue', name: '対空ミサイル車', kind: 'veh', vis: 2, hp: 18, mov: 4, armor: 1, weapons: ['aamsl', 'mg'], ammo: 6, fuel: 14, cost: 3, front: 1, noTank: true },   // 主武器は飛行専用。車体の機銃（射程1）は地上にも撃てる
    aa:    { side: 'blue', name: '対空車',   kind: 'veh',  vis: 3, hp: 18,  mov: 4, armor: 2, weapons: ['aagun', 'mg'], ammo: 99, fuel: 14, cost: 2, front: 1, noTank: true },
    heli:  { side: 'blue', name: '攻撃ヘリ', kind: 'air',  vis: 3, hp: 20, mov: 5, armor: 2, ability: 'evade', weapons: ['rocket', 'gun'], ammo: 6,  fuel: 14, fly: true, cost: 2, front: 1 },
    scout: { side: 'blue', name: '偵察車',   kind: 'veh',  vis: 4, hp: 12,  mov: 6, armor: 1, spotter: true, weapons: ['mg'], ammo: 99, fuel: 14, cost: 1, front: 1, noTank: true },
    drone: { side: 'blue', name: 'ドローン', evade: 0.3, kind: 'air',  vis: 5, hp: 6,  mov: 7, armor: 0, spotter: true, ability: 'evade', weapons: ['dronegun'], ammo: 99, fuel: 10, fly: true, cost: 1, front: 1 },
    sniper:{ side: 'blue', name: '狙撃兵',   kind: 'foot', vis: 3, hp: 12, mov: 3, armor: 0, ability: 'focus', weapons: ['sniperrifle', 'pistol'], ammo: 6, fuel: 99, cost: 2, front: 0 },
    atinf: { side: 'blue', name: '対戦車兵', kind: 'foot', vis: 3, hp: 16, mov: 3, armor: 0, ability: 'dig', weapons: ['atmissile', 'pistol'], ammo: 4, fuel: 99, cost: 2, front: 2 },
    mortar:{ side: 'blue', name: '迫撃砲兵', kind: 'foot', vis: 2, hp: 12, mov: 2, armor: 0, ability: 'barrage', weapons: ['mortar', 'pistol'], ammo: 4, fuel: 99, cost: 1, front: 0 },
    mecha: { side: 'blue', name: '次世代人型ロボ', kind: 'foot', vis: 3, hp: 36, mov: 3, armor: 3, ability: 'jump', weapons: ['beamrifle', 'mechblade', 'shouldermsl'], ammo: 8, fuel: 99, cost: 12, front: 1, elite: 'tank', native: true },   // 上位だけの部隊（戦車の解禁が前提）。歩兵と同じ移動規則で山・森・都市・橋に入れる
    commando:{ side: 'blue', name: '特殊部隊', kind: 'foot', vis: 4, hp: 14, mov: 4, armor: 0, spotter: true, ability: 'focus', weapons: ['smg', 'knife'], ammo: 99, fuel: 99, cost: 2, front: 1 },
    heavy: { side: 'blue', name: '重戦車',   kind: 'veh',  vis: 2, hp: 40, mov: 3, armor: 7, ability: 'charge', weapons: ['bigcannon', 'mg'], ammo: 5, fuel: 14, cost: 5, front: 3, noTank: true, noBridge: true },
    rail:  { side: 'blue', name: 'レールガン車', kind: 'veh', vis: 2, hp: 18, mov: 2, armor: 1, weapons: ['mg'], ammo: 3, fuel: 12, cost: 4, front: 0, noTank: true, noBridge: true, beam: { len: 5, charge: 3, weapon: 'railbeam' } },
    bombard:{ side: 'blue', name: '大臼砲', kind: 'veh', vis: 2, hp: 18, mov: 2, armor: 1, weapons: ['pistol'], ammo: 3, fuel: 12, cost: 4, front: 0, noTank: true, burst: { charge: 3, rmin: 3, rmax: 5, weapon: 'bombard' } },   // 着弾点指定のチャージ武器（v0.16）: 溜めて撃つ・移動後は撃てない・中心と周囲 1 マスに当たる（味方も）
    ewar:  { side: 'blue', name: '電子戦車', kind: 'veh', vis: 3, hp: 16, mov: 4, armor: 1, weapons: ['mg'], ammo: 99, fuel: 14, cost: 2, front: 1, noTank: true, jam: true },
    convoy:  { side: 'blue', name: '輸送隊', kind: 'veh',  vis: 2, hp: 24,  mov: 3, armor: 2, weapons: [], ammo: 99, fuel: 99, convoy: true, noDeck: true, cost: 3, front: 1 },
    supply:  { side: 'blue', name: '補給部隊', kind: 'veh',  vis: 3, hp: 16,  mov: 4, armor: 1, weapons: ['pistol'], ammo: 99, fuel: 99, supplier: true, ability: 'decoy', cost: 2, front: 1 },
    survivor:{ side: 'blue', name: '孤立部隊', kind: 'foot', vis: 2, hp: 20, mov: 3, armor: 1, weapons: [], ammo: 99, fuel: 99, rescue: true, noDeck: true, cost: 3, front: 0 },   // 救出（v0.20、§9w）: 敵陣に取り残された味方。合流するまで動けず、敵からは見えない
    decoy:   { side: 'blue', name: 'デコイ', kind: 'veh', vis: 3, hp: 16, mov: 4, armor: 1, weapons: [], ammo: 99, fuel: 99, decoy: true, noDeck: true, cost: 3, front: 1 },   // 補給部隊が置く。性能は置いた補給部隊と同じ（HP・機動・視界・敵からの狙われやすさ）。銃はなく、自爆する
    // ---- 王国軍（敵）
    skel:  { side: 'red', name: '骸骨兵',   kind: 'foot', vis: 2, hp: 12,  mov: 3, armor: 0, weapons: ['bone'], ammo: 99, fuel: 99, cost: 1, front: 2 },
    guard: { side: 'red', name: '重装兵',   kind: 'foot', vis: 2, hp: 24, mov: 2, armor: 3, weapons: ['axe'], ammo: 99, fuel: 99, cost: 2, front: 3 },
    knight:{ side: 'red', name: '騎士',     kind: 'foot', vis: 3, hp: 22, mov: 4, armor: 1, weapons: ['sword', 'bow'], ammo: 3, fuel: 99, cost: 2, front: 2 },
    ranger:{ side: 'red', name: '斥候',     kind: 'foot', vis: 4, hp: 12,  mov: 5, armor: 0, weapons: ['shortbow'], ammo: 99, fuel: 99, cost: 1, front: 1 },
    mage:  { side: 'red', name: '魔導士',   kind: 'foot', vis: 3, hp: 14,  mov: 3, armor: 0, weapons: ['fireball', 'staff'], ammo: 99, fuel: 99, mp: 5, cost: 3, front: 0 },
    healer:{ side: 'red', name: '癒し手',   kind: 'foot', vis: 2, hp: 14,  mov: 3, armor: 0, weapons: ['staff'], ammo: 99, fuel: 99, heal: 6, cost: 2, front: 0 },
    wolf:  { side: 'red', name: '狼騎兵',   kind: 'mon',  vis: 3, hp: 18, mov: 7, armor: 0, weapons: ['fang'], ammo: 99, fuel: 99, cost: 2, front: 3 },
    catapult:{ side: 'red', name: '投石器', kind: 'mon',  vis: 2, hp: 18, mov: 2, armor: 1, weapons: ['stone', 'dagger'], ammo: 3, fuel: 99, cost: 4, front: 0 },
    banner:{ side: 'red', name: '旗手',     kind: 'foot', vis: 3, hp: 16, mov: 4, armor: 1, weapons: ['flagspear'], ammo: 99, fuel: 99, cost: 2, front: 1, rally: 0.2 },   // 鼓舞（v0.21、§9y）: 周囲 IK.RALLY_R マスの味方の通常攻撃・反撃 +rally（重ならない）
    assassin:{ side: 'red', name: '暗殺者', kind: 'foot', vis: 3, hp: 10, mov: 5, armor: 0, weapons: ['stab'], ammo: 99, fuel: 99, cost: 2, front: 3 },
    pyro:  { side: 'red', name: '爆裂魔導士', kind: 'foot', vis: 3, hp: 12, mov: 3, armor: 0, weapons: ['staff'], ammo: 3, fuel: 99, cost: 5, front: 0, burst: { charge: 3, rmin: 3, rmax: 4, weapon: 'blastbolt' } },   // 着弾点指定のチャージ武器（難・極のみ）
    sorcerer:{ side: 'red', name: '大魔導師', kind: 'foot', vis: 3, hp: 14, mov: 2, armor: 0, weapons: ['staff'], ammo: 3, fuel: 99, cost: 5, front: 0, beam: { len: 5, charge: 3, weapon: 'sorcbeam' } },
    illusionist:{ side: 'red', name: '幻術師', kind: 'foot', vis: 3, hp: 12, mov: 3, armor: 0, weapons: ['staff'], ammo: 99, fuel: 99, cost: 3, front: 1, jam: true },
    giant: { side: 'red', name: '巨人',     kind: 'mon',  vis: 2, hp: 34, mov: 3, armor: 2, weapons: ['club', 'boulder'], ammo: 2, fuel: 99, cost: 5, front: 3, noTank: true },
    spider:{ side: 'red', name: '大蜘蛛',   kind: 'mon',  vis: 3, hp: 16, mov: 5, armor: 1, weapons: ['spiderbite'], ammo: 99, fuel: 99, cost: 2, front: 3 },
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
             cells: [[0, 0], [1, 0], [0, 1]], weak: [0, 0], weakMul: 1.3, phase2: { mov: 1, atk: 1.25 } },
    colossus:{ side: 'red', name: '巨像', kind: 'mon',  vis: 3, hp: 88, mov: 1, armor: 6, weapons: ['stomp'], ammo: 99, fuel: 99, cost: 14, front: 3, boss: true, flagship: true, noTank: true,
             cells: [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]], weak: [0, 0], weakMul: 1.3 },
  };

  // ヒュドラ・浮遊城（ボス）。heads: 首の数（攻撃力 × 残りの首/首の数。HP が 25% 減るごとに 1 本切れ、2 ターンごとに 1 本再生）
  IK.UNITS.hydra = { side: 'red', name: 'ヒュドラ', kind: 'mon', vis: 3, hp: 76, mov: 3, armor: 2, weapons: ['hydrabite', 'venom'], ammo: 99, fuel: 99, cost: 11, front: 3, boss: true, flagship: true, noTank: true,
    cells: [[0, 0], [1, 0], [-1, 0], [0, -1]], weak: [0, 0], weakMul: 1.3, heads: 3, regen: 4 };
  IK.UNITS.floater = { side: 'red', name: '浮遊城', evade: 0.05, kind: 'air', vis: 4, hp: 96, mov: 0, armor: 4, weapons: ['castlegun', 'flak'], ammo: 99, fuel: 99, fly: true, cost: 13, front: 0, boss: true, flagship: true,
    cells: [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]], weak: [0, 0], weakMul: 1.3, summon: 'wyvern', summonMax: 3, summonEvery: 2,
    turrets: [{ cell: [1, 0], len: 5, charge: 3, weapon: 'bossbeam' }, { cell: [-1, 0], len: 5, charge: 3, weapon: 'bossbeam' }] };

  // ボス討伐戦でだけ出るボス（huntOnly。旗艦撃破や敵のボス枠には出ない）
  IK.UNITS.bonedrake = { side: 'red', name: '屍竜', kind: 'air', vis: 4, hp: 72, mov: 5, armor: 3, weapons: ['elderclaw', 'bonebreath'], ammo: 99, fuel: 99, fly: true, cost: 13, front: 2, boss: true, flagship: true, huntOnly: true,
    cells: [[0, 0], [1, 0], [0, 1]], weak: [0, 0], weakMul: 1.3, summon: 'skel', summonMax: 4, summonEvery: 3, phase2: { mov: 1, atk: 1.25 } };
  IK.UNITS.shadowqueen = { side: 'red', name: '影の女王', kind: 'foot', vis: 5, hp: 54, mov: 4, armor: 1, weapons: ['shadowbolt', 'touch'], ammo: 99, fuel: 99, cost: 10, front: 0, boss: true, flagship: true, huntOnly: true,
    summon: 'wolf', summonMax: 4, ward: 0.4 };
  IK.UNITS.ironfiend = { side: 'red', name: '鉄魔神', kind: 'mon', vis: 3, hp: 104, mov: 1, armor: 8, weapons: ['stomp', 'irongun'], ammo: 99, fuel: 99, cost: 15, front: 3, boss: true, flagship: true, huntOnly: true, noTank: true,
    cells: [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]], weak: [0, 0], weakMul: 1.3, phase2: { mov: 1, atk: 1.3 },
    turrets: [{ cell: [0, 1], len: 5, charge: 3, weapon: 'bossbeam' }, { cell: [0, -1], len: 5, charge: 3, weapon: 'bossbeam' }] };

  // ---- 新ボス（キャンペーン専用 campOnly。ランダム戦のボス候補には入れない）
  IK.UNITS.siegetower = { side: 'red', name: '攻城塔', kind: 'mon', vis: 3, hp: 90, mov: 1, armor: 5, weapons: ['castlegun', 'flak'], ammo: 99, fuel: 99, cost: 13, front: 0, boss: true, flagship: true, campOnly: true, noTank: true,
    cells: [[0, 0], [1, 0], [0, 1], [1, -1]], weak: [0, 0], weakMul: 1.3, summon: 'guard', summonMax: 3, summonEvery: 3,
    turrets: [{ cell: [1, 0], len: 5, charge: 3, weapon: 'bossbeam' }, { cell: [0, 1], len: 5, charge: 3, weapon: 'bossbeam' }] };
  IK.UNITS.phoenix = { side: 'red', name: '不死鳥', kind: 'air', vis: 4, hp: 64, mov: 6, armor: 2, weapons: ['elderclaw', 'elderbreath'], ammo: 99, fuel: 99, fly: true, cost: 12, front: 2, boss: true, flagship: true, campOnly: true,
    cells: [[0, 0], [1, 0], [0, 1]], weak: [0, 0], weakMul: 1.3, phase2: { mov: 1, atk: 1.4 } };
  IK.UNITS.behemoth = { side: 'red', name: '巨獣', kind: 'mon', vis: 3, hp: 104, mov: 3, armor: 3, weapons: ['stomp'], ammo: 99, fuel: 99, cost: 14, front: 3, boss: true, flagship: true, campOnly: true, noTank: true,
    cells: [[0, 0], [1, 0], [0, 1], [-1, 1]], weak: [0, 0], weakMul: 1.3, phase2: { mov: 1, atk: 1.3 } };
  IK.UNITS.archmage = { side: 'red', name: '大賢者', kind: 'foot', vis: 5, hp: 52, mov: 3, armor: 1, weapons: ['deathbolt', 'touch'], ammo: 99, fuel: 99, cost: 11, front: 0, boss: true, flagship: true, campOnly: true,
    summon: 'mage', summonMax: 3, summonEvery: 3, ward: 0.3 };

  // ---- 上位ユニット（各兵科の最大強化を上回る攻撃と防御）。元の部隊から生成する。
  // HP +ELITE_HP（最大強化は +20）／装甲 +2／武器は攻撃 ×ELITE_ATK（最大強化は ×1.4）・命中 +5pt・貫通 +1／弾薬・魔力 +2／回復量 ×1.5／出撃コスト 連合 ×2・王国 ×2+1（v0.16.2: 連合の上位は下級を並べるより弱かったので +1 をやめた。王国は難・極の敵の編成の抽選が変わるので据え置き）
  // 連合軍は 8 兵科（歩兵・機械化・戦車・自走砲・ロケット砲・対空・ヘリ・偵察）、王国軍は全 11 種（v0.9 の大魔導師を足して 12 種）。id は 元のid + 'E'
  IK.ELITE_HP = 24; IK.ELITE_ATK = 1.6;
  IK.ELITE_BASES = ['inf', 'mech', 'tank', 'art', 'mlrs', 'aa', 'heli', 'scout', 'skel', 'guard', 'knight', 'ranger', 'mage', 'healer', 'ballista', 'golem', 'wyvern', 'griffon', 'dragon', 'sniper', 'atinf', 'rail', 'ewar', 'sam', 'wolf', 'catapult', 'mortar', 'commando', 'heavy', 'assassin', 'giant', 'spider', 'sorcerer', 'illusionist', 'pyro', 'bombard'];   // 名前は「次世代」＋元の名前

  IK.ELITE_OF = {};   // 元の id → 上位の id
  IK.ELITE_BASES.forEach(b => {
    const base = IK.UNITS[b], id = b + 'E', ws = base.weapons.map(w => {
      const W = IK.WEAPONS[w], wid = w + 'E';
      if (!IK.WEAPONS[wid]) IK.WEAPONS[wid] = Object.assign({}, W, { name: W.name + '改', atk: Math.round(W.atk * IK.ELITE_ATK), acc: Math.min(0.95, Math.round((W.acc + 0.05) * 100) / 100), pierce: W.pierce >= 99 ? 99 : W.pierce + 1 });
      return wid;
    });
    IK.UNITS[id] = Object.assign({}, base, { name: '次世代' + base.name, elite: b, hp: base.hp + IK.ELITE_HP, armor: base.armor + 2, weapons: ws, cost: base.cost * 2 + (base.side === 'blue' ? 0 : 1),
      ammo: base.ammo < 99 ? base.ammo + 2 : base.ammo });
    if (base.fly) IK.UNITS[id].evade = Math.round(((base.evade !== undefined ? base.evade : IK.AIR_EVADE) + 0.05) * 100) / 100;   // 上位の飛行部隊は、元の回避 +5%
    if (base.beam) IK.UNITS[id].beam = Object.assign({}, base.beam, { len: base.beam.len + 1 });   // チャージ武器の上位は、射程が 1 マス長い（溜めの長さは元と同じ。HP と装甲は一般の上位と同じ）。次世代レールガン車だけは下で上書きする
    if (base.jam && base.side === 'blue') { IK.UNITS[id].jam = 3; IK.UNITS[id].hate = 1.8; }   // 連合の電子戦車の上位は、ジャミングが 1 マス広く、敵に優先して狙われる（王国の次世代幻術師は元のまま）
    if (base.mp) IK.UNITS[id].mp = base.mp + 2;
    if (base.heal) IK.UNITS[id].heal = Math.round(base.heal * 1.5);
    IK.ELITE_OF[b] = id;
  });
  // 次世代レールガン車（v0.15.14）: 射程は元と同じ 5・溜め 2 ターン・次世代戦車砲（戦車砲改）4 発分。出撃コストは 2 倍+1（13）ではなく 16（王国の次世代大魔導師は射程 6・溜め 3 のまま）
  IK.WEAPONS.railbeamE = Object.assign({}, IK.WEAPONS.railbeam, { name: 'レールガン改', atk: IK.WEAPONS.cannonE.atk * 4, pierce: IK.WEAPONS.cannonE.pierce, eq: '次世代戦車砲4発分' });
  IK.UNITS.railE.beam = { len: IK.UNITS.rail.beam.len, charge: 2, weapon: 'railbeamE' };
  IK.UNITS.railE.cost = 16;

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
    ford: { name: '中州の渡し', text: '二本の川に挟まれた中州。橋を押さえた側が有利', rows: [
      '.f.....f.',
      '..c...c..',
      '..F...F..',
      'wwbwwwbww',
      'ww.fFf.ww',
      'wwbwwwbww',
      '.f.....f.',
      '..c...c..',
      '.f.....f.',
      '....f....',
      '....H....'] },
    pass: { name: '隘路', text: '山脈の細い道が唯一の通り道。戦車は通れない山に囲まれる', rows: [
      '..f.F.f..',
      '.f.....f.',
      'mm..c..mm',
      'mmm...mmm',
      'mmmf.fmmm',
      'mm..F..mm',
      'mmm...mmm',
      'm..f.f..m',
      '.f.....f.',
      '....F....',
      '....H....'] },
    town: { name: '市街戦', text: '建物が並ぶ街。街は補給・回復の拠点で、奪い合いになる', rows: [
      'cc..c..cc',
      '.c..F..c.',
      '..cc.cc..',
      'c.c...c.c',
      '..F.c.F..',
      'cc.....cc',
      '..c.c.c..',
      '.c.....c.',
      '..cc.cc..',
      '.c.....c.',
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
      enemies: ['skel', 'skel', 'skel', 'healer', 'ranger', 'knight', 'knight', 'knight'], waves: [], reward: { points: 20, unlock: 'mlrs' } },
    { id: 'c8', name: '竜と巨像', story: '異界の門の最奥。古竜と巨像を倒し、この世界の戦いを終わらせろ。', mission: 'flagship', diff: 'extreme', map: 'gate', seed: 108, event: 'reinforce', cap: 24, slots: 8, flag: 'elder', boss: 'colossus',
      enemies: ['knight', 'mage', 'healer', 'guard', 'dragon'], waves: [], reward: { points: 40 } },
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
    { id: 'boss_all',    name: '全ボスの討伐者', text: 'すべての種類のボスを倒す', reward: 20 },
    { id: 'defender',    name: '鉄壁',         text: '防衛ミッションに勝利する', reward: 4 },
    { id: 'all_missions',name: '八つの戦場',   text: 'ボス討伐を除く8種類のミッションすべてで勝利する', reward: 8 },
    { id: 'extreme_win', name: '極みの戦士',   text: '難易度「極」で勝利する', reward: 15 },
    { id: 'collector',   name: '全部隊解禁',   text: '連合軍の全部隊（上位を除く）を解禁する', reward: 10 },
    { id: 'elite_first', name: '精鋭の証',     text: '上位部隊を初めて解禁する', reward: 5 },
    { id: 'elite_all',   name: '精鋭の軍団',   text: '連合軍の上位部隊をすべて解禁する', reward: 20 },
    { id: 'maxed',       name: '練磨',         text: '1つの部隊の強化をすべて最大にする', reward: 10 },
    { id: 'full_deck',   name: '大編成',       text: '出撃枠を10、コスト上限を50にする', reward: 10 },
    { id: 'camp_clear',  name: '異界の英雄',   text: 'キャンペーンの最初の12面（手書きの面）をクリアする', reward: 30 },
    { id: 'resign',      name: '引き際',       text: '投了する（称号のみ。序盤の投了で点を稼げないよう報酬なし）', reward: 0 },
  ];

  // 戦場イベント（ランダム戦では 40% で 1 つ。キャンペーンは面ごとに指定）
  IK.EVENTS = {
    none:      { name: 'なし',   text: '' },
    fog:       { name: '濃霧',   text: '全部隊の視界が1減る' },
    storm:     { name: '嵐',     text: '飛行部隊は命中-20%・移動-1' },
    reinforce: { name: '増援',   text: '3ターン目に敵の増援が来る' },
    rain:      { name: '豪雨',   text: '地上部隊は移動-1。全部隊の命中-10%' },
    supply:    { name: '補給投下', text: '中盤に、両軍の全部隊の弾薬・燃料・魔力が満タンになる' },
    airraid:   { name: '空襲',   text: '3ターン目に敵の飛行部隊が飛来する' },
    collapse:  { name: '橋の崩落', text: '中盤に、橋が1本崩れて渡れなくなる（橋のない地図では豪雨になる）' },
    night:     { name: '夜間',   text: '全部隊の視界が2減る（最低1）。森に潜む部隊はさらに見つけにくい' },
  };
  // 縛り（任意のハンデ）。効くものだけ戦勝点が増える（1 つにつき +HC_BONUS）。キャンペーン・日替わり・連戦には付かない
  IK.HANDICAPS = {
    ammo:  { name: '弾薬半分', text: '自軍の弾薬を半分にする（弾薬を使う部隊がいる編成のときだけ有効）' },
    turns: { name: '短期決戦', text: 'ターン数を25%減らす（最低4）。防衛・拠点防衛では効かない（守り切るターンが減って有利になるため）' },
    vis:   { name: '視界不良', text: '自軍の全部隊の視界を1減らす（最低1）' },
  };
  IK.HC_BONUS = 0.2;
  // 指揮官（出撃前に 1 人選ぶ。自軍全体に効く常時の効果。戦勝点で解禁。日替わり・連戦には付かない）
  IK.COMMANDERS = {
    tactician: { name: '戦術家',     price: 10, text: '全部隊の命中 +5ポイント',                 acc: 0.05 },
    vanguard:  { name: '突撃指揮官', price: 18, text: '地上部隊の移動 +1',                       mov: 1 },
    guardian:  { name: '守備指揮官', price: 14, text: '全部隊の被ダメージ -10%',                  take: 0.9 },
    scoutcmd:  { name: '偵察指揮官', price: 14, text: '全部隊の視界 +1',                          vis: 1 },
  };
  // 部隊の特殊能力。kind 'att' は次の攻撃（このターンのうち）に効き、'def' は次の自分のターンまで効く。uses: 1戦での回数 / cd: 再使用までの自分のターン数 / ends: 使うと行動済みになる
  IK.ABILITIES = {
    dig:     { name: '塹壕',     text: '次のターンまで、装甲+3・被ダメージ-20%（行動済みになる）',        kind: 'def', buf: { armor: 3, take: 0.8 }, uses: 99, cd: 2, ends: true },
    charge:  { name: '突撃',     text: 'このターンの攻撃のダメージ ×1.4（1戦に2回）',                    kind: 'att', buf: { atk: 1.4 }, uses: 2, cd: 0 },
    barrage: { name: '一斉射',   text: 'このターンの攻撃のダメージ ×1.5・命中+5（1戦に1回）',            kind: 'att', buf: { atk: 1.5, acc: 0.05 }, uses: 1, cd: 0 },
    evade:   { name: '回避機動', text: '次のターンまで、敵の命中 -30%（行動済みになる。1戦に3回）',      kind: 'def', buf: { evade: 0.3 }, uses: 3, cd: 2, ends: true },
    decoy:   { name: 'デコイ設置', text: '移動できるマスに、自分と同じ性能のデコイを 1 つ置く（1 戦に 1 回・移動する前に使い、使うと行動済み）。デコイは銃を持たず、自爆すると周囲 1 マスの敵味方すべてに戦車砲 2.5 発分（命中 99%）', kind: 'decoy', uses: 1, cd: 0 },
    jump:    { name: 'ブースト跳躍', text: '2マス先へ跳ぶ（敵の支配圏を無視して着地できる。移動の代わり・1戦に2回。跳んだあとも撃てる）', kind: 'jump', uses: 2, cd: 0 },
    focus:   { name: '照準',     text: 'このターンの攻撃の命中+25・ダメージ ×1.15（1戦に2回）',          kind: 'att', buf: { acc: 0.25, atk: 1.15 }, uses: 2, cd: 0 },
  };
  IK.FOREST_REVEAL = 2;   // 森にいる地上部隊は、味方の部隊がこの距離以内に来るか、撃ったあとでないと見えない
  IK.EVENT_CHANCE = 0.4; IK.EVENT_CHANCE2 = 0.2; IK.STORM_ACC = 0.8; IK.RAIN_ACC = 0.9;   // EVENT_CHANCE2: 新しいイベント（豪雨・補給投下・空襲・崩落）の追加の確率（従来の seed の旧イベントは変わらない）

  // 初期の手持ち（連合）と出撃の初期編成
  IK.missionsFor = (diff, all) => Object.keys(IK.MISSIONS).filter(m => (all || !IK.MISSIONS[m].extra) && (!IK.MISSIONS[m].minBoss || (IK.DIFF[diff] && IK.DIFF[diff].boss >= IK.MISSIONS[m].minBoss)));   // 難易度で出せるミッション（ボス討伐は難以上）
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
  };
  // 索敵（視界）の強化は v0.8 で廃止した（戦車・自走砲などの視界を固定して、観測役の価値を守るため）。旧セーブの投資分は VIS_REFUND で戦勝点に返す（meta.js）
  IK.VIS_REFUND = [0, 5, 15];   // 旧・索敵強化 n 段にかけた合計（1 段 5 点、2 段 +10 点）
  // 強化した部隊の出撃コスト加算: floor((hp+atk+acc)/5) + mov
  // その強化項目が部隊に意味を持つか（弾数は弾薬を使う部隊だけ）
  IK.upgApplies = (t, k) => (k !== 'ammo' || IK.UNITS[t].ammo < 99) && !((IK.UNITS[t].beam || IK.UNITS[t].burst) && k === 'acc');   // チャージ武器は命中が固定（99%）なので、命中の強化は効かない
  IK.WEAPONS.blastbolt = { name: '爆炎', rmin: 3, rmax: 4, atk: IK.WEAPONS.cannon.atk * 2.5, acc: 0.95, pierce: IK.WEAPONS.cannon.pierce, burst: true, splash: 0.6, eq: '戦車砲2.5発分' };   // 爆裂魔導士: 射程が短い分、威力は大臼砲より少し低い
  IK.WEAPONS.bombard = { name: '臼砲弾', rmin: 3, rmax: 5, atk: IK.WEAPONS.cannon.atk * 3, acc: 0.95, pierce: IK.WEAPONS.cannon.pierce, burst: true, splash: 0.6, eq: '戦車砲3発分' };   // 着弾点指定: 中心は満額、周囲 1 マスは splash 倍（戦車砲 3 発分）
  IK.WEAPONS.bombardE = Object.assign({}, IK.WEAPONS.bombard, { name: '臼砲弾改', atk: IK.WEAPONS.cannonE.atk * 3, pierce: IK.WEAPONS.cannonE.pierce, eq: '次世代戦車砲3発分' });   // 次世代大臼砲: 射程・溜めは元と同じ。弾は次世代戦車砲 3 発分（周囲 60%・命中 95% は同じ）
  IK.UNITS.bombardE.burst = Object.assign({}, IK.UNITS.bombard.burst, { weapon: 'bombardE' });
  IK.WEAPONS.blastboltE = Object.assign({}, IK.WEAPONS.blastbolt, { name: '爆炎改', atk: Math.round(IK.WEAPONS.blastbolt.atk * IK.ELITE_ATK), pierce: IK.WEAPONS.blastbolt.pierce + 1, eq: '次世代戦車砲2.5発分' });   // 次世代爆裂魔導士（極の敵）の弾
  IK.UNITS.pyroE.burst = Object.assign({}, IK.UNITS.pyro.burst, { weapon: 'blastboltE' });
  IK.WEAPONS.blast = { name: '自爆', rmin: 1, rmax: 1, atk: IK.WEAPONS.cannon.atk * 2.5, acc: 0.99, pierce: IK.WEAPONS.cannon.pierce, blast: true };   // デコイの自爆: 戦車砲 2.5 発分・命中 99%（回避は効かない）
  IK.JAM = { R: 2, VIS: 1 };   // ジャミング部隊の周囲 R マスの敵は視界 -VIS
  IK.upgCost = function (u) { u = u || {}; return Math.floor(((u.hp || 0) + (u.atk || 0) + (u.acc || 0)) / 5) + (u.mov || 0); };

  // ---- 成長の価格（戦勝点）
  IK.PAR_FRAC = 0.25;     // 基準ターン = 制限ターン × この値（最低 3）。これより早く勝つと、戦勝点が (ターン ÷ 基準) 倍に減る
  IK.CAMP_REPLAY = 0.5;   // クリア済みのキャンペーンの面を再び勝ったときの、戦勝点の倍率（初回の報酬は初回だけ。ここは毎回の勝利点）
  IK.QUICK_MIN = 0.25;    // 短期決着の倍率の下限
  IK.POINT_SCALE = 0.5;   // 1戦で得る戦勝点の全体倍率。全部そろえるのに必要な勝利数（寿命）を決める。tools/econ.py で収支を確認
  IK.META = {
    slotsStart: 5, slotsMax: 10, slotCosts: [20, 30, 45, 60, 80],
    capStart: 14, capMax: 50, capStep: 4, capCosts: [10, 14, 18, 22, 26, 30, 34, 38, 42],
    unlock: { mech: 8, aa: 8, sam: 18, samE: 65, supply: 12, drone: 12, heli: 16, mlrs: 20, atinf: 10, sniper: 14, mortar: 8, commando: 14, heavy: 30, rail: 40, bombard: 35, bombardE: 90, ewar: 25,
      mortarE: 50, commandoE: 60, heavyE: 120, railE: 100, ewarE: 60, mecha: 200, sniperE: 60, atinfE: 50, infE: 40, scoutE: 40, mechE: 50, aaE: 55, tankE: 80, artE: 80, mlrsE: 90, heliE: 100 },   // 上位（元の兵科の解禁が前提）
    xlNeed: 15, xlSlots: 6, xlCap: 30, xlPts: { easy: 1, normal: 3, hard: 5, extreme: 5 },   // 極大マップの解禁: 大マップの勝利で貯める（普通 3・難以上 5・易 1。15 点で解禁 ＝ 普通 5 勝か 難 3 勝）。極大のときだけ増援枠 +6・コスト +30
    sameKindMax: 99, // 同種の部隊の出撃数の上限（99=制限なし）
  };

  // ---- ミッション
  // base 勝利の基本点 / turns ターン制限（防衛は耐える数）/ enemyMul 敵予算の倍率
  IK.MISSIONS = {
    capture:   { name: '占領',     base: 10, turns: 16, enemyMul: 1.12, text: '指定の砦をすべて確保する' },
    annihilate:{ name: '殲滅',     base: 10, turns: 16, enemyMul: 1.02, text: '敵部隊を全滅させる' },
    flagship:  { name: '旗艦撃破', base: 12, turns: 16, enemyMul: 1.15, flag: true, text: '敵の旗艦を倒す' },
    hunt:      { name: 'ボス討伐', base: 18, turns: 18, enemyMul: 1.0, flag: true, minBoss: 1, text: '強力なボスを討伐する（難・極のみ。討伐専用のボスが出る）' },
    defense:   { name: '防衛',     base: 14, turns: 10, enemyMul: 1.25, hold: true, text: 'ターン終了まで本陣を守り切る' },
    escort:    { name: '護衛',     base: 12, turns: 16, enemyMul: 0.95,  text: '輸送隊を敵陣側の出口（金色のマス）まで送り届ける。輸送隊が倒れたら負け' },
    escape:    { name: '脱出',     base: 14, turns: 14, enemyMul: 0.85, text: '部隊の半数以上を、敵陣側の出口（金色のマス）から脱出させる。出口に着いてターンを終えた部隊が脱出する' },
    holdout:   { name: '拠点防衛', base: 14, turns: 10, enemyMul: 1.15, hold: true, text: '最初は自軍の拠点（砦）を、ターン終了まで半数以上守る。全部奪われたら負け' },
    raid:      { name: '強襲',     base: 12, turns: 12, enemyMul: 1.05, text: '敵の司令部（赤いマス）を占領する。地上部隊がそのマスでターンを終えれば勝ち' },
    // extra: 後から足したミッション。日替わり・連戦・追加のキャンペーンの割り当てと実績「八つの戦場」には入れない（既存の日付・連戦・面の中身を変えないため）。ホームでは選べ、ランダムにも出る
    rescue:    { name: '救出',     base: 14, turns: 16, enemyMul: 0.85, extra: true, text: '敵陣に取り残された孤立部隊（金の札「救」）の隣で地上部隊がターンを終えると合流する。合流したら本陣（周囲 1 マスも可）まで連れ帰る。孤立部隊が倒れたら負け' },
  };
  // enemy 敵予算（自軍コスト比）/ boss ボスが出る / mult 戦勝点倍率 / ai AIの強さ(0〜2)
  // 観測射撃: 味方の観測役（spotter）の視界に標的がいると、spot の武器（砲・狙撃銃・ロケット）の命中が上がる。命中の計算は E.accOf だけ
  IK.AIR_EVADE = 0.15;   // 飛行部隊の回避: 対空砲以外の攻撃の命中が (1 − 回避)倍になる（部隊ごとに evade で上書き。対空砲は必中）
  IK.SPOT_ACC = 0.15;
  // 相性（MATCHUP=1。0 で v0.7.5 と同じ）: 車両（kind 'veh'。輸送隊を除く）は森・都市・砦の遮蔽が 7 割になり、森では移動 +1。歩兵は車両の攻撃に対して遮蔽が 1.3 倍。vsVeh の武器（大弩・投石・投岩・巨人の棍棒）は車両に ×1.3
  IK.MATCHUP = 1; IK.COVER_VEH = 0.7; IK.COVER_FOOT = 1.3; IK.VEH_FOREST = 1;
  IK.COUNTER_MAX = 0.4;   // 対策を選ぶ割合の上限（選ぶ部隊のうち）
  IK.EB_FIXED = 0;   // 検査用: 0 以外にすると、敵の予算を編成のコストに依らず固定する
  IK.COUNTER = 1;   // 難・極の敵が、自軍の偏りに対策を混ぜる（0 で無効。検査で効果を測るため）
  IK.AI_SPEEDS = [1, 2, 4];   // 敵ターンの速さ（v0.18、§9t）。設定 settings.aiSpd。画面の待ち時間と演出だけを縮め、戦闘の結果は変わらない
  IK.DIFF = {
    easy:    { name: '易',   enemy: 0.7, boss: 0, mult: 0.5, ai: 0, elite: 0, text: 'こちら有利' },
    normal:  { name: '普通', enemy: 1.0, boss: 0, mult: 1.0, ai: 1, elite: 0, text: '公平' },
    hard:    { name: '難',   enemy: 1.1, boss: 1, mult: 1.5, ai: 2, elite: 0.3, counter: 1, defMul: 1.2, text: '不利・ボスが出る' },
    extreme: { name: '極',   enemy: 1.35, boss: 2, mult: 2.0, ai: 2, elite: 1, counter: 1, defMul: 1.25, text: '大幅に不利・強化ボス' },
  };
  // 日替わりチャレンジ: 日付でシード・ミッション・イベント・編成が決まる（全員同じ。強化なし）。報酬は 1 日 1 回
  IK.DAILY = { base: 6, streakStep: 2, streakMax: 5, cap: 16, maxUnits: 6 };
  // 連戦モード: 戦闘を勝ち進む。部隊は消耗したまま次へ。戦闘のあとに報酬を 3 択で選ぶ。負けるか、あきらめると終了し、勝った数に応じた戦勝点が入る
  IK.RUN = { heal: 0.4, maxStage: 30, diffs: ['easy', 'normal', 'normal', 'hard', 'hard', 'extreme'], ptsA: 4, ptsB: 0.6,
    rewards: { heal: '全軍修理', recruit: '増援', hp: '訓練', atk: '兵器改良', acc: '照準調整', revive: '復員' } };
  IK.RALLY_R = 2;   // 旗手の鼓舞（v0.21、§9y）が届く距離。新しく始めた戦闘だけ（s.opts.rally）
  IK.FLANK = { per: 0.15, max: 2 };   // 包囲（v0.19、§9u）: 標的の隣に攻撃側以外の味方（武器を持つ部隊）が 1 体いるごとに与えるダメージ +per、max 体まで。通常の攻撃と反撃だけ（直線・着弾点・砲塔・自爆は除く）。敵味方とも。null で無効
  IK.DMG_SCALE = 1.0;      // 全ダメージの倍率（HP を2倍にして表示の刻みを細かくした。1戦の長さの調整に使う）
  IK.STAGE_ENEMY_MUL = 0.85;   // キャンペーンの敵の数の倍率（シミュで調整）
  IK.POWER_UPG = 0.15;     // 強化の「戦力値」への換算率。出撃コストは強化で変わらず、敵の量だけが（強化コスト×この値）の分だけ増える
  IK.ENEMY_SCALE = 1.5;   // 敵予算の全体倍率（シミュで調整）
  IK.BOSS_HP_EXTREME = 1.25;
  IK.BOSS_HP = 1.15;   // ボスの HP の全体倍率（v0.15.12 で 1 → 1.15。極はこのうえに BOSS_HP_EXTREME がかかる。`dev.py tune BOSS_HP:1.3 hard` で測れる）
  // 敵編成の傾向（種類ごとの重み）
  // 敵の指揮官の個性（難・極の赤AIだけ。seed から決まる）。thr: 脅威を避ける強さ / retreat: 撤退する体力の割合 / dist: 目標へ寄る強さ / def: 地形防御を好む強さ / flank: 回り込み / ranged: 射程いっぱいから撃つ / prio: 砲兵・癒し手を優先
  IK.PERSONAS = [
    { id: 'charge',  name: '突撃型', text: '退かずにまっすぐ突っ込んでくる', thr: 0.35, retreat: 0.2,  dist: 1.35, def: 0.6, flank: 0, ranged: 0,    prio: 1 },
    { id: 'flank',   name: '包囲型', text: '味方と組んで敵の側面へ回り込む', thr: 1,    retreat: 0.4,  dist: 1,    def: 1,   flank: 0.4, ranged: 0,  prio: 1 },
    { id: 'turtle',  name: '守り型', text: '地形を取り、傷つくと早めに退く', thr: 1.5,  retreat: 0.55, dist: 0.8,  def: 2.2, flank: 0, ranged: 0,    prio: 1 },
    { id: 'sniper',  name: '狙撃型', text: '射程ぎりぎりから、砲兵や回復役を狙う', thr: 1.1, retreat: 0.4, dist: 1,    def: 1,   flank: 0, ranged: 0.25, prio: 1.35 },
  ];
  IK.TENDENCY = [
    { name: '均衡',     w: {} },
    { name: '砲兵多め', w: { ballista: 3, mage: 3, skel: 0.7 } },
    { name: '航空特化', w: { wyvern: 3, griffon: 3, dragon: 2, skel: 0.5, guard: 0.3 } },
    { name: '物量',     w: { banner: 2, skel: 4, ranger: 1.5, guard: 0.5, golem: 0.2, dragon: 0.2 } },
    { name: '重装',     w: { banner: 2, guard: 3, golem: 3, knight: 2, skel: 0.7, wyvern: 0.4 } },
    { name: '機動',     w: { wolf: 3, knight: 2, griffon: 2, wyvern: 2, guard: 0.3, golem: 0.2, ballista: 0.5 } },
    { name: '攻城',     w: { catapult: 3, ballista: 2.5, mage: 2, golem: 1.5, skel: 0.7, wyvern: 0.5 } },
    { name: '奇襲',     w: { assassin: 3, spider: 3, wolf: 2, ranger: 1.5, guard: 0.3, golem: 0.3 } },
    { name: '巨獣',     w: { giant: 3, golem: 2, spider: 2, skel: 0.7, wyvern: 0.5 } },
  ];

  IK.HQ_RESUPPLY = 1;     // 本陣の何マス以内で補給
  IK.FOG = true; IK.MOUNTAIN_VIS = 1;
  IK.CITY_HEAL = 4; IK.MP_REGEN = 1;
  IK.RED_AMMO_REGEN = 1;  // 敵は補給拠点を持たないので、弾薬を毎ターンこの分だけ回復（魔力は MP_REGEN）
  // ---- キャンペーンの追加面（c13〜c120。c1〜c12 は手書きで、並びも中身も変えない。読み込み時に固定の乱数で表を作り、全部の項目を書き込む。
  // 面の並びは配列の順で開くので、あとから足すときは必ず末尾に足す。ボスの種類も面に書き込むので、ボスを増やしても既存の面は変わらない）
  // 敵の量は、自軍の編成ではなく面ごとの固定の予算 eb（強化前提。強化すれば楽になる）。kappa の節点で、面が進むほど少しずつ強くなる
  // 面ごとの敵予算の補正（空のまま。面ごとの勝率は AI の編成の引きで大きく揺れるので、帯の kappa だけで調整する）
  IK.CAMP_ADJ = {};
  IK.CAMP_GEN = { first: 13, last: 120,
    knots: [[13, 0.74], [18, 0.74], [30, 0.91], [42, 0.91], [54, 1.02], [66, 1.42], [78, 1.74], [90, 1.89], [102, 1.89], [114, 2.15], [120, 2.15]],   // [面の番号, kappa]。12 面ごとの帯（13〜24 は普通、25〜96 は難、97〜120 は極）の中心。敵予算 eb ＝ min(cap, 枠×2.4) × kappa
    diffAt: i => i < 25 ? 'normal' : i < 97 ? 'hard' : 'extreme',
    reward: i => 4 + Math.floor((i - 13) / 107 * 8) };
  IK.campKappa = i => { const k = IK.CAMP_GEN.knots; let a = k[0], b = k[k.length - 1]; for (let j = 0; j < k.length - 1; j++) if (i >= k[j][0] && i <= k[j + 1][0]) { a = k[j]; b = k[j + 1]; break; } return a[1] + (b[1] - a[1]) * (b[0] === a[0] ? 0 : (i - a[0]) / (b[0] - a[0])); };
  // 検査（sim.html）が使う、面ごとの「強化の想定」: 面の番号 → 強化の段数（HP・攻撃・命中）と解禁の範囲
  IK.campAssume = i => { const lv = i <= 12 ? 0 : Math.min(5, Math.floor((i - 12) / 18)); return { lv, hp: lv, atk: lv, acc: lv, ammo: Math.min(lv, 4), mov: lv >= 5 ? 2 : lv >= 3 ? 1 : 0, basic: i >= 30, elite: i >= 70 }; };
  (function () {
    const PLACES = ['霧の谷', '黒い森', '灰の高原', '砂の街道', '蒼い湖畔', '朽ちた城下', '嵐の岬', '骨の丘', '月影の沼', '赤い荒野', '凍てつく峠', '星見の塔', '沈んだ港', '鉄の関所', '風切りの崖', '古い墓所', '燃える麦畑', '白い断崖', '眠る火山', '忘れられた街', '幽霧の渡し', '雷鳴の平原', '深緑の渓谷', '焦げた砦'];
    const NAME = { capture: ['の砦群', 'の拠点確保', 'の足場固め'], annihilate: ['の掃討', 'の殲滅戦', 'の一掃'], flagship: ['の将を討て', 'の決戦', 'の旗艦'], hunt: ['の主', 'の討伐', 'の大物'],
      defense: ['の防衛', 'の死守', 'の籠城'], escort: ['への護送', 'の補給線', 'の輸送護衛'], escape: ['からの脱出', 'の突破', 'の撤退戦'], holdout: ['の拠点防衛', 'の守り', 'の砦守備'], raid: ['の強襲', 'の司令部急襲', 'の奇襲'] };
    const STORY = { capture: '指定の砦をすべて確保し、足場を築け。', annihilate: '潜む敵をすべて討ち果たせ。', flagship: '敵の旗艦を討ち取れ。', hunt: '強大な主を討伐せよ。', defense: '増援が来るまで本陣を守り切れ。',
      escort: '輸送隊を出口まで送り届けろ。', escape: '包囲を破り、半数以上を出口から脱出させろ。', holdout: '複数の砦のうち半数以上を守り抜け。', raid: '敵の司令部へ突入し、制圧せよ。' };
    const EVENTS = ['none', 'none', 'none', 'none', 'none', 'none', 'fog', 'night', 'storm', 'reinforce', 'rain', 'supply', 'airraid', 'collapse'];
    const MAPKEYS = ['plains', 'peaks', 'lake', 'road', 'isles', 'ford', 'pass', 'town', 'gate'], THEMES = ['forest', 'mountain', 'river', 'urban', 'mixed'];
    const BOSS_A = ['lich', 'elder', 'hydra'], BOSS_B = BOSS_A.concat(['colossus', 'floater', 'siegetower', 'archmage']), BOSS_C = BOSS_B.concat(['ironfiend', 'phoenix', 'behemoth', 'bonedrake', 'shadowqueen']);
    const lcg = seed => { let t = seed | 0; return () => { t = (t + 0x6D2B79F5) | 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; };
    const pick = (rnd, a) => a[Math.floor(rnd() * a.length)];
    const G = IK.CAMP_GEN;
    for (let i = G.first; i <= G.last; i++) {
      const rnd = lcg(9000 + i * 131), t = (i - G.first) / (G.last - G.first), diff = G.diffAt(i), ms = IK.missionsFor(diff);
      // 同じミッションが続きすぎないよう、直前 2 面と同じものは避ける
      const prev = IK.CAMPAIGN.slice(-2).map(c => c.mission); let mission = pick(rnd, ms), tries = 0; while (prev.includes(mission) && tries++ < 12) mission = pick(rnd, ms);
      const wS = Math.max(0.15, 0.7 - t * 0.7), wM = 0.3, wL = Math.min(0.45, t * 0.5), x = rnd() * (wS + wM + wL), size = x < wS ? 'S' : x < wS + wM ? 'M' : 'L';
      const cap = Math.min(50, Math.round(14 + 36 * t)), slots = Math.min(10, 5 + Math.floor(t * 6)), place = pick(rnd, PLACES);
      const pool = t < 0.25 ? BOSS_A : t < 0.6 ? BOSS_B : BOSS_C, boss = IK.DIFF[diff].boss ? pick(rnd, pool) : null;
      const st = { id: 'c' + i, name: place + pick(rnd, NAME[mission]), story: '異界の' + place + '。' + STORY[mission], mission, diff, size, seed: 5000 + i * 37, event: pick(rnd, EVENTS), cap, slots,
        eb: Math.round(Math.min(cap, slots * 2.4) * IK.campKappa(i) * (IK.CAMP_ADJ['c' + i] || 1) * 10) / 10, gen: true, reward: { points: G.reward(i) } };
      if (size === 'S' && rnd() < 0.4) st.map = pick(rnd, MAPKEYS); else st.theme = pick(rnd, THEMES);
      if (st.event === 'collapse') { if (st.theme) st.theme = 'river'; else if (!IK.MAPS[st.map].rows.some(r => r.includes('b'))) st.event = 'rain'; }   // 橋は川のある地図にしかない。崩落は川の面か、橋のある固定マップで
      if (boss) st.boss = boss;
      IK.CAMPAIGN.push(st);
    }
    // 終盤の数面だけ極大マップ（生成のあとで広さだけ差し替える。他の面の乱数は動かない）。固定マップの面は小のままなので飛ばす
    for (let i = 100, n = 0; i <= 120 && n < 4; i += 4) { let j = i; while (j <= 120 && IK.CAMPAIGN[j - 1].map) j++; const c = IK.CAMPAIGN[j - 1]; if (c && c.gen && !c.map) { c.size = 'XL'; n++; i = j; } }
  })();
})(globalThis);
