// Everything drawn in the game: people, the tea house, carpets and domino tiles.
let uid = 0;
export const CLOTH = ['#a3212e', '#1f6f5c', '#24508f', '#d9821b', '#7b2f6d', '#2c2a35', '#6a7d2a', '#0f7f8a'];
export const SKIN = ['#f6d3b3', '#e9b98e', '#d49a6a', '#b0764a', '#7d4e2f'];
export const HAIR = ['#1d1412', '#4a2a17', '#8a5524', '#8f8a86', '#e9e4dc'];
const GOLD = '#f0b02e', IVORY = '#fff5e1';

const coins = (pts, r = 3.4) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${GOLD}" stroke="#a86a10" stroke-width=".8"/>`).join('');
const arc = (n, x0, x1, y, sag) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1), x = x0 + (x1 - x0) * t; return [x.toFixed(1), (y + sag * 4 * t * (1 - t)).toFixed(1)]; });
const shade = (hex, k) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');

const eyes = (lash, brow, y = 96) => [80, 120].map((x, i) => `
  <ellipse cx="${x}" cy="${y}" rx="6.6" ry="4.6" fill="#fff"/><circle cx="${x}" cy="${y}" r="3.7" fill="#3a2013"/><circle cx="${x + 1.2}" cy="${y - 1.3}" r="1.1" fill="#fff"/>
  <path d="M${x - 8} ${y - 1}q8-8 16 0" fill="none" stroke="${lash}" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M${x - 10} ${y - 10 + (i ? 0 : 1)}q10-7 20 ${i ? 1 : -1}" fill="none" stroke="${brow}" stroke-width="4" stroke-linecap="round"/>`).join('');

function man(a, id) {
  const skin = SKIN[a.skin], sh = shade(skin, .86), hair = HAIR[a.hair], c = CLOTH[a.cloth], dk = shade(c, .7);
  const beard = a.face === 3 ? `<path d="M65 100q0 46 35 50q35-4 35-50q-4 16-14 16q-21-7-42 0q-10 0-14-16z" fill="${hair}"/>` : '';
  const mous = a.face ? `<path d="M100 117q-8-6-17 0q-6 4-11 2q5 8 15 6q9-1 13-4q4 3 13 4q10 2 15-6q-5 2-11-2q-9-6-17 0z" fill="${hair}"/>` : '';
  const goat = a.face === 2 ? `<path d="M92 134h16q0 12-8 14q-8-2-8-14z" fill="${hair}"/>` : '';
  const turbans = {
    0: `<path d="M63 84q-3-40 37-41q40 1 37 41q-5-14-12-20q-25 8-50 0q-7 6-12 20z" fill="${hair}"/>`,
    1: `<defs><pattern id="j${id}" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="9" height="9" fill="${IVORY}"/><path d="M0 0h4.5v4.5H0zM4.5 4.5H9V9H4.5z" fill="#1c1718"/><path d="M0 0L9 9" stroke="#1c1718" stroke-width=".8"/></pattern></defs>
      <path d="M72 44q28-22 56 0l4 22H68z" fill="${c}"/><path d="M76 45q24-16 48 0" fill="none" stroke="${GOLD}" stroke-width="2.5" stroke-dasharray="4 3"/>
      <g stroke="#0006" stroke-width="1.2" fill="url(#j${id})">
      <path d="M57 78q-9-20 8-33q14 14 40 14q26 0 33-15q14 10 6 33q-20-13-43-13t-44 14z"/>
      <path d="M58 60q36-24 86 6q4 10-2 17q-42-28-84-4q-5-9 0-19z"/><path d="M61 50q10-10 24-11q26 4 52 30l-6 8q-38-24-72-8q-3-11 2-19z"/></g>
      <path d="M140 72q14 8 12 30" fill="none" stroke="#1c1718" stroke-width="1.6"/><path d="M137 74q8 10 5 30M144 72q12 12 9 26M147 70q14 8 16 22" fill="none" stroke="#1c1718" stroke-width="2" stroke-linecap="round"/>`,
    2: `<path d="M63 78q-1-14 6-22h62q7 8 6 22q-8-9-37-9t-37 9z" fill="${hair}"/><path d="M66 68q-2-34 34-35q36 1 34 35q-34-12-68 0z" fill="${dk}"/><path d="M67 62q33-11 66 0M72 50q28-9 56 0" fill="none" stroke="${GOLD}" stroke-width="3" stroke-dasharray="5 4"/>`,
    3: `<defs><pattern id="r${id}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><rect width="8" height="8" fill="${IVORY}"/><path d="M0 0h4v4H0zM4 4h4v4H4z" fill="#b01f2c"/></pattern></defs>
      <path d="M72 44q28-22 56 0l4 22H68z" fill="${dk}"/><g stroke="#0005" stroke-width="1.2" fill="url(#r${id})"><path d="M57 80q-10-22 8-35q36 24 74 0q14 14 5 34q-20-14-43-14t-44 15z"/><path d="M60 54q40-20 82 14l-6 11q-36-26-76-6q-5-10 0-19z"/></g><path d="M58 76q-12 12-8 34M62 78q-6 12-4 28" fill="none" stroke="#b01f2c" stroke-width="2.4" stroke-linecap="round"/>`,
  }[a.head];
  return `
  <path d="M4 206q2-50 52-62q22-6 44-6t44 6q50 12 52 62z" fill="${c}"/>
  <path d="M100 206L74 141q26-8 52 0z" fill="${IVORY}"/><path d="M100 160v46" stroke="#d8c6a4" stroke-width="1.5"/>
  <path d="M74 140l26 66h-16L58 146zM126 140l-26 66h16l26-60z" fill="${dk}"/>
  <path d="M66 145l24 60M134 145l-24 60" stroke="${GOLD}" stroke-width="2.6" stroke-dasharray="5 4" fill="none"/>
  <path d="M34 160v46M166 160v46" stroke="${dk}" stroke-width="2"/>
  <path d="M84 120h32v24q-16 14-32 0z" fill="${sh}"/>
  <ellipse cx="64" cy="98" rx="7" ry="11" fill="${sh}"/><ellipse cx="136" cy="98" rx="7" ry="11" fill="${sh}"/>
  <path d="M65 84q0-30 35-30t35 30q2 34-10 48q-11 13-25 13t-25-13q-12-14-10-48z" fill="${skin}"/>
  ${a.hair < 5 && a.head ? `<path d="M65 78v18l4-10zM135 78v18l-4-10z" fill="${hair}"/>` : ''}
  <ellipse cx="76" cy="111" rx="8" ry="5" fill="#d9583f" opacity=".2"/><ellipse cx="124" cy="111" rx="8" ry="5" fill="#d9583f" opacity=".2"/>
  ${beard}${eyes('#1d1412', a.hair > 2 ? '#7b746f' : HAIR[0])}
  <path d="M100 95q-7 15-5 18q5 4 10 0" fill="none" stroke="${shade(skin, .72)}" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M88 128q12 9 24 0" fill="${a.face ? 'none' : '#fff'}" stroke="#8f3b2c" stroke-width="2.6" stroke-linecap="round"/>${mous}${goat}${turbans}`;
}

