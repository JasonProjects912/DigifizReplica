# Digifiz Remote: features and change log

Dec 25, 2026 · Jason

## Firmware: changes from stock

Remote firmware 1.4.0 is the DigifizReplica v1.0.24 release (4 MB layout) or commit 254e421 (8 MB layout) plus the changes below. Settings and the odometer carry over from stock, and every new input or warning is off until you turn it on.

**Web page and installing**

- Digifiz Remote is built in and opens at 192.168.4.1 with no bookmark. The original page moves to 192.168.4.1/classic.
- Each file carries a cluster-type and layout tag (Digifiz Next, 4 MB or 8 MB), and an install is refused if the file doesn’t match the cluster.
- After 5 failed starts, the cluster falls back to the previous firmware on its own.
- A single status request reports readings, switches, the digits being lit, and the boost, wideband and outside temperature values (status v7). The Remote’s live features run on it.
- Settings changed from the Remote take effect at once; stock applied sensor settings only at the next key-on.
- Overlong commands no longer overwrite memory.
- Bluetooth is turned off to free flash space; the Remote uses Wi-Fi.

**Display**

- 12-hour clock (9:41 instead of 09:41).
- Logo light switch.
- MFA boost page after outside temperature (b7.45, psi with Miles on, bar with it off), with the b optional.
- MFA wideband page after boost: AFR with Miles on (14.70), lambda with Miles off (L1.00), dashes while the sensor warms up or reports a fault.
- Warnings switch the MFA to the right page and flash it in the warning colour (lean ahead of overboost), then return to the page you were on.

**Inputs**

- Boost input on ADC Exp. pin 2 or 4: calibration, zero, live boost, peak with its rpm, all-time peak, overboost count and time in boost, kept through key-off.
- Wideband input on pin 2 or 4: AEM X-Series calibration built in, warm-up and fault detection, a lean-under-boost warning, and the leanest reading under boost with its boost and rpm.
- Outside temperature: the sensor’s resistance is reported live, the reading restarts from the sensor when its calibration changes, and it no longer starts from 0 °C at every key-on (a stock bug).
- Economy estimate: engine size and a calibration percentage.

**Sound and commands**

- Optional overheat beep and a beeper test.
- New commands: remote\_status, boost\_reset, wb\_reset and beep\_test.

## Remote: what it adds

The Remote is a phone control panel for the cluster. On stock firmware it runs as a Safari bookmark on 192.168.4.1; on the Remote firmware it’s the cluster’s own page. Nothing is permanent until you tap Save to cluster.

**Works on any Digifiz Next, stock firmware included**

- MFA next page, reset and memory 1/2 from the phone, without wiring buttons.
- Clock set from the phone in one tap and kept in sync.
- Odometer read back as the real number and set with a confirm step, plus trip reset.
- Speedo and tach calibration: enter what the cluster shows and the true value, and it works out the new setting.
- Rev-limit setup: enter the limiter (7,200 rpm filled in) and one switch sets the tach’s red zone 600 rpm before it and a shift flash 200 rpm before it.
- Colour themes: Classic, Green, Amber, Red, Blue, White, and Green & red to match a green-and-red gauge; the top light strip follows.
- Style builder: a colour for each part, green, yellow and red zones for the tach and coolant bar, checked on a drawing of the curved cluster face with Sweep.
- Warning colour that stays visible on any theme (Auto, red, yellow, white or blink), and the top light strip on, off or dimmed.
- Coolant and oil temperature warnings with a 5-second test, a low-fuel colour, and gear flash that learns your gears on a short drive.
- Live readings with a clear “no signal” for an open or shorted sender, peaks for each drive, and a drive log saved as a spreadsheet.
- Live view: a drawing of the cluster showing what it shows now, at 2, 5 or 10 updates a second. The Colour theme and Style builder drawings follow the cluster too.
- Fuel log for real mpg and range left, service reminders by mileage, and a speed warning.
- Beeper switch for low oil pressure.
- Outside temperature card: pick the sensor (MK1/MK2, MK3, MK4 and later), see what each would read, and calibrate to a thermometer. A second calibration at least 18 °F apart also sets the sensor’s curve.
- Backup and restore: every setting, the odometer and the Remote’s own settings in one file on the phone.
- Firmware install that checks the file against the cluster (type, chip, layout, size), spots the wrong file from a release zip, saves a backup first, and shows progress.
- Every setting, with search, plus units, brightness, tank size and Wi-Fi auto off.
- Command line with buttons for About, sensor resistances and raw inputs.

**Needs the Remote firmware**

- Opens at 192.168.4.1 with no bookmark; 12-hour clock and logo light switch.
- Wiring check that lights each switch and lamp as you flip it, and a display test.
- Trip computer for both MFA memories.
- Parked light show that turns itself off when the engine runs.
- Optional overheat beep with a test button.
- Engine size and calibration for the economy estimate.
- Boost card: input pin, calibration and zero, live boost and pin voltage, peaks, overboost warning, b switch, and a boost column in the drive log.
- Wideband card: input pin, calibration, mixture now, lean-under-boost warning, leanest reading, and an AFR or lambda column in the drive log.
- Live view that copies the cluster’s exact digits, MFA flashing included, with lamps the cluster can’t report drawn as outlines.
- Live outside temperature sensor resistance, and calibration that shows on the cluster at once.
- Fast log (1.5.0): about 100 readings a second of rpm, speed, boost and AFR, with marks, numbered pulls, chip and notes in the file, and an AFR map. On a laptop: two or three columns, a live chart, and writing straight to a file.

## Change log

All three published versions were built in December 2026, and 1.5.0 is committed and waiting for its release files. Each row lists everything added since the version before it.

| Version | What changed |
| --- | --- |
| 1.5.0 (not released yet) | Optional fast log: about 100 readings a second of rpm, speed, boost and AFR kept in the cluster’s RAM. Recording with marks, numbered pulls, just-the-pulls saving, chip and notes in the file, oil and outside temperature columns, and an AFR map that leaves out decel fuel cut, with an AFR delay. Laptop layout in two or three columns with a live chart and writing straight to a file. Remote as home page setting. Both layouts built on DigifizReplica 254e421, with logging at the error level |
| 1.4.0 | Optional boost input: MFA boost page, peaks and stats kept through key-off, overboost warning that flashes the MFA, Boost card, drive-log column. Optional wideband input: MFA AFR or lambda page, warm-up and fault detection, lean-under-boost warning, leanest reading, Wideband card, drive-log column. Outside temperature card: sensor picker, live resistance, calibration to a thermometer, and the stock key-on bug fixed. Live view copies the cluster's exact digits. Settings from the Remote apply at once. Command line buttons. Decimal point fix |
| 1.2.9 | Live readings with no-signal detection, peaks, drive log and the live view. Wiring check, display test, and a cluster-type and layout check on every install. Trip computer, fuel log with mpg and range, service reminders, speed warning, economy settings, beeper switch, overheat beep. Coolant and tach colour zones, curved cluster face in the Style builder, parked light show. Bluetooth turned off to free flash space. Fix for cards that stayed hidden |
| 1.0 | First Remote firmware: Remote built in at 192.168.4.1, original page at /classic, 12-hour clock, logo light switch, colour themes, checked install with backup, fallback after 5 failed starts, overlong-command fix |
| Before 1.0 | The Remote as a Safari bookmark on stock firmware, with an installer page and demo, backup and restore, coolant warning, gear flash and low-fuel colour |

Firmware files, guides and rebuild notes are in the [GitHub releases](https://github.com/JasonProjects912/DigifizReplica/releases) and the [CHANGELOG](../../CHANGELOG.md).
