// Dama as played in Kurdistan and Turkey: 8 x 8, sixteen men each, moving straight ahead or sideways, never diagonally.
// The board is 64 characters, row 0 at the top. White (w, king W) starts at the bottom and moves up; black (b, B) moves down.
import { secureRandom } from './engine.js';

const UP = -8, DOWN = 8, LEFT = -1, RIGHT = 1;
const step = (s, d) => { const t = s + d; return t < 0 || t > 63 || ((d === LEFT || d === RIGHT) && (t >> 3) !== (s >> 3)) ? -1 : t; };
const isKing = c => c === 'W' || c === 'B';
const foe = (c, x) => x !== '.' && x.toLowerCase() !== c.toLowerCase();
const dirs = c => (isKing(c) ? [UP, DOWN, LEFT, RIGHT] : c === 'w' ? [UP, LEFT, RIGHT] : [DOWN, LEFT, RIGHT]);
export const START = '.'.repeat(8) + 'b'.repeat(16) + '.'.repeat(16) + 'w'.repeat(16) + '.'.repeat(8);

// Every longest capture starting from one square. Pieces are lifted as they are jumped, and a king may not turn straight back.
function captures(b, from) {
  const c = b[from], out = []; let most = 0;
  const go = (s, path, caps, came) => {
    let more = false;
    for (const d of dirs(c)) {
      if (d === -came) continue;
      let v = step(s, d);
      if (isKing(c)) while (v >= 0 && b[v] === '.') v = step(v, d);
      if (v < 0 || !foe(c, b[v])) continue;
      const hit = b[v];
      for (let t = step(v, d); t >= 0 && b[t] === '.'; t = step(t, d)) { more = true; b[v] = '.'; go(t, [...path, t], [...caps, v], d); b[v] = hit; if (!isKing(c)) break; }
    }
    if (!more && caps.length && caps.length >= most) { if (caps.length > most) { most = caps.length; out.length = 0; } out.push({ path, caps }); }
  };
  b[from] = '.'; go(from, [from], [], 0); b[from] = c;
  return out;
}
export function movesOn(board, colour) { // colour: 'w' or 'b'
  const b = [...board], mine = b.flatMap((x, i) => (x.toLowerCase() === colour ? [i] : []));
  let takes = mine.flatMap(s => captures(b, s));
  if (takes.length) { const n = Math.max(...takes.map(m => m.caps.length)); return takes.filter(m => m.caps.length === n); } // taking is a duty, and as many as possible
  return mine.flatMap(s => dirs(b[s]).flatMap(d => { const r = []; for (let t = step(s, d); t >= 0 && b[t] === '.'; t = step(t, d)) { r.push({ path: [s, t], caps: [] }); if (!isKing(b[s])) break; } return r; }));
}
export function apply(board, m) {
  const b = [...board], from = m.path[0], to = m.path.at(-1); let c = b[from]; b[from] = '.'; for (const s of m.caps) b[s] = '.';
  if (c === 'w' && to < 8) c = 'W'; if (c === 'b' && to > 55) c = 'B';
  b[to] = c; return b.join('');
}

