# Digifiz Remote: notes for maintainers

This branch adds Digifiz Remote to the Digifiz Next firmware. Digifiz Remote is a phone control panel served by the cluster itself. The branch is built on `main` at 254e421 (December 23, 2026), so it merges without conflicts. Take all of it, or only the commits you want.

**Latest (December 29, 2026):** commit 7 adds an optional fast log for tuning, off by default, and a laptop layout for the Remote. It's the last commit, so it's easy to leave out. Details are under [What it adds](#what-it-adds) and [`/api/flog`](#apiflog-commit-7).

Digifiz Remote was written for a Digifiz Next MK3 (4 MB layout) by an owner, Jason (GitHub: JasonProjects912), and it has been running on that cluster since December 2026. Owners can also run it as a bookmark in Safari or Chrome on stock firmware.

## Commits

| # | Commit | Stands alone? |
| --- | --- | --- |
| 1 | Fix a command buffer overflow, the first outside temperature reading, and late settings | Yes. Three small fixes; no new settings |
| 2 | Add Digifiz Remote to the Digifiz Next firmware | Needs 1 |
| 3 | Add Digifiz Remote guides and these notes | Docs only |
| 4 | Optional: turn off Bluetooth to make room in the 4 MB layout | Needs 2. Drop it to keep Bluetooth |
| 5–6, 8 on | Notes: what's been tested, and pointers to new commits | Docs only |
| 7 | Optional fast log for tuning, and a laptop layout for the Remote | Needs 2, and in the 4 MB layout also 4: with Bluetooth on the 4 MB build was already within 4.3 KB of full, and this adds about 13 KB. Drop it to leave the fast log out |

Every commit has been built. What was built and tested is under "What's been tested", below.

## What it adds

**On every cluster type (commit 1)**

- Overlong or multi-command WebSocket messages can no longer write past `cmd_buffer` (`protocol.c`).
- The outside temperature no longer starts near 0 °C at every key-on: `processFirstAmbientTemperature()` stored 1/T instead of degrees (`adc.c`).
- Settings changed through `/set_param` take effect at once, as the protocol commands already do, instead of at the next key-on.

**Digifiz Next (commit 2)**

- Digifiz Remote is built in (`main/data/remote.html`, gzipped at build time to about 40 KB, and only in Digifiz Next builds). It opens at 192.168.4.1 while **Remote as home page** is on, and is always at `/remote`. The original page is always at `/classic`.
- Safer over-the-air updates. `/update` checks a file before writing anything: chip, cluster type, partition layout and size. It cancels cleanly on failure and gives up on a stalled upload. A start-up fallback (`ota_guard.c`) goes back to the previous firmware after 5 starts that don't stay up for 20 s with the web server running.
- Every image carries a cluster-type tag and a layout tag (`DFZ-DISPLAY-NEXT`, `DFZ-LAYOUT-4MB` / `DFZ-LAYOUT-8MB`). These are what the update check and the Remote read.
- `/api/version` reports the version, build date, layout, flash size, running slot and cluster type.
- The `remote_status` command returns everything the Remote shows in one reply (format below).
- 12-hour clock and logo light settings.
- An optional overheat beep, and the `beep_test` command.
- Engine size and a calibration percentage for the economy estimate. It used a fixed 1.6 L.
- Optional boost input: MFA boost page, peaks kept through key-off, overboost warning. Off by default.
- Optional wideband input: MFA AFR or lambda page, warm-up and fault detection, lean-under-boost warning. Off by default.
- `DIGIFIZ_PARTITION_LAYOUT_MB` can be set on the command line (`idf.py -DDIGIFIZ_PARTITION_LAYOUT_MB=8 build`). The default is still 4.
- The Wi-Fi settings page is stored gzipped, like the main page. That saves about 3 KB.

**Fast log and laptop layout (commit 7)**

- A new **Fast log** setting (`fast_log`, Next only), off by default. When it's on, `fastlog.c` allocates a RAM ring the first time it's needed and `adcLoop` adds a reading after each pass, about 100 a second. The ring holds 3000 readings × 16 bytes (about 48 KB, 30 s). It falls back to 2000, 1000 or 500 readings if that would leave less than 48 KB free, and doesn't start at all if 500 won't fit. Nothing is written to flash, and with the setting off nothing is allocated.
- `GET /api/flog` serves the readings in binary, in batches (format below). The Remote downloads them while it records.
- `speedometer.c` gains `readLastSpeedHz()`: the speed sensor's pulse rate before it's rounded to whole Hz. The fast log uses it for an unsmoothed speed in the cluster's units. Nothing else changes in the shared code.
- The Remote's Fast log card:
  - records a whole drive, saving to the browser as it goes, or saves the last 30 s
  - takes marks and numbers pulls (boost above a set level for at least 1 s)
  - can keep just the pulls
  - puts a chip or tune name and notes in the CSV, with oil and outside temperature columns
  - shows an AFR map by rpm and boost that leaves out decel fuel cut, with an adjustable AFR delay
- On a wide window (1100 px and up) the Remote puts its cards in two or three columns, with the fast log on top. While recording it shows a live chart, the space bar or M marks, and Chrome and Edge can write straight to a file. Phones keep the single column: card by card the phone layout is the same as before this commit, apart from the fast log card.
- The user guide gains the fast log, and a one-time iPhone setting that lets an owner leave mobile data on while on the cluster's Wi-Fi (Configure IP › Manual, no router). That's a phone setting, so nothing changes on the cluster.

**ReFIZ and NCA (commit 2)**

The new settings are added to `params_list_refiz.h` (which the NCA also uses) through one shared block, `remote_params.h`, so the shared code builds for every cluster type. The checked update, the start-up fallback and `/api/version` also work on every type, and the NCA gets its own `DFZ-DISPLAY-NCA` tag. The Remote page, `remote_status`, the boost and wideband MFA pages, the logo light and the boost "b" are Next only. Those settings exist on ReFIZ and NCA but do nothing there, and nothing has been tested on those clusters yet.

## Decisions for you

- **Home page.** "Remote as home page" (`option_remote_home`) defaults to 1, so the Remote opens at 192.168.4.1. To keep your page at `/` by default, change `.value = 1` to `0` in `params_list.h`. Owners can switch it either way from either page.
- **Bluetooth and the 4 MB layout.** Your `main` builds to 993,632 bytes for the 4 MB Next (with commit 1), out of a 1,048,576-byte slot. This branch adds about 50 KB, 40 KB of it the Remote page. That leaves 4.3 KB free, and IDF warns that the partition is nearly full. Commit 4 turns Bluetooth off: the 4 MB Next build drops to 894,240 bytes (150 KB free) and the ReFIZ to 839,296. Nothing in this branch uses Bluetooth. DigifizBLE broadcasts rpm, speed, gear and the clock, and lets a phone set the clock, so drop commit 4 if owners rely on it. The Remote's own releases also turn off logging (log level None), the error-name table and Enterprise Wi-Fi, which frees about 65 KB more. Those aren't in this branch, because they make faults harder to diagnose.
- **Version string.** Nothing here sets `PROJECT_VER`, so builds keep taking it from `git describe`, as they do now. The Remote only displays it.
- **Boost and wideband pins.** They read the existing intake-pressure (ADC Exp. pin 2, OUT+) and fuel-pressure (pin 4, OUT−) channels, with their own calibration settings. They don't use EXT_ANALOG1/2 from 8d64049. A cluster that uses those pins for your pressure sensors should leave **Boost input** and **Wideband input** at 0.
- **Fast log memory.** About 48 KB of RAM while Fast log is on, sized down or refused if memory is short. If you'd rather not offer it, drop commit 7: the Remote's fast log card and laptop layout come out with it.
- **Settings storage.** All new settings are added by name, near the end of the lists. No existing setting moves, and nothing resets on update. "Fahreheit option" keeps its spelling, because settings are matched by name.

## What's been tested

| What | Result |
| --- | --- |
| This branch, real cluster | GitHub's build of commit 4 (all four commits, Bluetooth off), installed over Wi-Fi from the Remote on December 26, 2026, on a Digifiz Next MK3 with the 4 MB layout. It starts and runs, the Remote opens at 192.168.4.1, and the Firmware card reads the build as Digifiz Remote firmware, Digifiz Next, 4 MB layout |
| A second owner's cluster | The published Remote firmware 1.4.0 (the same firmware changes as this branch, with Bluetooth and logging off) and the Remote, installed by that owner from the release files and reported working with no problems, December 28, 2026. Cluster model and layout not recorded |
| Without commit 4 (Bluetooth on), real cluster | Not yet. It builds, with 4.3 KB free in the 4 MB layout |
| Digifiz Next MK3, 4 MB layout, real cluster | Remote 1.4.0 running since December 24, 2026: settings, outside temperature calibration, firmware install over Wi-Fi. That build has the same firmware changes as this branch, without the shared settings block and the home page setting, and with Bluetooth and logging off |
| Boost and wideband with real sensors | Not yet. Tested with the Remote's simulated cluster and host tests of the conversion code |
| 8 MB layout on a real cluster | Not yet. Builds and passes the image checks |
| ReFIZ, NCA | Build only |
| This branch's builds (ESP-IDF v5.2.1) | Next 4 MB and 8 MB, ReFIZ and NCA at commit 2; Next 4 MB and ReFIZ at commit 1 alone; Next 4 MB and 8 MB and ReFIZ with commit 4. All build, and the images pass `esptool image_info` and carry the right tags |
| Upstream host tests (`ESP32/Digifiz/tests`) | All seven C and Python groups pass on this branch, including the startup check for all three variants and the block colour test that loads the settings list. The web page tests weren't run; this branch doesn't change `digifiz_ws_connect.html` |
| Commit 7, real cluster | The same firmware as this branch with commit 7, installed over Wi-Fi on the Digifiz Next MK3 (4 MB layout) on December 29, 2026, with every 1.4.0 setting kept. The Remote was opened in Chrome on a laptop. Not driven yet, and boost and wideband are off on that cluster for now |
| Commit 7 builds (ESP-IDF v5.2.1) | Next 4 MB (907,024 bytes, 138 KB free) and 8 MB, and ReFIZ, all pass the image checks |
| Remote | 27 browser tests against a simulated cluster (`Remote/test`), on the same Remote source. They include `run30` and `run32` for the fast log and the laptop layout. Layout checks (`test/mobile_geom.py`) compare the phone view card by card between builds |

## Building

Builds work the same way as before. `build_digifiz_next`, `Build ReFIZ` and the release workflow need no changes. The firmware embeds a copy of the Remote, so a Remote change ships with a firmware build:

```
cd Remote && npm ci && npm run build
cp build/native/remote.html ../ESP32/Digifiz/main/data/remote.html
```

The `build_remote` workflow rebuilds the Remote on every push or pull request that touches it, and fails if the firmware's copy differs. `Remote/README.md` has the source layout and the tests. The installer page template (`Remote/site_template.html`) links to a hosted install guide; change that link if you host the page yourself.

## Reference

### New settings

Added through `DIGIFIZ_REMOTE_PARAMS` in `remote_params.h`, except the last, which is Next only, in `params_list.h`.

| Setting | Name shown | Default | Range | What it does |
| --- | --- | --- | --- | --- |
| `option_clock_12h` | 12-hour clock | 0 | 0–1 | Show the clock as 1:00-12:59 instead of 0:00-23:59 |
| `option_logo_light` | Logo light | 1 | 0–1 | Light the logo (PHL/VDO) on the faceplate |
| `option_coolant_beeper` | Overheat beeper | 0 | 0–1 | Also beep while the coolant warning is on (needs the beeper on) |
| `engine_cc` | Engine size cc | 1600 | 500–8000 | Engine displacement used by the economy estimate |
| `economy_cal` | Economy calibration % | 100 | 50–200 | Scales the economy estimate; set it from real fill-ups |
| `boost_input` | Boost input | 0 | 0–2 | 0=off, 1=ADC Exp. pin 2 (OUT+), 2=ADC Exp. pin 4 (OUT-). Needs a divider so the pin stays under 3.3 V |
| `boost_mv_low` | Boost mV at 0 psi | 300 | 0–3300 | Pin voltage at 0 psi, mV |
| `boost_mv_high` | Boost mV at full scale | 2700 | 0–3300 | Pin voltage at the full-scale pressure, mV |
| `boost_psi_high` | Boost full scale psi x10 | 150 | 10–1000 | Pressure at the full-scale voltage, psi x10 (150 = 15.0 psi) |
| `boost_warn` | Overboost psi x10 | 100 | 0–1000 | Above this the MFA shows boost and flashes in the warning colour (0 = off) |
| `boost_letter` | Boost page b | 1 | 0–1 | 1 = the MFA boost page starts with a b (b7.45), 0 = no letter |
| `wb_input` | Wideband input | 0 | 0–2 | 0=off, 1=ADC Exp. pin 2 (OUT+), 2=ADC Exp. pin 4 (OUT-). Needs a divider |
| `wb_mv_low` | Wideband mV at low end | 300 | 0–3300 | Pin voltage at the low-end AFR, mV |
| `wb_mv_high` | Wideband mV at high end | 2700 | 0–3300 | Pin voltage at the high-end AFR, mV |
| `wb_afr_low` | Wideband AFR at low end x100 | 850 | 500–3000 | Gasoline AFR at the low-end voltage, x100 (AEM 30-0310: 8.50) |
| `wb_afr_high` | Wideband AFR at high end x100 | 1800 | 500–3000 | Gasoline AFR at the high-end voltage, x100 (AEM 30-0310: 18.00) |
| `wb_lean` | Lean warning AFR x100 | 0 | 0–3000 | Warn when leaner than this under boost for half a second (0 = off) |
| `wb_lean_boost` | Lean warning above boost psi x10 | 30 | 0–1000 | The lean warning and the leanest reading count above this boost |
| `option_remote_home` | Remote as home page | 1 | 0–1 | 1 = the Remote opens at 192.168.4.1, 0 = the original page does (Next only) |
| `fast_log` | Fast log | 0 | 0–1 | 1 = keep the last 30 s of rpm, speed, boost and AFR at about 100 readings a second in RAM for the Remote (about 48 KB; Next only, commit 7) |

### Web addresses (Digifiz Next)

| Address | What it is |
| --- | --- |
| `/` | The Remote or the original page, by "Remote as home page" |
| `/remote` | Digifiz Remote |
| `/classic` | The original page |
| `/api/version` | JSON: `project`, `version`, `date`, `time`, `idf`, `layout_mb` (from the partition table), `flash_mb`, `slot`, `edition`, `build` (the layout tag), `display`, `trial` (on trial under the start-up fallback) |
| `/update` | Same upload as before, now checked first (chip, cluster type, layout, size) |
| `/api/flog?from=N&max=M` | Fast log readings (commit 7), binary, below. `from` is the sequence number to start at (4294967295 returns none, just the header); `max` is up to 400 (default 250) |

### `/api/flog` (commit 7)

Little-endian. A 24-byte header, then `count` readings of 16 bytes each.

| Header field | Type | Meaning |
| --- | --- | --- |
| `magic` | 4 chars | `DFL1` |
| `head` | u32 | Readings taken since start-up (the sequence number of the next one) |
| `first` | u32 | Sequence number of the first reading in this reply. It's later than `from` when older readings have dropped out of the ring |
| `count` | u16 | Readings in this reply |
| `cap` | u16 | Readings the ring holds; 0 when Fast log is off or not allocated yet |
| `sample_bytes` | u16 | 16 |
| `flags` | u16 | Bit 0: Fast log on. Bit 1: the ring couldn't be allocated |
| `free_heap` | u32 | Free memory, bytes |

| Reading field | Type | Meaning |
| --- | --- | --- |
| `t_ms` | u32 | Milliseconds since start-up |
| `rpm` | u16 | rpm, as the cluster works it out (about 32 times a second) |
| `spd10` | u16 | Speed x10 from the sensor, unsmoothed, in the cluster's units (mph with Miles on) |
| `bst100` | i16 | Boost, psi x100; -32768 when the boost input is off |
| `afr100` | u16 | Gasoline AFR x100; 0 when the wideband is off, warming up or in error |
| `bmv` | u16 | Boost pin, mV |
| `wmv` | u16 | Bits 0–11: wideband pin mV. Bits 12–13: wideband state (0 off, 1 warming up, 2 reading, 3 error). Bit 14: overboost warning. Bit 15: lean warning |

### New commands (Digifiz Next, over `/ws`)

| Command | Reply |
| --- | --- |
| `remote_status` (or `remote_status=0`) | One JSON line, below |
| `boost_reset=0` / `boost_reset=1` | Clears the peak since reset, the overboost count and the time in boost; `1` also clears the all-time peak |
| `wb_reset=0` | Clears the leanest reading and the lean warning count |
| `beep_test=0` | Beeps for 3 s |

### `remote_status`, version 7

| Field | Meaning |
| --- | --- |
| `v` | Format version (7). The Remote turns features on by this number |
| `rpm`, `spd`, `cool`, `oil`, `amb`, `fuel` | Readings; -999 means no reading |
| `odo`, `up` | Odometer and uptime |
| `in`, `lamp` | Input register bits and lamp states |
| `flt` | Sensor faults: coolant, oil, fuel, air |
| `trip` | Both MFA memories: distance, average speed, duration, average consumption |
| `blk`, `mfa` | MFA memory and page shown |
| `map`, `econ` | Intake pressure (-1 without the consumption sensor) and economy estimate |
| `clk` | Minutes since midnight |
| `bst`, `bmv`, `bpk`, `bov`, `bt`, `bon` | Boost (psi), pin mV, peaks (peak x10, its rpm, all-time x10, its rpm), overboost count, seconds in boost, overboost now |
| `wb`, `wbs`, `wbmv`, `wbk`, `wbn`, `wbl` | AFR, sensor state, pin mV, leanest (AFR x100, boost x10, rpm), lean warning count, lean warning now |
| `ar` | Outside temperature sensor resistance, ohms |
| `sg` | The 23 digit codes the display is lighting, so the Remote can draw the cluster exactly |

## Guides for owners

- [User guide](user-guide.md): setting up and using the Remote, card by card
- [Boost gauge and wideband wiring](boost-and-wideband-wiring.md): an AEM X-Series gauge and wideband on the ADC Exp. plug, with a two-resistor divider
