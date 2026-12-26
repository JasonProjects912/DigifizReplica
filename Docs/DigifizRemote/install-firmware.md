# Install Digifiz Remote firmware from your phone

Dec 23, 2026 · Jason

Digifiz Remote firmware makes Remote the cluster’s own page: join the cluster’s Wi-Fi, open 192.168.4.1, and Remote opens with no bookmark. It also adds a 12-hour clock, a logo light switch, six colour themes and a checked firmware install. You install it from an iPhone or Android phone in about five minutes, your settings and odometer carry over, and the original firmware goes back on the same way.

**Status:** built and tested on a simulated cluster. Earlier versions, up to 1.3.0, have run on a real Digifiz Next MK3 (4 MB layout); boost and the wideband haven’t been tried with anything wired yet. Install it on your own cluster before passing it on. If the new firmware fails to start five times in a row, the cluster goes back to its previous firmware by itself.

It’s for the PHOL-LABS Digifiz Next cluster (ESP32-S3). The MFA, the open (password-free) Wi-Fi and every existing setting work as before.

## What changes

| Change | Where you find it | Starts as |
| --- | --- | --- |
| Remote is the cluster’s main page | 192.168.4.1. The original page moves to 192.168.4.1/classic | — |
| 12-hour clock (9:41, not 09:41) | Remote › Clock › 12-hour clock | Off (24-hour) |
| Logo light switch | Remote › Colour theme › Logo light | On |
| Colour themes: Classic, Green, Amber, Red, Blue, White, and Green & red (green tach and bars, red numbers), a drawing of the cluster face that always shows the theme on the cluster and sweeps like the display test, a style builder for your own, including green, yellow and red zones for the tach and coolant bar (Remote › Style builder), and a warning colour that stays visible on any theme | Remote › Colour theme | Your current colours until you pick one |
| Live view: a drawing of the cluster that shows its tach, speed, coolant bar, fuel, odometer, clock, MFA page and warning lamps as they are now, at 2, 5 or 10 updates a second. The Colour theme and Style builder drawings follow the cluster too, every 2 seconds, until a slider or Sweep shows test values. From 1.3.1 the drawing uses the digits the cluster is lighting; battery, high-beam and headlight lamps are drawn as outlines because the cluster lights them from its own circuit and can’t report them | Remote › Live readings | Off; 5 updates a second when on |
| Optional boost input: a boost gauge’s 0–5 V output through a 10k/15k divider on the ADC Exp. plug. Gives live boost, the peak and the rpm it happened at, an all-time peak, overboost count and time in boost (kept on the cluster through key-off), an MFA boost page after outside temperature (b7.45), a boost column in the drive log, and an overboost warning that switches the MFA to the boost page and flashes it in the MFA warning colour. The b can be turned off on the Boost card | Remote › Boost | Off: the cluster works as before. Once on: pin 2, AEM 0–15 psi calibration, warning above 10.0 psi |
| Optional wideband input: a gaugeless wideband controller’s 0–5 V output through a 10k/15k divider on the ADC Exp. plug (pin 2 by default). Shows AFR with Miles on or lambda with Miles off on its own MFA page (14.70, L1.00), dashes while the sensor warms up or reports a fault. With boost on, a lean-under-boost warning switches the MFA to the wideband page and flashes it, ahead of overboost. The cluster keeps the leanest reading under boost (with the boost and rpm) and the warning count. AFR or lambda column in the drive log | Remote › Wideband | Off: the cluster works as before. Once on: pin 2, AEM X-Series calibration (0.5–4.5 V = 8.50–18.00 AFR), lean warning off until you set it, counting above 3.0 psi |
| Outside temperature: pick the sensor (MK1/MK2 171 919 379 A, MK3 357 919 379 A, MK4 and later 1J0 919 379 A) and calibrate to a thermometer; a second calibration at least 10 °C (18 °F) apart also sets the beta. Shows the sensor’s resistance live (status v7) and what each sensor choice would read. Settings changed from the Remote now take effect at once instead of at the next key-on, and the outside temperature no longer starts from 0 °C at each key-on. The Command line gets buttons for About, sensor resistances and raw inputs | Remote › Outside temperature | Nothing changes until you pick a sensor or calibrate; the firmware default stays the MK1/MK2 sensor (500 Ω at 25 °C, beta 3600) |
| Checked firmware install: chip, Digifiz file, layout and size checked, backup saved first | Remote › Firmware | — |
| Automatic fallback to the previous firmware after 5 failed starts | Built in | On |
| Overlong commands no longer overwrite memory | Built in (command line) | On |