const colourOf = (g, p) => (p === g.white ? 'w' : 'b');
const count = (b, c) => [...b].filter(x => x.toLowerCase() === c).length;
export function newGame() { // it carries the same outline as a domino match, so rooms, coins and statistics need not know the difference
  const white = secureRandom(2);
  return { k: 'dama', n: 2, mode: 'dama', target: 0, teams: false, round: 1, scores: [0, 0], phase: 'play', white, turn: white, board: START, seq: 1, quiet: 0, seen: { [START + 'w']: 1 }, last: null, result: null, champion: null, ev: { k: 'start' } };
}
function end(g, kind, winner) { g.phase = 'over'; g.champion = winner; g.result = { kind, side: winner, winner, pts: winner === null ? 0 : 25 }; if (winner !== null) g.scores[winner] = 25; }
export function legal(g, p) { return g.phase === 'play' && g.turn === p ? movesOn(g.board, colourOf(g, p)) : []; }
export function play(g, p, path) {
  if (g.phase !== 'play') return 'phase';
  if (g.turn !== p) return 'turn';
  const key = Array.isArray(path) ? path.join() : '', m = legal(g, p).find(x => x.path.join() === key);
  if (!m) return 'illegal';
  const ahead = !isKing(g.board[m.path[0]]) && m.path[0] >> 3 !== m.path.at(-1) >> 3; // cannot be undone
  g.board = apply(g.board, m); g.seq++; g.last = { p, ...m }; g.ev = { k: 'move', p }; g.turn = 1 - p;
  if (ahead || m.caps.length) { g.quiet = 0; g.seen = {}; } else g.quiet++;
  const c = colourOf(g, 1 - p), key2 = g.board + c, mine = count(g.board, colourOf(g, p)), theirs = count(g.board, c);
  g.seen[key2] = (g.seen[key2] || 0) + 1;
  if (!theirs) end(g, 'all', p);
  else if (!movesOn(g.board, c).length) end(g, 'stuck', p);
  else if (g.seen[key2] >= 3) end(g, 'repeat', null);
  else if (mine === 1 && theirs === 1 && /W/.test(g.board) && /B/.test(g.board) && !movesOn(g.board, c)[0].caps.length) end(g, 'kings', null);
  else if (g.quiet >= 60) end(g, 'long', null);
  return null;
}
export function forfeit(g, side) { end(g, 'left', side); g.seq++; }
const worth = (b, c) => { let v = 0; for (let i = 0; i < 64; i++) { const x = b[i]; if (x === '.') continue; const s = x.toLowerCase() === c ? 1 : -1, r = i >> 3; v += s * (isKing(x) ? 5 : 1 + (x === 'w' ? 7 - r : r) * .04); } return v; };
export function best(g) { // a sensible move for someone whose time has run out
  const me = colourOf(g, g.turn), them = me === 'w' ? 'b' : 'w'; let top = null;
  for (const m of legal(g, g.turn)) {
    const b = apply(g.board, m), replies = movesOn(b, them), v = replies.length ? Math.min(...replies.map(r => worth(apply(b, r), me))) : 99;
    if (!top || v > top.v || (v === top.v && secureRandom(2))) top = { v, path: m.path };
  }
  return top.path;
}
// The computer's move. Easy often plays anything, medium looks one reply ahead, hard looks as far as its fixed amount of work allows.
export function choose(g, level, work = 5000) {
  const ms = legal(g, g.turn); if (ms.length === 1) return ms[0].path;
  if (level === 'easy' && secureRandom(100) < 60) return ms[secureRandom(ms.length)].path;
  if (level !== 'hard') return best(g);
  const other = c => (c === 'w' ? 'b' : 'w'), me = colourOf(g, g.turn), them = other(me), ahead = worth(g.board, me) > .5; let left = work;
  const search = (b, c, depth, lo, hi) => {
    if (left-- <= 0) return null;
    const list = movesOn(b, c); if (!list.length) return -90 - depth; // lost, the later the better
    if (depth <= 0 && (!list[0].caps.length || depth < -6)) return worth(b, c); // never stop in the middle of an exchange
    for (const m of list) { const v = search(apply(b, m), other(c), depth - 1, -hi, -lo); if (v === null) return null; if (-v > lo) lo = -v; if (lo >= hi) break; }
    return lo;
  };
  let order = ms.map(m => ({ path: m.path, b: apply(g.board, m), v: secureRandom(100) / 1e4 })), top = null;
  for (let depth = 1; depth < 9; depth++) {
    let lo = -999; const done = [];
    for (const m of order) {
      const v = search(m.b, them, depth, -999, -lo); if (v === null) break;
      const s = -v - (ahead && g.seen[m.b + them] ? .6 : 0); done.push({ ...m, v: s }); if (s > lo) lo = s; // when winning, do not go round in circles
    }
    if (done.length < order.length) { if (!top) top = done.sort((a, b) => b.v - a.v)[0]; break; }
    order = done.sort((a, b) => b.v - a.v); top = order[0]; if (Math.abs(top.v) > 80) break;
  }
  return top?.path || best(g);
}
export function viewFor(g, p) {
  return { k: g.k, n: 2, mode: g.mode, target: 0, teams: false, round: 1, scores: g.scores, phase: g.phase, white: g.white, turn: g.turn, board: g.board, seq: g.seq, last: g.last, result: g.result, champion: g.champion, ev: g.ev, legal: legal(g, p) };
}
