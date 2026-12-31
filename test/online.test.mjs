// Plays the real server over the network with separate accounts.
//   npm run dev            (in one window)
//   node test/online.test.mjs [address]
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { goingOut, strongest } from '../public/js/konkan.js';

const BASE = process.argv[2] || 'http://127.0.0.1:8787';
const LOCAL = !process.argv[2];
const tag = Math.random().toString(36).slice(2, 7);
const STATE = mkdtempSync(join(tmpdir(), 'domino-')); // a throw-away database
const sleep = ms => new Promise(r => setTimeout(r, ms));
let server, count = 0;
const ok = name => { count++; console.log('  ok', name); };
const until = async (fn, what, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = fn(); if (v) return v; await sleep(20); } throw new Error('waited too long: ' + what); };

async function boot() {
  server = spawn('npx', ['wrangler', 'dev', '--port', '8787', '--ip', '127.0.0.1', '--log-level', 'error', '--persist-to', STATE, '--var', 'GOOGLE_CLIENT_ID:test-id', '--var', 'GOOGLE_CLIENT_SECRET:test-secret', '--var', 'GOOGLE_TOKEN_URL:http://127.0.0.1:8790/token'], { detached: true, stdio: ['ignore', 'inherit', 'inherit'] });
  for (let i = 0; i < 80; i++) { try { await fetch(BASE + '/api/me'); return; } catch { await sleep(250); } }
  throw new Error('server did not start');
}
const halt = async () => { try { process.kill(-server.pid, 'SIGKILL'); } catch {} await sleep(800); };
const post = (path, body, headers = {}) => fetch(BASE + path, { method: 'POST', headers: { origin: BASE, ...headers }, body: JSON.stringify(body) });

class Player {
  constructor(name) { this.name = name + tag; this.room = null; this.notes = []; this.chat = []; this.raw = []; this.waiting = new Map(); this.id = 0; }
  async register() {
    const r = await post('/api/register', { name: this.name, pass: 'secret-' + this.name, avatar: { k: 'adel' } });
    const j = await r.json(); assert.ok(j.me, JSON.stringify(j));
    this.cookie = r.headers.get('set-cookie').split(';')[0]; this.uid = j.me.uid; this.recovery = j.recovery; return this;
  }
  connect() {
    return new Promise((res, rej) => {
      const ws = this.ws = new WebSocket(BASE.replace('http', 'ws') + '/ws', { headers: { cookie: this.cookie, origin: BASE } });
      ws.on('error', rej); ws.on('close', c => { this.closed = c; });
      ws.on('message', d => {
        if (String(d) === 'pong') return;
        this.raw.push(String(d)); const m = JSON.parse(d);
        if (m.t === 'hello') { this.me = m.me; this.notes = m.notes; res(this); }
        if (m.t === 'room') this.room = m.room;
        if (m.t === 'notes') this.notes = m.notes;
        if (m.t === 'chat') this.chat.push(m.line);
        if (m.t === 'kicked') this.wasKicked = true;
        if (m.t === 're') { this.waiting.get(m.id)?.(m); this.waiting.delete(m.id); }
      });
    });
  }
  ask(t, o = {}) { return new Promise(r => { const id = ++this.id; this.waiting.set(id, r); this.ws.send(JSON.stringify({ t, id, ...o })); }); }
  async do(t, o) { const r = await this.ask(t, o); assert.ok(!r.err, `${t}: ${r.err}`); return r.ok; }
  async no(t, o, err) { const r = await this.ask(t, o); assert.equal(r.err, err, `${t} should be refused with ${err}, got ${JSON.stringify(r)}`); }
  drop() { this.ws.terminate(); }
}
const people = async (...names) => Promise.all(names.map(async n => (await new Player(n).register()).connect()));