Colour themes and the Firmware card also work through the bookmark on the original firmware. The 12-hour clock, logo switch, wiring check, display test, trip computer, parked light show, overheat beep and economy settings need this firmware. The fuel log, service reminders, speed warning, peaks, drive log and beeper switch also work through the bookmark.

## What you need

- An iPhone with Safari or an Android phone with Chrome.
- The Digifiz Remote bookmark, set up from the [Digifiz Remote page](https://claude.ai/artifact/4yH6HSWNncNGQPLiSGTvd1). You need it for the first install only.
- The firmware file that matches your cluster’s **layout**. Open the original page’s About tab: “4 MB legacy firmware / partition layout” means the 4 MB file, “8 MB firmware / partition layout” means the 8 MB file. Remote’s Firmware card shows the layout too. Firmware v1.0.24 and older says “OTA 2.0 Mb version …” instead: that is the 4 MB layout.
- The ignition on, the phone near the car, and about five minutes.

## Install it

1. **Download the file first, while the phone has internet.** From the latest [GitHub release](https://github.com/JasonProjects912/DigifizReplica/releases), save the file for your layout to the phone: digifiz-next-remote-1.4.0-4mb.bin or -8mb.bin. An iPhone saves it to Files › Downloads; Android saves it to Downloads. The cluster’s Wi-Fi has no internet, so this step can’t wait until you’re in the car.
2. **Join the cluster.** Turn the ignition on, join the cluster’s Wi-Fi (usually Digifiz\_AP) and turn mobile data off.
3. **Open Remote.** Open 192.168.4.1, wait for the green “Connected” dot, then tap the Digifiz Remote bookmark.
4. **Check the layout.** Scroll to Firmware. It should say “Original firmware · 4 MB layout” (or 8 MB). That’s the file you need.
5. **Choose the file.** Tap Choose firmware file and pick the file you downloaded. Remote checks it and shows, for example, “Digifiz firmware v1.0.24-remote-1.4.0 … for the Digifiz Next with the 4 MB layout (0.79 MB)”. A red message means the file is wrong for this cluster and nothing has changed. Remote refuses a file built for a different cluster type, such as the ReFIZ, a file for the other layout, and the bootloader, partition table, ota\_data and .elf files that come in a release zip. The Remote firmware runs the same cluster-type check itself, so even an upload from the original page is refused.
6. **Install.** Tap Save backup (step 1) and let the phone save the file; keep it. Then tap Install (step 2) and confirm. The upload runs with a progress bar and takes under a minute. If the Wi-Fi drops for a moment, Remote tries again by itself.
7. **Wait for the restart.** The cluster restarts and the page reconnects by itself, now showing the built-in Remote. If the phone dropped the cluster’s Wi-Fi, rejoin it and open 192.168.4.1.
8. **Leave the ignition on for one more minute.** The new firmware confirms itself after 20 seconds of running with its web page up. Until then it counts starts toward the automatic fallback.

The original page’s own firmware upload works too, but it installs whatever file it’s given without checking it. Use Remote’s Firmware card.

## After installing

- **Check it.** Remote › Firmware should show v1.0.24-remote-1.4.0 (remote-1.4.0 on the 8 MB layout), “Digifiz Remote firmware” and your layout. Settings and the odometer carry over. If anything looks wrong, use Backup & restore › Restore from file with the backup from step 6.
- **Add it to the Home Screen.** On an iPhone, in Safari tap Share › Add to Home Screen. On Android, in Chrome tap ⋮ › Add to Home screen. The “Digifiz” icon opens Remote full screen whenever the phone is on the cluster’s Wi-Fi.
- **Try the new switches.** Clock › 12-hour clock, Colour theme (a preset, plus Logo light). Tap Save to cluster to keep them after the key is off.
- **Turn on Wi-Fi auto off when setup is done.** Units & options › Wi-Fi auto off, then Save to cluster. The hotspot then turns off one minute after each start unless a phone has joined, and stays on while a phone is connected. To get back in later, turn the key off and on and join within a minute. To keep the hotspot on all the time again, switch it off.
- **The original page** is at 192.168.4.1/classic, or Remote › More › Open the original page. Settings that only it has, such as the Wi-Fi name and segment colours, are there.

## If something goes wrong

An install that fails leaves the current firmware running. The cluster only switches over after the whole file is in and checked.

| What you see | What it means | What to do |
| --- | --- | --- |
| Safari says Not Secure, or shows a warning page before 192.168.4.1 | The cluster’s page is plain http on its own hotspot. A private address like 192.168.4.1 can’t get a certificate, so this is expected | Tap through the warning. Turning off Settings › Apps › Safari › Not Secure Connection Warning removes it for every website. A Wi-Fi password on the cluster keeps the connection private |
| A red message after choosing the file | The file is for a different layout or chip, isn’t Digifiz firmware, or is too big | Download the file for your layout again and choose it |
| “Update didn’t install” after the upload | The upload broke off or the cluster refused the file. The current firmware is still installed | Move the phone closer and try again |
| “Installed, but the cluster hasn’t come back yet” | The restart took longer, or the phone left the cluster’s Wi-Fi | Rejoin the Wi-Fi and open 192.168.4.1 |
| The cluster restarts over and over | The new firmware isn’t starting | Leave it alone. After 5 failed starts it goes back to the previous firmware by itself, usually within a minute |
| The original page is back at 192.168.4.1 a day later | The new firmware never confirmed itself, so the fallback put the previous firmware back | Use the bookmark as before, and report it with your layout |
| No display and no Wi-Fi at all | The firmware stops before the fallback can run | Wired recovery, below |

### Go back to the original firmware

1. Download the original firmware for your layout: digifiz-next-v1.0.24-4mb.bin, or digifiz-next-original-254e421-8mb.bin for the 8 MB layout, in the same [GitHub release](https://github.com/JasonProjects912/DigifizReplica/releases) as the Remote firmware files. Each is the unmodified source its Remote file is built on: the v1.0.24 release for 4 MB, development commit 254e421 for 8 MB. Builds from the [DigifizReplica releases](https://github.com/Sgw32/DigifizReplica/releases) or PHOL-LABS work too.
2. Remote › Firmware › Choose firmware file, pick it, then Save backup and Install.
3. After the restart the original page is at 192.168.4.1 again, and the bookmark works as before. The 12-hour clock goes back to 24-hour and the logo light stays on.

### Wired recovery

You only need this if the cluster shows nothing and has no Wi-Fi. It needs a computer with Chrome or Edge, or an Android phone with Chrome and a USB-OTG adapter. iPhones can’t flash over a cable. Ask PHOL-LABS where your board’s USB programming connection is.

1. Open Espressif’s web flasher, [esptool-js](https://espressif.github.io/esptool-js/), connect the cluster’s USB and tap Connect.
2. Add two files: the firmware file at 0x10000, and blank-otadata.bin at 0xD000.
3. Program. The cluster then starts the firmware at 0x10000. Settings and the odometer stay, because the settings area (0x9000) isn’t touched.

## For builders

The 4 MB file is the [DigifizReplica](https://github.com/Sgw32/DigifizReplica) v1.0.24 release plus one patch, digifiz-remote-1.4.0-v1.0.24.patch. No release has the 8 MB layout yet, so the 8 MB file is development commit 254e421 plus digifiz-remote-1.4.0-254e421.patch. Both build with ESP-IDF v5.2.1, the same way the official releases do.

In this repository the patches are already applied: check out tag `remote-v1.4.0` (4 MB layout, branch `remote-v1.0.24`) or `remote-v1.4.0-8mb` (8 MB layout, branch `main`), then start from the `cd ESP32/Digifiz` line. Pass the version with `-DPROJECT_VER=v1.0.24-remote-1.4.0` (4 MB) or `-DPROJECT_VER=remote-1.4.0` (8 MB) so the Firmware card shows it; the tagged 1.4.0 source still has an older fallback name. The **deploy_remote_releases** workflow does the same build on GitHub.

```
# 4 MB layout, on the v1.0.24 release
git clone https://github.com/Sgw32/DigifizReplica && cd DigifizReplica
git checkout v1.0.24 && git apply digifiz-remote-1.4.0-v1.0.24.patch
cd ESP32/Digifiz && cp main/setup_dr_next.h main/setup.h
sed -i "s/BUILD_VERSION/v1.0.24-remote-1.4.0/g" main/data/digifiz_ws_connect.html
idf.py build

# 8 MB layout, on development commit 254e421
git checkout 254e421 && git submodule update --init
git apply digifiz-remote-1.4.0-254e421.patch
cd ESP32/Digifiz && cp main/setup_dr_next.h main/setup.h
sed -i "s/BUILD_VERSION/remote-1.4.0/g" main/data/digifiz_ws_connect.html
idf.py -B build8 -DDIGIFIZ_PARTITION_LAYOUT_MB=8 build
```

Don’t run `idf.py set-target`: it renames sdkconfig\_4mb and the build falls back to defaults. Builds also rewrite sdkconfig\_4mb and sdkconfig\_8mb with the full key list, so check those out again before committing.

| File | Change |
| --- | --- |
| main/digifiz\_ws\_server.c | Remote at /, original page at /classic, /api/version, checked update handler, layout tag |
| main/ota\_guard.c, ota\_guard.h (new) | Start-up fallback: a build on trial counts starts and goes back to the previous firmware after 5 failed starts |
| main/main.c | 12-hour clock, logo light, fallback hooks |
| main/display\_next.c, display\_next.h | Blank leading hour digit in 12-hour mode, setLogoLight() |
| main/params\_list.h | “12-hour clock” and “Logo light” settings |
| main/protocol.c | Bounded command buffer (the original overflows on a command over 127 characters) |
| main/data/remote.html (new), main/tools/gzip\_file.py (new), main/CMakeLists.txt | Remote page, embedded gzipped (17 KB) |
| CMakeLists.txt | Version remote-1.4.0; layout settable with -DDIGIFIZ\_PARTITION\_LAYOUT\_MB |

How the update check tells layouts apart: both layouts write an 8 MB flash size into the image header, so the header can’t. Remote builds carry a DFZ-LAYOUT-4MB or DFZ-LAYOUT-8MB tag. Original builds count as 8 MB if they contain the 8 MB-only /oscilloscope\_dump page. The cluster’s own layout comes from its partition table: 1 MB app slots mean the 4 MB layout.

The 4 MB layout uses ESP-IDF’s two-OTA table (factory, ota\_0 and ota\_1, 1 MB each). The Remote build is 0.97 MB, which leaves about 34 KB for future additions.

What has been tested:

- **Remote** on a simulated cluster at phone size: themes, the new switches, file checks with the real firmware files, install and reconnect, and all earlier tests.
- **Command parser**, compiled from the real source and fuzzed 200,000 times under AddressSanitizer. The original overflows on the first long command; the fix doesn’t.
- **Fallback** in seven scenarios, including a first install made by the original firmware and a build whose web page never starts.
- **Layout check** on the real images, cut into random upload chunks.

On a real cluster: versions up to 1.3.0 on a Digifiz Next MK3 (4 MB). Not yet tested: 1.4.0 on a real cluster, the 8 MB layout, and boost or a wideband with anything wired.
