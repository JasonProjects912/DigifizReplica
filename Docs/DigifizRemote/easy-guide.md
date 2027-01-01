# Digifiz Remote: the easy guide

Dec 23, 2026 · Jason

Digifiz Remote lets you change every setting on a Digifiz Next cluster from your phone, with big buttons and plain words. It talks to the cluster over the cluster’s own Wi-Fi, so it works anywhere, with no internet and no app to install.

There are two ways to use it:

- **As a bookmark.** Works on any Digifiz Next. You set it up once at home (Step 2).
- **Built into the cluster.** After you install the Remote firmware (Step 5), you just open the cluster’s page and Remote is there. No bookmark needed.

## What you need

- A Digifiz Next cluster fitted in the car, with the ignition able to switch on.
- A phone: an iPhone with Safari, or an Android phone with Chrome.
- The link to the Digifiz Remote page, from whoever shared this guide with you.
- About 10 minutes at home, with internet, for the one-time setup.
- Only for the firmware install: the firmware file for your cluster, saved on your phone beforehand.

## Step 1: Connect your phone to the cluster

The cluster makes its own Wi-Fi network. Your phone joins it like any other Wi-Fi, but it has no internet, so you turn off mobile data first. Otherwise the phone may ignore the cluster and the page won’t load. You do this every time you use Remote, unless you set up your iPhone to leave mobile data on (below).

### On an iPhone

1. **Turn the ignition on.** The cluster lights up and starts its Wi-Fi.
2. **Turn off mobile data.** Open **Settings**, tap **Cellular** (called **Mobile Service** outside the US), and turn **Cellular Data** off. Quicker: swipe down from the top-right corner and tap the antenna button so it turns grey.
3. **Join the cluster’s Wi-Fi.** Open **Settings**, tap **Wi-Fi**, and make sure Wi-Fi is on. Under Networks, tap **Digifiz\_AP**. Some clusters show **PHOL-LABS2** instead.
4. **Password, if it asks.** Most clusters have none. If it asks, try **87654321**, the default from the manual, or the password you set yourself.
5. **Ignore “No Internet Connection”.** It shows under the network name and is normal. Stay connected.
6. **Open the cluster’s page.** Open **Safari**, tap the address bar, type **192.168.4.1** and tap **Go**. The cluster’s page opens. Wait for the green **Connected** dot.

### iPhone: leave mobile data on (set up once)

Do this once and you never turn mobile data off for the cluster again. Your other apps keep working over mobile data while you’re on the cluster’s Wi-Fi. It changes only how your iPhone joins the cluster’s network. The cluster isn’t touched, so other phones aren’t affected and you can’t lose access to it.

1. **Join the cluster’s Wi-Fi as above,** with mobile data off this one time.
2. **Open the network’s settings.** Open **Settings**, tap **Wi-Fi**, and tap the **ⓘ** next to **Digifiz\_AP**.
3. **Switch to manual.** Tap **Configure IP**, then **Manual**.
4. **Enter the numbers:**
   - **IP Address:** 192.168.4.200
   - **Subnet Mask:** 255.255.255.0
   - **Router:** leave it empty
5. **Save.** Tap **Save**, then turn mobile data back on.
6. **Check it.** Open **Safari** and go to **192.168.4.1**. The cluster’s page opens with mobile data on.

From then on: ignition on, join Digifiz\_AP (or let the iPhone rejoin by itself), and open 192.168.4.1.

- **Two iPhones on one cluster:** give the second one **192.168.4.201**.
- **To undo it:** tap the ⓘ again and set **Configure IP** back to **Automatic**.
- **Android phones** don’t have a reliable way to do this, so they keep turning mobile data off.

### On an Android phone

1. **Turn the ignition on.**
2. **Turn off mobile data.** Swipe down twice from the top of the screen and tap **Mobile data** (on some phones it’s under **Internet**) so it turns off.
3. **Join the cluster’s Wi-Fi.** Open **Settings**, tap **Network & internet** (or **Connections**), then **Wi-Fi**, and tap **Digifiz\_AP** (or **PHOL-LABS2**).
4. **Password, if it asks.** Usually none. Otherwise try **87654321** or the one you set.
5. **Say yes to staying connected.** If the phone says the network has no internet and asks whether to stay connected, tap **Yes** or **Keep**. Tick **Don’t ask again** if you see it.
6. **Open the cluster’s page.** Open **Chrome**, type **192.168.4.1** in the address bar and press Enter. Wait for the green **Connected** dot.

