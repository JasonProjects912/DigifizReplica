# Digifiz Remote change log

Digifiz Remote is a phone control panel for the Digifiz Next cluster, plus a firmware build that has it built in. Three versions are published: 1.0, 1.2.9 and 1.4.0. 1.5.0 is committed on `main`; its release files follow once it has been tested in a car. All were built in December 2026, on top of [Sgw32/DigifizReplica](https://github.com/Sgw32/DigifizReplica).

Settings and the odometer carry over from stock firmware. Every new input, warning and display option is off until you turn it on.

## Where each version lives

| Version | Layout | Git tag | Branch | Built on | Release files |
| --- | --- | --- | --- | --- | --- |
| 1.5.0 | 4 MB | not yet | `main` | DigifizReplica 254e421 | Not yet |
| 1.5.0 | 8 MB | not yet | `main` | DigifizReplica 254e421 | Not yet |
| 1.4.0 | 4 MB | `remote-v1.4.0` | `remote-v1.0.24` | DigifizReplica v1.0.24 | Yes |
| 1.4.0 | 8 MB | `remote-v1.4.0-8mb` | `main` | DigifizReplica 254e421 | Yes |
| 1.2.9 | 4 MB | `remote-v1.2.9` | `remote-v1.0.24` | DigifizReplica v1.0.24 | Yes |
| 1.2.9 | 8 MB | `remote-v1.2.9-8mb` | `main` | DigifizReplica 254e421 | Yes |
| 1.0 | 4 MB | `remote-v1.0` | `main` | DigifizReplica 254e421 | Yes |

Each release has the OTA file (`digifiz-next-remote-<version>-<layout>.bin`), the patch against the upstream base, and `SHA256SUMS.txt`. The 1.4.0 release also has the stock images to go back to and `blank-otadata.bin` for a wired recovery. The 1.4.0 files were built on December 24, 2026; the 1.0 and 1.2.9 files were rebuilt from their tagged source on December 26, 2026. All use ESP-IDF v5.2.1.

Each entry lists everything added since the published version before it. Development builds in between weren't kept, so their changes are listed under the version that first published them.

## 1.5.0

Adds, since 1.4.0. Committed December 29, 2026. The firmware on `main` is the build installed that day on a Digifiz Next MK3 (4 MB layout); it hasn't been driven yet.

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
  - Columns for coolant, oil and outside temperature, pull number and mark number.
  - A summary of the pulls and marks at the end.
- Remote: an AFR map by rpm and boost after each save.
  - It leaves out decel fuel cut (off boost and leaner than AFR 16.5, plus the half second after).
  - An adjustable AFR delay lines each reading up with the rpm and boost it came from. The file always keeps the AFR as read.

**Laptop layout**

- On a wide window (1100 px and up) the cards go into two columns, or three from 1600 px. The fast log sits on top at full width. Cards are packed by height when the page loads, so a card that grows later only pushes its own column down.
- Live chart of rpm, boost and AFR while recording, with pulls shaded and marks drawn in.
- In Chrome or Edge, a fast recording can be written straight to a file as it records.
- Phones keep the single-column layout. The laptop changes leave the phone view as it was: card by card it's identical at 390, 430 and 820 px wide, apart from the fast log card.

**From the upstream-ready branch**

- **Remote as home page** setting, on by default. 192.168.4.1 opens the Remote while it's on. `/remote` always opens it, and the original page stays at `/classic`.
- The Remote's settings for every cluster type are in one shared block (`remote_params.h`). Settings are matched by name, so every 1.4.0 setting keeps its value.
- The 4 MB build moves from DigifizReplica v1.0.24 to 254e421, the same base as the 8 MB build. This brings in upstream's changes since v1.0.24, including:
  - corrected warning-signal polarity and more warning sources on the Next
  - the two-second start-up display check
  - the 1.8 bar oil pressure input inversion option
- Logging stays at the error level, so faults are easier to diagnose. 1.4.0 turned it off. Bluetooth stays off. The 4 MB image is 907,024 bytes of its 1,048,576-byte slot.

**Guides**

- The fast log, with what's in the file.
- How to leave mobile data on with an iPhone: a one-time setting on the phone, Configure IP › Manual with no router. Nothing changes on the cluster.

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
