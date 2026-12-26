#!/usr/bin/env node
// Changes TikTok/api/board.json safely. Run with no arguments for help.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const P = fileURLToPath(new URL('../api/board.json', import.meta.url)), DIR = fileURLToPath(new URL('../', import.meta.url));
const B = JSON.parse(readFileSync(P, 'utf8')), [cmd, id, ...rest] = process.argv.slice(2), now = new Date().toISOString();
const KINDS = ['tank', 'car', 'truck', 'bike', 'aircraft', 'helicopter', 'machine', 'nature'];
const die = m => { console.error(m); process.exit(1); };
const HELP = `node TikTok/tools/board.mjs <command>

list [status]            show IDs          (${Object.keys(B.statuses).join(', ')})
show <id>                print one video
set <id> [options]       change a video
add <id> --title "..." --kind car --style Headbop [options]
remove <id>
checked                  mark TikTok as checked just now
validate                 check the file
dates                    fill in any missing dates

Options for set and add (use "none" to clear one)
--status ready           --stage rendering     (${B.stages.join(', ')})
--progress 60            --release 2026-12-27  --release-label "Tonight"
--title --style --kind   --by "@one @two"      --description "..."
--tags "#a #b"           --url https://...     --views 12K
--cover covers/x.webp    --file name.mp4       --note "public note"
--check "to verify"      --log "line for the change log"
--posted 2026-12-26      the day it came out (fills itself in)
--expected 2026-12-30    a likely date, for any video not out yet

Finished edits get an expected date after everything already waiting, at least
3 days out, 6 a day at most. --release sets
a firm date, --release none leaves it without one.

Then: git commit -am "Board: ..." && git push origin main`;
function check() {
  const seen = new Set(), bad = [];
  for (const i of B.items) { const e = m => bad.push(`${i.id}: ${m}`);
    if (!/^[a-z0-9-]+$/.test(i.id) || seen.has(i.id)) e('ID must be unique, lowercase letters, numbers and dashes'); seen.add(i.id);
    if (!i.title || !i.style) e('needs a title and a style'); if (!KINDS.includes(i.kind)) e(`kind must be one of ${KINDS.join(', ')}`);
    if (!B.statuses[i.status]) e(`unknown status ${i.status}`); if (i.stage && !B.stages.includes(i.stage)) e(`unknown stage ${i.stage}`);
    if (i.progress != null && !(i.progress >= 0 && i.progress <= 100)) e('progress must be 0 to 100');
    if (i.tags.length > 5) e('5 hashtags at most'); if (i.tags.some(t => !/^#\S+$/.test(t))) e('each tag starts with #');
    if (i.release && Number.isNaN(Date.parse(i.release.date))) e('release needs a date like 2026-12-27');
    if (i.posted && Number.isNaN(Date.parse(i.posted))) e('posted needs a date like 2026-12-27');
    if (i.url && !/^https:\/\//.test(i.url)) e('url must start with https://'); if (i.cover && !existsSync(DIR + i.cover)) e(`cover file missing: ${i.cover}`); }
  if (bad.length) die(bad.join('\n'));
}
// Dates, in New York time. Runs on every save, so hand edits to the file get dates too.
const ny = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'America/New_York' }), plus = (d, n) => new Date(Date.parse(d + 'T12:00Z') + n * 864e5).toISOString().slice(0, 10);
const moved = (i, s) => i.log.findLast(l => l.text === `Moved to ${B.statuses[s]}`)?.at, PER_DAY = 6;
function dates() {
  for (const i of B.items) {
    if (i.status !== 'posted') { if (i.posted) i.posted = null; }
    else if (!i.posted) { const v = /video\/(\d+)/.exec(i.url || ''), t = moved(i, 'posted') || (v ? Number(BigInt(v[1]) >> 32n) * 1000 : now); i.posted = ny(t); } // a TikTok video ID starts with its upload time
    if (i.release?.expected && ['posted', 'queued'].includes(i.status)) i.release = null;
  }
  // Older edits come out first: a new one goes after everything already waiting, at least 3 days out, 6 a day at most.
  const fresh = B.items.filter(i => i.status === 'ready' && !i.release && !i.undated && moved(i, 'ready') && Date.now() - Date.parse(moved(i, 'ready')) < 3 * 864e5).sort((a, b) => moved(a, 'ready').localeCompare(moved(b, 'ready')));
  for (const i of fresh) { let d = [plus(ny(moved(i, 'ready')), 3), ...B.items.filter(x => x.status !== 'posted' && x.release?.expected).map(x => x.release.date)].sort().pop(); while (B.items.filter(x => x.release?.date === d && x.status !== 'posted').length >= PER_DAY) d = plus(d, 1); i.release = { date: d, label: null, expected: true }; }
}
const save = m => { dates(); check(); B.updated = now; writeFileSync(P, JSON.stringify(B, null, 1) + '\n'); console.log(m); };
const item = () => B.items.find(i => i.id === id) || die(`No video with the ID "${id}". Run: list`);
function apply(i) {
  const o = {}; for (let k = 0; k < rest.length; k += 2) { if (!rest[k].startsWith('--') || rest[k + 1] === undefined) die(`Can't read: ${rest[k]}`); o[rest[k].slice(2)] = rest[k + 1] === 'none' ? null : rest[k + 1]; }
  const was = { status: i.status, stage: i.stage, progress: i.progress }, words = v => v ? v.split(/\s+/).filter(Boolean) : [];
  for (const [k, v] of Object.entries(o)) {
    if (['title', 'style', 'kind', 'status', 'stage', 'description', 'url', 'views', 'cover', 'file', 'note', 'check'].includes(k)) i[k] = v;
    else if (k === 'progress') i.progress = v === null ? null : Number(v);
    else if (k === 'by') i.requestedBy = words(v); else if (k === 'tags') i.tags = words(v);
    else if (k === 'release') { i.release = v ? { date: v, label: o['release-label'] ?? null } : null; i.undated = !v; }
    else if (k === 'expected') { const d = v || die('--expected needs a date'); i.release = { date: d, label: null, expected: true }; i.undated = false; }
    else if (k === 'posted') i.posted = v;
    else if (k === 'release-label') { if (!('release' in o)) i.release ? i.release.label = v : die('--release-label needs --release'); }
    else if (k !== 'log') die(`Unknown option --${k}`);
  }
  if (i.status !== 'working') { i.stage = null; i.progress = null; } else if (!i.stage) i.stage = 'planned';
  const say = [o.log, i.status !== was.status && B.statuses[i.status] ? `Moved to ${B.statuses[i.status]}` : null, i.status === 'working' && i.stage !== was.stage ? `Stage: ${i.stage}` : null, i.progress !== was.progress && i.progress != null ? `${i.progress}% done` : null].filter(Boolean);
  for (const text of say) i.log.push({ at: now, text }); i.log = i.log.slice(-20); i.updated = now;
  if (i.status !== was.status) { B.items.splice(B.items.indexOf(i), 1); B.items.unshift(i); } // newest move goes first
}
if (cmd === 'list') for (const i of B.items.filter(i => !id || i.status === id)) console.log(i.status.padEnd(8), i.id.padEnd(34), i.title, '/', i.style);
else if (cmd === 'show') console.log(JSON.stringify(item(), null, 2));
else if (cmd === 'set') { if (!rest.length) die('Nothing to change'); apply(item()); save(`Updated ${id}`); }
else if (cmd === 'add') { if (!id || B.items.some(i => i.id === id)) die('That ID is missing or already used'); const i = { id, title: null, kind: 'car', style: 'Headbop', status: 'queued', stage: null, progress: null, release: null, requestedBy: [], description: null, tags: [], cover: null, url: null, views: null, note: null, file: null, check: null, updated: now, log: [{ at: now, text: 'Added to the board' }] }; B.items.unshift(i); apply(i); save(`Added ${id}`); }
else if (cmd === 'remove') { B.items.splice(B.items.indexOf(item()), 1); save(`Removed ${id}`); }
else if (cmd === 'checked') { B.checkedTikTok = now; save('TikTok marked as checked'); }
else if (cmd === 'dates') save('Dates filled in');
else if (cmd === 'validate') { check(); console.log(`OK, ${B.items.length} videos`); }
else console.log(HELP);
