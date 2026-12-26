Digifiz Remote 1.2.9 for both flash layouts: the **4 MB layout** on upstream release v1.0.24, and the **8 MB layout** on upstream 254e421.

Adds, since 1.0:

- **Live data:** one status request for readings, switches and lamps; live readings with no-signal detection, peaks and a drive log; a live view that draws the cluster as it is now.
- **Checks:** a wiring check and display test; a cluster-type and layout tag in every image (`DFZ-DISPLAY-NEXT`, `DFZ-LAYOUT-4MB` / `-8MB`), so the firmware and the Remote refuse the wrong file.
- **Driving:** trip computer for both MFA memories, fuel log with mpg and range, service reminders, speed warning, economy settings, a beeper switch and an optional overheat beep.
- **Look:** coolant and tach colour zones, a curved cluster face in the Style builder, and a parked light show.
- **Space and fixes:** Bluetooth turned off (the 4 MB build went from 22.4 KB free to 236 KB free), and a fix for new cards that stayed hidden.

**Files**

- `digifiz-next-remote-1.2.9-4mb.bin`, `digifiz-next-remote-1.2.9-8mb.bin`: the OTA files. Install from the Remote: Firmware > Choose firmware file. The Remote refuses the wrong layout.
- `digifiz-remote-1.2.9-v1.0.24.patch` (4 MB) and `digifiz-remote-1.2.9-254e421.patch` (8 MB): this version against upstream. Same as `git diff v1.0.24 remote-v1.2.9` and `git diff 254e421 remote-v1.2.9-8mb`.
- `SHA256SUMS.txt`

Rebuilt from the tagged source on December 26, 2026 with ESP-IDF v5.2.1. This is an old version: for a new install, use the latest release.
