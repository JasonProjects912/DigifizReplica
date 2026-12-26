# Digifiz Remote change log

Digifiz Remote is a phone control panel for the Digifiz Next cluster, plus a firmware build that has it built in. This file lists every version. All of them were built in December 2026, on top of [Sgw32/DigifizReplica](https://github.com/Sgw32/DigifizReplica).

Settings and the odometer carry over from stock firmware. Every new input, warning and display option is off until you turn it on.

## Where each version lives

| Version | Layout | Git tag | Branch | Built on | Release files |
| --- | --- | --- | --- | --- | --- |
| 1.4.0 | 4 MB | `remote-v1.4.0` | `remote-v1.0.24` | DigifizReplica v1.0.24 | Yes |
| 1.4.0 | 8 MB | `remote-v1.4.0-8mb` | `main` | DigifizReplica 254e421 | Yes |
| 1.2.9 | 4 MB | `remote-v1.2.9` | `remote-v1.0.24` | DigifizReplica v1.0.24 | Yes |
| 1.2.9 | 8 MB | `remote-v1.2.9-8mb` | `main` | DigifizReplica 254e421 | Yes |
| 1.0 | 4 MB | `remote-v1.0` | `main` | DigifizReplica 254e421 | Yes |

Each release has the OTA file (`digifiz-next-remote-<version>-<layout>.bin`), the patch against the upstream base, and `SHA256SUMS.txt`. The 1.4.0 release also has the stock images to go back to and `blank-otadata.bin` for a wired recovery. The 1.0 and 1.2.9 files were rebuilt from their tagged source on December 26, 2026, with ESP-IDF v5.2.1.

The other versions below shipped as builds during development, but their exact source wasn't kept, so they have no tag or files. Their changes are all in the 1.2.9 and 1.4.0 source.

## 1.4.0, rebuilt (December 24, 2026)

Same version number, replacing the first 1.4.0 files.

- **Outside temperature card** in the Remote: pick the sensor (MK1/MK2 171 919 379 A, MK3 357 919 379 A, MK4 and later 1J0 919 379 A), see what each would read, and calibrate to a thermometer. A second calibration at least 18 °F apart also sets the sensor's curve. Off by default.
- Firmware reports the outside temperature sensor's resistance live (`remote_status` v7, `"ar"`).
- Settings changed from the Remote (`/set_param`) take effect at once. Stock applied sensor settings only at the next key-on.
- The outside temperature reading restarts from the sensor when its calibration changes.
- Fixed a stock bug: `processFirstAmbientTemperature()` stored 1/T instead of degrees, so the reading started near 0 °C at every key-on.
- Command line buttons in the Remote: About (`about 0`), sensor resistances (`ntc_r 0`) and raw inputs (`adc 0`); Enter sends.

## 1.4.0

- **Optional wideband input** on ADC Exp. pin 2 or 4, with the AEM X-Series Inline (30-0310) calibration built in.
- MFA wideband page after the boost page: AFR with Miles on (`14.70`), lambda with Miles off (`L1.00`), dashes while the sensor warms up or reports a fault.
- Lean-under-boost warning, checked ahead of overboost, and the leanest reading under boost with its boost and rpm. `wb_reset` command.
- Remote: Wideband card and an AFR or lambda column in the drive log. `remote_status` v6.

## 1.3.1

- `remote_status` v5 reports the exact digits the cluster lights, so the live view matches it digit for digit, MFA flashing included. Lamps the cluster can't report are drawn as outlines.
- Optional "b" on the MFA boost page.
- Overboost switches the MFA to the boost page and flashes it in the warning colour instead of flashing the tach.

## 1.3.0

- **Optional boost input** on ADC Exp. pin 2 or 4, for a boost gauge's 0–5 V output through a 10 kΩ / 15 kΩ divider (see the [wiring guide](Docs/DigifizRemote/boost-and-wideband-wiring.md)).
- Live boost, peak boost with its rpm, all-time peak, overboost count and time in boost, kept through key-off. `boost_reset` command.
- MFA boost page after outside temperature (`b7.45`: psi with Miles on, bar with it off) and an overboost warning.
- Remote: Boost card with input pin, calibration and zero, live boost and pin voltage, peaks, and a boost column in the drive log.
- The Colour theme and Style builder drawings follow the cluster.
- Decimal point fix.

## 1.2.9

- Live view: a drawing of the cluster as it is now, at 2, 5 or 10 updates a second.

## 1.2.8

- Curved cluster face in the Style builder.

## 1.2.7

- Tach colour zones in the Style builder, set from the rev limiter.

## 1.2.6

- Bluetooth turned off: it took 138 KB of flash and nothing used it. Flash space cleanup (USB error messages, the error-name table, Enterprise Wi-Fi, the Wi-Fi page compressed). The 4 MB build went from 22.4 KB free to 236 KB free. See [where the 4 MB space goes](Docs/DigifizRemote/flash-space-4mb.md).

## 1.2.5

- Coolant bar colour zones.

## 1.2.3

- A cluster-type and layout tag in every image (`DFZ-DISPLAY-NEXT`, `DFZ-LAYOUT-4MB` or `DFZ-LAYOUT-8MB`). The firmware and the Remote both refuse a file that doesn't match the cluster.

## 1.2.2

- Fix for new Remote cards that stayed hidden.

## 1.2

- `remote_status`: one request reports readings, switches and lamps.
- Live readings with no-signal detection for an open or shorted sender, peaks for each drive, and a drive log saved as a spreadsheet.
- Wiring check that lights each switch and lamp as you flip it, and a display test.
- Trip computer for both MFA memories, fuel log with real mpg and range left, service reminders by mileage and a speed warning.
- Beeper switch for low oil pressure, optional overheat beep with a test button (`beep_test`).
- Parked light show that turns itself off when the engine runs.
- Engine size and a calibration percentage for the economy estimate.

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
