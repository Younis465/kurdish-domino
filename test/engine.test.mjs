// Rule tests: node test/engine.test.mjs
import assert from 'node:assert/strict';
import * as E from '../src/engine.js';
import { chooseMove } from '../src/bot.js';

let n = 0;
const test = (name, fn) => { fn(); n++; console.log('  ok', name); };
const table = o => ({ n: 2, mode: 'block', target: 101, start: 'winner', teams: false, round: 1, seq: 0, lastWinner: null,
  scores: [0, 0], hands: [[], []], stock: [], chain: [], origin: 0, must: null, result: null, phase: 'play', voids: [[], [], [], []], turn: 0, ...o });

test('28 different tiles, 0-0 to 6-6', () => {
  assert.equal(E.ALL_TILES.length, 28); assert.equal(new Set(E.ALL_TILES).size, 28);
  assert.equal(E.ALL_TILES[0], '00'); assert.equal(E.ALL_TILES[27], '66');
});
test('deals 7 each, nothing lost or repeated, for 2, 3 and 4 players', () => {
  for (const k of [2, 3, 4]) {
    const g = E.newMatch({ n: k });
    g.hands.forEach(h => assert.equal(h.length, 7));
    assert.equal(g.stock.length, 28 - 7 * k);
    assert.equal(new Set([...g.hands.flat(), ...g.stock]).size, 28);
  }
});
test('highest double opens and must be the first tile', () => {
  const deck = ['01', '02', '55', '03', '04', '05', '06', '44', '12', '13', '14', '15', '16', '23'];
  const g = E.newMatch({ n: 2 }); g.start = 'double';
  E.startRound(g, undefined, [...deck, ...E.ALL_TILES.filter(t => !deck.includes(t))]);
  assert.equal(g.turn, 0); assert.equal(g.must, '55');
  assert.deepEqual(E.legalMoves(g, 0), [{ t: '55', s: 'R' }]);
  assert.equal(E.play(g, 0, '01', 'R'), 'illegal');
  assert.equal(E.play(g, 0, '55', 'R'), null);
});
test('no doubles dealt: heaviest tile opens', () => {
  const deck = ['01', '02', '03', '04', '05', '06', '12', '56', '13', '14', '15', '16', '23', '24'];
  const g = E.newMatch({ n: 2 }); g.start = 'double';
  E.startRound(g, undefined, [...deck, ...E.ALL_TILES.filter(t => !deck.includes(t))]);
  assert.equal(g.turn, 1); assert.equal(g.must, '56');
});
test('tiles turn to match, on both ends', () => {
  const g = table({ hands: [['36', '11'], ['13', '22']], chain: [[3, 5]] });
  assert.equal(E.play(g, 0, '36', 'L'), null);
  assert.deepEqual(g.chain, [[6, 3], [3, 5]]); assert.equal(g.origin, 1);
});
test('refuses wrong turn, tile not held, non-matching tile, wrong end', () => {
  const g = table({ hands: [['36', '11'], ['35', '22']], chain: [[3, 5]] });
  assert.equal(E.play(g, 1, '35', 'L'), 'turn');
  assert.equal(E.play(g, 0, '35', 'L'), 'tile');
  assert.equal(E.play(g, 0, '11', 'L'), 'illegal');
  assert.equal(E.play(g, 0, '36', 'R'), 'illegal');
  assert.equal(E.pass(g, 0), 'nopass'); assert.equal(E.draw(g, 0), 'nodraw');
  assert.equal(g.seq, 0);
});
test('draw game: take from stock only when stuck, pass only when it is empty', () => {
  const g = table({ mode: 'draw', hands: [['11'], ['35', '00']], chain: [[3, 5]], stock: ['12'] });
  assert.equal(E.pass(g, 0), 'nopass');
  assert.equal(E.draw(g, 0), null); assert.equal(g.turn, 0); assert.equal(g.hands[0].length, 2);
  assert.equal(E.draw(g, 0), 'nodraw'); assert.equal(E.pass(g, 0), null); assert.equal(g.turn, 1);
});
test('block game never takes from the stock', () => {
  const g = table({ hands: [['11'], ['35', '00']], chain: [[3, 5]], stock: ['12'] });
  assert.equal(E.draw(g, 0), 'nodraw'); assert.equal(E.pass(g, 0), null);
  assert.deepEqual(g.voids[0], [3, 5]);
});
test('going out wins everyone else\'s points', () => {
  const g = table({ n: 3, scores: [0, 0, 0], hands: [['35'], ['66', '11'], ['02']], chain: [[3, 5]] });
  E.play(g, 0, '35', 'L');
  assert.deepEqual([g.phase, g.result.kind, g.result.winner, g.result.pts], ['roundEnd', 'out', 0, 16]);
  assert.deepEqual(g.scores, [16, 0, 0]);
});
test('blocked game: lowest hand wins the difference', () => {
  const g = table({ hands: [['35', '01'], ['66']], chain: [[5, 5]] });
  g.chain = [[3, 5]]; g.hands = [['35', '01'], ['66']];
  E.play(g, 0, '35', 'R'); // ends 3 and 3, nobody has a 3
  assert.deepEqual([g.result.kind, g.result.side, g.result.pts], ['block', 0, 11]);
});
test('blocked game with equal hands is a draw', () => {
  const g = table({ hands: [['35', '66'], ['66']], chain: [[3, 5]] });
  E.play(g, 0, '35', 'R');
  assert.deepEqual([g.result.side, g.result.pts, g.phase, g.scores], [null, 0, 'roundEnd', [0, 0]]);
});
test('partners share a score and the winning pair takes the other pair\'s points', () => {
  const g = table({ n: 4, teams: true, hands: [['35'], ['11'], ['66'], ['02']], chain: [[3, 5]] });
  E.play(g, 0, '35', 'L');
  assert.equal(g.result.pts, 4); assert.deepEqual(g.scores, [4, 0]);
});
test('fives: ends adding to a multiple of five score, doubles count twice', () => {
  const g = table({ mode: 'fives', hands: [['55', '01'], ['05', '66']], chain: [] });
  E.play(g, 0, '55', 'R'); assert.equal(g.scores[0], 10);
  E.play(g, 1, '05', 'R'); assert.equal(g.scores[1], 10); // double 5 = 10, 0 = 0
});
test('match ends at the target; a tie at the top plays on', () => {
  const g = table({ scores: [98, 20], hands: [['35'], ['12']], chain: [[3, 5]] });
  E.play(g, 0, '35', 'L'); assert.equal(g.phase, 'over'); assert.equal(g.champion, 0);
  const h = table({ target: 101, scores: [98, 101], hands: [['35'], ['12']], chain: [[3, 5]] });
  E.play(h, 0, '35', 'L'); assert.equal(h.phase, 'roundEnd');
});
test('other hands stay hidden until the round is over', () => {
  const g = E.newMatch({ n: 4 });
  const v = E.viewFor(g, 1);
  assert.equal(v.hands, null); assert.deepEqual(v.hand, g.hands[1]); assert.equal(v.stock, 0);
  const seen = JSON.stringify({ ...v, hand: 0, legal: 0, must: 0, ev: 0 });
  for (const p of [0, 2, 3]) for (const t of g.hands[p]) assert.ok(!seen.includes(`"${t}"`));
});

