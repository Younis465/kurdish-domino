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

// ---------- sayings: a recorded voice if there is one, otherwise a short phrase on the daf and saz
const spoken = new Map(); let versions = {};
export const setVoices = v => { versions = v || {}; };
export const hasVoice = id => !!versions[id];
function hit(at, low) { // one stroke on the daf
  const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(low ? 150 : 330, at); o.frequency.exponentialRampToValueAtTime(low ? 62 : 210, at + .12); g.gain.setValueAtTime(low ? .9 : .35, at); g.gain.exponentialRampToValueAtTime(.001, at + (low ? .42 : .14)); o.connect(g).connect(gain); o.start(at); o.stop(at + .45);
  const n = ctx.createBufferSource(), b = ctx.createBuffer(1, ctx.sampleRate * .16, ctx.sampleRate), x = b.getChannelData(0), h = ctx.createBiquadFilter(), q = ctx.createGain(); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 3; n.buffer = b; h.type = 'highpass'; h.frequency.value = 5200; q.gain.value = low ? .16 : .3; n.connect(h).connect(q).connect(gain); n.start(at); // its rings
}
function string(at, f) { const n = Math.round(ctx.sampleRate / f), b = ctx.createBuffer(1, Math.round(ctx.sampleRate * .7), ctx.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = i < n ? Math.random() * 2 - 1 : (x[i - n] + x[i - n + 1 || 0]) * .497; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = .38; s.connect(g).connect(gain); s.start(at); }
const BEATS = ['D..T', 'D', 'TTTTD', 'D.TD.T', 'D.TTD', 'D...D', 'T.T.D', 'D.D.D', 'DTTDTTD', 'T..D', 'T.D', 'D..T..D'], NOTES = [[0, -1], [0], [4, 4, 5], [0, 2, 3], [0, 3, 5], [3, 2, 0], [5, 3, 5], [5, 4, 3], [0, 3, 5, 7], [2, 0], [3, 5], [5, 3, 0]], SCALE = [0, 1.5, 3, 5, 7, 8, 10, 12]; // bayati
export async function say(id, k) {
  if (!ready || !snd.sfx) return;
  if (versions[id]) { const key = id + versions[id]; try { if (!spoken.has(key)) { const { decode } = await import('./adpcm.js'); const x = decode(await (await fetch(`/api/voice/${id}?v=${versions[id]}`)).text()), b = ctx.createBuffer(1, x.length, 16000); b.copyToChannel(x, 0); spoken.set(key, b); } const s = ctx.createBufferSource(); s.buffer = spoken.get(key); s.connect(gain); s.start(); return; } catch {} }
  const t = ctx.currentTime + .03; [...BEATS[k]].forEach((c, i) => c !== '.' && hit(t + i * .11, c === 'D')); NOTES[k].forEach((n, i) => string(t + i * .17, 220 * 2 ** ((n < 0 ? -2 : SCALE[n]) / 12)));
}
let rec = null;
export async function startRecording() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
  await unlock(); await ctx.audioWorklet.addModule('/js/mic.js'); const src = ctx.createMediaStreamSource(stream), node = new AudioWorkletNode(ctx, 'mic'), off = ctx.createGain(); off.gain.value = 0;
  rec = { stream, src, node, off, parts: [] }; node.port.onmessage = e => rec?.parts.length < 34 && rec.parts.push(e.data); src.connect(node).connect(off).connect(ctx.destination); // four seconds at most
}
export async function stopRecording() { // gives the words alone, evenly loud
  const r = rec; rec = null; if (!r) return null; await new Promise(k => setTimeout(k, 130)); r.stream.getTracks().forEach(x => x.stop()); r.src.disconnect(); r.node.disconnect(); r.off.disconnect();
  const x = new Float32Array(r.parts.length * 1920); r.parts.forEach((p, i) => x.set(p, i * 1920)); let top = 0; for (const v of x) top = Math.max(top, Math.abs(v)); if (top < .02) return null;
  let a = 0, z = x.length - 1; while (Math.abs(x[a]) < top * .06) a++; while (Math.abs(x[z]) < top * .06) z--; a = Math.max(0, a - 800); z = Math.min(x.length, z + 1600);
  const { encode } = await import('./adpcm.js'), y = x.slice(a, z - ((z - a) % 2)).map(v => v * .9 / top); return encode(y);
}
