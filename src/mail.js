// Sends the sign-up code through the owner's own Gmail account.
// Switched on by the secrets GMAIL_USER and GMAIL_APP_PASSWORD (an "app password", not the normal one).
import { connect } from 'cloudflare:sockets';
const b64 = s => { let o = ''; for (const c of new TextEncoder().encode(s)) o += String.fromCharCode(c); return btoa(o); };
export const mailOn = env => !!(env.GMAIL_USER && env.GMAIL_APP_PASSWORD);
// One inbox, one account: Gmail ignores dots, capitals and anything after a plus.
export function gmailKey(s) {
  const m = String(s || '').trim().toLowerCase().match(/^([a-z0-9][a-z0-9.]{3,40})(?:\+[a-z0-9._-]{0,30})?@(?:gmail|googlemail)\.com$/);
  return m ? m[1].replace(/\./g, '') + '@gmail.com' : null;
}
export async function sendCode(env, to, code) {
  const user = env.GMAIL_USER.trim(), test = env.SMTP_TEST; // SMTP_TEST: a stand-in server for the tests
  const [hostname, port] = test ? test.split(':') : ['smtp.gmail.com', 465];
  const sock = connect({ hostname, port: +port }, { secureTransport: test ? 'off' : 'on', allowHalfOpen: false });
  const w = sock.writable.getWriter(), r = sock.readable.getReader(), dec = new TextDecoder(); let buf = '', timer;
  const say = s => w.write(new TextEncoder().encode(s + '\r\n'));
  const hear = async want => { for (;;) { const m = buf.match(/^(?:\d{3}-.*\r\n)*(\d{3}) .*\r\n/); if (m) { buf = buf.slice(m[0].length); if (m[1] !== want) throw new Error(`smtp ${m[1]}, wanted ${want}`); return; } const x = await r.read(); if (x.done) throw new Error('smtp closed'); buf += dec.decode(x.value, { stream: true }); } };
  const text = `دۆمینۆی کوردی\n\nکۆدی دروستکردنی هەژمارەکەت: ${code}\n١٠ خولەک کار دەکات. ئەگەر تۆ داوات نەکردووە، ئەم نامەیە پشتگوێ بخە.\n\nYour Kurdish Domino code: ${code}\nIt works for 10 minutes. If you did not ask for it, ignore this message.\n`;
  const work = async () => {
    await hear('220'); await say('EHLO domino'); await hear('250');
    await say('AUTH PLAIN ' + b64(`\0${user}\0${env.GMAIL_APP_PASSWORD.replace(/\s/g, '')}`)); await hear('235');
    await say(`MAIL FROM:<${user}>`); await hear('250'); await say(`RCPT TO:<${to}>`); await hear('250'); await say('DATA'); await hear('354');
    await say([`From: =?UTF-8?B?${b64('دۆمینۆی کوردی')}?= <${user}>`, `To: <${to}>`, `Subject: =?UTF-8?B?${b64('کۆد: ' + code + ' · Kurdish Domino')}?=`, `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`, `Message-ID: <${crypto.randomUUID()}@${user.split('@')[1]}>`, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64', '', b64(text).replace(/.{76}/g, '$&\r\n'), '.'].join('\r\n')); await hear('250');
    await say('QUIT');
  };
  try { await Promise.race([work(), new Promise((_, no) => { timer = setTimeout(() => no(new Error('smtp timeout')), 15000); })]); }
  finally { clearTimeout(timer); try { await sock.close(); } catch {} }
}
