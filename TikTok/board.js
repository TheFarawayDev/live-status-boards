// Reads api/board.json, draws the board, then keeps checking for changes.
const LOCAL = 'api/board.json';
const REPO = 'https://api.github.com/repos/TheFarawayDev/live-status-boards/contents/TikTok/api/board.json?ref=main';
const $ = s => document.querySelector(s);
const el = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [a, v] of Object.entries(p)) if (v != null) a in e ? e[a] = v : e.setAttribute(a, v); e.append(...k.flat().filter(x => x != null && x !== false)); return e; };
const svg = id => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); s.setAttribute('aria-hidden', 'true'); if (id[0] === 'i') s.setAttribute('class', 'ic'); u.setAttribute('href', '#' + id); s.append(u); return s; };
const VIEWS = {
  home: { nav: 'Overview', title: 'Release board', sub: "What's being made and what's next" },
  friends: { nav: 'Friends', title: 'Friends preview', sub: 'On TikTok for friends only, before going public' },
  ready: { nav: 'Waiting', title: 'Waiting to post', sub: 'Finished edits that are not public yet' },
  posted: { nav: 'Posted', title: 'Posted', sub: 'Out now on TikTok' },
  queued: { nav: 'Requests', title: 'Requests', sub: 'Asked for in the comments, most asked for first. Not every request gets made' },
};
const KIND = { tank: 'Tanks and armor', car: 'Cars and SUVs', truck: 'Trucks', bike: 'Bikes', aircraft: 'Aircraft', helicopter: 'Helicopters', machine: 'Machines', nature: 'Nature' };
const STAGE = { planned: 'Planned', building: 'Building', rendering: 'Rendering', checking: 'Checking', done: 'Done' };
let B, ok = true, hits = new Set(), pushed = false, S = read();

// ---- address bar: every view, search and video has its own link
function read() { const p = new URLSearchParams(location.search), g = k => p.get(k) || ''; return { view: VIEWS[g('view')] ? g('view') : 'home', q: g('q'), kind: g('kind'), style: g('style'), sort: g('sort'), v: g('v'), dev: p.has('dev') || location.hash === '#dev' }; }
function link(s = S) { const p = new URLSearchParams(); for (const k of ['view', 'q', 'kind', 'style', 'sort', 'v']) if (s[k] && s[k] !== 'home') p.set(k, s[k]); if (s.dev) p.set('dev', 1); return location.pathname + (p.size ? '?' + p : ''); }
const go = (c, push) => { S = { ...S, ...c }; history[push ? 'pushState' : 'replaceState'](null, '', link()); draw(); };
const openView = (view, c = {}) => { pushed = false; go({ q: '', kind: '', style: '', sort: '', v: '', ...c, view }, true); scrollTo(0, 0); };
addEventListener('popstate', () => { S = read(); pushed = false; draw(); });

// ---- followed videos, kept on this device
const FK = 'board-follow'; let follow = {}; try { follow = JSON.parse(localStorage.getItem(FK)) || {}; } catch {}
const keep = () => { try { localStorage.setItem(FK, JSON.stringify(follow)); } catch {} };

