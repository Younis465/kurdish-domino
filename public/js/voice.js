// Live voice between the players in a room. Phones talk straight to each other where the network
// allows it; everyone else, and anyone listening with their own microphone off, hears through the server.
import { ask, tell } from './net.js';
import { encode, decode } from './adpcm.js';
const ICE = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
const pcs = new Map(), heads = new Map(); let stream = null, me = null, others = [], ctx = null, tap = null, quiet = 99, mute = () => false;
export const inVoice = () => !!stream;
export const setMute = f => { mute = f; };
export function unlock() { // browsers let a page play sound only after a touch
  ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume().catch(() => {});
  for (const { audio } of pcs.values()) if (audio.srcObject && audio.paused) audio.play().catch(() => {});
}
export async function join() {
  unlock();
  stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  try {
    await ctx.audioWorklet.addModule('/js/mic.js');
    const src = ctx.createMediaStreamSource(stream), node = new AudioWorkletNode(ctx, 'mic'), off = ctx.createGain(); off.gain.value = 0;
    src.connect(node).connect(off).connect(ctx.destination); node.port.onmessage = e => piece(e.data); tap = { src, node, off };
  } catch (e) { console.warn('voice relay', e.name); }
}
export function leave() {
  stream?.getTracks().forEach(x => x.stop()); stream = null; for (const id of [...pcs.keys()]) drop(id);
  if (tap) { tap.node.port.onmessage = null; for (const n of Object.values(tap)) n.disconnect(); tap = null; }
}
const direct = id => pcs.get(id)?.pc.connectionState === 'connected' && pcs.get(id).heard;
function piece(x) { // one piece from our microphone, for those we cannot reach directly
  const to = others.filter(id => !direct(id)); if (!stream || !to.length) return;
  let loud = 0; for (const v of x) loud += v * v;
  quiet = Math.sqrt(loud / x.length) > .006 ? 0 : quiet + 1; // nothing is sent while nobody speaks
  if (quiet < 6) tell({ t: 'vox', to, d: encode(x) });
}
export function vox({ from, d }) {
  if (!ctx || ctx.state !== 'running' || mute(from) || direct(from)) return;
  const x = decode(d), b = ctx.createBuffer(1, x.length, 16000), s = ctx.createBufferSource(); b.copyToChannel(x, 0); s.buffer = b; s.connect(ctx.destination);
  let at = heads.get(from) || 0; const now = ctx.currentTime;
  if (at < now + .02) at = now + .16; // a little in hand, against uneven networks
  if (at > now + .9) return; // fallen behind: skip, so the talk stays live
  s.start(at); heads.set(from, at + b.duration);
}
function drop(id) { const p = pcs.get(id); if (!p) return; clearInterval(p.watch); p.pc.close(); p.audio.remove(); pcs.delete(id); }
function peer(id) {
  if (pcs.has(id)) return pcs.get(id);
  const pc = new RTCPeerConnection({ iceServers: ICE }), audio = new Audio(), p = { pc, audio, wait: [], heard: false, bytes: 0 };
  audio.autoplay = true; audio.playsInline = true; document.body.append(audio); pcs.set(id, p);
  stream.getTracks().forEach(x => pc.addTrack(x, stream));
  pc.onicecandidate = e => e.candidate && ask('sig', { to: id, data: { ice: e.candidate } });
  pc.ontrack = e => { audio.srcObject = e.streams[0]; audio.muted = mute(id); audio.play().catch(() => {}); };
  p.watch = setInterval(async () => { // "direct" only counts while sound really arrives
    audio.muted = mute(id); let n = 0; try { (await pc.getStats()).forEach(x => { if (x.type === 'inbound-rtp') n = x.bytesReceived; }); } catch {}
    p.heard = n > p.bytes && !audio.paused; p.bytes = n;
  }, 2000);
  pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') { drop(id); if (stream) setTimeout(() => stream && others.includes(id) && offer(id), 20000); } };
  return p;
}
async function offer(id) { if (me > id) return; const { pc } = peer(id); await pc.setLocalDescription(await pc.createOffer()); ask('sig', { to: id, data: { sdp: pc.localDescription } }); }
export function sync(myId, open, all) { // called whenever the room changes: whose microphones are on, and who is here
  me = myId; others = all.filter(id => id !== me); if (!stream) return;
  if (!open.includes(me)) { ask('voice', { on: true }); return; } // the server had forgotten us
  for (const id of [...pcs.keys()]) if (!open.includes(id)) drop(id);
  for (const id of open) if (id !== me && !pcs.has(id)) offer(id); // the lower id calls the other
}
export async function signal({ from, data }) {
  if (!stream) return;
  if (data.sdp?.type === 'offer') drop(from);
  const p = peer(from);
  try {
    if (data.sdp) { await p.pc.setRemoteDescription(data.sdp); for (const c of p.wait.splice(0)) await p.pc.addIceCandidate(c);
      if (data.sdp.type === 'offer') { await p.pc.setLocalDescription(await p.pc.createAnswer()); ask('sig', { to: from, data: { sdp: p.pc.localDescription } }); } }
    else if (data.ice) { if (p.pc.remoteDescription) await p.pc.addIceCandidate(data.ice); else p.wait.push(data.ice); }
  } catch (e) { console.warn('voice', e.name); }
}
