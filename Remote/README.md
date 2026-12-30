# Digifiz Remote: source

Digifiz Remote is a phone control panel for the Digifiz Next cluster. It runs in Safari or Chrome on a phone that has joined the cluster's own Wi-Fi, and it talks to the stock web server (`/ws`, `/params`, `/set_param`), so it needs no app and no internet.

It comes in two forms built from the same source:

- **Bookmarklet**: works on any Digifiz Next, including stock firmware. It's set up from an installer page with a demo, which `build_site.py` builds into `build/site/`. A hosted copy is the [Digifiz Remote page](https://claude.ai/artifact/4yH6HSWNncNGQPLiSGTvd1).
- **Built into the firmware** (Digifiz Next builds): served at `http://192.168.4.1/remote`, and at `/` while the **Remote as home page** setting is on (the default). The original page is always at `/classic`. See [Docs/DigifizRemote](../Docs/DigifizRemote/).

The Remote is shared with other Digifiz owners, so it stays generic: anything new is optional and off by default.

## Folder layout

| Path | What it is |
| --- | --- |
| `src/core.js` | The whole UI: cards, settings, live view, backup and restore, firmware install |
| `src/real.js` | Talks to a real cluster (WebSocket and HTTP) |
| `src/mock.js` | A simulated cluster, used by the demo and the tests |
| `src/launch.js` | Bookmarklet start-up (finds the cluster, shows start-up messages) |
| `build.js` | Builds the bookmarklet, the in-firmware page and the demo |
| `build_site.py`, `site_template.html` | Build the installer page and demo site |
| `test/server.js` | Mock cluster server on port 8765 |
| `test/params.json` | The settings table the mock serves (from the firmware's settings list) |
| `test/run*.py`, `test/site3.py` | Browser tests (Playwright for Python) |
| `test/run_all.sh` | Runs the whole regression set |
| `test/mobile_geom.py`, `test/mobile_shot.py`, `test/mobile_cmp.py` | Check a change leaves the phone layout alone: card-by-card layout, and full-page screenshots |

## Build

```
cd Remote
npm ci
npm run build
```

This writes:

- `build/bookmarklet.txt`: the bookmark text for Safari
- `build/native/remote.html`: the page the firmware embeds
- `build/demo.js`: the UI on a simulated cluster, for the installer page

`python3 build_site.py` then builds the installer site in `build/site/`.

## Keep the Remote and the firmware in sync

The firmware embeds a copy of the Remote at `ESP32/Digifiz/main/data/remote.html`, gzipped at build time. Every Remote change ships with a matching firmware build:

1. `npm run build`
2. `cp build/native/remote.html ../ESP32/Digifiz/main/data/remote.html`
3. Build and release the firmware.

`npm run check-sync` rebuilds the page and fails if the firmware copy differs. The **build_remote** workflow runs the same check on every push and pull request that touches the Remote.

## Tests

Start the mock cluster and run the suite:

```
pip install playwright
bash test/run_all.sh
```

The tests drive Chrome at `/usr/bin/google-chrome` against the mock cluster on `127.0.0.1:8765`. Each script prints what it saw and ends with `errors [...]`; an empty list means the page threw no errors. In `run10`, case 6 is an intentional timeout ("The cluster page didn't connect").

To check a change leaves the phone layout alone, run `python3 test/mobile_geom.py before.json` on the old build and `after.json` on the new one, then `python3 test/mobile_geom.py --cmp before.json after.json fastCard` (cards named at the end are skipped). `run32` covers the fast log's tuning features and the laptop layout; it waits for the mock drive's 40-second loop, so it takes about 3 minutes.

The firmware-install tests (`run13`, `run20`) look for release files in `Remote/dist/` (ignored by git). Put a firmware build there first, named as the test expects (for example `digifiz-next-remote-1.4.0-4mb.bin`).