const day = s => new Date(s.length === 10 ? s + 'T12:00' : s).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const when = s => new Date(s).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const ago = s => { const m = Math.max(0, Math.round((Date.now() - new Date(s)) / 6e4)); return m < 1 ? 'Just updated' : m < 60 ? `Updated ${m} min ago` : m < 1440 ? `Updated ${Math.round(m / 60)} hr ago` : `Updated ${day(s)}`; };
const due = i => { if (!i.release) return ''; const d = new Date(i.release.date + 'T23:59'), n = Math.ceil((d - Date.now()) / 864e5) - 1; return n < 0 ? `Was due ${day(i.release.date)}` : n === 0 ? 'Due today' : n === 1 ? 'By tomorrow' : `By ${day(i.release.date)}`; };
const caption = i => [i.description, i.tags.join(' ')].filter(Boolean).join(' ');
const views = i => { const m = /([\d.,]+)\s*([KM]?)/i.exec(i.views || ''); return m ? parseFloat(m[1].replace(/,/g, '')) * ({ K: 1e3, M: 1e6 }[m[2].toUpperCase()] || 1) : -1; };
const hay = i => [i.title, i.style, i.kind, KIND[i.kind], B.statuses[i.status], ...i.requestedBy, ...i.tags, i.description].join(' ').toLowerCase();
const match = q => { const w = q.toLowerCase().split(/\s+/).filter(Boolean); return i => { const h = hay(i); return w.every(x => h.includes(x)); }; };
const by = s => B.items.filter(i => i.status === s);
const byDate = (a, b) => (a.release?.date || '9').localeCompare(b.release?.date || '9');
const SORT = { new: (a, b) => b.updated.localeCompare(a.updated), az: (a, b) => a.title.localeCompare(b.title, 'en', { numeric: true }), views: (a, b) => views(b) - views(a) };

// ---- pieces
const pic = i => el('span', { className: 'pic' }, i.cover ? el('img', { src: i.cover, alt: '', loading: 'lazy', decoding: 'async' }) : svg('k-' + (KIND[i.kind] ? i.kind : 'car')));
const show = i => { pushed = true; go({ v: i.id }, true); };
const btn = (i, c, ...k) => el('button', { type: 'button', className: c + (hits.has(i.id) ? ' hit' : ''), 'data-id': i.id, 'aria-haspopup': 'dialog', onclick: () => show(i) }, ...k);
const step = i => Math.max(0, B.stages.indexOf(i.stage));
const steps = i => { const n = step(i), g = el('span', { className: 'steps', 'aria-hidden': 'true' }, B.stages.map((_, k) => el('i', { className: k <= n ? 'on' : '' })), el('u')); g.style.setProperty('--at', (n + 1) * 20 + '%'); return g; };
const doing = i => i.progress != null ? `${STAGE[i.stage] || 'Started'}, ${i.progress}%` : STAGE[i.stage] || 'Started';
const who = i => i.style + (i.requestedBy.length ? ` for ${i.requestedBy.join(', ')}` : '');
const lane = i => el('li', {}, btn(i, 'lane', el('span', { className: 'l1' }, el('h3', { textContent: i.title }), el('span', { className: 'st', textContent: doing(i) })), el('small', { textContent: who(i) }), steps(i)));
const row = (i, tag) => el('li', {}, btn(i, 'row', pic(i), el('span', {}, el('h3', { textContent: i.title }), el('small', { textContent: who(i) })),
  el('span', { className: 'end' }, i.release && i.status !== 'posted' ? el('span', { className: 'due', textContent: due(i) }) : tag ? el('span', { textContent: B.statuses[i.status] }) : i.views ? el('span', { textContent: i.views }) : null, follow[i.id] ? svg('i-star') : null)));
const tile = i => el('li', {}, btn(i, 'tile', pic(i), el('h3', { textContent: i.title }), el('small', { textContent: i.views ? `${i.views} views` : i.style })));
const rows = (a, tag) => el('ul', { className: 'rows' + (a.length > 1 && !tag ? ' two' : '') }, a.map(i => row(i, tag)));
const grid = a => el('ul', { className: 'grid' }, a.map(tile));
const panel = a => el('ul', { className: 'panel' }, a.map(lane));
const sec = (t, body, more) => el('section', {}, el('div', { className: 'head' }, el('h2', { textContent: t }), more ? el('button', { type: 'button', textContent: more[0], onclick: more[1] }) : null), body);
const empty = (t, d, b) => el('div', { className: 'empty' }, el('b', { textContent: t }), d, b ? el('div', {}, el('button', { type: 'button', className: 'btn', textContent: b[0], onclick: b[1] })) : null);
const changes = a => el('ol', { className: 'log panel' }, a.map(l => el('li', {}, el('time', { textContent: when(l.at) }), el('button', { type: 'button', textContent: l.i.title, onclick: () => show(l.i) }), el('span', { textContent: /^(Moved|Added)/.test(l.text) ? `${l.i.style} ${l.text[0].toLowerCase()}${l.text.slice(1)}` : `${l.i.style}: ${l.text}` }))));
const allLog = f => B.items.flatMap(i => i.log.filter(l => f(l.text)).map(l => ({ ...l, i }))).sort((a, b) => b.at.localeCompare(a.at));

