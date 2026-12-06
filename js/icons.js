// ユニットのシルエット（Canvas で描く。画像ファイル不要）。単位座標 -1..1 を r 倍して描く。
(function (G) {
  const IK = G.IK, I = {};
  IK.icons = I;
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
    engineer(c, k) { // 工兵: ヘルメットとスパナ
      c.beginPath(); c.arc(0, -0.5, 0.26, 0, 7); c.fill(); c.beginPath(); c.arc(0, -0.58, 0.32, Math.PI, 0); c.fill(); c.fillRect(-0.4, -0.6, 0.8, 0.08);
      c.beginPath(); c.moveTo(-0.32, 0.75); c.lineTo(-0.24, -0.2); c.lineTo(0.24, -0.2); c.lineTo(0.32, 0.75); c.closePath(); c.fill();
      c.save(); c.translate(0.42, 0.55); c.rotate(-0.7); c.fillRect(-0.05, -1.0, 0.1, 1.0); c.beginPath(); c.arc(0, -1.02, 0.18, 0, 7); c.fill(); c.fillStyle = k; c.fillRect(-0.05, -1.25, 0.1, 0.2); c.restore();
    },
    medic(c, k) { // 衛生兵: 十字のバッグ
      c.beginPath(); c.arc(0, -0.5, 0.26, 0, 7); c.fill();
      c.beginPath(); c.moveTo(-0.32, 0.75); c.lineTo(-0.24, -0.2); c.lineTo(0.24, -0.2); c.lineTo(0.32, 0.75); c.closePath(); c.fill();
      c.fillRect(0.3, 0.05, 0.5, 0.5); c.fillStyle = k; c.fillRect(0.5, 0.12, 0.1, 0.36); c.fillRect(0.37, 0.25, 0.36, 0.1);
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
  };
  // c: Canvas 2D, (x,y) 中心, r 半径, k: 陣営色（くり抜き部分の色）。未定義の種類は頭文字のラベルで代替（例外を出さない）
  I.has = type => !!ICONS[type];
  I.draw = function (c, type, x, y, r, k) {
    c.save(); c.translate(x, y); c.scale(r, r); c.fillStyle = '#fff';
    if (ICONS[type]) ICONS[type](c, k);
    else {
      const d = IK.UNITS[type], ch = d ? d.name.charAt(0) : '?';
      c.font = 'bold 1.3px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch, 0, 0.05);
    }
    c.restore();
  };
})(globalThis);
