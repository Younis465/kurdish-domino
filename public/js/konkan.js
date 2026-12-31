// Konkan tiles and melds, shared by the server (which decides) and the phones (which only advise).
// A tile is a number: 0-103 are four colours x 1-13 x two copies, 104 and 105 are the two antiques.
// `j` is the joker of the round { c, n }: its two tiles stand for anything, and the antiques take its ordinary place.
export const face = (id, j) => {
  if (id >= 104) return { c: j.c, n: j.n, wild: false, old: true };
  const c = Math.floor(id / 26), n = ((id % 26) >> 1) + 1;
  return { c, n, wild: c === j.c && n === j.n, old: false };
};
export const worth = n => (n === 1 || n >= 10 ? 10 : n); // in a run the high ace is 14
const make = (k, t) => ({ k, t, v: t.reduce((s, x) => s + worth(x[2]), 0) });

// Reads tiles as one meld: 's' the same number in different colours, 'r' a run of one colour. Null if it is neither.
// Every tile of a meld is [id, colour, number]; for a joker these are what it stands for.
export function read(ids, j) {
  const L = ids.length;
  if (L < 3 || L > 13 || new Set(ids).size !== L) return null;
  const f = ids.map(id => ({ id, ...face(id, j) })), w = f.filter(x => x.wild), a = f.filter(x => !x.wild);
  if (a.length < 2) return null; // two jokers in a meld of three could mean anything
  if (L <= 4 && a.every(x => x.n === a[0].n) && new Set(a.map(x => x.c)).size === a.length) {
    const free = [0, 1, 2, 3].filter(c => !a.some(x => x.c === c));
    return make('s', [...a.map(x => [x.id, x.c, x.n]), ...w.map((x, i) => [x.id, free[i], a[0].n])]);
  }
  if (!a.every(x => x.c === a[0].c)) return null;
  let best = null;
  for (const high of [false, true]) for (const under of f[0].wild ? [true] : [false, true]) { // a joker placed first goes below the run; otherwise wherever it counts most
    if (high && !a.some(x => x.n === 1)) continue;
    const at = new Map(a.map(x => [high && x.n === 1 ? 14 : x.n, x.id]));
    if (at.size !== a.length) continue;
    let lo = Math.min(...at.keys()), hi = Math.max(...at.keys()), spare = w.length - (hi - lo + 1 - a.length), k = 0;
    if (spare < 0) continue;
    const up = () => { while (spare && hi < (lo === 1 ? 13 : 14)) { hi++; spare--; } }, down = () => { while (spare && lo > (hi === 14 ? 2 : 1)) { lo--; spare--; } };
    if (under) { down(); up(); } else { up(); down(); }
    if (spare) continue;
    const m = make('r', Array.from({ length: hi - lo + 1 }, (_, i) => [at.get(lo + i) ?? w[k++].id, a[0].c, lo + i]));
    if (!best || m.v > best.v) best = m;
  }
  return best;
}
const jokers = (m, j) => m.t.filter(x => face(x[0], j).wild);
// Adds a tile to a meld on the table; null if it does not fit. `end` ('L' or 'H') chooses the side for a joker.
export function add(m, id, j, end) {
  const x = face(id, j);
  if (m.k === 's') {
    const real = m.t.filter(y => !face(y[0], j).wild).map(y => y[1]);
    if (m.t.length > 3 || (!x.wild && (x.n !== m.t[0][2] || real.includes(x.c)))) return null;
    const r = read([...m.t.map(y => y[0]), id], j);
    return r && { m: { ...m, ...r }, end: 'H' };
  }
  const lo = m.t[0][2], hi = m.t.at(-1)[2], c = m.t[0][1], is = n => x.wild || (x.c === c && x.n === (n === 14 ? 1 : n));
  const H = !m.H && hi < (lo === 1 ? 13 : 14) && is(hi + 1), L = !m.L && lo > (hi === 14 ? 2 : 1) && is(lo - 1);
  if (H && (end !== 'L' || !L)) return { m: { ...m, ...make('r', [...m.t, [id, c, hi + 1]]) }, end: 'H' };
  if (L) return { m: { ...m, ...make('r', [[id, c, lo - 1], ...m.t]) }, end: 'L' };
  return null;
}
// Puts the real tile in a joker's place and gives the joker back. In a full set of four the joker is dead.
export function steal(m, id, j) {
  const x = face(id, j), js = jokers(m, j);
  if (x.wild || !js.length) return null;
  let i;
  if (m.k === 's') {
    if (m.t.length > 3 || x.n !== m.t[0][2] || m.t.some(y => y !== js[0] && y[1] === x.c)) return null;
    i = m.t.indexOf(js[0]);
  } else i = m.t.findIndex(y => js.includes(y) && y[1] === x.c && (y[2] === 14 ? 1 : y[2]) === x.n);
  if (i < 0) return null;
  const t = m.t.map((y, k) => (k === i ? [id, x.c, y[2]] : y));
  return { m: { ...m, ...make(m.k, t) }, joker: m.t[i][0] };
}