// ---- views
function home() {
  const w = by('working'), next = B.items.filter(i => i.release && i.status !== 'posted').sort(byDate), fr = by('friends'), po = by('posted'), fo = B.items.filter(i => follow[i.id]), mv = allLog(t => /^(Moved to|Added)/.test(t)).slice(0, 4);
  const L = el('div'), R = el('div');
  L.append(sec('In the editor now', w.length ? panel(w) : empty('Nothing in the editor', 'New edits show up here as soon as work starts.')));
  if (fr.length) L.append(sec('Friends are previewing', rows(fr.slice(0, 4)), fr.length > 4 && [`All ${fr.length}`, () => openView('friends')]));
  if (next.length) R.append(sec('Next with a date', rows(next)));
  if (fo.length) R.append(sec('Following', rows(fo, true)));
  if (mv.length) R.append(sec('Latest moves', changes(mv)));
  const out = [el('div', { className: 'cols' }, L, R)];
  if (innerWidth < 980 && next.length) { L.prepend(R.firstChild); }
  if (po.length) out.push(sec('Out now', grid(po.slice(0, innerWidth < 640 ? 6 : 7)), [`All ${po.length}`, () => openView('posted')]));
  return out;
}
function dev() {
  const li = t => el('li', {}, t), gap = (n, f, s) => { const a = B.items.filter(i => s.includes(i.status) && f(i)); return el('details', {}, el('summary', { textContent: `${n}: ${a.length}` }), el('ul', {}, a.map(i => li(el('button', { type: 'button', textContent: `${i.title}, ${i.style.toLowerCase()}`, onclick: () => show(i) }))))); };
  const chk = B.items.filter(i => i.check), lg = allLog(() => true).slice(0, 5);
  return sec('Dev', el('div', { className: 'log panel devp' }, el('p', { textContent: `${B.items.length} videos. Board changed ${when(B.updated)}. TikTok checked ${when(B.checkedTikTok)}.` }),
    gap('No description', i => !i.description, ['friends', 'ready']), gap('No release date', i => !i.release, ['working', 'friends', 'ready']), gap('No file name', i => !i.file, ['working', 'friends', 'ready']), gap('No cover', i => !i.cover, ['posted']), gap('No TikTok link', i => !i.url, ['posted']),
    chk.length ? el('ul', {}, chk.map(i => li(`${i.title}: ${i.check}`))) : null, el('h3', { textContent: 'Change log', style: 'margin-top:16px' }), changes(lg)));
}
function list() {
  const s = S.view, base = by(s).filter(match(S.q)), a = base.filter(i => (!S.kind || i.kind === S.kind) && (!S.style || i.style === S.style)), other = S.q ? B.items.filter(match(S.q)).length - base.length : 0;
  s === 'ready' && !S.sort ? a.sort(byDate) : S.sort && a.sort(SORT[S.sort]);
  const all = other > 0 ? [`Show ${other} in other lists`, () => go({ view: 'home', kind: '', style: '', sort: '' }, true)] : null;
  if (!a.length) return [S.q || S.kind || S.style ? empty('No match here', 'Try a shorter word or clear the filters.', all || ['Clear filters', () => go({ q: '', kind: '', style: '' })]) : empty({ friends: 'No previews right now', ready: 'Nothing waiting to post', posted: 'Nothing posted yet', queued: 'No open requests' }[s], 'This page updates by itself when that changes.')];
  return [el('div', { style: 'margin-top:8px' }, s === 'posted' ? grid(a) : rows(a)), all ? el('p', { style: 'margin-top:20px' }, el('button', { type: 'button', className: 'btn', textContent: all[0], onclick: all[1] })) : null];
}
function results() {
  const a = B.items.filter(match(S.q)); if (!a.length) return [empty(`Nothing for "${S.q}"`, 'Try a shorter word, a brand or an @name.', ['Clear search', () => go({ q: '' })])];
  return ['working', 'friends', 'ready', 'posted', 'queued'].map(s => [s, a.filter(i => i.status === s)]).filter(x => x[1].length).map(([s, x]) => sec(`${B.statuses[s]} ${x.length}`, s === 'working' ? panel(x) : rows(s === 'ready' ? x.sort(byDate) : x)));
}