### When you’re done

Turn mobile data back on, or your phone won’t get internet away from home Wi-Fi. An iPhone set up to leave mobile data on has nothing to do here. Your phone may also rejoin the cluster’s Wi-Fi by itself next time you’re in the car. If your internet seems broken in the car later, check you’re not still on Digifiz\_AP.

**Not Secure?** Safari calls the cluster’s page Not Secure because it’s plain http on the cluster’s own hotspot, and a private address like 192.168.4.1 can’t get a certificate. That’s expected. If a full-page warning comes up first, tap through it. Turning off **Settings › Apps › Safari › Not Secure Connection Warning** also removes it, but for every website. A Wi-Fi password on the cluster is what keeps the connection private.

## Step 2: Open Remote

Look at the page that opened at 192.168.4.1:

- **You see Digifiz Remote, with big cards and buttons.** The Remote firmware is installed. You’re done with this step, so skip to Step 3.
- **You see the original cluster page, with tabs along the top.** Your cluster has the standard firmware. Use the Remote bookmark below. Setting it up needs internet, so do it at home, or leave the cluster’s Wi-Fi and turn mobile data back on first. You only do this once.

### Set up the bookmark on an iPhone (once, at home)

1. Open the **Digifiz Remote page link** in **Safari**.
2. Tap **Copy bookmark code**. If nothing happens, tap in the code box, tap **Select All**, then **Copy**.
3. Tap the **Share** button (the square with an arrow; on newer iPhones it’s under the **•••** button), then **Add Bookmark**.
4. Name it **Digifiz Remote**, set the location to **Favorites**, and tap **Save**.
5. Open your bookmarks (the book icon, or **•••** › **Bookmarks**), go to **Favorites**, tap **Edit**, then tap **Digifiz Remote**.
6. Tap the web address under the name, clear it with the **ⓧ**, paste the code, and tap **Done**. The address should now start with **javascript:**

### Set up the bookmark on Android (once, at home)

1. Open the **Digifiz Remote page link** in **Chrome** and tap **Copy bookmark code**.
2. Tap **⋮**, then the **☆** star to bookmark the page.
3. Tap **⋮** › **Bookmarks**, tap **⋮** next to the new bookmark, then **Edit**.
4. Name it **Digifiz Remote**, replace the web address with the code you copied, and go back to save.

Android hasn’t been tried in a car yet. It should work the same way.

### Open Remote in the car

1. Do Step 1, so the cluster’s page is open with the green **Connected** dot.
2. **iPhone:** tap the address bar, then tap **Digifiz Remote** in your Favorites. **Android:** type **Digifiz** in the address bar and tap the bookmark in the suggestions. Chrome only runs it from there, not from the bookmarks list.
3. Remote opens on top of the cluster’s page. If you tapped too early, it waits and opens by itself once the page connects.

## Step 3: Set everything up the first time

Work down the Remote page in this order. Each card has a name at the top. Changes show on the cluster straight away, but **nothing is kept until you tap Save to cluster** at the bottom of the page.

