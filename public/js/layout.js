// Lays the chain of tiles out as a snake that stays on the table. One unit = a tile's width.
export function snake(chain, origin, half) {
  const out = Array(chain.length), box = { x0: 0, x1: 0, y0: 0, y1: 0 };
  const put = (x, y, rot, flat) => { const w = flat ? 1 : .5, h = flat ? .5 : 1; box.x0 = Math.min(box.x0, x - w); box.x1 = Math.max(box.x1, x + w); box.y0 = Math.min(box.y0, y - h); box.y1 = Math.max(box.y1, y + h); return { x, y, rot, flat }; };
  const dbl = c => c[0] === c[1], o = chain[origin], od = dbl(o);
  out[origin] = put(0, 0, od ? 0 : -90, !od);
  const arm = (dir, v) => {
    let x = dir * (od ? .5 : 1), y = 0, edge = od ? 1 : .5; const right = v > 0;
    return (d, spare) => { // `right` arm reads [near, far], left arm [far, near]
      const len = d ? 1 : 2;
      if (Math.abs(x + dir * len) <= half || (x + dir * len) * dir < 0) {
        const cx = x + dir * len / 2, r = d ? { x: cx, y, rot: 0, flat: false } : { x: cx, y, rot: (dir > 0) === right ? -90 : 90, flat: true };
        if (spare) return r; x += dir * len; edge = d ? 1 : .5; return put(r.x, r.y, r.rot, r.flat);
      }
      const cx = x - dir * .5, r = { x: cx, y: y + v * (edge + 1), rot: 0, flat: false };
      if (spare) return r;
      y += v * (edge + 1.5); dir = -dir; x = cx + dir * .5; edge = .5; return put(r.x, r.y, r.rot, r.flat);
    };
  };
  const R = arm(1, 1), L = arm(-1, -1);
  for (let i = origin + 1; i < chain.length; i++) out[i] = R(dbl(chain[i]));
  for (let i = origin - 1; i >= 0; i--) out[i] = L(dbl(chain[i]));
  return { tiles: out, box, end: (side, d) => (side === 'R' ? R : L)(d, true) };
}
// Pick the row width that lets the tiles be largest, changing it only when that really helps.
export function fit(chain, origin, W, H, max, prev) {
  const size = h => { const s = snake(chain, origin, h), b = s.box;
    // Leave room for wherever the next tile can go, so the marked places stay on the table too
    for (const side of ['L', 'R']) for (const d of [true, false]) { const t = s.end(side, d), w = t.flat ? 1 : .5, v = t.flat ? .5 : 1; b.x0 = Math.min(b.x0, t.x - w); b.x1 = Math.max(b.x1, t.x + w); b.y0 = Math.min(b.y0, t.y - v); b.y1 = Math.max(b.y1, t.y + v); }
    return { s, k: Math.min(W / (b.x1 - b.x0 + .5), H / (b.y1 - b.y0 + .5), max), h }; };
  let best = null;
  for (let h = 3; h <= 15; h += .5) { const c = size(h); if (!best || c.k > best.k + .01) best = c; }
  if (prev) { const p = size(prev); if (p.k * 1.12 >= best.k) return p; }
  return best;
}