function woman(a, id) {
  const skin = SKIN[a.skin], sh = shade(skin, .86), hair = HAIR[a.hair], c = CLOTH[a.cloth], dk = shade(c, .68), lt = shade(c, 1.35);
  const heads = {
    0: '',
    1: `<path d="M66 66q-3-30 34-31q37 1 34 31q-34-15-68 0z" fill="${c}"/><path d="M69 55q31-13 62 0M76 45q24-9 48 0" stroke="${GOLD}" stroke-width="2.4" fill="none" stroke-dasharray="3 3"/>
       <path d="M64 68q36-17 72 0" stroke="#a86a10" stroke-width="4" fill="none"/>${coins(arc(11, 65, 135, 71, -9))}${coins([[62, 82], [61, 91], [62, 100], [138, 82], [139, 91], [138, 100]], 3)}`,
    2: `<path d="M58 110q-12-76 42-78q54 2 42 78q8-20 4-34q-14-20-46-20T54 76q-4 14 4 34z" fill="${c}"/><path d="M56 82q14-22 44-22t44 22" fill="none" stroke="${GOLD}" stroke-width="3" stroke-dasharray="5 3"/><path d="M140 88q20 50 6 112h26q8-70-28-120z" fill="${dk}"/>`,
    3: `<path d="M62 74q-6-40 38-41q44 1 38 41q-38-20-76 0z" fill="#1c1718"/><path d="M62 72q38-20 76 0l1 7q-39-20-78 0z" fill="${c}"/><g fill="${GOLD}">${arc(9, 66, 134, 62, -11).map(([x, y]) => `<path d="M${x} ${y - 4}l3 4-3 4-3-4z"/>`).join('')}</g><path d="M62 70q-22 44-16 126H26q-4-84 30-130z" fill="${lt}" opacity=".85"/>`,
  }[a.head];
  return `
  <path d="M100 34q-50 0-48 56q2 40-16 82q-2 26 18 28h92q20-2 18-28q-18-42-16-82q2-56-48-56z" fill="${hair}"/>
  <path d="M8 206q2-46 50-60q20-6 42-6t42 6q48 14 50 60z" fill="${c}"/>
  <defs><pattern id="s${id}" width="13" height="13" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="3" cy="3" r="1.7" fill="${GOLD}"/><circle cx="9.5" cy="9.5" r="1.1" fill="${IVORY}"/></pattern></defs>
  <path d="M8 206q2-46 50-60q20-6 42-6t42 6q48 14 50 60z" fill="url(#s${id})" opacity=".85"/>
  <path d="M58 146q-8 30 0 60H30q-2-40 28-60zM142 146q8 30 0 60h28q2-40-28-60z" fill="${dk}" opacity=".75"/>
  <path d="M74 142q26 44 52 0l-8-6H82z" fill="${skin}"/><path d="M86 118h28v24q-14 16-28 0z" fill="${sh}"/>
  ${coins(arc(9, 72, 128, 146, 19), 4)}<path d="M100 168l6 8-6 9-6-9z" fill="#b01f2c" stroke="${GOLD}" stroke-width="2"/>
  <path d="M67 84q0-32 33-32t33 32q2 32-11 46q-10 12-22 12t-22-12q-13-14-11-46z" fill="${skin}"/>
  <path d="M65 92q-2-36 35-38q-22 8-26 26q-2 8-9 12zM135 92q2-36-35-38q22 8 26 26q2 8 9 12z" fill="${hair}"/>
  <ellipse cx="77" cy="112" rx="8" ry="5" fill="#e0523f" opacity=".3"/><ellipse cx="123" cy="112" rx="8" ry="5" fill="#e0523f" opacity=".3"/>
  ${eyes('#1d1412', a.hair > 2 ? '#7b746f' : '#2b1a14')}
  <path d="M71 94l-5-4M129 94l5-4" stroke="#1d1412" stroke-width="2" stroke-linecap="round"/>
  <path d="M100 97q-4 12-3 15q3 3 6 0" fill="none" stroke="${shade(skin, .74)}" stroke-width="2.3" stroke-linecap="round"/>
  <path d="M88 124q6-4 12-1q6-3 12 1q-12 13-24 0z" fill="#b8323a"/><path d="M89 124.500q11 4 22 0" stroke="#7d1f28" stroke-width="1.2" fill="none"/>
  ${coins([[64, 112], [136, 112], [64, 119], [136, 119]], 3)}${heads}`;
}