// The best way to split a hand into melds. `weigh(size, value)` says what a meld is worth to the asker.
export function solver(hand, j, weigh) {
  const N = hand.length, W = [], at = {}, low = hand.map(() => []);
  hand.forEach((id, i) => { const x = face(id, j); if (x.wild) W.push(i); else (at[x.c * 20 + x.n] ||= []).push(i); });
  const get = (c, n) => at[c * 20 + (n === 14 ? 1 : n)] || [];
  const jok = k => (k === 0 ? [0] : k === 1 ? W.map(i => 1 << i) : W.length > 1 ? [(1 << W[0]) | (1 << W[1])] : []);
  const seen = new Map();
  const put = (mask, size, v) => { const s = weigh(size, v); if ((seen.get(mask) ?? -1) < s) seen.set(mask, s); };
  const walk = (spots, i, mask, miss, size, v, most) => { // each place is a real tile or a joker
    if (i === spots.length) { if (size - miss >= 2) for (const w of jok(miss)) put(mask | w, size, v); return; }
    const [c, n] = spots[i];
    for (const x of get(c, n)) walk(spots, i + 1, mask | (1 << x), miss, size, v, most);
    if (miss < most) walk(spots, i + 1, mask, miss + 1, size, v, most);
  };
  for (let len = 3; len <= 5; len++) for (let c = 0; c < 4; c++) for (let lo = 1; lo + len - 1 <= 14; lo++) {
    const spots = Array.from({ length: len }, (_, i) => [c, lo + i]);
    walk(spots, 0, 0, 0, len, spots.reduce((s, x) => s + worth(x[1]), 0), Math.min(W.length, len === 3 ? 1 : 2));
  }
  for (let n = 1; n <= 13; n++) for (const cs of [[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3], [0, 1, 2, 3]]) walk(cs.map(c => [c, n]), 0, 0, 0, cs.length, cs.length * worth(n), Math.min(W.length, cs.length === 3 ? 1 : 2));
  for (const [mask, s] of seen) low[31 - Math.clz32(mask & -mask)].push([mask, s]);
  const memo = new Int32Array(1 << N).fill(-1), way = new Int32Array(1 << N);
  const best = mask => {
    if (!mask) return 0;
    if (memo[mask] >= 0) return memo[mask];
    const bit = mask & -mask; let top = best(mask ^ bit), how = 0;
    for (const [m, s] of low[31 - Math.clz32(bit)]) if ((m & mask) === m) { const v = s + best(mask ^ m); if (v > top) { top = v; how = m; } }
    way[mask] = how; return (memo[mask] = top);
  };
  const pick = mask => { best(mask); const out = []; while (mask) { const m = way[mask]; if (m) { out.push([...hand.filter((_, i) => m & (1 << i) && !W.includes(i)), ...W.filter(i => m & (1 << i)).map(i => hand[i])]); /* jokers last: they then count as high as they can */ mask ^= m; } else mask &= mask - 1; } return out; };
  return { full: (1 << N) - 1, best, pick };
}
export const byValue = (size, v) => v * 100 + size;
export const bySize = (size, v) => size * 1000 + v;

// All of these tiles as melds, or null if some are left over
export function split(ids, j) {
  if (ids.length < 3 || ids.length > 15) return null;
  const s = solver(ids, j, bySize);
  return Math.floor(s.best(s.full) / 1000) === ids.length ? s.pick(s.full) : null;
}
// The Konkan: ten in a row of one colour, and one more meld of three or four
export function konkan(ids, j) {
  if (ids.length !== 13 && ids.length !== 14) return null;
  const f = ids.map(id => ({ id, ...face(id, j) })), w = f.filter(x => x.wild).map(x => x.id);
  for (let c = 0; c < 4; c++) for (let lo = 1; lo <= 5; lo++) {
    const go = (i, run, used) => {
      if (i === 10) { const rest = ids.filter(x => !run.includes(x)); return read(run, j) && read(rest, j) ? [run, rest] : null; }
      const n = lo + i === 14 ? 1 : lo + i, x = f.find(y => !y.wild && y.c === c && y.n === n);
      return (x && go(i + 1, [...run, x.id], used)) || (used < w.length && go(i + 1, [...run, w[used]], used + 1)) || null;
    };
    const r = go(0, [], 0); if (r) return r;
  }
  return null;
}
export const isKonkan = melds => melds.length === 2 && melds.some(m => m.k === 'r' && m.t.length === 10) && melds.some(m => m.t.length === 3 || m.t.length === 4);
// Everything but one tile as melds, which wins at once: { groups, last, konkan }
export function goingOut(hand, j, only) {
  if (hand.length > 13) for (const last of hand) { const g = konkan(hand.filter(x => x !== last), j); if (g) return { groups: g, last, konkan: true }; }
  if (only || hand.length < 4) return null;
  const s = solver(hand, j, bySize);
  for (let i = hand.length - 1; i >= 0; i--) { const mask = s.full ^ (1 << i); if (Math.floor(s.best(mask) / 1000) === hand.length - 1) return { groups: s.pick(mask), last: hand[i], konkan: false }; }
  return null;
}
// The most valuable melds in a hand, always keeping a tile to throw: { groups, v }
export function strongest(hand, j, weigh = byValue) {
  const s = solver(hand, j, weigh); let groups = s.pick(s.full);
  if (groups.flat().length === hand.length) { let top = -1; for (let i = 0; i < hand.length; i++) { const v = s.best(s.full ^ (1 << i)); if (v > top) { top = v; groups = s.pick(s.full ^ (1 << i)); } } }
  return { groups, v: groups.reduce((n, g) => n + read(g, j).v, 0) };
}
