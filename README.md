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

`note` shows to everyone. `check`, `file` and the change log only show in Dev view (`#dev`), but this repo is public, so keep private things out of all of them. Add covers only once a video is public.

## Read it from anywhere

`GET https://statusboard.thefarawaydev.com/TikTok/api/board.json`. No key, open to any site.

```js
const board = await (await fetch('https://statusboard.thefarawaydev.com/TikTok/api/board.json')).json();
const ready = board.items.filter(v => v.status === 'ready');
```

## Hosting

It is plain files with no build step. Import the repo in Vercel, keep the defaults, then add `statusboard.thefarawaydev.com` under Settings, Domains.

Fonts: Barlow and Barlow Condensed, SIL Open Font License (`TikTok/fonts/LICENSE.txt`).
