The first Digifiz Remote firmware, for the **4 MB layout**, built on upstream DigifizReplica 254e421.

- Digifiz Remote is built in and opens at 192.168.4.1 with no bookmark. The original page moves to 192.168.4.1/classic.
- 12-hour clock option and a logo light switch.
- Six colour themes.
- Checked firmware installs with a backup first. After 5 failed starts, the cluster falls back to the previous firmware on its own.
- Overlong commands no longer overwrite memory.

**Files**

- `digifiz-next-remote-1.0-4mb.bin`: the OTA file. Install it from the Remote: Firmware > Choose firmware file.
- `digifiz-remote-1.0-254e421.patch`: this version against upstream 254e421. Same as `git diff 254e421 remote-v1.0`.
- `SHA256SUMS.txt`

Rebuilt from the tagged source on December 26, 2026 with ESP-IDF v5.2.1. This is an old version: for a new install, use the latest release.
