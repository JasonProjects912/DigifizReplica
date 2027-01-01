# Digifiz Remote change log

Digifiz Remote is a phone control panel for the Digifiz Next cluster, plus a firmware build that has it built in. Six versions are published: 1.0, 1.2.9, 1.4.0, 1.4.1 (a fix for 1.4.0, 4 MB layout only), 1.5.0 and 1.5.1, the latest. All were built in December 2026, on top of [Sgw32/DigifizReplica](https://github.com/Sgw32/DigifizReplica).

Settings and the odometer carry over from stock firmware. Every new input, warning and display option is off until you turn it on.

## Where each version lives

| Version | Layout | Git tag | Branch | Built on | Release files |
| --- | --- | --- | --- | --- | --- |
| 1.5.1 | 4 MB and 8 MB | `remote-v1.5.1`, `remote-v1.5.1-8mb` (one commit) | `main` | DigifizReplica 254e421 | Yes |
| 1.5.0 | 4 MB and 8 MB | `remote-v1.5.0`, `remote-v1.5.0-8mb` (one commit) | `main` | DigifizReplica 254e421 | Yes |
| 1.4.1 | 4 MB | None | None (patches in its release folder) | DigifizReplica v1.0.24 | Yes |
| 1.4.0 | 4 MB | `remote-v1.4.0` | `remote-v1.0.24` | DigifizReplica v1.0.24 | Yes |
| 1.4.0 | 8 MB | `remote-v1.4.0-8mb` | `main` | DigifizReplica 254e421 | Yes |
| 1.2.9 | 4 MB | `remote-v1.2.9` | `remote-v1.0.24` | DigifizReplica v1.0.24 | Yes |
| 1.2.9 | 8 MB | `remote-v1.2.9-8mb` | `main` | DigifizReplica 254e421 | Yes |
| 1.0 | 4 MB | `remote-v1.0` | `main` | DigifizReplica 254e421 | Yes |

Each release has the OTA file (`digifiz-next-remote-<version>-<layout>.bin`), the patch against the upstream base, and `SHA256SUMS.txt`. The 1.4.0, 1.4.1, 1.5.0 and 1.5.1 releases also have the stock images to go back to and `blank-otadata.bin` for a wired recovery. Both 1.5.1 files come from one commit, as do both 1.5.0 files; the 1.5.1 and 1.4.1 files were built on December 31, 2026, the 1.5.0 files on December 30, the 1.4.0 files on December 24, and the 1.0 and 1.2.9 files were rebuilt from their tagged source on December 26. All use ESP-IDF v5.2.1.

Each entry lists everything added since the published version before it. Development builds in between weren't kept, so their changes are listed under the version that first published them.

## 1.5.1

Released December 31, 2026, for every Digifiz Next (Mk1, Mk2 and Mk3 boards, 4 MB and 8 MB layouts). It is 1.5.0 with the settings-storage fix first shipped in 1.4.1, a storage readout, and nothing else. The fix is the same one that cured a Mk2 cluster on 1.4.0 on December 31, 2026; 1.5.1 itself is built and tested on simulated storage and in the Remote tests, not yet on a cluster.

The bug is in the storage design that every version so far shares with upstream DigifizReplica, so this entry explains it in full for anyone merging the fix. The code is its own commit on `upstream-ready` too (see the maintainer notes in `Docs/DigifizRemote/README.md` there).

**The problem: settings that don't stick**

- Settings live in the NVS partition, 16 KB in both layouts: 4 pages of 126 entries of 32 bytes. NVS always keeps one page free for itself, so 378 entries can hold data.
- The same partition holds the PHY calibration data (about 1.9 KB, with `CONFIG_ESP_PHY_CALIBRATION_AND_DATA_STORAGE`), the Wi-Fi driver's configuration (the cluster's own network, and a home network if one was joined), the odometer and trip memories (`status`), the colour scheme, the Wi-Fi page's own copy of its names and passwords, and small logs.
- `initEEPROM()` wrote a full image of every setting as `default` at every start (the `if (1)` in the stock code), and `saveParameters()` wrote a second full image as `store`. The xparam image is 16 bytes a setting plus a 16-byte header: 2,896 bytes each in 1.5.0 (180 settings), 2,752 in 1.4.0 (171) and 2,464 in stock v1.0.24 (153).
- NVS writes the new copy of a blob before it erases the old one, so rewriting `store` needs room for a third image. When there isn't room, `nvs_set_blob()` returns `ESP_ERR_NVS_NOT_ENOUGH_SPACE`. Nothing checked it, the reply to the Remote had already gone out, and the old image loaded at the next start. `status` is small and kept saving, which is exactly what owners saw: everything back to the old values except the odometer.
- Whether a cluster hits it depends on what else it has stored and how broken up its free space is. Some clusters never show it; others fail from the first save. It was reported on a Mk2 cluster on 1.4.0 (colours, 12-hour clock and fuel units back to default at every key-on) that had never joined a home network. In a simulation on ESP-IDF's own NVS code with a partition filled like a cluster's, saves failed from about 157 settings up, and at 153 once the Wi-Fi driver had a handful of keys stored.

