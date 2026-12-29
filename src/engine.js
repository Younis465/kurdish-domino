// Kurdish Domino - the rules. Pure functions over a plain JSON object `g`,
// so a game can be saved to the database and restored at any moment.
//
// Tiles are two-character strings with the smaller number first: "00" ... "66".
// Chain items are [left, right] in table order, left to right.

export const MODES = ['draw', 'block', 'fives'];
export const TARGETS = [0, 51, 101, 151, 201]; // 0 = one round only
export const TIMERS = [0, 20, 30, 45, 60];
export const STARTS = ['winner', 'double', 'random'];

export const ALL_TILES = [];
for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) ALL_TILES.push(`${a}${b}`);

export const tileId = (a, b) => (a <= b ? `${a}${b}` : `${b}${a}`);
export const pips = t => +t[0] + +t[1];
export const isDouble = t => t[0] === t[1];
export const handPips = h => h.reduce((s, t) => s + pips(t), 0);
const round5 = n => Math.round(n / 5) * 5;

export function secureRandom(n) {
  // unbiased integer in [0, n)
  const lim = Math.floor(0x100000000 / n) * n;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf); while (buf[0] >= lim);
  return buf[0] % n;
}
export function shuffle(list, rnd = secureRandom) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export const sideOf = (g, p) => (g.teams ? p % 2 : p);
export const sideCount = g => (g.teams ? 2 : g.n);
export const canUseStock = g => g.mode !== 'block';

export function newMatch({ n, mode = 'draw', target = 101, start = 'winner', teams = false }, rnd) {
  if (n < 2 || n > 4) throw new Error('players');
  const g = { n, mode, target, start, teams: !!teams && n === 4, round: 0, seq: 0, lastWinner: null };
  g.scores = Array(sideCount(g)).fill(0);
  startRound(g, rnd);
  return g;
}

export function startRound(g, rnd = secureRandom, tiles) {
  const deck = tiles || shuffle(ALL_TILES, rnd);
  g.round++;
  g.hands = [];
  for (let p = 0; p < g.n; p++) g.hands.push(deck.slice(p * 7, p * 7 + 7));
  g.stock = deck.slice(g.n * 7);
  g.chain = [];
  g.origin = 0;
  g.must = null;
  g.result = null;
  g.phase = 'play';
  g.voids = g.hands.map(() => []);
  if (g.start === 'random') g.turn = rnd(g.n);
  else if (g.start === 'winner' && g.lastWinner !== null) g.turn = g.lastWinner;
  else {
    // the highest double opens; with no double dealt, the heaviest tile does
    let best = null;
    g.hands.forEach((h, p) => h.forEach(t => {
      const v = (isDouble(t) ? 1000 : 0) + pips(t) * 10 + +t[1];
      if (!best || v > best.v) best = { v, p, t };
    }));
    g.turn = best.p;
    g.must = best.t;
  }
  g.opener = g.turn;
  g.seq++;
  g.ev = { k: 'deal', p: g.turn };
  return g;
}

export const leftEnd = g => (g.chain.length ? g.chain[0][0] : null);
export const rightEnd = g => (g.chain.length ? g.chain[g.chain.length - 1][1] : null);

export function legalMoves(g, p) {
  if (g.phase !== 'play') return [];
  const out = [];
  if (!g.chain.length) {
    for (const t of g.hands[p]) if (!g.must || t === g.must) out.push({ t, s: 'R' });
    return out;
  }
  const l = String(leftEnd(g)), r = String(rightEnd(g));
  for (const t of g.hands[p]) {
    if (t[0] === l || t[1] === l) out.push({ t, s: 'L' });
    if (t[0] === r || t[1] === r) out.push({ t, s: 'R' });
  }
  return out;
}

export const canDraw = (g, p) =>
  g.phase === 'play' && g.turn === p && canUseStock(g) && g.stock.length > 0 && !legalMoves(g, p).length;
export const mustPass = (g, p) =>
  g.phase === 'play' && g.turn === p && !legalMoves(g, p).length && !(canUseStock(g) && g.stock.length);

export function endsSum(g) {
  const c = g.chain;
  if (!c.length) return 0;
  if (c.length === 1) return c[0][0] + c[0][1];
  const a = c[0], z = c[c.length - 1];
  return (a[0] === a[1] ? 2 * a[0] : a[0]) + (z[0] === z[1] ? 2 * z[1] : z[1]);
}

const next = g => { g.turn = (g.turn + 1) % g.n; };

