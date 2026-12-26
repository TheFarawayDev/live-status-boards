// Reads api/board.json, draws the board, then keeps checking for changes.
const LOCAL = 'api/board.json';
const REPO = 'https://api.github.com/repos/TheFarawayDev/live-status-boards/contents/TikTok/api/board.json?ref=main';
const $ = s => document.querySelector(s), root = document.documentElement;
const el = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [a, v] of Object.entries(p)) if (v != null) a in e ? e[a] = v : e.setAttribute(a, v); e.append(...k.filter(x => x != null)); return e; };
const ORDER = ['friends', 'ready', 'posted', 'queued'], COLOR = { working: '--key', friends: '--blue', ready: '--lamp', posted: '--ink', queued: '--line' };
const INTRO = { friends: 'Up on TikTok for friends only, before going public.', ready: 'Finished and waiting for their turn.', posted: 'Out now on TikTok.', queued: 'Asked for in the comments, in no set order. A spot here is not a promise.' };
const EMPTY = { working: 'Nothing is being made right now.', friends: 'No friends previews right now.', ready: 'Nothing is waiting to post.', posted: 'Nothing posted yet.', queued: 'No open requests.' };
const STAGE = { planned: 'Planned', building: 'Building', rendering: 'Rendering', checking: 'Checking', done: 'Done' };
let B, tab = 'all', open = new Set(), full = new Set(), hits = new Set(), ok = true, dev = location.hash === '#dev';

const day = s => new Date(s.length === 10 ? s + 'T12:00' : s).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const when = s => new Date(s).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const ago = s => { const m = Math.max(0, Math.round((Date.now() - new Date(s)) / 6e4)); return m < 1 ? 'Updated just now' : m < 60 ? `Updated ${m} min ago` : m < 1440 ? `Updated ${Math.round(m / 60)} hr ago` : `Updated ${day(s)}`; };
const caption = i => [i.description, i.tags.join(' ')].filter(Boolean).join(' ');
const hay = i => [i.title, i.style, i.kind, B.statuses[i.status], ...i.requestedBy, ...i.tags, i.description].join(' ').toLowerCase();
const find = () => { const w = $('#q').value.toLowerCase().split(/\s+/).filter(Boolean); return i => { const h = hay(i); return w.every(x => h.includes(x)); }; };
const pct = i => i.progress ?? (B.stages.indexOf(i.stage) + .5) / B.stages.length * 100;

function editor(items) {
  const box = $('#time'); box.replaceChildren();
  if (!items.length) return box.append(el('p', { className: 'idle', textContent: B.items.some(i => i.status === 'working') ? 'Nothing being made matches your search.' : EMPTY.working }));
  box.append(el('ol', { className: 'ruler', 'aria-hidden': 'true' }, ...B.stages.map(s => el('li', { textContent: STAGE[s] }))),
    el('ul', { className: 'lanes' }, ...items.map(i => {
      const clip = el('span', { className: 'clip', textContent: i.progress != null ? `${i.progress}%` : '' }); clip.style.width = Math.max(3, Math.min(100, pct(i))) + '%';
      const btn = el('button', { type: 'button', id: 'l-' + i.id }, el('span', { className: 'txt' }, el('b', { textContent: i.title }), el('em', { textContent: ` ${i.style}, ${(STAGE[i.stage] || 'started').toLowerCase()}` })), el('span', { className: 'track' }, clip));
      btn.setAttribute('aria-expanded', open.has(i.id)); btn.onclick = () => flip(i.id, btn.id);
      return el('li', { className: 'lane' }, btn, open.has(i.id) ? more(i, true) : null);
    })));
}
const flip = (id, focus) => { open.has(id) ? open.delete(id) : open.add(id); draw(); document.getElementById(focus)?.focus({ preventScroll: true }); };

