// 六角格子（pointy-top, odd-r オフセット）。内部は軸座標 (q,r)。DOM なし。
(function (G) {
  const IK = G.IK;
  const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
  const H = {}; H.DIRS = DIRS;
  H.key = (q, r) => q + ',' + r;
  H.fromOffset = (c, row) => ({ q: c - (row - (row & 1)) / 2, r: row });
  H.toOffset = (q, r) => ({ c: q + (r - (r & 1)) / 2, row: r });
  H.inMap = (q, r) => { const o = H.toOffset(q, r); return o.row >= 0 && o.row < IK.H && o.c >= 0 && o.c < IK.W; };
  H.dist = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.q + a.r - b.q - b.r) + Math.abs(a.r - b.r)) / 2;
  H.neighbors = (q, r) => DIRS.map(d => ({ q: q + d[0], r: r + d[1] })).filter(p => H.inMap(p.q, p.r));
  // 範囲 [rmin,rmax] 内のマス
  H.ring = (p, rmin, rmax) => {
    const out = [];
    for (let dq = -rmax; dq <= rmax; dq++)
      for (let dr = Math.max(-rmax, -dq - rmax); dr <= Math.min(rmax, -dq + rmax); dr++) {
        const q = p.q + dq, r = p.r + dr, d = (Math.abs(dq) + Math.abs(dq + dr) + Math.abs(dr)) / 2;
        if (d >= rmin && d <= rmax && H.inMap(q, r)) out.push({ q, r });
      }
    return out;
  };
  IK.hex = H;
})(globalThis);