export function play(g, p, t, s) {
  if (g.phase !== 'play') return 'phase';
  if (g.turn !== p) return 'turn';
  if (!g.hands[p].includes(t)) return 'tile';
  if (!legalMoves(g, p).some(m => m.t === t && (m.s === s || !g.chain.length))) return 'illegal';
  const a = +t[0], b = +t[1];
  if (!g.chain.length) { g.chain.push([a, b]); s = 'R'; }
  else if (s === 'R') { const e = rightEnd(g); g.chain.push(a === e ? [a, b] : [b, a]); }
  else { const e = leftEnd(g); g.chain.unshift(b === e ? [a, b] : [b, a]); g.origin++; }
  g.hands[p] = g.hands[p].filter(x => x !== t);
  g.must = null;
  g.seq++;
  g.ev = { k: 'play', p, t, s };
  if (g.mode === 'fives') {
    const sum = endsSum(g);
    if (sum > 0 && sum % 5 === 0) { g.scores[sideOf(g, p)] += sum; g.ev.pts = sum; }
  }
  if (!g.hands[p].length) finish(g, 'out', p);
  else if (isStuck(g)) finish(g, 'block', null);
  else next(g);
  return null;
}

export function draw(g, p) {
  if (g.phase !== 'play') return 'phase';
  if (g.turn !== p) return 'turn';
  if (!canDraw(g, p)) return 'nodraw';
  g.hands[p].push(g.stock.pop());
  g.voids[p] = [];
  g.seq++;
  g.ev = { k: 'draw', p };
  if (isStuck(g)) finish(g, 'block', null);
  return null;
}

export function pass(g, p) {
  if (g.phase !== 'play') return 'phase';
  if (g.turn !== p) return 'turn';
  if (!mustPass(g, p)) return 'nopass';
  for (const e of [leftEnd(g), rightEnd(g)]) if (!g.voids[p].includes(e)) g.voids[p].push(e);
  g.seq++;
  g.ev = { k: 'pass', p };
  next(g);
  return null;
}

// nobody can place a tile and nobody can take one
export function isStuck(g) {
  if (canUseStock(g) && g.stock.length) return false;
  for (let p = 0; p < g.n; p++) if (legalMoves(g, p).length) return false;
  return true;
}

function finish(g, kind, outPlayer) {
  const counts = g.hands.map(handPips);
  const sides = Array(sideCount(g)).fill(0);
  counts.forEach((c, p) => { sides[sideOf(g, p)] += c; });
  let side = null, winner = null, pts = 0;
  if (kind === 'out') {
    winner = outPlayer;
    side = sideOf(g, winner);
    pts = sides.reduce((s, v, i) => (i === side ? s : s + v), 0);
  } else {
    const low = Math.min(...sides);
    const at = sides.flatMap((v, i) => (v === low ? [i] : []));
    if (at.length === 1) {
      side = at[0];
      // everyone else's points, less what the winner still holds
      pts = Math.max(0, sides.reduce((s, v, i) => (i === side ? s : s + v), 0) - low);
      winner = counts.map((c, p) => [c, p]).filter(([, p]) => sideOf(g, p) === side).sort((x, y) => x[0] - y[0])[0][1];
    }
  }
  if (g.mode === 'fives') pts = round5(pts);
  if (side !== null) g.scores[side] += pts;
  g.lastWinner = winner;
  g.result = { kind, side, winner, pts, counts };
  const top = Math.max(...g.scores);
  const leaders = g.scores.flatMap((v, i) => (v === top ? [i] : []));
  if (g.target === 0) {
    if (side !== null) { g.phase = 'over'; g.champion = side; } else g.phase = 'roundEnd';
  } else if (top >= g.target && leaders.length === 1) { g.phase = 'over'; g.champion = leaders[0]; }
  else g.phase = 'roundEnd';
}

// Everyone on the other sides has gone: the match goes to those who stayed.
export function forfeit(g, side) {
  g.result = { kind: 'left', side, winner: g.hands.findIndex((_, p) => sideOf(g, p) === side), pts: 0, counts: g.hands.map(handPips) };
  g.phase = 'over'; g.champion = side; g.seq++;
}

// What player p is allowed to see. Other hands and the stock never leave the
// server while a round is being played; they are shown once it has ended.
export function viewFor(g, p) {
  const ended = g.phase !== 'play';
  return {
    n: g.n, mode: g.mode, target: g.target, teams: g.teams, start: g.start, round: g.round, seq: g.seq,
    phase: g.phase, turn: g.turn, chain: g.chain, origin: g.origin, scores: g.scores, ev: g.ev,
    counts: g.hands.map(h => h.length), stock: g.stock.length, must: p === g.turn ? g.must : null,
    hand: p === null ? [] : g.hands[p],
    legal: p !== null && g.turn === p ? legalMoves(g, p) : [],
    canDraw: p !== null && canDraw(g, p), mustPass: mustPass(g, g.turn) && p === g.turn,
    result: g.result, champion: g.champion ?? null, hands: ended ? g.hands : null,
  };
}
