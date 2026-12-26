# Digifiz Next firmware review and improvement map

Dec 23, 2026 · Jason

## Summary

Everything on the list fits in one firmware update with no hardware change. An iPhone or Android phone can install it over the cluster’s own Wi-Fi.

The 12-hour clock and the PHL light switch are a few lines each. A faster MFA is a timing change, and Digifiz Remote can become the page the cluster serves at 192.168.4.1. Colour presets can ship in Remote today.

The review of the current source ([Sgw32/DigifizReplica](https://github.com/Sgw32/DigifizReplica) at commit 254e421, December 23, 2026) also found five problems worth fixing in the same update:

- **Open Wi-Fi with full control.** The hotspot has no password unless one is set, and anyone who joins can change settings or upload firmware without confirming anything.
- **Buffer overflow.** A WebSocket command longer than 128 characters writes past its buffer, which can crash the cluster or corrupt what it’s running.
- **Odometer reads low.** It adds whole-number speed once a second and drops the fraction each time: about 0.8% low at 60 mph and 1.7% at 30 mph uncalibrated. Calibrating the speedometer cancels it only near the calibration speed.
- **Updates can’t roll back.** A bad update leaves the cluster needing a wired reflash, which an iPhone can’t do.
- **Settings save themselves.** The cluster writes every setting to flash every 64 seconds, so “Save to cluster” is not the only save.

Recommended next step: build a “Remote edition” firmware with the four features and these fixes, installed from the phone, and offer each change back to the original project.

## How the firmware works

The firmware runs four tasks on the ESP32-S3 that share one settings table in memory. Settings are saved to flash by name, the odometer and trip data as one fixed-size record, and the colour scheme separately. The phone sends numbered commands over a WebSocket, the same ones the stock page uses, plus a few plain web addresses.

![The MFA number is drawn by the once-a-second loop](images/firmware-tasks.png)

*firmware tasks · inputs, the four tasks, outputs*

The highlighted loop is why the MFA changes only once a second (Goal 2). The web server’s unlocked changes to the settings table are listed under Bugs and risks.

## Goal 1: 12-hour clock and PHL light switch

Both are new settings of about 10 lines each, with low risk. Settings are stored by name, so adding new ones leaves existing settings alone.

### 12-hour clock

The clock is the chip’s own system time. It runs from a 32 kHz crystal, and the time is backed up to flash around power changes ([device\_sleep.c](https://github.com/Sgw32/DigifizReplica/blob/254e421/ESP32/Digifiz/main/device_sleep.c)). Once a second, `set_time()` passes the 0–23 hour straight to the display ([main.c line 145](https://github.com/Sgw32/DigifizReplica/blob/254e421/ESP32/Digifiz/main/main.c#L145)). The display already blanks a leading zero ([display\_next.c line 986](https://github.com/Sgw32/DigifizReplica/blob/254e421/ESP32/Digifiz/main/display_next.c#L986)).

- **Change:** a new setting, “12-hour clock” (off or on). When on, `set_time()` shows the hour modulo 12, with 0 shown as 12, so 19:36 becomes 7:36. The MFA clock follows the same setting.
- **Limit:** there is no AM/PM segment, so 7:36 looks the same morning and evening, as on most car clocks.
- **Remote, no firmware needed:** Remote can check the cluster’s time each time it connects and offer to correct it from the phone when it’s off by more than a minute.

### PHL light switch

The PHL logo is LED 15, named `vdo_backlight` in the code after the original Digifiz’s VDO logo. It is switched on once at start-up ([display\_next.c line 536](https://github.com/Sgw32/DigifizReplica/blob/254e421/ESP32/Digifiz/main/display_next.c#L536)) and no setting can turn it off. Its colour follows the main colour.

- **Change:** a new setting, “Logo light” (on or off), applied on every display frame. A brightness level is a small extension.
- **Not recommended without firmware:** a custom colour scheme could paint LED 15 black, but it replaces the whole standard colour table and stops the “Redline segments” setting from working, which would break the rev-limit setup.

## Goal 2: faster MFA input and readout

The MFA number changes only once a second because it is drawn from the 1 Hz loop. The sensor inputs are already read 100 times a second, so the fix is mostly redrawing sooner. A boost or pressure reading would follow a change in about 0.4 s instead of up to 1.2 s.

| Stage | Now | Where in the code |
| --- | --- | --- |
| Sensor sampling | 100 Hz, one reading per channel | `adcLoop`, [main.c](https://github.com/Sgw32/DigifizReplica/blob/254e421/ESP32/Digifiz/main/main.c) |
| Smoothing of MFA sensors (barometer/boost, wideband, fuel pressure) | Fixed 5% step per sample, about 0.2 s to reach 63% of a change; no setting | [adc.c lines 849–888](https://github.com/Sgw32/DigifizReplica/blob/254e421/ESP32/Digifiz/main/adc.c#L849) |
| MFA redraw | Once a second | `displayMFAType` from `digifizLoop`, [main.c line 248](https://github.com/Sgw32/DigifizReplica/blob/254e421/ESP32/Digifiz/main/main.c#L248) |
| Speed readout | Twice a second (“Speed display update divider” 16 of 32 Hz) | `displayUpdate`, main.c |
| Tach | 32 times a second | `displayUpdate`, main.c |

Proposed changes:

1. **Redraw the sensor page from the 32 Hz display task,** at a new setting “MFA refresh rate” (default 4 per second, up to 10). Trip time, distance and averages stay at once a second.
2. **Make the smoothing a setting** for the three MFA sensors, defaulting to today’s value. Average 4 to 8 readings per sample to cut noise, so less smoothing is needed.
3. **Turn off the MPG legend** when the sensor page shows boost, wideband or fuel pressure instead of consumption. This removes the mismatched label.
4. **Optional peak hold:** show the highest boost for 2 seconds after it drops.

Effort is about 40 lines. The one care point is keeping the extra work in the 32 Hz display task small, since it runs at the highest priority on its core.

## Goal 3: Digifiz Remote as the built-in interface

The firmware already serves one compressed page from flash at “/” ([digifiz\_ws\_connect.html](https://github.com/Sgw32/DigifizReplica/blob/254e421/ESP32/Digifiz/main/data/digifiz_ws_connect.html), 14.3 KB compressed). Remote can take that place, and the stock page moves to “/classic”. Remote is 15.3 KB compressed, and each app slot in the 8 MB layout is about 4 MB, so size is not a concern.

Remote already talks only to the cluster’s own endpoints (`/ws`, `/params`, `/set_param`). The bookmark wrapper and the stock-page checks come out. With the page built in:

- **No bookmark needed.** Join the Wi-Fi, open 192.168.4.1, and Remote is the page.
- **Home screen icon.** “Add to Home Screen” on the iPhone, or the Android equivalent, gives an icon that opens Remote full screen. A fully installable web app isn’t possible, because that needs a secure (https) address.
- **Easier address.** The source has mDNS code (`digifiz.local`) switched off in [digifiz\_wifi\_connect.c](https://github.com/Sgw32/DigifizReplica/blob/254e421/ESP32/Digifiz/main/digifiz_wifi_connect.c). Turning it on lets an iPhone use a name instead of the number.
- **Optional auto-open.** The cluster can answer the phone’s “is there internet?” check so Remote pops up on joining, or so the phone stops warning about no internet. Both behave differently on iPhone and Android and need testing.

New endpoints make Remote faster and safer:

| Endpoint | What it does | Why |
| --- | --- | --- |
| `/api/state` | Returns every live value (rpm, speed, temperatures, fuel, MFA page and memory, time) in one reply | Replaces about six round trips per refresh |
| `/api/params` (POST, batch) | Sets many settings in one request and one flash write | Restore and presets become all-or-nothing |
| `/api/version` | Reports firmware version, build date, board and flash size | Remote can show it and check that an update file fits |
| `/api/save` | Saves on request | Pairs with save-on-change (Bugs and risks) |

Effort is moderate. Most of the work is the firmware endpoints and moving the Remote build into the firmware build, which already compresses the page during compilation ([main/CMakeLists.txt](https://github.com/Sgw32/DigifizReplica/blob/254e421/ESP32/Digifiz/main/CMakeLists.txt)).

## Bugs and risks

Two issues should be fixed before anything else: the command buffer overflow and an update path that can’t recover. Everything else is accuracy or polish. Line numbers refer to commit 254e421.

| Issue | Severity | Where | What happens | Fix |
| --- | --- | --- | --- | --- |
| Command buffer overflow | High | [protocol.c line 1230](https://github.com/Sgw32/DigifizReplica/blob/254e421/ESP32/Digifiz/main/protocol.c#L1230) | Each character is stored at its position in the whole message, not in the command. A message over 128 characters writes past a 128-byte buffer, and a second command in one message lands in the wrong place. | Keep a separate write position and stop at the buffer’s end. |
| Update with no way back | High | [digifiz\_ws\_server.c lines 466–510](https://github.com/Sgw32/DigifizReplica/blob/254e421/ESP32/Digifiz/main/digifiz_ws_server.c#L466) | A failed start restarts the cluster, a stalled upload retries forever, a failed upload isn’t cancelled, and rollback is off in the build settings. | Cancel cleanly, time out, check the file before writing, and add rollback with a self-test. |
| Odometer reads low | Medium | [main.c lines 218 and 274–280](https://github.com/Sgw32/DigifizReplica/blob/254e421/ESP32/Digifiz/main/main.c#L218) | Speed is a whole number, rounded down twice, and added once a second. The fraction is lost every second. | Count speed-sensor pulses, or add distance with decimals. |
| Odometer lost if its saved record changes | Medium | [params.c line 219](https://github.com/Sgw32/DigifizReplica/blob/254e421/ESP32/Digifiz/main/params.c#L219) | Mileage loads only if its saved record is exactly the old size. Otherwise it starts at 0, and the 0 is saved within 64 seconds. | Give the record a version number and convert old ones. |
| Changes made without a lock | Medium | `echo_handler` and `set_param_post_handler`, [digifiz\_ws\_server.c](https://github.com/Sgw32/DigifizReplica/blob/254e421/ESP32/Digifiz/main/digifiz_ws_server.c) | Web commands change settings and the odometer while the display loops use them, and all commands share one reply buffer. | Pass commands to the main loop, or take the same lock the loops use. |
| Factory reset from the MFA mode input | Medium | [main.c lines 652–665](https://github.com/Sgw32/DigifizReplica/blob/254e421/ESP32/Digifiz/main/main.c#L652) | Mode held to ground for 10 seconds at power-on wipes every setting. A stuck button or a toggle switch on that wire does it. | Require mode and reset together, with a countdown on the display. |
| Settings written every 64 seconds | Low | `digifizLoop`, main.c (`EEPROM_SAVE_INTERVAL` 64) | All settings and trip data go to flash every 64 seconds while the cluster is on, whether or not anything changed. | Save when something changes. |
| Unit switch mislabels the odometer | Low | [main.c line 218](https://github.com/Sgw32/DigifizReplica/blob/254e421/ESP32/Digifiz/main/main.c#L218) | The count is kept in whichever unit is showing, so switching between mph and km/h later doesn’t convert it. | Keep the count in km and convert for display. |
| Colour changes need a restart | Low | `set_param_post_handler`, digifiz\_ws\_server.c | Changing a colour setting doesn’t rebuild the colour table until the next start. Remote works around this. | Rebuild the table when a colour setting changes. |
| Temperature alarm blink unreliable | Low | [adc.c lines 396–439](https://github.com/Sgw32/DigifizReplica/blob/254e421/ESP32/Digifiz/main/adc.c#L396) | Two checks share one timer that resets on every pass, so the older temperature alarm blink rarely fires as intended. | Give each check its own timer. |
| Gear guess never settles | Low | [gear\_estimator.c](https://github.com/Sgw32/DigifizReplica/blob/254e421/ESP32/Digifiz/main/gear_estimator.c) | The nearest gear is picked every frame, so wrong gears flash with the clutch in or while coasting. | Require a steady ratio for a moment and ignore clutch-in. |
| Misspelled setting “Fahreheit option” | Low | [params\_list.h](https://github.com/Sgw32/DigifizReplica/blob/254e421/ESP32/Digifiz/main/params_list.h) | Settings are matched by name, so correcting the spelling would reset that setting. | Rename it with a one-time conversion. |
| Wi-Fi passwords in the log | Low | [nvs\_wifi\_connect.c lines 114 and 178](https://github.com/Sgw32/DigifizReplica/blob/254e421/ESP32/components/nvs_wifi_connect/source/nvs_wifi_connect.c#L114) | The serial log prints the hotspot and home Wi-Fi passwords. | Leave passwords out of the log. |

## Security

While the cluster’s hotspot is on and has no password, anyone in Wi-Fi range has full control, including uploading firmware. The risk is mostly pranks and accidents rather than theft, but a firmware upload with no check is worth closing.

What the code does today:

- **Open hotspot by default.** The default hotspot password is empty ([sdkconfig\_8mb](https://github.com/Sgw32/DigifizReplica/blob/254e421/ESP32/Digifiz/sdkconfig_8mb), `CONFIG_DEFAULT_AP_ESP_WIFI_PASS`), and any password under 8 characters falls back to an open network ([nvs\_wifi\_connect.c lines 99–102](https://github.com/Sgw32/DigifizReplica/blob/254e421/ESP32/components/nvs_wifi_connect/source/nvs_wifi_connect.c#L99)).
- **No sign-in on any page.** Changing settings, setting the odometer, saving colour schemes, changing Wi-Fi and uploading firmware all work for anyone connected.
- **Bluetooth clock.** “DigifizBLE” lets any nearby phone set the clock without pairing ([ble\_module.c](https://github.com/Sgw32/DigifizReplica/blob/254e421/ESP32/Digifiz/main/ble_module.c)). The impact is small.

Three changes close most of this:

1. **Confirm updates on the cluster.** Before accepting firmware, the cluster shows a 4-digit code on the MFA and Remote asks for it, which proves someone is in the car.
2. **Prompt for a hotspot password.** After the update, Remote asks for a password on first connect. Forcing a new default could lock owners out of clusters they’ve already set up.
3. **Optionally accept only signed firmware.** ESP-IDF can check a signature on each update without locking the chip. The cost is that anyone building their own variant needs their own key.

The existing “WiFi Auto Off” setting, which turns the hotspot off a minute after start-up, is a good daily habit for anyone who only needs Remote now and then.

## Other improvements

Colour presets are the most useful next addition, and the first version needs no firmware. Items marked *Remote* work on today’s firmware; the rest need the firmware update.

### Lighting and colour

- **Colour presets** *(Remote)*: one “Theme” picker that sets the main colour and the top strip together, for example Classic (180, 240, 6), Red, Ice white, Amber and Blue, with the current colours kept as “Custom”.
- **Full themes:** themes that colour parts differently (a red redline, a green MFA) use the custom colour scheme. Today it takes one element per request, each written to flash, and it ignores the redline setting. A firmware endpoint that takes a whole scheme in one request and applies the redline on top makes these safe to offer as presets.
- **Logo brightness** alongside the PHL switch (Goal 1).

### MFA

- **Choose the pages in the rotation,** so pages with no sensor (air temperature without a sensor, consumption without a signal) can be skipped.
- **Units on the sensor page:** a choice of psi or bar for boost, and AFR or lambda for wideband.

### Inputs and accuracy

- **Odometer from pulse counting** (Bugs and risks), done together with a versioned saved record so mileage carries over.
- **Fuel gauge table:** a few calibration points instead of only empty and full resistance, for senders that aren’t linear.
- **Gear flash** that settles before it shows a gear (Bugs and risks), or leave the feature off.

### Remote

- **Clock sync on connect** *(Remote)*: offer to set the cluster’s clock when it differs from the phone by more than a minute.
- **Settings recipes** *(Remote)*: share setups like the rev-limit or warning switches as small files that Remote applies.
- **Diagnostics page:** raw sensor readings, sensor fault flags and switch inputs (brake, oil pressure) for troubleshooting. Needs `/api/state`.

### Reliability and development

- **Save on change** instead of every 64 seconds.
- **Automatic builds** of both flash layouts (4 MB and 8 MB) for every change, with the existing Python tests in [tests/](https://github.com/Sgw32/DigifizReplica/tree/254e421/ESP32/Digifiz/tests) run on each build.
- **Keep the mJS engine out:** [mjs.c](https://github.com/Sgw32/DigifizReplica/blob/254e421/ESP32/Digifiz/main/mjs.c) sits in the source but isn’t compiled in. It is GPLv2, so compiling it in would change the firmware’s licence terms.

## Updating from a phone, and live patches

Updates over Wi-Fi from a phone already work and need a guided flow and a safety net, not a new method. Hot-patching compiled code isn’t practical on this chip, but most changes can ship as settings or as a page update with no reflash.

### Today

The stock page uploads a firmware file to `/update` over Wi-Fi, and iPhone Safari and Android Chrome can both pick the file from Files or Downloads. Nothing shows the installed version, checks that the file suits the cluster, shows progress, or recovers if the new firmware fails.

### Proposed flow in Remote

1. **At home, online:** on the Digifiz Remote web page, tap Download firmware. The file, named with its version and flash size, saves to Files.
2. **In the car:** Remote’s Firmware card shows the installed version. Tap Update and pick the file.
3. **Check before sending:** Remote reads the file’s header (project name, version, chip and flash size) and refuses a mismatch.
4. **Confirm:** type the 4-digit code the cluster shows on the MFA (Security).
5. **Install:** a progress bar runs, then the cluster restarts. The new firmware runs a self-test, and if it doesn’t confirm itself it reverts to the previous version.
6. **Finish:** Remote reconnects, confirms the new version, and offers to restore the last backup if any settings are missing.

Rollback is handled by the bootloader in ESP-IDF ([OTA documentation](https://docs.espressif.com/projects/esp-idf/en/v5.2.1/esp32s3/api-reference/system/ota.html)), and an over-the-air update only replaces the app. Turning rollback on therefore needs one wired flash. Until then, the app can protect itself: it counts failed starts and switches back to the previous app slot after three.

Later option: the cluster joins the phone’s Personal Hotspot (it already supports joining a network) and downloads updates itself. It has more moving parts, so it belongs after the basic flow.

### If an update fails completely

A wired reflash is the last resort. Android Chrome can run Espressif’s web flasher over a USB-OTG cable ([esptool-js](https://cdn.jsdelivr.net/npm/esptool-js@0.6.0/README.md)). iPhone browsers can’t talk to serial or USB devices, so an iPhone owner would need a computer, which is why the rollback matters.

### Live patches

- **Settings recipes** *(Remote)*: most tweaks, like the rev-limit and warning switches, are settings. They can ship as small files with no firmware change.
- **Page updates without a reflash:** keep Remote in its own small flash area, with the built-in copy as a fallback. A new page of about 15 KB uploads from the phone in seconds, without a restart or any risk to the firmware.
- **Scripting:** the mJS engine in the source could run small user scripts, such as custom MFA pages. It is GPLv2 and costs processor time, so it isn’t recommended without a clear need.
- **Hot-patching compiled code:** not practical here. Use the update flow above.

## Roadmap

Each phase is one firmware release installed from the phone. Nothing moves to the next phase until settings and the odometer are shown to survive an update.

![Fixes and quick wins ship first, then Remote moves into the firmware](images/roadmap.png)

*roadmap · four phases, three gates*

How to build and ship safely:

- **Build** from a fork of DigifizReplica with ESP-IDF v5.2.1, for both flash layouts (4 MB and 8 MB). An update file must match the cluster’s layout.
- **Leave the odometer record alone** until the versioned record lands (Bugs and risks), since a size change resets mileage.
- **Back up first:** run Back up settings in Remote before every update.
- **Keep today’s behaviour by default:** each new feature sits behind a setting that starts off.
- **Offer changes upstream:** send each feature to the original project as its own change, so its releases include them and the fork stays small.
- **Open question:** whether this cluster has 4 MB or 8 MB of flash. Only the 8 MB build has an `/oscilloscope_dump` address, so Remote can tell the two apart before offering a file.

## Sources

- [Sgw32/DigifizReplica](https://github.com/Sgw32/DigifizReplica) firmware source, commit 254e421
- [ESP-IDF v5.2.1 over-the-air update documentation](https://docs.espressif.com/projects/esp-idf/en/v5.2.1/esp32s3/api-reference/system/ota.html)
- [esptool-js README](https://cdn.jsdelivr.net/npm/esptool-js@0.6.0/README.md)
