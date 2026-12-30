import assert from 'node:assert/strict';
import { START, movesOn, apply, newGame, play, legal, best, choose } from '../src/dama.js';
// Counting every position to a fixed depth, against the published numbers for this game
const perft = (b, c, d) => { const ms = [...new Map(movesOn(b, c).map(m => [m.path[0] + '>' + m.path.at(-1) + ':' + [...m.caps].sort().join(), m])).values()]; return d === 1 ? ms.length : ms.reduce((n, m) => n + perft(apply(b, m), c === 'w' ? 'b' : 'w', d - 1), 0); };
assert.deepEqual([1, 2, 3, 4, 5].map(d => perft(START, 'w', d)), [8, 64, 708, 7538, 85090]);
const at = o => { const b = Array(64).fill('.'); for (const [s, c] of Object.entries(o)) b[s] = c; return b.join(''); };
const paths = (b, c) => movesOn(b, c).map(m => m.path.join('-')).sort();
assert.deepEqual(paths(at({ 35: 'w' }), 'w'), ['35-27', '35-34', '35-36'], 'a man goes ahead or sideways, not back');
assert.deepEqual(paths(at({ 32: 'w' }), 'w'), ['32-24', '32-33'], 'no wrapping round the edge');
assert.deepEqual(paths(at({ 35: 'w', 27: 'b', 20: 'b', 63: 'w', 62: 'b' }), 'w'), ['35-19-21'], 'the longest capture is a duty');
assert.deepEqual(paths(at({ 56: 'W', 32: 'b' }), 'w'), ['56-0', '56-16', '56-24', '56-8'], 'a king takes from afar and lands anywhere behind');
assert.equal(movesOn(at({ 56: 'W', 32: 'b', 24: 'b' }), 'w').some(m => m.caps.length), false, 'two in a row are safe');
assert.equal(apply(at({ 9: 'w' }), { path: [9, 1], caps: [] })[1], 'W');
let ends = {}; for (let i = 0; i < 400; i++) { const g = newGame(); let n = 0; while (g.phase === 'play') { const ms = legal(g, g.turn); assert.ok(ms.length); assert.equal(play(g, 1 - g.turn, ms[0].path), 'turn'); assert.equal(play(g, g.turn, i % 8 ? ms[Math.random() * ms.length | 0].path : best(g)), null); assert.ok(++n < 3000); } ends[g.result.kind] = (ends[g.result.kind] || 0) + 1; }
// The computer: every level plays only legal moves, and each beats the one below it
let slow = 0; const duel = (strong, weak, games) => { let won = 0, lost = 0; for (let i = 0; i < games; i++) { const g = newGame(), s = i % 2; while (g.phase === 'play') { const t = performance.now(), path = choose(g, g.turn === s ? strong : weak); slow = Math.max(slow, performance.now() - t); assert.equal(play(g, g.turn, path), null); } if (g.champion === s) won++; else if (g.champion !== null) lost++; } return [won, lost]; };
const me = duel('medium', 'easy', 40), hm = duel('hard', 'medium', 16); console.log(`dama computer: medium-easy ${me.join(':')}, hard-medium ${hm.join(':')}, slowest move ${Math.round(slow)} ms`);
assert.ok(me[0] > me[1] * 2 && hm[0] > hm[1] * 2, 'levels in order');
console.log('dama: rules agree with the published move counts; 400 games finished', JSON.stringify(ends));