**The fix**

- `store` holds only the settings that differ from their defaults, in the unchanged xparam image format (same magic; per setting the key, which is the CRC of its field name, the value and its CRC). A typical cluster stores a few hundred bytes instead of 2.9 KB. Firmware from before the fix reads it the way it always has: a setting missing from the image keeps its default.
- The defaults are taken from the compiled-in table at start, before `store` loads, and kept in RAM (4 bytes a setting). `load_defaults()` restores from them instead of reading the `default` key.
- At start, the `default` key is erased if it's there, and an image that isn't already compact is stored again once in the compact form. On a cluster coming from any earlier version that frees about 90 entries straight away.
- `saveParameters()` now returns `esp_err_t`. If a write still runs out of room, it erases `default`, then the old value of the key it's writing (the new value is in RAM), and tries again.
- Any save at start (no image, an unreadable image, or shrinking an old one) happens after `status` has loaded. The stock code saved before loading `status` when `store` was missing or unreadable, which could write the odometer as zero.
- Save (`230 0`) replies after the write: `PARAMETER_SAVE_PARAMS` when it stored, `PARAMETER_STORE_FAILED` when it didn't. The text command `save` says which.
- xparam no longer prints a line at start for every setting missing from the image, since that's now normal.
- `xparam.h` declares `xparam_get_key()` and `xparam_get_value_crc()`, which `params.c` uses to build the compact image.

**Storage readout (new)**

- `GET /api/version` adds `nvs`: `used`, `free`, `avail` (free less the page NVS keeps) and `total`, all in 32-byte entries; `store_bytes`, what a save writes now; `changed`, how many settings differ from their defaults; and `save`, the last save since start (`none`, `stored` or `failed`).
- The text command `storage` prints the same, and `help` lists it.
- Remote: the Firmware card has a **Settings storage** row: how full it is (used over used plus available), whether the last save was stored, and how many settings are changed. It turns red when a save failed or the storage is 95% full or more, and stays hidden for firmware that doesn't report it.
- Remote: if the cluster answers `PARAMETER_STORE_FAILED`, Save to cluster says "The cluster couldn't store your settings. They stay until the key goes off." and keeps Unsaved changes. This works with 1.4.1 too.

**Compatibility**

- Settings that were stored, the odometer and the colours carry over from every earlier version. Settings that never stored, because of this bug, need setting once more.
- Going back to an earlier version keeps the settings, which it reads from the compact image. That version then writes its full copies again, with the old problem.
- No new settings, and `remote_status` stays v8.
- Because unchanged settings are no longer stored, a setting whose default changes in a later firmware follows the new default, unless the owner had changed it.

**Tested**