function selects() {
  const home = S.view === 'home'; $('#filters').hidden = home; if (home) return;
  const a = by(S.view), fill = (id, label, vals, name) => { const e = $(id), n = v => a.filter(i => i[id.slice(1)] === v).length; e.replaceChildren(el('option', { value: '', textContent: label }), ...vals.map(v => el('option', { value: v, textContent: `${name(v)} (${n(v)})` }))); e.value = S[id.slice(1)]; if (!e.value) S[id.slice(1)] = e.value = ''; e.classList.toggle('on', !!e.value); };
  fill('#kind', 'Vehicle', Object.keys(KIND).filter(k => a.some(i => i.kind === k)), k => KIND[k]);
  fill('#style', 'Style', [...new Set(a.map(i => i.style))].sort(), v => v);
  $('#sort').value = S.sort; $('#sort').classList.toggle('on', !!S.sort); $('#sort').options[3].hidden = S.view !== 'posted';
}
function draw() {
  if (!B) return;
  const V = VIEWS[S.view], y = scrollY, f = document.activeElement?.dataset?.id;
  $('#nav').replaceChildren(...Object.entries(VIEWS).map(([k, v]) => { const n = k === 'home' ? '' : by(k).length, b = el('button', { type: 'button', onclick: () => openView(k) }, svg('i-' + k), el('b', { textContent: v.nav }), n !== '' ? el('small', { textContent: n }) : null); if (k === S.view) b.setAttribute('aria-current', 'page'); return b; }));
  const found = S.q && S.view === 'home'; $('#title').textContent = found ? 'Search results' : V.title; $('#sub').textContent = found ? '' : V.sub; $('#sub').hidden = !!found;
  document.title = (S.view === 'home' ? '' : V.title + ', ') + '@_realdev release board';
  if (document.activeElement !== $('#q')) $('#q').value = S.q; $('#clear').hidden = !S.q;
  $('#dev').setAttribute('aria-pressed', S.dev); selects();
  $('#view').replaceChildren(...[S.dev && S.view === 'home' && !found ? dev() : null, ...(found ? results() : S.view === 'home' ? home() : list())].filter(Boolean));
  if (f) $(`#view [data-id="${f}"]`)?.focus({ preventScroll: true });
  scrollTo(0, y); sheet(); stamp();
}

