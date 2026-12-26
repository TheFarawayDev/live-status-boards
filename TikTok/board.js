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
  calendar: { title: 'Calendar', sub: 'Pick a day to see what came out or what is next' },
  queued: { nav: 'Requests', title: 'Requests', sub: 'Asked for in the comments, most asked for first. Not every request gets made' },
};
const KIND = { tank: 'Tanks and armor', car: 'Cars and SUVs', truck: 'Trucks', bike: 'Bikes', aircraft: 'Aircraft', helicopter: 'Helicopters', machine: 'Machines', nature: 'Nature' };
const STAGE = { planned: 'Planned', building: 'Building', rendering: 'Rendering', checking: 'Checking', done: 'Done' };
let B, ok = true, hits = new Set(), pushed = false, S = read();

// ---- address bar: every view, search and video has its own link
function read() { const p = new URLSearchParams(location.search), g = k => p.get(k) || ''; return { view: VIEWS[g('view')] ? g('view') : 'home', q: g('q'), kind: g('kind'), style: g('style'), sort: g('sort'), v: g('v'), day: /^\d{4}-\d\d-\d\d$/.test(g('day')) ? g('day') : '' }; }
function link(s = S) { const p = new URLSearchParams(); for (const k of ['view', 'day', 'q', 'kind', 'style', 'sort', 'v']) if (s[k] && s[k] !== 'home') p.set(k, s[k]); return location.pathname + (p.size ? '?' + p : ''); }
const go = (c, push) => { S = { ...S, ...c }; history[push ? 'pushState' : 'replaceState'](null, '', link()); draw(); };
const openView = (view, c = {}) => { pushed = false; go({ q: '', kind: '', style: '', sort: '', v: '', day: '', ...c, view }, true); scrollTo(0, 0); };
addEventListener('popstate', () => { S = read(); pushed = false; draw(); });

// ---- followed videos, kept on this device
const FK = 'board-follow'; let follow = {}; try { follow = JSON.parse(localStorage.getItem(FK)) || {}; } catch {}
const keep = () => { try { localStorage.setItem(FK, JSON.stringify(follow)); } catch {} };

const day = s => new Date(s.length === 10 ? s + 'T12:00' : s).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const when = s => { const d = new Date(s), t = d.toDateString() === new Date().toDateString(); return d.toLocaleString('en-US', t ? { hour: 'numeric', minute: '2-digit' } : { month: 'short', day: 'numeric' }); };
const ago = s => { const m = Math.max(0, Math.round((Date.now() - new Date(s)) / 6e4)); return m < 1 ? 'Just updated' : m < 60 ? `Updated ${m} min ago` : m < 1440 ? `Updated ${Math.round(m / 60)} hr ago` : `Updated ${day(s)}`; };
const left = d => Math.round((new Date(d + 'T12:00') - new Date(new Date().toDateString() + ' 12:00')) / 864e5);
const iso = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const near = d => ({ 0: 'Today', '-1': 'Yesterday', 1: 'Tomorrow' })[left(d)] || day(d);
const due = i => { if (!i.release) return ''; const n = left(i.release.date); if (i.release.expected) return n < 0 ? 'Any day now' : `Expected ${n < 2 ? near(i.release.date).toLowerCase() : day(i.release.date)}`; return n < 0 ? `Was due ${day(i.release.date)}` : n === 0 ? 'Out today' : n === 1 ? 'Out tomorrow' : `Out ${day(i.release.date)}`; };
const caption = i => [i.description, i.tags.join(' ')].filter(Boolean).join(' ');
const views = i => { const m = /([\d.,]+)\s*([KM]?)/i.exec(i.views || ''); return m ? parseFloat(m[1].replace(/,/g, '')) * ({ K: 1e3, M: 1e6 }[m[2].toUpperCase()] || 1) : -1; };
const hay = i => [i.title, i.style, i.kind, KIND[i.kind], B.statuses[i.status], ...i.requestedBy, ...i.tags, i.description].join(' ').toLowerCase();
const match = q => { const w = q.toLowerCase().split(/\s+/).filter(Boolean); return i => { const h = hay(i); return w.every(x => h.includes(x)); }; };
const by = s => B.items.filter(i => i.status === s);
const byDate = (a, b) => (a.release?.date || '9').localeCompare(b.release?.date || '9');
const byPosted = (a, b) => (b.posted || '').localeCompare(a.posted || '');
const waiting = i => i.release && i.status !== 'posted' && i.status !== 'queued';
const SORT = { new: (a, b) => byPosted(a, b) || b.updated.localeCompare(a.updated), az: (a, b) => a.title.localeCompare(b.title, 'en', { numeric: true }), views: (a, b) => views(b) - views(a) };

