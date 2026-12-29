// The Hub: one always-consistent server object that holds accounts, friends,
// rooms, live games and rankings. All game decisions are made here; phones only
// ask. Every change to a room is written to the database first, so a restart,
// an update or a lost connection never loses a match.
import { DurableObject } from 'cloudflare:workers';
import * as E from './engine.js';
import * as D from './dama.js';
import { chooseMove } from './bot.js';
import { START_COINS, TABLES, REWARD, GIFT, GIFT_EVERY, STAKES } from '../public/js/prices.js';
import { THINGS } from '../public/js/throw.js';
import { PHRASES } from '../public/js/phrases.js';
import { mailOn, gmailKey, sendCode } from './mail.js';
import { token, sha, hashPassword, same, cleanName, nameKey, digits } from './auth.js';

const DAY = 864e5, MIN = 6e4, GONE = 90000;
const GAMES = ['domino', 'dama'];
const BOT_NAMES = ['شێرکۆ', 'هێمن', 'ڕۆژین', 'دلێر', 'شیلان', 'کاروان'];
const LEVELS = ['easy', 'medium', 'hard'];
const pick = (v, list, d) => (list.includes(v) ? v : d);
const int = (v, lo, hi, d) => (Number.isInteger(v) && v >= lo && v <= hi ? v : d);