// ---- details
let shown = '';
function sheet() {
  const d = $('#sheet'), i = S.v && B.items.find(x => x.id === S.v);
  if (!i) { if (d.open) d.close(); shown = ''; if (S.v) { S.v = ''; history.replaceState(null, '', link()); } return; }
  const key = JSON.stringify([i, S.dev, !!follow[i.id]]); if (key === shown && d.open) return;
  const top = d.open && shown.includes(`"id":"${i.id}"`) ? $('.s-main')?.scrollTop || 0 : 0; shown = key;
  const facts = [];
  if (i.requestedBy.length) facts.push(['Requested by', i.requestedBy.join(', ')]);
  if (!['posted', 'queued'].includes(i.status)) facts.push(['Release', i.release ? (i.release.label || due(i)) : 'No date set']);
  if (i.views) facts.push(['Views', `${i.views} as of ${day(B.checkedTikTok)}`]);
  if (i.note) facts.push(['Note', i.note]);
  const dl = f => el('dl', { className: 'facts' }, f.flatMap(([a, b]) => [el('dt', { textContent: a }), el('dd', { textContent: b })]));
  const none = { queued: 'Not started yet', posted: 'Read the description on TikTok' }[i.status] || 'The description comes with the finished video';
  const flash = (b, t) => { const o = b.lastChild.textContent; b.lastChild.textContent = t; setTimeout(() => b.lastChild.textContent = o, 1600); };
  const url = new URL(link({ view: '', v: i.id }), location.href).href;
  const top_ = el('div', { className: 's-top' }, el('div', {}, el('h2', { id: 's-title', tabIndex: -1, autofocus: true, textContent: i.title }), el('p', { textContent: `${i.style}, ${B.statuses[i.status].toLowerCase()}` })), el('button', { type: 'button', 'aria-label': 'Close', onclick: shut }, svg('i-x')));
  $('#s-body').replaceChildren(top_, el('div', { className: 's-main' },
    i.cover ? el('img', { className: 's-cover', src: i.cover, alt: '' }) : null,
    i.status === 'working' ? el('div', { className: 's-stage' }, el('p', {}, el('b', { textContent: doing(i) }), ` (step ${step(i) + 1} of ${B.stages.length})`), steps(i)) : null,
    el('div', {}, el('h3', { textContent: 'Description' }), el('p', { className: 'desc', textContent: i.description || none }), i.tags.length ? el('ul', { className: 'tags' }, i.tags.map(t => el('li', {}, el('button', { type: 'button', textContent: t, onclick: () => { pushed = false; go({ view: 'home', q: t, v: '', kind: '', style: '' }, true); scrollTo(0, 0); } })))) : null),
    facts.length ? dl(facts) : null,
    S.dev ? el('div', { className: 'devbox' }, dl([['ID', i.id], ['File', i.file || 'Not recorded'], ['Changed', when(i.updated)], ...(i.check ? [['To check', i.check]] : []), ...i.log.slice(-8).reverse().map(l => [when(l.at), l.text])])) : null),
  el('div', { className: 's-acts' },
    i.url ? el('a', { className: 'btn main', href: i.url, rel: 'noopener', textContent: 'Watch' }) : i.status === 'posted' ? el('a', { className: 'btn main', href: B.profile, rel: 'noopener', textContent: 'TikTok' }) : null,
    i.description ? el('button', { type: 'button', className: 'btn' + (i.status === 'posted' ? '' : ' main'), onclick: async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(caption(i)); flash(b, 'Copied'); } catch { getSelection().selectAllChildren($('.desc')); flash(b, 'Selected'); } } }, el('span', { textContent: 'Copy text' })) : null,
    i.status !== 'posted' ? el('button', { type: 'button', className: 'btn' + (follow[i.id] ? ' on' : ''), 'aria-pressed': String(!!follow[i.id]), onclick: () => { follow[i.id] ? delete follow[i.id] : follow[i.id] = i.status; keep(); draw(); } }, svg('i-star'), el('span', { textContent: follow[i.id] ? 'Following' : 'Follow' })) : null,
    el('button', { type: 'button', className: 'btn', onclick: async e => { const b = e.currentTarget; try { if (navigator.share) await navigator.share({ title: `${i.title}, ${i.style}`, url }); else { await navigator.clipboard.writeText(url); flash(b, 'Link copied'); } } catch {} } }, el('span', { textContent: 'Share' }))));
  drag(top_, d); if (!d.open) d.showModal(); $('.s-main').scrollTop = top;
}
const shut = () => { if (pushed) { pushed = false; history.back(); } else go({ v: '' }); };
function drag(h, d) { let y0 = null, dy = 0; h.onpointerdown = e => { if (innerWidth >= 860 || e.target.closest('button')) return; y0 = e.clientY; dy = 0; h.setPointerCapture(e.pointerId); }; h.onpointermove = e => { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); d.style.transform = `translateY(${dy}px)`; }; h.onpointerup = h.onpointercancel = () => { if (y0 === null) return; y0 = null; d.style.transform = ''; if (dy > 90) shut(); }; }
$('#sheet').addEventListener('cancel', e => { e.preventDefault(); shut(); });
$('#sheet').addEventListener('click', e => { if (e.target === e.currentTarget) shut(); });

