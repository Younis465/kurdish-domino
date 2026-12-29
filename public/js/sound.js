// Music and sound effects, each with its own switch and volume.
export const YT = 'uHQgImjYJo8';
const load = () => { try { return JSON.parse(localStorage.getItem('kd-sound2')) || {}; } catch { return {}; } };
export const snd = { music: false, mvol: .45, sfx: true, svol: .8, track: 'yt', yt: '', ...load() };
const keep = () => { try { localStorage.setItem('kd-sound2', JSON.stringify(snd)); } catch {} };
let ctx, gain, bufs = {}, ready = false, own, yt;
const music = new Audio(); music.loop = true; music.preload = 'none';

const db = () => new Promise((ok, no) => { const r = indexedDB.open('kd', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); r.onerror = no; });
export async function setOwn(file) { try { const d = await db(); d.transaction('f', 'readwrite').objectStore('f').put(file, 'song'); } catch {} own = URL.createObjectURL(file); set({ track: 'own', music: true }); }
async function getOwn() { if (own) return own; try { const d = await db(); const f = await new Promise((ok, no) => { const r = d.transaction('f').objectStore('f').get('song'); r.onsuccess = () => ok(r.result); r.onerror = no; }); return f ? (own = URL.createObjectURL(f)) : null; } catch { return null; } }

export const ytId = u => String(u).match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/)([\w-]{11})(?![\w-])/)?.[1];
export async function unlock() { // browsers allow sound only after a touch
  if (ready) { if (ctx.state === 'suspended') ctx.resume(); return; }
  ready = true; ctx = new (window.AudioContext || window.webkitAudioContext)(); gain = ctx.createGain(); gain.connect(ctx.destination); apply();
  await Promise.all(['place', 'shuffle', 'win', 'lose', 'notify', 'turn'].map(async n => { try { bufs[n] = await ctx.decodeAudioData(await (await fetch(`/audio/${n}.mp3`)).arrayBuffer()); } catch {} }));
}
export function sfx(n, rate = 1) { if (!ready || !snd.sfx || !bufs[n]) return; const s = ctx.createBufferSource(); s.buffer = bufs[n]; s.playbackRate.value = rate * (n === 'place' ? .94 + Math.random() * .12 : 1); s.connect(gain); s.start(); }
async function apply() {
  if (!ready) return;
  gain.gain.value = snd.svol; music.volume = snd.mvol;
  const useYt = snd.music && snd.track === 'yt';
  if (yt && (!useYt || yt.dataset.id !== (snd.yt || YT))) { yt.remove(); yt = null; }
  if (useYt && !yt) mountYt();
  if (!snd.music || useYt || document.hidden) return music.pause();
  const src = (snd.track === 'own' && await getOwn()) || '/audio/music.mp3';
  if (!music.src.endsWith(src)) music.src = src;
  music.play().catch(() => {});
}
export function set(o) { Object.assign(snd, o); keep(); apply(); }
document.addEventListener('visibilitychange', apply);
function mountYt() { // YouTube's own player, kept visible as YouTube requires; drag it by its handle
  yt = document.createElement('div'); yt.className = 'yt'; const v = snd.yt || YT; yt.dataset.id = v;
  yt.innerHTML = `<div class="grip"><i></i><button aria-label="✕">✕</button></div><iframe src="https://www.youtube-nocookie.com/embed/${v}?autoplay=1&loop=1&playlist=${v}&playsinline=1" title="YouTube" allow="autoplay; encrypted-media" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
  document.body.append(yt);
  yt.querySelector('button').onclick = () => set({ track: 'game' });
  const g = yt.querySelector('.grip');
  g.onpointerdown = e => { if (e.target.tagName === 'BUTTON') return; const r = yt.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top; g.setPointerCapture(e.pointerId);
    g.onpointermove = m => { yt.style.inset = 'auto'; yt.style.left = Math.max(0, Math.min(innerWidth - r.width, m.clientX - dx)) + 'px'; yt.style.top = Math.max(0, Math.min(innerHeight - r.height, m.clientY - dy)) + 'px'; }; g.onpointerup = () => { g.onpointermove = null; }; };
}
