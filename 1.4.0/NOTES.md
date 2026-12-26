Digifiz Remote 1.4.0 for both flash layouts: the **4 MB layout** on upstream release v1.0.24, and the **8 MB layout** on upstream 254e421. Built December 24, 2026.

Adds, since 1.2.9:

- **Boost input (optional):** a boost gauge's 0–5 V output on ADC Exp. pin 2 or 4 through a 10 kΩ / 15 kΩ divider. MFA boost page, peaks and stats kept through key-off, and an overboost warning that flashes the MFA. Boost card and a drive-log column.
- **Wideband input (optional):** AEM X-Series (30-0310) calibration built in. MFA AFR or lambda page, warm-up and fault detection, lean-under-boost warning and the leanest reading. Wideband card and a drive-log column.
- **Outside temperature:** a card with a sensor picker (MK1/MK2, MK3, MK4 and later), live sensor resistance and calibration to a thermometer. Fixes a stock bug that started the reading near 0 °C at every key-on.
- **Live view and settings:** the live view copies the cluster's exact digits; settings from the Remote apply at once; command line buttons; a decimal point fix.

Every new input and warning is off until you turn it on. Settings and the odometer carry over. See `CHANGELOG.md` and `Docs/DigifizRemote/` for the details and the wiring guide.

**Files**

- `digifiz-next-remote-1.4.0-4mb.bin`, `digifiz-next-remote-1.4.0-8mb.bin`: the OTA files. Install from the Remote: Firmware > Choose firmware file.
- `digifiz-next-v1.0.24-4mb.bin`, `digifiz-next-original-254e421-8mb.bin`: unmodified upstream builds, to go back to stock.
- `blank-otadata.bin`: for a wired recovery (flash at 0xD000 with the firmware at 0x10000).
- `digifiz-remote-1.4.0-v1.0.24.patch` (4 MB) and `digifiz-remote-1.4.0-254e421.patch` (8 MB): this version against upstream. Same as `git diff v1.0.24 remote-v1.4.0` and `git diff 254e421 remote-v1.4.0-8mb`.
- `SHA256SUMS.txt`
