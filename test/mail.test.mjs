// Signing up with a code sent to Gmail, against a stand-in for Gmail's server.
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const BASE = 'http://127.0.0.1:8788', sleep = ms => new Promise(r => setTimeout(r, ms)), mails = []; let refuse = false;
const smtp = createServer(s => { let data = false, buf = ''; const say = x => s.write(x + '\r\n'); say('220 hi'); s.on('error', () => {});
  s.on('data', d => { buf += d; for (;;) {
    if (data) { const i = buf.indexOf('\r\n.\r\n'); if (i < 0) return; mails.at(-1).body = buf.slice(0, i); buf = buf.slice(i + 5); data = false; say('250 ok'); continue; }
    const i = buf.indexOf('\r\n'); if (i < 0) return; const l = buf.slice(0, i); buf = buf.slice(i + 2);
    if (l.startsWith('EHLO')) { say('250-hi'); say('250 AUTH PLAIN'); } else if (l.startsWith('AUTH')) { const [, u, p] = Buffer.from(l.split(' ')[2], 'base64').toString().split('\0'); say(!refuse && u === 'owner@gmail.com' && p === 'abcdefgh' ? '235 ok' : '535 no'); }
    else if (l.startsWith('RCPT')) { mails.push({ to: l.match(/<(.*)>/)[1] }); say('250 ok'); } else if (l === 'DATA') { data = true; say('354 go'); } else if (l === 'QUIT') s.end('221 bye\r\n'); else say('250 ok'); } }); }).listen(8791, '127.0.0.1');
const v = x => ['--var', x];
const server = spawn('npx', ['wrangler', 'dev', '--port', '8788', '--ip', '127.0.0.1', '--inspector-port', '9334', '--log-level', 'error', '--persist-to', mkdtempSync(join(tmpdir(), 'domino-')), ...v('GMAIL_USER:owner@gmail.com'), ...v('GMAIL_APP_PASSWORD:abcd efgh'), ...v('SMTP_TEST:127.0.0.1:8791')], { detached: true, stdio: ['ignore', 'ignore', 'inherit'] });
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
  refuse = true; assert.equal((await post('code', { ...p, name: 'هێمن', mail: 'hemin@gmail.com' })).err, 'mailfail');
  console.log('sign-up by Gmail code passed: sent once, five guesses at most, one account per inbox');
} finally { try { process.kill(-server.pid, 'SIGKILL'); } catch {} process.exit(); }