1. **Save a backup first.** In **Backup & restore**, tap **Back up settings**. Your phone saves a file with every setting and the odometer. Keep it somewhere safe. If anything goes wrong later, this puts everything back.
2. **Pick your units.** In **Units & options**, turn on **Miles**, **Fahrenheit**, **Gallons** and **MPG** if you want them.
3. **Set the clock.** In **Clock**, tap **Set clock to phone time**. Turn on **Keep in sync** and Remote corrects the clock each time you open it. Turn on 12-hour clock for 7:36 instead of 19:36.
4. **Check the odometer.** In **Odometer**, the real number shows. To change it, tap **Set odometer**, type the new number and confirm.
5. **Set the fuel tank.** In **Fuel tank**, type your tank size and tap **Set tank size**.
6. **Fix the speedometer.** Drive at a steady speed and check your real speed on a phone GPS app (have a passenger do this). In **Calibrate speedometer**, type what the cluster shows and your real speed, then tap **Apply**.
7. **Fix the tach, if needed.** In **Calibrate tach**, type what the cluster shows and the real rpm, then tap **Apply**. **Fill “cluster shows” from live rpm** fills in the first box for you.
8. **Set your rev limit.** In **Rev limit & shift light**, type the rpm where your engine’s limiter cuts in. 7,200 is filled in, the usual VW limit. One switch sets the tach’s red zone 600 rpm before the limiter, then a shift flash 200 rpm before it.
9. **Make it look how you like.** Tap a **Colour theme**, or use the **Style builder** to pick a colour for each part and check it in the preview before you tap **Apply to cluster**. Set **Brightness** while you’re there. The drawing of your cluster above the themes always shows the theme it has now, and follows your cluster every couple of seconds: tach, speed, coolant, fuel, clock and MFA. Drag its sliders or tap Sweep to try other values; a few seconds after you let go it goes back to the real readings. For green, yellow and red bars, turn on Tach zones or Coolant zones in the Style builder. Tach zones start from your rev limit. Coolant zones keep a warmed-up engine (about 194°F, 90°C) in the middle of the bar, turn yellow above where the fans normally hold it, and red at the coolant warning. You can move where yellow and red start.
10. **Turn on the warnings you want.** **Coolant warning**, **Oil temp warning**, **Low fuel color** and **Speed warning** each have a switch and a number. Most have a test button so you can see what it looks like.
11. **Save.** Tap **Save to cluster** at the bottom. The **Unsaved changes** bar goes away when it’s done.
12. **Save a second backup.** Back in **Backup & restore**, tap **Back up settings** again, so your backup has all your new settings.

### Last step: Wi-Fi auto off (optional)

Once you’re happy with everything, you can turn on **Wi-Fi auto off** in **Units & options** and save. The cluster’s Wi-Fi then turns off about a minute after you start the car, unless a phone is connected. To use Remote again later, join the Wi-Fi within a minute of turning the ignition on.

## Step 4: Use Remote day to day

Remote is one long page. Scroll down to find each card by its name. Anything you change, tap **Save to cluster** to keep it. Cards marked *Remote firmware* only show after Step 5.

### While you drive

- **MFA display:** **Next page** flips through the MFA readings. **Memory 1** and **2** are two separate sets of trip numbers. **Reset value** clears the reading that’s showing. Have a passenger do this, or do it before you pull out.
- **Odometer:** **Reset trip** zeroes the trip counter.
- **Live readings:** turn the switch on to see rpm, speed, coolant, oil, fuel and outside temperature on your phone, plus a drawing of your cluster that shows what it shows right now, down to the digits it’s lighting with the Remote firmware. Lamps drawn as outlines (battery, high beam, headlights) are ones the cluster can’t report. Pick 2, 5 or 10 updates per second; faster is smoother but uses a little more battery. Passengers only: don’t watch it while driving. **No signal** means that sender is unplugged or its wire is broken.
- **Trip computer** (*Remote firmware*): distance, average speed, time and economy for both MFA memories.
- **Boost** (*Remote firmware*, optional): if you’ve wired a boost gauge’s output to the cluster, turn on **Boost input** on the Boost card. It shows boost now, the peak with the rpm it happened at, an all-time peak, overboost count and time in boost. The MFA gets a boost page after outside temperature (b7.45; the b can be turned off on the Boost card). Above your overboost warning the MFA switches to boost and flashes. Tap **Zero** once with the engine off. A gauge that also reads vacuum works too: enter its low-end pressure as a negative number on the Boost card (see the wiring guide). Leave it off if you don’t have the wiring: nothing changes.
- **Wideband** (*Remote firmware*, optional): if you’ve wired a gaugeless wideband controller’s output to the cluster, turn on **Wideband input** on the Wideband card. It shows the mixture as AFR with Miles on, or lambda with Miles off, on its own MFA page (14.70 or L1.00). With boost on too, set a lean warning: if the mixture stays leaner than your limit under boost, the MFA switches to the wideband page and flashes, and the card keeps the leanest reading. It’s only read with the engine running: the card shows **Engine off** until then, **Warming up** for up to a minute after the start, and **No signal** if the controller’s output still isn’t there after that. Leave it off if you don’t have the wiring: nothing changes.
- **Check engine light** (*Remote firmware 1.5.0*): the cluster has no check engine light of its own, but it reads the ECU’s check engine wire (pin 20 of the Mk3 cluster plug; the check-engine input on the service connector of Mk1/Mk2 boards). The **Check engine light** card shows **Off**, **On** or **Flashing**. It’s only read once the engine has run for the **start delay** (5 seconds to start with), because with the key on and the engine off the ECU lights it to check the bulb. Until then the card says **Engine off** or **Starting**. **Flashing** means a misfire bad enough to damage a catalyst: back off. With the engine off, **ECU wire** shows **Lit** if the cluster can see the wire.
  - **Log:** the card lists the last 16 changes with the time, odometer, rpm, speed, boost and AFR at that moment, kept with the key off too. A light that’s on at every start, from a code you already know about, is logged once, not every start. **Clear log** empties it.
  - **Show it on the logo:** turn this on (on the Check engine card, or under **Logo light** on the Colour theme card) and the PHL logo becomes a check engine light: dark until the light is on with the engine running, then amber, flashing when the ECU flashes it.
  - The light only says the ECU has a code, not which one, and while one code keeps it on, a second one can’t change it. VCDS reads the codes.