export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, name TEXT, key TEXT UNIQUE, pass TEXT, salt TEXT, rec TEXT,
        avatar TEXT, photo TEXT, photov INTEGER DEFAULT 0, created INTEGER, banned INTEGER DEFAULT 0, admin INTEGER DEFAULT 0, seen INTEGER);
      CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, uid TEXT, exp INTEGER);
      CREATE INDEX IF NOT EXISTS s_uid ON sessions(uid);
      CREATE TABLE IF NOT EXISTS friends(a TEXT, b TEXT, ok INTEGER DEFAULT 0, ts INTEGER, PRIMARY KEY(a,b));
      CREATE INDEX IF NOT EXISTS f_b ON friends(b);
      CREATE TABLE IF NOT EXISTS invites(id TEXT PRIMARY KEY, uid TEXT, sender TEXT, code TEXT, ts INTEGER);
      CREATE INDEX IF NOT EXISTS i_uid ON invites(uid);
      CREATE TABLE IF NOT EXISTS matches(id TEXT PRIMARY KEY, ts INTEGER, mode TEXT, target INTEGER, teams INTEGER, ranked INTEGER, rounds INTEGER, players TEXT);
      CREATE TABLE IF NOT EXISTS results(mid TEXT, uid TEXT, ts INTEGER, win INTEGER, points INTEGER, ranked INTEGER, players INTEGER, best INTEGER, PRIMARY KEY(mid,uid));
      CREATE INDEX IF NOT EXISTS r_uid ON results(uid,ts);
      CREATE INDEX IF NOT EXISTS r_ts ON results(ranked,ts);
      CREATE TABLE IF NOT EXISTS reports(id TEXT PRIMARY KEY, sender TEXT, target TEXT, text TEXT, ts INTEGER);
      CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY, data TEXT);
    `);
    try { this.sql.exec('ALTER TABLE users ADD COLUMN google TEXT'); } catch {} // already there
    try { this.sql.exec(`ALTER TABLE users ADD COLUMN coins INTEGER NOT NULL DEFAULT ${START_COINS}`); } catch {} // players from before coins get them too
    try { this.sql.exec("ALTER TABLE users ADD COLUMN owned TEXT NOT NULL DEFAULT ''"); } catch {}
    try { this.sql.exec('ALTER TABLE users ADD COLUMN gift INTEGER NOT NULL DEFAULT 0'); } catch {}
    this.sql.exec('CREATE UNIQUE INDEX IF NOT EXISTS u_google ON users(google)');
    // every account has a number of its own; and an address, if it was made with Gmail
    for (const c of ['pid INTEGER', 'mail TEXT']) try { this.sql.exec('ALTER TABLE users ADD COLUMN ' + c); } catch {}
    this.sql.exec(`CREATE UNIQUE INDEX IF NOT EXISTS u_pid ON users(pid); CREATE UNIQUE INDEX IF NOT EXISTS u_mail ON users(mail);
      CREATE TABLE IF NOT EXISTS codes(mail TEXT PRIMARY KEY, hash TEXT, exp INTEGER, tries INTEGER);
      CREATE TABLE IF NOT EXISTS voices(id TEXT PRIMARY KEY, data TEXT, v INTEGER);
      CREATE TABLE IF NOT EXISTS done(what TEXT PRIMARY KEY);`);
    for (const { id } of this.all('SELECT id FROM users WHERE pid IS NULL')) this.number(id);
    if (!this.one("SELECT 1 x FROM done WHERE what='bonus1500'")) ctx.storage.transactionSync(() => { this.sql.exec('UPDATE users SET coins=coins+1500'); this.sql.exec("INSERT INTO done VALUES('bonus1500')"); }); // a present to everyone who was here by then, once
    // coins given by the site's owner to one account: [name of the gift, account ID, coins]; each is given once
    for (const [what, pid, n] of [['gift-1', 9113412, 10000]]) if (!this.one('SELECT 1 x FROM done WHERE what=?', what) && this.one('SELECT 1 x FROM users WHERE pid=?', pid)) ctx.storage.transactionSync(() => { this.sql.exec('UPDATE users SET coins=coins+? WHERE pid=?', n, pid); this.sql.exec('INSERT INTO done VALUES(?)', what); });
    this.conns = new Map(); // uid -> Set of sockets
    this.rooms = new Map(); // code -> room
    this.at = new Map();    // uid -> code of the room they sit in
    this.limits = new Map();
    this.boards = new Map();
    this.mics = new Set();  // who has joined voice
    for (const ws of ctx.getWebSockets()) {
      const { uid, mic } = ws.deserializeAttachment() || {};
      if (uid) { this.addConn(uid, ws); if (mic) this.mics.add(uid); } // the object sleeps between moves; open microphones must survive that
    }
    const now = Date.now();
    for (const { data } of this.all('SELECT data FROM rooms')) {
      const r = JSON.parse(data);
      this.rooms.set(r.code, r);
      for (const s of r.seats) if (s?.uid && !s.left) {
        this.at.set(s.uid, r.code);
        if (!this.online(s.uid) && !s.off) s.off = now;
      }
    }
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    this.arm();
  }

  // ---------- small helpers
  all(q, ...a) { return this.sql.exec(q, ...a).toArray(); }
  one(q, ...a) { return this.all(q, ...a)[0]; }
  online(uid) { return this.conns.has(uid); }
  addConn(uid, ws) { if (!this.conns.has(uid)) this.conns.set(uid, new Set()); this.conns.get(uid).add(ws); }
  send(uid, msg) { const s = JSON.stringify(msg); for (const ws of this.conns.get(uid) || []) try { ws.send(s); } catch {} }
  limited(key, max, ms) {
    const now = Date.now();
    if (this.limits.size > 5000) for (const [k, v] of this.limits) if (v.until < now) this.limits.delete(k);
    let e = this.limits.get(key);
    if (!e || e.until < now) this.limits.set(key, e = { n: 0, until: now + ms });
    return ++e.n > max;
  }
  pub(u) { return { uid: u.id, name: u.name, avatar: JSON.parse(u.avatar), pv: u.photov }; }
  voices() { return Object.fromEntries(this.all('SELECT id, v FROM voices').map(x => [x.id, x.v])); }
  number(id) { let n; do n = 1000000 + E.secureRandom(9000000); while (this.one('SELECT 1 x FROM users WHERE pid=?', n)); this.sql.exec('UPDATE users SET pid=? WHERE id=?', n, id); }
  user(uid) { return this.one('SELECT * FROM users WHERE id=?', uid); }

  // ---------- HTTP: accounts
  async fetch(req) {
    const url = new URL(req.url), p = url.pathname;
    const ip = req.headers.get('cf-connecting-ip') || 'local';
    try {
      if (p === '/ws') return await this.openSocket(req);
      if (p.startsWith('/api/photo/') && req.method === 'GET') return this.photo(p.slice(11));
      if (p.startsWith('/api/voice/') && req.method === 'GET') { const x = this.one('SELECT data FROM voices WHERE id=?', p.slice(11)); return new Response(x?.data || '', { status: x ? 200 : 404, headers: { 'content-type': 'text/plain', 'cache-control': x ? 'public, max-age=31536000, immutable' : 'no-store', 'x-content-type-options': 'nosniff' } }); }
      if (p === '/api/me' && req.method === 'GET') {
        const u = await this.session(req);
        return Response.json({ ...(u && this.me(u)), google: this.google(), mail: mailOn(this.env) }, { headers: { 'cache-control': 'no-store' } });
      }
      if (p === '/api/google' && req.method === 'GET') return this.googleStart(url);
      if (p === '/api/google/done' && req.method === 'GET') return await this.googleDone(req, url, ip);
      if (req.method !== 'POST') return new Response('', { status: 404 });
      const raw = await req.text();
      if (raw.length > 4000) throw 'big';
      const b = JSON.parse(raw || '{}');
      if (p === '/api/link') return await this.link(req, b, ip);
      if (p === '/api/code') return await this.mailCode(b, ip);
      if (p === '/api/register') return await this.register(b, ip, url);
      if (p === '/api/login') return await this.login(b, ip, url);
      if (p === '/api/reset') return await this.reset(b, ip, url);
      if (p === '/api/logout') {
        const t = this.cookie(req);
        if (t) this.sql.exec('DELETE FROM sessions WHERE hash=?', await sha(t));
        return Response.json({}, { headers: { 'set-cookie': this.setCookie('', 0, url) } });
      }
      return new Response('', { status: 404 });
    } catch (e) {
      if (typeof e === 'string') return Response.json({ err: e }, { status: 400 });
      if (e instanceof SyntaxError) return Response.json({ err: 'bad' }, { status: 400 });
      console.error(e.stack || e);
      return Response.json({ err: 'server' }, { status: 500 });
    }
  }
  cookie(req) { return (req.headers.get('cookie') || '').match(/(?:^|; )kd=([0-9a-f]{64})/)?.[1]; }
  setCookie(v, age, url) { return `kd=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${url.protocol === 'https:' ? '; Secure' : ''}`; }
  async session(req) {
    const t = this.cookie(req);
    if (!t) return null;
    const s = this.one('SELECT uid FROM sessions WHERE hash=? AND exp>?', await sha(t), Date.now());
    const u = s && this.user(s.uid);
    return u && !u.banned ? u : null;
  }
  async startSession(u, url, extra) {
    const t = token(), now = Date.now();
    this.sql.exec('DELETE FROM sessions WHERE exp<?', now);
    this.sql.exec('INSERT INTO sessions VALUES(?,?,?)', await sha(t), u.id, now + 180 * DAY);
    return Response.json({ me: this.me(u), ...extra }, { headers: { 'set-cookie': this.setCookie(t, 180 * 86400, url) } });
  }
  password(pw) { if (typeof pw !== 'string' || pw.length < 6 || pw.length > 100) throw 'password'; return pw; }
  newRecovery() { return Array.from({ length: 12 }, () => E.secureRandom(10)).join(''); }
  // With Gmail switched on, a new account needs the code that was sent to its address.
  async mailCode(b, ip) {
    if (!mailOn(this.env)) throw 'bad';
    const mail = gmailKey(b.mail), name = cleanName(b.name);
    if (!mail) throw 'mail';
    if (!name || !nameKey(name)) throw 'name';
    if (this.one('SELECT 1 x FROM users WHERE key=?', nameKey(name))) throw 'taken';
    this.password(b.pass);
    return this.mailTo(mail, ip);
  }
  async mailTo(mail, ip) {
    if (this.limited('cd' + ip, 15, 60 * MIN) || this.limited('cm' + mail, 4, 60 * MIN) || this.limited('cd*', 300, DAY)) throw 'slow';
    if (this.one('SELECT 1 x FROM users WHERE mail=?', mail)) throw 'mailused';
    const code = Array.from({ length: 6 }, () => E.secureRandom(10)).join('');
    this.sql.exec('DELETE FROM codes WHERE exp<?', Date.now());
    this.sql.exec('INSERT OR REPLACE INTO codes VALUES(?,?,?,0)', mail, await sha(mail + code), Date.now() + 10 * MIN);
    try { await sendCode(this.env, mail, code); } catch (e) { console.error('mail', e.message); throw 'mailfail'; }
    if (!this.mailWorks()) this.sql.exec("INSERT INTO done VALUES('mailworks')");
    return Response.json({ sent: true });
  }
  mailWorks() { return !!this.one("SELECT 1 x FROM done WHERE what='mailworks'"); }
  // Accounts from before Gmail: asked to add an address, and once a code has really been delivered to someone, required to.
  async link(req, b, ip) {
    const u = await this.session(req), mail = gmailKey(b.mail);
    if (!u || !mailOn(this.env)) throw 'bad';
    if (u.mail) return Response.json({ me: this.me(u) });
    if (!mail) throw 'mail';
    if (!b.code) return this.mailTo(mail, ip);
    await this.checkCode(mail, b.code);
    if (this.one('SELECT 1 x FROM users WHERE mail=?', mail)) throw 'mailused';
    this.sql.exec('UPDATE users SET mail=? WHERE id=?', mail, u.id); this.sql.exec('DELETE FROM codes WHERE mail=?', mail);
    return Response.json({ me: this.me(this.user(u.id)) });
  }
  async checkCode(mail, code) {
    const c = this.one('SELECT * FROM codes WHERE mail=? AND exp>?', mail, Date.now());
    if (!c || c.tries >= 5) throw 'mailcode';
    this.sql.exec('UPDATE codes SET tries=tries+1 WHERE mail=?', mail);
    if (!same(await sha(mail + digits(code).replace(/\D/g, '')), c.hash)) throw 'mailcode';
  }
  async register(b, ip, url) {
    if (this.limited('reg' + ip, 30, 60 * MIN)) throw 'slow';
    const name = cleanName(b.name);
    if (!name || !nameKey(name)) throw 'name';
    const pw = this.password(b.pass), key = nameKey(name);
    if (this.one('SELECT 1 x FROM users WHERE key=?', key)) throw 'taken';
    const mail = mailOn(this.env) ? gmailKey(b.mail) : null;
    if (mailOn(this.env)) { if (!mail) throw 'mail'; await this.checkCode(mail, b.code); }
    const id = token(8), salt = token(16), code = this.newRecovery();
    const pass = await hashPassword(pw, salt), rec = await sha(salt + code);
    if (this.one('SELECT 1 x FROM users WHERE key=?', key)) throw 'taken'; // someone may have finished first
    if (mail) { if (this.one('SELECT 1 x FROM users WHERE mail=?', mail)) throw 'mailused'; this.sql.exec('DELETE FROM codes WHERE mail=?', mail); }
    const first = this.one('SELECT COUNT(*) n FROM users').n === 0;
    this.sql.exec('INSERT INTO users(id,name,key,pass,salt,rec,avatar,created,admin,seen) VALUES(?,?,?,?,?,?,?,?,?,?)',
      id, name, key, pass, salt, rec, JSON.stringify(this.avatar(b.avatar)), Date.now(), first ? 1 : 0, Date.now());
    this.number(id); if (mail) this.sql.exec('UPDATE users SET mail=? WHERE id=?', mail, id);
    return this.startSession(this.user(id), url, { recovery: code });
  }
  async login(b, ip, url) {
    const key = gmailKey(b.name) || nameKey(cleanName(b.name) || '');
    if (this.limited('in' + ip + key, 10, 10 * MIN) || this.limited('in' + key, 50, 60 * MIN)) throw 'slow';
    const byMail = gmailKey(b.name), u = byMail ? this.one('SELECT * FROM users WHERE mail=?', byMail) : this.one('SELECT * FROM users WHERE key=?', key);
    const h = await hashPassword(String(b.pass || '').slice(0, 100), u?.salt || 'x'); // same work either way
    if (!u || !same(h, u.pass)) throw 'login';
    if (u.banned) throw 'banned';
    return this.startSession(u, url);
  }
  async reset(b, ip, url) {
    const key = nameKey(cleanName(b.name) || '');
    if (this.limited('rs' + ip, 10, 60 * MIN) || this.limited('rs' + key, 20, 60 * MIN)) throw 'slow';
    const u = this.one('SELECT * FROM users WHERE key=?', key);
    const code = digits(b.code).replace(/\D/g, '');
    if (!u || !same(await sha(u.salt + code), u.rec)) throw 'recovery';
    if (u.banned) throw 'banned';
    const pw = this.password(b.pass), salt = token(16), fresh = this.newRecovery();
    this.sql.exec('UPDATE users SET pass=?,salt=?,rec=? WHERE id=?', await hashPassword(pw, salt), salt, await sha(salt + fresh), u.id);
    this.dropSessions(u.id);
    return this.startSession(this.user(u.id), url, { recovery: fresh });
  }
  // Sign in with Google. Switched on by setting GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.
  google() { return !!(this.env.GOOGLE_CLIENT_ID && this.env.GOOGLE_CLIENT_SECRET); }
  googleStart(url) {
    if (!this.google()) return new Response('', { status: 404 });
    const room = /^\d{6}$/.test(url.searchParams.get('room') || '') ? url.searchParams.get('room') : '';
    const state = token(16) + room, q = new URLSearchParams({ client_id: this.env.GOOGLE_CLIENT_ID, redirect_uri: url.origin + '/api/google/done', response_type: 'code', scope: 'openid profile', state, prompt: 'select_account' });
    return new Response(null, { status: 302, headers: { location: 'https://accounts.google.com/o/oauth2/v2/auth?' + q, 'cache-control': 'no-store', 'set-cookie': `kdg=${state}; Path=/api/google; HttpOnly; SameSite=Lax; Max-Age=600${url.protocol === 'https:' ? '; Secure' : ''}` } });
  }
  async googleDone(req, url, ip) {
    const back = to => new Response(null, { status: 302, headers: { location: url.origin + to, 'cache-control': 'no-store' } });
    const state = url.searchParams.get('state') || '', code = url.searchParams.get('code');
    const sent = (req.headers.get('cookie') || '').match(/(?:^|; )kdg=([0-9a-f]{32}\d{0,6})(?:;|$)/)?.[1];
    if (!this.google() || !code || !sent || !same(sent, state) || this.limited('g' + ip, 60, 60 * MIN)) return back('/?g=any');
    let who;
    try { // the answer comes straight from Google over a private connection
      const r = await fetch(this.env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ code, client_id: this.env.GOOGLE_CLIENT_ID, client_secret: this.env.GOOGLE_CLIENT_SECRET, redirect_uri: url.origin + '/api/google/done', grant_type: 'authorization_code' }) });
      const part = (await r.json()).id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      who = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part), c => c.charCodeAt(0))));
      if (who.aud !== this.env.GOOGLE_CLIENT_ID || !['https://accounts.google.com', 'accounts.google.com'].includes(who.iss) || !who.sub) throw new Error('token');
    } catch (e) { console.error('google', e.message); return back('/?g=any'); }
    let u = this.one('SELECT * FROM users WHERE google=?', String(who.sub)), fresh = !u;
    if (u?.banned) return back('/?g=banned');
    if (!u) {
      const base = cleanName([...String(who.given_name || who.name || '')].slice(0, 11).join('')) || 'یاریزان';
      let name = base;
      while (this.one('SELECT 1 x FROM users WHERE key=?', nameKey(name))) name = base + (10 + E.secureRandom(9990));
      const id = token(8), first = this.one('SELECT COUNT(*) n FROM users').n === 0;
      this.sql.exec('INSERT INTO users(id,name,key,pass,salt,rec,avatar,created,admin,seen,google) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
        id, name, nameKey(name), '', '', '', JSON.stringify(this.avatar({ k: 'c' })), Date.now(), first ? 1 : 0, Date.now(), String(who.sub));
      this.number(id); u = this.user(id);
    }
    const s = await this.startSession(u, url), room = state.slice(32), to = back(room ? '/r/' + room : fresh ? '/?new=1' : '/');
    to.headers.set('set-cookie', s.headers.get('set-cookie'));
    return to;
  }
  dropSessions(uid) {
    this.sql.exec('DELETE FROM sessions WHERE uid=?', uid);
    for (const ws of this.conns.get(uid) || []) try { ws.close(4001, 'signed out'); } catch {}
  }
  avatar(a) {
    a = a && typeof a === 'object' ? a : {};
    return {
      k: pick(a.k, ['adel', 'azniv', 'c', 'photo'], 'c'), g: pick(a.g, ['m', 'f'], 'm'),
      skin: int(a.skin, 0, 4, 1), hair: int(a.hair, 0, 4, 0), head: int(a.head, 0, 3, 1),
      face: int(a.face, 0, 3, 1), cloth: int(a.cloth, 0, 7, 0),
    };
  }
  photo(id) {
    const u = /^[0-9a-f]{16}$/.test(id) && this.one('SELECT photo FROM users WHERE id=?', id);
    if (!u?.photo) return new Response('', { status: 404 });
    const [type, data] = u.photo.split(',');
    return new Response(Uint8Array.from(atob(data), c => c.charCodeAt(0)), {
      headers: { 'content-type': type, 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'" },
    });
  }
  mailState(u) { const noMail = mailOn(this.env) && !u.mail && !u.google; return { noMail, mustMail: noMail && this.mailWorks() }; }
  me(u) { return { ...this.pub(u), admin: !!u.admin, ...this.mailState(u), pid: u.pid, coins: u.coins, giftAt: Math.max(u.gift, u.created) + GIFT_EVERY, owned: u.owned ? u.owned.split(',') : [], ...this.one('SELECT COALESCE(SUM(win),0) wins, COALESCE(SUM(points),0) points FROM results WHERE uid=?', u.id) }; }

  // ---------- live connection
  async openSocket(req) {
    if (req.headers.get('upgrade') !== 'websocket') return new Response('', { status: 426 });
    const u = await this.session(req);
    const [client, server] = Object.values(new WebSocketPair());
    if (!u) { server.accept(); server.close(4001, 'signed out'); return new Response(null, { status: 101, webSocket: client }); }
    if (this.mailState(u).mustMail && !this.at.has(u.id)) { server.accept(); server.close(4003, 'gmail'); return new Response(null, { status: 101, webSocket: client }); } // a match under way may be finished first
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ uid: u.id });
    const was = this.online(u.id);
    this.addConn(u.id, server);
    this.sql.exec('UPDATE users SET seen=? WHERE id=?', Date.now(), u.id);
    const gift = Date.now() >= Math.max(u.gift, u.created) + GIFT_EVERY ? GIFT : 0;
    if (gift) this.sql.exec('UPDATE users SET coins=coins+?, gift=? WHERE id=?', gift, Date.now(), u.id);
    server.send(JSON.stringify({ t: 'hello', gift, voices: this.voices(), me: this.me(gift ? this.user(u.id) : u), now: Date.now(), notes: this.notes(u.id) }));
    const r = this.rooms.get(this.at.get(u.id));
    if (r) {
      const s = r.seats.find(x => x?.uid === u.id);
      s.off = null;
      if (r.empty) { r.empty = null; r.turnAt = Date.now(); for (const x of r.seats) if (x?.off) x.off = Date.now(); } // the match was waiting; give the turn its full time
      this.save(r); this.show(r);
      if (r.match) this.pairUp();
    } else server.send(JSON.stringify({ t: 'room', room: null }));
    if (!was) this.presence(u.id);
    return new Response(null, { status: 101, webSocket: client });
  }
  webSocketClose(ws) { this.closed(ws); }
  webSocketError(ws) { this.closed(ws); }
  closed(ws) {
    const uid = ws.deserializeAttachment()?.uid, set = this.conns.get(uid);
    if (!set?.delete(ws) || set.size) return;
    this.conns.delete(uid);
    this.mics.delete(uid);
    this.sql.exec('UPDATE users SET seen=? WHERE id=?', Date.now(), uid);
    const r = this.rooms.get(this.at.get(uid));
    if (r) {
      r.seats.find(x => x?.uid === uid).off = Date.now();
      if (!this.anyone(r)) r.empty = Date.now();
      this.save(r); this.show(r);
    }
    this.presence(uid);
  }
  webSocketMessage(ws, raw) {
    const uid = ws.deserializeAttachment()?.uid;
    let m;
    try { if (typeof raw !== 'string' || raw.length > 60000) return; m = JSON.parse(raw); } catch { return; }
    const reply = x => { try { ws.send(JSON.stringify({ t: 're', id: m.id, ...x })); } catch {} };
    if (this.limited('ws' + uid, 200, 10000)) return reply({ err: 'slow' });
    if (m.t === 'vox') return this.vox(uid, m);
    const fn = Object.hasOwn(ACTIONS, m.t) && ACTIONS[m.t];
    if (!fn) return reply({ err: 'bad' });
    try { reply({ ok: fn.call(this, uid, m) ?? true }); }
    catch (e) {
      if (typeof e === 'string') return reply({ err: e });
      console.error(m.t, e.stack || e); reply({ err: 'server' });
    }
  }

  // ---------- rooms
  room(uid) { const r = this.rooms.get(this.at.get(uid)); if (!r) throw 'noroom'; return r; }
  owned(uid, state) { const r = this.room(uid); if (r.owner !== uid || (r.match && state)) throw 'owner'; if (state && r.state !== state) throw 'started'; return r; }
  anyone(r) { return r.seats.some(s => s?.uid && !s.left && this.online(s.uid)); }
  save(r) { this.sql.exec('INSERT OR REPLACE INTO rooms VALUES(?,?)', r.code, JSON.stringify(r)); this.arm(); }
  mic(uid, on) { if (on) this.mics.add(uid); else this.mics.delete(uid); for (const ws of this.conns.get(uid) || []) try { ws.serializeAttachment({ uid, mic: on }); } catch {} }
  // Sound, passed on to those in the room whom the speaker's phone cannot reach directly
  vox(uid, m) {
    const r = this.rooms.get(this.at.get(uid));
    if (!r || !this.mics.has(uid) || typeof m.d !== 'string' || m.d.length > 2200 || !Array.isArray(m.to)) return;
    for (const s of r.seats) if (s?.uid && s.uid !== uid && !s.left && m.to.includes(s.uid)) this.send(s.uid, { t: 'vox', from: uid, d: m.d });
  }
  coins(uid, n) { this.sql.exec('UPDATE users SET coins=coins+? WHERE id=?', n, uid); this.send(uid, { t: 'me', me: this.me(this.user(uid)) }); }
  destroy(r) {
    if (r.pot && !r.recorded) for (const s of r.seats) if (s?.uid && !s.left) this.coins(s.uid, r.stake); // never finished: everyone gets their own coins back
    for (const s of r.seats) if (s?.uid && this.at.get(s.uid) === r.code) { this.at.delete(s.uid); this.send(s.uid, { t: 'room', room: null }); this.presence(s.uid); }
    this.rooms.delete(r.code);
    this.sql.exec('DELETE FROM rooms WHERE code=?', r.code);
    this.sql.exec('DELETE FROM invites WHERE code=?', r.code);
    this.arm();
  }
  options(o = {}) {
    return {
      mode: pick(o.mode, E.MODES, 'draw'), target: pick(o.target, E.TARGETS, 101), start: pick(o.start, E.STARTS, 'winner'),
      timer: pick(o.timer, E.TIMERS, 30), teams: !!o.teams,
    };
  }
  create(uid, { pub = false, cap = 4, opts, solo = false, match = false, stake = 0, game = 'domino' }) {
    if (this.at.has(uid)) throw 'inroom';
    if (this.rooms.size > 500) throw 'busy';
    let code;
    do code = String(100000 + E.secureRandom(900000)); while (this.rooms.has(code));
    const r = { code, pub, solo, match, stake, game, agreed: [], owner: uid, cap, opts: this.options(opts), seats: Array(cap).fill(null), state: 'lobby', chat: [], kicked: [], g: null, turnAt: 0, empty: null, made: Date.now() };
    this.rooms.set(code, r);
    this.sit(r, uid);
    return r;
  }
  sit(r, uid) {
    const i = r.seats.indexOf(null);
    if (i < 0) throw 'full';
    r.seats[i] = { uid, off: this.online(uid) ? null : Date.now() };
    this.at.set(uid, r.code);
    r.fullAt = (r.pub || r.match) && !r.seats.includes(null) ? Date.now() + (r.match ? 3000 : 10000) : null;
  }
  join(uid, code) {
    const r = this.rooms.get(code), here = this.at.get(uid);
    if (here && here === code) return r;
    if (here) throw 'inroom';
    if (!r || r.solo || r.match) { if (this.limited('code' + uid, 10, 10 * MIN)) throw 'slow'; throw 'nocode'; }
    if (r.kicked.includes(uid)) throw 'kicked';
    if (r.state !== 'lobby') throw 'started';
    this.sit(r, uid);
    this.sql.exec('DELETE FROM invites WHERE uid=? AND code=?', uid, code);
    this.save(r); this.show(r); this.presence(uid);
    return r;
  }
  // Online play: people searching for the same size of table (2 or 4) are brought to one table, however they came to be waiting.
  pairUp() {
    for (const game of GAMES) for (const cap of [2, 4]) for (const stake of STAKES) {
      const wait = [...this.rooms.values()].filter(r => r.match && (r.game || 'domino') === game && r.cap === cap && (r.stake || 0) === stake && r.state === 'lobby' && r.seats.includes(null) && this.anyone(r)).sort((a, b) => a.made - b.made);
      wait.forEach((r, i) => {
        const moved = [];
        for (const from of wait.slice(i + 1)) for (const s of [...from.seats]) {
          if (!s || !this.online(s.uid) || !r.seats.includes(null) || !this.rooms.has(r.code)) continue;
          from.seats[from.seats.indexOf(s)] = null; this.sit(r, s.uid); moved.push(from);
        }
        if (!moved.length) return;
        for (const from of new Set(moved)) {
          const rest = from.seats.filter(Boolean);
          if (!rest.length) { this.rooms.delete(from.code); this.sql.exec('DELETE FROM rooms WHERE code=?', from.code); continue; }
          if (!rest.some(s => s.uid === from.owner)) from.owner = rest[0].uid;
          if (!this.anyone(from)) from.empty ||= Date.now();
          this.save(from); this.show(from);
        }
        this.save(r); this.show(r);
      });
    }
  }
  leave(r, uid) {
    const i = r.seats.findIndex(s => s?.uid === uid);
    this.at.delete(uid);
    this.mic(uid, false);
    this.send(uid, { t: 'room', room: null });
    if (r.state === 'play' && r.g.phase !== 'over') { r.seats[i].left = true; r.seats[i].off = null; }  // the computer finishes for them
    else { if (r.state === 'play') r.seats[i].left = true; else r.seats[i] = null; r.fullAt = null; }
    const rest = r.seats.filter(s => s?.uid && !s.left);
    if (!rest.length) this.destroy(r);
    else {
      if (r.owner === uid) r.owner = (rest.find(s => this.online(s.uid)) || rest[0]).uid;
      if (!this.anyone(r)) r.empty ||= Date.now();
      const sides = r.state === 'play' && r.g.phase !== 'over' && (r.pot || r.game === 'dama') ? new Set(r.seats.flatMap((s, p) => (s.uid && !s.left ? [E.sideOf(r.g, p)] : []))) : null;
      if (sides?.size === 1) { (r.game === 'dama' ? D : E).forfeit(r.g, [...sides][0]); this.changed(r); } // the coins go to whoever stayed
      else { this.save(r); this.show(r); }
      if (r.match) this.pairUp();
    }
    this.presence(uid);
  }
  start(r) {
    const seats = r.seats.filter(Boolean);
    if (seats.length < 2) throw 'few';
    if (r.stake) {
      if (seats.some(s => s.bot)) throw 'nobots';
      if (!r.match && seats.some(s => s.uid !== r.owner && !r.agreed.includes(s.uid))) throw 'agree';
      const poor = seats.filter(s => this.user(s.uid).coins < r.stake);
      if (poor.length) { if (!r.match) throw 'poor'; for (const s of poor) this.leave(r, s.uid); return; }
      for (const s of seats) this.coins(s.uid, -r.stake);
    }
    r.pot = (r.stake || 0) * seats.length; r.agreed = [];
    r.seats = seats;
    r.state = 'play'; r.fullAt = null; r.recorded = false; r.pay = null;
    r.ranked = seats.filter(s => s.uid).length >= 2;
    r.best = seats.map(() => 0);
    if (r.game === 'dama' && (seats.length !== 2 || seats.some(s => s.bot))) throw 'few';
    r.g = r.game === 'dama' ? D.newGame() : E.newMatch({ ...r.opts, n: seats.length });
    this.changed(r);
    for (const s of seats) if (s.uid) this.presence(s.uid);
  }
  changed(r) { // after any step of the game
    r.turnAt = Date.now();
    r.next = [];
    if (r.g.phase !== 'play' && r.g.result.winner !== null) r.best[r.g.result.winner] = Math.max(r.best[r.g.result.winner] || 0, r.g.result.pts);
    if (r.g.phase === 'over' && !r.recorded) this.record(r);
    this.save(r); this.show(r);
  }
  record(r) {
    r.recorded = true;
    const g = r.g, id = token(8), now = Date.now();
    const here = r.seats.flatMap((s, p) => (s.uid && !s.left ? [p] : []));
    if (r.pot && g.champion !== null && here.length && !here.some(p => E.sideOf(g, p) === g.champion)) g.champion = E.sideOf(g, here.reduce((a, p) => (g.scores[E.sideOf(g, p)] > g.scores[E.sideOf(g, a)] ? p : a))); // the computer finished for someone who left: the coins stay with those who are here
    const won = p => E.sideOf(g, p) === g.champion;
    const players = r.seats.map((s, p) => ({ ...this.who(s), left: !!s.left, points: g.scores[E.sideOf(g, p)], win: won(p) }));
    this.sql.exec('INSERT INTO matches VALUES(?,?,?,?,?,?,?,?)', id, now, g.mode, g.target, g.teams ? 1 : 0, r.ranked ? 1 : 0, g.round, JSON.stringify(players));
    r.seats.forEach((s, p) => {
      if (s.uid) this.sql.exec('INSERT OR REPLACE INTO results VALUES(?,?,?,?,?,?,?,?)', id, s.uid, now, won(p) && !s.left ? 1 : 0, g.scores[E.sideOf(g, p)], r.ranked ? 1 : 0, g.n, r.best[p] || 0);
    });
    const lucky = g.champion === null ? here : here.filter(won); // a draw: everyone takes back their own
    if (r.pot) { r.pay = r.seats.map((s, p) => { const i = lucky.indexOf(p), got = i < 0 ? 0 : Math.floor(r.pot / lucky.length) + (i < r.pot % lucky.length ? 1 : 0); if (got) this.sql.exec('UPDATE users SET coins=coins+? WHERE id=?', got, s.uid); return got - r.stake; }); }
    else r.pay = r.seats.map((s, p) => (!s.uid || s.left ? 0 : r.ranked ? (won(p) ? REWARD.win : REWARD.lose) : won(p) ? REWARD.botWin : REWARD.botLose));
    if (!r.pot) r.seats.forEach((s, p) => { if (r.pay[p]) this.sql.exec('UPDATE users SET coins=coins+? WHERE id=?', r.pay[p], s.uid); });
    this.boards.clear();
    for (const s of r.seats) if (s.uid) this.send(s.uid, { t: 'me', me: this.me(this.user(s.uid)) });
  }
  who(s) {
    if (s.bot) return { bot: s.bot, name: s.name, avatar: s.avatar };
    const u = this.user(s.uid);
    return this.pub(u);
  }
  // Each person is sent their own view; nobody receives another player's tiles.
  show(r) {
    const seats = r.seats.map(s => s && { ...this.who(s), on: !!s.bot || this.online(s.uid), left: !!s.left, mic: !!s.uid && this.mics.has(s.uid) });
    const base = {
      code: r.code, pub: r.pub, solo: r.solo, game: r.game || 'domino', match: !!r.match, stake: r.stake || 0, pot: r.pot || 0, agreed: r.agreed || [], owner: r.owner, cap: r.cap, opts: r.opts, state: r.state, seats,
      fullAt: r.fullAt || null, deadline: this.deadline(r), now: Date.now(), next: r.next || [],
    };
    r.seats.forEach((s, p) => {
      if (s?.uid && !s.left && this.online(s.uid)) this.send(s.uid, { t: 'room', room: { ...base, you: p, pay: r.pay?.[p] || 0, chat: r.chat, g: r.g && (r.game === 'dama' ? D : E).viewFor(r.g, p) } });
    });
  }
  say(r, line) {
    r.chat.push(line); r.chat = r.chat.slice(-60);
    this.save(r);
    for (const s of r.seats) if (s?.uid && !s.left) this.send(s.uid, { t: 'chat', line });
  }

  // ---------- the clock: computer turns, forced passes, time limits, clean-up
  deadline(r) {
    if (r.state !== 'play' || r.g.phase !== 'play') return null;
    const s = r.seats[r.g.turn];
    if (!s.uid || s.left) return null;
    const limit = r.opts.timer ? r.turnAt + r.opts.timer * 1000 : Infinity;
    const away = this.online(s.uid) ? Infinity : Math.max(r.turnAt, s.off || 0) + 25000;
    const d = Math.min(limit, away);
    return d === Infinity ? null : d;
  }
  due(r) {
    if (r.empty) return r.empty + (r.state === 'lobby' ? 5 : 15) * MIN; // everyone gone: the match waits
    if (r.state === 'lobby') {
      const offs = r.seats.filter(s => s?.uid && s.off).map(s => s.off + 3 * MIN);
      return Math.min(r.fullAt || Infinity, ...offs);
    }
    const g = r.g;
    if (g.phase === 'over') return Infinity;
    const gone = r.pot || r.game === 'dama' ? Math.min(...r.seats.map(s => (s.uid && !s.left && s.off ? s.off + GONE : Infinity))) : Infinity;
    return Math.min(gone, this.step(r));
  }
  step(r) { // when the game itself moves next
    const g = r.g;
    if (r.game === 'dama') return this.deadline(r) ?? Infinity;
    if (g.phase === 'roundEnd') return r.turnAt + 14000;
    const s = r.seats[g.turn];
    if (E.mustPass(g, g.turn)) return r.turnAt + 1500;
    if (!s.bot && !s.left && E.canDraw(g, g.turn)) return r.turnAt + (g.ev.k === 'draw' ? 700 : 1300); // nothing fits: tiles are taken for them
    if (s.bot || s.left) return r.turnAt + (g.ev.k === 'draw' ? 700 : g.ev.k === 'deal' ? 2600 : 1300);
    return this.deadline(r) ?? Infinity;
  }
  arm() {
    let t = Infinity;
    for (const r of this.rooms.values()) t = Math.min(t, this.due(r));
    if (t === this.armed) return;
    this.armed = t;
    if (t === Infinity) this.ctx.storage.deleteAlarm(); else this.ctx.storage.setAlarm(Math.max(t, Date.now() + 5));
  }
  alarm() {
    this.armed = null;
    const now = Date.now();
    for (const r of [...this.rooms.values()]) {
      try { if (this.due(r) <= now + 5) this.tick(r, now); }
      catch (e) { if (e !== 'few') { console.error('tick', r.code, e.stack || e); this.destroy(r); } }
    }
    this.arm();
  }
  tick(r, now) {
    if (r.empty) return this.destroy(r);
    if (r.state === 'lobby') {
      for (const s of r.seats) if (s?.uid && s.off && s.off + 3 * MIN <= now + 5) return this.leave(r, s.uid);
      if (r.match && r.fullAt) { const away = r.seats.find(s => s && !this.online(s.uid)); if (away) return this.leave(r, away.uid); } // vanished just before the start: search on
      if (r.fullAt) { r.fullAt = null; this.start(r); }
      return;
    }
    const g = r.g;
    const gone = (r.pot || r.game === 'dama') && r.seats.find(s => s.uid && !s.left && s.off && s.off + GONE <= now + 5);
    if (gone) return this.leave(r, gone.uid); // playing for coins: away too long is the same as leaving
    if (this.step(r) > now + 5) return;
    if (r.game === 'dama') { D.play(g, g.turn, D.best(g)); g.ev.auto = true; return this.changed(r); }
    if (g.phase === 'roundEnd') { E.startRound(g); return this.changed(r); }
    const p = g.turn, s = r.seats[p];
    const m = chooseMove(g, p, s.bot || 'medium');
    if (m) E.play(g, p, m.t, m.s); else if (E.canDraw(g, p)) E.draw(g, p); else E.pass(g, p);
    if (s.uid && !s.left && g.ev.k !== 'pass') g.ev.auto = true;
    this.changed(r);
  }

  // ---------- friends and notifications
  friendIds(uid) { return this.all('SELECT CASE WHEN a=? THEN b ELSE a END id FROM friends WHERE ok=1 AND (a=? OR b=?)', uid, uid, uid).map(x => x.id); }
  presence(uid) { for (const f of this.friendIds(uid)) if (this.online(f)) this.send(f, { t: 'friends' }); }
  status(uid) {
    const r = this.rooms.get(this.at.get(uid));
    if (!this.online(uid)) return 'off';
    return r ? (r.state === 'play' ? 'play' : 'room') : 'on';
  }
  notes(uid) {
    this.sql.exec('DELETE FROM invites WHERE ts<?', Date.now() - 2 * 60 * MIN);
    const reqs = this.all('SELECT u.* FROM friends f JOIN users u ON u.id=f.a WHERE f.b=? AND f.ok=0', uid).map(u => ({ k: 'friend', from: this.pub(u) }));
    const inv = this.all('SELECT i.id iid, i.code, u.* FROM invites i JOIN users u ON u.id=i.sender WHERE i.uid=? ORDER BY i.ts DESC', uid)
      .filter(x => this.rooms.get(x.code)?.state === 'lobby').map(x => ({ k: 'invite', id: x.iid, code: x.code, from: this.pub(x) }));
    return [...inv, ...reqs];
  }
  note(uid, fresh) { this.send(uid, { t: 'notes', notes: this.notes(uid), fresh }); }
}

// Everything a signed-in player can ask for. Throwing a string sends that error back.
const ACTIONS = {
  // rooms
  create(uid, m) { const r = this.create(uid, { pub: !!m.pub, cap: m.game === 'dama' ? 2 : int(m.cap, 2, 4, 4), opts: m.opts, game: pick(m.game, GAMES, 'domino') }); this.save(r); this.show(r); this.presence(uid); return { code: r.code }; },
  solo(uid, m) {
    const k = int(m.bots, 1, 3, 1), r = this.create(uid, { cap: k + 1, opts: m.opts, solo: true });
    for (let i = 0; i < k; i++) this.seatBot(r, pick(m.level, LEVELS, 'medium'));
    this.start(r);
  },
  join(uid, m) { return { code: this.join(uid, digits(m.code).replace(/\D/g, '')).code }; },
  search(uid, m) {
    const at = this.rooms.get(this.at.get(uid));
    if (at) { if (at.match) return; throw 'inroom'; }
    const stake = pick(m.stake, STAKES, 0); if (this.user(uid).coins < stake) throw 'coins';
    const r = this.create(uid, { cap: m.cap === 4 && m.game !== 'dama' ? 4 : 2, match: true, stake, game: pick(m.game, GAMES, 'domino') }); this.save(r); this.show(r); this.presence(uid); this.pairUp();
  },
  quick(uid) {
    if (this.at.has(uid)) throw 'inroom';
    const open = [...this.rooms.values()].filter(r => r.pub && r.state === 'lobby' && r.seats.includes(null) && !r.kicked.includes(uid) && this.anyone(r))
      .sort((a, b) => b.seats.filter(Boolean).length - a.seats.filter(Boolean).length || a.made - b.made)[0];
    if (open) return { code: this.join(uid, open.code).code };
    return ACTIONS.create.call(this, uid, { pub: true, cap: 4 });
  },
  public(uid) {
    return [...this.rooms.values()].filter(r => r.pub && r.state === 'lobby' && this.anyone(r) && !r.kicked.includes(uid)).slice(0, 40)
      .map(r => ({ code: r.code, cap: r.cap, opts: r.opts, seats: r.seats.filter(Boolean).map(s => this.who(s)) }));
  },
  leave(uid) { this.leave(this.room(uid), uid); },
  opts(uid, m) { const r = this.owned(uid, 'lobby'); r.opts = this.options({ ...r.opts, ...m.opts }); r.agreed = []; this.save(r); this.show(r); },
  stake(uid, m) { // friends playing for coins: each of them has to say yes to the amount
    const r = this.owned(uid, 'lobby'), v = pick(m.stake, STAKES, 0);
    if (r.solo || r.pub) throw 'bad';
    if (v && r.seats.some(s => s?.bot)) throw 'nobots';
    if (this.user(uid).coins < v) throw 'coins';
    r.stake = v; r.agreed = []; this.save(r); this.show(r);
  },
  agree(uid) {
    const r = this.room(uid); if (r.state !== 'lobby' || !r.stake) throw 'bad';
    if (this.user(uid).coins < r.stake) throw 'coins';
    if (!r.agreed.includes(uid)) r.agreed.push(uid); this.save(r); this.show(r);
  },
  cap(uid, m) {
    const r = this.owned(uid, 'lobby'), k = int(m.cap, 2, 4, r.cap), taken = r.seats.filter(Boolean);
    if (r.game === 'dama') throw 'bad';
    if (taken.length > k) throw 'full';
    r.cap = k; r.seats = [...taken, ...Array(k - taken.length).fill(null)];
    r.fullAt = r.pub && !r.seats.includes(null) ? Date.now() + 10000 : null;
    this.save(r); this.show(r);
  },
  swap(uid, m) { // the owner arranges who sits where, which also sets the pairs
    const r = this.owned(uid, 'lobby'), a = int(m.a, 0, r.cap - 1, 0), b = int(m.b, 0, r.cap - 1, 0);
    [r.seats[a], r.seats[b]] = [r.seats[b], r.seats[a]]; this.save(r); this.show(r);
  },
  bot(uid, m) { const r = this.owned(uid, 'lobby'); if (r.stake || r.game === 'dama') throw 'nobots'; this.seatBot(r, pick(m.level, LEVELS, 'medium')); this.save(r); this.show(r); },
  kick(uid, m) {
    const r = this.owned(uid, 'lobby'), s = r.seats[int(m.seat, 0, r.cap - 1, 0)];
    if (!s || s.uid === uid) throw 'bad';
    if (s.bot) { r.seats[r.seats.indexOf(s)] = null; r.fullAt = null; this.save(r); this.show(r); return; }
    r.kicked.push(s.uid); this.send(s.uid, { t: 'kicked' }); this.leave(r, s.uid);
  },
  start(uid) { this.start(this.owned(uid, 'lobby')); },
  // game
  play(uid, m) { this.move(uid, (g, p) => E.play(g, p, String(m.tile), m.side === 'L' ? 'L' : 'R')); },
  dama(uid, m) { this.move(uid, (g, p) => D.play(g, p, m.path), 'dama'); },
  draw(uid) { this.move(uid, (g, p) => E.draw(g, p)); },
  next(uid) { // everyone who is connected has pressed "continue"
    const r = this.room(uid);
    if (r.state !== 'play' || r.g.phase !== 'roundEnd') return;
    r.next ||= [];
    if (!r.next.includes(uid)) r.next.push(uid);
    if (r.seats.every(s => !s.uid || s.left || !this.online(s.uid) || r.next.includes(s.uid))) { E.startRound(r.g); this.changed(r); }
    else { this.save(r); this.show(r); }
  },
  again(uid) {
    const r = this.owned(uid);
    if (r.state !== 'play' || r.g.phase !== 'over') throw 'started';
    if (r.match) throw 'owner'; // from online play each person searches again for themselves
    const stay = r.seats.filter(s => !s.left);
    r.g = null; r.state = 'lobby'; r.seats = [...stay, ...Array(Math.max(0, r.cap - stay.length)).fill(null)];
    if (r.solo) {
      while (r.seats.includes(null)) this.seatBot(r, 'medium');
      return this.start(r);
    }
    r.pot = 0; this.save(r); this.show(r);
    for (const s of stay) if (s.uid) this.presence(s.uid);
  },
  // chat
  chat(uid, m) {
    const r = this.room(uid), text = String(m.text || '').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, 200);
    if (!text) throw 'bad';
    if (this.limited('chat' + uid, 8, 8000)) throw 'slow';
    this.say(r, { id: token(5), uid, name: this.user(uid).name, text, ts: Date.now() });
  },
  phrase(uid, m) { // one of the ready-made sayings, heard by the whole table
    const r = this.room(uid), from = r.seats.findIndex(s => s?.uid === uid);
    if (r.state !== 'play' || !PHRASES.includes(m.what)) throw 'bad';
    if (this.limited('phrase' + uid, 5, 10000)) throw 'slow';
    for (const s of r.seats) if (s?.uid && !s.left) this.send(s.uid, { t: 'phrase', from, what: m.what });
  },
  record(uid, m) { // the owner's own voice for a saying; without sound it is removed
    if (!this.user(uid).admin || !PHRASES.includes(m.what)) throw 'bad';
    if (!m.d) this.sql.exec('DELETE FROM voices WHERE id=?', m.what);
    else { if (typeof m.d !== 'string' || m.d.length > 48000 || !/^[A-Za-z0-9+/=]+$/.test(m.d)) throw 'bad'; this.sql.exec('INSERT OR REPLACE INTO voices VALUES(?,?,?)', m.what, m.d, Date.now()); }
    const voices = this.voices(); for (const id of this.conns.keys()) this.send(id, { t: 'voices', voices });
  },
  throw(uid, m) { // for fun: an egg, a rose... at another seat
    const r = this.room(uid), to = int(m.to, 0, 3, -1), from = r.seats.findIndex(s => s?.uid === uid);
    if (r.state !== 'play' || !THINGS.includes(m.what) || !r.seats[to] || to === from) throw 'bad';
    if (this.limited('throw' + uid, 6, 12000)) throw 'slow';
    for (const s of r.seats) if (s?.uid && !s.left) this.send(s.uid, { t: 'throw', from, to, what: m.what });
  },
  // voice goes straight between the phones; the server only introduces them
  voice(uid, m) { const r = this.room(uid); this.mic(uid, !!m.on); this.show(r); },
  sig(uid, m) {
    const r = this.room(uid), to = String(m.to);
    if (!this.mics.has(uid) || !this.mics.has(to) || !r.seats.some(s => s?.uid === to && !s.left)) throw 'bad';
    this.send(to, { t: 'sig', from: uid, data: m.data });
  },
  report(uid, m) {
    const r = this.room(uid), line = r.chat.find(c => c.id === m.line);
    if (!line || line.uid === uid) throw 'bad';
    if (this.limited('rep' + uid, 20, 60 * MIN)) throw 'slow';
    this.sql.exec('INSERT INTO reports VALUES(?,?,?,?,?)', token(8), uid, line.uid, line.text, Date.now());
  },
  // friends
  friends(uid) {
    const list = this.friendIds(uid).map(id => { const u = this.user(id); return { ...this.pub(u), status: this.status(id), seen: u.seen }; });
    const sent = this.all('SELECT u.* FROM friends f JOIN users u ON u.id=f.b WHERE f.a=? AND f.ok=0', uid).map(u => this.pub(u));
    const order = { play: 0, room: 1, on: 2, off: 3 };
    return { list: list.sort((a, b) => order[a.status] - order[b.status]), sent };
  },
  addfriend(uid, m) {
    if (this.limited('add' + uid, 30, 60 * MIN)) throw 'slow';
    const no = digits(m.name).replace(/\s/g, ''), u = m.uid ? this.user(String(m.uid)) : (/^\d{7}$/.test(no) && this.one('SELECT * FROM users WHERE pid=?', +no)) || this.one('SELECT * FROM users WHERE key=?', nameKey(cleanName(m.name) || ''));
    if (!u) throw 'nouser';
    if (u.id === uid) throw 'self';
    const ex = this.one('SELECT * FROM friends WHERE (a=? AND b=?) OR (a=? AND b=?)', uid, u.id, u.id, uid);
    if (ex?.ok) throw 'already';
    if (ex?.a === uid) throw 'sent';
    if (ex) { ACTIONS.answer.call(this, uid, { uid: u.id, yes: true }); return { ok: 1 }; }
    this.sql.exec('INSERT INTO friends VALUES(?,?,0,?)', uid, u.id, Date.now());
    this.note(u.id, { k: 'friend', from: this.pub(this.user(uid)) });
    return { ok: 0 };
  },
  answer(uid, m) {
    const from = String(m.uid);
    if (!this.one('SELECT 1 x FROM friends WHERE a=? AND b=? AND ok=0', from, uid)) throw 'bad';
    if (m.yes) { this.sql.exec('UPDATE friends SET ok=1 WHERE a=? AND b=?', from, uid); this.send(from, { t: 'friends', accepted: this.user(uid).name }); }
    else this.sql.exec('DELETE FROM friends WHERE a=? AND b=?', from, uid);
    this.note(uid);
  },
  unfriend(uid, m) { const f = String(m.uid); this.sql.exec('DELETE FROM friends WHERE (a=? AND b=?) OR (a=? AND b=?)', uid, f, f, uid); this.send(f, { t: 'friends' }); },
  invite(uid, m) {
    const f = String(m.uid);
    if (!this.friendIds(uid).includes(f)) throw 'bad';
    if (this.limited('inv' + uid, 30, 10 * MIN)) throw 'slow';
    const r = this.room(uid);
    if (r.state !== 'lobby' || r.solo) throw 'started';
    r.kicked = r.kicked.filter(k => k !== f || r.owner !== uid);
    this.sql.exec('DELETE FROM invites WHERE uid=? AND code=?', f, r.code);
    this.sql.exec('INSERT INTO invites VALUES(?,?,?,?,?)', token(8), f, uid, r.code, Date.now());
    this.note(f, { k: 'invite', code: r.code, from: this.pub(this.user(uid)) });
  },
  dismiss(uid, m) { this.sql.exec('DELETE FROM invites WHERE id=? AND uid=?', String(m.note), uid); this.note(uid); },
  notes(uid) { return this.notes(uid); },
  // profile, history, rankings
  profile(uid, m) {
    const u = this.user(String(m.uid || uid));
    if (!u) throw 'nouser';
    const s = this.one('SELECT COUNT(*) games, COALESCE(SUM(win),0) wins, COALESCE(SUM(points),0) points, COALESCE(MAX(best),0) best, COALESCE(SUM(win AND players=4),0) four, COALESCE(SUM(ranked),0) ranked FROM results WHERE uid=?', u.id);
    let streak = 0, run = 0;
    for (const { win } of this.all('SELECT win FROM results WHERE uid=? ORDER BY ts DESC LIMIT 1000', u.id)) { run = win ? run + 1 : 0; streak = Math.max(streak, run); }
    return { ...this.pub(u), pid: u.pid, ...s, streak, friends: this.friendIds(u.id).length, created: u.created };
  },
  history(uid) {
    return this.all('SELECT m.*, r.win w FROM results r JOIN matches m ON m.id=r.mid WHERE r.uid=? ORDER BY r.ts DESC LIMIT 50', uid)
      .map(m => ({ ...m, players: JSON.parse(m.players) }));
  },
  board(uid, m) {
    const span = pick(m.span, ['week', 'month', 'all'], 'all');
    let b = this.boards.get(span);
    if (!b || b.at < Date.now() - MIN) {
      // weeks begin on Saturday and days at midnight in Kurdistan (UTC+3)
      const l = new Date(Date.now() + 3 * 36e5), day = Math.floor(l / DAY);
      const from = span === 'week' ? (day - (l.getUTCDay() + 1) % 7) * DAY - 3 * 36e5 : span === 'month' ? Date.UTC(l.getUTCFullYear(), l.getUTCMonth(), 1) - 3 * 36e5 : 0;
      const rows = this.all(`SELECT r.uid, COUNT(*) games, SUM(win) wins, SUM(points) points, u.id, u.name, u.avatar, u.photov FROM results r JOIN users u ON u.id=r.uid
        WHERE r.ranked=1 AND r.ts>=? AND u.banned=0 GROUP BY r.uid ORDER BY wins DESC, points DESC, games ASC LIMIT 500`, from)
        .map(x => ({ ...this.pub(x), games: x.games, wins: x.wins, points: x.points }));
      this.boards.set(span, b = { at: Date.now(), rows });
    }
    const i = b.rows.findIndex(x => x.uid === uid);
    return { rows: b.rows.slice(0, 50), rank: i + 1 || null };
  },
  buy(uid, m) { // a table, paid for with coins won in the game
    const id = String(m.table), u = this.user(uid);
    if (!Object.hasOwn(TABLES, id)) throw 'bad';
    const owned = u.owned ? u.owned.split(',') : [];
    if (owned.includes(id)) throw 'owned';
    if (u.coins < TABLES[id]) throw 'coins';
    this.sql.exec('UPDATE users SET coins=coins-?, owned=? WHERE id=?', TABLES[id], [...owned, id].join(','), uid);
    return this.me(this.user(uid));
  },
  edit(uid, m) {
    const u = this.user(uid);
    if (m.name !== undefined) {
      const name = cleanName(m.name), key = name && nameKey(name);
      if (!key) throw 'name';
      if (this.one('SELECT 1 x FROM users WHERE key=? AND id<>?', key, uid)) throw 'taken';
      this.sql.exec('UPDATE users SET name=?, key=? WHERE id=?', name, key, uid);
    }
    if (m.photo) {
      const q = String(m.photo).match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (!q || q[2].length > 56000) throw 'photo';
      const b = atob(q[2].slice(0, 16)), ok = b.startsWith('\xff\xd8\xff') || b.startsWith('\x89PNG') || (b.startsWith('RIFF') && b.slice(8, 12) === 'WEBP');
      if (!ok) throw 'photo';
      this.sql.exec('UPDATE users SET photo=?, photov=photov+1 WHERE id=?', `${q[1]},${q[2]}`, uid);
    }
    if (m.avatar) {
      const a = this.avatar(m.avatar);
      if (a.k === 'photo' && !m.photo && !u.photo) throw 'photo';
      this.sql.exec('UPDATE users SET avatar=? WHERE id=?', JSON.stringify(a), uid);
    }
    this.boards.clear();
    const r = this.rooms.get(this.at.get(uid));
    if (r) this.show(r);
    this.presence(uid);
    return this.me(this.user(uid));
  },
  // the first account ever registered looks after the site
  reports(uid) {
    if (!this.user(uid).admin) throw 'bad';
    return this.all('SELECT r.id, r.text, r.ts, r.target, a.name reporter, b.name target_name, b.banned FROM reports r JOIN users a ON a.id=r.sender JOIN users b ON b.id=r.target ORDER BY r.ts DESC LIMIT 100');
  },
  moderate(uid, m) {
    if (!this.user(uid).admin) throw 'bad';
    if (m.ban !== undefined) {
      const t = this.user(String(m.uid));
      if (!t || t.admin) throw 'bad';
      this.sql.exec('UPDATE users SET banned=? WHERE id=?', m.ban ? 1 : 0, t.id);
      if (m.ban) { const r = this.rooms.get(this.at.get(t.id)); if (r) this.leave(r, t.id); this.dropSessions(t.id); }
    } else this.sql.exec('DELETE FROM reports WHERE id=?', String(m.report));
  },
};

Hub.prototype.seatBot = function (r, level) {
  const i = r.seats.indexOf(null);
  if (i < 0) throw 'full';
  const used = r.seats.filter(Boolean).map(s => s.name), name = E.shuffle(BOT_NAMES.filter(x => !used.includes(x)))[0];
  const f = ['ڕۆژین', 'شیلان'].includes(name), x = n => E.secureRandom(n);
  r.seats[i] = { bot: level, name, avatar: { k: 'c', g: f ? 'f' : 'm', skin: x(4), hair: x(3), head: 1 + x(2), face: f ? 0 : 1 + x(3), cloth: x(8) } };
  r.fullAt = r.pub && !r.seats.includes(null) ? Date.now() + 10000 : null;
};
Hub.prototype.move = function (uid, fn, game = 'domino') {
  const r = this.room(uid);
  if (r.state !== 'play' || (r.game || 'domino') !== game) throw 'phase';
  const p = r.seats.findIndex(s => s?.uid === uid && !s.left);
  const err = fn(r.g, p); // refused unless it is this player's turn and a legal move
  if (err) throw err;
  this.changed(r);
};
