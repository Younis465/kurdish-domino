// Signing up with a code sent to Gmail, against a stand-in for Gmail's server.
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { WebSocket } from 'ws';
const BASE = 'http://127.0.0.1:8788', sleep = ms => new Promise(r => setTimeout(r, ms)), mails = []; let refuse = false;
const smtp = createServer(s => { let data = false, buf = ''; const say = x => s.write(x + '\r\n'); say('220 hi'); s.on('error', () => {});
  s.on('data', d => { buf += d; for (;;) {
    if (data) { const i = buf.indexOf('\r\n.\r\n'); if (i < 0) return; mails.at(-1).body = buf.slice(0, i); buf = buf.slice(i + 5); data = false; say('250 ok'); continue; }
    const i = buf.indexOf('\r\n'); if (i < 0) return; const l = buf.slice(0, i); buf = buf.slice(i + 2);
    if (l.startsWith('EHLO')) { say('250-hi'); say('250 AUTH PLAIN'); } else if (l.startsWith('AUTH')) { const [, u, p] = Buffer.from(l.split(' ')[2], 'base64').toString().split('\0'); say(!refuse && u === 'owner@gmail.com' && p === 'abcdefgh' ? '235 ok' : '535 no'); }
    else if (l.startsWith('RCPT')) { mails.push({ to: l.match(/<(.*)>/)[1] }); say('250 ok'); } else if (l === 'DATA') { data = true; say('354 go'); } else if (l === 'QUIT') s.end('221 bye\r\n'); else say('250 ok'); } }); }).listen(8791, '127.0.0.1');
const STATE = mkdtempSync(join(tmpdir(), 'domino-'));
const v = x => ['--var', x];
const server = spawn('npx', ['wrangler', 'dev', '--port', '8788', '--ip', '127.0.0.1', '--inspector-port', '9334', '--log-level', 'error', '--persist-to', STATE, ...v('GMAIL_USER:owner@gmail.com'), ...v('GMAIL_APP_PASSWORD:abcd efgh'), ...v('SMTP_TEST:127.0.0.1:8791')], { detached: true, stdio: ['ignore', 'ignore', 'inherit'] });
const post = async (p, b) => (await fetch(BASE + '/api/' + p, { method: 'POST', headers: { origin: BASE }, body: JSON.stringify(b) })).json();
const codeIn = m => Buffer.from(m.body.split('\r\n\r\n')[1], 'base64').toString().match(/\b\d{6}\b/)[0];
try {
  for (let i = 0; i < 80; i++) { try { await fetch(BASE + '/api/me'); break; } catch { await sleep(250); } }
  assert.equal((await (await fetch(BASE + '/api/me')).json()).mail, true);
  const p = { name: 'ئاراس', pass: 'secret1' };
  assert.equal((await post('register', p)).err, 'mail'); assert.equal((await post('code', { ...p, mail: 'x@yahoo.com' })).err, 'mail'); assert.equal((await post('code', { ...p, mail: 'aras.k@gmail.com>\r\nRCPT TO:<z@z.z' })).err, 'mail');
  assert.equal((await post('register', { ...p, mail: 'aras.k@gmail.com', code: '123456' })).err, 'mailcode');
  assert.ok((await post('code', { ...p, mail: 'Aras.K+game@gmail.com' })).sent); assert.equal(mails[0].to, 'arask@gmail.com'); const c = codeIn(mails[0]);
  assert.equal((await post('register', { ...p, mail: 'aras.k@gmail.com', code: c === '000000' ? '111111' : '000000' })).err, 'mailcode');
  const r = await post('register', { ...p, mail: 'aras.k@gmail.com', code: c }); assert.equal(r.me.coins, 1000); assert.ok(r.me.pid);
  assert.equal((await post('register', { ...p, name: 'دلێر', mail: 'aras.k@gmail.com', code: c })).err, 'mailcode'); assert.equal((await post('code', { ...p, name: 'دلێر', mail: 'ara.sk@gmail.com' })).err, 'mailused');
  assert.ok((await post('login', p)).me);
  assert.ok((await post('code', { ...p, name: 'دلێر', mail: 'diler@gmail.com' })).sent); const real = codeIn(mails[1]); for (let i = 0; i < 5; i++) await post('register', { ...p, name: 'دلێر', mail: 'diler@gmail.com', code: 'x' }); assert.equal((await post('register', { ...p, name: 'دلێر', mail: 'diler@gmail.com', code: real })).err, 'mailcode');
  assert.ok((await post('login', { name: 'aras.k@gmail.com', pass: 'secret1' })).me); // the address works as a name too
  // an account from before Gmail
  for (const f of readdirSync(STATE, { recursive: true }).filter(x => String(x).endsWith('.sqlite'))) { const db = new DatabaseSync(join(STATE, String(f))); try { db.exec("PRAGMA busy_timeout=3000; UPDATE users SET mail=NULL"); } catch {} db.close(); }
  const r2 = await fetch(BASE + '/api/login', { method: 'POST', headers: { origin: BASE }, body: JSON.stringify(p) }), cookie = r2.headers.get('set-cookie').split(';')[0]; assert.equal((await r2.json()).me.mustMail, true);
  const knock = () => new Promise(ok => { const w = new WebSocket('ws://127.0.0.1:8788/ws', { headers: { cookie, origin: BASE } }); w.on('message', () => { ok('in'); w.close(); }); w.on('close', c => ok(c)); }); assert.equal(await knock(), 4003);
  const link = async b => (await fetch(BASE + '/api/link', { method: 'POST', headers: { origin: BASE, cookie }, body: JSON.stringify(b) })).json();
  assert.equal((await post('link', { mail: 'old@gmail.com' })).err, 'bad'); assert.ok((await link({ mail: 'oldie@gmail.com' })).sent); assert.equal((await link({ mail: 'oldie@gmail.com', code: 'x' })).err, 'mailcode');
  assert.equal((await link({ mail: 'oldie@gmail.com', code: codeIn(mails.at(-1)) })).me.mustMail, false); assert.equal(await knock(), 'in');
  refuse = true; assert.equal((await post('code', { ...p, name: 'هێمن', mail: 'hemin@gmail.com' })).err, 'mailfail');
  console.log('sign-up by Gmail code passed: sent once, five guesses at most, one account per inbox; older accounts must add theirs');
} finally { try { process.kill(-server.pid, 'SIGKILL'); } catch {} process.exit(); }
