Digifiz Remote 1.4.0 for both flash layouts: the **4 MB layout** on upstream release v1.0.24, and the **8 MB layout** on upstream 254e421. These are the rebuilt 1.4.0 files from December 24, 2026, with the outside temperature work.

This release covers 1.3.0 to 1.4.0:

- **1.4.0, rebuilt**: outside temperature card with a sensor picker (MK1/MK2, MK3, MK4 and later), live sensor resistance and calibration to a thermometer; settings from the Remote apply at once; fixed a stock bug that started the outside temperature near 0 °C at every key-on; command line buttons.
- **1.4.0**: optional wideband input with the AEM X-Series (30-0310) calibration built in, an MFA AFR or lambda page, lean-under-boost warning, leanest reading, Wideband card and drive-log column.
- **1.3.1**: the live view copies the cluster's exact digits; optional "b" on the boost page; overboost flashes the MFA instead of the tach.
- **1.3.0**: optional boost input with an MFA boost page, peaks and stats kept through key-off, overboost warning, Boost card and drive-log column.

Every new input and warning is off until you turn it on. Settings and the odometer carry over. See `CHANGELOG.md` and `Docs/DigifizRemote/` for the details and the wiring guide.

**Files**

- `digifiz-next-remote-1.4.0-4mb.bin`, `digifiz-next-remote-1.4.0-8mb.bin`: the OTA files. Install from the Remote: Firmware > Choose firmware file.
- `digifiz-next-v1.0.24-4mb.bin`, `digifiz-next-original-254e421-8mb.bin`: unmodified upstream builds, to go back to stock.
- `blank-otadata.bin`: for a wired recovery (flash at 0xD000 with the firmware at 0x10000).
- `digifiz-remote-1.4.0-v1.0.24.patch` (4 MB) and `digifiz-remote-1.4.0-254e421.patch` (8 MB): this version against upstream. Same as `git diff v1.0.24 remote-v1.4.0` and `git diff 254e421 remote-v1.4.0-8mb`.
- `SHA256SUMS.txt`
