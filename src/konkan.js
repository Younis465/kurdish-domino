// Konkan the Erbil way: two pairs, 106 tiles, going down with 81 or more.
// Like the other games it is a plain object, so it can be saved and restored at any moment.
import { secureRandom, shuffle } from './engine.js';
import { face, worth, read, add as fit, steal as swap, isKonkan, konkan, goingOut, strongest, solver, bySize } from '../public/js/konkan.js';

export const ROUNDS = [1, 3, 5, 7];
const OPEN = 81, PAIR = 61, DEALS = 3; // to go down; after your partner has; times the thrown tiles are turned over
export const sideOf = p => p % 2;

export function newGame({ rounds = 7 } = {}) {
  const g = { k: 'konkan', n: 4, mode: 'konkan', target: rounds, teams: true, round: 0, seq: 0, scores: [0, 0], captain: secureRandom(4), champion: null };
  startRound(g);
  return g;
}
export function startRound(g, deck = shuffle(Array.from({ length: 106 }, (_, i) => i))) {
  deck = deck.slice();
  if (g.result?.kind !== 'void') g.round++; // a round nobody won is dealt again
  g.hands = [0, 1, 2, 3].map(p => deck.splice(0, p === g.captain ? 15 : 14));
  const at = deck.findIndex(x => x < 104); // an antique cannot be the cup
  g.cup = deck.splice(at, 1)[0];
  const c = Math.floor(g.cup / 26), n = ((g.cup % 26) >> 1) + 1;
  g.jok = { c, n: n === 1 ? 13 : n - 1 };
  Object.assign(g, { stock: deck, pool: [], melds: [], opened: [0, 0, 0, 0], kk: [false, false, false, false], lock: [false, false, false, false], out: [false, false, false, false], took: [0, 0, 0, 0], stolen: [], pend: null, back: false, mustWin: false, how: null, drawn: null, shuffles: 0, phase: 'play', stage: 'act', turn: g.captain, result: null, ev: { k: 'deal', p: g.captain } });
  g.seq++;
}
// What a player's first melds must add up to
export function need(g, p) {
  const foes = [(p + 1) % 4, (p + 3) % 4].map(q => g.opened[q]).filter(Boolean), over = Math.max(OPEN, ...foes.map(v => v + 1));
  return foes.length < 2 && g.opened[(p + 2) % 4] ? PAIR : over;
}
const turnErr = (g, p, stage) => (g.phase !== 'play' ? 'phase' : g.turn !== p ? 'turn' : g.stage !== stage ? (stage === 'act' ? 'drawfirst' : 'drawn') : null);
const say = (g, ev) => { g.seq++; g.ev = ev; return null; };
export const canTake = (g, p) => g.phase === 'play' && g.turn === p && g.stage === 'draw' && g.pool.length > 0 && !g.back && !g.out[p] && !g.out[(p + 3) % 4];