- **Outside temperature reads far too cold?** The firmware starts out set for the MK1/MK2 sensor. On the **Outside temperature** card, pick the sensor your car has (MK1/MK2, MK3, or MK4 and later); the card shows what each choice would read. For an exact reading, open **Calibrate to a thermometer**, enter what a thermometer next to the sensor reads, and tap **Save to cluster**. A second calibration on a day at least 18 °F (10 °C) warmer or colder also sets the sensor’s curve.

### Fast log for tuning (*Remote firmware 1.5.0*, optional)

For tuning, with the boost and wideband inputs wired. Turn on **Fast log** on its card and tap **Save to cluster**. The cluster then keeps the last 30 seconds of rpm, speed, boost and AFR, about 100 readings a second, in its memory (not its flash). Nothing changes on the cluster’s display.

- **Record a drive:** tap **Start fast recording**, drive, then tap **Stop and save**. The spreadsheet file (CSV) saves to your phone or computer. Keep the screen on and the page open. It saves as it goes, so if the page reloads it offers to save what it had.
- **Save last 30 s:** tap it right after a pull you want, without recording first.
- **Mark:** while recording, tap **Mark** (on a computer, press the space bar or M) at a moment you want to find later. Marks are numbered in the file.
- **Pulls:** with the boost input on, each time boost stays above the pull level (2 psi to start with) for a second, that’s a numbered pull, kept with 3 seconds before it and 2 after. A dip of under a second, like a shift, stays in the same pull. The card lists each pull with its rpm range, peak boost and leanest AFR.
- **AFR map:** after saving, the card shows the average AFR for each rpm and boost range. Decel fuel cut, when the wideband reads very lean off boost, is left out so it doesn’t make cells look lean. The file keeps every reading.

**Recording options**, at the bottom of the card:

- **Chip or tune** and **Notes** go at the top of the file. The chip or tune also goes in the file name, so each log matches the EPROM it ran on.
- **Save:** the whole drive, or just the pulls.
- **A pull is boost above:** the boost that starts a pull.
- **AFR delay for the map:** the wideband sees exhaust a moment after it leaves the engine, so its reading is a little late. This moves each AFR reading back to the rpm and boost it came from, on the map only. To find it, look in a log for a sharp rise in boost and see how much later the AFR moves. 0 leaves the map as read.
- **Write to a file as it records:** on a computer in Chrome or Edge. You pick the file when you tap Start, and it’s written as you drive.

**On a laptop:** open 192.168.4.1 in the laptop’s browser, the same as on a phone. On a wide window Remote groups the cards by what they’re for: Tuning, Driving, Warnings, Calibration and sensors, Look and lights, Fuel and service, and Setup, two or three columns wide, with a link to each group at the top. The fast log sits on top of Tuning, with a live chart of rpm, boost and AFR while recording, shaded red while the check engine light flashes. Keep the lid open and the laptop plugged in. The chart is for a passenger or for after a pull, not for the driver.