function more(i, lane) {
  const d = el('div', { className: 'more' }), f = [];
  if (lane) d.style.cssText = 'padding:12px 0 4px';
  if (i.description) d.append(el('p', { className: 'desc', textContent: i.description }));
  else d.append(el('p', { className: 'desc', textContent: { queued: 'Not started yet.', posted: 'The description is on the TikTok post.' }[i.status] || 'The description comes with the finished video.' }));
  if (i.tags.length) d.append(el('ul', { className: 'tags' }, ...i.tags.map(t => el('li', {}, el('button', { type: 'button', textContent: t, onclick: () => { $('#q').value = t; tab = 'all'; draw(); scrollTo({ top: $('.find').offsetTop }); } })))));
  const acts = el('div', { className: 'acts' });
  if (i.description) acts.append(el('button', { type: 'button', textContent: 'Copy description', onclick: async e => { try { await navigator.clipboard.writeText(caption(i)); e.target.textContent = 'Copied'; } catch { getSelection().selectAllChildren(d.querySelector('.desc')); e.target.textContent = 'Selected, now copy'; } } }));
  if (i.url) acts.append(el('a', { href: i.url, rel: 'noopener', textContent: 'Watch on TikTok' }));
  if (acts.children.length) d.append(acts);
  if (i.requestedBy.length) f.push(['Requested by', i.requestedBy.join(', ')]);
  if (['working', 'friends', 'ready'].includes(i.status)) f.push(['Release', i.release ? i.release.label || day(i.release.date) : 'No date set']);
  if (i.views) f.push(['Views', `${i.views} on ${day(B.checkedTikTok)}`]);
  if (i.note) f.push(['Note', i.note]);
  const dl = (rows, c) => el('dl', { className: 'facts ' + c }, ...rows.flatMap(([a, b]) => [el('dt', { textContent: a }), el('dd', { textContent: b })]));
  if (f.length) d.append(dl(f, ''));
  d.append(dl([['ID', i.id], ['File', i.file || 'Not recorded'], ['Stage', STAGE[i.stage] || 'None'], ['Changed', when(i.updated)], ...(i.check ? [['To check', i.check]] : []), ...i.log.slice(-6).reverse().map(l => [when(l.at), l.text])], 'devonly'));
  return d;
}

function row(i) {
  const pic = el('span', { className: 'pic' });
  if (i.cover) pic.append(el('img', { src: i.cover, alt: '', width: 64, height: 64, loading: 'lazy' })); else pic.innerHTML = `<svg aria-hidden="true"><use href="#k-${/^[a-z]+$/.test(i.kind) ? i.kind : 'car'}"/></svg>`;
  const end = el('span', { className: 'end' });
  if (i.release && i.status !== 'posted') end.append(el('b', { textContent: `By ${day(i.release.date)}` })); else if (i.views) end.textContent = `${i.views} views`;
  const btn = el('button', { type: 'button', id: 'r-' + i.id }, pic, el('span', {}, el('h3', { textContent: i.title }), el('small', { textContent: i.style }), i.requestedBy.length ? el('small', { textContent: `for ${i.requestedBy.join(', ')}` }) : null), end);
  btn.setAttribute('aria-expanded', open.has(i.id)); btn.onclick = () => flip(i.id, btn.id);
  return el('li', { className: 'row' + (hits.has(i.id) ? ' new' : '') }, btn, open.has(i.id) ? more(i) : null);
}

