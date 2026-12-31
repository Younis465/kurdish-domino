// What the Konkan table looks like, and which buttons make sense right now. The server has the last word on every move.
import { face, read, add, steal, split, konkan, goingOut, strongest, bySize } from './konkan.js';

// One tile. `as` is what a joker stands for in a meld: [colour, number]
export function tile(id, j, as) {
  const x = face(id, j), c = as ? as[0] : x.c, n = as ? (as[1] === 14 ? 1 : as[1]) : x.n;
  return `<i class="kt c${c} ${x.wild ? 'wild' : ''} ${x.old ? 'old' : ''}"><b>${n}</b><u></u></i>`;
}
export const back = '<i class="kt kback"></i>';
const spot = (cls, label, inner, act, on) => `<div class="kspot ${cls}">${act ? `<button data-act="${act}" class="${on ? 'can' : ''}" aria-label="${label}">${inner}</button>` : inner}<small>${label}</small></div>`;

export function centre(g, you, t, num) {
  const mine = g.phase === 'play' && g.turn === you, top = g.pool.at(-1), jid = g.jok.c * 26 + (g.jok.n - 1) * 2;
  return spot('kstock', `${t('kStock')} ${num(g.stock)}`, back, 'kdraw', mine && g.stage === 'draw')
    + spot('', t('kCup'), tile(g.cup, g.jok)) + spot('', t('kJoker'), tile(jid, g.jok))
    + spot('kpool', t('kThrown'), top === undefined ? '<i class="kt knone"></i>' : tile(top, g.jok), 'ktake', g.canTake);
}
export function melds(g, sel) {
  const one = sel.length === 1 ? sel[0] : null;
  return g.melds.map((m, i) => { const ok = one !== null && (steal(m, one, g.jok) || add(m, one, g.jok));
    return `<button class="meld tm${m.by % 2} ${ok ? 'fit' : ''} ${m.L ? 'shutL' : ''} ${m.H ? 'shutH' : ''} ${['lay', 'add', 'steal'].includes(g.ev.k) && (g.ev.m === i || (g.ev.k === 'lay' && i >= g.melds.length - g.ev.n)) ? 'fresh' : ''}" data-act="kmeld" data-v="${i}">${m.t.map(x => tile(x[0], g.jok, [x[1], x[2]])).join('')}</button>`; }).join('');
}
// What the player could do with the chosen tiles, or with the whole hand when none are chosen
export function plan(g, you, sel) {
  const down = !!g.opened[you], bound = g.kk[you], p = { down, bound, win: null, lay: null, v: 0, best: 0 };
  if (g.phase !== 'play' || g.out[you]) return p;
  const good = groups => (bound ? groups.flat().length === g.hand.length - 1 : down || p.v >= g.need || groups.flat().length === g.hand.length - 1) && (g.pend === null || down || groups.flat().includes(g.pend) || groups.flat().length === g.hand.length - 1);
  const s = strongest(g.hand, g.jok); p.best = s.v;
  if (g.turn !== you || g.stage !== 'act') return p;
  p.win = goingOut(g.hand, g.jok, bound);
  if (sel.length >= 3) { const x = (sel.length > 12 && konkan(sel, g.jok)) || (bound ? null : split(sel, g.jok)); if (x) { p.v = x.reduce((n, y) => n + read(y, g.jok).v, 0); p.lay = x; p.ok = good(x) && sel.length < g.hand.length; } }
  else if (!sel.length && !bound) { const x = down ? strongest(g.hand, g.jok, bySize) : s; if (x.groups.length) { p.v = x.v; if (good(x.groups)) { p.lay = x.groups; p.ok = true; } } }
  return p;
}
const inRow = j => (a, b) => { const x = face(a, j), y = face(b, j); return y.wild - x.wild || x.c - y.c || x.n - y.n || a - b; };
export const sorted = (hand, j) => [...hand].sort(inRow(j));
// Melds first, each in its own order, and then the rest by colour and number
export function arranged(g) {
  const s = strongest(g.hand, g.jok), used = s.groups.flat();
  return { order: [...s.groups.flatMap(x => read(x, g.jok).t.map(y => y[0])), ...sorted(g.hand.filter(x => !used.includes(x)), g.jok)], used };
}
export { add, steal };
