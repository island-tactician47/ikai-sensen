// Canvas 描画と座標変換。ゲームロジックは持たない。
(function (G) {
  const IK = G.IK, H = IK.hex, E = IK.engine, R = {}, S3 = Math.sqrt(3);
  IK.render = R;
  let cv, ctx, size = 20, pad = 6, dpr = 1, W = 0, Hh = 0;
  // 地形の絵（低コントラスト。部隊の円と選択表示が目立つように、線は薄く細く描く）
  // 地形テーマごとの地面の色（テーマ名・固定マップの id で引く）。無い地形は IK.TERRAIN の色
  const PAL_FOREST = { plain: '#8fae6a', forest: '#2b6a3c', mountain: '#7b756b' },
    PAL_MOUNTAIN = { plain: '#a79d84', forest: '#59744f', mountain: '#6f655d', water: '#5b86a6' },
    PAL_RIVER = { plain: '#aebc8c', forest: '#4a7a58', water: '#3d8fcb' },
    PAL_URBAN = { plain: '#a9a69d', forest: '#5d7861', city: '#cfc7b3', mountain: '#7f7a74' };
  const THEME_PAL = { forest: PAL_FOREST, mountain: PAL_MOUNTAIN, river: PAL_RIVER, urban: PAL_URBAN, mixed: null, lakeside: PAL_RIVER, wild: { plain: '#b8b284', forest: '#6b7f55' },
    plains: { plain: '#b4c088' }, peaks: PAL_MOUNTAIN, lake: PAL_RIVER, road: { plain: '#bfb08a', forest: '#5e7a55' }, isles: { plain: '#b0be8c', water: '#3d8fcb' }, ford: PAL_RIVER, pass: PAL_MOUNTAIN, town: PAL_URBAN, gate: { plain: '#9ba68a', mountain: '#756d66' } };
  R.themePal = id => THEME_PAL[id] || null;
  R.tileColor = (theme, t) => { const p = THEME_PAL[theme]; return (p && p[t]) || IK.TERRAIN[t].color; };
  const INK = 'rgba(15,22,15,.46)', SNOW = 'rgba(255,255,255,.5)';
  const SIL = 'rgba(32,38,52,.72)';
  const poly = (c, pts) => { c.beginPath(); pts.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.closePath(); c.fill(); };
  const cut = (c, bg, a, b, w, h) => { c.fillStyle = bg; c.fillRect(a, b, w, h); c.fillStyle = SIL; };
  function silhouette(x, y, z, s, t, f) {   // 単位座標 -1..1 で描く（1 = z）。抜きの色は、そのマスの地面の色
    const bg = s ? R.tileColor(s.theme, t) : IK.TERRAIN[t].color;
    ctx.save(); ctx.translate(x, y); ctx.scale(z, z); ctx.fillStyle = SIL; f(ctx, bg); ctx.restore();
  }
  function terrainArt(t, x, y, z, s, p) {
    ctx.lineWidth = Math.max(1, z * 0.07); ctx.strokeStyle = INK; ctx.fillStyle = INK; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (t === 'forest') {
      for (const [dx, dy, k] of [[-0.42, 0.18, 0.85], [0.4, 0.2, 0.85], [0, -0.1, 1]]) { const a = x + dx * z, b = y + dy * z, h = 0.5 * z * k;
        ctx.beginPath(); ctx.moveTo(a, b - h); ctx.lineTo(a - 0.3 * z * k, b + h * 0.55); ctx.lineTo(a + 0.3 * z * k, b + h * 0.55); ctx.closePath(); ctx.fill(); ctx.fillRect(a - 0.04 * z, b + h * 0.5, 0.08 * z, 0.16 * z); }
    } else if (t === 'mountain') {
      for (const [dx, k] of [[-0.38, 1.0], [0.32, 1.25]]) { const a = x + dx * z, b = y + 0.4 * z;
        ctx.beginPath(); ctx.moveTo(a - 0.5 * z * k, b); ctx.lineTo(a, b - 0.8 * z * k); ctx.lineTo(a + 0.5 * z * k, b); ctx.closePath(); ctx.fill();
        ctx.fillStyle = SNOW; ctx.beginPath(); ctx.moveTo(a - 0.14 * z * k, b - 0.56 * z * k); ctx.lineTo(a, b - 0.8 * z * k); ctx.lineTo(a + 0.14 * z * k, b - 0.56 * z * k); ctx.closePath(); ctx.fill(); ctx.fillStyle = INK; }
    } else if (t === 'water') {
      for (const dy of [-0.3, 0.05, 0.4]) { ctx.beginPath(); ctx.moveTo(x - 0.5 * z, y + dy * z);
        ctx.quadraticCurveTo(x - 0.25 * z, y + (dy - 0.14) * z, x, y + dy * z); ctx.quadraticCurveTo(x + 0.25 * z, y + (dy + 0.14) * z, x + 0.5 * z, y + dy * z); ctx.stroke(); }
    } else if (t === 'city') {   // 街: 屋根つきの家並み（司令部と同じ、濃い紺の単色シルエット。窓と扉は地面の色で抜く）
      silhouette(x, y, z, s, t, (c, bg) => {
        const house = (cx, base, w, h, door) => { c.fillRect(cx - w / 2, base - h, w, h); poly(c, [[cx - w * 0.62, base - h], [cx, base - h - w * 0.62], [cx + w * 0.62, base - h]]);
          cut(c, bg, cx - w * 0.28, base - h * 0.72, w * 0.2, w * 0.2); cut(c, bg, cx + w * 0.08, base - h * 0.72, w * 0.2, w * 0.2); if (door) cut(c, bg, cx - w * 0.1, base - h * 0.4, w * 0.2, h * 0.4); };
        house(-0.5, 0.55, 0.55, 0.45, true); house(0.52, 0.55, 0.6, 0.55, true); house(0.0, 0.2, 0.5, 0.4, false); c.fillRect(0.4, -0.5, 0.1, 0.3);
      });
    } else if (t === 'bridge') {   // 水の上の橋: 向き（岸から岸へ）に合わせて、板と欄干を描く
      let ang = 0;
      if (s && p) { const nb = H.DIRS.map(d => ({ q: p.q + d[0], r: p.r + d[1] })), land = n => { const k = H.key(n.q, n.r); return s.tiles[k] !== undefined && s.tiles[k] !== 'water'; };
        for (let i = 0; i < 3; i++) if (land(nb[i]) && land(nb[i + 3])) { const a = R.center(nb[i].q, nb[i].r), b = R.center(nb[i + 3].q, nb[i + 3].r); ang = Math.atan2(b.y - a.y, b.x - a.x); break; } }
      const L = size * 0.98, w = size * 0.3;
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.fillStyle = '#b08a58'; ctx.fillRect(-L, -w, 2 * L, 2 * w);
      ctx.strokeStyle = 'rgba(60,38,16,.55)'; ctx.lineWidth = Math.max(1, size * 0.05);
      for (let i = -5; i <= 5; i++) { ctx.beginPath(); ctx.moveTo(i * size * 0.17, -w); ctx.lineTo(i * size * 0.17, w); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(50,32,14,.9)'; ctx.lineWidth = Math.max(2, size * 0.09);
      ctx.beginPath(); ctx.moveTo(-L, -w); ctx.lineTo(L, -w); ctx.moveTo(-L, w); ctx.lineTo(L, w); ctx.stroke();
      ctx.restore();
    } else if (t === 'plain') {
      ctx.lineWidth = Math.max(1, z * 0.05); for (const [dx, dy] of [[-0.36, 0.16], [0.2, -0.14], [0.38, 0.3], [-0.12, 0.38]]) { ctx.beginPath(); ctx.moveTo(x + dx * z, y + dy * z); ctx.lineTo(x + dx * z - 0.07 * z, y + dy * z - 0.2 * z); ctx.moveTo(x + dx * z, y + dy * z); ctx.lineTo(x + dx * z + 0.07 * z, y + dy * z - 0.2 * z); ctx.stroke(); }
    } else if (t === 'fort') {   // 砦: 銃眼のある城壁とアーチの門
      silhouette(x, y, z, s, t, (c, bg) => {
        c.fillRect(-0.85, -0.1, 1.7, 0.75); for (let i = 0; i < 5; i++) c.fillRect(-0.85 + i * 0.35, -0.32, 0.22, 0.24);
        cut(c, bg, -0.2, 0.15, 0.4, 0.5); c.fillStyle = bg; c.beginPath(); c.arc(0, 0.15, 0.2, Math.PI, 0); c.fill(); c.fillStyle = SIL;
        for (const px of [-0.6, 0.45]) cut(c, bg, px, 0.12, 0.13, 0.2);
      });
    }
  }

  // 倍率（v0.19 で連続に）: マスの大きさ size を直接持つ。標準＝今までの大きさ（小さい地図は盤に収まる大きさ、広い地図は 22）。
  // 全体＝地図全部が盤に収まる大きさ。縮小は min(全体, 標準)×0.6 まで、拡大は max(44, 標準×2) まで。ボタン・2本指のピンチ・Ctrl＋ホイールで変える
  const ZP = [0, 14, 22, 32, 44], ZSMALL = [1, 1, 1, 1.45, 2], STEP = 1.25;
  let zs = null;   // null＝標準
  const bigMap = () => IK.W > 9 || IK.H > 11;
  function fitSize() {   // 地図全部が盤に収まる大きさ
    const b = cv && cv.parentElement, w = Math.min((b && b.clientWidth) || 390, 560), ah = b ? b.clientHeight : 0;
    let f = Math.floor((w - pad * 2) / (S3 * (IK.W + 0.5)) * 10) / 10;
    if (ah > 120) f = Math.min(f, Math.floor((ah - pad * 2) / (1.5 * (IK.H - 1) + 2) * 10) / 10);
    return Math.max(4, f);
  }
  R.zoomFit = fitSize;
  R.zoomStd = () => bigMap() ? Math.max(ZP[2], fitSize()) : fitSize();
  R.zoomLo = () => Math.max(4, Math.round(Math.min(fitSize(), R.zoomStd()) * 0.6 * 10) / 10);
  R.zoomHi = () => Math.max(ZP[4], Math.round(R.zoomStd() * 2 * 10) / 10);
  R.zoomSize = () => zs === null ? R.zoomStd() : Math.max(R.zoomLo(), Math.min(R.zoomHi(), zs));
  R.zoomName = () => { const v = R.zoomSize(), f = fitSize(), sd = R.zoomStd(); if (zs === null || Math.abs(v - sd) < 0.05) return '標準'; if (bigMap() && Math.abs(v - f) < 0.05) return '全体'; return Math.round(v / sd * 100) + '%'; };
  R.zoomAtLo = () => R.zoomSize() <= R.zoomLo() + 0.05;
  R.zoomAtHi = () => R.zoomSize() >= R.zoomHi() - 0.05;
  R.zoomIsStd = () => zs === null || Math.abs(R.zoomSize() - R.zoomStd()) < 0.05;
  R.resetZoom = () => { zs = null; };
  // 盤の見えている範囲の点 (ax, ay)（省略時は真ん中）が、地図のどこ（0〜1 の割合）にあたるか
  R.zoomFrac = function (ax, ay) {
    const b = cv.parentElement; if (!b) return { x: 0.5, y: 0.5, ax: 0, ay: 0 };
    const cx = ax === undefined ? b.clientWidth / 2 : ax, cy = ay === undefined ? b.clientHeight / 2 : ay;
    return { x: W ? (cx - cv.offsetLeft + b.scrollLeft) / W : 0.5, y: Hh ? (cy - cv.offsetTop + b.scrollTop) / Hh : 0.5, ax: cx, ay: cy };
  };
  // 大きさを v にして、地図の割合 f の所を盤の点 (ax, ay) に合わせる（ピンチは指の動きで盤も動かす）
  R.zoomPin = function (v, f, ax, ay) {
    v = Math.max(R.zoomLo(), Math.min(R.zoomHi(), v));
    if (Math.abs(v - R.zoomSize()) >= 0.01) { zs = Math.abs(v - R.zoomStd()) < 0.05 ? null : v; R.layout(); }
    const b = cv.parentElement; if (b) { b.scrollLeft = Math.max(0, cv.offsetLeft + f.x * W - ax); b.scrollTop = Math.max(0, cv.offsetTop + f.y * Hh - ay); }
  };
  // 大きさを v にする。ax, ay は保つ点（盤の見えている範囲の中の座標。省略時は真ん中）。変わったら true
  R.zoomTo = function (v, ax, ay) {
    v = Math.max(R.zoomLo(), Math.min(R.zoomHi(), v)); if (Math.abs(v - R.zoomSize()) < 0.01) return false;
    const f = R.zoomFrac(ax, ay); R.zoomPin(v, f, f.ax, f.ay); return true;
  };
  // ボタンの 1 段: ×1.25（全体・標準をまたぐときはそこで止まる）
  R.zoomStep = function (dir) {
    const v = R.zoomSize(), marks = [R.zoomStd()].concat(bigMap() ? [fitSize()] : []);
    let nv = dir > 0 ? v * STEP : v / STEP;
    for (const m of marks) if (dir > 0 ? (v < m - 0.05 && nv > m * 0.92) : (v > m + 0.05 && nv < m * 1.08)) nv = m;   // 近くまで来たら全体・標準にそろえる
    return R.zoomTo(Math.round(nv * 10) / 10);
  };
  // 旧来の段（撮影用 ?zoom=0〜4）: 0=全体、1〜4=14／22（標準）／32／44（小さい地図は標準×1／1／1.45／2）
  R.setZoom = function (zi) {
    zi = Math.max(0, Math.min(4, zi | 0));
    const v = zi === 0 ? fitSize() : bigMap() ? ZP[zi] : fitSize() * ZSMALL[Math.max(2, zi)];
    return R.zoomTo(v);
  };
  R.init = function (canvas) { cv = canvas; ctx = cv.getContext('2d'); R.layout(); };
  R.layout = function () {
    size = R.zoomSize();   // 盤の高さは画面から決まる（ボタンが画面の外に出ない）。大きさは倍率（R.zoomTo）
    if (cv.parentElement) cv.parentElement.classList.toggle('scroll', size > fitSize() + 0.05);
    W = Math.ceil(S3 * size * (IK.W + 0.5) + pad * 2);
    Hh = Math.ceil(size * (1.5 * (IK.H - 1) + 2) + pad * 2);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (W * Hh * dpr * dpr > 14e6) dpr = Math.max(1, Math.sqrt(14e6 / (W * Hh)));   // 極大マップを特大で見るときなど、キャンバスが大きすぎる（iOS は約 1670 万画素まで）ときは解像度を下げる
    cv.width = W * dpr; cv.height = Hh * dpr; cv.style.width = W + 'px'; cv.style.height = Hh + 'px';
  };
  R.center = function (q, r) {
    const o = H.toOffset(q, r);
    return { x: pad + S3 * size * (o.c + 0.5 * (o.row & 1)) + S3 * size / 2, y: pad + size * (1.5 * o.row + 1) };
  };
  // 部隊の見た目の中心（複数マスは重心）
  R.unitCenter = function (u) {
    const cs = E.cells(u); let x = 0, y = 0;
    for (const c of cs) { const p = R.center(c.q, c.r); x += p.x; y += p.y; }
    return { x: x / cs.length, y: y / cs.length };
  };
  R.size = () => size;
  // 盤（スクロール領域）を、指定の点が中央付近に来るように動かす。force=false なら見えていないときだけ
  R.focus = function (x, y, force) {
    const b = cv.parentElement; if (!b || b.scrollWidth <= b.clientWidth + 1 && b.scrollHeight <= b.clientHeight + 1) return;
    const mx = b.clientWidth * 0.2, my = b.clientHeight * 0.2;
    const out = x < b.scrollLeft + mx || x > b.scrollLeft + b.clientWidth - mx || y < b.scrollTop + my || y > b.scrollTop + b.clientHeight - my;
    if (force || out) { b.scrollLeft = Math.max(0, x - b.clientWidth / 2); b.scrollTop = Math.max(0, y - b.clientHeight / 2); }
  };
  R.pick = function (clientX, clientY) {
    const b = cv.getBoundingClientRect(), x = (clientX - b.left) * (W / b.width) - pad - S3 * size / 2, y = (clientY - b.top) * (Hh / b.height) - pad - size;
    const fq = (S3 / 3 * x - y / 3) / size, fr = (2 / 3 * y) / size;
    let rq = Math.round(fq), rr = Math.round(fr), rs = Math.round(-fq - fr);
    const dq = Math.abs(rq - fq), dr = Math.abs(rr - fr), ds = Math.abs(rs + fq + fr);
    if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs;
    return H.inMap(rq, rr) ? { q: rq, r: rr } : null;
  };
  function hexPath(x, y, s) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = Math.PI / 180 * (60 * i - 30); ctx.lineTo(x + s * Math.cos(a), y + s * Math.sin(a)); }
    ctx.closePath();
  }

  // view: { sel, reach:{key:1}, targets:[unit], forecast:{id:text}, fx:[...], now, vis, viewSide, pos:{id:{x,y}}, hidden:{id:1}, tint, lost:[見失った敵の最後の位置] }
  // 速さ（v0.21.2）: 大きい盤（極大・拡大したとき）は、画面に見えている範囲（と、その周りに画面の 15%ずつ）だけを描く。範囲の外は前回のまま。
  // 見える範囲が描いた範囲から出そうになったら、UI がスクロールで R.needsRedraw() を見て描き直す。小さい盤・スクロールしない盤は今までどおり全部描く
  let drawn = null;   // 前回描いた範囲 { x0, y0, x1, y1 }（盤の絵の座標）。null は全体
  function viewBox() {
    const b = cv && cv.parentElement;
    if (!b || !b.classList.contains('scroll') || W * Hh < 600000 || !b.clientWidth || !b.clientHeight) return null;
    const ox = cv.offsetLeft, oy = cv.offsetTop, vx = b.scrollLeft - ox, vy = b.scrollTop - oy;
    return { vx0: vx, vy0: vy, vx1: vx + b.clientWidth, vy1: vy + b.clientHeight };
  }
  R.needsRedraw = function () {
    if (!drawn) return false;
    const v = viewBox(); if (!v) return false;
    return (v.vx0 < drawn.x0 && drawn.x0 > 0) || (v.vy0 < drawn.y0 && drawn.y0 > 0) || (v.vx1 > drawn.x1 && drawn.x1 < W) || (v.vy1 > drawn.y1 && drawn.y1 < Hh);
  };
  R.draw = function (s, view) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    let cull = null; const vb = viewBox();
    if (vb) {
      const mx = (vb.vx1 - vb.vx0) * 0.15 + size * 2, my = (vb.vy1 - vb.vy0) * 0.15 + size * 2;
      const x0 = Math.max(0, Math.floor(vb.vx0 - mx)), y0 = Math.max(0, Math.floor(vb.vy0 - my)), x1 = Math.min(W, Math.ceil(vb.vx1 + mx)), y1 = Math.min(Hh, Math.ceil(vb.vy1 + my));
      if (x1 > x0 && y1 > y0 && (x1 - x0) * (y1 - y0) < W * Hh * 0.8) cull = { x0, y0, x1, y1 };
    }
    drawn = cull;
    if (cull) { ctx.save(); ctx.beginPath(); ctx.rect(cull.x0, cull.y0, cull.x1 - cull.x0, cull.y1 - cull.y0); ctx.clip(); ctx.clearRect(cull.x0, cull.y0, cull.x1 - cull.x0, cull.y1 - cull.y0); }
    else ctx.clearRect(0, 0, W, Hh);
    const far = (x, y, m) => cull && (x < cull.x0 - m || x > cull.x1 + m || y < cull.y0 - m || y > cull.y1 + m);   // 描く範囲の外か（m は部隊などの大きさの余裕）
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let row = 0; row < IK.H; row++) for (let c = 0; c < IK.W; c++) {
      const p = H.fromOffset(c, row), k = H.key(p.q, p.r), t = s.tiles[k], ce = R.center(p.q, p.r);
      if (!t) continue;   // 別の広さの戦闘に切り替わった直後の再描画で落ちない
      if (far(ce.x, ce.y, size * 2)) continue;
      hexPath(ce.x, ce.y, size * 0.98);
      ctx.fillStyle = R.tileColor(s.theme, t === 'bridge' ? 'water' : t); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 1; ctx.stroke();
      terrainArt(t, ce.x, ce.y, size * 0.62, s, p);
      if (view.vis && !view.vis.has(k)) { hexPath(ce.x, ce.y, size * 0.98); ctx.fillStyle = 'rgba(8,12,22,.5)'; ctx.fill(); }
      if (view.danger && view.danger.has(k)) { hexPath(ce.x, ce.y, size * 0.98); ctx.fillStyle = 'rgba(255,70,40,.20)'; ctx.fill(); hexPath(ce.x, ce.y, size * 0.8); ctx.strokeStyle = 'rgba(255,120,95,.55)'; ctx.lineWidth = 1; ctx.stroke(); }   // 敵の射程（ボタン）
      if (view.threat && (view.threat.move.has(k) || view.threat.hit.has(k))) { const mv = view.threat.move.has(k); hexPath(ce.x, ce.y, size * 0.9); if (mv) { ctx.fillStyle = 'rgba(255,90,70,.32)'; ctx.fill(); } ctx.strokeStyle = mv ? 'rgba(255,150,130,.8)' : 'rgba(255,80,60,.9)'; ctx.lineWidth = mv ? 1 : 2; ctx.stroke(); }   // タップした敵：動ける所（塗り）と撃てる所（枠）
      if (view.reach && view.reach[k] !== undefined) { hexPath(ce.x, ce.y, size * 0.98); ctx.fillStyle = 'rgba(90,170,255,.30)'; ctx.fill(); ctx.strokeStyle = 'rgba(150,205,255,.85)'; ctx.lineWidth = 1.5; ctx.stroke();
        if (view.zoc && view.zoc.has(k)) { hexPath(ce.x, ce.y, size * 0.98); ctx.fillStyle = 'rgba(255,90,80,.28)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,130,120,.9)'; ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]); } }
    }
    if (E.rallyOn(s)) {   // 旗手の鼓舞（§9y）: 見えている旗手の周囲 IK.RALLY_R マスを金の点線の網で
      const seen = new Set();
      for (const u of s.units) if (IK.UNITS[u.type].rally && !u.dorm && !(view.vis && u.side !== view.viewSide && !E.canSee(s, view.viewSide, u))) for (const c of H.ring(u, 0, IK.RALLY_R)) seen.add(H.key(c.q, c.r));
      for (const k of seen) { const [q, r] = k.split(',').map(Number); if (!H.inMap(q, r) || !s.tiles[k]) continue; const ce = R.center(q, r); hexPath(ce.x, ce.y, size * 0.84); ctx.fillStyle = 'rgba(255,207,74,.07)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,207,74,.5)'; ctx.lineWidth = 1; ctx.setLineDash([3, 4]); ctx.stroke(); ctx.setLineDash([]); }
    }
    // 本陣と占領地点
    { const ce = R.center(s.hq.q, s.hq.r);
      hexPath(ce.x, ce.y, size * 0.92); ctx.lineWidth = 3; ctx.strokeStyle = '#7fb2ff'; ctx.stroke();
      ctx.save(); ctx.globalAlpha = 0.55; IK.icons.draw(ctx, 'hq', ce.x, ce.y, size * 0.5, '#2a3140'); ctx.restore(); }
    for (const p of s.mission.points || []) {
      const ce = R.center(p.q, p.r);
      hexPath(ce.x, ce.y, size * 0.92); ctx.lineWidth = 3; ctx.setLineDash(p.owner ? [] : [4, 3]);
      ctx.strokeStyle = p.owner === 'blue' ? '#7fb2ff' : p.owner === 'red' ? '#ff8a7a' : '#fff4c2'; ctx.stroke(); ctx.setLineDash([]);
    }
    for (const p of s.mission.exit || []) {   // 出口（護衛・脱出）
      const ce = R.center(p.q, p.r); hexPath(ce.x, ce.y, size * 0.92); ctx.fillStyle = 'rgba(255,207,74,.22)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ffcf4a'; ctx.stroke();
      ctx.fillStyle = '#ffcf4a'; ctx.font = 'bold ' + (size * 0.55) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('出', ce.x, ce.y + size * 0.2);
    }
    if (s.mission.target) {   // 敵司令部（強襲）
      const p = s.mission.target, ce = R.center(p.q, p.r); hexPath(ce.x, ce.y, size * 0.92); ctx.fillStyle = 'rgba(255,90,80,.2)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ff6a5a'; ctx.stroke();
      ctx.fillStyle = '#ff9d92'; ctx.font = 'bold ' + (size * 0.5) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('司', ce.x, ce.y + size * 0.18);
    }
    if (s.mission.type === 'rescue') {   // 救出（§9w）: 合流したら、連れ帰る先（本陣と周囲 1 マス）を金の点線で
      const c = E.get(s, s.mission.survId);
      if (c && !c.strand) for (const p of H.ring(s.hq, 0, 1)) { if (!H.inMap(p.q, p.r)) continue; const ce = R.center(p.q, p.r); hexPath(ce.x, ce.y, size * 0.9); ctx.fillStyle = 'rgba(255,207,74,.14)'; ctx.fill(); ctx.lineWidth = 2; ctx.setLineDash([5, 3]); ctx.strokeStyle = '#ffcf4a'; ctx.stroke(); ctx.setLineDash([]); }
    }
    if (view.beam) for (let dir = 0; dir < 6; dir++) {   // チャージ武器: 6 方向の直線（選んだ方向は濃く）
      const pick = view.beam.dir === dir;
      for (const c of E.beamCells(s, view.beam.from, dir)) { const p = R.center(c.q, c.r); hexPath(p.x, p.y, size * 0.9); ctx.fillStyle = pick ? 'rgba(120,230,255,.45)' : 'rgba(120,230,255,.16)'; ctx.fill(); ctx.strokeStyle = pick ? '#7fe9ff' : 'rgba(120,230,255,.45)'; ctx.lineWidth = pick ? 2 : 1; ctx.stroke(); }
    }
    if (view.burst) {   // 着弾点指定: 射程内のマスを薄く、選んだ着弾点とその周囲 1 マスを濃く（中心は太い枠）
      const b = view.burst, pick = b.at ? E.burstZone(b.at.q, b.at.r) : [];
      for (const c of E.burstCenters(s, b.from)) { const p = R.center(c.q, c.r); hexPath(p.x, p.y, size * 0.9); ctx.fillStyle = 'rgba(255,170,60,.12)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,170,60,.4)'; ctx.lineWidth = 1; ctx.stroke(); }
      for (const c of pick) { const p = R.center(c.q, c.r), mid = c.q === b.at.q && c.r === b.at.r; hexPath(p.x, p.y, size * 0.9); ctx.fillStyle = mid ? 'rgba(255,140,50,.5)' : 'rgba(255,170,60,.3)'; ctx.fill(); ctx.strokeStyle = '#ffb347'; ctx.lineWidth = mid ? 3 : 1.5; ctx.stroke(); }
    }
    if (view.boomAt) for (const c of H.ring(view.boomAt, 0, 1)) { const p = R.center(c.q, c.r); hexPath(p.x, p.y, size * 0.9); ctx.fillStyle = 'rgba(255,140,50,.28)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,160,70,.9)'; ctx.lineWidth = 2; ctx.stroke(); }   // 自爆の範囲（周囲 1 マス）
    if (view.ghost) { const g = R.center(view.ghost.q, view.ghost.r); hexPath(g.x, g.y, size * 0.9); ctx.fillStyle = 'rgba(255,214,90,.28)'; ctx.fill(); ctx.strokeStyle = '#ffd65a'; ctx.lineWidth = 2.5; ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]);
      ctx.save(); ctx.globalAlpha = 0.7; IK.icons.draw(ctx, 'decoy', g.x, g.y, size * 0.5, IK.SIDES.blue.color); ctx.restore(); }   // デコイを置くマス（選択中）
    for (const u of s.units) if (u.tur && !(view.vis && u.side !== view.viewSide && !E.canSee(s, view.viewSide, u))) u.tur.forEach((T, i) => {   // ボスの砲塔の狙い（赤い直線）
      if (T.aim === null) return;
      for (const c of E.turCells(s, u, i, T.aim)) { const p = R.center(c.q, c.r); hexPath(p.x, p.y, size * 0.9); ctx.fillStyle = 'rgba(255,60,50,.30)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,90,80,.9)'; ctx.lineWidth = 2; ctx.stroke(); }
    });
    if (view.lost) for (const g of view.lost) {   // 見失った敵の最後の位置: 薄い絵・点線の輪・「?」（古いほど薄く）
      const cs = E.cellsAt(g.type, g.q, g.r), big = cs.length > 1, rad = size * (big ? 0.95 : 0.66), col = IK.SIDES[g.side].color;
      let x = 0, y = 0; for (const c of cs) { const p = R.center(c.q, c.r); x += p.x; y += p.y; } x /= cs.length; y /= cs.length;
      const old = s.turn - g.turn >= 2;
      ctx.save(); ctx.globalAlpha = old ? 0.28 : 0.42;
      ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fillStyle = col; ctx.fill();
      IK.icons.draw(ctx, g.type, x, y - size * 0.06, rad * 0.76, col);
      ctx.globalAlpha = old ? 0.55 : 0.85; ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.setLineDash([4, 3]); ctx.strokeStyle = '#ffd7d2'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]);
      const bx = x + rad * 0.72, by = y - rad * 0.72; ctx.beginPath(); ctx.arc(bx, by, size * 0.26, 0, 7); ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fill();
      ctx.font = 'bold ' + (size * 0.4) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd7d2'; ctx.fillText('?', bx, by + size * 0.02);
      ctx.restore();
    }
    for (const u of s.units) {
      if (view.vis && u.side !== view.viewSide && !E.canSee(s, view.viewSide, u)) continue; // 視界の外の敵は描かない
      if (view.hidden && view.hidden[u.id]) continue;
      const d = IK.UNITS[u.type], col = IK.SIDES[u.side].color, active = u.side === s.side && !u.done && !s.winner;
      const ov = view.pos && view.pos[u.id], ce = ov || R.unitCenter(u), cs = E.cells(u), big = cs.length > 1;
      if (far(ce.x, ce.y, size * 6)) continue;   // 範囲の外の部隊は描かない（複数マスのボスや砲塔の札まで余裕を持つ）
      ctx.globalAlpha = (u.side === s.side && u.done) ? 0.5 : 1;
      if (big && !ov) for (const c of cs) { const p = R.center(c.q, c.r); hexPath(p.x, p.y, size * 0.96); ctx.fillStyle = col; ctx.globalAlpha *= 0.55; ctx.fill(); ctx.globalAlpha = (u.side === s.side && u.done) ? 0.5 : 1; }
      const rad = size * (big ? 0.95 : 0.66);
      ctx.beginPath(); ctx.arc(ce.x, ce.y, rad, 0, 7); ctx.fillStyle = col; ctx.fill();
      ctx.lineWidth = (view.sel === u) ? 3 : (active ? 2 : 1); ctx.strokeStyle = view.sel === u ? '#fff' : (active ? '#ffe9a0' : 'rgba(0,0,0,.6)'); ctx.stroke();
      if (d.fly) { ctx.beginPath(); ctx.arc(ce.x, ce.y, rad + size * 0.1, 0, 7); ctx.setLineDash([3, 3]); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]); }
      if (d.boss) { ctx.beginPath(); ctx.arc(ce.x, ce.y, rad + size * 0.2, 0, 7); ctx.strokeStyle = '#ffcf4a'; ctx.lineWidth = 2; ctx.stroke(); }
      if (u.tur) u.tur.forEach((T, i) => {   // 砲塔のマス: 橙の枠と溜めの札
        const p = R.center(E.turPos(u, i).q, E.turPos(u, i).r), rdy = T.chg >= d.turrets[i].charge;
        hexPath(p.x, p.y, size * 0.8); ctx.strokeStyle = T.aim !== null ? '#ff3b30' : '#ffb347'; ctx.lineWidth = rdy ? 3.5 : 2; ctx.stroke();
        ctx.font = 'bold ' + (size * 0.4) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#000'; ctx.fillText(T.aim !== null ? '狙' : T.chg + '/' + d.turrets[i].charge, p.x, p.y + size * 0.62);
        ctx.fillStyle = T.aim !== null ? '#ff8a80' : '#ffd9a0'; ctx.fillText(T.aim !== null ? '狙' : T.chg + '/' + d.turrets[i].charge, p.x, p.y + size * 0.6);
      });
      if (E.chargeOf(u)) {   // チャージ: 溜め中は細い点線、発射できるときは太い水色の枠と札
        const rdy = (u.chg || 0) >= E.chargeOf(u).charge; ctx.beginPath(); ctx.arc(ce.x, ce.y, rad + size * 0.14, 0, 7); ctx.strokeStyle = '#7fe9ff'; ctx.lineWidth = rdy ? 4 : 1.5; ctx.setLineDash(rdy ? [] : [5, 3]); ctx.stroke(); ctx.setLineDash([]);
        ctx.font = 'bold ' + (size * 0.46) + 'px sans-serif'; ctx.textAlign = 'center'; const tx = rdy ? '発射可' : '溜' + (u.chg || 0) + '/' + E.chargeOf(u).charge, tw2 = ctx.measureText(tx).width + 6;
        ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fillRect(ce.x - tw2 / 2, ce.y - rad - size * 0.6, tw2, size * 0.46); ctx.fillStyle = '#7fe9ff'; ctx.fillText(tx, ce.x, ce.y - rad - size * 0.24);
      }
      IK.icons.draw(ctx, u.type, ce.x, ce.y - size * 0.06, rad * 0.76, col);
      if (d.rescue) {   // 孤立部隊の札: 合流前は「救」、合流後は「帰」
        const bx = ce.x + rad * 0.72, by = ce.y - rad * 0.72; ctx.save(); ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(bx, by, size * 0.28, 0, 7); ctx.fillStyle = '#ffcf4a'; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 1; ctx.stroke();
        ctx.font = 'bold ' + (size * 0.36) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#2a1d00'; ctx.fillText(u.strand ? '救' : '帰', bx, by + size * 0.13); ctx.restore();
      }
      if (d.weak && view.sel && view.sel.side !== u.side) { const wc = R.center(u.q + d.weak[0], u.r + d.weak[1]); ctx.beginPath(); ctx.arc(wc.x, wc.y, size * 0.2, 0, 7); ctx.fillStyle = '#ffe14a'; ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.stroke(); }
      const frac = Math.max(0, u.hp / u.maxhp), bw = size * (big ? 1.6 : 1), by = ce.y + rad * 0.78;
      ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(ce.x - bw / 2, by, bw, size * 0.2);
      ctx.fillStyle = frac > 0.5 ? '#6fd36f' : frac > 0.25 ? '#e6c84a' : '#e66a4a'; ctx.fillRect(ce.x - bw / 2, by, bw * frac, size * 0.2);
      if (d.heads) { // ヒュドラの首の数
        ctx.font = 'bold ' + (size * 0.5) + 'px sans-serif'; ctx.textAlign = 'center'; const tx = '首' + u.heads + '/' + d.heads, tw = ctx.measureText(tx).width + 6;
        ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(ce.x - tw / 2, ce.y - rad - size * 0.55, tw, size * 0.5); ctx.fillStyle = u.heads < d.heads ? '#ffb199' : '#fff'; ctx.fillText(tx, ce.x, ce.y - rad - size * 0.16);
      }
      ctx.globalAlpha = 1;
    }
    const ev = s.opts && s.opts.event; // 戦場イベントの色味
    if (ev === 'fog' || ev === 'storm' || ev === 'night' || ev === 'rain') { ctx.fillStyle = ev === 'fog' ? 'rgba(225,230,240,.10)' : ev === 'night' ? 'rgba(10,15,45,.30)' : ev === 'rain' ? 'rgba(40,60,100,.20)' : 'rgba(30,40,80,.16)'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); }
    if (view.targets) for (const t of view.targets) {
      for (const c of E.cells(t)) { const p = R.center(c.q, c.r); hexPath(p.x, p.y, size * 0.95); ctx.strokeStyle = view.supplyMode ? '#3ddc84' : ((view.beam || view.burst) && t.side === (view.beam || view.burst).from.side) ? '#ff2bd6' : '#ff3b30'; ctx.lineWidth = 3; ctx.stroke(); }
      const ce = R.unitCenter(t), f = view.forecast && view.forecast[t.id];
      if (f) {
        ctx.font = 'bold ' + (size * 0.5) + 'px sans-serif'; const w = ctx.measureText(f).width + 6;
        ctx.fillStyle = 'rgba(0,0,0,.8)'; ctx.fillRect(ce.x - w / 2, ce.y - size * 1.12, w, size * 0.62);
        ctx.fillStyle = view.supplyMode ? '#c8ffd9' : ((view.beam || view.burst) && t.side === (view.beam || view.burst).from.side) ? '#ff9ef0' : '#ffd7d2'; ctx.fillText(f, ce.x, ce.y - size * 0.81);
      }
    }
    if (view.fx) for (const f of view.fx) {
      const dur = f.dur || 900, a = (view.now - f.t0) / dur; if (a < 0 || a > 1) continue;
      if (f.kind === 'line') { // 弾道
        const x = f.x + (f.x2 - f.x) * a, y = f.y + (f.y2 - f.y) * a;
        ctx.strokeStyle = f.color; ctx.lineWidth = Math.max(2, size * 0.14); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(f.x + (f.x2 - f.x) * Math.max(0, a - 0.25), f.y + (f.y2 - f.y) * Math.max(0, a - 0.25)); ctx.lineTo(x, y); ctx.stroke();
      } else if (f.kind === 'ring') { // 爆発・命中
        ctx.globalAlpha = 1 - a; ctx.strokeStyle = f.color; ctx.lineWidth = size * 0.2 * (1 - a) + 1;
        ctx.beginPath(); ctx.arc(f.x, f.y, size * (0.2 + a * 0.9), 0, 7); ctx.stroke();
        ctx.fillStyle = f.color; ctx.globalAlpha = (1 - a) * 0.4; ctx.beginPath(); ctx.arc(f.x, f.y, size * (0.1 + a * 0.5), 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      } else {
        ctx.globalAlpha = 1 - a * a; ctx.font = 'bold ' + (size * 0.9) + 'px sans-serif';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.strokeText(f.text, f.x, f.y - a * size * 1.2);
        ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y - a * size * 1.2); ctx.globalAlpha = 1;
      }
    }
    ctx.globalAlpha = 1;
    if (cull) ctx.restore();
  };
})(globalThis);
