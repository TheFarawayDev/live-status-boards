# live-status-boards

Public status boards by TheFarawayDev. Each board has its own folder.

| Board | Folder | Address |
| --- | --- | --- |
| TikTok releases (@_realdev) | `TikTok/` | https://statusboard.thefarawaydev.com |

## How it updates

`TikTok/api/board.json` is the whole board. Push a change to `main` and it goes live. Pages that are already open pick it up by themselves: they check the site every 20 seconds and this repo every 90 seconds.

Change it with the tool, which checks the file before saving:

```sh
node TikTok/tools/board.mjs                 # help
node TikTok/tools/board.mjs list ready
node TikTok/tools/board.mjs set apache-edit --stage rendering --progress 60
node TikTok/tools/board.mjs set apache-edit --status ready --description "..." --tags "#apache #edit"
node TikTok/tools/board.mjs set k2-spin --status posted --url https://www.tiktok.com/...
node TikTok/tools/board.mjs add t80-headbop --title "T-80" --kind tank --style Headbop --status working
git commit -am "Board: Apache is ready" && git push origin main
```

| Status | Shown as | Meaning |
| --- | --- | --- |
| `working` | Being made | In the timeline, with a stage and an optional percent |
| `friends` | Friends preview | On TikTok for friends only |
| `ready` | Waiting to post | Finished, not public yet |
| `posted` | Posted | Public on TikTok |
| `queued` | Requested | Asked for, not started |

## Dates

The tool fills these in on every save, in New York time.

- `posted` is the day an edit came out. It comes from the move to Posted, or from the TikTok video ID.
- Older edits come out first. An edit that moves to Waiting to post gets an expected date after everything already waiting, at least 3 days later, 6 a day at most (`release.expected` is `true`).
- `--expected 2026-12-30` sets a likely date, also for a video still being made or on friends preview.
- `--release 2026-12-31` sets a firm date. `--release none` leaves an edit without one.

`note` shows to everyone. Moves between lists show under Latest moves. `check`, `file` and the change log are not on the page, but this file is public, so keep private things out of all of them. Add covers only once a video is public.

## Read it from anywhere

`GET https://statusboard.thefarawaydev.com/TikTok/api/board.json`. No key, open to any site.

```js
const board = await (await fetch('https://statusboard.thefarawaydev.com/TikTok/api/board.json')).json();
const ready = board.items.filter(v => v.status === 'ready');
```

## Hosting

Plain files with no build step, served by GitHub Pages.

1. Settings, Pages: Deploy from a branch, `main`, `/ (root)`.
2. DNS for `thefarawaydev.com`: a `CNAME` record named `statusboard` pointing to `thefarawaydev.github.io`, DNS only (grey cloud).
3. Settings, Pages: the custom domain is `statusboard.thefarawaydev.com` (from the `CNAME` file, so keep it). Turn on Enforce HTTPS once it is offered.

Pages can lag behind when many changes are pushed in an hour. Open boards also read this repo directly, so they still catch up.

## Links

Every list, search and video has its own address, such as `?view=ready&kind=tank`, `?q=jeep`, `?view=calendar&day=2026-12-24` or `?v=tacoma-headbop`. After changing `board.css` or `board.js`, raise the `?v=` number on both in `TikTok/index.html` so browsers fetch the new copy.

Fonts: Barlow and Barlow Condensed, SIL Open Font License (`TikTok/fonts/LICENSE.txt`).
