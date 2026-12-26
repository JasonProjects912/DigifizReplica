# Digifiz Remote firmware: where the 4 MB space goes

Dec 23, 2026 · Jason

Remote firmware 1.2.9 and later leave out Bluetooth and four smaller things. The 4 MB build went from 1,001.6 KB to 788.0 KB of its 1,024 KB slot, so the free space grew from 22.4 KB to 236.0 KB, more than ten times as much. The rest of this doc describes the build before the cleanup. The biggest thing in it that you don’t use is Bluetooth: 138 KB that only broadcasts rpm, speed, gear and the clock as “DigifizBLE” to any Bluetooth device nearby. Nothing in your setup or in Remote reads it.

The cleanup freed 213.6 KB, more than the 175 KB estimate, because some Wi-Fi and encryption code was only there for Bluetooth. It also freed about 25 KB of RAM.

The longer-term fix is the layout, not trimming. Your firmware is set up for an 8 MB flash chip, but the 4 MB layout only uses about 3 MB of it. The 8 MB layout gives each slot 3.9 MB, but switching needs one wired USB flash.

All sizes come from the builds’ link maps. 1 KB = 1,024 bytes.

## Where the space goes

![Bluetooth takes 138 KB of the 1 MB slot, six times the space left](images/flash-space-before-cleanup.png)

*Measured from the link map of the 4 MB Remote build before the cleanup. Shared text strings are counted with the code that uses them.*

The system code, Wi-Fi radio, Wi-Fi security and web server are what Remote and the hotspot run on. Of the large areas, only Bluetooth goes unused.

## Feature by feature

These are the pieces worth deciding about, largest first. The verdict is my suggestion; change it in the column and I’ll build from your choices.

| Feature | Size (KB) | What it does for you | Verdict |
| --- | --- | --- | --- |
| Bluetooth broadcast (“DigifizBLE”) | 138.1 | Sends rpm, speed, gear and the clock to Bluetooth devices. Nothing you have reads it. It also held about 25 KB of RAM. | Remove |
| Decimal number printing | 78.8 | Formats numbers with decimals for the web pages and settings. The small version of this library can’t print decimals, so it stays. | Keep |
| Remote page | 28.1 | Remote itself, stored compressed. | Keep |
| Error messages for a USB cable | 25.8 | Text the system prints when something fails, readable only with a laptop on the USB port. The cluster works the same without it. | Remove |
| WPA3 Wi-Fi | 21.6 | Lets the cluster join a WPA3-only network as a client. Its own hotspot doesn’t use WPA3. | Your call |
| Original page (/classic) | 11.0 | Your backup page, and where the Wi-Fi name, password and segment colours are set. | Keep |
| Error-name table | 5.7 | Turns error numbers into names in those same USB messages. | Remove |
| Settings help text | 5.1 | The one-line explanations on the original page’s Settings tab. Remote doesn’t show them. | Your call |
| Enterprise Wi-Fi logins | 4.7 | Joining office networks that need a username and password (802.1X). Removing it may also drop up to 10 KB of encryption maths only it uses. | Remove |
| Wi-Fi settings page | 4.4 | The Wi-Fi tab’s page, stored uncompressed. Compressing it like the other pages saves about 3 KB and changes nothing else. | Trim |

## Cleanup options

| Option | Frees about | What changes for you | Effort |
| --- | --- | --- | --- |
| **A. Changes you’d never notice:** Bluetooth off, USB error messages off, error-name table off, Enterprise Wi-Fi off, Wi-Fi page compressed | 213.6 KB, measured after the cleanup. Free space is now 236 KB | Nothing on the cluster or in Remote. Wi-Fi no longer shares the radio with Bluetooth, which may make it a little steadier. Without the USB messages, a fault is harder to diagnose with a laptop. | One normal Remote install |
| **B. A plus your calls:** WPA3 off, settings help text shortened | About 20 KB more | The cluster can’t join a WPA3-only network as a client. The original page’s Settings tab shows shorter or no explanations. | Same install as A |
| **C. Move to the 8 MB layout** | About 2.9 MB of room per slot | Nothing day to day. Updates still install from Remote afterwards. | One wired USB flash from a laptop |

Option A is done: it’s in firmware 1.2.9 and later.

Option C is the real fix if the feature list keeps growing. Before planning it, one thing needs checking: that your chip really is 8 MB (I’d add a chip-size readout to the Firmware card first). The settings storage is already at the same address and size in both layouts, so a wired flash that leaves it alone keeps your settings and odometer.

Keep as they are: the Wi-Fi radio and web server (Remote needs them), the Remote and original pages, and decimal number printing.

Options B and C are still open. Change a verdict in the table and tell me if you want either.
