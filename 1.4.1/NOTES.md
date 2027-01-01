Digifiz Remote 1.4.1 for the **4 MB layout**, on upstream release v1.0.24. It is 1.4.0 with one fix: settings that stick. Built December 31, 2026. For anyone on 1.4.0 whose settings go back after a key cycle. A new install should use 1.5.1, which has the same fix.

**The problem it fixes**

On some clusters, every setting saved from the Remote went back to the old values at the next key-on: colours, the 12-hour clock, units. The odometer stayed. The cluster keeps its settings in a 16 KB storage area that also holds its Wi-Fi and radio calibration data. 1.4.0 kept two full copies of every setting there, 2.7 KB each, and a save needs room for a third while it writes. When the area was full the save failed, nothing checked it, and the Remote still said "Saved to cluster".

**What changed**

- **Only changed settings are stored.** The cluster stores the settings you changed from their defaults, in the same format, so a few hundred bytes instead of 2.7 KB. Older firmware still reads it and keeps defaults for the rest.
- **The stored copy of the defaults is gone.** The defaults are built into the firmware. The old copy is removed at the first start, and the old settings are stored again in the small form.
- **A full storage area clears itself.** If a save still runs out of room, the cluster frees the old copies and tries again.
- **The odometer is read before any start-up save,** so it can't be written over with zeros.
- **Save to cluster tells the truth.** The cluster answers after the write. If it couldn't store the settings, the Remote says so and keeps "Unsaved changes".
- **Quieter start.** The cluster no longer prints a line for every setting left at its default.

Everything else is exactly 1.4.0: same features, same settings, nothing new to turn on. Settings that already saved and the odometer carry over. Settings that never saved on 1.4.0 need setting once more after the update.

**Install**

Install from the Remote: Firmware > Choose firmware file, then pick `digifiz-next-remote-1.4.1-4mb.bin`. For the 4 MB layout only: the Remote's file check refuses it on an 8 MB cluster. After it restarts, change a setting, tap Save to cluster, then turn the key off and back on to check it stayed.

**Tested**

- The new settings code on Espressif's own storage code, in a 16 KB area filled like a cluster's: radio calibration, Wi-Fi with and without a home network, a cluster already stuck on 1.4.0, then 20 key cycles of changes. Every save stored, every setting and the odometer came back. Also reset to defaults, and older firmware reading the new form.
- The Remote test suite, plus a new test for a failed save.
- The image is valid, carries the same layout and display tags as 1.4.0, and has the 1.4.1 Remote built in.
- On a real cluster: installed December 31, 2026 on the 4 MB cluster it was made for, where settings had been going back at every key-on. Settings now stay through a key cycle.

**Files**

- `digifiz-next-remote-1.4.1-4mb.bin`: the OTA file.
- `digifiz-next-v1.0.24-4mb.bin`: unmodified upstream v1.0.24, to go back to stock.
- `blank-otadata.bin`: for a wired recovery (flash at 0xD000 with the firmware at 0x10000).
- `digifiz-remote-1.4.1-vs-1.4.0.patch`: just this fix, against 1.4.0.
- `digifiz-remote-1.4.1-v1.0.24.patch`: this version against upstream, the same as `git diff v1.0.24` on the source.
- `SHA256SUMS.txt`
