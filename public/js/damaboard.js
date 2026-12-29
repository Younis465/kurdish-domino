// The dama board: draws the men, shows where they may go, and walks them along their path.
const CROWN = '<path d="M27 63l-6-27 16 11 13-20 13 20 16-11-6 27z" fill="#ffc53a" stroke="#7a4a05" stroke-width="3" stroke-linejoin="round"/>';
const man = c => { const w = c.toLowerCase() === 'w', [a, b, d, e] = w ? ['#fffaf0', '#e3d2b0', '#a98f63', '#c9b083'] : ['#8e2430', '#5c0f1a', '#2f050b', '#c2505c'];
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><ellipse cx="50" cy="57" rx="42" ry="40" fill="${d}"/><circle cx="50" cy="48" r="41" fill="${b}"/><circle cx="50" cy="47" r="39" fill="${a}"/><circle cx="50" cy="47" r="30" fill="none" stroke="${e}" stroke-width="3"/>${c === 'W' || c === 'B' ? CROWN : `<path d="M50 27l5 10 11-3-3 11 10 5-10 5 3 11-11-3-5 10-5-10-11 3 3-11-10-5 10-5-3-11 11 3z" fill="${e}" opacity=".75"/>`}</svg>`; };
let B = null; // what is on the screen now
export const forget = () => { B = null; };
export function draw(el, g, { me, send, sound }) {
  const flip = g.white !== me, spot = s => (flip ? 63 - s : s), put = (x, s) => { const q = spot(s); x.style.transform = `translate(${(q & 7) * 100}%,${(q >> 3) * 100}%)`; };
  if (!B || B.el !== el || !el.isConnected || !el.children.length) { el.innerHTML = `<div class="sq">${'<i></i>'.repeat(64)}</div><div class="hints"></div><div class="men"></div>`; B = { el, seq: 0, men: new Map(), walk: 0 }; }
  const box = el.querySelector('.men'), hints = el.querySelector('.hints');
  Object.assign(B, { g, me, send, sound, put, spot });
  const settle = () => { // make the screen agree with the board exactly
    for (const [s, x] of B.men) if (g.board[s] === '.') { x.remove(); B.men.delete(s); }
    for (let s = 0; s < 64; s++) if (g.board[s] !== '.') { let x = B.men.get(s); if (!x) { x = document.createElement('b'); box.append(x); B.men.set(s, x); } if (x.dataset.c !== g.board[s]) { x.dataset.c = g.board[s]; x.innerHTML = man(g.board[s]); } put(x, s); }
    hint();
  };
  if (B.seq === g.seq) return hint();
  const next = B.seq && g.seq === B.seq + 1 && g.last, x = next && B.men.get(g.last.path[0]); B.seq = g.seq; B.path = null; const mine = ++B.walk; hints.innerHTML = '';
  if (!x) return settle();
  B.men.delete(g.last.path[0]); const { path, caps } = g.last; let i = 1; x.classList.add('up');
  const go = () => {
    if (mine !== B.walk) return; put(x, path[i]); sound(caps.length ? 'take' : 'move');
    if (caps.length) { const dead = B.men.get(caps[i - 1]); if (dead) { dead.classList.add('dead'); B.men.delete(caps[i - 1]); setTimeout(() => dead.remove(), 260); } }
    if (++i < path.length) setTimeout(go, 270); else setTimeout(() => { if (mine !== B.walk) return x.remove(); x.classList.remove('up'); B.men.get(path.at(-1))?.remove(); B.men.set(path.at(-1), x); settle(); }, 230);
  };
  go();
}
function hint() {
  const { el, g, path } = B, box = el.querySelector('.hints'), ways = path ? g.legal.filter(m => path.every((s, i) => m.path[i] === s)) : [];
  const cell = (s, cls) => { const q = B.spot(s); return `<i class="${cls}" style="transform:translate(${(q & 7) * 100}%,${(q >> 3) * 100}%)"></i>`; };
  const last = g.last && !path ? [g.last.path[0], g.last.path.at(-1)].map(s => cell(s, 'was')).join('') : '';
  box.innerHTML = last + [...new Set(g.legal.map(m => m.path[0]))].map(s => cell(s, path ? (path[0] === s ? 'on' : '') : g.legal[0].caps.length ? 'must' : 'can')).join('') + [...new Set(ways.map(m => m.path[path.length]))].filter(s => s !== undefined).map(s => cell(s, 'to')).join('');
}
export function tap(e) { // a man, then where it goes; long captures are followed square by square where there is a choice
  if (!B?.g || !B.g.legal.length) return; const r = B.el.getBoundingClientRect(), q = Math.floor((e.clientY - r.top) / r.height * 8) * 8 + Math.floor((e.clientX - r.left) / r.width * 8); if (q < 0 || q > 63) return;
  const s = B.spot(q), { legal } = B.g;
  if (B.path) {
    const ways = legal.filter(m => B.path.every((x, i) => m.path[i] === x)); let hit = ways.filter(m => m.path[B.path.length] === s); if (!hit.length) { hit = ways.filter(m => m.path.at(-1) === s); if (hit.length > 1) hit = []; }
    if (hit.length) { let n = B.path.length + 1; while (hit.every(m => m.path[n] !== undefined && m.path[n] === hit[0].path[n])) n++; const path = hit[0].path.slice(0, n);
      if (hit.length === 1) { B.path = null; B.el.querySelector('.hints').innerHTML = ''; B.send(hit[0].path); } else { B.path = path; const x = B.men.get(path[0]); if (x) B.put(x, path.at(-1)); hint(); } return; }
    const x = B.men.get(B.path[0]); if (x) B.put(x, B.path[0]);
  }
  B.path = legal.some(m => m.path[0] === s) && B.path?.[0] !== s ? [s] : null; hint(); return true;
}
export const undo = () => { if (B) { B.path = null; const g = B.g; for (const [s, x] of B.men) B.put(x, s); if (g) hint(); } };