- Host test: `params.c`, `params.h` and `xparam.c` from this commit, compiled for Linux against ESP-IDF 5.2.1's NVS code in a 16 KB partition filled like a cluster's (PHY calibration, the Wi-Fi configuration with 20 or 60 extra keys, with and without a joined home network, colour scheme, logs). Starting from a cluster already stuck on the old code, then 20 key cycles of setting changes and saves, with 171 and with 180 settings: every save stored, and every setting and the odometer came back. Reset to defaults, and the old loader reading the compact image, checked too. Run under AddressSanitizer.
- Remote: the regression suite, plus `run36` for the failed save, the readout, and firmware without the readout.
- Images: both layouts valid, with the layout and display tags and the 1.5.1 Remote built in. 4 MB 916,512 bytes in its 1 MB slot; 8 MB 918,528 bytes. ESP-IDF v5.2.1. The ReFIZ build compiles with the fix.
- On a real cluster: the same fix as 1.4.1, which cured the Mk2 cluster. 1.5.1 itself hasn't run on a cluster yet.

## 1.5.0

Adds, since 1.4.0. Released December 30, 2026, for every Digifiz Next (Mk1, Mk2 and Mk3 boards, 4 MB and 8 MB layouts). Installed on a Digifiz Next MK3 (4 MB layout) on December 30, 2026, and working; the fast log was tried there on December 29. The check engine light hasn't been checked with the engine running yet, and boost and the wideband aren't wired yet.

**Check engine light (new)**

