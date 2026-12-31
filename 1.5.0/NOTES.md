Digifiz Remote 1.5.0 for every Digifiz Next (Mk1, Mk2 and Mk3 boards), both flash layouts, built from one source: upstream DigifizReplica 254e421 plus the Remote changes. Built December 30, 2026.

Adds, since 1.4.0:

- **Check engine light:** the cluster reads the ECU's check engine wire (pin 20 of the Mk3 plug, pin 13 of the service connector on Mk1 and Mk2 boards) 32 times a second, and only judges it once the engine has run for a start delay (5 s, adjustable), so the key-on bulb check and cranking don't count. Off, On or Flashing (a misfire), with a log of the last 16 changes kept with the key off. The PHL logo can light amber as a check engine light (off by default). Check engine light card, Live readings tile, and columns in the drive log and the fast log.
- **Fast log for tuning (optional):** the last 30 seconds of rpm, speed, boost, AFR and the check engine light at about 100 readings a second. Recordings, marks, numbered pulls, the chip or tune in the file, and an AFR map.
- **Laptop layout:** cards grouped by purpose with links at the top, and a live chart while recording.
- **Boost and wideband:** gauges that also read vacuum, Zero from a fresh reading, and a wideband that reports Engine off and No signal instead of warming up for ever.
- **Sensor faults:** impossible coolant, oil and outside temperatures count as faults, and a fault must be steady for about 2.5 s before the display shows it.
- **Fixes:** negative settings are stored correctly; readings keep coming while any part of the Boost, Wideband or Outside temperature card is on screen.
- **Remote as home page** setting, and More › What's new in the Remote.

Every new input and warning is off until you turn it on. Settings and the odometer carry over. See `CHANGELOG.md` and `Docs/DigifizRemote/` for the details and the guides.

**Files**

- `digifiz-next-remote-1.5.0-4mb.bin`, `digifiz-next-remote-1.5.0-8mb.bin`: the OTA files. Install from the Remote: Firmware > Choose firmware file.
- `digifiz-next-v1.0.24-4mb.bin`, `digifiz-next-original-254e421-8mb.bin`: unmodified upstream builds, to go back to stock (the same files as in 1.4.0).
- `blank-otadata.bin`: for a wired recovery (flash at 0xD000 with the firmware at 0x10000).
- `digifiz-remote-1.5.0-254e421.patch`: this version against upstream, for both layouts. Same as `git diff 254e421 remote-v1.5.0 -- ESP32`.
- `SHA256SUMS.txt`
