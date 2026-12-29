import assert from 'node:assert/strict';
import { fit } from '../public/js/layout.js'; import { ALL_TILES, newMatch, play, legalMoves, pass, draw, canDraw, startRound } from '../src/engine.js';
let n = 0, min = 99;
for (let i = 0; i < 1500; i++) { const g = newMatch({ n: 2, target: 0 }); while (g.phase === 'play') { const m = legalMoves(g, g.turn); if (m.length) { const x = m[Math.random() * m.length | 0]; play(g, g.turn, x.t, x.s); } else canDraw(g, g.turn) ? draw(g, g.turn) : pass(g, g.turn); }
  for (const [W, H] of [[330, 300], [900, 420], [600, 330]]) { const { s, k } = fit(g.chain, g.origin, W, H, 46), r = s.tiles.map(t => [t.x - (t.flat ? 1 : .5), t.y - (t.flat ? .5 : 1), t.x + (t.flat ? 1 : .5), t.y + (t.flat ? .5 : 1)]);
    for (const side of ['L', 'R']) for (const d of [true, false]) { const t = s.end(side, d); const q = [t.x - (t.flat ? 1 : .5), t.y - (t.flat ? .5 : 1), t.x + (t.flat ? 1 : .5), t.y + (t.flat ? .5 : 1)]; for (const b of r) assert.ok(!(q[0] < b[2] - .01 && b[0] < q[2] - .01 && q[1] < b[3] - .01 && b[1] < q[3] - .01), 'next tile overlaps'); }
    for (let a = 0; a < r.length; a++) for (let b = a + 1; b < r.length; b++) assert.ok(!(r[a][0] < r[b][2] - .01 && r[b][0] < r[a][2] - .01 && r[a][1] < r[b][3] - .01 && r[b][1] < r[a][3] - .01), `overlap ${a},${b} of ${r.length} ` + JSON.stringify(g.chain)); n++; min = Math.min(min, k); } }
console.log(`${n} tables laid out with no tile overlapping; smallest tile ${min.toFixed(1)} px wide`);
