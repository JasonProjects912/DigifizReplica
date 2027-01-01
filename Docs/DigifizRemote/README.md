# Digifiz Remote: notes for maintainers

This branch adds Digifiz Remote to the Digifiz Next firmware. Digifiz Remote is a phone control panel served by the cluster itself. The branch is built on `main` at 254e421 (December 23, 2026), so it merges without conflicts. Take all of it, or only the commits you want.

**Latest (December 31, 2026):** commit 10, published as Digifiz Remote 1.5.1, fixes settings that don't stick. It's a bug in the storage design this branch shares with your `main`: on a cluster whose 16 KB NVS partition has filled up, every settings save fails silently and the old values load at the next start, while the odometer keeps saving. The storage part applies to your `main` on its own. Details under [Settings that stick](#what-it-adds).

**Before that (December 30, 2026):** commits 8 and 9, published as Digifiz Remote 1.5.0. Commit 8 fixes sensor faults and negative settings in the shared code, and needs nothing else. Commit 9 adds an optional check engine light (the cluster reads its existing check-engine input once the engine has run, with a log of changes) and the Remote's other 1.5.0 changes; it needs commit 7. Each is easy to leave out. Details are under [What it adds](#what-it-adds) and [`/api/cel`](#apicel-commit-9). Before that, commit 7 added the fast log for tuning and a laptop layout.

Digifiz Remote was written for a Digifiz Next MK3 (4 MB layout) by an owner, Jason (GitHub: JasonProjects912), and it has been running on that cluster since December 2026. Owners can also run it as a bookmark in Safari or Chrome on stock firmware.

## Commits

| # | Commit | Stands alone? |
| --- | --- | --- |
| 1 | Fix a command buffer overflow, the first outside temperature reading, and late settings | Yes. Three small fixes; no new settings |
| 2 | Add Digifiz Remote to the Digifiz Next firmware | Needs 1 |
| 3 | Add Digifiz Remote guides and these notes | Docs only |
| 4 | Optional: turn off Bluetooth to make room in the 4 MB layout | Needs 2. Drop it to keep Bluetooth |
| 5–6, and the notes commits after 7 and 9 | Notes: what's been tested, and pointers to new commits | Docs only |
| 7 | Optional fast log for tuning, and a laptop layout for the Remote | Needs 2, and in the 4 MB layout also 4: with Bluetooth on the 4 MB build was already within 4.3 KB of full, and this adds about 13 KB. Drop it to leave the fast log out |
| 8 | Fix sensor faults and negative settings | Yes. Shared code (Next and ReFIZ); no new settings |
| 9 | Optional check engine light, and Remote 1.5.0 additions | Needs 7 (and 4 in the 4 MB layout). Adds about 7.6 KB. Drop it to leave the check engine light and the Remote's 1.5.0 changes out |
| 10 | Fix settings that don't stick: store only changed settings, keep the defaults in RAM, check every save, and report storage use | The storage fix (`params.c`, `params.h`, `xparam.c`, `xparam.h`, and the Save reply in `protocol.c`) applies to your `main` as it is: those files are unchanged by commits 1 to 9. The `/api/version` readout needs 2; the Remote changes need 9. Adds about 1.8 KB |

Every commit has been built. What was built and tested is under "What's been tested", below.

## What it adds

**Settings that stick (commit 10)**

The problem, in your `main` as much as in this branch:

- The NVS partition is 16 KB in both layouts: 4 pages of 126 entries of 32 bytes, of which NVS keeps one page free, so 378 entries hold data. It also holds the PHY calibration data (about 1.9 KB, `CONFIG_ESP_PHY_CALIBRATION_AND_DATA_STORAGE=y`), the Wi-Fi driver's configuration (`nvs.net80211`, more once a home network has been joined), the Wi-Fi page's own names and passwords (`storage`), `status`, `color_scheme` and, in this branch, small logs.
- `initEEPROM()` writes a full xparam image of every setting as `default` at every start (`if (1)`), and `saveParameters()` writes a second one as `store`. The image is 16 bytes a setting plus a 16-byte header: 2,464 bytes for the 4 MB Next at v1.0.24 (153 settings), about 2,530 at 254e421 (157), 2,896 with this branch (180).
- NVS writes a blob's new copy before erasing the old one, so rewriting `store` needs room for a third image. With no room, `nvs_set_blob()` returns `ESP_ERR_NVS_NOT_ENOUGH_SPACE`; its result wasn't checked, `PARAMETER_SAVE_PARAMS` had already been sent, and the old image loads at the next start. `status` is small and keeps saving, so the odometer survives, which is what owners report.
- Which clusters hit it depends on what else their NVS holds and how fragmented it is. An owner's Digifiz Next Mk2 (4 MB) on Remote 1.4.0 had it at every key-on without ever joining a home network; the owner's own Mk3 never has. In a host simulation on ESP-IDF 5.2.1's NVS code, with a partition filled like a cluster's, saves failed from about 157 settings up, and at 153 once the Wi-Fi driver had about six more keys stored. So stock 254e421 is likely affected on some clusters too.

The fix:

- `store` holds only the settings that differ from their defaults, in the unchanged image format (same magic; per setting the key, the value and its CRC). `xparam_table_from_blob()` already keeps the default for a setting missing from the image, so firmware from before the fix reads the compact image correctly, and moving between versions keeps the settings.
- `capture_defaults()` copies the compiled-in values (4 bytes a setting) before `store` loads. `load_defaults()` restores from that copy instead of the `default` key.
- At start `default` is erased if present, and an image that isn't compact is stored again once in the compact form, which frees about 90 entries on any cluster coming from earlier firmware.
- `saveParameters()` returns `esp_err_t`. If a write runs out of room it erases `default`, then the key's old value (the new one is in RAM), and tries again.
- The start-up saves (no image, an unreadable image, or shrinking) now run after `status` has loaded. Before, a missing or unreadable `store` saved `status` before loading it, which could write the odometer as zero.
- Save (`230 0`) replies after the write: `PARAMETER_SAVE_PARAMS` or `PARAMETER_STORE_FAILED`. The text command `save` says which.
- `xparam.c` no longer prints a line at start for every setting missing from the image (normal now). `xparam.h` declares `xparam_get_key()` and `xparam_get_value_crc()`.
- Readout: `/api/version` adds `nvs` (below), and the text command `storage` prints it. The Remote's Firmware card shows how full the storage is, the last save's result and how many settings are changed, and Save to cluster says when the cluster couldn't store a save.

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

**Sensor faults and negative settings (commit 8)**

- `adc.c`: a coolant or oil temperature outside -40 to 150 °C (oil 170 °C), or an outside temperature outside -45 to 75 °C, counts as a sensor fault (the fault count goes up and the value isn't updated) instead of a reading. Before, only an open sender (V0 ≥ 4092) or a short (R2 ≤ 0) did, so a corroded plug could read 160 °C and set off the coolant warning, or -60 °C outside.
- `adc.h`: `SENSOR_FAULTY_STEADY` (255, about 2.5 s of bad readings at the ADC loop's 100 Hz). The oil and outside temperature MFA pages (Next and ReFIZ) and the fuel, coolant and oil warning colours (Next) treat a sensor as faulty only at that count, as the coolant reading already did. A count of 1 used to show dashes, so a loose plug made them flicker.
- `/set_param`: a negative value goes through `int32_t`. `(uint32_t)valuedouble` is undefined for a negative double, so on the ESP32 a signed setting could be stored as 0. `xparam_set_value()` casts back to the setting's own type.

**Check engine light and the Remote's 1.5.0 changes (commit 9)**

- `cel.c` / `cel.h` (Next; stubs on the other displays) read the existing check-engine input (`checkEng`, low = lit, as `processCHECKEngine()` reads it: the ECU grounds its MIL wire, pin 20 of the Mk3 plug, pin 13 of the service connector on Mk1 and Mk2 boards). `displayUpdate` calls `celUpdate()` after it reads the inputs, 32 times a second; `processCHECKEngine()` runs once a second, too slowly to see the ECU flash it.
  - It's judged only once the engine has run (300 rpm, as for the wideband) for `cel_delay_s` (default 5 s), so the ECU's key-on bulb check and cranking don't count.
  - Off, on, or flashing (3 changes within 4 s; the ECU flashes it for a misfire bad enough to damage a catalyst). A steady change counts once the wire has held it for 2.5 s, and the wire must hold a level for 90 ms to count as a change.
  - A log of the last 16 changes in NVS (namespace `cel`, key `log`, 324 bytes), written from the 1 Hz loop and before sleep, only when it changed. Each has the clock, odometer, rpm, speed, boost and AFR. A light that's on at every start is logged once.
  - `GET /api/cel` (below) and the `cel_clear` command. One more URI handler (the server allows 24).
  - The upstream **Check engine action** setting and `processCHECKEngine()` are unchanged.
- `option_logo_cel` (default 0): the logo (LED 15) is dark, amber while the check engine light is on with the engine running, and flashing with it. The amber overrides the theme and light effects in `render_block_color()`.
- `remote_status` becomes version 8 (`cel`, `celw`, `celt`). Fast log readings keep the check engine state in bits 12-13 of `bmv`, so a reading is still 16 bytes.
- Boost: `boost_psi_low` (I16, default 0) is the pressure at the low-end voltage, for gauges that read vacuum. The MFA shows vacuum as 0; the Remote and the fast log show it negative.
- Wideband: read only with the engine running (300 rpm). Under the low end for over a minute (`WB_WARMUP_MS`) with the engine running is now `WB_ERROR`, instead of warming up for ever; with nothing connected the pin reads 0 V, under the low end.
- Remote: Check engine light card, a Live readings tile, the wiring check from the 32 Hz wire, and check engine columns in the drive and fast logs; the laptop layout grouped by purpose with links in the header; vacuum calibration and Zero from a fresh reading; the steady fault rule; readings keep coming while any part of the Boost, Wideband or Outside temperature card is on screen (they stopped when its tiles scrolled away); More › What's new.

**ReFIZ and NCA (commit 2)**

The new settings are added to `params_list_refiz.h` (which the NCA also uses) through one shared block, `remote_params.h`, so the shared code builds for every cluster type. The checked update, the start-up fallback and `/api/version` also work on every type, and the NCA gets its own `DFZ-DISPLAY-NCA` tag. The Remote page, `remote_status`, the boost and wideband MFA pages, the logo light and the boost "b" are Next only. Those settings exist on ReFIZ and NCA but do nothing there, and nothing has been tested on those clusters yet.

## Decisions for you

- **Home page.** "Remote as home page" (`option_remote_home`) defaults to 1, so the Remote opens at 192.168.4.1. To keep your page at `/` by default, change `.value = 1` to `0` in `params_list.h`. Owners can switch it either way from either page.
- **Bluetooth and the 4 MB layout.** Your `main` builds to 993,632 bytes for the 4 MB Next (with commit 1), out of a 1,048,576-byte slot. This branch adds about 50 KB, 40 KB of it the Remote page. That leaves 4.3 KB free, and IDF warns that the partition is nearly full. Commit 4 turns Bluetooth off: the 4 MB Next build drops to 894,240 bytes (150 KB free) and the ReFIZ to 839,296. Nothing in this branch uses Bluetooth. DigifizBLE broadcasts rpm, speed, gear and the clock, and lets a phone set the clock, so drop commit 4 if owners rely on it. The Remote's own releases also turn off logging (log level None), the error-name table and Enterprise Wi-Fi, which frees about 65 KB more. Those aren't in this branch, because they make faults harder to diagnose.
- **Version string.** Nothing here sets `PROJECT_VER`, so builds keep taking it from `git describe`, as they do now. The Remote only displays it.
- **Boost and wideband pins.** They read the existing intake-pressure (ADC Exp. pin 2, OUT+) and fuel-pressure (pin 4, OUT−) channels, with their own calibration settings. They don't use EXT_ANALOG1/2 from 8d64049. A cluster that uses those pins for your pressure sensors should leave **Boost input** and **Wideband input** at 0.
- **Fast log memory.** About 48 KB of RAM while Fast log is on, sized down or refused if memory is short. If you'd rather not offer it, drop commit 7: the Remote's fast log card and laptop layout come out with it.
- **Check engine light and "Additional signals".** In `additional_signals.c`, `getAdditionalCheckEngine()` treats a *high* `checkEng` bit as check engine on, while `processCHECKEngine()` (and commit 9) treat *low* as on, which is what an ECU grounding its MIL wire gives. With an ECU on the wire and Additional signals on, MFA1 would light while the ECU's light is off. Commit 9 doesn't touch that mode; it may be worth checking which polarity is meant.
- **Check engine log writes.** The log is written only when the light changes, so a few times a drive at most. A light that's on at every start isn't written again.
- **Settings storage.** All new settings are added by name, near the end of the lists. No existing setting moves, and nothing resets on update. "Fahreheit option" keeps its spelling, because settings are matched by name.
- **Storage size (commit 10).** A larger NVS partition would also fix the problem, but a partition table can't change over the air, so every cluster would need a wired flash. Commit 10 fits within the 16 KB every cluster already has. It keeps the image format, so nothing needs migrating and going back to older firmware keeps the settings. One thing to know if you take it: a setting whose default changes in a later build follows the new default unless the owner had changed it, because unchanged settings are no longer stored.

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
| Commits 8 and 9 builds (ESP-IDF v5.2.1) | Next 4 MB (914,688 bytes, 131 KB free) and 8 MB (916,720), and ReFIZ (840,544), all pass the image checks. Commit 8's files also compile on their own for the Next and the ReFIZ. A host test of `cel.c` covers the bulb check, cranking, the start delay, a light on at every start, flashing during and after the delay, clearing, and reading the log back from NVS |
| Commit 10, host test | `params.c`, `params.h` and `xparam.c` from the commit, compiled for Linux against ESP-IDF 5.2.1's NVS code, in a 16 KB partition filled like a cluster's (PHY calibration, Wi-Fi configuration with 20 or 60 extra keys, with and without a joined home network, colour scheme, logs). From a cluster already stuck on the old code, 20 key cycles of changes and saves with 171 and with 180 settings: every save stored, every setting and the odometer came back. Reset to defaults, and the old loader reading the compact image, checked too. Under AddressSanitizer |
| Commit 10 builds (ESP-IDF v5.2.1) | Next 4 MB (916,512 bytes, 129 KB free) and 8 MB (918,528), and ReFIZ (841,824). Remote suite passes, with `run36` for the failed save and the readout |
| Commit 10, real cluster | The same storage fix on Remote 1.4.0 (published as 1.4.1) cured a Digifiz Next Mk2 (4 MB) whose settings went back at every key-on, December 31, 2026. This branch's commit 10 as such hasn't run on a cluster yet |
| Commits 8 and 9, real cluster | Published as Digifiz Remote 1.5.0 and installed over Wi-Fi from the Remote on the Digifiz Next MK3 (4 MB layout) on December 30, 2026, with every setting kept. It starts and runs, and the Remote works. The check engine light hasn't been checked with the engine running yet, and boost and the wideband aren't wired yet |
| Remote | 30 browser tests against a simulated cluster (`Remote/test`), on the same Remote source. They include `run30` and `run32` for the fast log and the laptop layout. Layout checks (`test/mobile_geom.py`) compare the phone view card by card between builds |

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
| `boost_psi_low` | Boost psi at low end x10 | 0 | -150–0 | Pressure at the low-end voltage, psi x10: 0 for a gauge that starts at 0 psi, negative for one that reads vacuum (commit 9) |
| `option_logo_cel` | Logo light shows check engine | 0 | 0–1 | The logo as a check engine light: dark, amber while it's on with the engine running, flashing with it (commit 9) |
| `cel_delay_s` | Check engine start delay s | 5 | 1–30 | Seconds the engine must run before the check engine light counts (commit 9) |

### Web addresses (Digifiz Next)

| Address | What it is |
| --- | --- |
| `/` | The Remote or the original page, by "Remote as home page" |
| `/remote` | Digifiz Remote |
| `/classic` | The original page |
| `/api/version` | JSON: `project`, `version`, `date`, `time`, `idf`, `layout_mb` (from the partition table), `flash_mb`, `slot`, `edition`, `build` (the layout tag), `display`, `trial` (on trial under the start-up fallback). Commit 10 adds `nvs`: `ok`, `used`, `free`, `avail` (free less the page NVS keeps) and `total`, all in 32-byte entries; `store_bytes` (what a save writes now); `changed` (settings that differ from their defaults); `save` (the last save since start: `none`, `stored` or `failed`) |
| `/update` | Same upload as before, now checked first (chip, cluster type, layout, size) |
| `/api/cel` | The check engine light and its log (commit 9), JSON, below |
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
| `bmv` | u16 | Bits 0–11: boost pin mV. Bits 12–13: check engine light (commit 9: 0 engine off or inside the start delay, 1 off, 2 on, 3 flashing; 0 before commit 9) |
| `wmv` | u16 | Bits 0–11: wideband pin mV. Bits 12–13: wideband state (0 off, 1 warming up, 2 reading, 3 error). Bit 14: overboost warning. Bit 15: lean warning |

### New commands (Digifiz Next, over `/ws`)

| Command | Reply |
| --- | --- |
| `remote_status` (or `remote_status=0`) | One JSON line, below |
| `boost_reset=0` / `boost_reset=1` | Clears the peak since reset, the overboost count and the time in boost; `1` also clears the all-time peak |
| `wb_reset=0` | Clears the leanest reading and the lean warning count |
| `beep_test=0` | Beeps for 3 s |
| `cel_clear=0` | Clears the check engine log (commit 9). The state at that moment counts as already seen |
| `230 0` (Save) | Commit 10: replies after the write, `PARAMETER_SAVE_PARAMS` when stored, `PARAMETER_STORE_FAILED` when not |
| `storage` (text command) | Commit 10: NVS entries used, available and total, the settings image size, settings changed, and the last save's result. `save` now says whether it stored |

### `/api/cel` (commit 9)

`{"v":1,"state":2,"wire":1,"wait":0,"delay":5,"log":[[time,odo,state,flags,rpm,spd10,bst10,afr10,secs],...]}`, oldest first.

| Field | Meaning |
| --- | --- |
| `state` | 0 engine off or inside the start delay, 1 off, 2 on, 3 flashing |
| `wire` | 1 while the ECU grounds the wire (debounced), whatever the engine is doing |
| `wait` | Tenths of a second until it's judged, while the engine runs inside the start delay |
| `delay` | The start delay, s |
| log `time` | The cluster's clock in seconds, its own local time read as UTC (the firmware sets the clock with `mktime()` and no time zone); 0 if the clock wasn't set |
| log `odo` | Odometer, whole units as the cluster shows it |
| log `state`, `flags` | 1 went off, 2 came on, 3 flashing; flags bit 0: found that way when the start delay ended |
| log `rpm`, `spd10`, `bst10`, `afr10` | At that moment; speed x10 in the cluster's units, boost psi x10 (-32768 none), AFR x10 (0 none) |
| log `secs` | For flashing, how long it flashed (0 while it still is) |

### `remote_status`, version 8

| Field | Meaning |
| --- | --- |
| `v` | Format version (8 since commit 9, 7 before). The Remote turns features on by this number |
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
| `cel`, `celw`, `celt` | Check engine light (as `state` in `/api/cel`), the wire, and tenths of a second until it's judged (commit 9) |
| `sg` | The 23 digit codes the display is lighting, so the Remote can draw the cluster exactly |

## Guides for owners

- [User guide](user-guide.md): setting up and using the Remote, card by card
- [Boost gauge and wideband wiring](boost-and-wideband-wiring.md): an AEM X-Series gauge and wideband on the ADC Exp. plug, with a two-resistor divider, and gauges that read vacuum