// everyone plays their first legal move until the match (or `stop`) is reached; all screens must agree at every step
let autoDraws = 0;
async function playOut(ps, stop = () => false) {
  let steps = 0, last = -1;
  for (;;) {
    const g = await until(() => { const s = ps.map(p => p.room?.g?.seq); return s.every(x => x === s[0]) && s[0] !== last && ps[0].room.g; }, 'everyone in step', 30000);
    last = g.seq;
    const pub = p => JSON.stringify([p.room.g.chain, p.room.g.scores, p.room.g.turn, p.room.g.counts, p.room.g.stock, p.room.g.phase]);
    for (const p of ps) assert.equal(pub(p), pub(ps[0]), 'screens differ');
    if (g.phase === 'play') for (const p of ps) assert.equal(p.room.g.hands, null, 'hands leaked');
    if (stop(g)) return steps;
    if (g.phase === 'over') return steps;
    if (g.phase === 'roundEnd') { await Promise.all(ps.map(p => p.ask('next'))); continue; }
    const who = ps.find(p => p.room.you === g.turn), v = who?.room.g;
    if (v?.legal.length) await who.do('play', { tile: v.legal[0].t, side: v.legal[0].s });
    else if (v?.canDraw) autoDraws++; // the server takes tiles for them
    steps++; // forced passes and computers move by themselves
  }
}