// ---- live data
const stamp = () => { $('#live').classList.toggle('off', !ok); $('#ago').textContent = B ? ok ? ago(B.updated) : 'Offline' : ok ? 'Loading' : 'Offline'; if (!B && !ok) $('#view').replaceChildren(empty("The board didn't load", 'Check your connection, then try again.', ['Try again', () => site()])); };
const tell = t => { $('#news').textContent = t; clearTimeout(tell.t); tell.t = setTimeout(() => $('#news').textContent = '', 15000); };
function take(n) {
  if (!n?.items || (B && !(new Date(n.updated) > new Date(B.updated)))) return;
  const old = B && new Map(B.items.map(i => [i.id, i])), say = i => `${i.title} moved to ${n.statuses[i.status]}`; let mv = [];
  if (old) { const ch = n.items.filter(i => JSON.stringify(i) !== JSON.stringify(old.get(i.id))); hits = new Set(ch.map(i => i.id)); mv = ch.filter(i => old.get(i.id)?.status !== i.status); setTimeout(() => hits.clear(), 2500); }
  else mv = n.items.filter(i => follow[i.id] && follow[i.id] !== i.status);
  for (const i of n.items) if (follow[i.id]) follow[i.id] = i.status; keep();
  B = n; draw(); if (mv.length) tell(mv.length > 2 ? `${mv.length} videos just moved` : mv.map(say).join('. '));
}
const get = async (u, o) => { const r = await fetch(u, o); if (!r.ok) throw r.status; return r.json(); };
async function site() { try { take(await get(`${LOCAL}?t=${Date.now()}`, { cache: 'no-store' })); ok = true; } catch { ok = false; } stamp(); }
// GitHub has the newest copy a little before the site does. Limited to 60 reads an hour, so this one is slower.
async function repo() { try { take(await get(REPO, { headers: { Accept: 'application/vnd.github.raw+json' }, cache: 'no-store' })); } catch {} }

let T; $('#q').oninput = () => { clearTimeout(T); T = setTimeout(() => go({ q: $('#q').value.trim() }), 90); };
$('#q').onkeydown = e => { if (e.key === 'Enter') $('#q').blur(); };
$('#clear').onclick = () => { $('#q').value = ''; go({ q: '' }); $('#q').focus(); };
for (const k of ['kind', 'style', 'sort']) $('#' + k).onchange = e => go({ [k]: e.target.value });
$('#dev').onclick = () => { const on = !S.dev; if (on && S.view !== 'home') openView('home', { dev: true }); else go({ dev: on }); if (on) scrollTo(0, 0); };
$('#live').onclick = async () => { $('#ago').textContent = 'Checking'; await Promise.all([site(), repo()]); stamp(); };
$('.plate').onclick = e => { e.preventDefault(); openView('home'); };
addEventListener('keydown', e => { if (e.key === '/' && !$('#sheet').open && !/INPUT|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); $('#q').focus(); } });
let W = innerWidth; addEventListener('resize', () => { if (innerWidth !== W) { W = innerWidth; draw(); } });
history.scrollRestoration = 'manual';
await site(); repo();
setInterval(() => document.hidden || site(), 20000); setInterval(() => document.hidden || repo(), 90000); setInterval(stamp, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) site(); });
