// Joining with only a name and a password, then a whole match of two against two.
//   node test/join.test.mjs [address]
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WebSocket } from 'ws';
const BASE = process.argv[2] || 'http://127.0.0.1:8788', tag = Math.random().toString(36).slice(2, 6), sleep = ms => new Promise(r => setTimeout(r, ms));
// The old Gmail secrets are set on purpose: they must no longer have any effect.
const server = process.argv[2] ? null : spawn('npx', ['wrangler', 'dev', '--port', '8788', '--ip', '127.0.0.1', '--inspector-port', '9334', '--log-level', 'error', '--persist-to', mkdtempSync(join(tmpdir(), 'domino-')), '--var', 'GMAIL_USER:owner@gmail.com', '--var', 'GMAIL_APP_PASSWORD:abcdefgh'], { detached: true, stdio: ['ignore', 'ignore', 'inherit'] });
const post = async (p, b, cookie = '') => { const r = await fetch(BASE + '/api/' + p, { method: 'POST', headers: { origin: BASE, cookie }, body: JSON.stringify(b) }), text = await r.text(); return { status: r.status, cookie: r.headers.get('set-cookie')?.split(';')[0], ...(text ? JSON.parse(text) : {}) }; };
const until = async (fn, what, ms = 30000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = fn(); if (v) return v; await sleep(15); } throw new Error('waited too long: ' + what); };
class Seat {
  constructor(r) { this.cookie = r.cookie; this.me = r.me; this.wait = new Map(); this.id = 0; }
  connect() { return new Promise((ok, no) => { const w = this.ws = new WebSocket(BASE.replace('http', 'ws') + '/ws', { headers: { cookie: this.cookie, origin: BASE } }); w.on('error', no); w.on('close', c => no(new Error('closed ' + c)));
    w.on('message', d => { const m = JSON.parse(d); if (m.t === 'hello') { this.me = m.me; ok(this); } if (m.t === 'room') this.room = m.room; if (m.t === 're') { this.wait.get(m.id)?.(m); this.wait.delete(m.id); } }); }); }
  ask(t, o = {}) { return new Promise(r => { const id = ++this.id; this.wait.set(id, r); this.ws.send(JSON.stringify({ t, id, ...o })); }); }
  async do(t, o) { const r = await this.ask(t, o); assert.ok(!r.err, `${t}: ${r.err}`); return r.ok; }
}
let failed = false;
try {
  if (server) for (let i = 0; i < 80; i++) { try { await fetch(BASE + '/api/me'); break; } catch { await sleep(250); } }
  assert.equal((await (await fetch(BASE + '/api/me')).json()).mail, undefined);
  assert.equal((await post('code', { mail: 'a.b.c.d@gmail.com', name: 'x' + tag, pass: 'secret1' })).status, 404);
  const names = ['یەک', 'دوو', 'سێ', 'چوار'].map(n => n + tag), joined = [];
  for (const name of names) { const r = await post('register', { name, pass: 'secret1', avatar: { k: 'azniv' } }); assert.ok(r.me, JSON.stringify(r)); assert.match(r.recovery, /^\d{12}$/); joined.push(await new Seat(r).connect()); }
  console.log('  ok four players join with only a name and a password, even with the old Gmail secrets still set');
  assert.equal((await post('register', { name: names[0], pass: 'secret1' })).err, 'taken'); assert.equal((await post('register', { name: 'x' + tag })).err, 'password'); assert.equal((await post('register', { name: 'x' + tag, pass: '123' })).err, 'password');
  assert.equal((await post('login', { name: names[0], pass: 'wrong12' })).err, 'login'); assert.equal((await post('login', { name: names[0], pass: 'secret1' })).me.uid, joined[0].me.uid);
  assert.equal((await post('guest', { name: 'y' + tag })).status, 404); assert.equal((await post('secure', { pass: 'secret1' })).status, 404);
  console.log('  ok the same name and password open the account again; a password is always needed');

  const [a, b, c, d] = joined, { code } = await a.do('create', { cap: 4, opts: { mode: 'draw', target: 51, timer: 0, teams: true } });
  for (const p of [b, c, d]) await p.do('join', { code });
  await a.do('start'); let last = -1;
  for (;;) {
    const g = await until(() => { const s = joined.map(p => p.room?.g?.seq); return s.every(x => x === s[0] && x !== undefined) && s[0] !== last && a.room.g; }, 'everyone in step'); last = g.seq;
    assert.equal(g.teams, true); assert.equal(g.scores.length, 2);
    if (g.phase === 'over') break;
    if (g.phase === 'roundEnd') { await Promise.all(joined.map(p => p.ask('next'))); continue; }
    const who = joined.find(p => p.room.you === g.turn), m = who.room.g.legal[0]; if (m) await who.do('play', { tile: m.t, side: m.s });
  }
  const paid = joined.map(p => p.room.pay); assert.equal(paid[0], paid[2]); assert.equal(paid[1], paid[3]); assert.notEqual(paid[0], paid[1]);
  console.log('  ok a whole online match of two against two; partners win and lose together');

  console.log('JOIN PASSED');
} catch (e) { failed = true; console.error('JOIN FAILED', e); }
finally { try { if (server) process.kill(-server.pid, 'SIGKILL'); } catch {} process.exit(failed ? 1 : 0); }