export const PRESET = {
  adel: { g: 'm', skin: 1, hair: 0, head: 1, face: 1, cloth: 1 },
  azniv: { g: 'f', skin: 0, hair: 1, head: 1, face: 0, cloth: 0 },
};
export const person = a => { a = { skin: 1, hair: 0, head: 1, face: 1, cloth: 0, ...(PRESET[a.k] || a) }; return (a.g === 'f' ? woman : man)(a, ++uid); };
const BACK = ['#f0b02e', '#7cc3ba', '#e7785e', '#b9cf6a', '#f3d9a4', '#9fb8e0', '#e79db0', '#d8c0f0'];
export function avatar(p) {
  const a = p.avatar || {};
  if (a.k === 'photo' && p.uid) return `<img src="/api/photo/${p.uid}?v=${p.pv}" alt="">`;
  const bg = a.k === 'adel' ? BACK[0] : a.k === 'azniv' ? BACK[1] : BACK[(a.cloth + 2) % 8];
  return `<svg viewBox="0 0 200 200" aria-hidden="true"><rect width="200" height="200" fill="${bg}"/>${person(a)}</svg>`;
}

// ---------- domino tiles
const P = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[26, 26], [50, 50], [74, 74]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]], 6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]], 0: [] };
const pipset = (n, dy) => P[n].map(([x, y]) => `<circle cx="${x}" cy="${y + dy}" r="9.500" fill="#2a1512"/><circle cx="${x - 1}" cy="${y + dy + 2.500}" r="5.500" fill="#5b3a30"/>`).join('');
export const tile = (a, b) => `<svg viewBox="0 0 100 200" aria-hidden="true"><rect x="2" y="5" width="96" height="194" rx="15" fill="#b98d52"/><rect x="2" y="1" width="96" height="193" rx="15" fill="#fdf3dd"/><rect x="6" y="5" width="88" height="184" rx="11" fill="none" stroke="#fff" stroke-width="3"/><path d="M14 98h72" stroke="#b79a6c" stroke-width="3.500"/><circle cx="50" cy="98" r="6" fill="${GOLD}" stroke="#a86a10" stroke-width="1.500"/>${pipset(a, 0)}${pipset(b, 96)}</svg>`;
export const back = `<svg viewBox="0 0 100 200" aria-hidden="true"><rect x="2" y="5" width="96" height="194" rx="15" fill="#4c0d17"/><rect x="2" y="1" width="96" height="193" rx="15" fill="#a3212e"/><rect x="12" y="11" width="76" height="173" rx="8" fill="none" stroke="${GOLD}" stroke-width="4"/><path d="M50 42l26 55-26 55-26-55z" fill="${GOLD}"/><path d="M50 64l15 33-15 33-15-33z" fill="#a3212e"/><path d="M50 82l7 15-7 15-7-15z" fill="${IVORY}"/></svg>`;

