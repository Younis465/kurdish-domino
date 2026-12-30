// Live voice between the players in a room. Phones talk straight to each other where the network
// allows it; everyone else, and anyone listening with their own microphone off, hears through the server.
import { ask, tell } from './net.js';
import { encode, decode } from './adpcm.js';
const ICE = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
const pcs = new Map(), heads = new Map(); let stream = null, me = null, others = [], ctx = null, tap = null, quiet = 99, mute = () => false, opening = null, mending = false;
export const inVoice = () => !!stream;
export const setMute = f => { mute = f; };
const session = type => { try { if (navigator.audioSession && navigator.audioSession.type !== type) navigator.audioSession.type = type; } catch {} }; // iPhone: be heard with the silent switch on
export function unlock() { // browsers let a page play sound only after a touch
  ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume().catch(() => {});
  for (const { audio } of pcs.values()) if (audio.srcObject && audio.paused) audio.play().catch(() => {});
  if (stream && !alive()) mend();
}
const alive = () => stream.getTracks().some(x => x.readyState === 'live');
async function microphone() {
  if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('no microphone here', 'NotSupportedError');
  try { return await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
  catch (e) { if (['NotAllowedError', 'SecurityError', 'NotFoundError'].includes(e.name)) throw e; return navigator.mediaDevices.getUserMedia({ audio: true }); } // some phones refuse the finer settings
}
export function join() { return opening ||= open().finally(() => { opening = null; }); } // a second tap while the first is still at work changes nothing
async function open() {
  session('play-and-record'); unlock();
  try { stream = await microphone(); } catch (e) { session('auto'); throw e; }
  listenTo(); // not waited for: some phones start their sound slowly, and the button must answer at once
}
async function listenTo() { // our microphone, in pieces for those we cannot reach directly
  const s = stream; for (const x of s.getTracks()) x.onended = mend;
  try {
    const src = ctx.createMediaStreamSource(s), off = ctx.createGain(); off.gain.value = 0; let node;
    try { await ctx.audioWorklet.addModule('/js/mic.js'); node = new AudioWorkletNode(ctx, 'mic'); node.port.onmessage = e => piece(e.data); }
    catch { node = older(); }
    if (stream !== s) { src.disconnect(); return; } // switched off meanwhile
    src.connect(node).connect(off).connect(ctx.destination); tap = { src, node, off };
  } catch (e) { console.warn('voice relay', e.name); }
}
function older() { // the same work as mic.js, for phones without audio worklets
  const node = ctx.createScriptProcessor(4096, 1, 1), step = 16000 / ctx.sampleRate; let out = new Float32Array(1920), n = 0, at = 0, sum = 0, k = 0;
  node.onaudioprocess = e => { for (const v of e.inputBuffer.getChannelData(0)) { sum += v; k++; at += step; if (at >= 1) { at -= 1; out[n++] = sum / k; sum = 0; k = 0; if (n === 1920) { piece(out); out = new Float32Array(1920); n = 0; } } } };
  return node;
}
function untap() { if (!tap) return; if (tap.node.port) tap.node.port.onmessage = null; tap.node.onaudioprocess = null; for (const n of Object.values(tap)) n.disconnect(); tap = null; }
async function mend() { // a phone call or another app took the microphone: take it back
  if (!stream || mending || alive()) return; mending = true; const was = stream;
  try {
    const s = await microphone(); if (stream !== was) { s.getTracks().forEach(x => x.stop()); return; }
    untap(); stream = s; for (const { pc } of pcs.values()) for (const x of pc.getSenders()) await x.replaceTrack(s.getTracks()[0]);
    await listenTo();
  } catch {} finally { mending = false; } // still taken: tried again at the next touch, or when the game is opened again
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ctx) unlock(); });
export function leave() {
  stream?.getTracks().forEach(x => { x.onended = null; x.stop(); }); stream = null; for (const id of [...pcs.keys()]) drop(id);
  untap(); session('auto');
}
const up = p => p?.pc.connectionState === 'connected';
function piece(x) { // one piece from our microphone, for all but those who told us that they hear us directly
  const to = others.filter(id => { const p = pcs.get(id); return !(up(p) && p.hears); }); if (!stream || !to.length) return;
  let loud = 0; for (const v of x) loud += v * v;
  quiet = Math.sqrt(loud / x.length) > .003 ? 0 : quiet + 1; // nothing is sent while nobody speaks
  if (quiet < 6) tell({ t: 'vox', to, d: encode(x) });
}
export function vox({ from, d }) {
  const p = pcs.get(from); if (!ctx || ctx.state !== 'running' || mute(from) || (up(p) && p.heard)) return;
  if (!stream) session('playback');
  const x = decode(d), b = ctx.createBuffer(1, x.length, 16000), s = ctx.createBufferSource(); b.copyToChannel(x, 0); s.buffer = b; s.connect(ctx.destination);
  let at = heads.get(from) || 0; const now = ctx.currentTime;
  if (at < now + .02) at = now + .16; // a little in hand, against uneven networks
  if (at > now + .9) return; // fallen behind: skip, so the talk stays live
  s.start(at); heads.set(from, at + b.duration);
}
function drop(id) { const p = pcs.get(id); if (!p) return; clearInterval(p.watch); p.pc.close(); p.audio.remove(); pcs.delete(id); }
function peer(id) {
  if (pcs.has(id)) return pcs.get(id);
  const pc = new RTCPeerConnection({ iceServers: ICE }), audio = new Audio(), p = { pc, audio, wait: [], heard: false, hears: false, bytes: 0, still: 0 };
  audio.autoplay = true; audio.playsInline = true; document.body.append(audio); pcs.set(id, p);
  stream.getTracks().forEach(x => pc.addTrack(x, stream));
  pc.onicecandidate = e => e.candidate && ask('sig', { to: id, data: { ice: e.candidate } });
  pc.ontrack = e => { audio.srcObject = e.streams[0]; audio.muted = mute(id); audio.play().catch(() => {}); };
  p.watch = setInterval(async () => { // "direct" only counts while sound really arrives and plays; the other side is told, and sends through the server until then
    audio.muted = mute(id); let n = 0; try { (await pc.getStats()).forEach(x => { if (x.type === 'inbound-rtp') n = x.bytesReceived; }); } catch {}
    p.still = n > p.bytes ? 0 : p.still + 1; p.bytes = n; if (pcs.get(id) !== p) return;
    const now = n > 0 && p.still < 3 && !audio.paused && up(p); if (now !== p.heard) { p.heard = now; ask('sig', { to: id, data: { hear: now } }); }
  }, 700);
  pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') { drop(id); if (stream) setTimeout(() => stream && others.includes(id) && offer(id), 20000); } };
  return p;
}
async function offer(id) { if (me > id) return; const { pc } = peer(id); await pc.setLocalDescription(await pc.createOffer()); ask('sig', { to: id, data: { sdp: pc.localDescription } }); }
export function sync(myId, open, all) { // called whenever the room changes: whose microphones are on, and who is here
  me = myId; others = all.filter(id => id !== me); if (!stream || opening) return;
  if (!open.includes(me)) { ask('voice', { on: true }); return; } // the server had forgotten us
  for (const id of [...pcs.keys()]) if (!open.includes(id)) drop(id);
  for (const id of open) if (id !== me && !pcs.has(id)) offer(id); // the lower id calls the other
}
export async function signal({ from, data }) {
  if (!stream) return;
  if ('hear' in data) { const p = pcs.get(from); if (p) p.hears = !!data.hear; return; }
  if (data.sdp?.type === 'offer') drop(from);
  const p = peer(from);
  try {
    if (data.sdp) { await p.pc.setRemoteDescription(data.sdp); for (const c of p.wait.splice(0)) await p.pc.addIceCandidate(c);
      if (data.sdp.type === 'offer') { await p.pc.setLocalDescription(await p.pc.createAnswer()); ask('sig', { to: from, data: { sdp: p.pc.localDescription } }); } }
    else if (data.ice) { if (p.pc.remoteDescription) await p.pc.addIceCandidate(data.ice); else p.wait.push(data.ice); }
  } catch (e) { console.warn('voice', e.name); }
}
