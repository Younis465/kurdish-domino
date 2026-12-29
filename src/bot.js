// Computer opponents. They see exactly what a person in that seat sees: their own
// tiles, the table, how many tiles others hold, and who has passed on which numbers.
import { legalMoves, play, draw, pass, canDraw, pips, isDouble, ALL_TILES, tileId, sideOf, leftEnd, rightEnd } from './engine.js';

const r = n => Math.floor(Math.random() * n);

function weigh(g, p, m) {
  // heavy tiles and doubles first; keep numbers you hold more of; use known passes
  const hand = g.hands[p];
  let v = pips(m.t) + (isDouble(m.t) ? 5 : 0);
  if (g.chain.length) {
    const end = m.s === 'L' ? leftEnd(g) : rightEnd(g), other = m.s === 'L' ? rightEnd(g) : leftEnd(g);
    const fresh = +m.t[0] === end ? +m.t[1] : +m.t[0];
    v += 1.5 * hand.filter(t => t !== m.t && t.includes(String(fresh))).length;
    const foe = (p + 1) % g.n;
    if (g.voids[foe].includes(fresh)) v += 3;
    if (g.voids[foe].includes(other)) v += 1;
  }
  return v;
}
const heuristic = (g, p, moves) => {
  let best = moves[0], bv = -1e9;
  for (const m of moves) { const v = weigh(g, p, m) + Math.random() * 0.5; if (v > bv) { bv = v; best = m; } }
  return best;
};

// Deal the unseen tiles at random in a way that fits what everyone has shown.
function imagine(g, p) {
  const seen = new Set(g.hands[p]);
  for (const [a, b] of g.chain) seen.add(tileId(a, b));
  const unseen = ALL_TILES.filter(t => !seen.has(t));
  for (let attempt = 0; attempt < 8; attempt++) {
    const pool = unseen.slice();
    for (let i = pool.length - 1; i > 0; i--) { const j = r(i + 1); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const hands = g.hands.map((h, q) => (q === p ? h.slice() : []));
    const order = g.hands.map((_, q) => q).filter(q => q !== p).sort((a, b) => g.voids[b].length - g.voids[a].length);
    let ok = true;
    for (const q of order) {
      const bad = attempt < 7 ? g.voids[q] : [];
      for (let i = pool.length - 1; i >= 0 && hands[q].length < g.hands[q].length; i--) {
        if (!bad.includes(+pool[i][0]) && !bad.includes(+pool[i][1])) hands[q].push(pool.splice(i, 1)[0]);
      }
      if (hands[q].length < g.hands[q].length) { ok = false; break; }
    }
    if (ok) return { hands, stock: pool };
  }
  return null;
}

function rollout(g, p, m) {
  const w = imagine(g, p);
  if (!w) return 0;
  const before = g.scores.slice();
  const s = { ...g, hands: w.hands, stock: w.stock, chain: g.chain.slice(), scores: g.scores.slice(), voids: g.voids.map(v => v.slice()) };
  play(s, p, m.t, m.s);
  for (let i = 0; i < 90 && s.phase === 'play'; i++) {
    const q = s.turn, moves = legalMoves(s, q);
    if (moves.length) { const x = moves.length > 1 ? heuristic(s, q, moves) : moves[0]; play(s, q, x.t, x.s); }
    else if (canDraw(s, q)) draw(s, q);
    else pass(s, q);
  }
  const me = sideOf(g, p);
  return s.scores.reduce((t, v, i) => t + (i === me ? 1 : -1) * (v - before[i]), 0);
}

export function chooseMove(g, p, level) {
  const moves = legalMoves(g, p);
  if (moves.length < 2) return moves[0] || null;
  if (level === 'easy') return moves[r(moves.length)];
  if (level !== 'hard') return heuristic(g, p, moves);
  const per = Math.max(12, Math.floor(240 / moves.length));
  let best = moves[0], bv = -1e9;
  for (const m of moves) {
    let sum = 0;
    for (let i = 0; i < per; i++) sum += rollout(g, p, m);
    const v = sum / per + weigh(g, p, m) * 0.05;
    if (v > bv) { bv = v; best = m; }
  }
  return best;
}
