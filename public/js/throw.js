// Things players throw at each other for fun: they fly across the table and land on the other player's picture.
export const THINGS = ['egg', 'tomato', 'water', 'shoe', 'rose', 'kiss', 'tea', 'clap']; // also checked by the server
export const LOOK = { egg: '🥚', tomato: '🍅', water: '💧', shoe: '👟', rose: '🌹', kiss: '💋', tea: '☕', clap: '👏' };
const blob = (c, d) => `<path d="M50 14c10-10 16 6 27 5s10 13 9 21 12 14 3 23-7 12-16 15-9 15-20 10-13 6-24 0-10-13-17-19-4-15-1-24-3-17 9-20S40 24 50 14z" fill="${c}" stroke="${d}" stroke-width="2.500"/><ellipse cx="42" cy="84" rx="5" ry="13" fill="${c}"/><ellipse cx="66" cy="82" rx="4" ry="10" fill="${c}"/>`;
const MARK = {
  egg: blob('#fffdf4', '#e3dcc4') + '<circle cx="50" cy="49" r="17" fill="#ffb516"/><ellipse cx="44" cy="43" rx="5" ry="4" fill="#ffe08a"/><path d="M14 30l9-5 4 8-8 4zM80 72l8-3 1 8-7 2z" fill="#f1dcc0" stroke="#c9ae86"/>',
  tomato: blob('#e2281f', '#a3130d') + '<circle cx="45" cy="46" r="13" fill="#ff6a4d"/><g fill="#ffe08a"><ellipse cx="40" cy="42" rx="2" ry="3"/><ellipse cx="50" cy="44" rx="2" ry="3"/><ellipse cx="44" cy="52" rx="2" ry="3"/><ellipse cx="62" cy="60" rx="2" ry="3"/></g>',
  water: `<g opacity=".88">${blob('#58b9f2', '#1f7fc0')}<ellipse cx="42" cy="40" rx="9" ry="6" fill="#d5f0ff"/></g>`,
};
const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
export function fly(what, from, to, landed) {
  const box = document.createElement('div'); box.className = 'fly'; document.body.append(box);
  const mid = el => { const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2, b.width]; }, [x0, y0] = mid(from), [x1, y1, size] = mid(to);
  const soft = !MARK[what] && what !== 'shoe', it = document.createElement('span'); it.textContent = LOOK[what]; box.append(it);
  const at = (x, y, r, s) => `translate(${x}px,${y}px) translate(-50%,-50%) rotate(${r}deg) scale(${s})`, high = Math.min(y0, y1) - 40;
  const go = it.animate([{ transform: at(x0, y0, 0, .7) }, { transform: at((x0 + x1) / 2, Math.max(30, (high + (y0 + y1) / 2) / 2), soft ? 12 : 400, 1.7), easing: 'ease-in' }, { transform: at(x1, y1, soft ? 0 : 760, 1) }], { duration: still() ? 1 : 750, easing: 'ease-out', fill: 'forwards' });
  go.onfinish = () => {
    landed?.(); it.remove();
    const m = document.createElement('div'); m.className = 'mark'; m.style.cssText = `left:${x1}px;top:${y1}px;width:${size * 1.25}px;height:${size * 1.25}px;font-size:${size * .72}px`;
    m.innerHTML = MARK[what] ? `<svg viewBox="0 0 100 100">${MARK[what]}</svg>` : LOOK[what]; box.append(m);
    if (soft) for (let i = 0; i < 5; i++) { const p = document.createElement('span'); p.className = 'bit'; p.textContent = what === 'rose' ? '🌸' : what === 'kiss' ? '❤️' : LOOK[what]; box.append(p); p.animate([{ transform: at(x1, y1, 0, .3), opacity: 1 }, { transform: at(x1 + (i - 2) * size * .45, y1 - size * (.7 + (i % 2) * .4), (i - 2) * 25, .8), opacity: 0 }], { duration: 1300, easing: 'ease-out', fill: 'forwards' }); }
    else if (!still()) to.animate([0, -7, 7, -5, 4, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 380 });
    m.animate([{ transform: 'translate(-50%,-50%) scale(.3)' }, { transform: 'translate(-50%,-50%) scale(1.15)', offset: .08 }, { transform: 'translate(-50%,-50%) scale(1)', offset: .14 }, { transform: 'translate(-50%,-50%)', opacity: 1, offset: .75 }, { transform: 'translate(-50%,-38%)', opacity: 0 }], { duration: 2300, fill: 'forwards' }).onfinish = () => box.remove();
  };
}
