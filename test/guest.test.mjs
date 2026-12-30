// Guests: playing with only a name, two against two, and adding a password later.
//   node test/guest.test.mjs [address]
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
  const full = await post('register', { name: 'ئاراس' + tag, pass: 'secret1' }); assert.ok(full.me); assert.equal(full.me.guest, false);
  console.log('  ok no email is asked for, even with the old secrets still set');

  const names = ['یەک', 'دوو', 'سێ', 'چوار'].map(n => n + tag), joined = [];
  for (const name of names) { const r = await post('guest', { name, avatar: { k: 'azniv' } }); assert.ok(r.me, JSON.stringify(r)); assert.equal(r.me.guest, true); assert.equal(r.me.admin, false); joined.push(await new Seat(r).connect()); }
  assert.equal((await post('guest', { name: names[0] })).err, 'taken'); assert.equal((await post('guest', { name: '!' })).err, 'name');
  assert.equal((await post('login', { name: names[0], pass: '' })).err, 'login'); assert.equal((await post('reset', { name: names[0], code: '', pass: 'stolen1' })).err, 'recovery');
  console.log('  ok four guests join with only a name; nobody else can take or open their accounts');

  const [a, b, c, d] = joined, { code } = await a.do('create', { cap: 4, opts: { mode: 'draw', target: 51, timer: 0, teams: true } });
  for (const p of [b, c, d]) await p.do('join', { code });
  assert.equal((await a.ask('stake', { stake: 50 })).err, 'guest'); assert.equal((await new Promise(r => r(a.ask('agree')))).err, 'bad');
  await a.do('start'); let last = -1;
  for (;;) {
    const g = await until(() => { const s = joined.map(p => p.room?.g?.seq); return s.every(x => x === s[0] && x !== undefined) && s[0] !== last && a.room.g; }, 'everyone in step'); last = g.seq;
    assert.equal(g.teams, true); assert.equal(g.scores.length, 2);
    if (g.phase === 'over') break;
    if (g.phase === 'roundEnd') { await Promise.all(joined.map(p => p.ask('next'))); continue; }
    const who = joined.find(p => p.room.you === g.turn), m = who.room.g.legal[0]; if (m) await who.do('play', { tile: m.t, side: m.s });
  }
  const paid = joined.map(p => p.room.pay); assert.equal(paid[0], paid[2]); assert.equal(paid[1], paid[3]); assert.notEqual(paid[0], paid[1]);
  console.log('  ok a whole online match of two against two between guests; partners win and lose together');

  for (const p of joined) await p.do('leave');
  assert.equal((await a.ask('search', { cap: 2, stake: 50 })).err, 'guest');
  // an owner who has a password sets coins, with a guest at the table
  const o = await new Seat(full).connect(), r2 = await o.do('create', { cap: 2 }); await o.do('stake', { stake: 50 }); await b.do('join', { code: r2.code });
  assert.equal((await b.ask('agree')).err, 'guest'); assert.equal((await o.ask('start')).err, 'guests'); await o.do('leave'); await b.do('leave');
  console.log('  ok guests cannot play for coins');

  const before = (await (await fetch(BASE + '/api/me', { headers: { cookie: a.cookie } })).json());
  assert.equal((await post('secure', { pass: '123' }, a.cookie)).err, 'password'); assert.equal((await post('secure', { pass: 'secret1' })).err, 'bad');
  const kept = await post('secure', { pass: 'secret1' }, a.cookie); assert.equal(kept.me.guest, false); assert.equal(kept.me.uid, before.uid); assert.equal(kept.me.coins, before.coins); assert.match(kept.recovery, /^\d{12}$/);
  assert.equal((await post('secure', { pass: 'other12' }, a.cookie)).err, 'bad');
  assert.equal((await post('login', { name: names[0], pass: 'secret1' })).me.uid, before.uid);
  assert.ok((await post('reset', { name: names[0], code: kept.recovery, pass: 'secret2' })).me);
  console.log('  ok a guest adds a password and keeps the same account and coins');

  await post('logout', {}, b.cookie); const again = await post('guest', { name: names[1] }); assert.ok(again.me); assert.notEqual(again.me.uid, b.me.uid);
  console.log('  ok the name of a guest who signs out is free again');
  console.log('GUESTS PASSED');
} catch (e) { failed = true; console.error('GUESTS FAILED', e); }
finally { try { if (server) process.kill(-server.pid, 'SIGKILL'); } catch {} process.exit(failed ? 1 : 0); }
