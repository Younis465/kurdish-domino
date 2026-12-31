import { t, num, setLang, getLang, LANGS, LANG_NAMES, errText, date } from './i18n.js';
import { avatar, teahouse, tile, back, weave, RUGS, CLOTH, SKIN, HAIR } from './art.js';
import { TABLES, REWARD, GIFT, STAKES } from './prices.js';
import { api, ask, connect, disconnect, listen } from './net.js';
import * as Board from './damaboard.js';
import * as KT from './konkantable.js';
import { PHRASES } from './phrases.js';
import { fly, THINGS, LOOK } from './throw.js';
import * as S from './sound.js';
import * as V from './voice.js';
import { fit } from './layout.js';

const IN_APP = navigator.userAgent.includes('KurdishDominoApp'); // the Android app
const $ = (q, el = document) => el.querySelector(q), app = $('#app'), layer = $('#layer');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mem = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('kd-' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('kd-' + k, JSON.stringify(v)); } catch {} } };
const G = {
  me: null, room: null, notes: [], screen: 'menu', wantRoom: null, skew: 0, sel: null, half: null, seq: -1, unread: 0, chatOpen: false,
  muted: new Set(mem.get('muted', [])), rug: mem.get('rug', 'erbil'), draft: { k: 'adel', g: 'm', skin: 1, hair: 0, head: 1, face: 1, cloth: 0 },
  opts: { mode: 'draw', target: 101, start: 'winner', timer: 30, teams: false, ...mem.get('opts', {}) }, solo: { bots: 1, level: 'medium', ...mem.get('solo', {}) }, cap: 4, find: { mode: 'draw', cap: 2, stake: 0, ...mem.get('find', {}) }, kopts: { rounds: 7, timer: 60, ...mem.get('kopts', {}) }, ks: [], span: 'week', auth: 'signup', bubbles: {},
};
const level = p => Math.floor(Math.sqrt((p || 0) / 40)) + 1;
const I = { // icons
  person: 'M12 4a4 4 0 100 8 4 4 0 000-8zM4 21a8 7 0 0116 0',
  back: 'M9 5l7 7-7 7', bell: 'M6 17V11a6 6 0 0112 0v6l2 2H4zM10 21h4', gear: 'M12 8.500a3.500 3.500 0 100 7 3.500 3.500 0 000-7zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2', chat: 'M4 5h16v11H11l-5 4v-4H4z', mic: 'M12 3a3 3 0 013 3v5a3 3 0 01-6 0V6a3 3 0 013-3zM6 11a6 6 0 0012 0M12 17v4M8 21h8', micoff: 'M12 3a3 3 0 013 3v5a3 3 0 01-6 0V6a3 3 0 013-3zM6 11a6 6 0 0012 0M12 17v4M4 3l16 18', door: 'M10 4H5v16h5M9 12h11M16 8l4 4-4 4', music: 'M9 18V5l11-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zM20 16a3 3 0 11-6 0 3 3 0 016 0z', x: 'M6 6l12 12M18 6L6 18', crown: 'M4 18h16l1-11-5 4-4-7-4 7-5-4z', plus: 'M12 5v14M5 12h14', copy: 'M9 9h11v11H9zM15 9V4H4v11h5', share: 'M12 15V3M7 8l5-5 5 5M5 13v7h14v-7', send: 'M20 4L3 11l7 3 3 7z', swap: 'M7 4L3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7', wa: 'M4 20l1.500-4.500A8 8 0 118.500 18.500zM9 9c0 3 3 6 6 6l1-2-2-1-1 1c-1 0-2-1-2-2l1-1-1-2z',
  globe: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c6 6 6 12 0 18M12 3c-6 6-6 12 0 18', key: 'M8 11a4 4 0 100 8 4 4 0 000-8zM11 12l9-9M16 7l3 3', bot: 'M5 8h14v11H5zM12 8V4M9 13v1M15 13v1M2 12v4M22 12v4', cup: 'M7 4h10v6a5 5 0 01-10 0zM7 6H3c0 4 2 5 4 5M17 6h4c0 4-2 5-4 5M12 15v4M8 20h8', clock: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l4 2', book: 'M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14', people: 'M9 5a3.500 3.500 0 100 7 3.500 3.500 0 000-7zM2 20c0-8 14-8 14 0M16 5a3.500 3.500 0 010 7M18 14c3 1 4 3 4 6' };
