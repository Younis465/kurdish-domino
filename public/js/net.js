// One live connection to the server, which repairs itself.
let ws, id = 0, tries = 0, timer, wanted = false, beat, last = 0;
const waiting = new Map(), on = {};
export const listen = o => Object.assign(on, o);
export async function api(path, body) {
  try {
    const r = await fetch('/api/' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
    return await r.json();
  } catch { return { err: 'offline' }; }
}
export function connect() {
  wanted = true; clearTimeout(timer);
  if (ws && ws.readyState < 2) return;
  const s = ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/ws');
  s.onopen = () => { last = Date.now(); };
  s.onmessage = e => {
    last = Date.now();
    if (e.data === 'pong' || s !== ws) return;
    const m = JSON.parse(e.data);
    if (m.t === 're') { waiting.get(m.id)?.(m); waiting.delete(m.id); return; }
    if (m.t === 'hello') { tries = 0; on.state?.(true); }
    on[m.t]?.(m);
  };
  s.onclose = e => {
    if (s !== ws) return;
    for (const f of waiting.values()) f({ err: 'offline' });
    waiting.clear();
    if (e.code === 4001) { wanted = false; on.signedout?.(); return; }
    if (e.code === 4003) { wanted = false; on.mustmail?.(); return; }
    if (!wanted) return;
    on.state?.(false);
    timer = setTimeout(connect, Math.min(8000, 400 * 1.7 ** tries++));
  };
  clearInterval(beat);
  beat = setInterval(() => { // notice dead mobile connections quickly
    if (ws?.readyState !== 1) return;
    if (Date.now() - last > 22000) { ws.close(); ws.onclose({ code: 0 }); return; }
    ws.send('ping');
  }, 8000);
}
export function disconnect() { wanted = false; clearTimeout(timer); clearInterval(beat); ws?.close(); }
export const ask = (t, o = {}) => new Promise(r => {
  if (ws?.readyState !== 1) return r({ err: 'offline' });
  const k = ++id; waiting.set(k, r); ws.send(JSON.stringify({ t, id: k, ...o }));
});
const wake = () => { if (wanted && document.visibilityState === 'visible') { tries = 0; if (!ws || ws.readyState > 1) connect(); else if (ws.readyState === 1) ws.send('ping'); } };
document.addEventListener('visibilitychange', wake); addEventListener('online', wake);
export const tell = m => { if (ws?.readyState === 1 && ws.bufferedAmount < 60000) ws.send(JSON.stringify(m)); }; // no answer expected