// ---------- carpets, woven knot by knot
export const RUGS = [
  { id: 'erbil', need: 0, c: ['#7c1522', '#2a0a10', '#fbe7c0', '#f0b02e', '#1b5f63', '#a3212e', '#861927'] },
  // three traditional tables, free for everyone
  { id: 'jaf', need: 0, paint: kilim }, { id: 'mis', need: 0, paint: copper }, { id: 'gwez', need: 0, paint: walnut },
  { id: 'zagros', need: 3, c: ['#17454f', '#0b2329', '#fbe7c0', '#e7785e', '#8e1a28', '#f0b02e', '#1b4e59'] },
  { id: 'halgurd', need: 10, c: ['#28573a', '#10291a', '#fff0cf', '#f0b02e', '#a3212e', '#1b5f63', '#2d6142'] },
  { id: 'newroz', need: 25, c: ['#3b1a45', '#1c0a22', '#fde7bd', '#ff9a3c', '#0f7f8a', '#c02a3b', '#43204e'] },
];
function surface(canvas, w, h) {
  const dpr = Math.min(2, window.devicePixelRatio || 1); canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  const g = canvas.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); return g;
}
const speck = (x, y) => (((x * 73856093) ^ (y * 19349663)) >>> 0) % 97 / 97; // the same "random" marks every time
const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
const star = (x, y, R, r, n) => Array.from({ length: n * 2 }, (_, i) => { const a = i * Math.PI / n - Math.PI / 2, q = i % 2 ? r : R; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; });
// Evenly spaced places along the four sides of a border, corners first
function along(w, h, m, step) {
  const out = [], nx = Math.max(2, Math.round((w - 2 * m) / step)), ny = Math.max(2, Math.round((h - 2 * m) / step));
  for (let i = 0; i <= nx; i++) for (const y of [m, h - m]) out.push([m + (w - 2 * m) * i / nx, y, i === 0 || i === nx, 0]);
  for (let i = 1; i < ny; i++) for (const x of [m, w - m]) out.push([x, m + (h - 2 * m) * i / ny, false, 1]);
  return out;
}
// Jaf kilim: latch-hook diamonds on indigo, with a saw-tooth border
function kilim(canvas, w, h, k) {
  const g = surface(canvas, w, h), X = Math.max(60, Math.round(w / k)), Y = Math.max(50, Math.round(h / k)); g.scale(w / X, h / Y);
  const ink = '#0d1530', cream = '#f7e3bb', red = '#b3262e', gold = '#eda52f', teal = '#1f7a74', field = '#1c2a57', B = 20, P = 30, Q = 26;
  const cx = (X - 1) / 2, cy = (Y - 1) / 2, mod = (a, n) => ((a % n) + n) % n;
  for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) {
    const ex = Math.min(x, X - 1 - x), ey = Math.min(y, Y - 1 - y), d = Math.min(ex, ey), u = Math.floor(ey <= ex ? Math.abs(x - cx) : Math.abs(y - cy));
    let c;
    if (d < 2) c = ink; else if (d < 9) { const t = Math.abs(mod(u, 14) - 7); c = t > d - 2 ? (Math.floor(u / 14) % 2 ? teal : red) : cream; if (t === d - 2) c = ink; }
    else if (d === 9 || d === 17) c = ink; else if (d === 10 || d === 16) c = gold;
    else if (d < 16) c = Math.floor((u + d) / 4) % 3 === 0 ? cream : Math.floor((u + d) / 4) % 3 === 1 ? red : ink;
    else if (d < B) c = red;
    else { // quiet pattern, so the tiles stay easy to read
      const row = Math.floor((y - cy + Q / 2) / Q), a = Math.floor(Math.abs(mod(x - cx + (row % 2 ? P / 2 : 0) + P / 2, P) - P / 2)), b = Math.floor(Math.abs(mod(y - cy + Q / 2, Q) - Q / 2)), m = a + b;
      c = field; if (m === 10 || m === 11) c = '#2b3d78'; if (m === 12 && a % 3 === 0) c = '#2b3d78'; if (m < 7 && m > 3) c = '#6d2140'; if (m === 3) c = '#94702f'; if (m < 2) c = '#94702f';
    }
    g.fillStyle = c; g.fillRect(x, y, 1.03, 1.03);
    g.fillStyle = `rgba(0,0,0,${speck(x, y) * .13})`; g.fillRect(x, y, 1.03, 1.03); g.fillStyle = 'rgba(0,0,0,.13)'; g.fillRect(x, y + .72, 1.03, .3);
  }
}
// Copper tray, hammered and engraved by hand
function copper(canvas, w, h, k) {
  const g = surface(canvas, w, h), b = 20 * k, cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - b * 1.25;
  let f = g.createRadialGradient(cx, cy * .7, 0, cx, cy, Math.hypot(cx, cy)); f.addColorStop(0, '#a3532b'); f.addColorStop(.6, '#7f3a1c'); f.addColorStop(1, '#55220f'); g.fillStyle = f; g.fillRect(0, 0, w, h);
  for (let y = 0, j = 0; y < h; y += 7, j++) for (let x = 0, i = 0; x < w; x += 7, i++) { const s = speck(i + 3, j + 5); g.fillStyle = s > .5 ? `rgba(255,205,150,${(s - .5) * .16})` : `rgba(40,10,0,${(.5 - s) * .22})`; g.beginPath(); g.arc(x + s * 4, y + (1 - s) * 4, 3.4, 0, 7); g.fill(); }
  const cut = (draw, wide = 1) => { g.lineWidth = wide; g.strokeStyle = 'rgba(38,10,2,.6)'; draw(); g.stroke(); g.save(); g.translate(0, 1); g.strokeStyle = 'rgba(255,200,140,.32)'; draw(); g.stroke(); g.restore(); }; // a groove: shadow with light below
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; cut(() => { g.beginPath(); g.ellipse(cx + Math.cos(a) * R * .52, cy + Math.sin(a) * R * .52, R * .27, R * .085, a, 0, 7); }); }
  for (const r of [.16, .22, .84, .9]) cut(() => { g.beginPath(); g.arc(cx, cy, R * r, 0, 7); });
  cut(() => poly(g, star(cx, cy, R * .15, R * .07, 8)));
  for (let i = 0; i < 32; i++) { const a = i * Math.PI / 16; cut(() => { g.beginPath(); g.arc(cx + Math.cos(a) * R * .96, cy + Math.sin(a) * R * .96, R * .055, 0, 7); }); }
  f = g.createLinearGradient(0, 0, w, h); f.addColorStop(0, '#e59a5f'); f.addColorStop(.3, '#a8562a'); f.addColorStop(.55, '#dc8c50'); f.addColorStop(1, '#8a411d');
  g.fillStyle = f; g.beginPath(); g.rect(0, 0, w, h); g.rect(b, b, w - 2 * b, h - 2 * b); g.fill('evenodd');
  for (const [x, y, corner] of along(w, h, b / 2, b * .92)) { const r = b * (corner ? .36 : .3);
    g.fillStyle = corner ? '#1d6a68' : '#5b2410'; poly(g, star(x, y, r, r * .55, corner ? 8 : 6)); g.fill(); g.lineWidth = Math.max(.7, k * .6); g.strokeStyle = '#ffdca6'; g.stroke(); g.fillStyle = '#ffdca6'; g.beginPath(); g.arc(x, y, r * .22, 0, 7); g.fill(); }
  g.lineWidth = Math.max(1, k); for (const [m, c] of [[k, '#4a1b0a'], [b - k, '#4a1b0a'], [b + k, '#f3b67c']]) { g.strokeStyle = c; g.strokeRect(m, m, w - 2 * m, h - 2 * m); }
}
// Carved walnut with mother-of-pearl and turquoise set into it
function walnut(canvas, w, h, k) {
  const g = surface(canvas, w, h), b = 20 * k, cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - b * 1.4;
  let f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#5a3219'); f.addColorStop(.5, '#4a2813'); f.addColorStop(1, '#3a1e0d'); g.fillStyle = f; g.fillRect(0, 0, w, h);
  for (let y = 0, j = 0; y < h; y += 2.5, j++) { const s = speck(j, 7), p = speck(j, 31) * 6; g.strokeStyle = s > .5 ? `rgba(20,7,0,${.1 + s * .2})` : `rgba(210,140,80,${.04 + s * .14})`; g.lineWidth = .6 + s * 1.4; g.beginPath(); for (let x = 0; x <= w + 12; x += 12) g.lineTo(x, y + Math.sin(x / 95 + p * .3 + y / 60) * 5 + Math.sin(x / 31 + p) * .8); g.stroke(); }
  const pearl = 'rgba(243,228,196,.5)', turq = 'rgba(52,160,150,.42)';
  g.lineWidth = Math.max(1, k * .8); g.strokeStyle = pearl;
  for (const q of [0, Math.PI / 4]) { g.save(); g.translate(cx, cy); g.rotate(q); const s = R * .62; g.strokeRect(-s, -s, 2 * s, 2 * s); g.strokeStyle = turq; g.strokeRect(-s * .9, -s * .9, 1.8 * s, 1.8 * s); g.strokeStyle = pearl; g.restore(); }
  poly(g, star(cx, cy, R * .42, R * .22, 8)); g.fillStyle = 'rgba(20,7,0,.4)'; g.fill(); g.stroke(); poly(g, star(cx, cy, R * .2, R * .1, 8)); g.fillStyle = turq; g.fill(); g.stroke();
  for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) for (const r of [1.1, 1.5, 1.9]) { const x = sx ? w - b : b, y = sy ? h - b : b, a = sx ? (sy ? Math.PI : Math.PI / 2) : sy ? -Math.PI / 2 : 0; g.strokeStyle = r === 1.5 ? turq : pearl; g.beginPath(); g.arc(x, y, b * r, a, a + Math.PI / 2); g.stroke(); }
  g.fillStyle = '#26110a'; g.beginPath(); g.rect(0, 0, w, h); g.rect(b, b, w - 2 * b, h - 2 * b); g.fill('evenodd');
  for (const [x, y, corner, side] of along(w, h, b / 2, b * 1.05)) { const r = b * (corner ? .4 : .33);
    if (!corner) { g.fillStyle = '#b3262e'; const o = b * .52, [dx, dy] = side ? [0, o] : [o, 0], q = b * .13; poly(g, [[x + dx - q, y + dy], [x + dx, y + dy - q], [x + dx + q, y + dy], [x + dx, y + dy + q]]); g.fill(); }
    g.fillStyle = '#f3e4c4'; poly(g, star(x, y, r, r * .6, 8)); g.fill(); g.fillStyle = corner ? '#c98a2b' : '#1f7f79'; poly(g, star(x, y, r * .62, r * .36, 8)); g.fill(); }
  g.lineWidth = Math.max(1, k); for (const [m, c] of [[k, '#d9a659'], [b - k * 1.2, '#d9a659'], [b + k, '#1a0a04']]) { g.strokeStyle = c; g.strokeRect(m, m, w - 2 * m, h - 2 * m); }
}
export function weave(canvas, w, h, rug = RUGS[0], k = 3) {
  if (rug.paint) return rug.paint(canvas, w, h, k);
  const dpr = Math.min(2, window.devicePixelRatio || 1), X = Math.max(40, Math.round(w / k)), Y = Math.max(40, Math.round(h / k));
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  const g = canvas.getContext('2d'); g.scale(canvas.width / X, canvas.height / Y);
  const [field, dark, light, gold, alt, red, tone] = rug.c, B = 13, band = B + 7;
  const hook = (u, v) => { // stepped diamond with ram's-horn hooks, 18 knots wide, 13 tall
    const a = Math.abs(((u % 18) + 18) % 18 - 9), b = Math.abs(v - 6), d = a + b;
    if (d <= 1) return light; if (d <= 3) return red; if (d === 4) return gold; if (d === 5) return dark;
    if (a >= 7 && b >= 4) return (a + b) % 2 ? gold : light; if (a === 9 && b <= 1) return light; if (d === 7 && b % 2 === 0) return light; return alt;
  };
  const zig = (u, v) => ((((u % 6) + 6) % 6 - 3 < 0 ? -1 : 1) * (((u % 6) + 6) % 6 - 3) === v ? dark : light);
  const cx = (X - 1) / 2, cy = (Y - 1) / 2;
  for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) {
    const ex = Math.min(x, X - 1 - x), ey = Math.min(y, Y - 1 - y), d = Math.min(ex, ey), corner = ex < band && ey < band;
    const along = Math.floor(ey <= ex ? Math.abs(x - cx) : Math.abs(y - cy));
    let c;
    if (d === 0) c = dark; else if (d <= 3) c = corner ? (ex + ey) % 2 ? gold : dark : zig(along, d - 1);
    else if (d === 4) c = dark;
    else if (d < 5 + B) {
      if (corner) { const q = Math.abs(ex - 11) + Math.abs(ey - 11); c = q <= 1 ? light : q <= 3 ? gold : q <= 5 ? red : q === 6 ? light : q <= 8 ? dark : red; }
      else c = hook(along, d - 5);
    } else if (d === 5 + B) c = dark; else if (d === 6 + B) c = gold;
    else {
      const a = Math.abs(x - cx), b = Math.abs(y - cy), m = Math.floor(a) + Math.floor(b) * 1;
      c = field;
      const l = (Math.floor(a) % 24) + (Math.floor(b) % 24); if (l === 12 || Math.abs((Math.floor(a) % 24) - (Math.floor(b) % 24)) === 12) c = tone;
      const s = Math.min(X, Y) / 2 - band - 4; if (s > 14 && (m === Math.floor(s) || m === Math.floor(s) - 2)) c = tone;
      const ix = ex - band, iy = ey - band; // corner brackets
      if (ix + iy < 13) c = ix + iy === 12 ? gold : ix + iy === 11 ? dark : ix + iy > 7 ? alt : ix + iy === 7 ? light : red;
    }
    g.fillStyle = c; g.fillRect(x, y, 1.03, 1.03);
    const n = ((x * 73856093) ^ (y * 19349663)) >>> 0;
    g.fillStyle = n % 3 ? `rgba(0,0,0,${(n % 9) / 90})` : `rgba(255,240,200,${(n % 7) / 90})`; g.fillRect(x, y, 1.03, 1.03);
    g.fillStyle = 'rgba(0,0,0,.13)'; g.fillRect(x, y + .74, 1.03, .28);
  }
}