const ic = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`;
const btn = (act, label, cls = '', o = '') => `<button class="btn ${cls}" data-act="${act}" ${o}>${label}</button>`;
const face = (p, cls = '', extra = '') => `<span class="face ${cls}"><span class="pic">${avatar(p)}</span>${extra}</span>`;
const code = c => `<bdi dir="ltr" class="code">${num(c)}</bdi>`;
const coin = '<svg class="coin" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#b86b08"/><circle cx="12" cy="11.300" r="10.300" fill="#ffc53a"/><circle cx="12" cy="11.300" r="7.600" fill="#ffe07a" stroke="#d98a12"/><path d="M12 6l1.600 3.500 3.800.4-2.800 2.600.8 3.800-3.400-1.900-3.400 1.900.8-3.800-2.800-2.600 3.800-.4z" fill="#c67c0c"/></svg>';
const tableId = () => (!TABLES[G.rug] || G.me?.owned?.includes(G.rug) ? G.rug : 'erbil'); // another account's table is not ours
const idTag = n => n ? `<button class="idtag" data-act="copyId" data-v="${n}"><span>${t('pid')}</span><b dir="ltr">${num(n)}</b>${ic('copy')}</button>` : '';
const isOwner = () => G.room?.owner === G.me?.uid;

// ---------- messages
function toast(s, bad) { const d = document.createElement('div'); d.className = 'toast' + (bad ? ' bad' : ''); d.textContent = s; $('#toasts').append(d); setTimeout(() => d.classList.add('out'), 2800); setTimeout(() => d.remove(), 3200); }
async function go(what, o) { const r = await ask(what, o); if (r.err) { toast(errText(r.err), true); return null; } return r.ok; }
function modal(html, cls = '') { layer.innerHTML = `<div class="shade"><section class="modal ${cls}" role="dialog" aria-modal="true">${html}</section></div>`; $('.modal', layer).querySelector('input,button')?.focus({ preventScroll: true }); }
const closeModal = () => { layer.innerHTML = ''; G.modal = null; };
const shut = () => `<button class="round x" data-act="closeModal" aria-label="${t('close')}">${ic('x')}</button>`;

// ---------- frame shared by the inner screens
const page = (title, body, cls = '') => `<main class="page ${cls}"><header class="bar"><button class="round" data-act="home" aria-label="${t('back')}">${ic('back', 'flip')}</button><h1>${title}</h1><span></span></header><div class="body">${body}</div></main>`;
const chips = (key, list, cur, group = 'opt') => `<div class="chips" role="group">${list.map(([v, l, dis]) => `<button data-act="${group}" data-k="${key}" data-v="${v}" aria-pressed="${v === cur}" ${dis ? 'disabled' : ''}>${l}</button>`).join('')}</div>`;
const field = (label, inner, note = '') => `<div class="field"><b>${label}</b>${inner}${note ? `<small>${note}</small>` : ''}</div>`;
function optionFields(o, { cap, locked, teams = true }) {
  if (locked) return `<dl class="facts">${[[t('mode'), t(o.mode)], [t('target'), o.target ? num(o.target) : t('oneRound')], [t('starts'), t(o.start === 'winner' ? 'winner_' : o.start)], [t('timer'), o.timer ? t('sec', num(o.timer)) : t('noTimer')], ...(cap === 4 ? [[t('teams'), t(o.teams ? 'yes' : 'no')]] : [])].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl><p class="note">${t(o.mode + 'D')}</p>`;
  return field(t('mode'), chips('mode', ['draw', 'block', 'fives'].map(m => [m, t(m)]), o.mode), t(o.mode + 'D'))
    + field(t('target'), chips('target', [0, 51, 101, 151, 201].map(n => [n, n ? num(n) : t('oneRound')]), o.target))
    + field(t('starts'), chips('start', [['winner', t('winner_')], ['double', t('double')], ['random', t('random')]], o.start))
    + field(t('timer'), chips('timer', [0, 20, 30, 45, 60].map(n => [n, n ? t('sec', num(n)) : t('noTimer')]), o.timer))
    + (teams && cap === 4 ? field(t('teams'), chips('teams', [[true, t('yes')], [false, t('no')]], o.teams), t('teamsD')) : '');
}

const konkanFields = (o, act) => field(t('kRounds'), chips('rounds', [1, 3, 5, 7].map(n => [n, num(n)]), o.rounds, act)) + field(t('timer'), chips('timer', [0, 20, 30, 45, 60].map(n => [n, n ? t('sec', num(n)) : t('noTimer')]), o.timer, act));
const gameName = (g, other) => t(['dama', 'konkan'].includes(g) ? g : other);

// ---------- screens
const SCREENS = {
  auth() {
    const m = G.auth, d = G.draft;
    return `<main class="auth"><div class="hero">${teahouse()}</div><form class="card" data-form="auth" autocomplete="on"><h1 class="logo">${t('title')}</h1>
      ${G.wantRoom ? `<p class="callout">${t('invitedTo', code(G.wantRoom))}</p>` : `<p>${t('tagline')}</p>`}
      ${G.google && !IN_APP && m !== 'reset' ? `<a class="btn plain big" href="/api/google${G.wantRoom ? '?room=' + G.wantRoom : ''}"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12h-8M20 12a8 8 0 11-2.500-5.800"/></svg>${t('google')}</a><small class="note">${t('orName')}</small>` : ''}
      ${m === 'reset' ? '' : `<div class="tabs">${['signup', 'signin'].map(x => `<button type="button" data-act="authTab" data-v="${x}" aria-pressed="${m === x}">${t(x)}</button>`).join('')}</div>`}
      <label>${t('name')}<input id="f-name" name="username" autocomplete="username" maxlength="${m === 'signin' ? 60 : 16}" required value="${esc(G.fName || '')}"></label>
      ${m === 'reset' ? `<label>${t('recCode')}<input id="f-code" inputmode="numeric" autocomplete="off" dir="ltr" required></label>` : ''}
      <label>${m === 'reset' ? t('newPass') : t('pass')}<input id="f-pass" type="password" name="password" autocomplete="${m === 'signin' ? 'current-password' : 'new-password'}" minlength="6" maxlength="100" required>${m === 'signin' ? '' : `<small>${t('passHint')}</small>`}</label>
      ${m === 'signup' ? `<b>${t('pickChar')}</b><div class="picks">${['adel', 'azniv', 'c'].map(k => `<button type="button" data-act="pick" data-v="${k}" aria-pressed="${d.k === k}">${face({ avatar: { ...d, k } })}<span>${t(k === 'c' ? 'custom' : k)}</span></button>`).join('')}</div>${d.k === 'c' ? builder(d) : ''}` : ''}
      <button class="btn gold big">${m === 'reset' ? t('resetGo') : t(m)}</button>
      <button type="button" class="link" data-act="authTab" data-v="${m === 'reset' ? 'signin' : 'reset'}">${m === 'reset' ? t('back') : t('forgot')}</button>
      <div class="langs">${LANGS.map(([k], i) => `<button type="button" data-act="lang" data-v="${k}" aria-pressed="${getLang() === k}">${LANG_NAMES[getLang()][i]}</button>`).join('')}</div></form></main>`;
  },
  dama() {
    return page(t('dama'), `<button class="slab gold wide" data-act="search" data-game="dama">${ic('globe')}<span><b>${t('damaFind')}</b><small>${t('onlineSub')}</small></span></button>
      <button class="slab blue wide" data-act="open" data-v="damaSolo">${ic('bot')}<span><b>${t('solo')}</b><small>${t('soloSub')}</small></span></button>
      <button class="slab red wide" data-act="damaRoom">${ic('plus')}<span><b>${t('damaRoom')}</b><small>${t('createSub')}</small></span></button>
      <button class="slab green wide" data-act="open" data-v="join">${ic('key')}<span><b>${t('join')}</b><small>${t('joinSub')}</small></span></button>
      <section class="panel"><h2>${t('damaRules')}</h2><ol class="how">${[1, 2, 3, 4, 5].map(i => `<li>${t('d' + i)}</li>`).join('')}</ol></section>`);
  },
  konkan() {
    return page(t('konkan'), `<button class="slab gold wide" data-act="search" data-game="konkan">${ic('globe')}<span><b>${t('konkanFind')}</b><small>${t('onlineSub')}</small></span></button>
      <button class="slab blue wide" data-act="open" data-v="konkanSolo">${ic('bot')}<span><b>${t('solo')}</b><small>${t('soloSub')}</small></span></button>
      <button class="slab red wide" data-act="konkanRoom">${ic('plus')}<span><b>${t('konkanRoom')}</b><small>${t('createSub')}</small></span></button>
      <button class="slab green wide" data-act="open" data-v="join">${ic('key')}<span><b>${t('join')}</b><small>${t('joinSub')}</small></span></button>
      <section class="panel"><h2>${t('konkanRules')}</h2><ol class="how">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `<li>${t('k' + i)}</li>`).join('')}</ol></section>`);
  },
  konkanSolo() { return page(t('konkan'), `<h2 class="center">${t('solo')}</h2><div class="panel">${field(t('level'), chips('level', ['easy', 'medium', 'hard'].map(l => [l, t(l)]), G.solo.level, 'solo0'))}${konkanFields(G.kopts, 'kopt')}</div>${btn('konkanSolo', t('start'), 'gold big')}`); },
  menu() {
    const m = G.me, l = level(m.points), a = 40 * (l - 1) ** 2, b = 40 * l ** 2;
    const small = (s, i, k) => `<button class="mini" data-act="open" data-v="${s}"><span class="orb o-${s}">${ic(i)}</span><span>${t(k)}</span></button>`;
    return `<main class="menu"><div class="hero photo"><img src="/img/citadel.jpg" alt=""></div>
      <header class="top"><button class="who" data-act="open" data-v="profile">${face(m)}<span class="lv">${num(l)}</span><span class="nm"><b>${esc(m.name)}</b><small dir="ltr">ID ${num(m.pid || '')}</small><i class="xp"><i style="width:${Math.round(100 * (m.points - a) / (b - a))}%"></i></i></span></button>
      <span class="pill">${ic('cup')}${num(m.wins)}</span><button class="round" data-act="bell" aria-label="${t('notif')}">${ic('bell')}${G.notes.length ? `<em>${num(G.notes.length)}</em>` : ''}</button><button class="round" data-act="musicBox" aria-label="${t('music')}">${ic('music')}</button><button class="round" data-act="open" data-v="settings" aria-label="${t('settings')}">${ic('gear')}</button></header>
      <div class="title">${face({ avatar: { k: 'adel' } }, 'l')}<h1 class="logo">${t('title')}</h1>${face({ avatar: { k: 'azniv' } }, 'l')}</div>
      <button class="purse" data-act="open" data-v="tables">${coin}<b>${num(m.coins)}</b><span>${t('tables')}</span></button>
      <nav class="deck"><button class="slab gold wide" data-act="search">${ic('globe')}<span><b>${t('online')}</b><small>${t('onlineSub')}</small></span></button>
      <button class="slab red" data-act="open" data-v="create">${ic('plus')}<span><b>${t('create')}</b><small>${t('createSub')}</small></span></button>
      <button class="slab green" data-act="open" data-v="join">${ic('key')}<span><b>${t('join')}</b><small>${t('joinSub')}</small></span></button>
      <button class="slab blue wide" data-act="open" data-v="solo">${ic('bot')}<span><b>${t('solo')}</b><small>${t('soloSub')}</small></span></button>
      <button class="slab dama wide" data-act="open" data-v="dama"><i class="mini-dama"></i><span><b>${t('dama')}</b><small>${t('damaSub')}</small></span></button>
      <button class="slab konkan wide" data-act="open" data-v="konkan"><i class="mini-konkan"><b>1</b><b>2</b><b>3</b></i><span><b>${t('konkan')}</b><small>${t('konkanSub')}</small></span></button></nav>
      <nav class="minis">${small('friends', 'people', 'friends')}${small('board', 'cup', 'board')}${small('history', 'clock', 'history')}${small('learn', 'book', 'learn')}${small('settings', 'gear', 'settings')}</nav></main>`;
  },
  create() { return page(t('create'), `<div class="panel">${field(t('players'), chips('cap', [2, 3, 4].map(n => [n, num(n)]), G.cap, 'cap0'))}${optionFields(G.opts, { cap: G.cap })}</div>${btn('create', t('create'), 'gold big')}`); },
  join() { return page(t('join'), `<form class="panel mid" data-form="join"><label>${t('enterCode')}<input id="j-code" class="codein" dir="ltr" inputmode="numeric" maxlength="6" autocomplete="off" required></label><button class="btn green big">${t('go')}</button></form>`); },
  solo() { const s = G.solo; return page(t('solo'), `<div class="panel">${field(t('bots'), chips('bots', [1, 2, 3].map(n => [n, num(n)]), s.bots, 'solo0'))}${field(t('level'), chips('level', ['easy', 'medium', 'hard'].map(l => [l, t(l)]), s.level, 'solo0'))}${optionFields(G.opts, { cap: s.bots + 1 })}</div>${btn('solo', t('start'), 'gold big')}`); },
  damaSolo() { return page(t('dama'), `<h2 class="center">${t('solo')}</h2><div class="panel">${field(t('level'), chips('level', ['easy', 'medium', 'hard'].map(l => [l, t(l)]), G.solo.level, 'solo0'))}${field(t('timer'), chips('timer', [0, 20, 30, 45, 60].map(n => [n, n ? t('sec', num(n)) : t('noTimer')]), G.opts.timer))}</div>${btn('damaSolo', t('start'), 'gold big')}`); },
  friends() {
    loadFriends();
    return page(t('friends'), `<form class="panel line" data-form="friend"><label class="grow">${t('friendName')}<input id="fr-name" maxlength="16" autocomplete="off" required></label><button class="btn green">${t('add')}</button></form><div id="notes">${notesHtml()}</div><ul class="list" id="fl"><li class="empty">${t('loading')}</li></ul><div class="duo">${btn('shareSite', ic('wa') + t('whatsapp'), 'green')}</div>`);
  },
  board() {
    ask('board', { span: G.span }).then(r => { const el = $('#bd'); if (!el || !r.ok) return; const { rows, rank } = r.ok;
      el.innerHTML = rows.length ? `${rank ? `<p class="callout">${t('yourRank', num(rank))}</p>` : ''}<div class="podium">${[1, 0, 2].filter(i => rows[i]).map(i => `<div class="p${i + 1}">${face(rows[i], 'l')}<b>${esc(rows[i].name)}</b><span>${num(rows[i].wins)} ${t('wins')}</span><i>${num(i + 1)}</i></div>`).join('')}</div>
        <div class="scroll"><table><thead><tr><th></th><th>${t('name')}</th><th>${t('wins')}</th><th>${t('losses')}</th><th>${t('rate')}</th><th>${t('pts')}</th></tr></thead><tbody>${rows.map((p, i) => `<tr class="${p.uid === G.me.uid ? 'mine' : ''}"><td>${num(i + 1)}</td><td><button class="link" data-act="player" data-v="${p.uid}">${esc(p.name)}</button></td><td>${num(p.wins)}</td><td>${num(p.games - p.wins)}</td><td>${num(Math.round(100 * p.wins / p.games) + '%')}</td><td>${num(p.points)}</td></tr>`).join('')}</tbody></table></div>` : `<p class="empty">${t('noBoard')}</p>`; });
    return page(t('board'), `${chips('span', ['week', 'month', 'all'].map(s => [s, t(s)]), G.span, 'span')}<div id="bd" class="panel"><p class="empty">${t('loading')}</p></div><p class="note">${t('boardNote')}</p>`);
  },
  history() {
    ask('history').then(r => { const el = $('#hl'); if (!el || !r.ok) return;
      el.innerHTML = r.ok.length ? r.ok.map(m => `<li class="row match ${m.w ? 'w' : 'l'}"><b class="tag">${t(m.w ? 'won' : m.players.some(p => p.win) ? 'lost' : 'draw_')}</b><span class="grow"><span class="mp">${m.players.map(p => `<span class="${p.win ? 'win' : ''}">${face(p, 's')}<b>${esc(p.name)}</b> ${num(p.points)}</span>`).join('')}</span><small>${t(m.mode)} · ${date(m.ts)}</small></span></li>`).join('') : `<li class="empty">${t('noHistory')}</li>`; });
    return page(t('history'), `<ul class="list" id="hl"><li class="empty">${t('loading')}</li></ul>`);
  },
  profile() {
    ask('profile').then(r => { const el = $('#pf'); if (el && r.ok) el.innerHTML = profileHtml(r.ok); });
    return page(t('profile'), `<div class="panel mid" id="pf"><p class="empty">${t('loading')}</p></div>${btn('open', t('editProfile'), 'gold big', 'data-v="edit"')}`);
  },
  edit() {
    const d = G.draft;
    return page(t('editProfile'), `<form class="panel" data-form="edit"><label>${t('name')}<input id="e-name" maxlength="16" required value="${esc(G.eName ?? G.me.name)}"></label><b>${t('pickChar')}</b>
      <div class="picks four">${['adel', 'azniv', 'c', 'photo'].map(k => `<button type="button" data-act="pick" data-v="${k}" aria-pressed="${d.k === k}">${k === 'photo' ? (G.newPhoto ? `<span class="face"><span class="pic"><img src="${G.newPhoto}" alt=""></span></span>` : G.me.pv ? face({ ...G.me, avatar: { k: 'photo' } }) : `<span class="face"><span class="pic up">${ic('plus')}</span></span>`) : face({ avatar: { ...d, k } })}<span>${t(k === 'c' ? 'custom' : k)}</span></button>`).join('')}</div>
      ${d.k === 'c' ? builder(d) : ''}${d.k === 'photo' ? `<label class="btn blue">${t('upload')}<input type="file" id="file" accept="image/*" class="hide"></label>` : ''}<button class="btn gold big">${t('save')}</button></form>`);
  },
  tables() {
    const w = G.me.wins, use = tableId();
    const card = r => { const cost = TABLES[r.id], own = !cost || G.me.owned.includes(r.id), locked = !cost && w < r.need;
      const tag = use === r.id ? `<small class="on">${t('inUse')}</small>` : locked ? `<small>${t('rugNeed', num(r.need))}</small>` : cost && !own ? `<small class="price">${coin}${num(cost)}</small>` : cost ? '<small></small>' : `<small>${t('free')}</small>`;
      return `<button class="${r.id === 'ala' ? 'royal' : ''} ${cost && !own ? 'sale' : ''}" data-act="${cost && !own ? 'shop' : 'rug'}" data-v="${r.id}" aria-pressed="${use === r.id}" ${locked ? 'disabled' : ''}>${r.id === 'ala' ? `<em>${ic('crown')}${t('special')}</em>` : ''}<canvas data-rug="${r.id}"></canvas><span>${t(r.id)}</span>${tag}</button>`; };
    return page(t('tables'), `<div class="purse still">${coin}<b>${num(G.me.coins)}</b><span>${t('myCoins')}</span></div><div class="panel"><div class="rugs">${[...RUGS.filter(r => TABLES[r.id]).reverse(), ...RUGS.filter(r => !TABLES[r.id])].map(card).join('')}</div></div><p class="note">${t('earn', num(REWARD.win), num(REWARD.lose), num(REWARD.botWin), num(REWARD.botLose))}</p><p class="note">${t('giftNext', num(GIFT), date(G.me.giftAt))}</p>`);
  },
  voices() {
    return page(t('voices'), `<p class="note">${t('voicesNote')}</p><ul class="list">${PHRASES.map(p => `<li class="row ${G.recording === p ? 'rec-on' : ''}"><span class="grow"><b>${t('p_' + p)}</b>${S.hasVoice(p) ? `<small>${t('saved')}</small>` : ''}</span><button class="round" data-act="recordIt" data-v="${p}" aria-label="${t('record')}">${ic('mic')}</button><button class="round" data-act="hearIt" data-v="${p}" aria-label="${t('listen')}">${ic('music')}</button>${S.hasVoice(p) ? `<button class="round x" data-act="eraseIt" data-v="${p}" aria-label="${t('remove')}">${ic('x')}</button>` : ''}</li>`).join('')}</ul>`);
  },
  settings() {
    const s = S.snd, w = G.me.wins, vol = (k, v) => `<input type="range" min="0" max="1" step="0.05" value="${v}" data-range="${k}" aria-label="${t('volume')}">`;
    return page(t('settings'), `<div class="panel">${field(t('lang'), chips('lang', LANGS.map(([k], i) => [k, LANG_NAMES[getLang()][i]]), getLang(), 'lang'))}
      ${field(t('music'), chips('music', [[true, t('on')], [false, t('off')]], s.music, 'snd') + vol('mvol', s.mvol))}
      ${field(t('track'), chips('track', [['yt', t(S.snd.yt ? 'tr_yt' : 'tr_zak')], ['own', t('tr_own')], ['game', t('tr_game')]], s.track, 'track') + '<input type="file" id="song" accept="audio/*" class="hide">', s.track === 'yt' ? t('ytNote') : '')}
      ${field(t('sounds'), chips('sfx', [[true, t('on')], [false, t('off')]], s.sfx, 'snd') + vol('svol', s.svol))}
      ${field(t('rug'), btn('open', `${coin} ${t('tables')}`, 'gold big', 'data-v="tables"'))}</div>
      <div class="duo">${IN_APP || matchMedia('(display-mode: standalone)').matches ? '' : btn('install', t('install'), 'blue')}${G.me.admin ? btn('open', t('voices'), 'green', 'data-v="voices"') + btn('open', t('admin'), 'blue', 'data-v="admin"') : ''}${btn('signout', t('signout'), 'red')}</div>`);
  },
  admin() {
    ask('reports').then(r => { const el = $('#rl'); if (!el || !r.ok) return;
      el.innerHTML = r.ok.length ? r.ok.map(x => `<li class="row"><span class="grow"><b>${esc(x.target_name)}</b><q>${esc(x.text)}</q><small>${esc(x.reporter)} · ${date(x.ts)}</small></span>${btn('ban', t(x.banned ? 'unban' : 'ban'), 'red sm', `data-v="${x.target}" data-on="${x.banned ? 0 : 1}"`)}${btn('clearReport', t('done'), 'green sm', `data-v="${x.id}"`)}</li>`).join('') : `<li class="empty">${t('noReports')}</li>`; });
    return page(t('admin'), `<ul class="list" id="rl"><li class="empty">${t('loading')}</li></ul>`);
  },
  learn() {
    const ex = { 2: [[6, 6], [6, 4], [2, 0]], 4: [[1, 3], [3, 3], [3, 5]], 7: [[5, 5], [5, 0]] };
    return page(t('learn'), `<div class="rules">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `<article class="panel"><h2>${t(`r${i}t`)}</h2><p>${t(`r${i}`)}</p>${ex[i] ? `<div class="ex" dir="ltr">${ex[i].map(([a, b]) => `<span class="${a === b ? '' : 'flat'}">${tile(a, b)}</span>`).join('')}</div>` : ''}</article>`).join('')}</div>${btn('open', t('solo'), 'gold big', 'data-v="solo"')}`);
  },
};
function builder(d) {
  const sw = (k, list) => `<div class="sw">${list.map((c, i) => `<button type="button" data-act="look" data-k="${k}" data-v="${i}" aria-pressed="${d[k] === i}" style="background:${c}" aria-label="${num(i + 1)}"></button>`).join('')}</div>`;
  const looks = (k, n) => `<div class="looks">${Array.from({ length: n }, (_, i) => `<button type="button" data-act="look" data-k="${k}" data-v="${i}" aria-pressed="${d[k] === i}">${face({ avatar: { ...d, k: 'c', [k]: i } })}</button>`).join('')}</div>`;
  return `<div class="builder"><div class="chips"><button type="button" data-act="look" data-k="g" data-v="m" aria-pressed="${d.g === 'm'}">${t('man')}</button><button type="button" data-act="look" data-k="g" data-v="f" aria-pressed="${d.g === 'f'}">${t('woman')}</button></div>
    <span>${t('headwear')}</span>${looks('head', 4)}${d.g === 'm' ? `<span>${t('beard')}</span>${looks('face', 4)}` : ''}<span>${t('cloth')}</span>${sw('cloth', CLOTH)}<span>${t('skin')}</span>${sw('skin', SKIN)}<span>${t('hair')}</span>${sw('hair', HAIR)}</div>`;
}
const ACH = [[1, p => p.wins >= 1], [2, p => p.wins >= 10], [3, p => p.wins >= 50], [4, p => p.streak >= 3], [5, p => p.best >= 40], [6, p => p.four >= 1], [7, p => p.friends >= 1], [8, p => p.games >= 100]];
const profileHtml = p => `${face(p, 'xl', `<span class="lv">${num(level(p.points))}</span>`)}<h2>${esc(p.name)}</h2>${idTag(p.pid)}<div class="stats">${[[p.games, 'games'], [p.wins, 'wins'], [p.games - p.wins, 'losses'], [p.games ? Math.round(100 * p.wins / p.games) + '%' : '0%', 'rate'], [p.points, 'pts'], [level(p.points), 'lvl']].map(([v, k]) => `<div><b>${num(v)}</b><span>${t(k)}</span></div>`).join('')}</div>
  <h3>${t('ach')}</h3><ul class="ach">${ACH.map(([i, f]) => `<li class="${f(p) ? 'got' : ''}">${ic(i === 7 ? 'people' : 'cup')}<span>${t('a' + i)}</span></li>`).join('')}</ul>`;
const notesHtml = () => G.notes.map(n => `<div class="row note-${n.k}">${face(n.from, 's')}<span class="grow"><b>${esc(n.from.name)}</b><small>${n.k === 'invite' ? t('invites', code(n.code)) : t('wants')}</small></span>${n.k === 'invite' ? btn('joinCode', t('sit'), 'green sm', `data-v="${n.code}"`) + btn('dismiss', t('decline'), 'plain sm', `data-v="${n.id}"`) : btn('answer', t('accept'), 'green sm', `data-v="${n.from.uid}" data-yes="1"`) + btn('answer', t('decline'), 'plain sm', `data-v="${n.from.uid}"`)}</div>`).join('');
async function loadFriends() {
  const r = await ask('friends'); if (!r.ok) return; G.friends = r.ok;
  const el = $('#fl'); if (el) el.innerHTML = r.ok.list.map(f => `<li class="row"><button class="bare" data-act="player" data-v="${f.uid}">${face(f, 's')}</button><span class="grow"><b>${esc(f.name)}</b><small class="st ${f.status}">${t('st_' + f.status)}</small></span>${btn('unfriend', t('unfriend'), 'plain sm', `data-v="${f.uid}"`)}</li>`).join('') + r.ok.sent.map(f => `<li class="row dim">${face(f, 's')}<span class="grow"><b>${esc(f.name)}</b><small>${t('pending')}</small></span></li>`).join('') || `<li class="empty">${t('noFriends')}</li>`;
  const iv = $('#inv'); if (iv) iv.innerHTML = r.ok.list.length ? r.ok.list.map(f => `<li class="row">${face(f, 's')}<span class="grow"><b>${esc(f.name)}</b><small class="st ${f.status}">${t('st_' + f.status)}</small></span>${btn('invite', t('inviteBtn'), 'green sm', `data-v="${f.uid}"`)}</li>`).join('') : `<li class="empty">${t('noFriends')}</li>`;
}

// ---------- waiting room
const stakeChips = (cur, act) => `<div class="stakes" role="group">${STAKES.map(v => `<button data-act="${act}" data-v="${v}" aria-pressed="${v === cur}" ${G.me.coins < v ? 'disabled' : ''}>${v ? coin + num(v) : t('noStake')}</button>`).join('')}</div>`;
function searching() { // looking for someone, anywhere, who also pressed Play Online
  const r = G.room, n = r.seats.filter(Boolean).length, full = n === r.cap, four = r.cap === 4;
  const who = (s, me) => `<div class="${s ? '' : 'foe'}">${s ? face(s, four ? 'l' : 'xl') : `<span class="face ${four ? 'l' : 'xl'}"><span class="pic up">${ic('people')}</span></span>`}<b>${me ? t('you') : s ? esc(s.name) : '…'}</b></div>`;
  const mine = r.seats.find(s => s?.uid === G.me.uid), others = [...r.seats.filter(s => s && s !== mine), ...r.seats.filter(s => !s)];
  return `<main class="page seek ${full ? 'found' : ''}"><header class="bar"><button class="round" data-act="leaveNow" aria-label="${t('cancel')}">${ic('back', 'flip')}</button><h1>${gameName(r.game, 'online')}</h1><span></span></header><div class="body">
    ${r.stake ? `<p class="center"><span class="won">${coin}${t('pot', num(r.stake * r.cap))}</span></p>` : ''}${r.game !== 'domino' ? '' : `<p class="center tally">${t(r.opts.mode === 'fives' ? 'fives' : 'drawGame')}</p>`}<h2 class="center" role="status">${t(full ? (four ? 'foesFound' : 'foeFound') : four ? 'searching4' : 'searching')}</h2>${four ? `<p class="center tally">${num(n)} / ${num(4)}</p>` : ''}
    <div class="versus ${four ? 'four' : ''}">${who(mine, true)}${four ? '' : `<i>${full ? 'VS' : ''}</i>`}${others.map(s => who(s)).join('')}</div>
    ${full ? `<p class="center"><span data-left="${r.fullAt}" data-tpl="autoStart"></span></p>` : `<p class="note center">${t(four ? 'searchNote4' : 'searchNote')}</p><div class="col">${btn('leaveNow', t('stopSearch'), 'red big')}${btn('searchSolo', ic('bot') + t('solo'), 'blue big')}</div>`}</div></main>`;
}
function lobby() {
  if (G.room.match) return searching();
  const r = G.room, own = isOwner(), n = r.seats.filter(Boolean).length;
  const seat = (s, i) => s ? `<li class="seat ${r.opts.teams && r.cap === 4 ? 'tm' + i % 2 : ''}">${face(s, 'l', (s.uid === r.owner ? `<span class="crown">${ic('crown')}</span>` : '') + (s.mic ? `<span class="mk">${ic('mic')}</span>` : ''))}<b>${esc(s.name)}</b><small>${s.bot ? t(s.bot) : s.uid === G.me.uid ? t('you') : s.on ? '' : t('away')}</small>${own && s.uid !== G.me.uid ? `<button class="round sm x" data-act="kick" data-v="${i}" aria-label="${t('remove')}">${ic('x')}</button>` : ''}${own && r.cap > 2 ? `<button class="round sm sw" data-act="swap" data-v="${i}" aria-label="${t('swap')}">${ic('swap')}</button>` : ''}</li>`
    : `<li class="seat free"><span class="face l"><span class="pic up">${ic('people')}</span></span><b>${t('seatFree')}</b>${own && r.game !== 'dama' ? `<button class="link" data-act="addBot">${t('addBot')}</button>` : ''}</li>`;
  return `<main class="page lobby"><header class="bar"><button class="round" data-act="leave" aria-label="${t('leaveRoom')}">${ic('door', 'flip')}</button><h1>${gameName(r.game, 'room')}</h1><button class="round" data-act="chat" aria-label="${t('chat')}">${ic('chat')}${G.unread ? `<em>${num(G.unread)}</em>` : ''}</button></header><div class="body">
    <section class="panel mid ticket"><span>${t('roomCode')}</span><strong>${code(r.code)}</strong><div class="duo"><a class="btn green" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(shareText())}">${ic('wa')}${t('whatsapp')}</a>${btn('copy', ic('copy') + t('copy'), 'blue')}${navigator.share ? btn('share', ic('share') + t('share'), 'blue') : ''}${btn('inviteList', ic('people') + t('invite'), 'red')}</div></section>
    ${btn('voice', ic(V.inVoice() ? 'mic' : 'micoff') + t(V.inVoice() ? 'micClose' : 'micOpen'), V.inVoice() ? 'green' : 'blue')}
    <ul class="seats c${r.cap}">${r.seats.map(seat).join('')}</ul>
    ${own ? `<p class="center">${r.fullAt ? `<span data-left="${r.fullAt}" data-tpl="autoStart"></span>` : n < 2 ? t('waitPlayers') : r.stake && r.seats.some(s => s && s.uid !== r.owner && !r.agreed.includes(s.uid)) ? t('waitAgree') : ''}</p>${btn('start', t('start'), 'gold big', n < (r.game === 'konkan' && !r.stake ? 1 : r.game === 'konkan' ? 4 : 2) ? 'disabled' : '')}` : `<p class="callout center">${r.fullAt ? `<span data-left="${r.fullAt}" data-tpl="autoStart"></span>` : t('waitOwner')}</p>`}
    ${own ? `<section class="panel">${field(t('stake'), stakeChips(r.stake, 'stake'), r.stake ? t('pot', num(r.stake * n)) : '')}</section>` : r.stake ? `<section class="panel mid"><p class="won">${coin}${num(r.stake)}</p><p>${t('pot', num(r.stake * n))}</p>${r.agreed.includes(G.me.uid) ? `<p class="note">${t('agreed')}</p>` : btn('agree', t('agree', num(r.stake)), 'green big')}</section>` : ''}
    <section class="panel"><h2>${t('options')}</h2>${r.game === 'dama' ? (own ? field(t('timer'), chips('timer', [0, 20, 30, 45, 60].map(n => [n, n ? t('sec', num(n)) : t('noTimer')]), r.opts.timer)) : `<p>${t('timer')}: <b>${r.opts.timer ? t('sec', num(r.opts.timer)) : t('noTimer')}</b></p>`) : r.game === 'konkan' ? (own ? konkanFields(r.opts, 'opt') : `<dl class="facts"><div><dt>${t('kRounds')}</dt><dd>${num(r.opts.rounds)}</dd></div><div><dt>${t('timer')}</dt><dd>${r.opts.timer ? t('sec', num(r.opts.timer)) : t('noTimer')}</dd></div></dl>`) + `<p class="note">${t('kFill')}</p>` : `${own ? field(t('players'), chips('cap', [2, 3, 4].map(k => [k, num(k), k < n]), r.cap, 'cap')) : ''}${optionFields(r.opts, { cap: r.cap, locked: !own })}`}</section></div></main>`;
}
const roomLink = () => `${location.origin}/r/${G.room.code}`, shareText = () => `${t({ dama: 'shareDama', konkan: 'shareKonkan' }[G.room.game] || 'shareText', num(G.room.code))}\n${roomLink()}`;

// ---------- the table
function gameShell() {
  return `<main class="game" data-n="${G.room.g.n}"><div class="wall">${teahouse(false)}</div>
    <header class="gbar"><button class="round" data-act="leave" aria-label="${t('leaveGame')}">${ic('door', 'flip')}</button><button class="round" data-act="musicBox" aria-label="${t('music')}">${ic('music')}</button><div id="score"></div><button class="round" data-act="voice" id="vb" aria-label="${t('mic')}"></button><button class="round" data-act="chat" id="cb" aria-label="${t('chat')}">${ic('chat')}</button></header>
    <div class="table"><div id="others"></div><div class="wood"><canvas id="rug"></canvas><div id="chain" dir="ltr"></div><div id="pile"></div></div></div>
    <section class="mine"><div id="me"></div><div class="tray"><button class="round" id="ph" data-act="sayings" aria-label="${t('sayings')}">🗣️</button><div id="say"></div><div id="hand" dir="ltr"></div></div></section></main>`;
}
const seatPos = (i, n, you) => { const k = (i - you + n) % n; return n === 2 ? 'top' : n === 3 ? ['', 'right', 'left'][k] : ['', 'right', 'top', 'left'][k]; };
const sideOf = (g, p) => g.teams ? p % 2 : p;
const nameOf = i => { const s = G.room.seats[i]; return s.uid === G.me.uid ? t('you') : esc(s.name); };
const sideName = (g, s) => g.teams ? t('and', nameOf(s), nameOf(s + 2)) : nameOf(s);

// people
const status = s => s.left ? t('gone') : !s.on ? t('away') : '';
function plate(s, i) { const r = G.room, g = r.g; const p = i === r.you ? '' : seatPos(i, g.n, r.you), turn = g.phase === 'play' && g.turn === i;
    return `<div class="pl ${p || 'self'} ${turn ? 'turn' : ''} ${status(s) ? 'off' : ''} ${g.teams ? 'tm' + i % 2 : ''}" data-seat="${i}"><button class="bare" ${s.uid !== G.me.uid ? `data-act="seat" data-v="${i}"` : 'tabindex="-1"'}>${face(s, 'g', `${turn && r.deadline ? `<svg class="ring" viewBox="0 0 100 100" data-dead="${r.deadline}"><circle cx="50" cy="50" r="47" pathLength="100"/></svg>` : ''}${s.mic ? `<span class="mk">${ic('mic')}</span>` : ''}`)}</button><b class="pn">${nameOf(i)}</b><span class="pt">${num(g.scores[sideOf(g, i)])}</span>${status(s) ? `<small>${status(s)}</small>` : g.k === 'dama' ? `<span class="cnt">${i === g.white ? '⚪' : '🔴'}<b>${num([...g.board].filter(c => c.toLowerCase() === (i === g.white ? 'w' : 'b')).length)}</b></span>` : i === r.you ? '' : `<span class="cnt">${g.k === 'konkan' ? KT.back : back}<b>${num(g.counts[i])}</b></span>`}${g.k === 'konkan' && (g.out[i] || g.kk[i] || g.opened[i]) ? `<em class="kst ${g.out[i] ? 'o' : g.kk[i] ? 'k' : ''}">${g.out[i] ? t('kOut') : g.kk[i] ? t('konkan') : `${t('kDown')} ${num(g.opened[i])}`}</em>` : ''}<span class="bub"></span></div>`; }
function speak(i, what, cls) { const s = G.room?.seats[i]; if (!s || G.muted.has(s.uid)) return; bubble(s, t('p_' + what), cls); S.say(what, PHRASES.indexOf(what)); }
function drawGame() {
  const r = G.room, g = r.g;
  if (!$('.game') || $('.game').dataset.n != g.n || $('.damas') || $('.konk')) { app.innerHTML = gameShell(); G.half = null; G.seq = -1; G.sel = null; $('#chain').innerHTML = ''; paintRug(); }
  const fresh = g.seq !== G.seq, first = G.seq === -1, ev = g.ev;
  if (fresh) {
    G.sel = null;
    if (!first) {
      if (ev.k === 'play') { S.sfx('place'); if (ev.pts) bubble(r.seats[ev.p], '+' + num(ev.pts), 'pts'); if (navigator.vibrate && r.you !== ev.p) navigator.vibrate(12); }
      if (ev.k === 'draw') { S.sfx('place', 1.5); if (G.drew !== ev.p) speak(ev.p, 'nime'); } if (ev.k === 'deal') S.sfx('shuffle'); if (ev.k === 'pass') speak(ev.p, 'pas', 'pass'); G.drew = ev.k === 'draw' ? ev.p : null;
      if (g.phase === 'play' && g.turn === r.you && ev.p !== r.you) setTimeout(() => S.sfx('turn'), 250);
    }
    if (g.chain.length < 1) { $('#chain').innerHTML = ''; G.half = null; }
  }
  const order = g.n === 2 ? [1] : g.n === 3 ? [2, 1] : [3, 2, 1]; // left to right on the table
  $('#others').innerHTML = order.map(k => { const i = (r.you + k) % g.n; return plate(r.seats[i], i); }).join('');
  $('#me').innerHTML = plate(r.seats[r.you], r.you);
  for (const [k, b] of Object.entries(G.bubbles)) showBubble(k, b);
  $('#score').innerHTML = `<span class="rd">${t('round', num(g.round))}${g.target ? ` · ${num(g.target)}` : ''}${r.pot ? `<em>${coin}${num(r.pot)}</em>` : ''}</span>${g.scores.map((v, i) => `<span class="sc ${sideOf(g, r.you) === i ? 'me' : ''} tm${i}"><i>${g.teams ? t('team', num(i + 1)) : nameOf(i)}</i><b>${num(v)}</b></span>`).join('')}`;
  $('#vb').innerHTML = ic(V.inVoice() ? 'mic' : 'micoff'); $('#vb').classList.toggle('live', V.inVoice());
  chatBadge();
  $('#pile').innerHTML = g.stock ? Array.from({ length: g.stock }, (_, i) => `<i class="${g.canDraw && i === g.stock - 1 ? 'can' : ''}">${back}</i>`).join('') + `<b aria-label="${t('pile')}">${num(g.stock)}</b>` : '';
  drawHand(); drawChain(fresh && !first ? ev : null); drawResult(); G.seq = g.seq;
}
function inOrder(hand, order = G.order) { // the player's own arrangement; new tiles go to the end
  const at = x => { const i = (order || []).indexOf(x); return i < 0 ? 99 : i; };
  return hand.map((x, i) => [x, i]).sort((a, b) => at(a[0]) - at(b[0]) || a[1] - b[1]).map(x => x[0]);
}
function drawKonkan() {
  const r = G.room, g = r.g, ev = g.ev;
  if (!$('.konk')) { app.innerHTML = gameShell(); $('.game').classList.add('konk'); $('#chain').outerHTML = '<div id="ktable" dir="ltr"><div id="kc"></div><div id="ms"></div></div>'; $('#pile').remove(); G.seq = -1; G.ks = []; paintRug(); }
  const fresh = g.seq !== G.seq, first = G.seq === -1, deal = r.code + g.round + '-' + (g.result?.kind || '') + g.captain;
  if (g.phase === 'play' && (ev.k === 'deal' || first) && G.kdeal !== deal) { G.kdeal = deal; G.korder = KT.sorted(g.hand, g.jok); G.ks = []; }
  if (fresh && !first) {
    if (ev.k === 'deal') S.sfx('shuffle'); else if (ev.k === 'steal') S.sfx('notify', 1.3); else if (ev.k !== 'void') S.sfx('place', ev.k === 'draw' ? 1.5 : ev.k === 'lay' ? .8 : 1);
    if (ev.k === 'lay') bubble(r.seats[ev.p], num(ev.v), 'pts');
    if (g.phase === 'play' && g.turn === r.you && ev.p !== r.you) setTimeout(() => S.sfx('turn'), 250);
  }
  G.ks = G.ks.filter(x => g.hand.includes(x));
  $('#others').innerHTML = [3, 2, 1].map(k => { const i = (r.you + k) % 4; return plate(r.seats[i], i); }).join(''); $('#me').innerHTML = plate(r.seats[r.you], r.you);
  for (const [k, b] of Object.entries(G.bubbles)) showBubble(k, b);
  $('#score').innerHTML = `<span class="rd">${t('round', num(g.round))} / ${num(g.target)}${r.pot ? `<em>${coin}${num(r.pot)}</em>` : ''}</span>${g.scores.map((v, i) => `<span class="sc ${r.you % 2 === i ? 'me' : ''} tm${i}"><i>${t('team', num(i + 1))}</i><b>${num(v)}</b></span>`).join('')}`;
  $('#vb').innerHTML = ic(V.inVoice() ? 'mic' : 'micoff'); $('#vb').classList.toggle('live', V.inVoice()); chatBadge();
  $('#kc').innerHTML = KT.centre(g, r.you, t, num);
  G.seq = g.seq; konkanHand(); drawResult();
}
function konkanHand() { // the hand, the melds that light up, and the buttons
  if (G.drag?.on) return;
  const { g, you, seats } = G.room, mine = g.phase === 'play' && g.turn === you, h = $('#hand'), had = new Set([...h.children].map(x => x.dataset.t)), ms = $('#ms'), y = ms.scrollTop, n = ms.children.length;
  ms.innerHTML = KT.melds(g, G.ks) || `<p>${t('kEmpty')}</p>`; ms.scrollTop = ms.children.length > n ? ms.scrollHeight : y;
  h.innerHTML = inOrder(g.hand, G.korder).map((x, i) => `<button class="tl ${G.ks.includes(x) ? 'sel' : ''} ${had.has(String(x)) ? '' : 'new'} ${g.pend === x ? 'pend' : ''}" style="--i:${had.size ? 0 : i}" data-act="ktile" data-t="${x}" aria-pressed="${G.ks.includes(x)}">${KT.tile(x, g.jok)}</button>`).join('');
  const p = G.plan = KT.plan(g, you, G.ks); let s = '', b = '';
  if (mine) {
    if (g.out[you]) s = t('kOut');
    else if (g.stage === 'draw') { s = t(g.canTake ? 'kDrawTake' : 'kDrawOr'); }
    else {
      if (p.win && !G.ks.length) b += btn('kwin', t('kWinB'), 'gold sm');
      else if (p.lay) b += btn('klay', `${t(p.down ? 'kLayB' : 'kOpenB')}${p.down ? '' : ` ${num(p.v)}`}`, 'green sm', p.ok ? '' : 'disabled');
      if (G.ks.length === 1) b += btn('kdrop', t('kDropB'), 'red sm');
      if (g.pend !== null) b += btn('kback', t('kBack'), 'plain sm');
      if (!b) s = g.mustWin ? t('kMust') : t('kPick');
    }
  } else if (g.phase === 'play') s = t('turnOf', esc(seats[g.turn].name));
  $('#say').className = mine ? 'on' : '';
  $('#say').innerHTML = (g.phase === 'play' && !g.out[you] ? `<button class="ksort" data-act="ksort" aria-label="${t('kSort')}. ${t('kBest', num(p.best), num(g.need))}">${ic('swap')}${p.down || p.bound ? t('kSort') : `<bdi dir="ltr">${num(p.best)}/${num(g.need)}</bdi>`}</button>` : '') + (s ? `<span>${s}</span>` : '') + b;
}
const kgo = (what, o) => go('konkan', { what, ...o }), kask = (text, yes, act, no = '') => modal(`<h2>${t('kAsk')}</h2><p>${text}</p><div class="col">${btn(act, yes, 'gold big')}${no}${btn('closeModal', t('cancel'), 'plain big')}</div>`);
function drawDama() {
  const r = G.room, g = r.g, mine = g.phase === 'play' && g.turn === r.you;
  if (!$('.damas')) { app.innerHTML = gameShell(); $('.game').classList.add('damas'); $('#chain').outerHTML = '<div id="board" dir="ltr"></div>'; $('#pile').remove(); $('#hand').remove(); $('#board').addEventListener('click', e => { if (G.room?.g?.phase === 'play') { Board.tap(e); sayDama(); } }); Board.forget(); G.seq = -1; G.fit = true; }
  if (G.seq !== -1 && g.seq !== G.seq && mine) setTimeout(() => S.sfx('turn'), 420);
  G.seq = g.seq;
  $('#others').innerHTML = plate(r.seats[1 - r.you], 1 - r.you); $('#me').innerHTML = plate(r.seats[r.you], r.you);
  for (const [k, b] of Object.entries(G.bubbles)) showBubble(k, b);
  $('#score').innerHTML = `<span class="rd">${t('dama')}${r.pot ? `<em>${coin}${num(r.pot)}</em>` : ''}</span>`;
  $('#vb').innerHTML = ic(V.inVoice() ? 'mic' : 'micoff'); $('#vb').classList.toggle('live', V.inVoice()); chatBadge();
  if (G.fit) { G.fit = false; sayDama(); paintRug(); fitBoard(); }
  Board.draw($('#board'), g, { me: r.you, sound: k => S.sfx('place', k === 'take' ? .7 : 1.1), send: path => go('dama', { path }).then(ok => { if (!ok) Board.undo(); }) });
  sayDama(); endDama();
}
function sayDama() { const { g, seats, you } = G.room, mine = g.phase === 'play' && g.turn === you; $('#say').className = mine ? 'on' : ''; $('#say').innerHTML = g.phase !== 'play' ? '' : `<span>${!mine ? t('turnOf', esc(seats[g.turn].name)) : g.legal[0]?.caps.length ? t('mustTake') : `${t('yourTurn')} — ${t('moveMan')}`}</span>`; }
function fitBoard() { const el = $('#board'); if (!el) return; const b = el.parentElement, side = Math.floor(Math.min(b.clientWidth - 20, b.clientHeight - 34) / 8) * 8; el.style.width = el.style.height = side + 'px'; }
function endDama() {
  const r = G.room, g = r.g; if (g.phase === 'play') { if (G.modal === 'result') closeModal(); G.shown = null; return; }
  const key = 'dama' + g.seq + r.code, won = g.champion === r.you, tie = g.champion === null;
  if (G.shown !== key) { G.shown = key; G.resultAt = Date.now() + (g.result.kind === 'left' ? 300 : 1500); setTimeout(() => { if (G.shown === key && G.room?.g) { S.sfx(tie ? 'notify' : won ? 'win' : 'lose'); endDama(); if (won) confetti(); } }, G.resultAt - Date.now()); return; }
  if (Date.now() < G.resultAt - 30 || (G.modal && G.modal !== 'result')) return;
  modal(`<div class="end ${won ? 'yes' : ''}"><small>${t('over')}</small><h2>${t(tie ? 'draw_' : won ? 'youWin' : 'youLose')}</h2><div class="champ">${r.seats.map((s, i) => tie || i === g.champion ? face(s, 'xl', tie ? '' : `<span class="crown">${ic('crown')}</span>`) : '').join('')}</div>${g.result.kind === 'left' ? `<p class="note">${t('foeLeft')}</p>` : ''}${r.pay ? `<p class="won ${r.pay < 0 ? 'lost' : ''}">${coin}${r.pay < 0 ? t('lostCoins', num(-r.pay)) : t('gotCoins', num(r.pay))}</p>` : ''}${isOwner() || r.match ? btn('again', t('again'), 'gold big') : `<p class="note">${t('waitAgain')}</p>`}${btn('leaveNow', t('leaveRoom'), 'plain')}</div>`, 'result'); G.modal = 'result';
}
function drawHand() {
  if (G.drag?.on) { G.drag.stale = true; return; } // not under the finger; redrawn when it lets go
  const { g, you } = G.room, mine = g.phase === 'play' && g.turn === you, ok = new Set(g.legal.map(m => m.t));
  const h = $('#hand'), had = new Set([...h.children].map(x => x.dataset.t));
  h.innerHTML = inOrder(g.hand).map((x, i) => `<button class="tl ${mine ? ok.has(x) ? 'ok' : 'no' : ''} ${G.sel === x ? 'sel' : ''} ${had.has(x) ? '' : 'new'}" style="--i:${i}" data-act="tile" data-t="${x}" aria-label="${num(x[0])} ${num(x[1])}">${tile(+x[0], +x[1])}</button>`).join('');
  let s = '', a = '';
  if (g.phase === 'play') {
    if (!mine) s = t('turnOf', esc(G.room.seats[g.turn].name));
    else if (g.canDraw) s = t('noMoveTake');
    else if (g.mustPass) s = t('noMove'); else if (G.sel) s = t('where'); else s = g.must ? t('mustOpen') : `${t('yourTurn')} — ${t('choose')}`;
  }
  $('#say').className = mine ? 'on' : ''; $('#say').innerHTML = `<span>${s}</span>${a}`;
}
function drawChain(ev) {
  const el = $('#chain'), { g } = G.room, W = el.clientWidth, H = el.clientHeight;
  const place = (d, x, y, rot, k) => { d.style.width = k + 'px'; d.style.height = 2 * k + 'px'; d.style.setProperty('--r', rot + 'deg'); d.style.transform = `translate(${W / 2 + x * k - k / 2}px,${H / 2 + y * k - k}px) rotate(${rot}deg)`; };
  el.querySelectorAll('.ghost').forEach(x => x.remove());
  const max = Math.min(66, W / 7.5);
  if (!g.chain.length) { if (G.sel) { const d = document.createElement('button'); d.className = 'ghost'; d.dataset.act = 'drop'; d.dataset.s = 'R'; d.setAttribute('aria-label', t('where')); el.append(d); place(d, 0, 0, G.sel[0] === G.sel[1] ? 0 : -90, max); } return; }
  const L = fit(g.chain, g.origin, W, H, max, G.half); G.half = L.h;
  const { tiles, box, end } = L.s, k = L.k, ox = -(box.x0 + box.x1) / 2, oy = -(box.y0 + box.y1) / 2, seen = new Set();
  g.chain.forEach(([a, b], i) => {
    const id = a < b ? `${a}${b}` : `${b}${a}`; seen.add(id);
    let d = el.querySelector(`[data-id="${id}"]`);
    if (!d) { d = document.createElement('div'); d.className = 'dt'; d.dataset.id = id; d.innerHTML = `<div class="${ev?.k === 'play' ? 'drop' : ''}">${tile(a, b)}</div>`;
      if (ev?.k === 'play' && ev.t === id) { const pos = seatPos(ev.p, g.n, G.room.you); d.style.setProperty('--fx', { left: '-160px', right: '160px' }[pos] || '0px'); d.style.setProperty('--fy', pos === 'top' ? '-160px' : pos ? '0px' : '190px'); }
      el.append(d); }
    el.querySelectorAll('.last').forEach(x => i === 0 && x.classList.remove('last'));
    if (g.ev.k === 'play' && g.ev.t === id) d.classList.add('last');
    const p = tiles[i]; place(d, p.x + ox, p.y + oy, p.rot, k * .96);
    d.style.marginLeft = d.style.marginTop = '0';
    d.style.transform = `translate(${W / 2 + (p.x + ox) * k - k * .48}px,${H / 2 + (p.y + oy) * k - k * .96}px) rotate(${p.rot}deg)`;
  });
  el.querySelectorAll('.dt').forEach(d => seen.has(d.dataset.id) || d.remove());
  if (G.sel) for (const m of g.legal.filter(m => m.t === G.sel)) {
    const p = end(m.s, m.t[0] === m.t[1]), d = document.createElement('button');
    d.className = 'ghost'; d.dataset.act = 'drop'; d.dataset.s = m.s; d.setAttribute('aria-label', t('where')); el.append(d); place(d, p.x + ox, p.y + oy, p.rot, k);
  }
}
function drawResult() {
  const r = G.room, g = r.g;
  if (g.phase === 'play') { if (G.modal === 'result') closeModal(); G.shown = null; return; }
  const key = g.round + g.phase + r.code, res = g.result, over = g.phase === 'over', mySide = sideOf(g, r.you);
  if (G.shown !== key) { G.shown = key; const won = over ? g.champion === mySide : res.side === mySide; G.resultAt = Date.now() + (r.fresh ? 0 : 1300);
    setTimeout(() => { if (G.room?.g && G.shown === key) { S.sfx(won ? 'win' : over ? 'lose' : 'notify'); drawResult(); if (over && won) confetti(); } }, G.resultAt - Date.now()); return; }
  if (Date.now() < G.resultAt - 30 || (G.modal && G.modal !== 'result')) return;
  const rows = g.hands.map((h, i) => `<li class="${res.side === sideOf(g, i) ? 'win' : ''}">${face(r.seats[i], 's')}<b>${nameOf(i)}</b><span class="lefts" dir="ltr">${h.map(x => (g.k === 'konkan' ? KT.tile(x, g.jok) : tile(+x[0], +x[1]))).join('')}</span><em>${num(res.counts[i])}</em></li>`).join('');
  const ready = r.next.includes(G.me.uid);
  modal(over ? `<div class="end ${g.champion === mySide ? 'yes' : ''}"><small>${t('over')}</small><h2>${t(g.champion === mySide ? 'youWin' : 'youLose')}</h2><div class="champ">${r.seats.map((s, i) => sideOf(g, i) === g.champion ? face(s, 'xl', `<span class="crown">${ic('crown')}</span>`) : '').join('')}</div><p>${t('winner')}: <b>${sideName(g, g.champion)}</b></p>${res.kind === 'left' ? `<p class="note">${t('foeLeft')}</p>` : ''}${r.pay ? `<p class="won ${r.pay < 0 ? 'lost' : ''}">${coin}${r.pay < 0 ? t('lostCoins', num(-r.pay)) : t('gotCoins', num(r.pay))}</p>` : ''}
      <ul class="final">${g.scores.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).map(([v, i]) => `<li><b>${sideName(g, i)}</b><em>${num(v)}</em></li>`).join('')}</ul>${isOwner() || r.match ? btn('again', t('again'), 'gold big') : `<p class="note">${t('waitAgain')}</p>`}${btn('leaveNow', t('leaveRoom'), 'plain')}</div>`
    : `<div class="end"><small>${res.kind === 'block' ? t('blocked') : ['konkan', 'hand', 'void'].includes(res.kind) ? t('kWon_' + res.kind) : t('round', num(g.round))}</small><h2>${res.side === null ? t(res.kind === 'void' ? 'kVoid' : 'tie') : res.side === mySide && !g.teams ? t('roundYou') : t('roundWon', sideName(g, res.side))}</h2>${res.pts ? `<p class="plus">+${num(res.pts)} ${t('points')}</p>` : ''}<ul class="hands">${rows}</ul>${ready ? `<p class="note">${t('waitOthers')}</p>` : btn('next', t('cont'), 'gold big')}</div>`, 'result');
  G.modal = 'result';
}
function confetti() { const c = document.createElement('div'); c.className = 'confetti'; c.innerHTML = Array.from({ length: 70 }, (_, i) => `<i style="left:${Math.random() * 100}%;animation-delay:${Math.random() * .9}s;animation-duration:${2 + Math.random() * 1.600}s;background:${['#f0b02e', '#e0333f', '#29a36a', '#fff5e1', '#2f8de0'][i % 5]}"></i>`).join(''); document.body.append(c); setTimeout(() => c.remove(), 4800); }
function paintRug() { const c = $('#rug'); if (!c) return; const id = tableId(); c.parentElement.dataset.rug = id; const b = c.parentElement.getBoundingClientRect(); weave(c, b.width, b.height, RUGS.find(x => x.id === id) || RUGS[0], b.width < 600 ? 1.2 : b.height < 320 ? 1.3 : 2); }
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if ($('.damas')) { paintRug(); fitBoard(); } else if ($('.konk')) paintRug(); else if ($('.game')) { paintRug(); G.half = null; drawChain(); } }, 120); });

// speech bubbles over the players
function bubble(s, text, cls = '') { const k = s.uid || s.name; G.bubbles[k] = { text, cls, until: Date.now() + 3200 }; showBubble(k, G.bubbles[k]); setTimeout(() => { if (G.bubbles[k]?.until <= Date.now() + 20) { delete G.bubbles[k]; showBubble(k, null); } }, 3250); }
function showBubble(k, b) { if (!G.room?.g || !$('.game')) return; const i = G.room.seats.findIndex(s => (s.uid || s.name) === k), el = $(`[data-seat="${i}"] .bub`); if (el) { el.textContent = b?.text || ''; el.className = 'bub ' + (b ? 'show ' + b.cls : ''); } }

// ---------- chat
const QUICK = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6'], EMO = ['😂', '😍', '👏', '👍', '🔥', '😎', '😢', '😡', '🍵', '🎉'];
function chatBadge() { const b = $('#cb'); if (b) b.innerHTML = ic('chat') + (G.unread ? `<em>${num(G.unread)}</em>` : ''); }
function chatHtml() {
  return `${shut()}<h2>${t('chat')}</h2><div class="lines" id="lines">${linesHtml()}</div><div class="emo">${EMO.map(e => `<button data-act="say" data-v="${e}">${e}</button>`).join('')}</div><div class="quick">${QUICK.map(q => `<button data-act="say" data-v="${t(q)}">${t(q)}</button>`).join('')}</div><form data-form="chat" class="line"><input id="c-text" maxlength="200" autocomplete="off" placeholder="${t('type')}" aria-label="${t('type')}"><button class="btn gold" aria-label="${t('send')}">${ic('send', 'flip')}</button></form>`;
}
const linesHtml = () => (G.room.chat || []).filter(c => !G.muted.has(c.uid)).map(c => `<div class="ln ${c.uid === G.me.uid ? 'me' : ''}"><b>${esc(c.name)}</b><p dir="auto">${esc(c.text)}</p>${c.uid === G.me.uid ? '' : `<span><button data-act="mute" data-v="${c.uid}">${t('mute')}</button><button data-act="report" data-v="${c.id}">${t('report')}</button></span>`}</div>`).join('') || `<p class="empty">${t('noChat')}</p>`;
function drawLines() { const l = $('#lines'); if (l) { l.innerHTML = linesHtml(); l.scrollTop = l.scrollHeight; } }

// ---------- drawing
function render() {
  if (!G.me) { app.innerHTML = SCREENS.auth(); return; }
  const r = G.room;
  if (r?.state === 'play') return r.game === 'dama' ? drawDama() : r.game === 'konkan' ? drawKonkan() : drawGame();
  if (r) { app.innerHTML = lobby(); return; }
  const y = $('.body')?.scrollTop, same = app.dataset.s === G.screen; app.dataset.s = G.screen;
  app.innerHTML = SCREENS[G.screen](); if (same && y) $('.body').scrollTop = y;
  document.querySelectorAll('canvas[data-rug]').forEach(c => { const r = RUGS.find(x => x.id === c.dataset.rug); r.id === 'ala' ? weave(c, 400, 250, r, 1.3) : weave(c, 240, 150, r, r.paint ? 1.2 : 2.4); });
}
function open(s) { if (s === 'edit') { G.draft = { ...G.draft, ...G.me.avatar }; G.eName = undefined; G.newPhoto = null; } G.screen = s; history.pushState({ s }, ''); render(); scrollTo(0, 0); }
addEventListener('popstate', e => {
  if (layer.innerHTML && !['result', 'rec'].includes(G.modal)) { closeModal(); history.pushState({}, ''); return; }
  if (G.room) { history.pushState({}, ''); A.leave(); return; }
  G.screen = e.state?.s || 'menu'; if (G.me) render();
});
setInterval(() => { // countdowns
  const now = Date.now() + G.skew;
  document.querySelectorAll('[data-dead]').forEach(x => { const total = (G.room?.opts.timer || 30) * 1000, k = Math.max(0, Math.min(1, (x.dataset.dead - now) / total)); x.style.setProperty('--k', k * 100); x.classList.toggle('hot', k < .3); });
  document.querySelectorAll('[data-left]').forEach(x => { x.textContent = t(x.dataset.tpl, num(Math.max(0, Math.ceil((x.dataset.left - now) / 1000)))); });
}, 200);

// ---------- what the buttons do
async function shrink(file) { const b = await createImageBitmap(file), c = document.createElement('canvas'), n = Math.min(b.width, b.height); c.width = c.height = 200; c.getContext('2d').drawImage(b, (b.width - n) / 2, (b.height - n) / 2, n, n, 0, 0, 200, 200); let q = .85, u; do u = c.toDataURL('image/jpeg', q); while (u.length > 52000 && (q -= .12) > .2); return u; }
const val = v => v === 'true' ? true : v === 'false' ? false : /^\d+$/.test(v) ? +v : v;
async function enter(c) { if (G.room) { if (G.room.code === c) return softClose(); } const r = await go('join', { code: c }); if (r) softClose(); return r; }
function softClose() { if (G.modal !== 'rec') closeModal(); } // the recovery code stays until the player has saved it
const A = {
  home() { G.screen = G.screen === 'edit' ? 'profile' : ['admin', 'voices'].includes(G.screen) ? 'settings' : 'menu'; render(); }, open: d => open(d.v), closeModal,
  authTab(d) { keepAuth(); G.auth = d.v; render(); }, pick(d) { G.eName = $('#e-name')?.value ?? G.eName; keepAuth(); G.draft.k = d.v; render(); keepAuth(true); }, look(d) { G.eName = $('#e-name')?.value ?? G.eName; keepAuth(); G.draft[d.k] = d.k === 'g' ? d.v : +d.v; render(); keepAuth(true); },
  lang(d) { keepAuth(); setLang(d.v); mem.set('lang', d.v); render(); },
  opt(d) { const v = val(d.v); if (G.room) return go('opts', { opts: { [d.k]: v } }); G.opts[d.k] = v; mem.set('opts', G.opts); render(); },
  cap0(d) { G.cap = +d.v; render(); }, cap: d => go('cap', { cap: +d.v }), solo0(d) { G.solo[d.k] = val(d.v); mem.set('solo', G.solo); render(); }, span(d) { G.span = d.v; render(); },
  create: () => go('create', { cap: G.cap, opts: G.opts }), solo: () => go('solo', { ...G.solo, opts: G.opts }), damaSolo: () => go('solo', { game: 'dama', level: G.solo.level, opts: G.opts }), damaRoom: () => go('create', { game: 'dama', opts: G.opts }),
  konkanSolo: () => go('solo', { game: 'konkan', level: G.solo.level, opts: G.kopts }), konkanRoom: () => go('create', { game: 'konkan', opts: G.kopts }), kopt(d) { G.kopts[d.k] = val(d.v); mem.set('kopts', G.kopts); render(); },
  ktile(d) { const x = +d.t; G.ks = G.ks.includes(x) ? G.ks.filter(y => y !== x) : [...G.ks, x]; konkanHand(); },
  kdraw() { const { g, you } = G.room; if (g.turn !== you) return toast(errText('turn'), true); kgo('draw'); },
  ktake() { const { g, you } = G.room; if (g.turn !== you) return toast(errText('turn'), true); if (g.stage === 'act') return G.ks.length === 1 ? A.kdrop() : toast(errText('drawn'), true); if (!g.canTake) return toast(errText('take'), true); if (g.kk[(you + 3) % 4] && !g.kk[you] && g.took) return modal(`<h2>${t('kTakeB')}</h2><p>${t('kRisk')}</p><div class="col">${btn('ktakeGo', t('kTakeB'), 'red big')}${btn('closeModal', t('cancel'), 'plain big')}</div>`); kgo('take'); },
  ktakeGo() { closeModal(); kgo('take'); }, kback() { closeModal(); kgo('untake'); },
  ksort() { const { g, you } = G.room, a = KT.arranged(g); G.korder = a.order; G.ks = g.turn === you && g.stage === 'act' && !g.kk[you] && a.used.length < g.hand.length ? a.used : []; konkanHand(); },
  async klay() { const p = G.plan; if (!p?.lay) return; G.ks = []; await kgo('lay', { groups: p.lay }); },
  async kwin() { const w = G.plan?.win; if (!w) return; G.ks = []; if (await kgo('lay', { groups: w.groups })) kgo('drop', { tile: w.last }); },
  kdrop(d) { const { g, you } = G.room, id = G.ks[0]; if (id === undefined) return; if (g.pend !== null && !g.opened[you] && !d?.sure) return kask(t('kAskText'), t('kYes'), 'kdropGo', btn('kback', t('kBack'), 'green big')); G.ks = []; kgo('drop', { tile: id, sure: !!d?.sure }); },
  kdropGo() { closeModal(); A.kdrop({ sure: true }); },
  kmeld(d) { const { g, you } = G.room, id = G.ks[0], m = g.melds[d.v]; if (g.turn !== you) return toast(errText('turn'), true); if (g.stage !== 'act') return toast(errText('drawfirst'), true); if (G.ks.length !== 1) return toast(t('kPick'), true); const down = g.opened[you] || g.kk[you];
    if (down && KT.steal(m, id, g.jok)) { G.ks = []; return kgo('steal', { meld: +d.v, tile: id }); }
    if (!KT.add(m, id, g.jok)) return toast(errText('nofit'), true); const b = $(`.meld[data-v="${d.v}"]`)?.getBoundingClientRect(); G.kadd = { meld: +d.v, tile: id, end: b && G.px < b.left + b.width / 2 ? 'L' : 'H', sure: true };
    if (!down) return kask(t('kAskText'), t('kYes'), 'kaddGo'); A.kaddGo(); },
  kaddGo() { closeModal(); G.ks = []; kgo('add', G.kadd); },
  search(d) { if (d?.act === 'search') G.findGame = d.game || 'domino'; const f = G.findGame === 'dama' ? { ...G.find, cap: 2 } : G.findGame === 'konkan' ? { ...G.find, cap: 4 } : G.find; if (G.me.coins < f.stake) f.stake = G.find.stake = 0; modal(`${shut()}${G.findGame !== 'domino' ? `<h2>${t(G.findGame)}</h2>${G.findGame === 'konkan' ? `<p class="note">${t('kFour', num(3))}</p>` : ''}` : `<h2>${t('whichGame')}</h2><div class="sizes">${[['draw', 'adel', 'drawGame', 'red'], ['fives', 'azniv', 'fives', 'blue']].map(([m, who, name, c]) => `<button class="slab ${c}" data-act="findMode" data-v="${m}" aria-pressed="${f.mode === m}">${face({ avatar: { k: who } })}<span><b>${t(name)}</b><small>${t(who)}</small></span></button>`).join('')}</div><p class="note">${t(f.mode + 'D')}</p><b>${t('howMany')}</b><div class="sizes">${[2, 4].map(k => `<button class="slab ${k === 2 ? 'gold' : 'green'}" data-act="findCap" data-v="${k}" aria-pressed="${f.cap === k}"><span class="dots">${ic('person').repeat(k)}</span><b>${t('nPlayers', num(k))}</b></button>`).join('')}</div>`}
    <b>${t('stake')}</b>${stakeChips(f.stake, 'findStake')}<p class="note">${f.stake ? t('pot', num(f.stake * f.cap)) : `${t('myCoins')}: ${num(G.me.coins)}`}</p>${btn('searchFor', ic('globe') + t('find'), 'red big')}`, 'pick'); G.modal = 'size'; },
  findMode(d) { G.find.mode = d.v; mem.set('find', G.find); A.search(); }, findCap(d) { G.find.cap = +d.v; mem.set('find', G.find); A.search(); }, findStake(d) { G.find.stake = +d.v; mem.set('find', G.find); A.search(); },
  async searchFor() { closeModal(); await go('search', { ...G.find, game: G.findGame }); }, async searchSolo() { const to = { dama: 'damaSolo', konkan: 'konkanSolo' }[G.room?.game] || 'solo'; if (await go('leave')) open(to); },
  joinCode: d => enter(d.v), start: () => go('start'), kick: d => go('kick', { seat: +d.v }), addBot: () => { modal(`${shut()}<h2>${t('level')}</h2><div class="col">${['easy', 'medium', 'hard'].map((l, i) => btn('addBotGo', t(l), ['green', 'gold', 'red'][i] + ' big', `data-v="${l}"`)).join('')}</div>`); },
  addBotGo(d) { closeModal(); go('bot', { level: d.v }); },
  swap(d) { const n = G.room.cap, a = +d.v; go('swap', { a, b: (a + 1) % n }); },
  async copy() { try { await navigator.clipboard.writeText(roomLink()); toast(t('copied')); } catch { modal(`${shut()}<h2>${t('copy')}</h2><input readonly dir="ltr" value="${roomLink()}">`); $('.modal input').select(); } },
  share: () => navigator.share({ title: t('title'), text: shareText() }).catch(() => {}),
  shareSite: () => { window.open(`https://wa.me/?text=${encodeURIComponent(`${t('title')} — ${t('tagline')}\n${location.origin}`)}`, '_blank', 'noopener'); },
  inviteList() { modal(`${shut()}<h2>${t('invite')}</h2><ul class="list" id="inv"><li class="empty">${t('loading')}</li></ul>`); loadFriends(); },
  async invite(d, el) { if (await go('invite', { uid: d.v })) { el.disabled = true; toast(t('invited')); } },
  async copyId(d) { try { await navigator.clipboard.writeText(d.v); toast(t('copied')); } catch { toast(d.v); } },
  seat(d) { const s = G.room?.seats[d.v]; if (!s) return; modal(`${shut()}${face(s, 'l')}<h2>${t('throwAt', esc(s.name))}</h2><div class="things">${THINGS.map(k => `<button data-act="throwIt" data-k="${k}" data-v="${d.v}"><span>${LOOK[k]}</span>${t(k)}</button>`).join('')}</div>${s.uid ? btn('player', ic('people') + t('seeProfile'), 'plain', `data-v="${s.uid}"`) : ''}`); G.modal = 'seat'; },
  sayings() { modal(`${shut()}<h2>${t('sayings')}</h2><div class="sayings">${PHRASES.map(p => `<button data-act="sayIt" data-v="${p}">${t('p_' + p)}</button>`).join('')}</div>`); G.modal = 'sayings'; },
  sayIt(d) { closeModal(); go('phrase', { what: d.v }); },
  hearIt: d => S.say(d.v, PHRASES.indexOf(d.v)), async eraseIt(d) { if (await go('record', { what: d.v })) render(); },
  async recordIt(d) {
    if (G.recording) return A.recordEnd();
    try { await S.startRecording(); } catch { return toast(t('voiceNo'), true); }
    G.recording = d.v; render(); clearTimeout(G.recTimer); G.recTimer = setTimeout(A.recordEnd, 4000);
  },
  async recordEnd() { clearTimeout(G.recTimer); const what = G.recording; if (!what) return; G.recording = null; const sound = await S.stopRecording(); render(); if (!sound) return toast(t('tooQuiet'), true); if (await go('record', { what, d: sound })) { toast(t('saved')); setTimeout(() => A.hearIt({ v: what }), 250); } },
  throwIt(d) { closeModal(); go('throw', { to: +d.v, what: d.k }); },
  leave() { const g = G.room?.g; if (g && g.phase !== 'over' && G.room.state === 'play') modal(`<h2>${t('leaveGame')}</h2><p>${G.room.pot ? t('leaveStake', num(G.room.stake)) : t('leaveAsk')}</p><div class="duo">${btn('leaveNow', t('leaveGame'), 'red')}${btn('closeModal', t('cancel'), 'green')}</div>`); else A.leaveNow(); },
  leaveNow() { closeModal(); go('leave'); }, async again() { const r = G.room; if (!r?.match) return go('again'); const { cap, stake, game, opts: { mode } } = r; closeModal(); if (await go('leave')) go('search', { cap, stake, game, mode }); },
  stake: d => go('stake', { stake: +d.v }), agree: () => go('agree'), next: () => go('next'),
  tile(d, el) { const { g, you } = G.room; if (g.phase !== 'play') return; if (g.turn !== you) return toast(errText('turn'), true); const m = g.legal.filter(x => x.t === d.t); if (!m.length) { el.classList.add('shake'); return toast(errText('illegal'), true); }
    if (G.sel === d.t && m.length === 1) return A.drop({ s: m[0].s }); G.sel = G.sel === d.t ? null : d.t; drawHand(); drawChain(); },
  drop(d) { const x = G.sel; G.sel = null; document.querySelectorAll('.ghost').forEach(e => e.remove()); if (x) go('play', { tile: x, side: d.s }).then(r => { if (!r) drawGame(); }); },
  chat() { G.unread = 0; G.modal = 'chat'; modal(chatHtml(), 'chat'); drawLines(); if ($('.lobby')) render(); else chatBadge(); }, say(d) { go('chat', { text: d.v }).then(r => { if (r && G.modal === 'chat') { closeModal(); if (G.room?.g) drawResult(); } }); },
  mute(d) { G.muted.has(d.v) ? G.muted.delete(d.v) : G.muted.add(d.v); mem.set('muted', [...G.muted]); if ($('#lines')) drawLines(); else A.player(d); }, async report(d) { if (await go('report', { line: d.v })) toast(t('reported')); },
  async voice() {
    if (V.inVoice()) { V.leave(); await go('voice', { on: false }); return toast(t('voiceOff')); }
    if (G.micBusy) return; G.micBusy = true; // a second tap while the phone still asks
    try {
      try { await V.join(); } catch (e) { return toast(t({ NotFoundError: 'voiceNone', NotReadableError: 'voiceBusy', AbortError: 'voiceBusy', NotSupportedError: 'voiceOld' }[e.name] || (navigator.userAgent.includes('KurdishDominoApp') ? 'voiceApp' : 'voiceNo')), true); }
      if (!await go('voice', { on: true })) V.leave(); else if (V.inVoice()) toast(t('voiceOn'));
    } finally { G.micBusy = false; }
  },
  musicBox() { const s = S.snd; G.modal = 'music'; modal(`${shut()}<h2>${t('music')}</h2>${chips('music', [[true, t('on')], [false, t('off')]], s.music, 'snd')}<input type="range" min="0" max="1" step="0.05" value="${s.mvol}" data-range="mvol" aria-label="${t('volume')}">${chips('track', [['yt', t(S.snd.yt ? 'tr_yt' : 'tr_zak')], ['own', t('tr_own')], ['game', t('tr_game')]], s.track, 'track')}<input type="file" id="song" accept="audio/*" class="hide">${s.track === 'yt' ? `<form class="line" data-form="yt"><label class="grow">${t('ytPaste')}<input id="yt-url" dir="ltr" inputmode="url" autocomplete="off" required></label><button class="btn green">${t('ok')}</button></form><small>${t('ytNote')}</small>` : ''}<h2>${t('sounds')}</h2>${chips('sfx', [[true, t('on')], [false, t('off')]], s.sfx, 'snd')}<input type="range" min="0" max="1" step="0.05" value="${s.svol}" data-range="svol" aria-label="${t('volume')}">`); },
  snd(d) { S.set({ [d.k]: val(d.v) }); G.modal === 'music' ? A.musicBox() : render(); }, track(d) { if (d.v === 'own') return $('#song').click(); S.set({ track: d.v, music: true }); G.modal === 'music' ? A.musicBox() : render(); },
  shop(d) { const cost = TABLES[d.v], left = G.me.coins - cost; G.modal = 'shop';
    modal(`${shut()}<h2>${t(d.v)}</h2><canvas class="show" data-rug="${d.v}"></canvas><p>${t('buyQ', `<b>${num(cost)}</b>`)}</p><p class="note">${left < 0 ? t('needMore', num(-left)) : t('after', num(left))}</p>${btn('buy', `${coin} ${t('buy')}`, 'gold big', `data-v="${d.v}" ${left < 0 ? 'disabled' : ''}`)}`);
    const c = $('.modal canvas'); weave(c, c.clientWidth, c.clientWidth * .6, RUGS.find(x => x.id === d.v), 1.3); },
  async buy(d) { const r = await go('buy', { table: d.v }); if (!r) return; G.me = r; closeModal(); S.sfx('win'); confetti(); toast(t('bought')); A.rug(d); },
  rug(d) { G.rug = d.v; mem.set('rug', d.v); render(); },
  bell() { modal(`${shut()}<h2>${t('notif')}</h2><div class="list">${notesHtml() || `<p class="empty">${t('noNotif')}</p>`}</div>`); G.modal = 'bell'; },
  async answer(d) { await go('answer', { uid: d.v, yes: !!d.yes }); if ($('#fl')) loadFriends(); }, dismiss: d => go('dismiss', { note: d.v }), async unfriend(d) { await go('unfriend', { uid: d.v }); loadFriends(); },
  async addPlayer(d) { const r = await go('addfriend', { uid: d.v }); if (r) toast(t(r.ok ? 'nowFriends' : 'reqSent')); },
  async player(d) { const p = await go('profile', { uid: d.v }); if (!p) return; await loadFriends(); const known = G.friends?.list.some(f => f.uid === p.uid), me = p.uid === G.me.uid; modal(`${shut()}${profileHtml(p)}${me ? '' : `<div class="duo">${known ? '' : btn('addPlayer', t('addFriend'), 'green', `data-v="${p.uid}"`)}${btn('mute', t(G.muted.has(p.uid) ? 'unmute' : 'mute'), 'plain', `data-v="${p.uid}"`)}</div>`}`, 'prof'); G.modal = 'player'; },
  async install() { if (G.install) { G.install.prompt(); G.install = null; } else modal(`${shut()}<h2>${t('install')}</h2><p>${t(/iphone|ipad/i.test(navigator.userAgent) ? 'installIos' : 'installOther')}</p>`); },
  async ban(d) { await go('moderate', { uid: d.v, ban: d.on === '1' }); render(); }, async clearReport(d) { await go('moderate', { report: d.v }); render(); },
  async signout() { V.leave(); disconnect(); await api('logout', {}); G.me = G.room = null; G.auth = 'signin'; G.fName = ''; G.screen = 'menu'; render(); },
};
let keptPass = '';
function showRecovery(c) { mem.set('acct', 1); modal(`<h2>${t('recTitle')}</h2><strong class="rec">${code(c.replace(/(.{4})(?=.)/g, '$1 '))}</strong><p>${t('recText')}</p>${btn('closeModal', t('recDone'), 'gold big')}`); G.modal = 'rec'; }
function keepAuth(put) { const n = $('#f-name'), p = $('#f-pass'); if (put) { if (p) p.value = keptPass; return; } if (n) G.fName = n.value; if (p) keptPass = p.value; }
// Dragging a tile: along the hand to arrange it, onto the table to play it
const overWood = e => { const b = $('.wood')?.getBoundingClientRect(); return b && e.clientX > b.left && e.clientX < b.right && e.clientY > b.top && e.clientY < b.bottom; };
document.addEventListener('pointerdown', e => { G.px = e.clientX; const el = e.target.closest?.('#hand .tl'); if (!el || G.drag || e.button) return; G.drag = { el, id: e.pointerId, x: e.clientX, y: e.clientY }; });
document.addEventListener('pointermove', e => {
  const d = G.drag; if (!d || e.pointerId !== d.id) return;
  if (!d.on) {
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 9) return;
    if (!d.el.isConnected) { const again = $(`#hand [data-t="${d.el.dataset.t}"]`); if (!again) { G.drag = null; return; } d.el = again; }
    const { g, you } = G.room, id = d.el.dataset.t; if (g.k === 'konkan') { d.on = true; $('#ms').innerHTML = KT.melds(g, [+id]); } else { d.can = g.phase === 'play' && g.turn === you && g.legal.some(m => m.t === id); G.sel = d.can ? id : null; drawChain(); d.on = true; } d.el.classList.add('drag');
  }
  const { el } = d, h = el.parentElement, mid = b => [b.left + b.width / 2, b.top + b.height / 2];
  if (!h?.isConnected) { G.drag = null; return; }
  if (!overWood(e)) {
    let best = null, far = 1e9; for (const o of h.children) if (o !== el) { const [x, y] = mid(o.getBoundingClientRect()), q = Math.hypot(e.clientX - x, (e.clientY - y) * 1.5); if (q < far) { far = q; best = [o, x]; } }
    if (best && far < 90) { // the others move around it, so the finger never loses the tile
      const rest = [...h.children].filter(o => o !== el); rest.splice(rest.indexOf(best[0]) + (e.clientX > best[1] ? 1 : 0), 0, el);
      const i = rest.indexOf(el); if ([...h.children].indexOf(el) !== i) { rest.slice(0, i).forEach(o => h.insertBefore(o, el)); rest.slice(i + 1).forEach(o => h.append(o)); }
    }
  }
  el.style.transform = 'none'; const [x, y] = mid(el.getBoundingClientRect()); el.style.transform = `translate(${e.clientX - x}px,${e.clientY - y}px) scale(1.12)`;
});
function endDrag(e) {
  const d = G.drag; if (!d || e.pointerId !== d.id) return; G.drag = null; if (!d.on) return;
  if (G.room?.g?.k === 'konkan') { // onto a meld, onto the thrown tiles, or just to another place in the hand
    G.dragged = Date.now(); if (d.el.isConnected) G.korder = [...d.el.parentElement.children].map(x => +x.dataset.t);
    const under = e.type === 'pointerup' && overWood(e) ? document.elementsFromPoint(e.clientX, e.clientY) : [], m = under.find(x => x.classList.contains('meld')), pool = under.some(x => x.closest?.('.kpool'));
    if (!$('.konk')) return; if (m || pool) { G.ks = [+d.el.dataset.t]; G.px = e.clientX; } konkanHand();
    const { g, you } = G.room; if (m) A.kmeld({ v: m.dataset.v }); else if (pool) { if (g.turn === you && g.stage === 'act') A.kdrop(); else toast(errText(g.turn === you ? 'drawfirst' : 'turn'), true); } return;
  }
  G.dragged = Date.now(); if (d.el.isConnected) G.order = [...d.el.parentElement.children].map(x => x.dataset.t);
  const spots = d.can && e.type === 'pointerup' && overWood(e) && G.sel === d.el.dataset.t ? [...document.querySelectorAll('.ghost')].map(x => { const b = x.getBoundingClientRect(); return [x, Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2)]; }).sort((a, b) => a[1] - b[1]) : [];
  if (!G.room?.g || !$('.game')) return;
  if (spots.length) A.drop(spots[0][0].dataset); else G.sel = null;
  drawHand(); drawChain();
}
document.addEventListener('pointerup', endDrag); document.addEventListener('pointercancel', endDrag);
document.addEventListener('click', e => { if (Date.now() - (G.dragged || 0) < 250) { e.preventDefault(); return; } S.unlock(); V.unlock(); const el = e.target.closest('[data-act]'); if (el && !el.disabled) { A[el.dataset.act]?.(el.dataset, el); return; } if (e.target.classList.contains('shade') && !['result', 'rec'].includes(G.modal)) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && layer.innerHTML && !['result', 'rec'].includes(G.modal)) closeModal(); });
document.addEventListener('input', e => { const k = e.target.dataset.range; if (k) S.set({ [k]: +e.target.value }); });
document.addEventListener('change', async e => {
  const f = e.target.files?.[0]; if (!f) return;
  if (e.target.id === 'song') { await S.setOwn(f); G.modal === 'music' ? A.musicBox() : render(); }
  if (e.target.id === 'file') { G.eName = $('#e-name').value; try { G.newPhoto = await shrink(f); render(); } catch { toast(errText('photo'), true); } }
});
document.addEventListener('submit', async e => {
  e.preventDefault(); const k = e.target.dataset.form, b = $('button.btn', e.target);
  if (k === 'chat') { const i = $('#c-text'), text = i.value.trim(); if (text && await go('chat', { text })) i.value = ''; return; }
  b.disabled = true;
  try {
    if (k === 'auth') {
      keepAuth(); const body = { name: $('#f-name').value, pass: $('#f-pass')?.value, code: $('#f-code')?.value, avatar: G.draft };
      const r = await api({ signup: 'register', signin: 'login', reset: 'reset' }[G.auth], body);
      if (r.err) return toast(errText(r.err), true);
      keptPass = ''; G.me = r.me; G.screen = 'menu'; render(); connect();
      if (r.recovery) showRecovery(r.recovery);
    }
    if (k === 'yt') { const v = S.ytId($('#yt-url').value); if (!v) return toast(t('ytBad'), true); S.set({ yt: v, track: 'yt', music: true }); return A.musicBox(); }
    if (k === 'join') await enter($('#j-code').value);
    if (k === 'friend') { const r = await go('addfriend', { name: $('#fr-name').value }); if (r) { toast(t(r.ok ? 'nowFriends' : 'reqSent')); $('#fr-name').value = ''; loadFriends(); } }
    if (k === 'edit') { const a = G.draft; if (a.k === 'photo' && !G.newPhoto && !G.me.pv) return toast(t('upload'), true); const r = await go('edit', { name: $('#e-name').value, avatar: a, photo: G.newPhoto || undefined }); if (r) { G.me = r; G.screen = 'profile'; render(); } }
  } finally { b.disabled = false; }
});