// ---- pieces
const pic = i => el('span', { className: 'pic' }, i.cover ? el('img', { src: i.cover, alt: '', loading: 'lazy', decoding: 'async' }) : svg('k-' + (KIND[i.kind] ? i.kind : 'car')));
const show = i => { pushed = true; go({ v: i.id }, true); };
const btn = (i, c, ...k) => el('button', { type: 'button', className: c + (hits.has(i.id) ? ' hit' : ''), 'data-id': i.id, 'aria-haspopup': 'dialog', onclick: () => show(i) }, ...k);
const step = i => Math.max(0, B.stages.indexOf(i.stage));
const pct = i => i.progress ?? (step(i) + 1) * 20;
const bar = i => { const b = el('span', { className: 'bar', role: 'progressbar', 'aria-valuenow': pct(i), 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': 'Progress' }, el('i')); b.style.setProperty('--p', pct(i) / 100); return b; };
const doing = i => `${STAGE[i.stage] || 'Started'}${i.progress ? ` ${i.progress}%` : ''}`;
const who = i => { const [a, ...b] = i.requestedBy; return i.style + (a ? ` for ${a}` : '') + (b.length ? ` +${b.length}` : ''); };
const lane = i => el('li', {}, btn(i, 'lane', el('span', { className: 'l1' }, el('h3', { textContent: i.title }), el('span', { className: 'st' + (i.stage === 'planned' ? ' wait' : ''), textContent: doing(i) })), el('small', { textContent: who(i) }), bar(i)));
const row = (i, tag) => el('li', {}, btn(i, 'row', pic(i), el('span', {}, el('h3', { textContent: i.title }), el('small', { textContent: who(i) })),
  el('span', { className: 'end' }, tag === 'day' ? (i.status === 'posted' && i.views ? el('span', { textContent: `${i.views} views` }) : null) : waiting(i) ? el('span', { className: i.release.expected ? '' : 'due', textContent: i.release.expected && left(i.release.date) < 0 ? 'Any day' : near(i.release.date) }) : tag ? el('span', { textContent: B.statuses[i.status] }) : i.views ? el('span', { textContent: i.views }) : null, follow[i.id] ? svg('i-star') : null)));
const tile = i => el('li', {}, btn(i, 'tile glassy', pic(i), el('span', { className: 'cap' }, el('h3', { textContent: i.title }), el('small', { textContent: i.style }), el('small', { textContent: [i.posted && near(i.posted), i.views && `${i.views} views`].filter(Boolean).join(', ') }))));
const rows = (a, tag, quiet) => el('ul', { className: 'rows glassy' + (a.length > 1 && !tag ? ' two' : '') }, a.map(i => row(i, tag && !quiet)));
const grid = a => el('ul', { className: 'grid' }, a.map(tile));
const panel = a => el('ul', { className: 'lanes glassy' }, a.map(lane));
const sec = (t, body, more) => el('section', {}, el('div', { className: 'head' }, el('h2', { textContent: t }), more ? el('button', { type: 'button', textContent: more[0], onclick: more[1] }) : null), body);
const empty = (t, d, b) => el('div', { className: 'empty' }, el('b', { textContent: t }), d, b ? el('div', {}, el('button', { type: 'button', className: 'btn', textContent: b[0], onclick: b[1] })) : null);
const changes = a => el('ul', { className: 'rows glassy' }, a.map(l => el('li', {}, btn(l.i, 'row flat', el('span', {}, el('h3', { textContent: l.i.title }), el('small', { textContent: `${l.i.style} ${l.text[0].toLowerCase()}${l.text.slice(1)}` })), el('time', { className: 'end', textContent: when(l.at) })))));
const allLog = f => B.items.flatMap(i => i.log.filter(l => f(l.text)).map(l => ({ ...l, i }))).sort((a, b) => b.at.localeCompare(a.at));

// ---- views
let allWork = false;
const fmt = (d, o) => new Date(d + 'T12:00').toLocaleDateString('en-US', o);
// Every dated edit, grouped by day. Late ones with only an expected date count as today.
function byDay() {
  const on = new Map(), put = (d, i) => on.set(d, [...(on.get(d) || []), i]), today = iso(0);
  for (const i of by('posted')) if (i.posted) put(i.posted, i);
  for (const i of B.items.filter(waiting).sort((a, b) => !!a.release.expected - !!b.release.expected)) put(i.release.date < today ? today : i.release.date, i);
  return on;
}
const part = (a = []) => { const out = a.filter(i => i.status === 'posted').length, set = a.filter(i => i.status !== 'posted' && !i.release.expected).length; return { out, set, exp: a.length - out - set }; };
const sum = a => { const { out, set, exp } = part(a); return [out && `${out} out`, set && `${set} set`, exp && `${exp} expected`].filter(Boolean).join(', '); };
const openDay = d => openView('calendar', { day: d });
// Overview: only the nearest day with something still to come.
function nearest() {
  const on = byDay(), d = [...on.keys()].filter(d => left(d) >= 0 && on.get(d).some(waiting)).sort()[0];
  if (!d) return empty('No dates yet', '3 to 6 edits come out most days. Dates show here once they are picked.');
  const a = on.get(d).filter(waiting), n = left(d), { set, exp } = part(a), t = [...new Set(a.map(i => i.title.split(',')[0]))];
  return el('button', { type: 'button', className: 'date glassy' + (a.some(i => hits.has(i.id)) ? ' hit' : ''), onclick: () => openDay(d) },
    el('span', { className: 'cal' }, el('span', { textContent: fmt(d, { weekday: 'short' }) }), el('b', { textContent: fmt(d, { day: 'numeric' }) }), el('span', { textContent: fmt(d, { month: 'short' }) })),
    el('span', { className: 'info' }, el('span', { className: 'in', textContent: n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days` }), el('h3', { textContent: `${a.length} edit${a.length > 1 ? 's' : ''}${exp ? ' expected' : ''}` }), el('small', { textContent: t.join(', ') })));
}
function calendar() {
  const on = byDay(), today = iso(0), sel = S.day || today, y = +sel.slice(0, 4), m = +sel.slice(5, 7) - 1, key = (y, m, d = 1) => { const t = new Date(y, m, d, 12); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
  const all = [...on.keys(), today].sort(), min = all[0].slice(0, 7), next = key(+today.slice(0, 4), +today.slice(5, 7)).slice(0, 7), max = [all.at(-1).slice(0, 7), next].sort()[1];
  const turn = n => { const k = key(y, m + n).slice(0, 7); go({ day: today.startsWith(k) ? today : all.find(d => d.startsWith(k)) || k + '-01' }); };
  const arrow = (n, name) => el('button', { type: 'button', className: 'round', 'aria-label': name, disabled: n < 0 ? sel.slice(0, 7) <= min : sel.slice(0, 7) >= max, onclick: () => turn(n) }, svg(n < 0 ? 'i-left' : 'i-right'));
  const cells = Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => key(y, m, i + 1)).map((d, i) => { const a = on.get(d), p = part(a);
    const b = el('button', { type: 'button', className: 'cell' + (d === today ? ' now' : '') + (a ? '' : ' none'), 'data-day': d, 'aria-pressed': String(d === sel), 'aria-label': `${fmt(d, { weekday: 'long', month: 'long', day: 'numeric' })}, ${sum(a) || 'nothing listed'}`, onclick: () => { go({ day: d }); $(`[data-day="${d}"]`)?.focus({ preventScroll: true }); } },
      el('span', { textContent: i + 1 }), el('span', { className: 'pills' }, ['out', 'set', 'exp'].map(k => p[k] ? el('i', { className: k, textContent: p[k] }) : null)));
    if (!i) b.style.gridColumnStart = new Date(d + 'T12:00').getDay() + 1; return b; });
  const a = on.get(sel) || [], n = left(sel);
  return [el('div', { className: 'calwrap' },
    el('div', { className: 'month glassy' }, el('div', { className: 'mhead' }, arrow(-1, 'Previous month'), el('h2', { 'aria-live': 'polite', textContent: fmt(sel, { month: 'long', year: 'numeric' }) }), arrow(1, 'Next month')),
      el('div', { className: 'week', 'aria-hidden': 'true' }, ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(t => el('span', { textContent: t }))),
      el('div', { className: 'days', role: 'group', 'aria-label': 'Days' }, cells),
      el('p', { className: 'key' }, [['out', 'Out'], ['set', 'Date set'], ['exp', 'Expected']].map(([k, t]) => el('span', {}, el('i', { className: k }), t)))),
    el('div', { className: 'daylist' }, el('div', { className: 'head' }, el('h2', { textContent: `${near(sel) === day(sel) ? fmt(sel, { weekday: 'long' }) : near(sel)}, ${day(sel)}` }), a.length ? el('span', { textContent: sum(a) }) : null),
      a.length ? el('ul', { className: 'rows glassy' }, a.map(i => row(i, 'day'))) : empty(n > 0 ? 'Nothing picked yet' : n === 0 ? 'Nothing out yet today' : 'Nothing came out', n >= 0 ? '3 to 6 edits come out most days.' : 'Pick a day with a number on it.', n >= 0 ? ["See what's waiting", () => openView('ready')] : null)))];
}
function home() {
  const w = by('working').sort((a, b) => (b.progress ?? 0) - (a.progress ?? 0)), fr = by('friends'), po = by('posted').sort(byPosted), fo = B.items.filter(i => follow[i.id]), mv = allLog(t => /^(Moved to|Added)/.test(t)).filter((l, n, a) => a.findIndex(x => x.i === l.i) === n).slice(0, 4);
  const cut = innerWidth < 860 ? 4 : 6, more = w.length > cut && [allWork ? 'Show fewer' : `All ${w.length}`, () => { allWork = !allWork; draw(); }], pair = el('div', { className: 'pair' });
  if (fr.length) pair.append(sec('Friends are previewing', rows(fr.slice(0, 4), true, true), fr.length > 4 && [`All ${fr.length}`, () => openView('friends')]));
  if (mv.length) pair.append(sec('Latest moves', changes(mv)));
  return [sec('Coming out', nearest(), ['All', () => openDay(iso(0))]), fo.length ? sec('Following', rows(fo, true)) : null,
    sec('In the editor now', w.length ? panel(allWork ? w : w.slice(0, cut)) : empty('Nothing in the editor', 'New edits show up here as soon as work starts.'), more),
    po.length ? sec('Just came out', grid(po.slice(0, innerWidth < 860 ? 4 : 5)), [`All ${po.length}`, () => openView('posted')]) : null, pair];
}
function list() {
  const s = S.view, base = by(s).filter(match(S.q)), a = base.filter(i => (!S.kind || i.kind === S.kind) && (!S.style || i.style === S.style)), other = S.q ? B.items.filter(match(S.q)).length - base.length : 0;
  S.sort ? a.sort(SORT[S.sort]) : s === 'ready' ? a.sort(byDate) : s === 'posted' && a.sort(byPosted);
  const all = other > 0 ? [`Show ${other} in other lists`, () => go({ view: 'home', kind: '', style: '', sort: '' }, true)] : null;
  if (!a.length) return [S.q || S.kind || S.style ? empty('No match here', 'Try a shorter word or clear the filters.', all || ['Clear filters', () => go({ q: '', kind: '', style: '' })]) : empty({ friends: 'No previews right now', ready: 'Nothing waiting to post', posted: 'Nothing posted yet', queued: 'No open requests' }[s], 'This page updates by itself when that changes.')];
  const g = s === 'ready' && !S.sort ? [['Date set', a.filter(i => i.release && !i.release.expected)], ['Expected', a.filter(i => i.release?.expected)], ['No date yet', a.filter(i => !i.release)]].filter(x => x[1].length) : [];
  return [...(g.length > 1 ? g.map(([t, x]) => sec(`${t} ${x.length}`, rows(x))) : [el('div', { style: 'margin-top:16px' }, s === 'posted' ? grid(a) : rows(a))]), all ? el('p', { style: 'margin-top:20px' }, el('button', { type: 'button', className: 'btn', textContent: all[0], onclick: all[1] })) : null];
}
function results() {
  const a = B.items.filter(match(S.q)); if (!a.length) return [empty(`Nothing for "${S.q}"`, 'Try a shorter word, a brand or an @name.', ['Clear search', () => go({ q: '' })])];
  return ['working', 'friends', 'ready', 'posted', 'queued'].map(s => [s, a.filter(i => i.status === s)]).filter(x => x[1].length).map(([s, x]) => sec(`${B.statuses[s]} ${x.length}`, s === 'working' ? panel(x) : rows(s === 'ready' ? x.sort(byDate) : x)));
}

function selects() {
  const home = S.view === 'home' || S.view === 'calendar'; $('#filters').hidden = home; if (home) return;
  const a = by(S.view), fill = (id, label, vals, name) => { const e = $(id), n = v => a.filter(i => i[id.slice(1)] === v).length; e.replaceChildren(el('option', { value: '', textContent: label }), ...vals.map(v => el('option', { value: v, textContent: `${name(v)} (${n(v)})` }))); e.value = S[id.slice(1)]; if (!e.value) S[id.slice(1)] = e.value = ''; e.classList.toggle('on', !!e.value); };
  fill('#kind', 'Vehicle', Object.keys(KIND).filter(k => a.some(i => i.kind === k)), k => KIND[k]);
  fill('#style', 'Style', [...new Set(a.map(i => i.style))].sort(), v => v);
  $('#sort').value = S.sort; $('#sort').classList.toggle('on', !!S.sort); $('#sort').options[3].hidden = S.view !== 'posted';
}
function draw() {
  if (!B) return;
  const V = VIEWS[S.view], y = scrollY, f = document.activeElement?.dataset?.id;
  $('#nav').replaceChildren(...Object.entries(VIEWS).filter(x => x[1].nav).map(([k, v]) => { const n = k === 'home' ? '' : by(k).length, b = el('button', { type: 'button', onclick: () => openView(k) }, el('span', {}, svg('i-' + k), n !== '' ? el('small', { textContent: n }) : null), el('b', { textContent: v.nav })); if (k === S.view || (k === 'home' && S.view === 'calendar')) b.setAttribute('aria-current', 'page'); return b; }));
  const found = S.q && S.view === 'home'; $('#title').textContent = found ? 'Search results' : V.title; $('#sub').textContent = found ? '' : V.sub; $('#sub').hidden = !!found;
  document.title = (S.view === 'home' ? '' : V.title + ', ') + '@_realdev release board';
  if (document.activeElement !== $('#q')) $('#q').value = S.q; $('#clear').hidden = !S.q;
  $('#tools').hidden = S.view === 'calendar'; $('#back').hidden = S.view !== 'calendar'; selects();
  $('#view').replaceChildren(...(found ? results() : S.view === 'home' ? home() : S.view === 'calendar' ? calendar() : list()).filter(Boolean));
  if (f) $(`#view [data-id="${f}"]`)?.focus({ preventScroll: true });
  scrollTo(0, y); sheet(); stamp();
}

// ---- details
let shown = '';
function sheet() {
  const d = $('#sheet'), i = S.v && B.items.find(x => x.id === S.v);
  if (!i) { if (d.open) d.close(); shown = ''; if (S.v) { S.v = ''; history.replaceState(null, '', link()); } return; }
  const key = JSON.stringify([i, !!follow[i.id]]); if (key === shown && d.open) return;
  const top = d.open && shown.includes(`"id":"${i.id}"`) ? $('.s-main')?.scrollTop || 0 : 0; shown = key;
  const facts = [];
  if (i.requestedBy.length) facts.push(['Requested by', i.requestedBy.join(', ')]);
  if (!['posted', 'queued'].includes(i.status)) facts.push(['Release', i.release ? (i.release.label || due(i)) : 'No date yet']);
  if (i.posted) facts.push(['Came out', near(i.posted)]);
  if (i.views) facts.push(['Views', `${i.views} as of ${day(B.checkedTikTok)}`]);
  if (i.note) facts.push(['Note', i.note]);
  const dl = f => el('dl', { className: 'facts' }, f.flatMap(([a, b]) => [el('dt', { textContent: a }), el('dd', { textContent: b })]));
  const none = { queued: 'Not started yet', posted: 'Read the description on TikTok' }[i.status] || 'The description comes with the finished video';
  const flash = (b, t) => { const o = b.lastChild.textContent; b.lastChild.textContent = t; setTimeout(() => b.lastChild.textContent = o, 1600); };
  const url = new URL(link({ view: '', v: i.id }), location.href).href;
  const top_ = el('div', { className: 's-top' }, el('div', {}, el('h2', { id: 's-title', tabIndex: -1, autofocus: true, textContent: i.title }), el('p', { textContent: `${i.style}, ${B.statuses[i.status].toLowerCase()}` })), el('button', { type: 'button', 'aria-label': 'Close', onclick: shut }, svg('i-x')));
  $('#s-body').replaceChildren(top_, el('div', { className: 's-main' },
    i.cover ? el('img', { className: 's-cover', src: i.cover, alt: '' }) : null,
    i.status === 'working' ? el('div', { className: 's-stage' }, el('p', { className: 'l1' }, el('b', { textContent: doing(i) }), el('span', { textContent: `Step ${step(i) + 1} of ${B.stages.length}` })), bar(i)) : null,
    el('div', {}, el('h3', { textContent: 'Description' }), el('p', { className: 'desc', textContent: i.description || none }), i.tags.length ? el('ul', { className: 'tags' }, i.tags.map(t => el('li', {}, el('button', { type: 'button', textContent: t, onclick: () => { pushed = false; go({ view: 'home', q: t, v: '', kind: '', style: '' }, true); scrollTo(0, 0); } })))) : null),
    facts.length ? dl(facts) : null,
  ),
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
$('#live').onclick = async () => { $('#ago').textContent = 'Checking'; await Promise.all([site(), repo()]); stamp(); };
$('#back').onclick = () => openView('home');
$('.plate').onclick = e => { e.preventDefault(); openView('home'); };
addEventListener('keydown', e => { if (e.key === '/' && !$('#sheet').open && !/INPUT|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); $('#q').focus(); } });
let W = innerWidth; addEventListener('resize', () => { if (innerWidth !== W) { W = innerWidth; draw(); } });
history.scrollRestoration = 'manual';
await site(); repo();
setInterval(() => document.hidden || site(), 20000); setInterval(() => document.hidden || repo(), 90000); setInterval(stamp, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) site(); });