// ---------- the tea house
const lantern = (x, y, c, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0-${y / s}V-30" stroke="#5a3411" stroke-width="2.500"/><circle r="95" fill="${c}" opacity=".13"/><circle r="58" fill="${c}" opacity=".17"/><path d="M-12-30h24l5 9h-34z" fill="#b8791f"/><path d="M-17-21h34q15 21 0 45h-34q-15-24 0-45z" fill="${c}"/><path d="M-17-21q-15 21 0 45M-6-21q-6 21 0 45M6-21q6 21 0 45M17-21q15 21 0 45M-24 1h48" fill="none" stroke="#7a4a12" stroke-width="2.500"/><path d="M-17 24h34l-8 10H-9z" fill="#b8791f"/><path d="M0 34v12" stroke="#b8791f" stroke-width="4"/></g>`;
const glass = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cy="2" rx="21" ry="5.500" fill="#fff5e1"/><ellipse cy="1" rx="14" ry="3" fill="#d9c29a"/><path d="M-10-34q6 14 0 24q-3 8 3 11h14q6-3 3-11q-6-10 0-24z" fill="#fff" opacity=".45"/><path d="M-9-27q5 9 0 18q-3 7 3 9h12q6-2 3-9q-5-9 0-18z" fill="#a8380f"/><path d="M-9-27h18" stroke="#f3a95a" stroke-width="2.500"/><path d="M-10-34h20" stroke="${GOLD}" stroke-width="2"/></g>`;
const steam = (x, y) => `<path class="steam" d="M${x} ${y}q-7-10 0-20t0-20" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".5"/>`;
const flat = (x, y, a, b, r, s = .34) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><svg x="-50" y="-100" width="100" height="200">${tile(a, b).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg></g>`;
export function teahouse(people = true) {
  const [xa, xb] = window.innerWidth < 600 ? [340, 560] : [258, 642]; // sit closer together on a phone
  const kilim = (x, y, w, c1, c2) => { let s = `<rect x="${x}" y="${y}" width="${w}" height="74" rx="14" fill="${c1}"/>`; for (let i = x + 26; i < x + w - 12; i += 40) s += `<path d="M${i} ${y + 12}l17 25-17 25-17-25z" fill="${c2}"/><path d="M${i} ${y + 24}l8 13-8 13-8-13z" fill="${IVORY}"/>`; return s + `<path d="M${x + 6} ${y + 6}h${w - 12}M${x + 6} ${y + 68}h${w - 12}" stroke="${GOLD}" stroke-width="4" stroke-dasharray="8 6"/>`; };
  let bricks = ''; for (let r = 0; r < 12; r++) for (let i = 0; i < 26; i++) if ((i * 7 + r * 5) % 4 === 0) bricks += `<rect x="${i * 50 - (r % 2) * 25}" y="${r * 26 + 2}" width="47" height="23" rx="2" fill="#0e5257" opacity="${.25 + ((i * r) % 4) / 10}"/>`;
  let border = ''; for (let x = 0; x < 1200; x += 40) border += `<path d="M${x} 306l20-15 20 15-20 15z" fill="${(x / 40) % 2 ? '#a3212e' : GOLD}"/><path d="M${x + 13} 306l7-5 7 5-7 5z" fill="${IVORY}"/>`;
  return `<svg class="tea" viewBox="0 0 1200 700" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6b24a"/><stop offset=".6" stop-color="#f58a5a"/><stop offset="1" stop-color="#e65f59"/></linearGradient>
  <linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a8622a"/><stop offset="1" stop-color="#6b3413"/></linearGradient><clipPath id="win"><path d="M430 300V150q0-120 170-138q170 18 170 138v150z"/></clipPath></defs>
  <rect width="1200" height="700" fill="#14686b"/>${bricks}
  <path d="M412 306V148Q414 14 600-6Q786 14 788 148v158z" fill="#e2b067"/><path d="M412 306V148Q414 14 600-6Q786 14 788 148v158" fill="none" stroke="#b87a35" stroke-width="5" stroke-dasharray="26 5"/>
  <g clip-path="url(#win)"><rect x="420" y="0" width="360" height="310" fill="url(#sky)"/><circle cx="672" cy="112" r="36" fill="#fff1c4"/>
   <path d="M420 215l58-70 44 42 62-92 58 78 46-40 100 98v90H420z" fill="#7f4a72"/><path d="M584 95l-20 30 14 8 12-10 14 12 6-6z" fill="#ffe9d8"/><path d="M420 246l80-38 70 24 80-34 130 44v70H420z" fill="#54365e"/>
   <path d="M448 300l34-52h236l34 52z" fill="#c98a4b"/><path d="M482 248l4-26h14v-7h16v7h22v-10h18v10h20v-14h28v14h20v-10h18v10h24v-7h16v7h14l4 26z" fill="#e7b475"/><path d="M588 248v-20q12-12 24 0v20z" fill="#7a4524"/><g fill="#8f5a30"><path d="M506 228h7v9h-7zM530 228h7v9h-7zM556 228h7v9h-7zM640 228h7v9h-7zM664 228h7v9h-7zM690 228h7v9h-7z"/></g><path d="M640 208v-26" stroke="#5a3411" stroke-width="2"/><path d="M640 182h26v5h-26z" fill="#c8202f"/><path d="M640 187h26v5h-26z" fill="#fff"/><path d="M640 192h26v5h-26z" fill="#1f8a4c"/><circle cx="653" cy="189.500" r="3" fill="${GOLD}"/></g>
  <path d="M600 12v294M430 170h340" stroke="#8a5322" stroke-width="7"/>
  <g><path d="M858 160h288v11H858z" fill="#7a431b"/><path d="M880 171v18M1124 171v18" stroke="#7a431b" stroke-width="7"/>${[884, 926, 968].map(x => glass(x, 157, .9)).join('')}
   <g transform="translate(1068 158)"><path d="M-22 0h44l-6-12h-32z" fill="#a86a10"/><path d="M-18-12q-24-34-8-62h52q16 28-8 62z" fill="${GOLD}"/><path d="M-10-20q-14-24-6-48" stroke="#fff3c8" stroke-width="5" fill="none"/><path d="M-26-74h52v-8h-52z" fill="#a86a10"/><path d="M-13-82q0-14 13-14t13 14z" fill="${GOLD}"/><path d="M-30-52q-16 0-14 20M30-52q16 0 14 20" stroke="#a86a10" stroke-width="5" fill="none"/><path d="M26-30h16v14" stroke="#a86a10" stroke-width="6" fill="none"/></g></g>
  <g transform="translate(70 62)"><rect width="250" height="170" fill="#8e1a28"/><rect x="9" y="9" width="232" height="152" fill="none" stroke="${GOLD}" stroke-width="5" stroke-dasharray="11 6"/><path d="M125 22l78 63-78 63-78-63z" fill="#1b5f63"/><path d="M125 42l54 43-54 43-54-43z" fill="${IVORY}"/><path d="M125 58l33 27-33 27-33-27z" fill="#a3212e"/><path d="M125 72l16 13-16 13-16-13z" fill="${GOLD}"/><g fill="${IVORY}"><path d="M32 30l12 10-12 10-12-10zM218 30l12 10-12 10-12-10zM32 120l12 10-12 10-12-10zM218 120l12 10-12 10-12-10z"/></g><path d="M0 170v13M14 170v13M28 170v13M42 170v13M56 170v13M70 170v13M84 170v13M98 170v13M112 170v13M126 170v13M140 170v13M154 170v13M168 170v13M182 170v13M196 170v13M210 170v13M224 170v13M238 170v13M250 170v13" stroke="${IVORY}" stroke-width="3"/></g>
  <rect y="288" width="1200" height="36" fill="#0b4246"/>${border}
  <rect y="322" width="1200" height="380" fill="#0f5559"/><rect y="452" width="1200" height="250" fill="#6b3413"/>${kilim(-20, 372, 330, '#a3212e', '#1b5f63')}${kilim(890, 372, 340, '#24508f', '#a3212e')}${kilim(420, 372, 360, '#d9821b', '#7b2f6d')}
  ${lantern(362, 120, '#ff7a3c')}${lantern(838, 98, '#ffc23c')}${lantern(1172, 214, '#5fd0b4', .8)}${lantern(30, 200, '#ff9ab0', .8)}
  ${people ? `<svg x="${xa}" y="238" width="300" height="300" viewBox="0 0 200 200">${person({ k: 'adel' })}</svg><svg x="${xb}" y="238" width="300" height="300" viewBox="0 0 200 200">${person({ k: 'azniv' })}</svg>` : ''}
  <path d="M96 520h1008l96 190H0z" fill="url(#wood)"/><path d="M96 520h1008l6 13H90z" fill="#d08b48"/>
  <path d="M222 540h756l70 170H152z" fill="#8e1a28"/><path d="M232 548h736l8 20H222z" fill="${IVORY}"/>${Array.from({ length: 19 }, (_, i) => `<path d="M${246 + i * 39.300} 550l11 8-11 8-11-8z" fill="${i % 2 ? '#1b5f63' : '#a3212e'}"/>`).join('')}
  ${flat(430, 622, 6, 6, 0)}${flat(486, 622, 6, 4, -90)}${flat(556, 622, 4, 1, -90)}${flat(609, 622, 1, 1, 0)}${flat(662, 622, 1, 5, -90)}${flat(732, 622, 5, 5, -90)}
  ${glass(306, 640, 1.350)}${steam(306, 584)}${glass(880, 640, 1.350)}${steam(880, 584)}</svg>`;
}
