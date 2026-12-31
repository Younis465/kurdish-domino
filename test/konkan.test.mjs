import assert from 'node:assert/strict';
import { face, read, add, steal, split, konkan, goingOut, strongest } from '../public/js/konkan.js';
import * as K from '../src/konkan.js';
const T = (c, n, copy = 0) => c * 26 + (n - 1) * 2 + copy, j = { c: 3, n: 8 }, J = T(3, 8), J2 = T(3, 8, 1), OLD = 104;
const v = ids => read(ids, j)?.v ?? null, nums = ids => read(ids, j)?.t.map(x => x[2]).join('-');
// melds
assert.equal(v([T(0, 9), T(1, 9), T(3, 9)]), 27);
assert.equal(v([T(2, 10), T(2, 11), T(2, 12)]), 30);
assert.equal(v([T(1, 7), T(1, 8), T(1, 9)]), 24, 'the example on the rules page adds up to 81 with the two above');
assert.equal(v([T(0, 7), T(0, 7, 1), T(1, 7)]), null, 'a colour twice');
assert.equal(v([T(0, 5), T(2, 6), T(0, 7)]), null, 'mixed colours');
assert.equal(v([T(0, 1), T(0, 2), T(0, 3)]), 15, 'the ace is always ten');
assert.equal(nums([T(0, 1), T(0, 13), T(0, 12)]), '12-13-14');
assert.equal(v([T(0, 13), T(0, 1), T(0, 2)]), null, 'no going round');
assert.equal(v([T(0, 7), J, J2]), null, 'two jokers in three');
assert.equal(nums([T(0, 5), J, T(0, 7), J2, T(0, 9)]), '5-6-7-8-9');
assert.equal(nums([T(0, 5), T(0, 6), J]), '5-6-7'); assert.equal(nums([J, T(0, 5), T(0, 6)]), '4-5-6'); assert.equal(nums([T(0, 12), T(0, 13), J]), '12-13-14');
assert.equal(v([T(3, 7), OLD, T(3, 9)]), 24, 'an antique is the joker tile itself'); assert.equal(v([T(0, 7), OLD, T(0, 9)]), null, 'and nothing else');
// adding and taking the joker
const run = read([T(0, 5), T(0, 6), J], j);
assert.equal(add(run, T(0, 8), j).m.t.length, 4); assert.equal(add(run, T(0, 4), j).end, 'L'); assert.equal(add(run, T(0, 9), j), null); assert.equal(add({ ...run, H: true }, T(0, 8), j), null, 'a locked end');
assert.equal(steal(run, T(0, 7), j).joker, J); assert.equal(steal(run, T(0, 6, 1), j), null);
const set = read([T(0, 11), T(1, 11), J], j);
assert.equal(steal(set, T(2, 11), j).joker, J); assert.equal(steal(set, T(3, 11), j).joker, J); assert.equal(steal(set, T(0, 11, 1), j), null);
assert.equal(steal(add(set, T(3, 11), j).m, T(2, 11), j), null, 'dead in a set of four');
assert.equal(add(read([T(0, 11), T(0, 12), T(0, 13)], j), T(0, 1), j).m.t.at(-1)[2], 14); assert.equal(add(read([T(0, 12), T(0, 13), T(0, 1)], j), T(0, 2), j), null);
// splitting, against trying everything
const naive = (h, memo = new Map()) => { const key = h.join(); if (memo.has(key)) return memo.get(key); if (h.length < 3) return 0; const [x, ...r] = h; let best = naive(r, memo); for (let m = 1; m < 1 << r.length; m++) { const p = r.filter((_, i) => m >> i & 1); if (p.length < 2 || p.length > 4) continue; const q = read([x, ...p], j); if (q) best = Math.max(best, q.v + naive(r.filter(y => !p.includes(y)), memo)); } memo.set(key, best); return best; };
const deal = n => { const d = Array.from({ length: 106 }, (_, i) => i); for (let i = 105; i > 0; i--) { const k = Math.random() * (i + 1) | 0; [d[i], d[k]] = [d[k], d[i]]; } return d.slice(0, n); };
for (let i = 0; i < 150; i++) { let h = deal(9); if (i % 3) h[0] = J; if (i % 3 === 2) h[1] = J2; if (i % 2) h = h.map((x, k) => (k > 1 && x < 104 ? x % 52 : x)); h = [...new Set(h)]; const s = strongest([...h, 105], j); assert.ok(s.v >= naive(h), `${s.v} < ${naive(h)}: ${h}`); }
assert.ok(split([T(0, 9), T(1, 9), T(3, 9), T(2, 10), T(2, 11), T(2, 12)], j)); assert.equal(split([T(0, 9), T(1, 9), T(3, 9), T(2, 10)], j), null);
const ten = Array.from({ length: 10 }, (_, i) => T(1, i + 4)), four = [T(0, 2), T(1, 2), T(2, 2), T(3, 2)];
assert.ok(konkan([...ten, ...four], j)); assert.ok(konkan([...ten, ...four.slice(1)], j)); assert.ok(konkan([J, ...ten.slice(1), ...four], j)); assert.equal(konkan([...ten.slice(1), T(0, 13), ...four], j), null);
assert.equal(goingOut([...ten, ...four, T(2, 5)], j).konkan, true);
// a table set by hand
const table = o => Object.assign(K.newGame({ rounds: 1 }), { jok: j, captain: 0, turn: 0, stage: 'draw', pool: [], melds: [], stock: [T(2, 1), T(2, 3), T(2, 5)] }, o);
const best = [T(0, 9), T(1, 9), T(3, 9), T(2, 10), T(2, 11), T(2, 12), T(1, 7), T(1, 8)], junk = [T(0, 1), T(3, 3), T(2, 6), T(0, 13), T(1, 1), T(3, 5)];
let g = table({ hands: [[...best, ...junk], [T(0, 2)], [T(0, 3)], [T(0, 4)]], pool: [T(1, 9, 1)] });
assert.equal(K.need(g, 0), 81); assert.equal(K.drop(g, 0, best[0]), 'drawfirst'); assert.equal(K.draw(g, 1), 'turn');
assert.equal(K.take(g, 0), null); assert.equal(K.drop(g, 0, junk[0]), 'commit', 'a taken tile must open the hand, or it is a Konkan');
const G3 = [best.slice(0, 3), best.slice(3, 6), [T(1, 7), T(1, 8), T(1, 9, 1)]];
assert.equal(K.lay(g, 0, G3.slice(0, 2)), 'need'); assert.equal(K.lay(g, 0, [best.slice(0, 4)]), 'meld'); assert.equal(K.lay(g, 0, [[T(2, 2), ...best.slice(1, 3)]]), 'tile');
const g2 = structuredClone(g); assert.equal(K.untake(g2, 0), null); assert.equal(K.take(g2, 0), 'take'); assert.equal(K.draw(g2, 0), null);
const g3 = structuredClone(g); assert.equal(K.drop(g3, 0, junk[0], true), null); assert.equal(g3.kk[0], true); g3.turn = 0; g3.stage = 'act'; assert.equal(K.lay(g3, 0, G3), 'onlykonkan');
assert.equal(K.lay(g, 0, G3), null); assert.equal(g.opened[0], 81);
assert.deepEqual([1, 2, 3].map(p => K.need(g, p)), [82, 61, 82]); g.opened = [88, 0, 70, 0]; assert.equal(K.need(g, 1), 89); g.opened = [88, 85, 70, 0]; assert.equal(K.need(g, 3), 89); g.opened = [88, 95, 0, 0]; assert.deepEqual([K.need(g, 2), K.need(g, 3)], [61, 61]);
// scoring: the example on the rules page, 100 + 13; and the joker left in hand
g = table({ hands: [[T(0, 2)], [T(0, 4), T(0, 5)], [T(1, 6)], [T(0, 3), T(1, 11)]], opened: [81, 0, 0, 90], stage: 'act' });
assert.equal(K.drop(g, 0, T(0, 2)), null); assert.deepEqual([g.phase, g.scores, g.result.counts], ['over', [113, 0], [0, 100, 0, 13]]);
g = table({ hands: [[T(0, 2)], [J], [T(1, 6)], [J2]], opened: [81, 81, 0, 90], stolen: [J2], stage: 'act' }); K.drop(g, 0, T(0, 2)); assert.deepEqual(g.result.counts, [0, 25, 0, 2]);
// Konkan doubles; and everything at once needs no 81
g = table({ hands: [[...ten, ...four, T(2, 5)], [T(0, 4)], [T(1, 6)], [T(0, 3), T(1, 11)]], opened: [0, 0, 0, 90], stage: 'act' });
assert.equal(K.lay(g, 0, [ten, four]), null); K.drop(g, 0, T(2, 5)); assert.deepEqual([g.result.kind, g.scores], ['konkan', [313, 0]]);
g = table({ hands: [[T(0, 2), T(0, 3), T(0, 4), T(2, 5)], [T(0, 4, 1)], [T(1, 6)], [T(0, 3, 1)]], stage: 'act' }); assert.equal(K.lay(g, 0, [[T(0, 2), T(0, 3), T(0, 4), T(2, 5)]]), 'keepone'); assert.equal(K.lay(g, 0, [[T(0, 2), T(0, 3), T(0, 4)]]), null); K.drop(g, 0, T(2, 5)); assert.equal(g.result.kind, 'hand');
// adding before going down binds you to a Konkan, once, and closes that end
g = table({ hands: [[T(0, 8), T(0, 4), T(3, 1)], [T(0, 9)], [T(1, 6)], [T(0, 3)]], opened: [0, 81, 0, 0], melds: [{ ...read([T(0, 5), T(0, 6), T(0, 7)], j), by: 1 }], stage: 'act' });
assert.equal(K.steal(g, 0, 0, T(0, 8)), 'notdown'); assert.equal(K.add(g, 0, 0, T(0, 8)), 'commit'); assert.equal(K.add(g, 0, 0, T(0, 8), 'H', true), null); assert.equal(g.kk[0], true); assert.equal(K.add(g, 0, 0, T(0, 4), 'L', true), 'lock'); K.drop(g, 0, T(3, 1)); K.draw(g, 1); assert.equal(K.add(g, 1, 0, T(0, 9)), 'nofit');
// a second tile from a Konkan player must win, or you are out
g = table({ hands: [[T(0, 8), T(0, 4), T(3, 1)], [T(0, 9)], [T(1, 6)], [T(0, 3), T(0, 2)]], kk: [false, false, false, true], took: [1, 0, 0, 0], pool: [T(3, 13)] });
assert.equal(K.take(g, 0), null); K.drop(g, 0, T(3, 1)); assert.equal(g.out[0], true); assert.equal(K.canTake(g, 1), false, 'nor may anyone take from them');
// nothing left to draw: turned over three times, then dealt again
g = table({ hands: [[T(0, 8)], [T(0, 9)], [T(1, 6)], [T(0, 3)]], stock: [], pool: [1, 2], shuffles: 2 }); assert.equal(K.draw(g, 0), null); assert.equal(g.shuffles, 3); g.stock = []; g.stage = 'draw'; g.pool = [1, 2]; K.draw(g, 0); assert.equal(g.result.kind, 'void'); const n = g.round; K.startRound(g); assert.equal(g.round, n); assert.equal(g.captain, 0);
// whole matches between computers: no tile is ever lost or doubled, nothing leaks, and every step is accepted
const kinds = {}; let slow = 0, steps = 0, rounds = 0;
const whole = g => { const all = [...g.hands.flat(), ...g.stock, ...g.pool, ...g.melds.flatMap(m => m.t.map(x => x[0])), g.cup]; assert.equal(all.length, 106); assert.equal(new Set(all).size, 106); for (const m of g.melds) { const r = read(m.t.map(x => x[0]), g.jok); assert.ok(r, 'a meld on the table is not a meld'); } };
const match = (levels, odd = 0) => { const g = K.newGame({ rounds: 3 }); let n = 0;
  while (g.phase !== 'over') { if (g.phase === 'roundEnd') { kinds[g.result.kind] = (kinds[g.result.kind] || 0) + 1; rounds++; K.startRound(g); whole(g); continue; }
    const p = g.turn, seq = g.seq, t = performance.now(), e = odd && Math.random() < odd ? K.lapse(g, p) : K.step(g, p, levels[p % 2]); slow = Math.max(slow, performance.now() - t); assert.equal(e, null); assert.ok(g.seq > seq); whole(g); steps++; assert.ok(++n < 20000);
    const view = K.viewFor(g, 0); if (g.phase === 'play') assert.equal(view.hands, null); assert.equal(JSON.stringify(view).includes('"hands":[['), g.phase !== 'play'); }
  kinds[g.result.kind] = (kinds[g.result.kind] || 0) + 1; rounds++; assert.notEqual(g.scores[0], g.scores[1]); return g.champion; };
for (let i = 0; i < 20; i++) match(['medium', 'medium'], .1);
const duel = (a, b, n) => { let w = 0; for (let i = 0; i < n; i++) w += match(i % 2 ? [b, a] : [a, b]) === i % 2 ? 1 : 0; return w; };
const me = duel('medium', 'easy', 60), hm = duel('hard', 'medium', 60);
console.log(`konkan: melds, going down, Konkan and scoring agree with the rules; ${rounds} rounds, ${Math.round(steps / rounds)} steps each ${JSON.stringify(kinds)}; medium beat easy ${me}/60, hard beat medium ${hm}/60; slowest step ${Math.round(slow)} ms`);
assert.ok(me > 38, 'medium beats easy');
