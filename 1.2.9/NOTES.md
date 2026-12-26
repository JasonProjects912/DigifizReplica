Digifiz Remote 1.2.9 for both flash layouts: the **4 MB layout** on upstream release v1.0.24, and the **8 MB layout** on upstream 254e421.

This release covers 1.2 to 1.2.9:

- **1.2**: live readings with no-signal detection, peaks and a drive log; wiring check and display test; trip computer for both MFA memories; fuel log with mpg and range; service reminders; speed warning; beeper switch; optional overheat beep; parked light show; economy settings.
- **1.2.2**: fix for new cards that stayed hidden.
- **1.2.3**: a cluster-type and layout tag in every image (`DFZ-DISPLAY-NEXT`, `DFZ-LAYOUT-4MB` / `-8MB`); the firmware and the Remote refuse the wrong file.
- **1.2.5**: coolant bar colour zones.
- **1.2.6**: Bluetooth turned off and flash space cleaned up (the 4 MB build went from 22.4 KB free to 236 KB free).
- **1.2.7**: tach colour zones, set from the rev limiter.
- **1.2.8**: curved cluster face in the Style builder.
- **1.2.9**: live view, a drawing of the cluster as it is now.

**Files**

- `digifiz-next-remote-1.2.9-4mb.bin`, `digifiz-next-remote-1.2.9-8mb.bin`: the OTA files. Install from the Remote: Firmware > Choose firmware file. The Remote refuses the wrong layout.
- `digifiz-remote-1.2.9-v1.0.24.patch` (4 MB) and `digifiz-remote-1.2.9-254e421.patch` (8 MB): this version against upstream. Same as `git diff v1.0.24 remote-v1.2.9` and `git diff 254e421 remote-v1.2.9-8mb`.
- `SHA256SUMS.txt`

Rebuilt from the tagged source on December 26, 2026 with ESP-IDF v5.2.1. This is an old version: for a new install, use the latest release.