export function draw(g, p) {
  const e = turnErr(g, p, 'draw'); if (e) return e;
  if (!g.stock.length) {
    if (g.shuffles >= DEALS || g.pool.length < 2) { g.result = { kind: 'void', side: null, winner: null, pts: 0, counts: [0, 0, 0, 0] }; g.phase = 'roundEnd'; return say(g, { k: 'void', p }); }
    g.shuffles++; g.stock = shuffle(g.pool.slice(0, -1)); g.pool = g.pool.slice(-1);
  }
  g.drawn = g.stock.pop(); g.hands[p].push(g.drawn); g.stage = 'act'; g.back = false;
  return say(g, { k: 'draw', p });
}
export function take(g, p) {
  const e = turnErr(g, p, 'draw'); if (e) return e;
  if (!canTake(g, p)) return 'take';
  const t = g.pool.pop(), from = (p + 3) % 4;
  g.hands[p].push(t); g.stage = 'act'; g.drawn = null;
  if (g.kk[from] && !g.kk[p]) { if (++g.took[p] > 1) g.mustWin = true; } // the first from a Konkan player is free, with the second you must win
  else if (!g.opened[p] && !g.kk[p]) g.pend = t;
  return say(g, { k: 'take', p, t });
}
export function untake(g, p) { // it did not help after all: back it goes, and draw instead
  const e = turnErr(g, p, 'act'); if (e) return e;
  if (g.pend === null || !g.hands[p].includes(g.pend)) return 'illegal';
  g.hands[p] = g.hands[p].filter(x => x !== g.pend); g.pool.push(g.pend);
  g.pend = null; g.back = true; g.stage = 'draw';
  return say(g, { k: 'untake', p });
}
const holds = (g, p, ids) => ids.every(x => g.hands[p].includes(x)) && new Set(ids).size === ids.length;
export function lay(g, p, groups) {
  const e = turnErr(g, p, 'act'); if (e) return e;
  if (g.out[p] || !Array.isArray(groups) || !groups.length || groups.length > 5 || !groups.every(Array.isArray)) return 'illegal';
  const ids = groups.flat(), left = g.hands[p].length - ids.length;
  if (!holds(g, p, ids)) return 'tile';
  if (left < 1) return 'keepone';
  const ms = groups.map(x => read(x, g.jok));
  if (ms.includes(null)) return 'meld';
  const v = ms.reduce((s, m) => s + m.v, 0);
  if (g.kk[p]) { if (left !== 1 || !isKonkan(ms)) return 'onlykonkan'; g.how = 'konkan'; }
  else if (!g.opened[p]) {
    if (left === 1) g.how = isKonkan(ms) ? 'konkan' : 'hand'; // everything at once needs no minimum
    else if (v < need(g, p)) return 'need';
    if (g.pend !== null && left > 1 && !ids.includes(g.pend)) return 'usetaken';
  }
  if (!g.opened[p]) g.opened[p] = v;
  g.pend = null;
  g.hands[p] = g.hands[p].filter(x => !ids.includes(x));
  g.melds.push(...ms.map(m => ({ ...m, by: p })));
  return say(g, { k: 'lay', p, v, n: ms.length });
}
export function add(g, p, i, id, end, sure) {
  const e = turnErr(g, p, 'act'); if (e) return e;
  const m = g.melds[i];
  if (g.out[p] || !m) return 'illegal';
  if (!holds(g, p, [id])) return 'tile';
  if (g.hands[p].length < 2) return 'keepone';
  const r = fit(m, id, g.jok, end); if (!r) return 'nofit';
  if (!g.opened[p]) {
    if (g.lock[p]) return 'lock';
    if (!g.kk[p] && !sure) return 'commit'; // adding before you are down binds you to a Konkan
    g.kk[p] = true; g.lock[p] = true; g.pend = null; r.m[r.end] = true; // and nobody may go on from that end
  }
  g.melds[i] = r.m; g.hands[p] = g.hands[p].filter(x => x !== id);
  return say(g, { k: 'add', p, t: id, m: i });
}
export function steal(g, p, i, id) {
  const e = turnErr(g, p, 'act'); if (e) return e;
  const m = g.melds[i];
  if (g.out[p] || !m) return 'illegal';
  if (!g.opened[p] && !g.kk[p]) return 'notdown';
  if (!holds(g, p, [id])) return 'tile';
  const r = swap(m, id, g.jok); if (!r) return 'nofit';
  g.melds[i] = r.m; g.hands[p] = [...g.hands[p].filter(x => x !== id), r.joker];
  if (!g.stolen.includes(r.joker)) g.stolen.push(r.joker);
  return say(g, { k: 'steal', p, t: id, m: i });
}
export function drop(g, p, id, sure) {
  const e = turnErr(g, p, 'act'); if (e) return e;
  if (!holds(g, p, [id])) return 'tile';
  if (g.pend !== null && !g.opened[p]) { if (!sure) return 'commit'; g.kk[p] = true; }
  g.hands[p] = g.hands[p].filter(x => x !== id); g.pool.push(id);
  say(g, { k: 'drop', p, t: id });
  if (!g.hands[p].length) { finish(g, p, g.how || 'out'); return null; }
  if (g.mustWin) g.out[p] = true;
  Object.assign(g, { pend: null, back: false, mustWin: false, how: null, drawn: null, stage: 'draw', turn: (p + 1) % 4 });
  return null;
}
const left = (g, h) => h.reduce((s, id) => { const x = face(id, g.jok); return s + (x.wild ? (g.stolen.includes(id) ? 2 : 25) : worth(x.n)); }, 0);
function finish(g, p, kind) {
  const big = kind === 'konkan';
  const counts = g.hands.map((h, q) => (sideOf(q) === sideOf(p) ? 0 : !g.opened[q] ? (big ? 200 : 100) : (big ? 100 : 0) + left(g, h)));
  const pts = counts.reduce((a, b) => a + b, 0);
  g.scores[sideOf(p)] += pts; g.captain = p;
  g.result = { kind, side: sideOf(p), winner: p, pts, counts };
  if (g.round >= g.target && g.scores[0] !== g.scores[1]) { g.phase = 'over'; g.champion = g.scores[0] > g.scores[1] ? 0 : 1; } else g.phase = 'roundEnd'; // level at the end: one more
}
export function forfeit(g, side) { g.result = { kind: 'left', side, winner: side, pts: 0, counts: [0, 0, 0, 0] }; g.phase = 'over'; g.champion = side; g.seq++; }