function autoplay(opts, levels) {
  const g = E.newMatch(opts); let steps = 0;
  while (g.phase !== 'over') {
    assert.ok(++steps < 20000, 'never ends');
    if (g.phase === 'roundEnd') { E.startRound(g); continue; }
    const all = [...g.hands.flat(), ...g.stock, ...g.chain.map(([a, b]) => E.tileId(a, b))];
    assert.equal(new Set(all).size, 28); assert.equal(all.length, 28);
    for (let i = 1; i < g.chain.length; i++) assert.equal(g.chain[i - 1][1], g.chain[i][0]);
    const p = g.turn, m = chooseMove(g, p, levels[p]);
    const err = m ? E.play(g, p, m.t, m.s) : E.canDraw(g, p) ? E.draw(g, p) : E.pass(g, p);
    assert.equal(err, null);
  }
  return g;
}
test('3,000 complete matches in every combination keep all 28 tiles and always finish', () => {
  let c = 0;
  for (const mode of E.MODES) for (const start of E.STARTS) for (const k of [2, 3, 4]) for (const target of [0, 101])
    for (let i = 0; i < 56; i++) { autoplay({ n: k, mode, start, target, teams: k === 4 && i % 2 === 0 }, ['easy', 'medium', 'easy', 'medium']); c++; }
  assert.ok(c >= 3000);
});
test('levels really differ: medium beats easy, hard beats medium', () => {
  const rate = (a, b, k) => { let w = 0; for (let i = 0; i < k; i++) { const f = i % 2; const g = autoplay({ n: 2, mode: 'block', target: 101 }, f ? [b, a] : [a, b]); if (g.champion === f) w++; } return w / k; };
  const m = rate('medium', 'easy', 400), t = Date.now(), h = rate('hard', 'medium', 120);
  console.log(`     medium v easy ${(m * 100).toFixed(0)}%, hard v medium ${(h * 100).toFixed(0)}% (${Date.now() - t} ms)`);
  assert.ok(m > 0.55); assert.ok(h > 0.53);
});
console.log(`${n} rule tests passed`);