**What’s in the file:** lines starting with # describe the recording: your calibration, chip or tune, notes and options. Then there’s one row per reading:

- time
- rpm
- speed, straight from the sensor without the speedometer’s smoothing, in mph with Miles on
- boost and AFR (also as lambda)
- the raw input millivolts and the wideband’s state
- warnings
- the check engine light: 0 engine not running yet, 1 off, 2 on, 3 flashing
- coolant, oil and outside temperature
- pull and mark numbers

A summary of the pulls, marks and any check engine flashing is at the end. The drive log on the Peaks & drive log card has a check engine column too. The cluster works out rpm and speed about 32 times a second, so each of those values repeats for about 3 rows. Boost and AFR are new at every reading.

### Keep track

- **Fuel log:** at every fill-up, type how much fuel you added, tick **Filled to full**, and tap **Log fill-up**. After two full fill-ups it shows your real MPG and how far you can go on what’s left. **Undo last entry** fixes a mistake.
- **Service reminders:** tap **Add a reminder** for jobs like oil changes. They’re due by odometer reading. Tap **Done** when you’ve done the job.
- **Peaks & drive log:** the highest readings since you started. **Start recording** saves a drive to a spreadsheet file on your phone. **Reset peaks** starts fresh.

### Check and fix

- **Wiring check** (*Remote firmware*): turn it on, then work each switch: lights, indicators, high beam, brake pedal and so on. Each one lights up on your phone when the cluster sees it. If one doesn’t light, check that wire. **Check engine** should show **On** with the key on and the engine off (the ECU’s bulb check).
- **Display test** (*Remote firmware*): runs the speedometer, tach, coolant bar and fuel number through their whole range in 10 seconds, so you can spot a dead segment.
- **Warnings:** the coolant, oil temp and low fuel cards each have a test button that shows the warning for a few seconds.
- **Beeper:** turns the warning beep on or off, with a **Test beeper** button. Not every cluster has a beeper fitted, so a silent test can be normal.

### Just for fun

- **Gear flash:** shows your gear number for a moment after each shift. Put the phone in a mount, tap **Start learning** before you pull out, and drive through every gear, holding each one steady for about 5 seconds. Park, tap **Stop**, then **Use these**. Don’t handle the phone while driving.
- **Parked light show** (*Remote firmware*): pick an effect, colour and brightness. It only plays while you’re parked with the ignition on, and stops by itself when the engine starts or the car moves.
- **Top light strip:** turns the glow along the top of the cluster on, off or dimmer.

### Everything else

- **More › All settings** lists every setting the cluster has, with a search box.
- **More › What’s new** lists what changed in this version, with a link to the full change log.
- **Firmware › Settings storage** (*Remote firmware 1.5.1*) shows how full the cluster’s settings storage is and whether your last save was stored. If Save to cluster ever says the cluster couldn’t store your settings, they only last until the key goes off: tell whoever gave you the firmware, and send them a screenshot of this row.
- **Open the original page**, at the very bottom, takes you back to the cluster’s standard page.

## Step 5: Install the Remote firmware (optional)

The Remote firmware builds Remote into the cluster, so 192.168.4.1 opens it straight away with no bookmark. It also adds the wiring check, display test, trip computer, parked light show and more. Your settings and odometer carry over. It takes about 5 minutes.

### At home, with internet

1. **Find your layout.** Do Steps 1 and 2, scroll to the **Firmware** card, and read the line at the top. It says **4 MB layout** or **8 MB layout**. Write it down.
2. **Save the right file to your phone.** Get it from whoever shared this guide: **digifiz-next-remote-1.4.0-4mb.bin** for 4 MB, or **digifiz-next-remote-1.4.0-8mb.bin** for 8 MB. Tap the file and choose **Download** or **Save to Files**. An iPhone puts it in **Files › Downloads**; Android puts it in **Downloads**.

Do this before you go to the car. The cluster’s Wi-Fi has no internet, so you can’t download anything once you’re connected.

### In the car

