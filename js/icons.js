// ユニットのシルエット（Canvas で描く。画像ファイル不要）。単位座標 -1..1 を r 倍して描く。
(function (G) {
  const IK = G.IK, I = {};
  IK.icons = I;
  const GOLD = '#ffd24a';
  const poly = (c, pts) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill(); };
  const ICONS = {
    inf(c, k) { // 歩兵: 兵士と小銃
      c.beginPath(); c.arc(0, -0.55, 0.24, 0, 7); c.fill();
      c.beginPath(); c.moveTo(-0.3, 0.7); c.lineTo(-0.22, -0.2); c.lineTo(0.22, -0.2); c.lineTo(0.3, 0.7); c.closePath(); c.fill();
      c.lineWidth = 0.12; c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(-0.15, 0.25); c.lineTo(0.62, -0.35); c.stroke();
    },
    tank(c, k) { // 戦車: 車体・砲塔・砲身・履帯
      c.beginPath(); c.roundRect(-0.72, 0.1, 1.44, 0.5, 0.25); c.fill();
      c.beginPath(); c.roundRect(-0.38, -0.3, 0.7, 0.42, 0.12); c.fill();
      c.fillRect(0.3, -0.2, 0.62, 0.12);
      c.fillStyle = k; for (let i = -2; i <= 2; i++) { c.beginPath(); c.arc(i * 0.28, 0.35, 0.07, 0, 7); c.fill(); }
    },
    art(c, k) { // 自走砲: 車体と長い砲身
      c.beginPath(); c.roundRect(-0.7, 0.15, 1.3, 0.45, 0.2); c.fill();
      c.beginPath(); c.roundRect(-0.45, -0.2, 0.62, 0.4, 0.1); c.fill();
      c.save(); c.translate(0.05, -0.05); c.rotate(-0.55); c.fillRect(0, -0.07, 0.95, 0.14); c.fillRect(0.88, -0.12, 0.14, 0.24); c.restore();
      c.fillStyle = k; for (let i = -2; i <= 1; i++) { c.beginPath(); c.arc(i * 0.3 - 0.05, 0.4, 0.07, 0, 7); c.fill(); }
    },
    heli(c, k) { // 攻撃ヘリ: 胴体・テールブーム・ローター
      c.beginPath(); c.ellipse(-0.05, 0.1, 0.5, 0.28, 0, 0, 7); c.fill();
      c.beginPath(); c.moveTo(0.35, 0.02); c.lineTo(0.85, -0.12); c.lineTo(0.85, 0.02); c.lineTo(0.4, 0.2); c.closePath(); c.fill();
      c.fillRect(-0.9, -0.38, 1.8, 0.07); c.fillRect(-0.04, -0.38, 0.08, 0.2);
      c.fillStyle = k; c.beginPath(); c.ellipse(-0.25, 0.08, 0.2, 0.13, 0, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.fillRect(-0.5, 0.42, 0.9, 0.06); c.fillRect(-0.3, 0.3, 0.06, 0.14); c.fillRect(0.2, 0.3, 0.06, 0.14);
    },
    hq(c, k) { // 司令部: 建物と旗
      c.fillRect(-0.7, -0.05, 1.4, 0.7); c.fillRect(-0.04, -0.85, 0.08, 0.85);
      c.beginPath(); c.moveTo(0.04, -0.85); c.lineTo(0.62, -0.62); c.lineTo(0.04, -0.4); c.closePath(); c.fill();
      c.fillStyle = k; c.fillRect(-0.18, 0.2, 0.36, 0.45); c.fillRect(-0.55, 0.1, 0.22, 0.2); c.fillRect(0.33, 0.1, 0.22, 0.2);
    },
    skel(c, k) { // 骸骨兵: どくろ
      c.beginPath(); c.arc(0, -0.15, 0.58, 0, 7); c.fill(); c.fillRect(-0.34, 0.2, 0.68, 0.5);
      c.fillStyle = k; c.beginPath(); c.arc(-0.22, -0.18, 0.15, 0, 7); c.arc(0.22, -0.18, 0.15, 0, 7); c.fill();
      c.beginPath(); c.moveTo(0, 0.0); c.lineTo(-0.08, 0.16); c.lineTo(0.08, 0.16); c.fill();
      for (let i = -2; i <= 2; i++) c.fillRect(i * 0.13 - 0.02, 0.4, 0.04, 0.3);
    },
    knight(c, k) { // 騎士: 盾と剣
      c.beginPath(); c.moveTo(-0.55, -0.55); c.lineTo(0.35, -0.55); c.lineTo(0.35, 0.1); c.quadraticCurveTo(0.35, 0.6, -0.1, 0.8); c.quadraticCurveTo(-0.55, 0.6, -0.55, 0.1); c.closePath(); c.fill();
      c.fillStyle = k; c.fillRect(-0.12, -0.4, 0.14, 0.9); c.fillRect(-0.4, -0.05, 0.7, 0.14);
      c.fillStyle = '#fff'; c.save(); c.translate(0.52, 0.5); c.rotate(-0.8); c.fillRect(-0.05, -1.25, 0.1, 1.2); c.fillRect(-0.2, -0.12, 0.4, 0.09); c.restore();
    },
    mage(c, k) { // 魔導士: とんがり帽子と杖
      c.beginPath(); c.moveTo(-0.62, 0.05); c.lineTo(0.62, 0.05); c.lineTo(0.15, -0.8); c.closePath(); c.fill();
      c.beginPath(); c.arc(0, 0.3, 0.24, 0, 7); c.fill();
      c.beginPath(); c.moveTo(-0.35, 0.8); c.lineTo(-0.25, 0.45); c.lineTo(0.25, 0.45); c.lineTo(0.35, 0.8); c.closePath(); c.fill();
      c.fillStyle = k; c.fillRect(-0.45, -0.05, 0.9, 0.1); c.fillStyle = '#fff';
      c.fillRect(0.55, -0.3, 0.07, 1.1); c.beginPath(); c.arc(0.585, -0.38, 0.14, 0, 7); c.fill();
    },
    dragon(c, k) { // 竜騎兵: 翼と頭
      c.beginPath(); c.moveTo(0, -0.1); c.lineTo(-0.95, -0.7); c.lineTo(-0.7, -0.05); c.lineTo(-0.9, 0.25); c.lineTo(-0.3, 0.2); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(0, -0.1); c.lineTo(0.95, -0.7); c.lineTo(0.7, -0.05); c.lineTo(0.9, 0.25); c.lineTo(0.3, 0.2); c.closePath(); c.fill();
      c.beginPath(); c.ellipse(0, 0.25, 0.26, 0.5, 0, 0, 7); c.fill();
      c.beginPath(); c.moveTo(-0.2, 0.62); c.lineTo(0, 0.95); c.lineTo(0.2, 0.62); c.fill();
      c.beginPath(); c.moveTo(-0.14, -0.2); c.lineTo(-0.3, -0.62); c.lineTo(-0.04, -0.3); c.moveTo(0.14, -0.2); c.lineTo(0.3, -0.62); c.lineTo(0.04, -0.3); c.fill();
      c.fillStyle = k; c.beginPath(); c.arc(-0.09, 0.0, 0.05, 0, 7); c.arc(0.09, 0.0, 0.05, 0, 7); c.fill();
    },
    scout(c, k) { // 偵察車: 小型車とレーダー
      c.beginPath(); c.roundRect(-0.7, 0.0, 1.4, 0.45, 0.18); c.fill();
      c.beginPath(); c.moveTo(-0.3, 0.0); c.lineTo(-0.1, -0.35); c.lineTo(0.35, -0.35); c.lineTo(0.5, 0.0); c.closePath(); c.fill();
      c.fillRect(-0.04, -0.7, 0.08, 0.36); c.beginPath(); c.arc(0, -0.74, 0.22, Math.PI, 0); c.fill();
      c.fillStyle = k; c.beginPath(); c.arc(-0.4, 0.5, 0.17, 0, 7); c.arc(0.4, 0.5, 0.17, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(-0.4, 0.5, 0.08, 0, 7); c.arc(0.4, 0.5, 0.08, 0, 7); c.fill();
    },
    ranger(c, k) { // 斥候: フードの弓兵
      c.beginPath(); c.moveTo(-0.5, 0.8); c.lineTo(-0.2, -0.3); c.lineTo(0.2, -0.3); c.lineTo(0.5, 0.8); c.closePath(); c.fill();
      c.beginPath(); c.arc(0, -0.5, 0.3, Math.PI, 0); c.lineTo(0.3, -0.3); c.lineTo(-0.3, -0.3); c.fill();
      c.fillStyle = k; c.beginPath(); c.arc(0, -0.42, 0.12, 0, 7); c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 0.1; c.beginPath(); c.arc(0.62, 0.1, 0.62, Math.PI * 0.62, Math.PI * 1.38); c.stroke();
      c.lineWidth = 0.05; c.beginPath(); c.moveTo(0.22, -0.4); c.lineTo(0.22, 0.6); c.stroke();
    },
    healer(c, k) { // 癒し手: ローブと十字
      c.beginPath(); c.arc(0, -0.5, 0.27, 0, 7); c.fill();
      c.beginPath(); c.moveTo(-0.55, 0.8); c.lineTo(-0.25, -0.2); c.lineTo(0.25, -0.2); c.lineTo(0.55, 0.8); c.closePath(); c.fill();
      c.fillStyle = k; c.fillRect(-0.07, 0.0, 0.14, 0.5); c.fillRect(-0.25, 0.17, 0.5, 0.14);
    },

    mech(c, k) { // 機械化歩兵: 装甲車
      c.beginPath(); c.roundRect(-0.78, -0.12, 1.56, 0.58, 0.14); c.fill();
      c.beginPath(); c.moveTo(-0.5, -0.12); c.lineTo(-0.28, -0.5); c.lineTo(0.36, -0.5); c.lineTo(0.58, -0.12); c.closePath(); c.fill();
      c.fillRect(0.2, -0.7, 0.55, 0.1);
      c.fillStyle = k; c.fillRect(-0.12, -0.4, 0.36, 0.18);
      for (const x of [-0.5, 0, 0.5]) { c.fillStyle = '#fff'; c.beginPath(); c.arc(x, 0.5, 0.17, 0, 7); c.fill(); c.fillStyle = k; c.beginPath(); c.arc(x, 0.5, 0.07, 0, 7); c.fill(); }
    },
    mlrs(c, k) { // ロケット砲: トラックと発射ラック
      c.beginPath(); c.roundRect(-0.8, 0.05, 1.6, 0.42, 0.12); c.fill();
      c.fillRect(0.35, -0.25, 0.42, 0.34);
      c.save(); c.translate(-0.35, -0.02); c.rotate(-0.5);
      for (let i = 0; i < 3; i++) { c.fillRect(0, -0.32 + i * 0.22, 1.05, 0.14); c.beginPath(); c.moveTo(1.05, -0.32 + i * 0.22); c.lineTo(1.25, -0.25 + i * 0.22); c.lineTo(1.05, -0.18 + i * 0.22); c.fill(); }
      c.restore();
      c.fillStyle = k; for (const x of [-0.5, 0, 0.5]) { c.beginPath(); c.arc(x, 0.5, 0.14, 0, 7); c.fill(); }
    },
    sam(c, k) { // 対空ミサイル車: 車体と、斜め上を向いた 2 連のミサイル発射筒
      c.beginPath(); c.roundRect(-0.9, 0.24, 1.8, 0.34, 0.1); c.fill(); poly(c, [[-0.9, 0.24], [-0.9, 0.02], [-0.58, -0.06], [-0.34, 0.24]]);
      c.save(); c.translate(0.05, 0.16); c.rotate(-0.8); c.fillRect(0, -0.32, 1.0, 0.2); c.fillRect(0, 0.02, 1.0, 0.2); c.fillStyle = k; c.fillRect(0.94, -0.32, 0.08, 0.2); c.fillRect(0.94, 0.02, 0.08, 0.2); c.fillStyle = '#fff'; poly(c, [[1.0, -0.32], [1.22, -0.22], [1.0, -0.12]]); poly(c, [[1.0, 0.02], [1.22, 0.12], [1.0, 0.22]]); c.restore();
      c.fillStyle = k; for (const x of [-0.6, -0.2, 0.2, 0.6]) { c.beginPath(); c.arc(x, 0.52, 0.1, 0, 7); c.fill(); } c.fillStyle = '#fff';
    },
    aa(c, k) { // 対空車: 車体と上向きの双連砲
      c.beginPath(); c.roundRect(-0.75, 0.15, 1.5, 0.45, 0.2); c.fill();
      c.beginPath(); c.roundRect(-0.35, -0.15, 0.7, 0.35, 0.1); c.fill();
      c.save(); c.translate(-0.12, -0.1); c.rotate(-1.05); c.fillRect(0, -0.1, 1.0, 0.09); c.fillRect(0, 0.04, 1.0, 0.09); c.restore();
      c.save(); c.translate(0.12, -0.1); c.rotate(-1.05); c.fillRect(0, -0.1, 1.0, 0.09); c.fillRect(0, 0.04, 1.0, 0.09); c.restore();
      c.fillStyle = k; for (let i = -2; i <= 2; i++) { c.beginPath(); c.arc(i * 0.28, 0.42, 0.07, 0, 7); c.fill(); }
    },
    drone(c, k) { // ドローン: 四つのローター
      c.beginPath(); c.roundRect(-0.25, -0.12, 0.5, 0.3, 0.1); c.fill();
      c.lineWidth = 0.1; c.strokeStyle = '#fff';
      for (const [x, y] of [[-0.7, -0.5], [0.7, -0.5], [-0.7, 0.5], [0.7, 0.5]]) { c.beginPath(); c.moveTo(0, 0.03); c.lineTo(x, y); c.stroke(); c.beginPath(); c.ellipse(x, y, 0.3, 0.1, 0, 0, 7); c.fill(); }
      c.fillStyle = k; c.beginPath(); c.arc(0, 0.04, 0.09, 0, 7); c.fill();
    },
    supply(c, k) { // 補給部隊: 荷台に十字の箱を積んだトラック
      c.beginPath(); c.roundRect(-0.9, -0.38, 1.15, 0.8, 0.08); c.fill(); poly(c, [[0.3, -0.12], [0.62, -0.12], [0.9, 0.12], [0.9, 0.42], [0.3, 0.42]]);
      c.fillStyle = k; c.fillRect(-0.18, -0.2, 0.1, 0.44); c.fillRect(-0.35, -0.03, 0.44, 0.1); poly(c, [[0.4, -0.02], [0.58, -0.02], [0.74, 0.14], [0.4, 0.14]]);
      for (const x of [-0.58, 0.0, 0.62]) { c.beginPath(); c.arc(x, 0.46, 0.2, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x, 0.46, 0.08, 0, 7); c.fill(); c.fillStyle = k; }
      c.fillStyle = '#fff'; c.fillRect(-0.72, -0.62, 0.3, 0.2); c.fillRect(-0.3, -0.56, 0.3, 0.14);
    },
    decoy(c, k) { // デコイ: 補給部隊のトラックに、赤い爆弾の印
      ICONS.supply(c, k);
      c.fillStyle = '#fff'; c.beginPath(); c.arc(0.58, -0.5, 0.31, 0, 7); c.fill(); c.fillStyle = '#d93a2b'; c.beginPath(); c.arc(0.58, -0.5, 0.23, 0, 7); c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 0.08; c.beginPath(); c.moveTo(0.58, -0.74); c.quadraticCurveTo(0.7, -0.92, 0.86, -0.84); c.stroke();
      c.fillStyle = '#ffd24a'; c.beginPath(); c.arc(0.9, -0.84, 0.1, 0, 7); c.fill(); c.fillStyle = k;
    },
    guard(c, k) { // 重装兵: 大盾と兜
      c.beginPath(); c.arc(0.05, -0.55, 0.26, Math.PI, 0); c.lineTo(0.31, -0.35); c.lineTo(-0.21, -0.35); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(-0.65, -0.2); c.lineTo(0.55, -0.2); c.lineTo(0.55, 0.3); c.quadraticCurveTo(0.55, 0.8, -0.05, 0.9); c.quadraticCurveTo(-0.65, 0.8, -0.65, 0.3); c.closePath(); c.fill();
      c.fillStyle = k; c.fillRect(-0.12, -0.05, 0.14, 0.7); c.fillRect(-0.4, 0.15, 0.7, 0.14);
    },
    ballista(c, k) { // 弩砲: 大弩と車輪
      c.lineWidth = 0.13; c.strokeStyle = '#fff'; c.beginPath(); c.arc(0.1, 0, 0.85, Math.PI * 1.35, Math.PI * 0.65, true); c.stroke();
      c.fillRect(-0.7, -0.07, 1.6, 0.14); c.beginPath(); c.moveTo(0.9, 0); c.lineTo(0.62, -0.17); c.lineTo(0.62, 0.17); c.fill();
      c.fillRect(-0.4, 0.1, 0.8, 0.2);
      for (const x of [-0.35, 0.35]) { c.fillStyle = '#fff'; c.beginPath(); c.arc(x, 0.55, 0.26, 0, 7); c.fill(); c.fillStyle = k; c.beginPath(); c.arc(x, 0.55, 0.1, 0, 7); c.fill(); }
    },
    golem(c, k) { // ゴーレム: 石の巨体
      c.fillRect(-0.28, -0.8, 0.56, 0.4); c.fillRect(-0.55, -0.35, 1.1, 0.75); c.fillRect(-0.85, -0.3, 0.3, 0.8); c.fillRect(0.55, -0.3, 0.3, 0.8); c.fillRect(-0.4, 0.4, 0.34, 0.45); c.fillRect(0.06, 0.4, 0.34, 0.45);
      c.fillStyle = k; c.fillRect(-0.16, -0.66, 0.12, 0.1); c.fillRect(0.04, -0.66, 0.12, 0.1); c.beginPath(); c.arc(0, 0, 0.14, 0, 7); c.fill();
    },
    wyvern(c, k) { // ワイバーン: 細身の翼竜
      c.beginPath(); c.moveTo(0, -0.05); c.lineTo(-1.0, -0.55); c.lineTo(-0.75, 0.0); c.lineTo(-0.95, 0.3); c.lineTo(-0.2, 0.15); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(0, -0.05); c.lineTo(1.0, -0.55); c.lineTo(0.75, 0.0); c.lineTo(0.95, 0.3); c.lineTo(0.2, 0.15); c.closePath(); c.fill();
      c.beginPath(); c.ellipse(0, 0.1, 0.17, 0.42, 0, 0, 7); c.fill();
      c.beginPath(); c.moveTo(-0.08, 0.5); c.quadraticCurveTo(0, 0.95, 0.25, 0.9); c.lineTo(0.08, 0.5); c.fill();
      c.beginPath(); c.arc(0, -0.38, 0.17, 0, 7); c.fill(); c.fillStyle = k; c.beginPath(); c.arc(-0.06, -0.4, 0.04, 0, 7); c.arc(0.06, -0.4, 0.04, 0, 7); c.fill();
    },
    griffon(c, k) { // グリフォン騎兵: 鷲の頭と翼
      c.beginPath(); c.moveTo(0, -0.1); c.quadraticCurveTo(-0.6, -0.9, -1.0, -0.4); c.lineTo(-0.6, -0.2); c.lineTo(-0.85, 0.15); c.lineTo(-0.2, 0.15); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(0, -0.1); c.quadraticCurveTo(0.6, -0.9, 1.0, -0.4); c.lineTo(0.6, -0.2); c.lineTo(0.85, 0.15); c.lineTo(0.2, 0.15); c.closePath(); c.fill();
      c.beginPath(); c.ellipse(0, 0.3, 0.26, 0.45, 0, 0, 7); c.fill(); c.beginPath(); c.arc(0, -0.3, 0.22, 0, 7); c.fill();
      c.beginPath(); c.moveTo(-0.1, -0.3); c.lineTo(0, -0.02); c.lineTo(0.1, -0.3); c.fill();
      c.fillStyle = k; c.beginPath(); c.arc(-0.09, -0.34, 0.045, 0, 7); c.arc(0.09, -0.34, 0.045, 0, 7); c.fill();
    },
    general(c, k) { // 魔王軍将: 角兜とマント
      c.beginPath(); c.moveTo(-0.8, 0.85); c.lineTo(-0.3, -0.2); c.lineTo(0.3, -0.2); c.lineTo(0.8, 0.85); c.closePath(); c.fill();
      c.beginPath(); c.arc(0, -0.45, 0.3, 0, 7); c.fill();
      c.beginPath(); c.moveTo(-0.28, -0.6); c.lineTo(-0.55, -0.95); c.lineTo(-0.1, -0.7); c.moveTo(0.28, -0.6); c.lineTo(0.55, -0.95); c.lineTo(0.1, -0.7); c.fill();
      c.fillStyle = k; c.fillRect(-0.18, -0.52, 0.36, 0.08); c.fillRect(-0.06, 0.0, 0.12, 0.6);
    },
    bonedrake(c, k) { // 屍竜: 骨の翼と頭蓋
      c.beginPath(); c.moveTo(-0.95, -0.3); c.lineTo(-0.3, -0.15); c.lineTo(-0.5, 0.1); c.lineTo(-0.3, 0.2); c.lineTo(-0.45, 0.5); c.lineTo(-0.05, 0.3); c.lineTo(0, 0.2); c.lineTo(0.05, 0.3); c.lineTo(0.45, 0.5); c.lineTo(0.3, 0.2); c.lineTo(0.5, 0.1); c.lineTo(0.3, -0.15); c.lineTo(0.95, -0.3); c.lineTo(0.55, -0.7); c.lineTo(0, -0.35); c.lineTo(-0.55, -0.7); c.closePath(); c.fill();
      c.fillStyle = k; c.beginPath(); c.arc(-0.14, -0.1, 0.09, 0, 7); c.arc(0.14, -0.1, 0.09, 0, 7); c.fill(); for (let i = -1; i <= 1; i++) c.fillRect(i * 0.1 - 0.02, 0.1, 0.04, 0.16);
    },
    shadowqueen(c, k) { // 影の女王: 王冠と流れる影
      c.beginPath(); c.moveTo(-0.6, 0.9); c.lineTo(-0.35, -0.1); c.lineTo(0.35, -0.1); c.lineTo(0.6, 0.9); c.closePath(); c.fill(); c.beginPath(); c.arc(0, -0.3, 0.3, 0, 7); c.fill();
      c.beginPath(); c.moveTo(-0.38, -0.45); c.lineTo(-0.3, -0.95); c.lineTo(-0.12, -0.6); c.lineTo(0, -1.0); c.lineTo(0.12, -0.6); c.lineTo(0.3, -0.95); c.lineTo(0.38, -0.45); c.closePath(); c.fill();
      c.fillStyle = k; c.beginPath(); c.arc(-0.1, -0.3, 0.05, 0, 7); c.arc(0.1, -0.3, 0.05, 0, 7); c.fill();
    },
    ironfiend(c, k) { // 鉄魔神: 角と砲を持つ鉄の巨体
      c.fillRect(-0.55, -0.35, 1.1, 0.95); c.beginPath(); c.moveTo(-0.45, -0.35); c.lineTo(-0.7, -0.95); c.lineTo(-0.2, -0.5); c.closePath(); c.fill(); c.beginPath(); c.moveTo(0.45, -0.35); c.lineTo(0.7, -0.95); c.lineTo(0.2, -0.5); c.closePath(); c.fill();
      c.fillRect(-0.9, -0.1, 0.35, 0.7); c.fillRect(0.55, -0.1, 0.35, 0.7); c.fillStyle = k; c.fillRect(-0.3, -0.15, 0.6, 0.1); c.beginPath(); c.arc(0, 0.2, 0.17, 0, 7); c.fill();
    },
    lich(c, k) { // 死霊王: 王冠をかぶったどくろ
      c.beginPath(); c.arc(0, -0.1, 0.5, 0, 7); c.fill(); c.fillRect(-0.3, 0.2, 0.6, 0.35);
      c.beginPath(); c.moveTo(-0.5, -0.5); c.lineTo(-0.38, -0.95); c.lineTo(-0.18, -0.6); c.lineTo(0, -1.0); c.lineTo(0.18, -0.6); c.lineTo(0.38, -0.95); c.lineTo(0.5, -0.5); c.closePath(); c.fill();
      c.fillStyle = k; c.beginPath(); c.arc(-0.2, -0.12, 0.13, 0, 7); c.arc(0.2, -0.12, 0.13, 0, 7); c.fill(); c.fillRect(-0.04, 0.05, 0.08, 0.14);
      for (let i = -2; i <= 2; i++) c.fillRect(i * 0.11 - 0.02, 0.32, 0.04, 0.2);
    },
    elder(c, k) { // 古竜: 大きな翼と角
      c.beginPath(); c.moveTo(0, -0.05); c.lineTo(-1.0, -0.85); c.lineTo(-0.8, -0.2); c.lineTo(-1.0, 0.1); c.lineTo(-0.7, 0.2); c.lineTo(-0.9, 0.55); c.lineTo(-0.2, 0.25); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(0, -0.05); c.lineTo(1.0, -0.85); c.lineTo(0.8, -0.2); c.lineTo(1.0, 0.1); c.lineTo(0.7, 0.2); c.lineTo(0.9, 0.55); c.lineTo(0.2, 0.25); c.closePath(); c.fill();
      c.beginPath(); c.ellipse(0, 0.22, 0.28, 0.55, 0, 0, 7); c.fill();
      c.beginPath(); c.moveTo(-0.22, 0.7); c.lineTo(0, 1.0); c.lineTo(0.22, 0.7); c.fill();
      c.beginPath(); c.moveTo(-0.16, -0.25); c.lineTo(-0.42, -0.8); c.lineTo(-0.05, -0.38); c.moveTo(0.16, -0.25); c.lineTo(0.42, -0.8); c.lineTo(0.05, -0.38); c.fill();
      c.fillStyle = k; c.beginPath(); c.arc(-0.1, -0.02, 0.06, 0, 7); c.arc(0.1, -0.02, 0.06, 0, 7); c.fill();
    },
    hydra(c, k) { // ヒュドラ: 胴から3本の首と頭
      c.beginPath(); c.ellipse(0, 0.5, 0.62, 0.3, 0, 0, 7); c.fill();
      c.lineCap = 'round'; c.lineWidth = 0.17; c.strokeStyle = c.fillStyle;
      for (const x of [-0.42, 0, 0.42]) { c.beginPath(); c.moveTo(x * 0.6, 0.45); c.quadraticCurveTo(x * 1.5, 0.05, x * 1.25, -0.4); c.stroke(); c.beginPath(); c.ellipse(x * 1.25, -0.5, 0.17, 0.12, x * 0.4, 0, 7); c.fill(); }
      c.fillStyle = k; for (const x of [-0.5, 0, 0.5]) { c.beginPath(); c.arc(x * 1.25 + 0.04, -0.52, 0.04, 0, 7); c.fill(); }
    },
    floater(c, k) { // 浮遊城: 岩の島と城
      c.beginPath(); c.moveTo(-0.85, 0.15); c.lineTo(0.85, 0.15); c.lineTo(0.45, 0.6); c.lineTo(0.12, 0.85); c.lineTo(-0.2, 0.55); c.lineTo(-0.55, 0.65); c.closePath(); c.fill();
      c.fillRect(-0.45, -0.3, 0.9, 0.46); c.fillRect(-0.62, -0.55, 0.26, 0.7); c.fillRect(0.36, -0.55, 0.26, 0.7); c.fillRect(-0.1, -0.7, 0.2, 0.42);
      c.fillStyle = k; c.fillRect(-0.06, -0.05, 0.12, 0.2); c.beginPath(); c.moveTo(-0.62, -0.55); c.lineTo(-0.49, -0.75); c.lineTo(-0.36, -0.55); c.fill();
    },
    colossus(c, k) { // 巨像: 胸の核が光る巨体
      c.fillRect(-0.25, -0.95, 0.5, 0.35); c.fillRect(-0.65, -0.6, 1.3, 0.85); c.fillRect(-1.0, -0.55, 0.32, 0.95); c.fillRect(0.68, -0.55, 0.32, 0.95);
      c.fillRect(-0.5, 0.25, 0.4, 0.65); c.fillRect(0.1, 0.25, 0.4, 0.65);
      c.fillStyle = k; c.fillRect(-0.15, -0.85, 0.1, 0.09); c.fillRect(0.05, -0.85, 0.1, 0.09);
      c.fillStyle = '#ffe14a'; c.beginPath(); c.arc(0, -0.15, 0.2, 0, 7); c.fill(); c.strokeStyle = k; c.lineWidth = 0.06; c.stroke();
    },
    castle(c, k) { // 魔導城: 塔と銃眼
      c.fillRect(-0.55, -0.35, 1.1, 1.0);
      for (let i = -2; i <= 2; i += 2) c.fillRect(i * 0.25 - 0.14, -0.62, 0.28, 0.3);
      c.fillRect(-0.8, -0.1, 0.3, 0.75); c.fillRect(0.5, -0.1, 0.3, 0.75);
      c.beginPath(); c.moveTo(-0.85, -0.1); c.lineTo(-0.65, -0.55); c.lineTo(-0.45, -0.1); c.moveTo(0.45, -0.1); c.lineTo(0.65, -0.55); c.lineTo(0.85, -0.1); c.fill();
      c.fillStyle = k; c.beginPath(); c.moveTo(-0.15, 0.65); c.lineTo(-0.15, 0.25); c.arc(0, 0.25, 0.15, Math.PI, 0); c.lineTo(0.15, 0.65); c.fill();
    },
    // ===== 上位ユニット（次世代〇〇）。角ばった未来的なシルエットに金のアクセント。金の枠線は I.draw が共通で付ける =====
    infE(c, k) { // 次世代歩兵: バイザー付きヘルメット・肩当て・光学照準つき小銃
      c.beginPath(); c.arc(0, -0.52, 0.27, Math.PI, 0); c.lineTo(0.27, -0.4); c.lineTo(-0.27, -0.4); c.closePath(); c.fill(); c.fillRect(-0.2, -0.42, 0.4, 0.2);
      c.fillStyle = GOLD; c.fillRect(-0.21, -0.5, 0.42, 0.08); c.fillStyle = '#fff';
      poly(c, [[-0.52, -0.18], [-0.2, -0.3], [0.2, -0.3], [0.52, -0.18], [0.44, 0.02], [-0.44, 0.02]]);
      poly(c, [[-0.3, 0.02], [0.3, 0.02], [0.25, 0.5], [-0.25, 0.5]]); c.fillRect(-0.24, 0.5, 0.17, 0.35); c.fillRect(0.07, 0.5, 0.17, 0.35);
      c.lineWidth = 0.13; c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(-0.34, 0.3); c.lineTo(0.8, -0.42); c.stroke();
      c.fillStyle = GOLD; c.beginPath(); c.arc(0.3, -0.2, 0.08, 0, 7); c.fill(); c.fillRect(0.66, -0.55, 0.14, 0.05);
    },
    mechE(c, k) { // 次世代機械化歩兵: 傾斜装甲の装輪戦闘車・機関砲・センサー
      poly(c, [[-0.82, 0.46], [-0.82, 0.08], [-0.46, -0.1], [0.55, -0.1], [0.88, 0.14], [0.88, 0.46]]);
      poly(c, [[-0.22, -0.1], [-0.08, -0.4], [0.36, -0.4], [0.46, -0.1]]); c.fillRect(0.4, -0.34, 0.5, 0.07);
      c.fillStyle = GOLD; c.beginPath(); c.arc(0.06, -0.47, 0.07, 0, 7); c.fill(); c.fillRect(-0.82, 0.16, 1.7, 0.05);
      c.fillStyle = k; for (const x of [-0.55, -0.2, 0.2, 0.58]) { c.beginPath(); c.arc(x, 0.46, 0.14, 0, 7); c.fill(); }
    },
    mecha(c, k) { // 次世代人型ロボ: 頭部・肩の装甲（ミサイルポッド）・胴・ライフルを構えた腕・脚
      c.beginPath(); c.roundRect(-0.15, -0.92, 0.3, 0.27, 0.07); c.fill();
      poly(c, [[-0.36, -0.62], [0.36, -0.62], [0.42, -0.12], [0.22, 0.14], [-0.22, 0.14], [-0.42, -0.12]]);
      c.beginPath(); c.roundRect(-0.68, -0.66, 0.32, 0.34, 0.08); c.roundRect(0.36, -0.66, 0.32, 0.34, 0.08); c.fill();
      c.fillRect(-0.62, -0.34, 0.16, 0.5); c.fillRect(0.46, -0.34, 0.16, 0.38); c.fillRect(0.5, -0.2, 0.44, 0.1);
      c.fillRect(-0.3, 0.12, 0.6, 0.14); poly(c, [[-0.3, 0.26], [-0.04, 0.26], [-0.1, 0.88], [-0.38, 0.88]]); poly(c, [[0.04, 0.26], [0.3, 0.26], [0.38, 0.88], [0.1, 0.88]]);
      c.fillStyle = k; c.fillRect(-0.1, -0.8, 0.2, 0.06); for (let i = 0; i < 3; i++) c.fillRect(-0.58 + 0, -0.6 + i * 0.09, 0.2, 0.04), c.fillRect(0.4, -0.6 + i * 0.09, 0.2, 0.04); c.fillRect(-0.18, -0.08, 0.36, 0.05);
      c.fillStyle = GOLD; c.beginPath(); c.arc(0, -0.34, 0.08, 0, 7); c.fill(); c.fillRect(-0.4, 0.86, 0.34, 0.05); c.fillRect(0.1, 0.86, 0.3, 0.05); c.fillStyle = '#fff';
    },
    tankE(c, k) { // 次世代戦車: 角ばった車体・くさび形砲塔・長砲身・サイドスカート
      poly(c, [[-0.88, 0.52], [-0.88, 0.17], [-0.62, 0.04], [0.62, 0.04], [0.9, 0.22], [0.9, 0.52]]);
      c.fillStyle = k; for (let i = 0; i < 6; i++) c.fillRect(-0.76 + i * 0.3, 0.3, 0.13, 0.16); c.fillStyle = '#fff';
      poly(c, [[-0.48, 0.04], [-0.32, -0.32], [0.3, -0.32], [0.56, -0.08], [0.5, 0.04]]); c.fillRect(0.5, -0.22, 0.44, 0.1); c.fillRect(0.88, -0.27, 0.1, 0.2);
      c.fillStyle = GOLD; c.fillRect(-0.18, -0.22, 0.34, 0.06); c.beginPath(); c.arc(-0.32, -0.4, 0.07, 0, 7); c.fill(); c.fillRect(-0.88, 0.12, 1.78, 0.04);
    },
    artE(c, k) { // 次世代自走砲: 長砲身・マズルブレーキ・装甲キャビン
      c.beginPath(); c.roundRect(-0.82, 0.2, 1.6, 0.42, 0.12); c.fill(); poly(c, [[-0.82, 0.2], [-0.82, -0.04], [-0.52, -0.14], [-0.3, 0.2]]);
      c.beginPath(); c.roundRect(-0.15, -0.12, 0.62, 0.34, 0.08); c.fill();
      c.save(); c.translate(0.1, -0.02); c.rotate(-0.6); c.fillRect(0, -0.07, 1.08, 0.14); c.fillRect(0, -0.13, 0.38, 0.26); c.fillRect(0.98, -0.14, 0.17, 0.28); c.restore();
      c.fillStyle = GOLD; c.beginPath(); c.arc(0.1, -0.02, 0.1, 0, 7); c.fill(); c.fillRect(-0.82, 0.27, 1.6, 0.04);
      c.fillStyle = k; for (const x of [-0.55, -0.18, 0.2, 0.57]) { c.beginPath(); c.arc(x, 0.52, 0.1, 0, 7); c.fill(); }
    },
    mlrsE(c, k) { // 次世代ロケット砲: 6連装の発射機と金色の弾頭
      c.beginPath(); c.roundRect(-0.82, 0.32, 1.64, 0.3, 0.1); c.fill(); poly(c, [[-0.82, 0.32], [-0.82, 0.1], [-0.52, 0.0], [-0.4, 0.32]]);
      c.save(); c.translate(0.05, 0.2); c.rotate(-0.55); c.fillRect(-0.1, -0.5, 1.0, 0.64);
      c.fillStyle = k; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { c.beginPath(); c.arc(0.86, -0.38 + i * 0.22 + j * 0.0 - 0.0, 0.0, 0, 7); }
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { c.beginPath(); c.arc(0.82, -0.36 + i * 0.2 + j * 0.0, 0.07, 0, 7); }
      c.restore(); c.save(); c.translate(0.05, 0.2); c.rotate(-0.55); c.fillStyle = k; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { c.beginPath(); c.arc(0.12 + j * 0.42, -0.36 + i * 0.2, 0.075, 0, 7); c.fill(); }
      c.fillStyle = GOLD; for (let i = 0; i < 3; i++) c.fillRect(0.88, -0.42 + i * 0.2, 0.14, 0.1); c.restore();
      c.fillStyle = k; for (const x of [-0.55, -0.1, 0.35, 0.65]) { c.beginPath(); c.arc(x, 0.62, 0.1, 0, 7); c.fill(); }
    },
    aaE(c, k) { // 次世代対空車: レーダーと対空ミサイル
      c.beginPath(); c.roundRect(-0.72, 0.34, 1.44, 0.3, 0.1); c.fill(); c.beginPath(); c.roundRect(-0.3, 0.08, 0.62, 0.3, 0.08); c.fill();
      c.beginPath(); c.ellipse(-0.18, -0.3, 0.4, 0.13, -0.45, 0, 7); c.fill(); c.fillRect(-0.21, -0.22, 0.06, 0.32);
      c.save(); c.translate(0.18, 0.12); c.rotate(-0.95); c.fillRect(0, -0.14, 0.72, 0.1); c.fillRect(0, 0.02, 0.72, 0.1); c.fillStyle = GOLD; c.fillRect(0.72, -0.14, 0.12, 0.1); c.fillRect(0.72, 0.02, 0.12, 0.1); c.restore();
      c.strokeStyle = GOLD; c.lineWidth = 0.05; c.beginPath(); c.arc(-0.18, -0.3, 0.55, -2.2, -1.3); c.stroke(); c.beginPath(); c.arc(-0.18, -0.3, 0.72, -2.1, -1.4); c.stroke();
      c.fillStyle = k; for (const x of [-0.5, -0.1, 0.3, 0.6]) { c.beginPath(); c.arc(x, 0.64, 0.09, 0, 7); c.fill(); }
    },
    heliE(c, k) { // 次世代攻撃ヘリ: ステルス形状の胴体・スタブウィング・ミサイルポッド
      poly(c, [[-0.62, 0.12], [0.02, -0.14], [0.62, 0.0], [0.18, 0.26]]); poly(c, [[0.5, 0.0], [0.92, -0.2], [0.92, -0.04], [0.5, 0.12]]);
      c.fillRect(-0.95, -0.4, 1.9, 0.06); c.fillRect(-0.04, -0.4, 0.08, 0.22);
      poly(c, [[-0.18, 0.14], [-0.5, 0.42], [0.08, 0.28]]); c.fillStyle = GOLD; c.fillRect(-0.58, 0.36, 0.2, 0.09); c.fillRect(0.08, 0.3, 0.16, 0.07);
      c.fillStyle = k; c.beginPath(); c.ellipse(-0.3, 0.1, 0.18, 0.08, -0.2, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(0.88, -0.28, 0.13, 0, 7); c.fill(); c.fillStyle = k; c.beginPath(); c.arc(0.88, -0.28, 0.05, 0, 7); c.fill();
    },
    scoutE(c, k) { // 次世代偵察車: 流線形の高速車両と大型レーダー
      poly(c, [[-0.82, 0.48], [-0.82, 0.2], [-0.46, 0.04], [0.1, 0.04], [0.42, 0.2], [0.88, 0.28], [0.88, 0.48]]);
      c.fillStyle = k; poly(c, [[-0.3, 0.2], [-0.1, 0.1], [0.06, 0.1], [0.24, 0.2]]); for (const x of [-0.5, 0.52]) { c.beginPath(); c.arc(x, 0.5, 0.17, 0, 7); c.fill(); }
      c.fillStyle = '#fff'; c.fillRect(-0.06, -0.55, 0.06, 0.6); c.fillStyle = GOLD; c.beginPath(); c.arc(-0.03, -0.58, 0.18, Math.PI, 0); c.fill();
      c.strokeStyle = GOLD; c.lineWidth = 0.05; c.beginPath(); c.arc(-0.03, -0.58, 0.32, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
    },
    skelE(c, k) { // 次世代骸骨兵: 王冠をいただくどくろ
      c.beginPath(); c.arc(0, -0.02, 0.5, 0, 7); c.fill(); c.fillRect(-0.3, 0.3, 0.6, 0.4);
      c.fillStyle = k; c.beginPath(); c.arc(-0.2, -0.05, 0.14, 0, 7); c.arc(0.2, -0.05, 0.14, 0, 7); c.fill(); poly(c, [[0, 0.1], [-0.08, 0.25], [0.08, 0.25]]);
      c.fillStyle = '#fff'; for (let i = -2; i <= 2; i++) c.fillRect(i * 0.12 - 0.02, 0.5, 0.04, 0.2);
      c.fillStyle = GOLD; poly(c, [[-0.44, -0.42], [-0.44, -0.8], [-0.22, -0.58], [0, -0.9], [0.22, -0.58], [0.44, -0.8], [0.44, -0.42]]);
      c.fillStyle = k; c.beginPath(); c.arc(0, -0.58, 0.05, 0, 7); c.fill();
    },
    guardE(c, k) { // 次世代重装兵: 羽根飾りの大兜と肩当て
      c.beginPath(); c.arc(0, -0.12, 0.5, Math.PI, 0); c.lineTo(0.5, 0.34); c.lineTo(-0.5, 0.34); c.closePath(); c.fill();
      c.fillStyle = k; c.fillRect(-0.4, -0.15, 0.8, 0.1); for (let i = -2; i <= 2; i++) { c.beginPath(); c.arc(i * 0.14, 0.15, 0.03, 0, 7); c.fill(); } c.fillRect(-0.03, -0.45, 0.06, 0.3);
      c.fillStyle = '#fff'; c.fillRect(-0.32, 0.34, 0.64, 0.14); poly(c, [[-0.92, 0.78], [-0.74, 0.46], [-0.4, 0.46], [-0.4, 0.78]]); poly(c, [[0.92, 0.78], [0.74, 0.46], [0.4, 0.46], [0.4, 0.78]]);
      c.fillStyle = GOLD; c.beginPath(); c.moveTo(0, -0.6); c.quadraticCurveTo(0.55, -1.0, 0.7, -0.35); c.quadraticCurveTo(0.4, -0.55, 0, -0.55); c.fill(); c.fillRect(-0.5, 0.0, 1.0, 0.04);
    },
    knightE(c, k) { // 次世代騎士: 翼をもつ盾と金の十字・剣
      poly(c, [[-0.3, -0.25], [-0.95, -0.7], [-0.8, -0.28], [-0.96, 0.04], [-0.48, 0.08]]); poly(c, [[0.3, -0.25], [0.95, -0.7], [0.8, -0.28], [0.96, 0.04], [0.48, 0.08]]);
      c.beginPath(); c.moveTo(-0.38, -0.4); c.lineTo(0.38, -0.4); c.lineTo(0.38, 0.12); c.quadraticCurveTo(0.38, 0.6, 0, 0.88); c.quadraticCurveTo(-0.38, 0.6, -0.38, 0.12); c.closePath(); c.fill();
      c.fillStyle = GOLD; c.fillRect(-0.06, -0.3, 0.12, 0.8); c.fillRect(-0.26, -0.02, 0.52, 0.12); c.fillRect(-0.045, -0.9, 0.09, 0.5); poly(c, [[-0.045, -0.9], [0.045, -0.9], [0, -0.98]]);
    },
    rangerE(c, k) { // 次世代斥候: フードの射手と光る矢・大弓
      poly(c, [[-0.36, -0.08], [0, -0.78], [0.36, -0.08], [0.3, 0.2], [-0.3, 0.2]]); poly(c, [[-0.48, 0.85], [-0.3, 0.12], [0.3, 0.12], [0.48, 0.85]]);
      c.fillStyle = k; c.beginPath(); c.ellipse(0, -0.05, 0.13, 0.17, 0, 0, 7); c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 0.1; c.beginPath(); c.arc(0.05, 0.05, 0.78, -0.95, 0.95); c.stroke();
      c.lineWidth = 0.03; c.beginPath(); c.moveTo(0.05 + 0.78 * Math.cos(-0.95), 0.05 + 0.78 * Math.sin(-0.95)); c.lineTo(-0.2, 0.05); c.lineTo(0.05 + 0.78 * Math.cos(0.95), 0.05 + 0.78 * Math.sin(0.95)); c.stroke();
      c.strokeStyle = GOLD; c.lineWidth = 0.06; c.beginPath(); c.moveTo(-0.2, 0.05); c.lineTo(0.78, 0.05); c.stroke(); c.fillStyle = GOLD; poly(c, [[0.72, -0.05], [0.95, 0.05], [0.72, 0.15]]);
    },
    mageE(c, k) { // 次世代魔導士: 星の帽子・水晶の杖・浮かぶ魔力球
      poly(c, [[-0.52, -0.05], [0.52, -0.05], [0.14, -0.78], [0.02, -0.82]]); c.beginPath(); c.arc(0, 0.12, 0.2, 0, 7); c.fill(); poly(c, [[-0.5, 0.88], [-0.28, 0.2], [0.28, 0.2], [0.5, 0.88]]);
      c.fillStyle = k; c.fillRect(-0.46, -0.07, 0.92, 0.09); c.fillStyle = '#fff'; c.fillRect(0.6, -0.3, 0.07, 1.15);
      c.fillStyle = GOLD; poly(c, [[0.635, -0.78], [0.76, -0.52], [0.635, -0.26], [0.51, -0.52]]); c.beginPath(); c.arc(0.06, -0.86, 0.1, 0, 7); c.fill();
      c.beginPath(); c.arc(-0.72, 0.0, 0.08, 0, 7); c.arc(-0.62, -0.38, 0.06, 0, 7); c.arc(-0.78, 0.4, 0.05, 0, 7); c.fill();
    },
    healerE(c, k) { // 次世代癒し手: 光輪・司祭冠・十字の杖
      c.strokeStyle = GOLD; c.lineWidth = 0.07; c.beginPath(); c.ellipse(0, -0.78, 0.32, 0.1, 0, 0, 7); c.stroke();
      poly(c, [[-0.26, -0.28], [0, -0.64], [0.26, -0.28]]); c.beginPath(); c.arc(0, -0.12, 0.2, 0, 7); c.fill(); poly(c, [[-0.52, 0.88], [-0.3, 0.05], [0.3, 0.05], [0.52, 0.88]]);
      c.fillStyle = k; c.fillRect(-0.05, 0.16, 0.1, 0.42); c.fillRect(-0.17, 0.27, 0.34, 0.1);
      c.fillStyle = '#fff'; c.fillRect(0.64, -0.35, 0.06, 1.25); c.fillStyle = GOLD; c.fillRect(0.5, -0.28, 0.34, 0.07); c.fillRect(0.64, -0.5, 0.06, 0.4);
    },
    ballistaE(c, k) { // 次世代弩砲: 大弓と金の大矢
      c.strokeStyle = '#fff'; c.lineWidth = 0.12; c.beginPath(); c.moveTo(0.45, -0.6); c.quadraticCurveTo(0.95, 0.2, 0.45, 0.98); c.stroke();
      c.lineWidth = 0.035; c.beginPath(); c.moveTo(0.45, -0.6); c.lineTo(-0.3, 0.2); c.lineTo(0.45, 0.98); c.stroke();
      c.fillStyle = '#fff'; c.fillRect(-0.85, 0.14, 1.5, 0.12); poly(c, [[-0.85, 0.12], [-0.7, 0.0], [-0.5, 0.12]]);
      c.strokeStyle = GOLD; c.lineWidth = 0.07; c.beginPath(); c.moveTo(-0.3, 0.2); c.lineTo(0.78, 0.2); c.stroke(); c.fillStyle = GOLD; poly(c, [[0.74, 0.08], [0.98, 0.2], [0.74, 0.32]]);
      c.fillStyle = '#fff'; for (const x of [-0.55, 0.05]) { c.beginPath(); c.arc(x, 0.55, 0.2, 0, 7); c.fill(); } c.fillStyle = k; for (const x of [-0.55, 0.05]) { c.beginPath(); c.arc(x, 0.55, 0.08, 0, 7); c.fill(); }
      c.fillStyle = '#fff'; c.fillRect(-0.6, 0.26, 0.1, 0.22); c.fillRect(0.0, 0.26, 0.1, 0.22);
    },
    golemE(c, k) { // 次世代ゴーレム: 肩の棘・金の核・刻まれたルーン
      c.beginPath(); c.roundRect(-0.22, -0.8, 0.44, 0.3, 0.05); c.fill(); c.fillStyle = GOLD; c.fillRect(-0.14, -0.68, 0.28, 0.06); c.fillStyle = '#fff';
      poly(c, [[-0.88, -0.2], [-0.78, -0.62], [-0.58, -0.36], [-0.36, -0.46], [-0.36, -0.12]]); poly(c, [[0.88, -0.2], [0.78, -0.62], [0.58, -0.36], [0.36, -0.46], [0.36, -0.12]]);
      c.beginPath(); c.roundRect(-0.42, -0.46, 0.84, 0.84, 0.1); c.fill(); c.beginPath(); c.roundRect(-0.75, -0.18, 0.28, 0.7, 0.06); c.fill(); c.beginPath(); c.roundRect(0.47, -0.18, 0.28, 0.7, 0.06); c.fill();
      c.beginPath(); c.roundRect(-0.36, 0.38, 0.3, 0.46, 0.05); c.fill(); c.beginPath(); c.roundRect(0.06, 0.38, 0.3, 0.46, 0.05); c.fill();
      c.fillStyle = k; c.fillRect(-0.34, -0.3, 0.68, 0.04); c.fillRect(-0.34, 0.2, 0.68, 0.04); c.fillStyle = GOLD; poly(c, [[0, -0.2], [0.2, 0.02], [0, 0.24], [-0.2, 0.02]]);
    },
    wyvernE(c, k) { // 次世代ワイバーン: 大きな翼と棘の尾
      poly(c, [[-0.06, -0.1], [-0.96, -0.78], [-0.74, -0.22], [-0.98, -0.04], [-0.64, 0.16], [-0.82, 0.42], [-0.2, 0.24]]);
      poly(c, [[0.06, -0.1], [0.96, -0.78], [0.74, -0.22], [0.98, -0.04], [0.64, 0.16], [0.82, 0.42], [0.2, 0.24]]);
      c.beginPath(); c.ellipse(0, 0.12, 0.17, 0.4, 0, 0, 7); c.fill(); poly(c, [[-0.15, -0.2], [0, -0.62], [0.15, -0.2]]); poly(c, [[-0.12, -0.46], [-0.28, -0.74], [-0.04, -0.52]]); poly(c, [[0.12, -0.46], [0.28, -0.74], [0.04, -0.52]]);
      c.strokeStyle = '#fff'; c.lineWidth = 0.12; c.beginPath(); c.moveTo(0, 0.45); c.quadraticCurveTo(0.35, 0.72, 0.12, 0.92); c.stroke(); c.fillStyle = GOLD; poly(c, [[0.0, 0.9], [0.26, 0.98], [0.18, 0.78]]);
      c.beginPath(); c.arc(-0.06, -0.3, 0.04, 0, 7); c.arc(0.06, -0.3, 0.04, 0, 7); c.fill();
    },
    griffonE(c, k) { // 次世代グリフォン騎兵: 鷲の頭・羽根の翼・金の騎槍
      poly(c, [[-0.08, -0.05], [-0.96, -0.55], [-0.78, -0.3], [-0.98, -0.2], [-0.76, -0.02], [-0.92, 0.14], [-0.6, 0.2], [-0.2, 0.2]]);
      poly(c, [[0.08, -0.05], [0.96, -0.55], [0.78, -0.3], [0.98, -0.2], [0.76, -0.02], [0.92, 0.14], [0.6, 0.2], [0.2, 0.2]]);
      c.beginPath(); c.ellipse(0, 0.3, 0.24, 0.42, 0, 0, 7); c.fill(); c.beginPath(); c.arc(0, -0.34, 0.2, 0, 7); c.fill(); poly(c, [[-0.1, 0.62], [0, 0.95], [0.1, 0.62]]);
      c.fillStyle = GOLD; poly(c, [[0.12, -0.4], [0.36, -0.3], [0.12, -0.2]]); poly(c, [[-0.1, -0.52], [-0.02, -0.82], [0.08, -0.52]]); poly(c, [[0.04, -0.52], [0.16, -0.78], [0.2, -0.46]]);
      c.fillStyle = k; c.beginPath(); c.arc(0.02, -0.38, 0.04, 0, 7); c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 0.07; c.beginPath(); c.moveTo(-0.55, 0.75); c.lineTo(0.62, -0.6); c.stroke(); c.fillStyle = GOLD; poly(c, [[0.52, -0.55], [0.82, -0.82], [0.7, -0.5]]);
    },
    dragonE(c, k) { // 次世代竜騎兵: 棘の翼・二本角・炎のブレス
      poly(c, [[-0.05, -0.15], [-0.96, -0.82], [-0.8, -0.3], [-0.99, -0.1], [-0.76, 0.1], [-0.92, 0.36], [-0.26, 0.24]]);
      poly(c, [[0.05, -0.15], [0.96, -0.82], [0.8, -0.3], [0.99, -0.1], [0.76, 0.1], [0.92, 0.36], [0.26, 0.24]]);
      c.beginPath(); c.ellipse(0, 0.22, 0.26, 0.46, 0, 0, 7); c.fill(); poly(c, [[-0.18, -0.2], [-0.34, -0.7], [-0.04, -0.3]]); poly(c, [[0.18, -0.2], [0.34, -0.7], [0.04, -0.3]]);
      c.fillStyle = GOLD; poly(c, [[-0.16, 0.62], [0, 0.99], [0.16, 0.62]]); poly(c, [[-0.3, 0.55], [-0.2, 0.8], [-0.1, 0.6]]); poly(c, [[0.3, 0.55], [0.2, 0.8], [0.1, 0.6]]);
      c.fillStyle = k; c.beginPath(); c.arc(-0.09, -0.02, 0.05, 0, 7); c.arc(0.09, -0.02, 0.05, 0, 7); c.fill();
    },
  };
  // v0.6 追加の部隊
  ICONS.sniper = (c, k) => {   // 狙撃兵: 伏せた姿と長い狙撃銃
    c.beginPath(); c.ellipse(-0.1, 0.25, 0.55, 0.22, 0, 0, 7); c.fill(); c.beginPath(); c.arc(-0.55, 0.12, 0.2, 0, 7); c.fill();
    c.fillRect(-0.3, 0.05, 1.15, 0.1); c.fillRect(0.2, -0.1, 0.22, 0.12); c.fillStyle = k; c.beginPath(); c.arc(0.31, -0.04, 0.04, 0, 7); c.fill();
  };
  ICONS.atinf = (c, k) => {   // 対戦車兵: 肩にミサイル発射筒
    c.beginPath(); c.arc(0, -0.5, 0.22, 0, 7); c.fill(); c.beginPath(); c.roundRect(-0.28, -0.25, 0.56, 0.75, 0.15); c.fill();
    c.save(); c.translate(0.05, -0.22); c.rotate(-0.5); c.fillRect(-0.6, -0.1, 1.45, 0.2); c.fillStyle = k; c.fillRect(0.75, -0.06, 0.1, 0.12); c.restore();
    c.fillStyle = '#fff'; c.fillRect(-0.28, 0.5, 0.2, 0.35); c.fillRect(0.08, 0.5, 0.2, 0.35);
  };
  ICONS.wolf = (c, k) => {   // 狼騎兵: 狼の頭
    c.beginPath(); c.moveTo(-0.7, -0.75); c.lineTo(-0.35, -0.2); c.lineTo(0.35, -0.2); c.lineTo(0.7, -0.75); c.lineTo(0.72, 0.1); c.lineTo(0.25, 0.75); c.lineTo(0, 0.85); c.lineTo(-0.25, 0.75); c.lineTo(-0.72, 0.1); c.closePath(); c.fill();
    c.fillStyle = k; c.beginPath(); c.arc(-0.27, 0.0, 0.1, 0, 7); c.arc(0.27, 0.0, 0.1, 0, 7); c.fill(); c.beginPath(); c.moveTo(-0.1, 0.55); c.lineTo(0.1, 0.55); c.lineTo(0, 0.7); c.closePath(); c.fill();
  };
  ICONS.mortar = (c, k) => {   // 迫撃砲兵: 兵と斜めの筒
    c.beginPath(); c.arc(-0.3, -0.5, 0.22, 0, 7); c.fill(); c.fillRect(-0.5, -0.25, 0.4, 0.8);
    c.save(); c.translate(0.25, 0.55); c.rotate(-0.8); c.fillRect(-0.12, -0.9, 0.24, 1.0); c.restore(); c.fillRect(0.05, 0.5, 0.65, 0.12);
  };
  ICONS.commando = (c, k) => {   // 特殊部隊: ベレー帽とバイザー
    c.beginPath(); c.arc(0, -0.15, 0.45, 0, 7); c.fill(); c.beginPath(); c.moveTo(-0.55, -0.35); c.lineTo(0.2, -0.75); c.lineTo(0.55, -0.35); c.closePath(); c.fill(); c.fillRect(-0.5, 0.3, 1.0, 0.5);
    c.fillStyle = k; c.fillRect(-0.3, -0.2, 0.6, 0.12); c.fillRect(-0.15, 0.4, 0.3, 0.1);
  };
  ICONS.heavy = (c, k) => {   // 重戦車: 太い砲と大きな車体
    c.fillRect(-0.9, 0.0, 1.8, 0.6); c.fillRect(-0.55, -0.4, 1.1, 0.45); c.fillRect(0.2, -0.3, 0.85, 0.16);
    c.fillStyle = k; for (let i = -2; i <= 2; i++) { c.beginPath(); c.arc(i * 0.34, 0.45, 0.1, 0, 7); c.fill(); } c.fillRect(-0.5, -0.1, 0.5, 0.06);
  };
  ICONS.rail = (c, k) => {   // レールガン車: 車体の上に長い二本のレールと砲口の光
    c.fillRect(-0.85, 0.12, 1.7, 0.5); c.fillRect(-0.4, -0.15, 0.7, 0.3);
    c.save(); c.translate(-0.1, -0.05); c.rotate(-0.28); c.fillRect(-0.1, -0.2, 1.15, 0.1); c.fillRect(-0.1, -0.02, 1.15, 0.1); c.restore();
    c.fillStyle = k; for (let i = -2; i <= 2; i++) { c.beginPath(); c.arc(i * 0.32, 0.47, 0.09, 0, 7); c.fill(); }
    c.fillStyle = '#7fe9ff'; c.beginPath(); c.arc(0.98, -0.37, 0.14, 0, 7); c.fill();
  };
  ICONS.bombard = (c, k) => {   // 大臼砲: 低い車体に、真上へ向けた太く短い砲身と、落ちてくる弾
    c.fillRect(-0.85, 0.2, 1.7, 0.45); c.fillRect(-0.5, -0.05, 1.0, 0.3);
    c.save(); c.translate(-0.05, 0.0); c.rotate(-0.95); c.fillRect(-0.16, -0.75, 0.32, 0.8); c.fillRect(-0.24, -0.82, 0.48, 0.14); c.restore();
    c.fillStyle = k; for (let i = -2; i <= 2; i++) { c.beginPath(); c.arc(i * 0.32, 0.52, 0.09, 0, 7); c.fill(); }
    c.fillStyle = '#ffb347'; c.beginPath(); c.arc(0.92, -0.62, 0.15, 0, 7); c.fill(); c.beginPath(); c.arc(0.92, -0.62, 0.26, 0, 7); c.strokeStyle = '#ffb347'; c.lineWidth = 0.05; c.stroke();
  };
  ICONS.sorcerer = (c, k) => {   // 大魔導師: 大きな帽子と、直線に伸びる光の杖
    c.beginPath(); c.moveTo(-0.7, 0.0); c.lineTo(0.7, 0.0); c.lineTo(0.1, -0.95); c.closePath(); c.fill();
    c.beginPath(); c.arc(0, 0.3, 0.24, 0, 7); c.fill();
    c.beginPath(); c.moveTo(-0.38, 0.85); c.lineTo(-0.26, 0.48); c.lineTo(0.26, 0.48); c.lineTo(0.38, 0.85); c.closePath(); c.fill();
    c.fillStyle = k; c.fillRect(-0.5, -0.1, 1.0, 0.1);
    c.fillStyle = '#ff9ef0'; c.fillRect(0.5, -0.1, 0.5, 0.07); c.beginPath(); c.arc(0.62, -0.07, 0.13, 0, 7); c.fill();
  };
  ICONS.ewar = (c, k) => {   // 電子戦車: 車体とアンテナの皿、広がる電波
    c.fillRect(-0.85, 0.15, 1.7, 0.5); c.fillRect(-0.45, -0.1, 0.9, 0.3);
    c.fillRect(0.0, -0.55, 0.08, 0.5); c.beginPath(); c.moveTo(-0.35, -0.6); c.lineTo(0.43, -0.6); c.lineTo(0.04, -0.28); c.closePath(); c.fill();
    c.fillStyle = k; for (let i = -2; i <= 2; i++) { c.beginPath(); c.arc(i * 0.32, 0.5, 0.09, 0, 7); c.fill(); }
    c.strokeStyle = '#ffe14a'; c.lineWidth = 0.07; for (const r of [0.28, 0.5]) { c.beginPath(); c.arc(0.04, -0.62, r, -2.4, -0.75); c.stroke(); }
  };
  ICONS.pyro = (c, k) => {   // 爆裂魔導士: とんがり帽子と、頭上に掲げた燃える玉
    c.beginPath(); c.moveTo(-0.6, 0.05); c.lineTo(0.6, 0.05); c.lineTo(0.0, -0.8); c.closePath(); c.fill();
    c.beginPath(); c.arc(0, 0.3, 0.24, 0, 7); c.fill();
    c.beginPath(); c.moveTo(-0.38, 0.85); c.lineTo(-0.26, 0.5); c.lineTo(0.26, 0.5); c.lineTo(0.38, 0.85); c.closePath(); c.fill();
    c.fillStyle = k; c.fillRect(-0.45, -0.05, 0.9, 0.09);
    c.fillStyle = '#ff9a3c'; c.beginPath(); c.arc(0.62, -0.5, 0.2, 0, 7); c.fill(); c.fillStyle = '#ffe08a'; c.beginPath(); c.arc(0.62, -0.5, 0.1, 0, 7); c.fill();
  };
  ICONS.illusionist = (c, k) => {   // 幻術師: フードをかぶった姿と、渦巻く霧
    c.beginPath(); c.moveTo(-0.55, 0.85); c.lineTo(-0.35, -0.2); c.quadraticCurveTo(0, -0.95, 0.35, -0.2); c.lineTo(0.55, 0.85); c.closePath(); c.fill();
    c.fillStyle = k; c.beginPath(); c.ellipse(0, -0.05, 0.2, 0.26, 0, 0, 7); c.fill();
    c.fillStyle = '#c58bff'; c.beginPath(); c.arc(-0.07, -0.08, 0.05, 0, 7); c.arc(0.07, -0.08, 0.05, 0, 7); c.fill();
    c.strokeStyle = '#c58bff'; c.lineWidth = 0.07; c.beginPath(); c.arc(0.75, 0.2, 0.2, 0.5, 5.2); c.stroke(); c.beginPath(); c.arc(-0.75, 0.2, 0.2, 4.1, 8.8); c.stroke();
  };
  ICONS.siegetower = (c, k) => {   // 攻城塔: 櫓と二つの砲
    c.fillRect(-0.5, -0.35, 1.0, 1.0); c.fillRect(-0.62, -0.5, 0.24, 0.2); c.fillRect(-0.12, -0.5, 0.24, 0.2); c.fillRect(0.38, -0.5, 0.24, 0.2);
    c.fillStyle = k; c.fillRect(-0.2, 0.1, 0.4, 0.55); c.fillRect(-0.15, -0.2, 0.3, 0.1);
    c.fillStyle = '#fff'; c.save(); c.translate(0.45, -0.1); c.rotate(-0.4); c.fillRect(0, -0.07, 0.62, 0.14); c.restore(); c.save(); c.translate(-0.45, -0.1); c.rotate(0.4 + Math.PI); c.fillRect(0, -0.07, 0.62, 0.14); c.restore();
  };
  ICONS.phoenix = (c, k) => {   // 不死鳥: 広げた翼と尾羽
    c.beginPath(); c.moveTo(0, -0.55); c.lineTo(0.18, -0.2); c.lineTo(0.95, -0.55); c.lineTo(0.55, 0.05); c.lineTo(0.2, 0.15); c.lineTo(0.3, 0.8); c.lineTo(0, 0.45); c.lineTo(-0.3, 0.8); c.lineTo(-0.2, 0.15); c.lineTo(-0.55, 0.05); c.lineTo(-0.95, -0.55); c.lineTo(-0.18, -0.2); c.closePath(); c.fill();
    c.fillStyle = k; c.beginPath(); c.arc(0, -0.25, 0.1, 0, 7); c.fill();
  };
  ICONS.behemoth = (c, k) => {   // 巨獣: 大きな体と角
    c.beginPath(); c.ellipse(0, 0.2, 0.85, 0.5, 0, 0, 7); c.fill(); c.beginPath(); c.arc(0.55, -0.1, 0.3, 0, 7); c.fill();
    c.beginPath(); c.moveTo(0.45, -0.35); c.lineTo(0.35, -0.85); c.lineTo(0.62, -0.4); c.closePath(); c.fill(); c.beginPath(); c.moveTo(0.7, -0.3); c.lineTo(0.95, -0.75); c.lineTo(0.85, -0.2); c.closePath(); c.fill();
    c.fillRect(-0.6, 0.5, 0.18, 0.4); c.fillRect(-0.15, 0.55, 0.18, 0.35); c.fillRect(0.3, 0.5, 0.18, 0.4); c.fillStyle = k; c.beginPath(); c.arc(0.65, -0.12, 0.06, 0, 7); c.fill();
  };
  ICONS.archmage = (c, k) => {   // 大賢者: 長いローブと宙に浮く魔導書
    c.beginPath(); c.moveTo(-0.5, 0.9); c.lineTo(-0.3, -0.25); c.lineTo(0.3, -0.25); c.lineTo(0.5, 0.9); c.closePath(); c.fill(); c.beginPath(); c.arc(0, -0.45, 0.22, 0, 7); c.fill();
    c.beginPath(); c.moveTo(-0.3, -0.6); c.lineTo(0, -1.0); c.lineTo(0.3, -0.6); c.closePath(); c.fill(); c.fillStyle = k; c.fillRect(-0.28, -0.62, 0.56, 0.08);
    c.fillStyle = '#c58bff'; c.fillRect(0.55, 0.0, 0.4, 0.3); c.fillStyle = k; c.fillRect(0.74, 0.0, 0.03, 0.3);
  };
  ICONS.assassin = (c, k) => {   // 暗殺者: フードと二本の刃
    c.beginPath(); c.moveTo(-0.55, 0.85); c.lineTo(-0.4, -0.4); c.lineTo(0, -0.85); c.lineTo(0.4, -0.4); c.lineTo(0.55, 0.85); c.closePath(); c.fill();
    c.fillStyle = k; c.fillRect(-0.2, -0.4, 0.4, 0.14); c.beginPath(); c.moveTo(-0.8, 0.5); c.lineTo(-0.6, -0.2); c.lineTo(-0.5, 0.5); c.closePath(); c.fill(); c.beginPath(); c.moveTo(0.8, 0.5); c.lineTo(0.6, -0.2); c.lineTo(0.5, 0.5); c.closePath(); c.fill();
  };
  ICONS.banner = (c, k) => {   // 旗手: 兵士と高い旗竿・はためく旗
    c.beginPath(); c.arc(-0.3, -0.4, 0.2, 0, 7); c.fill();
    c.beginPath(); c.moveTo(-0.58, -0.15); c.lineTo(-0.02, -0.15); c.lineTo(0.05, 0.4); c.lineTo(-0.65, 0.4); c.closePath(); c.fill();
    c.fillRect(-0.58, 0.35, 0.18, 0.52); c.fillRect(-0.24, 0.35, 0.18, 0.52);
    c.fillRect(0.12, -0.98, 0.08, 1.85); c.beginPath(); c.moveTo(0.2, -0.95); c.quadraticCurveTo(0.55, -1.0, 0.92, -0.82); c.quadraticCurveTo(0.6, -0.62, 0.92, -0.42); c.quadraticCurveTo(0.55, -0.5, 0.2, -0.42); c.closePath(); c.fill();
    c.fillStyle = k; c.beginPath(); c.arc(0.52, -0.68, 0.09, 0, 7); c.fill(); c.fillRect(-0.4, -0.42, 0.06, 0.05);
  };
  ICONS.giant = (c, k) => {   // 巨人: 大きな体と棍棒
    c.beginPath(); c.arc(0, -0.5, 0.3, 0, 7); c.fill(); c.fillRect(-0.55, -0.2, 1.1, 0.8); c.fillRect(-0.4, 0.55, 0.3, 0.35); c.fillRect(0.1, 0.55, 0.3, 0.35);
    c.save(); c.translate(0.7, 0.1); c.rotate(0.4); c.fillRect(-0.12, -0.9, 0.24, 1.3); c.restore(); c.fillStyle = k; c.fillRect(-0.2, -0.55, 0.12, 0.1); c.fillRect(0.08, -0.55, 0.12, 0.1);
  };
  ICONS.spider = (c, k) => {   // 大蜘蛛: 丸い胴と8本の脚
    c.beginPath(); c.arc(0, 0.05, 0.42, 0, 7); c.fill(); c.beginPath(); c.arc(0, -0.45, 0.22, 0, 7); c.fill(); c.lineWidth = 0.12; c.strokeStyle = c.fillStyle;
    for (const s of [-1, 1]) for (const [dy, ey] of [[-0.2, -0.75], [0, -0.3], [0.2, 0.3], [0.35, 0.85]]) { c.beginPath(); c.moveTo(s * 0.35, dy); c.lineTo(s * 0.85, dy + (ey - dy) * 0.4); c.lineTo(s * 0.95, ey); c.stroke(); }
    c.fillStyle = k; c.beginPath(); c.arc(-0.08, -0.48, 0.04, 0, 7); c.arc(0.08, -0.48, 0.04, 0, 7); c.fill();
  };
  ICONS.catapult = (c, k) => {   // 投石器: 木の枠・腕・石
    c.fillRect(-0.8, 0.5, 1.6, 0.14); c.beginPath(); c.moveTo(-0.5, 0.5); c.lineTo(0, -0.1); c.lineTo(0.1, -0.1); c.lineTo(-0.35, 0.5); c.closePath(); c.fill();
    c.save(); c.translate(0.0, -0.05); c.rotate(-0.9); c.fillRect(-0.15, -0.07, 1.1, 0.14); c.restore(); c.beginPath(); c.arc(0.6, -0.78, 0.17, 0, 7); c.fill();
    c.beginPath(); c.arc(-0.45, 0.72, 0.16, 0, 7); c.arc(0.4, 0.72, 0.16, 0, 7); c.fill();
  };
  ICONS.convoy = (c, k) => {   // 輸送隊: トラックの荷台と運転席
    c.beginPath(); c.roundRect(-0.85, -0.3, 1.0, 0.65, 0.1); c.fill(); c.beginPath(); c.roundRect(0.2, -0.05, 0.65, 0.4, 0.1); c.fill();
    c.fillStyle = k; c.fillRect(0.45, 0.0, 0.3, 0.15); c.beginPath(); c.arc(-0.5, 0.45, 0.17, 0, 7); c.arc(0.55, 0.45, 0.17, 0, 7); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 0.08; c.beginPath(); c.arc(-0.5, 0.45, 0.17, 0, 7); c.arc(0.55, 0.45, 0.17, 0, 7); c.stroke();
  };
  ICONS.survivor = (c, k) => {   // 孤立部隊（救出）: 旗を振る兵士
    c.beginPath(); c.arc(-0.25, -0.45, 0.2, 0, 7); c.fill();
    c.beginPath(); c.moveTo(-0.5, -0.2); c.lineTo(0.0, -0.2); c.lineTo(0.05, 0.35); c.lineTo(-0.55, 0.35); c.closePath(); c.fill();
    c.fillRect(-0.5, 0.3, 0.18, 0.5); c.fillRect(-0.18, 0.3, 0.18, 0.5);
    c.save(); c.translate(-0.05, -0.15); c.rotate(-0.6); c.fillRect(0, -0.06, 0.55, 0.12); c.restore();
    c.fillRect(0.38, -0.95, 0.07, 0.75); c.beginPath(); c.moveTo(0.45, -0.95); c.lineTo(0.9, -0.8); c.lineTo(0.45, -0.62); c.closePath(); c.fill();
  };
  // 車両は円の中で小さく見えるので、少し大きく・上へ寄せる
  [['mechE', 1.15, -0.14], ['tankE', 1.15, -0.14], ['artE', 1.15, -0.14], ['mlrsE', 1.15, -0.14], ['aaE', 1.0, -0.02], ['scoutE', 1.0, 0.02]].forEach(([id, sc, dy]) => { const f = ICONS[id]; ICONS[id] = (c, k) => { c.save(); c.translate(0, dy); c.scale(sc, sc); f(c, k); c.restore(); }; });
  // c: Canvas 2D, (x,y) 中心, r 半径, k: 陣営色（くり抜き部分の色）。未定義の種類は頭文字のラベルで代替（例外を出さない）
  I.has = type => !!ICONS[type];
  I.draw = function (c, type, x, y, r, k) {
    c.save(); c.translate(x, y); c.scale(r, r); c.fillStyle = '#fff';
    const el = IK.UNITS[type] && IK.UNITS[type].elite;   // 上位ユニットは専用の絵＋金の枠線
    if (ICONS[type] || (el && ICONS[el])) {
      (ICONS[type] || ICONS[el])(c, k);
      if (el) { c.strokeStyle = GOLD; c.lineWidth = 0.06; c.beginPath(); c.arc(0, 0, 1.08, 0, 7); c.stroke(); }
    } else {
      const d = IK.UNITS[type], ch = d ? d.name.charAt(0) : '?';
      c.font = 'bold 1.3px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch, 0, 0.05);
    }
    c.restore();
  };
})(globalThis);