if (LOCAL) await boot();
try {
  // ---- accounts
  const [a, b, c, d, e] = await people('ئادێل', 'ئازنیڤ', 'سارا', 'ڕێبوار', 'هێڤی');
  ok('five people register with Kurdish names and connect');
  assert.equal((await (await post('/api/register', { name: a.name, pass: 'another1' })).json()).err, 'taken');
  assert.equal((await (await post('/api/register', { name: 'x' + tag, pass: '123' })).json()).err, 'password');
  assert.equal((await (await post('/api/login', { name: a.name, pass: 'wrong-pass' })).json()).err, 'login');
  assert.ok((await (await post('/api/login', { name: a.name, pass: 'secret-' + a.name })).json()).me);
  assert.equal((await post('/api/login', {}, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await (await fetch(BASE + '/api/me')).json()).uid, undefined);
  ok('taken names, weak or wrong passwords and other websites are refused');
  await new Promise(r => { const ws = new WebSocket(BASE.replace('http', 'ws') + '/ws', { headers: { origin: BASE } }); ws.on('close', code => { assert.equal(code, 4001); r(); }); ws.on('error', r); });
  ok('no live connection without signing in');

  if (LOCAL) { // ---- Google, with a stand-in for Google's own server
    let claims = { iss: 'https://accounts.google.com', aud: 'test-id', sub: '12345', given_name: 'ئاراس' };
    const fake = createServer((q, r) => r.end(JSON.stringify({ id_token: `x.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.y` }))).listen(8790, '127.0.0.1');
    const get = (p, cookie = '') => fetch(BASE + p, { redirect: 'manual', headers: { cookie } });
    const through = async room => { const s = await get('/api/google' + (room ? '?room=' + room : '')), st = new URL(s.headers.get('location')).searchParams.get('state'); return get(`/api/google/done?code=x&state=${st}`, s.headers.get('set-cookie').split(';')[0]); };
    const one = await through(); assert.equal(one.headers.get('location'), BASE + '/?new=1');
    const who = async r => (await (await get('/api/me', r.headers.get('set-cookie').split(';')[0])).json());
    const first = await who(one); assert.equal(first.name, 'ئاراس');
    const two = await through('123456'); assert.equal(two.headers.get('location'), BASE + '/r/123456'); assert.equal((await who(two)).uid, first.uid);
    claims = { ...claims, sub: '999' }; const other = await who(await through()); assert.notEqual(other.uid, first.uid); assert.match(other.name, /^ئاراس\d+$/);
    assert.equal((await get('/api/google/done?code=x&state=' + '0'.repeat(32))).headers.get('location'), BASE + '/?g=any');
    claims = { ...claims, aud: 'someone-else' }; assert.equal((await through()).headers.get('location'), BASE + '/?g=any');
    assert.equal((await (await post('/api/login', { name: 'ئاراس', pass: '' })).json()).err, 'login');
    fake.close(); fake.closeAllConnections(); ok('Google sign-in: new player, returning player, invitation kept, forged replies refused');
  }

  // ---- friends and invitations
  await a.do('addfriend', { name: b.name });
  await until(() => b.notes.some(n => n.k === 'friend'), 'friend request');
  await a.no('addfriend', { name: b.name }, 'sent'); await a.no('addfriend', { name: 'کەس' + tag }, 'nouser');
  await b.do('answer', { uid: a.uid, yes: true });
  assert.equal((await a.do('friends')).list[0].status, 'on');
  ok('friend request, notification, acceptance, online status');

  // ---- private room for two
  const { code } = await a.do('create', { cap: 2, opts: { mode: 'draw', target: 51, timer: 0 } });
  assert.match(code, /^\d{6}$/);
  await a.do('invite', { uid: b.uid });
  await until(() => b.notes.some(n => n.k === 'invite' && n.code === code), 'room invitation');
  assert.equal((await b.do('public')).some(r => r.code === code), false);
  await b.no('join', { code: '000000' }, 'nocode');
  const arabic = code.replace(/\d/g, x => '٠١٢٣٤٥٦٧٨٩'[x]);
  await b.do('join', { code: arabic });
  await until(() => a.room.seats.filter(Boolean).length === 2, 'both seated');
  await c.no('join', { code }, 'full');
  await b.no('start', {}, 'owner'); await b.no('opts', { opts: { target: 201 } }, 'owner'); await b.no('kick', { seat: 0 }, 'owner');
  ok('private room: code (also in Kurdish digits), invitation, hidden from public list, owner-only controls');
  await a.do('start'); await until(() => a.room.g && b.room.g, 'started');
  await c.no('join', { code }, 'started');

  // ---- cheating
  const [t, o] = a.room.you === a.room.g.turn ? [a, b] : [b, a];
  await o.no('play', { tile: o.room.g.hand[0], side: 'R' }, 'turn');
  await t.no('play', { tile: o.room.g.hand[0], side: 'R' }, 'tile');
  const wrong = t.room.g.hand.find(x => !t.room.g.legal.some(m => m.t === x));
  if (wrong) await t.no('play', { tile: wrong, side: 'R' }, 'illegal');
  await c.no('play', { tile: '66', side: 'R' }, 'noroom');
  ok('refused: playing out of turn, playing someone else\'s tile, illegal tile, outsider');
  await playOut([a, b], g => g.chain.length >= 3);
  const secret = o.room.g.hand;
  const leak = t.raw.filter(x => x.startsWith('{"t":"room"')).map(x => JSON.parse(x).room?.g).filter(g => g?.phase === 'play' && g.round === t.room.g.round)
    .some(g => JSON.stringify(g).match(new RegExp(secret.map(s => `"${s}"`).join('|'))));
  assert.equal(leak, false); ok('the other player\'s tiles are never sent to your phone');

  // ---- disconnect and return
  const before = { hand: b.room.g.hand, chain: a.room.g.chain, scores: a.room.g.scores };
  b.drop(); await until(() => a.room.seats[b.room.you].on === false, 'shown as away');
  await b.connect(); await until(() => b.room?.g, 'match restored');
  assert.deepEqual([b.room.g.hand, b.room.g.chain, b.room.g.scores], [before.hand, before.chain, before.scores]);
  await until(() => a.room.seats[b.room.you].on, 'shown as back'); ok('drop out and come back: same tiles, same table, same score');

  if (LOCAL) { // the whole server dies in the middle of the match
    const s = { ha: a.room.g.hand, hb: b.room.g.hand, chain: a.room.g.chain, seq: a.room.g.seq };
    await halt(); await until(() => a.closed && b.closed, 'connections lost');
    for (const f of readdirSync(STATE, { recursive: true }).filter(x => String(x).endsWith('.sqlite'))) { const db = new DatabaseSync(join(STATE, String(f))); try { db.prepare('UPDATE users SET created=created-? WHERE id=?').run(25 * 3600e3, e.uid); } catch {} db.close(); } // as if e had joined yesterday
    await boot(); await Promise.all([a, b, c, d, e].map(p => { p.room = null; return p.connect(); }));
    await until(() => a.room?.g && b.room?.g, 'match restored after restart');
    assert.deepEqual([a.room.g.hand, b.room.g.hand, a.room.g.chain, a.room.g.seq], [s.ha, s.hb, s.chain, s.seq]);
    ok('server killed and restarted mid-match: both players carry on exactly where they were');
    const coins = async () => (await (await fetch(BASE + '/api/me', { headers: { cookie: e.cookie } })).json()).coins;
    assert.equal(await coins(), 1200); assert.equal(e.me.coins, 1200); e.drop(); await sleep(200); await e.connect(); assert.equal(await coins(), 1200);
    ok('daily gift: 200 coins for coming back after 24 hours, only once');
  }
  const steps = await playOut([a, b]);
  assert.ok(Math.max(...a.room.g.scores) >= 51); ok(`two-player match to 51 played to the end (${a.room.g.round} rounds, ${steps} moves), both screens identical throughout`);
  const [pa, pb] = [await a.do('profile'), await b.do('profile')];
  assert.equal(pa.wins + pb.wins, 1); assert.equal(pa.games, 1); assert.equal((await a.do('history')).length, 1);
  const board = await a.do('board', { span: 'week' });
  assert.ok(board.rows.some(r => r.uid === a.uid) && board.rank); ok('statistics, history and weekly ranking saved');
  const mine = async p => (await (await fetch(BASE + '/api/me', { headers: { cookie: p.cookie } })).json());
  assert.equal(c.me.coins, 1000); assert.deepEqual([(await mine(a)).coins, (await mine(b)).coins].sort((x, y) => x - y), [1025, 1100]); assert.equal(a.room.pay + b.room.pay, 125);
  await c.no('buy', { table: 'toString' }, 'bad'); const got = await c.do('buy', { table: 'firuze' }); assert.deepEqual([got.coins, got.owned], [300, ['firuze']]);
  await c.no('buy', { table: 'firuze' }, 'owned'); await c.no('buy', { table: 'ala' }, 'coins'); assert.equal((await mine(c)).coins, 300);
  const flag = await Promise.all([d.ask('buy', { table: 'ala' }), d.ask('buy', { table: 'ala' }), d.ask('buy', { table: 'gulale' })]); assert.equal(flag.filter(x => !x.err).length, 1); assert.deepEqual([(await mine(d)).coins, (await mine(d)).owned], [0, ['ala']]);
  ok('coins: 1,000 to start, paid after a match, tables bought once and never on credit');
  await a.do('again'); await until(() => a.room.state === 'lobby', 'rematch room'); ok('play again keeps the same room');

  // ---- chat
  await a.do('chat', { text: 'سڵاو، یارییەکی خۆش بوو 👏' });
  const line = await until(() => b.chat.at(-1), 'chat arrives'); assert.equal(line.text, 'سڵاو، یارییەکی خۆش بوو 👏');
  assert.equal(c.chat.length, 0); await b.do('report', { line: line.id }); await a.no('report', { line: line.id }, 'bad');
  ok('chat in Sorani with emoji reaches only the room; reporting works');
  await b.do('leave'); await a.do('leave');

  // ---- owner removes a player
  const k = await a.do('create', { cap: 4 }); await c.do('join', { code: k.code });
  await until(() => a.room.seats[1], 'seated'); await a.do('kick', { seat: 1 });
  await until(() => c.wasKicked && !c.room, 'removed'); await c.no('join', { code: k.code }, 'kicked'); await a.do('leave');
  ok('owner removes a player, who cannot come back in');

  // ---- four players in pairs, every variation; three players
  for (const [mode, start] of [['block', 'double'], ['draw', 'winner'], ['fives', 'random']]) {
    const four = [a, b, c, d], r = await a.do('create', { cap: 4, opts: { mode, start, target: 51, teams: true, timer: 0 } });
    for (const p of [b, c, d]) await p.do('join', { code: r.code });
    await e.no('join', { code: r.code }, 'full');
    await a.do('start'); await until(() => four.every(p => p.room?.g), 'four started');
    assert.equal(a.room.g.scores.length, 2);
    const n = await playOut(four); assert.equal(a.room.g.phase, 'over');
    for (const p of four) await p.do('leave');
    ok(`four players in pairs, "${mode}" rules: finished, ${n} moves, four identical screens`);
  }
  { const three = [a, b, c], r = await a.do('create', { cap: 3, opts: { target: 0, timer: 0 } });
    await b.do('join', { code: r.code }); await c.do('join', { code: r.code }); await a.do('start');
    await until(() => three.every(p => p.room?.g), 'three started'); await playOut(three); for (const p of three) await p.do('leave');
    ok('three players, single round'); }

  // ---- online play: press it and be put together
  await a.do('search'); await until(() => a.room?.match, 'a searching'); assert.equal(a.room.seats.filter(Boolean).length, 1); await a.do('search');
  await e.no('join', { code: a.room.code }, 'nocode'); assert.ok(!(await e.do('public')).some(r => r.code === a.room.code)); await a.no('bot', {}, 'owner'); await a.no('start', {}, 'owner');
  await b.do('search'); await until(() => a.room.g && b.room?.g, 'a and b playing', 8000); assert.equal(a.room.code, b.room.code); assert.equal(a.room.g.n, 2);
  await Promise.all([c.do('search'), d.do('search'), e.do('search')]); await until(() => [c, d, e].filter(p => p.room?.seats.every(Boolean)).length === 2, 'two of three matched');
  const lone = [c, d, e].find(p => !p.room.seats.every(Boolean)), pair = [c, d, e].filter(p => p !== lone); assert.notEqual(lone.room.code, a.room.code);
  await pair[0].do('leave'); await until(() => lone.room?.code === pair[1].room?.code && lone.room.g, 'the two left waiting are put together', 8000);
  for (const p of [a, b, lone, pair[1]]) await p.do('leave');
  await a.do('search'); a.drop(); await sleep(300); await b.do('search'); await sleep(300); assert.equal(b.room.seats.filter(Boolean).length, 1, 'never matched with someone who is gone');
  await a.connect(); await until(() => a.room?.g && b.room?.g && a.room.code === b.room.code, 'matched after coming back', 8000); await a.do('leave'); await b.do('leave');
  await a.do('search', { cap: 4 }); await b.do('search', { cap: 2 }); await c.do('search', { cap: 4 }); await d.do('search', { cap: 4 }); await sleep(200);
  assert.equal(b.room.seats.filter(Boolean).length, 1); assert.equal(new Set([a, c, d].map(p => p.room.code)).size, 1); assert.equal(a.room.seats.filter(Boolean).length, 3); assert.equal(a.room.g, null);
  await a.do('leave'); await a.do('search', { cap: 4 }); await b.do('leave'); await b.do('search', { cap: 4 }); await until(() => [a, b, c, d].every(p => p.room?.g && p.room.code === a.room.code), 'four matched', 8000);
  assert.equal(a.room.g.n, 4); for (const p of [a, b, c, d]) await p.do('leave');
  { const five = [a, b, c, d, e]; await Promise.all(five.map(p => p.do('search', { cap: 4 }))); await until(() => five.filter(p => p.room?.fullAt).length === 4, 'four of five');
    const last = five.find(p => !p.room.fullAt), out = five.find(p => p !== last); await out.do('leave'); await until(() => five.every(p => p === out || p.room?.g), 'the fifth takes the free seat', 8000); for (const p of five) if (p !== out) await p.do('leave'); }
  ok('online play for 2 or for 4, never mixed');
  for (const cap of [2, 4]) { // draw game and all fives
    await a.do('search', { cap, mode: 'fives' }); await b.do('search', { cap, mode: 'draw' }); await c.do('search', { cap }); await d.do('search', { cap, mode: 'block' }); await sleep(300);
    assert.equal(a.room.opts.mode, 'fives'); assert.equal(a.room.seats.filter(Boolean).length, 1, 'fives and draw are kept apart'); assert.ok([b, c, d].every(p => p.room.opts.mode === 'draw')); assert.equal(c.room.code, b.room.code); // an older phone names no game: draw
    for (const p of [b, c, d]) await p.do('leave'); const more = cap === 2 ? [e] : [b, c, e]; for (const p of more) await p.do('search', { cap, mode: 'fives' });
    await until(() => [a, ...more].every(p => p.room?.g && p.room.code === a.room.code), 'all fives matched', 8000); assert.equal(a.room.g.mode, 'fives'); assert.equal(a.room.g.n, cap); for (const p of [a, ...more]) await p.do('leave');
  }
  ok('online play: draw game or all fives, only with others who chose the same');
  ok('online play: searching players are paired and started by themselves, and never left waiting apart');

  // ---- dama
  { const turns = async (x, y) => { let n = 0; for (;;) { const g = await until(() => x.room.g.seq === y.room.g.seq && x.room.g, 'dama in step'); if (g.phase === 'over') return n; const who = g.turn === x.room.you ? x : y, other = who === x ? y : x; assert.equal(other.room.g.legal.length, 0); assert.equal(x.room.g.board, y.room.g.board);
      const ms = who.room.g.legal, seq = g.seq; if (n === 0) { await other.no('dama', { path: ms[0].path }, 'turn'); await who.no('dama', { path: [0, 63] }, 'illegal'); await who.no('play', { tile: '00' }, 'phase'); } await who.do('dama', { path: ms[Math.random() * ms.length | 0].path }); await until(() => x.room.g.seq > seq && y.room.g.seq > seq, 'dama move'); n++; } };
    await a.do('search', { cap: 2, game: 'dama', stake: 50 }); await b.do('search', { cap: 2, stake: 50 }); await sleep(200); assert.equal(a.room.seats.filter(Boolean).length, 1, 'dama and domino are kept apart'); await b.do('leave'); await b.do('search', { cap: 4, game: 'dama', stake: 50 });
    await until(() => a.room.g && b.room.g, 'dama started', 8000); assert.equal(a.room.g.k, 'dama'); const n = await turns(a, b); assert.equal(a.room.pay + b.room.pay, 0); await a.do('leave'); await b.do('leave');
    const r = await a.do('create', { game: 'dama', cap: 4, opts: { timer: 0 } }); assert.equal(a.room.cap, 2); await a.no('bot', {}, 'nobots'); await a.no('cap', { cap: 4 }, 'bad'); await b.do('join', { code: r.code }); await a.do('start'); await until(() => b.room.g, 'dama with a friend'); await b.do('leave'); await until(() => a.room.g.phase === 'over', 'dama won'); assert.equal(a.room.g.result.kind, 'left'); assert.equal((await a.do('history'))[0].mode, 'dama'); await a.do('leave');
    ok(`dama: matched, played to the end (${n} moves), wrong moves refused, with a friend, won when the other leaves`); }

  // ---- konkan
  { const four = [a, b, c, e], step = async p => { const g = p.room.g; if (g.stage === 'draw') return p.do('konkan', { what: 'draw' }); const w = goingOut(g.hand, g.jok), s = strongest(g.hand, g.jok); if (w) await p.do('konkan', { what: 'lay', groups: w.groups }); else if (s.groups.length && (g.opened[g.turn] || s.v >= g.need)) await p.do('konkan', { what: 'lay', groups: s.groups }); await p.do('konkan', { what: 'drop', tile: w ? w.last : p.room.g.hand.at(-1) }); };
    for (const p of four) await p.do('search', { game: 'konkan', cap: 2, stake: 50 }); await until(() => four.every(p => p.room?.g), 'konkan started', 9000);
    assert.equal(a.room.g.k, 'konkan'); assert.equal(a.room.g.target, 3); assert.deepEqual(a.room.g.counts.toSorted(), [14, 14, 14, 15]); let n = 0;
    for (;;) { const g = await until(() => four.every(p => p.room.g.seq === a.room.g.seq) && a.room.g, 'konkan in step'); if (g.phase === 'over') break;
      if (g.phase === 'roundEnd') { assert.equal(g.hands.length, 4); await Promise.all(four.map(p => p.ask('next'))); await until(() => a.room.g.seq !== g.seq, 'next konkan round'); continue; }
      for (const p of four) { assert.equal(p.room.g.hands, null, 'konkan hands leaked'); assert.equal(typeof p.room.g.stock, 'number'); assert.deepEqual(p.room.g.melds, a.room.g.melds); }
      const who = four.find(p => p.room.you === g.turn), other = four.find(p => p !== who); if (n === 0) { await other.no('konkan', { what: 'draw' }, 'turn'); await who.no('konkan', { what: 'draw' }, 'drawn'); await who.no('konkan', { what: 'lay', groups: [other.room.g.hand.slice(0, 3)] }, 'tile');await who.no('konkan', { what: 'nonsense' }, 'bad'); await who.no('play', { tile: '00' }, 'phase'); }
      await step(who); if (++n > 90) break; }
    if (a.room.g.phase !== 'over') { await b.do('leave'); await e.do('leave'); if (a.room.g.phase !== 'over') { await a.do('leave'); await c.do('leave'); } else assert.equal(a.room.pay, 50); } for (const p of four) await p.ask('leave');
    await a.do('create', { game: 'konkan', opts: { rounds: 1, timer: 0 } }); assert.deepEqual([a.room.cap, a.room.opts.teams, a.room.opts.rounds], [4, true, 1]); await a.no('cap', { cap: 2 }, 'bad'); await b.do('join', { code: a.room.code }); await a.do('swap', { a: 1, b: 2 }); await a.do('start'); await until(() => b.room.g, 'konkan with a friend'); assert.equal(a.room.seats.filter(s => s.bot).length, 2, 'the computer fills up'); assert.equal((b.room.you - a.room.you) % 2, 0, 'partners'); await a.do('leave'); await b.do('leave');
    ok(`konkan: four strangers matched for coins, ${n} turns alike on every screen, nothing leaks, wrong moves refused; two friends as partners against the computer`); }

  // ---- playing for coins
  { const purse = async p => (await (await fetch(BASE + '/api/me', { headers: { cookie: p.cookie } })).json()), all = async () => (await Promise.all([a, b, c, e].map(purse))).map(x => x.coins);
    let was = await all(); await d.no('search', { cap: 2, stake: 1000 }, 'coins');
    await a.do('search', { cap: 2, stake: 100 }); await b.do('search', { cap: 2, stake: 50 }); await c.do('search', { cap: 2 }); await sleep(200); for (const p of [a, b, c]) assert.equal(p.room.seats.filter(Boolean).length, 1);
    await b.do('leave'); await c.do('leave'); await b.do('search', { cap: 2, stake: 100 }); await until(() => a.room.g && b.room.g, 'staked game', 8000);
    assert.equal(a.room.pot, 200); assert.deepEqual((await all()).slice(0, 2), [was[0] - 100, was[1] - 100]);
    await a.do('throw', { to: b.room.you, what: 'egg' }); await until(() => b.raw.some(x => x.includes('"t":"throw"')), 'egg'); await a.no('throw', { to: a.room.you, what: 'egg' }, 'bad'); await a.no('throw', { to: b.room.you, what: 'brick' }, 'bad'); await c.no('throw', { to: 0, what: 'egg' }, 'noroom');
    await a.do('phrase', { what: 'nime' }); await until(() => b.raw.some(x => x.includes('"t":"phrase"') && x.includes('nime')), 'saying'); await a.no('phrase', { what: 'x' }, 'bad');
    await b.no('record', { what: 'nime', d: 'AAAA' }, 'bad'); await a.do('record', { what: 'nime', d: 'AAAA' }); assert.equal(await (await fetch(BASE + '/api/voice/nime')).text(), 'AAAA'); await a.do('record', { what: 'nime' }); // only the owner of the site records
    await b.do('leave'); await until(() => a.room.g.phase === 'over', 'won by staying'); assert.equal(a.room.pay, 100); assert.equal(a.room.g.result.kind, 'left'); assert.deepEqual((await all()).slice(0, 2), [was[0] + 100, was[1] - 100]); await a.no('again', {}, 'owner'); await a.do('leave');
    ok('coins game: only the same amount is matched, both pay in, and whoever stays takes it all');
    was = await all(); await Promise.all([a, b, c, e].map(p => p.do('search', { cap: 4, stake: 50 }))); await until(() => [a, b, c, e].every(p => p.room?.g), 'four for coins', 8000);
    await a.do('leave'); await sleep(200); assert.equal(b.room.g.phase, 'play'); await b.do('leave'); await c.do('leave'); await until(() => e.room.g.phase === 'over', 'last one'); assert.deepEqual(await all(), [was[0] - 50, was[1] - 50, was[2] - 50, was[3] + 150]); await e.do('leave');
    was = await all(); const r = await a.do('create', { cap: 2, opts: { target: 0, timer: 0 } }); await a.do('stake', { stake: 50 }); await a.no('bot', {}, 'nobots'); await b.do('join', { code: r.code }); await a.no('start', {}, 'agree'); await b.do('agree'); await a.do('stake', { stake: 100 }); await a.no('start', {}, 'agree'); await b.do('agree');
    await a.do('start'); await until(() => b.room?.g, 'friends for coins'); await playOut([a, b]); const now = await all(); assert.equal(now[0] + now[1], was[0] + was[1]); assert.equal(Math.abs(now[0] - was[0]), 100); assert.equal(a.room.pay + b.room.pay, 0); await a.do('leave'); await b.do('leave');
    ok('coins among friends: everyone must agree to the amount, the winner gets the pot, nothing appears or vanishes');
    const ids = (await Promise.all([a, b, c, d, e].map(purse))).map(x => x.pid); assert.equal(new Set(ids).size, 5); assert.ok(ids.every(x => /^\d{7}$/.test(x))); await c.do('addfriend', { name: String(ids[4]) }); await until(() => e.notes.some(n => n.k === 'friend'), 'friend request by ID'); await e.do('answer', { uid: c.uid, yes: false });
    ok('every account has its own 7-digit ID, and friends can be added by it'); }

  // ---- public games and computers
  const q1 = await d.do('quick'), list = await e.do('public'); assert.ok(list.some(r => r.code === q1.code));
  const q2 = await e.do('quick'); assert.equal(q1.code, q2.code); ok('public game: listed, and quick play seats strangers together');
  await d.do('bot', { level: 'easy' }); await d.do('bot', { level: 'hard' });
  await until(() => d.room.state === 'play', 'full public table starts by itself', 13000); ok('full public table starts by itself');
  await d.do('leave'); await until(() => e.room.seats.some(s => s.left), 'leaver marked');
  await until(() => e.room.g.phase !== 'play' || e.room.g.seq > 6 || e.room.g.turn === e.room.you, 'computer takes over', 20000);
  await e.do('leave'); ok('when someone leaves mid-match the computer finishes for them');
  await a.do('solo', { bots: 3, level: 'hard', opts: { target: 0, mode: 'block' } });
  await until(() => a.room?.g, 'solo'); await playOut([a]); ok('one person against three hard computers, to the end');
  await a.do('leave');

  // ---- voice introductions
  const vr = await a.do('create', { cap: 2 }); await b.do('join', { code: vr.code }); await a.no('sig', { to: b.uid, data: {} }, 'bad');
  await a.do('voice', { on: true }); await b.do('voice', { on: true }); await a.do('sig', { to: b.uid, data: { hi: 1 } });
  await until(() => b.raw.some(x => x.includes('"t":"sig"')), 'voice signal'); b.raw = []; c.raw = []; a.ws.send(JSON.stringify({ t: 'vox', to: [b.uid, c.uid], d: 'AAAA' })); await until(() => b.raw.some(x => x.includes('"t":"vox"')), 'voice through the server'); assert.ok(!c.raw.some(x => x.includes('vox'))); await c.no('sig', { to: b.uid, data: {} }, 'noroom'); await a.do('leave'); await b.do('leave');
  ok('voice chat connects only people in the same room who switched it on');

  // ---- turn clock
  const cl = await a.do('create', { cap: 2, opts: { timer: 20, target: 0 } }); await b.do('join', { code: cl.code }); await a.do('start');
  await until(() => a.room?.g, 'timed'); const s0 = a.room.g.seq; assert.ok(a.room.deadline - a.room.now <= 20000);
  await until(() => a.room.g.seq > s0, 'clock plays for a sleeping player', 24000); assert.ok(a.room.g.ev.auto || a.room.g.ev.k === 'pass');
  ok('turn clock moves for someone who does not play'); await a.do('leave'); await b.do('leave');

  // ---- profile, recovery, moderation
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const me = await a.do('edit', { photo: png, avatar: { k: 'photo' } }); assert.equal(me.avatar.k, 'photo');
  assert.equal((await fetch(`${BASE}/api/photo/${a.uid}`)).headers.get('content-type'), 'image/png');
  await a.no('edit', { photo: 'data:image/png;base64,' + btoa('<script>alert(1)</script>') }, 'photo');
  await a.no('edit', { name: b.name }, 'taken'); ok('profile picture upload; non-pictures refused');
  const rs = await post('/api/reset', { name: b.name, code: b.recovery.toLowerCase(), pass: 'brand-new-1' }); assert.ok((await rs.json()).recovery);
  assert.equal((await (await post('/api/reset', { name: b.name, code: b.recovery, pass: 'again-123' })).json()).err, 'recovery');
  assert.ok((await (await post('/api/login', { name: b.name, pass: 'brand-new-1' })).json()).me); ok('forgotten password: recovery code works once');
  assert.ok(autoDraws > 0); ok(`no tile that fits: taken from the pile automatically (${autoDraws} times)`);
  await c.no('reports', {}, 'bad'); ok('only the site owner sees reports');
  console.log(`${count} online checks passed`);
} catch (err) { console.error('FAILED', err); process.exitCode = 1; }
finally { if (LOCAL) await halt(); process.exit(); }