1. **Get ready.** Park, ignition on, engine off. Make sure your phone has some charge.
2. **Connect and open Remote.** Do Steps 1 and 2.
3. **Choose the file.** Scroll to **Firmware**, tap **Choose firmware file**, and pick the file you saved. Remote checks it and shows, for example, “Digifiz firmware v1.0.24-remote-1.4.0 … for the Digifiz Next with the 4 MB layout”. A red message means it’s the wrong file, and nothing has changed. Remote won’t install a file for a different cluster type (like the ReFIZ), the wrong layout, or one of the other files that come in a release zip.
4. **Save a backup.** Tap **Save backup**. When your phone asks, tap **Download** or **Save**. Keep this file. The card shows **Backup saved** with the time.
5. **Install.** Tap **Install** and confirm. A progress bar runs for under a minute. Keep the screen on and stay on this page. Don’t turn off the ignition. If the Wi-Fi drops for a moment, Remote tries again by itself.
6. **Wait for the restart.** The cluster restarts and the page reconnects by itself. If your phone drops off the cluster’s Wi-Fi, join **Digifiz\_AP** again and open **192.168.4.1**.
7. **Leave the ignition on for one more minute.** The new firmware checks that it started properly. If it can’t start properly, the cluster goes back to your old firmware by itself after a few tries.
8. **Check it worked.** Open **192.168.4.1**. Remote should open straight away. The **Firmware** card shows **v1.0.24-remote-1.4.0** (or **remote-1.4.0** on the 8 MB layout). Your settings and odometer are still there.

If the install stops with an error, just tap **Install** again. Nothing changes on the cluster until the whole file has gone over.

## If something goes wrong

| What you see | What to do |
| --- | --- |
| Safari or Chrome can’t open 192.168.4.1 | The phone isn’t on the cluster’s Wi-Fi, or it went back to mobile data. Check the ignition is on, join **Digifiz\_AP** again and turn mobile data off. On an iPhone set up to leave mobile data on, check the ⓘ next to Digifiz\_AP still shows Manual with the Router empty. |
| **Digifiz\_AP** isn’t in the Wi-Fi list | If you turned on **Wi-Fi auto off**, the Wi-Fi has switched itself off. Turn the ignition off and on, then join within a minute. |
| The cluster’s page never shows the green dot | Reload the page and wait a few seconds. Still nothing? Turn the ignition off and on and start again from Step 1. |
| Nothing happens when you tap the bookmark | Edit the bookmark: its address must start with **javascript:**. If not, copy the code again and paste it in. On an iPhone, also check **Settings › Apps › Safari › Advanced › JavaScript** is on. |
| “Digifiz Remote only works on your cluster’s own page” | You tapped the bookmark on another page. Tap **OK** to open 192.168.4.1. |
| Remote shows **Offline · tap** | Tap it to reconnect. Still offline? Check the Wi-Fi, reload the page and open Remote again. |
| A setting looks wrong and you want to undo it | In **Backup & restore**, tap **Restore last backup** or **Restore from file** and pick your backup. Tap **See changes** to check, then **Restore**. |
| The firmware install stops with an error | Tap **Install** again. Nothing changes until the whole file has gone over. |
| The cluster won’t come back after an install | Turn the ignition off and on, up to six times. After five starts that don’t finish, the cluster goes back to the old firmware by itself. |

### Going back to the original firmware

Install the original firmware the same way as Step 5, using **digifiz-next-v1.0.24-4mb.bin** (4 MB layout) or **digifiz-next-original-254e421-8mb.bin** (8 MB layout). Your settings and odometer carry over. Afterwards, use Remote with the bookmark again.

## Good to know

- **Save, then back up.** Tap **Save to cluster** after any change, and save a fresh backup after big changes. Keep your backup files.
- **The original page is always there.** Use it for the Wi-Fi name and password and the segment colours. Tap **Open the original page** at the bottom of Remote, or go to **192.168.4.1/classic** with the Remote firmware.
- **New version of Remote?** If you use the bookmark, open the Remote page link again, copy the code, edit the bookmark and paste it over the old address.
- **Keep your eyes on the road.** Make changes while parked, or have a passenger do it.
- **Unofficial.** Digifiz Remote isn’t made by PHOL-LABS. It’s built from their published open-source firmware and only sends the same commands the standard page sends. Use it at your own risk.

[Digifiz Remote page](https://claude.ai/artifact/4yH6HSWNncNGQPLiSGTvd1) · [Detailed firmware guide](install-firmware.md)