// ---------- the computer
const fits = (g, id) => g.melds.findIndex(m => fit(m, id, g.jok));
function worst(g, p, level) { // the tile that will be missed least
  const h = g.hands[p], f = h.map(id => face(id, g.jok));
  if (level === 'easy' && secureRandom(100) < 40) { const plain = h.filter((_, i) => !f[i].wild); if (plain.length) return plain[secureRandom(plain.length)]; }
  const s = solver(h, g.jok, bySize), next = (p + 1) % 4; let top = null;
  h.forEach((id, i) => {
    const x = f[i]; let keep = s.best(s.full ^ (1 << i)) / -10; // breaking a meld costs most
    if (x.wild) keep += 5000;
    f.forEach((y, k) => { if (k === i || y.wild) return; const d = Math.abs(x.n - y.n), e = x.c === y.c ? Math.min(d, x.n === 1 || y.n === 1 ? 13 - d : 99) : 0; if (x.c === y.c && e > 0 && e < 3) keep += e === 1 ? 14 : 9; if (x.n === y.n && x.c !== y.c) keep += 10; });
    keep += (g.opened[p] ? -1.5 : .8) * worth(x.n);
    if (level === 'hard' && g.opened[next] && fits(g, id) >= 0) keep += 18; // do not hand it to them
    keep += secureRandom(100) / 100;
    if (!top || keep < top.keep) top = { keep, id };
  });
  return top.id;
}
const down = (g, p, h) => { const o = goingOut(h, g.jok); if (o) return o.groups; const s = strongest(h, g.jok); return s.v >= need(g, p) ? s.groups : null; };
export function step(g, p, level = 'medium') { // one action at a time, so that everyone can follow
  const h = g.hands[p], from = (p + 3) % 4;
  if (g.out[p]) return lapse(g, p);
  if (g.stage === 'draw') {
    if (canTake(g, p) && !(level === 'easy' && secureRandom(2))) {
      const t = g.pool.at(-1), more = [...h, t], bound = g.kk[from] && !g.kk[p];
      if (goingOut(more, g.jok, g.kk[p])) return take(g, p);
      if (!g.kk[p] && !(bound && g.took[p])) {
        if (!g.opened[p]) { if (down(g, p, more)?.flat().includes(t)) return take(g, p); }
        else if (fits(g, t) >= 0 || strongest(more, g.jok, bySize).groups.flat().length > strongest(h, g.jok, bySize).groups.flat().length) return take(g, p);
      }
    }
    return draw(g, p);
  }
  if (h.length > 1 && !g.how) {
    if (g.kk[p]) { const o = goingOut(h, g.jok, true); if (o) return lay(g, p, o.groups); }
    else if (!g.opened[p]) { const d = down(g, p, h); if (d && (g.pend === null || d.flat().includes(g.pend) || d.flat().length === h.length - 1)) return lay(g, p, d); if (g.pend !== null) return untake(g, p); }
    else {
      for (const id of h) for (let i = 0; i < g.melds.length; i++) if (swap(g.melds[i], id, g.jok)) return steal(g, p, i, id);
      const s = strongest(h, g.jok, bySize); if (s.groups.length) return lay(g, p, s.groups);
      for (const id of h) if (!face(id, g.jok).wild || h.length < 4) { const i = fits(g, id); if (i >= 0) return add(g, p, i, id); }
    }
  }
  return drop(g, p, worst(g, p, level), true);
}
export function lapse(g, p) { // someone whose time has run out: draws, and throws a tile
  if (g.stage === 'act' && g.pend !== null) untake(g, p);
  if (g.stage === 'draw') { draw(g, p); if (g.phase !== 'play') return null; }
  const d = g.drawn;
  return drop(g, p, d !== null && g.hands[p].includes(d) && (g.out[p] || !face(d, g.jok).wild) ? d : worst(g, p, 'medium'), true);
}

// What one player may see: never another hand, nor the stock
export function viewFor(g, p) {
  const ended = g.phase !== 'play';
  return {
    k: g.k, n: 4, mode: g.mode, target: g.target, teams: true, round: g.round, seq: g.seq, phase: g.phase, turn: g.turn, stage: g.stage, scores: g.scores, captain: g.captain,
    cup: g.cup, jok: g.jok, stock: g.stock.length, pool: g.pool.slice(-3), thrown: g.pool.length, melds: g.melds, opened: g.opened, kk: g.kk, out: g.out, ev: g.ev,
    counts: g.hands.map(h => h.length), hand: g.hands[p], need: need(g, p), canTake: canTake(g, p), pend: g.turn === p ? g.pend : null, lock: g.lock[p], took: g.took[p], mustWin: g.turn === p && g.mustWin,
    result: g.result, champion: g.champion, hands: ended ? g.hands : null, stolen: ended ? g.stolen : g.stolen.filter(x => g.hands[p].includes(x)),
  };
}