function draw() {
  const q = $('#q').value.trim(), m = B.items.filter(find()), by = s => m.filter(i => i.status === s);
  root.classList.toggle('isdev', dev); $('#dev').setAttribute('aria-pressed', dev);
  $('#tabs').replaceChildren(...[['all', 'All'], ['working', B.statuses.working], ...ORDER.map(s => [s, B.statuses[s]])].map(([k, t]) => { const b = el('button', { type: 'button', id: 't-' + k, onclick: () => { tab = k; draw(); document.getElementById('t-' + k).focus({ preventScroll: true }); const y = $('.find').offsetTop; if (scrollY > y) scrollTo({ top: y }); } }, t, el('span', { textContent: ' ' + (k === 'all' ? m.length : by(k).length) })); b.setAttribute('aria-pressed', tab === k); return b; }));
  editor(by('working'));
  const L = $('#lists'); L.replaceChildren();
  if (tab === 'working') L.append(el('p', { className: 'none', textContent: by('working').length ? 'The timeline above shows how far along each one is. Tap one for details.' : q ? 'No match being made.' : EMPTY.working }));
  for (const s of ORDER) {
    if (tab !== 'all' && tab !== s) continue;
    const items = by(s); if (!items.length && (q || tab === 'all')) continue;
    if (s === 'ready') items.sort((a, b) => (a.release?.date || '9') < (b.release?.date || '9') ? -1 : (a.release?.date || '9') > (b.release?.date || '9') ? 1 : 0);
    const cap = tab === 'all' && !q && !full.has(s) && items.length > 8 ? 6 : 1e4;
    const g = el('section', { className: 'group' }, el('h2', { textContent: B.statuses[s] }), el('p', { textContent: items.length ? INTRO[s] : EMPTY[s] }), el('ul', { className: 'rows' }, ...items.slice(0, cap).map(row)));
    g.style.setProperty('--c', `var(${COLOR[s]})`);
    if (items.length > cap) g.append(el('button', { type: 'button', className: 'all', textContent: `Show all ${items.length}`, onclick: () => { full.add(s); draw(); } }));
    L.append(g);
  }
  if (dev) L.prepend(devbox());
  const none = !!q && (tab === 'all' ? !m.length : !by(tab).length); $('#none').hidden = !none;
  if (none) { if (tab === 'working') L.replaceChildren(); $('#none').textContent = m.length ? `Nothing here matches "${q}", but ${m.length === 1 ? 'one other video does' : m.length + ' others do'}. Tap All to see.` : `Nothing matches "${q}". Try a shorter word.`; }
  stamp();
}
function devbox() {
  const log = B.items.flatMap(i => i.log.map(l => ({ ...l, t: i.title }))).sort((a, b) => a.at < b.at ? 1 : -1).slice(0, 12), chk = B.items.filter(i => i.check);
  const li = (a, b) => el('li', {}, a ? el('time', { textContent: a }) : null, b);
  return el('div', { className: 'devbox' }, el('h2', { textContent: 'Latest changes' }), el('ol', {}, ...(log.length ? log.map(l => li(when(l.at), `${l.t}: ${l.text}`)) : [li('', 'No changes logged since the board started.')]), li('', `TikTok last checked ${when(B.checkedTikTok)}`)),
    ...(chk.length ? [el('h2', { textContent: 'To check', style: 'margin-top:14px' }), el('ol', {}, ...chk.map(i => li('', `${i.title}, ${i.style.toLowerCase()}: ${i.check}`)))] : []));
}
const stamp = () => { $('#live').classList.toggle('off', !ok); $('#ago').textContent = B ? ok ? ago(B.updated) : `Offline, ${ago(B.updated).toLowerCase()}` : ok ? 'Loading' : "Can't load the board. Check your connection."; };

function take(n) {
  if (!n?.items || (B && !(new Date(n.updated) > new Date(B.updated)))) return;
  if (B) {
    const old = new Map(B.items.map(i => [i.id, i])), ch = n.items.filter(i => JSON.stringify(i) !== JSON.stringify(old.get(i.id)));
    hits = new Set(ch.map(i => i.id));
    const mv = ch.filter(i => old.get(i.id)?.status !== i.status);
    if (mv.length) { $('#news').textContent = mv.length > 2 ? `${mv.length} videos just moved.` : mv.map(i => `${i.title} is now in ${n.statuses[i.status]}.`).join(' '); clearTimeout(take.t); take.t = setTimeout(() => $('#news').textContent = '', 12000); }
  }
  B = n; draw(); setTimeout(() => hits.clear(), 2500);
}
const get = async (u, o) => { const r = await fetch(u, o); if (!r.ok) throw r.status; return r.json(); };
async function site() { try { take(await get(`${LOCAL}?t=${Date.now()}`, { cache: 'no-store' })); ok = true; } catch { ok = false; } stamp(); }
// GitHub has the newest copy a little before the site does. Limited to 60 reads an hour, so this one is slower.
async function repo() { try { take(await get(REPO, { headers: { Accept: 'application/vnd.github.raw+json' }, cache: 'no-store' })); } catch {} }

let T = null; $('#q').oninput = () => { clearTimeout(T); T = setTimeout(() => B && draw(), 80); };
$('#dev').onclick = () => { dev = !dev; history.replaceState(null, '', dev ? '#dev' : location.pathname + location.search); if (B) draw(); };
await site(); repo();
setInterval(() => document.hidden || site(), 20000); setInterval(() => document.hidden || repo(), 90000); setInterval(stamp, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) site(); });
