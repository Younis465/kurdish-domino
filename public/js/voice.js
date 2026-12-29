// Live voice between the players in a room (phone to phone).
import { ask } from './net.js';
const ICE = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
const pcs = new Map(); let stream = null, me = null;
export const inVoice = () => !!stream;
export async function join() { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
export function leave() { stream?.getTracks().forEach(x => x.stop()); stream = null; for (const id of [...pcs.keys()]) drop(id); }
function drop(id) { const p = pcs.get(id); if (!p) return; p.pc.close(); p.audio.remove(); pcs.delete(id); }
function peer(id) {
  if (pcs.has(id)) return pcs.get(id);
  const pc = new RTCPeerConnection({ iceServers: ICE }), audio = new Audio(), p = { pc, audio, wait: [] };
  audio.autoplay = true; audio.playsInline = true; document.body.append(audio); pcs.set(id, p);
  stream.getTracks().forEach(x => pc.addTrack(x, stream));
  pc.onicecandidate = e => e.candidate && ask('sig', { to: id, data: { ice: e.candidate } });
  pc.ontrack = e => { audio.srcObject = e.streams[0]; audio.play().catch(() => {}); };
  pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') { drop(id); if (stream) setTimeout(() => stream && offer(id), 1500); } };
  return p;
}
async function offer(id) { if (me > id) return; const { pc } = peer(id); await pc.setLocalDescription(await pc.createOffer()); ask('sig', { to: id, data: { sdp: pc.localDescription } }); }
export function sync(myId, uids) { // called whenever the room changes
  me = myId; if (!stream) return;
  for (const id of [...pcs.keys()]) if (!uids.includes(id)) drop(id);
  for (const id of uids) if (id !== me && !pcs.has(id)) offer(id); // the lower id calls the other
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
export const connected = () => [...pcs].filter(([, p]) => p.pc.connectionState === 'connected').map(([id]) => id);
