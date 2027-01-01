Digifiz Remote 1.5.1 for every Digifiz Next (Mk1, Mk2 and Mk3 boards), both flash layouts, built from one source: upstream DigifizReplica 254e421 plus the Remote changes. Built December 31, 2026. It is 1.5.0 with one fix and a storage readout. Update to it from any earlier version.

**Fixes: settings that stick**

On some clusters, settings saved from the Remote went back to their old values at the next key-on: colours, the 12-hour clock, units. The odometer stayed. The cluster keeps its settings in a 16 KB storage area that also holds its Wi-Fi and radio calibration data. Every version before this kept two full copies of every setting there, 2.9 KB each, and a save needs room for a third while it writes. When the area was full the save failed, nothing checked it, and the Remote still said "Saved to cluster". Some clusters never show it; others fail from the first save.

- **Only changed settings are stored:** the settings that differ from their defaults, in the same format, a few hundred bytes. Older firmware still reads it.
- **The stored copy of the defaults is gone:** the defaults are built into the firmware. The old copy is removed at the first start, and old settings are stored again in the small form.
- **A full storage area clears itself:** if a save still runs out of room, the cluster frees the old copies and tries again.
- **The odometer is read before any save at start,** so it can't be written over with zeros.
- **Save to cluster tells the truth:** the cluster answers after the write. If it couldn't store the settings, the Remote says so and keeps "Unsaved changes".

**New: settings storage readout**

- The Remote's Firmware card shows **Settings storage**: how full it is, whether the last save was stored, and how many settings are changed from their defaults. Red if a save failed or the storage is nearly full.
- The same numbers are in `/api/version` (`nvs`), and the `storage` text command prints them.

Nothing else changes from 1.5.0: no new settings, and every input and warning stays as you set it. Settings that were stored and the odometer carry over. Settings that never stored, because of this bug, need setting once more. See `CHANGELOG.md` for the full technical write-up, including what upstream's own firmware shares with it.

**Tested**

- The new settings code on Espressif's own storage code, in a 16 KB area filled like a cluster's (radio calibration, Wi-Fi with and without a home network), starting from a cluster already stuck, then 20 key cycles of changes with 171 and 180 settings: every save stored, every setting and the odometer came back. Reset to defaults, and older firmware reading the new form, checked too.
- The Remote test suite, plus a new test for a failed save and the readout. The 1.4.1 and 1.5.0 Remotes accept these files on the right layout and refuse the wrong one.
- Both images are valid, with the layout and display tags and the 1.5.1 Remote built in.
- On a real cluster: the same fix, as 1.4.1, cured a Mk2 cluster whose settings went back at every key-on. 1.5.1 itself not yet.

**Files**

- `digifiz-next-remote-1.5.1-4mb.bin`, `digifiz-next-remote-1.5.1-8mb.bin`: the OTA files. Install from the Remote: Firmware > Choose firmware file.
- `digifiz-next-v1.0.24-4mb.bin`, `digifiz-next-original-254e421-8mb.bin`: unmodified upstream builds, to go back to stock (the same files as in 1.5.0).
- `blank-otadata.bin`: for a wired recovery (flash at 0xD000 with the firmware at 0x10000).
- `digifiz-remote-1.5.1-254e421.patch`: this version against upstream, for both layouts. Same as `git diff 254e421 remote-v1.5.1 -- ESP32`.
- `digifiz-remote-1.5.1-vs-1.5.0.patch`: just this release's changes against 1.5.0, firmware and Remote source.
- `SHA256SUMS.txt`