The Digifiz has no check engine light of its own. The cluster has always had a check-engine input, though: pin 20 of the Mk3 cluster plug (the ECU's malfunction indicator lamp wire, which the ECU grounds to light it), and pin 13 of the service connector on Mk1 and Mk2 boards. 1.5.0 puts it to use.

- The cluster reads the wire 32 times a second (the upstream code read it once a second, too slowly to see it flash).
- It's judged only once the engine has run (tach at 300 rpm or more) for the **start delay**, a new setting, 5 seconds to start with (1 to 30). With the key on and the engine off the ECU lights it to check the bulb, and cranking can flicker it, so neither counts. Until then it's reported as engine off or starting.
- **Off, On or Flashing.** Three changes within 4 seconds is flashing: the ECU flashes it for a misfire bad enough to damage a catalyst. A steady change counts once the wire has held it for 2.5 seconds, so the start of a flash isn't logged as off and on.
- **Log** of the last 16 changes, kept in flash with the key off: came on, went off, or flashed (with how long), with the cluster's clock, odometer, rpm, speed, boost and AFR at that moment. A light that's on at every start, from a code you already know about, is logged once, not at every start. `GET /api/cel` serves it, and `cel_clear` clears it.
- **Logo light shows check engine**, a new setting, off by default: the PHL logo stays dark, lights amber while the check engine light is on with the engine running, and flashes with the ECU. The amber overrides the theme and light effects.
- The upstream **Check engine action** setting (blink the coolant indicator or the speed digits) is unchanged.
- Remote: **Check engine light** card in Warnings, with the state now, the ECU wire (lit or not, which also proves the wiring with the key on), the start delay, the log, Refresh and Clear log, and the logo switch. A **Check engine** tile in Live readings. The wiring check reads the 32-a-second wire. A `check_engine` column in the drive log and in the fast log, a summary of any flashing at the end of a fast log, and a red band on the laptop's live chart while it flashes.
- `remote_status` v8 adds `cel` (0 engine off or starting, 1 off, 2 on, 3 flashing), `celw` (the wire) and `celt` (time left before it's judged). The fast log keeps the state in bits 12-13 of the boost millivolts; each reading is still 16 bytes.

**Fast log for tuning (optional)**

- New **Fast log** setting, off by default. When it's on, the cluster keeps the last 30 seconds of rpm, speed, boost and AFR, about 100 readings a second, in RAM (about 48 KB, and nothing written to flash). `GET /api/flog` serves them in batches.
- Speed in the fast log comes straight from the speed sensor: unrounded, without the speedometer's smoothing, in the cluster's units (mph with Miles on).
- The cluster works out rpm and speed about 32 times a second, so in the fast log each of those values repeats for about 3 readings. Boost and AFR are read at every reading.
- Remote: Fast log card.
  - **Recording:** a whole-drive recording saves to the browser as it goes and offers to save after a reload. **Save last 30 s** works without recording.
  - **Marks:** a **Mark** button while recording, or the space bar or M on a computer.
  - **Pulls:** boost above a set level for at least 1 s is a numbered pull, kept with 3 s before and 2 s after. A shift dip under 1 s stays in the same pull. The card lists each pull with its rpm range, peak boost and leanest AFR.
  - **What gets saved:** the whole drive or just the pulls.
- Remote: what's in the file.
  - Chip or tune and notes go in the header, and the chip or tune goes in the file name.
  - Columns for coolant, oil and outside temperature, the check engine light, pull number and mark number.
  - A summary of the pulls, marks and any check engine flashing at the end.
- Remote: an AFR map by rpm and boost after each save.
  - It leaves out decel fuel cut (off boost and leaner than AFR 16.5, plus the half second after).
  - An adjustable AFR delay lines each reading up with the rpm and boost it came from. The file always keeps the AFR as read.

**Laptop layout**

- On a wide window (1100 px and up) the cards are grouped by what they're for: Tuning, Driving, Warnings, Calibration and sensors, Look and lights, Fuel and service, and Setup. Each group is two columns wide, or three from 1600 px, under its own heading, and the header has a link to each group. The fast log sits on top of Tuning at full width. Narrowing the window puts the single column back.
- Live chart of rpm, boost and AFR while recording, with pulls shaded, marks drawn in and check engine flashing in red.
- In Chrome or Edge, a fast recording can be written straight to a file as it records.
- Phones keep the single-column layout. Card by card the phone view is the same as 1.4.0 at 390, 430 and 820 px wide, apart from the new cards and rows.

**Boost**

- Gauges that also read vacuum: a new **Boost psi at low end x10** setting (0 by default, so a 0-15 psi gauge like the AEM 30-0309 works as before; -147 for a -30 inHg gauge). Vacuum shows as a negative pressure in the Remote and the fast log, and as 0 on the MFA.
- **Zero** asks the cluster for a fresh reading first. It used to use the reading on screen, which could be old (see the Remote fix below). For a vacuum gauge it keeps atmospheric at 0 psi.
- `/set_param` now stores negative values. It converted them to an unsigned number, which is undefined in C, so a negative setting could be stored as 0.

**Wideband**

- Read only with the engine running (tach at 300 rpm or more). The Remote shows **Engine off** until then.
- Under the low end of the range for over a minute with the engine running is now an error (**No signal**: check the wiring, the fuse and the controller's status light), instead of warming up for ever. That's what showed with no sensor connected. Over the high end is still the controller's sensor error.

**Sensor faults**

- A coolant or oil temperature outside -40 to 150 °C (oil to 170 °C), or an outside temperature outside -45 to 75 °C, counts as a sensor fault instead of a reading. Before, only a fully open or shorted sender did, so a corroded plug could show as an overheating engine or set off the warning.
- The fault flags must be steady (a count of 255, about 2.5 seconds of bad readings) before the oil and outside temperature MFA pages, the fuel digits and the warning colours show a fault, as the coolant reading already did. A loose plug no longer makes them flicker. The Remote follows the same rule.

**Remote fixes**

- Fixed a bug since 1.4.0: readings only kept coming while the Boost card's tiles were on screen, so in its calibration, or on the Wideband and Outside temperature cards, they could stop. They now keep coming while any part of the card is on screen.
- **More › What's new** lists the changes in this version, with a link to this change log.

**From the upstream-ready branch**

- **Remote as home page** setting, on by default. 192.168.4.1 opens the Remote while it's on. `/remote` always opens it, and the original page stays at `/classic`.
- The Remote's settings for every cluster type are in one shared block (`remote_params.h`). Settings are matched by name, so every 1.4.0 setting keeps its value.
- The 4 MB build moves from DigifizReplica v1.0.24 to 254e421, the same base as the 8 MB build. This brings in upstream's changes since v1.0.24, including:
  - corrected warning-signal polarity and more warning sources on the Next
  - the two-second start-up display check
  - the 1.8 bar oil pressure input inversion option
- Logging stays at the error level, so faults are easier to diagnose. 1.4.0 turned it off. Bluetooth stays off. The 4 MB image is 914,688 bytes of its 1,048,576-byte slot.

**Guides**

- The check engine light, the fast log with what's in the file, vacuum gauges and the wideband's statuses.
- How to leave mobile data on with an iPhone: a one-time setting on the phone, Configure IP › Manual with no router. Nothing changes on the cluster.

## 1.4.1

Released December 31, 2026, for the 4 MB layout only. It is 1.4.0 with one fix, for owners on 1.4.0 whose settings go back after a key cycle. A new install should use 1.5.1, which has the same fix. The files are in the `1.4.1/` folder on the `remote-release-files` branch, with the source as two patches, one against 1.4.0 and one against upstream v1.0.24. Installed on the 4 MB cluster it was made for on December 31, 2026, where it fixed the problem: settings now stay through a key cycle.

**Settings that stick**

- The problem: on some clusters every setting saved from the Remote (colours, the 12-hour clock, units) went back to the old values at the next key-on, while the odometer stayed. Settings share a 16 KB storage area with the cluster's Wi-Fi and radio calibration data. 1.4.0 kept two full copies of every setting there, 2.7 KB each, and a save needs room for a third while it writes. On a full area the save failed silently, and the Remote still said "Saved to cluster".
- Only settings changed from their defaults are stored, in the same format, so a few hundred bytes instead of 2.7 KB. Older firmware still reads it and keeps defaults for the rest.
- The stored copy of the defaults is removed at the first start; the defaults come from the firmware itself. Old settings are stored again in the small form once.
- If a save still runs out of room, the cluster frees the old copies and tries again.
- The odometer is read before any start-up save, so it can't be written over with zeros.
- The cluster answers Save only after the write: `PARAMETER_SAVE_PARAMS`, or `PARAMETER_STORE_FAILED` when it couldn't store the settings. The Remote then says so and keeps "Unsaved changes".
- The cluster no longer prints a line at start for every setting left at its default.

Nothing else changes: same features and settings as 1.4.0. Settings that never saved on 1.4.0 need setting once more after the update. 1.5.1 brings the same fix to 1.5, with a storage readout.

Tested: the new settings code on ESP-IDF's storage code in a 16 KB area filled like a cluster's (radio calibration, Wi-Fi with and without a home network, a cluster already stuck on 1.4.0), over 20 key cycles; reset to defaults; older firmware reading the new form; the Remote test suite and a new failed-save test.

## 1.4.0

Adds, since 1.2.9:

**Boost input (optional)**

- Boost input on ADC Exp. pin 2 or 4, for a boost gauge's 0–5 V output through a 10 kΩ / 15 kΩ divider (see the [wiring guide](Docs/DigifizRemote/boost-and-wideband-wiring.md)).
- Live boost, peak boost with its rpm, all-time peak, overboost count and time in boost, kept through key-off. `boost_reset` command.
- MFA boost page after outside temperature (`b7.45`: psi with Miles on, bar with it off), with the "b" optional.
- Overboost warning: the MFA switches to the boost page and flashes it in the warning colour.
- Remote: Boost card with input pin, calibration and zero, live boost and pin voltage, peaks, and a boost column in the drive log.

**Wideband input (optional)**

- Wideband input on ADC Exp. pin 2 or 4, with the AEM X-Series Inline (30-0310) calibration built in.
- MFA wideband page after the boost page: AFR with Miles on (`14.70`), lambda with Miles off (`L1.00`), dashes while the sensor warms up or reports a fault.
- Lean-under-boost warning, checked ahead of overboost, and the leanest reading under boost with its boost and rpm. `wb_reset` command.
- Remote: Wideband card and an AFR or lambda column in the drive log.

**Outside temperature**

- Remote: Outside temperature card. Pick the sensor (MK1/MK2 171 919 379 A, MK3 357 919 379 A, MK4 and later 1J0 919 379 A), see what each would read, and calibrate to a thermometer. A second calibration at least 18 °F apart also sets the sensor's curve. Off by default.
- The firmware reports the sensor's resistance live, and the reading restarts from the sensor when its calibration changes.
- Fixed a stock bug: `processFirstAmbientTemperature()` stored 1/T instead of degrees, so the reading started near 0 °C at every key-on.

**Live view and settings**

- The live view copies the exact digits the cluster lights, MFA flashing included. Lamps the cluster can't report are drawn as outlines.
- The Colour theme and Style builder drawings follow the cluster.
- Settings changed from the Remote (`/set_param`) take effect at once. Stock applied sensor settings only at the next key-on.
- Command line buttons: About (`about 0`), sensor resistances (`ntc_r 0`) and raw inputs (`adc 0`); Enter sends.
- `remote_status` v7 (adds boost, wideband, the lit digits and the outside temperature sensor's resistance).
- Decimal point fix.

## 1.2.9

Adds, since 1.0:

**Live data**

- `remote_status`: one request reports readings, switches and lamps.
- Live readings with no-signal detection for an open or shorted sender, peaks for each drive, and a drive log saved as a spreadsheet.
- Live view: a drawing of the cluster as it is now, at 2, 5 or 10 updates a second.

**Checks**

- Wiring check that lights each switch and lamp as you flip it, and a display test.
- A cluster-type and layout tag in every image (`DFZ-DISPLAY-NEXT`, `DFZ-LAYOUT-4MB` or `DFZ-LAYOUT-8MB`). The firmware and the Remote both refuse a file that doesn't match the cluster.

**Driving**

- Trip computer for both MFA memories, fuel log with real mpg and range left, service reminders by mileage and a speed warning.
- Engine size and a calibration percentage for the economy estimate.
- Beeper switch for low oil pressure, and an optional overheat beep with a test button (`beep_test`).

**Look**

- Coolant bar colour zones, and tach colour zones set from the rev limiter.
- Curved cluster face in the Style builder.
- Parked light show that turns itself off when the engine runs.

**Space and fixes**

- Bluetooth turned off: it took 138 KB of flash and nothing used it. Flash space cleanup (USB error messages, the error-name table, Enterprise Wi-Fi, the Wi-Fi page compressed). The 4 MB build went from 22.4 KB free to 236 KB free. See [where the 4 MB space goes](Docs/DigifizRemote/flash-space-4mb.md).
- Fix for new Remote cards that stayed hidden.

## 1.0

The first Remote firmware.

- Digifiz Remote is built into the firmware (gzipped) and opens at 192.168.4.1 with no bookmark. The original page moves to 192.168.4.1/classic.
- 12-hour clock option (9:41 instead of 09:41).
- Logo light switch.
- Six colour themes.
- Checked firmware installs with a backup first. After 5 failed starts, the cluster falls back to the previous firmware on its own (`ota_guard`).
- Overlong commands no longer overwrite memory.

## Before 1.0: the Remote as a bookmark

The Remote started as a Safari bookmark that runs on stock firmware, and it still does. It has:

- an installer page and a demo on a simulated cluster
- backup and restore of every setting
- MFA next page, reset and memory 1/2 from the phone
- clock set in one tap, odometer read and set, trip reset
- speedo and tach calibration from what the cluster shows and the true value
- rev-limit setup for the tach's red zone and shift flash
- colour themes, the Style builder and a warning colour that stays visible on any theme
- coolant and oil temperature warnings, a low-fuel colour, and gear flash that learns your gears
- every setting with search, plus units, brightness, tank size and Wi-Fi auto off

The bookmark is set up from the [Digifiz Remote page](https://claude.ai/artifact/4yH6HSWNncNGQPLiSGTvd1). Its source is in [Remote/](Remote/).