// ---------- what the server tells us
// a table given as a present: it appears by itself, also in the middle of a game, without covering the tiles
async function surprise(id) { if (!TABLES[id] || !G.me?.owned?.includes(id) || !(await ask('surprised')).ok) return; G.rug = id; mem.set('rug', id); if (G.room?.g && $('#rug')) paintRug(); else if (!G.room && ['menu', 'tables'].includes(G.screen)) render(); S.sfx('win'); confetti(); toast(`🎁 ${t('surprise', t(id))}`); }
V.setMute(id => G.muted.has(id));
listen({
  state(ok) { const n = $('#net'); if (ok) { if (!n.hidden) toast(t('backOn')); n.hidden = true; } else { n.hidden = false; n.textContent = t('lost_'); } },
  hello(m) { S.setVoices(m.voices); G.me = m.me; if (m.surprise) setTimeout(surprise, 1200, m.surprise); mem.set('acct', 1); G.notes = m.notes; G.skew = m.now - Date.now(); if (G.wantRoom) { const c = G.wantRoom; G.wantRoom = null; history.replaceState({}, '', '/'); setTimeout(() => enter(c), 50); } if (!G.room && !['edit', 'join', 'friends'].includes(G.screen)) render(); if (V.inVoice()) ask('voice', { on: true });
    if (m.gift) { S.sfx('win'); if (G.room || layer.innerHTML) toast(`${t('giftT')}: ${t('gotCoins', num(m.gift))}`); else { modal(`<h2>${t('giftT')}</h2><p class="won">${coin}${t('gotCoins', num(m.gift))}</p><p>${t('giftText', num(m.gift))}</p>${btn('closeModal', t('giftOk'), 'gold big')}`); G.modal = 'gift'; } } },
  room({ room }) {
    const was = G.room; G.room = room;
    if (room) { G.skew = room.now - Date.now(); if (!was) { G.unread = 0; G.shown = null; if (['bell', 'player'].includes(G.modal)) closeModal(); } if (was?.g && !room.g) { G.shown = null; if (G.modal === 'result') closeModal(); } V.sync(G.me.uid, room.seats.filter(s => s?.mic).map(s => s.uid), room.seats.filter(s => s?.uid && !s.left && s.on).map(s => s.uid)); if (was && !V.inVoice()) { const talk = room.seats.find(s => s?.mic && !was.seats.find(x => x?.uid === s.uid)?.mic); if (talk) toast(t('micOn', talk.name)); } if (room.state === 'lobby' && (room.match ? room.fullAt && !was?.fullAt : !was)) S.sfx('notify'); }
    else { V.leave(); if (was) { G.screen = 'menu'; G.bubbles = {}; if (G.modal !== 'rec') closeModal(); } }
    if (was || room) render();
  },
  chat({ line }) { if (!G.room) return; if (!G.room.chat.some(c => c.id === line.id)) G.room.chat.push(line); if (G.muted.has(line.uid)) return; const s = G.room.seats.find(x => x?.uid === line.uid); if (s && G.room.g) bubble(s, line.text.slice(0, 60)); if (line.uid !== G.me.uid) S.sfx('notify', 1.3); if (G.modal === 'chat') drawLines(); else if (line.uid !== G.me.uid) { G.unread++; if ($('.lobby')) render(); else chatBadge(); } },
  notes(m) { G.notes = m.notes; if (m.fresh) { S.sfx('notify'); toast(`${m.fresh.from.name} — ${m.fresh.k === 'invite' ? t('invites', num(m.fresh.code)) : t('wants')}`); } if (G.modal === 'bell') A.bell(); if (!G.room && G.screen === 'menu') render(); const n = $('#notes'); if (n) n.innerHTML = notesHtml(); },
  friends(m) { if (m.accepted) { toast(t('accepted', m.accepted)); S.sfx('notify'); } if ($('#fl') || $('#inv')) loadFriends(); },
  me(m) { G.me = m.me; }, sig: V.signal, vox: V.vox,
  phrase({ from, what }) { speak(from, what); }, voices(m) { S.setVoices(m.voices); if (G.screen === 'voices' && !G.recording) render(); },
  throw({ from, to, what }) { const at = i => $(`.pl[data-seat="${i}"] .face`), a = at(from), b = at(to); if (!a || !b || G.muted.has(G.room?.seats[from]?.uid)) return; S.sfx('place', 1.6); fly(what, a, b, () => S.sfx(['rose', 'kiss', 'tea', 'clap'].includes(what) ? 'notify' : 'place', ['rose', 'kiss', 'tea', 'clap'].includes(what) ? 1.2 : .55)); }, kicked() { toast(t('kicked'), true); },
  signedout() { V.leave(); G.me = G.room = null; G.auth = 'signin'; closeModal(); render(); },
});
addEventListener('beforeinstallprompt', e => { e.preventDefault(); G.install = e; });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

// ---------- start
setLang(mem.get('lang', 'ckb'));
G.wantRoom = location.pathname.match(/^\/r\/(\d{6})$/)?.[1] || null;
const query = new URLSearchParams(location.search);
history.replaceState({ s: 'menu' }, '', location.pathname);
app.innerHTML = `<div class="boot"><h1 class="logo">${t('title')}</h1></div>`;
api('me').then(me => { G.google = !!me?.google; if (query.get('g')) toast(errText(query.get('g')), true); if (me?.uid) { G.me = me; if (query.get('new')) open('edit'); else render(); connect(); } else if (me?.err) { $('.boot').insertAdjacentHTML('beforeend', `<p>${errText('offline')}</p>`); setTimeout(() => location.reload(), 4000); } else { if (mem.get('acct', 0)) G.auth = 'signin'; render(); } });
