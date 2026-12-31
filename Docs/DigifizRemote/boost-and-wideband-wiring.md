# AEM boost gauge into the Digifiz Next: wiring and parts

Dec 24, 2026 · Jason

Run the AEM gauge’s white wire through a 10 kΩ resistor to pin 4 of the cluster’s 4-pin ADC Exp. plug, put a 15 kΩ resistor from pin 4 to pin 3, and connect the brown wire to pin 3. That turns the gauge’s 0.5–4.5 V output into 0.30–2.70 V, inside the cluster’s 3.3 V input. It needs Remote firmware 1.4.0. Pin 2 is for a wideband: see Add the wideband, below (firmware 1.4.0).

## How it connects

![The divider turns 0.5–4.5 V into 0.30–2.70 V at pin 4](images/boost-divider-circuit.png)

*AEM analog output to the Digifiz ADC Exp. plug · two resistors*

The brown wire and the bottom of the 15 kΩ both land on pin 3, the cluster’s ground, so the gauge and cluster measure against the same reference. The gauge’s red and black power wires don’t go to this plug.

## Parts list

The gauge’s own power wiring (red to switched 12 V on a 5 A fuse, black to ground) is part of the normal gauge install and isn’t listed here.

| Part | Spec | Qty | What it’s for |
| --- | --- | --- | --- |
| 10 kΩ resistor | 1% metal film, ¼ W, through-hole | 1 (buy a few) | In series with the AEM white wire, the top of the divider |
| 15 kΩ resistor | 1% metal film, ¼ W, through-hole | 1 (buy a few) | From cluster pin 4 to pin 3, the bottom of the divider |
| Pre-crimped 4-pin lead for the ADC Exp. socket | KF2510 (2.54 mm) 4-pin female housing on about 20 cm of 22 AWG wire, ends stripped and tinned (cut the tinned ends off before crimping), such as Abra CAB-KF2510-4-F | 1 | Plugs into the cluster. Boost uses positions 3 and 4. Position 1 comes out; 2 waits for a wideband |
| Signal wire | 2-core, 22 AWG (0.35 mm²), twisted pair or shielded | Gauge-to-cluster run plus 30 cm | Carries white and brown from the gauge to the cluster |
| Uninsulated butt splices | Seamless barrel crimp splices, 22–18 AWG (red size) | A pack | One for each joint A, B and C, two at the gauge end, and three more for a wideband |
| Heat shrink | Adhesive-lined, about 3 mm and 6 mm | A few pieces | Over each splice, then one piece over the whole divider |
| 2-pin connector (optional) | Deutsch DT, Superseal or similar weatherproof pair | 1 pair | Lets the gauge or the cluster come out without cutting wires |
| Tools | Ratcheting crimper with a die for uninsulated terminals, wire strippers, heat gun, a pin to release terminals, multimeter (DC volts and ohms) | — | Building and checking the lead |

## Build the divider lead

Resistors have no polarity, so neither one can go in backwards. What can go wrong is where each one goes. The 10 kΩ sits **in** the white wire. The 15 kΩ goes **across**, from the cluster side of the 10 kΩ (joint B) to the brown wire (joint C). Build it all at the cluster end, a few centimetres from the plug.

![The 15 kΩ starts at joint B, after the 10 kΩ](images/boost-divider-layout.png)

*Physical layout of the divider lead · joints A, B, C*

### Tell the parts apart

| Part | 1% resistor (5 bands) | 5% resistor (4 bands) | Meter reads |
| --- | --- | --- | --- |
| 10 kΩ | brown, black, black, red, brown | brown, black, orange, gold | 9.9–10.1 kΩ |
| 15 kΩ | brown, green, black, red, brown | brown, green, orange, gold | 14.85–15.15 kΩ |

Only the second band differs: black on the 10 kΩ, green on the 15 kΩ. Bands are hard to read on blue bodies, so meter each resistor and keep the two apart until they’re crimped in.

### Steps

1. **Find which lead wires are 3 and 4.** Key on, meter on DC volts, black probe on chassis ground. Touch the red probe to each end pin of the cluster’s ADC Exp. socket: the one reading 3.3 V is pin 1, and pins 3 and 4 are the far two. Key off. Hold the lead’s plug up to the socket the way it latches, and tape-flag the wires for positions 3 and 4.
2. **Take out position 1.** Press each terminal’s catch through the small window in the housing with a pin and pull the wire out. If it won’t come, cut that wire about 1 cm from the housing and seal the end with heat shrink folded over. Leave position 2 in place with its end taped: it is for a wideband later. Nothing should connect to pin 1, the cluster’s unfused 3.3 V.
3. **Run the signal pair.** Cut the 2-core wire to reach from the gauge to the back of the cluster, with slack to pull the cluster out. Route it away from the coil, plug leads and alternator wiring. Flag which core is signal (white) and which is ground (brown). Don’t join the gauge end yet.
4. **Heat shrink on first.** Slide a small piece onto the signal core, lead wire 4 and lead wire 3, and one large piece over the whole bundle. Cut the lead’s tinned ends off and strip each wire about 1/4 in (6 mm): solder under a crimp creeps, and the joint works loose. Crimped joins stay flexible and don’t weaken the wire the way solder does.
5. **Joint A.** Trim the resistor legs to about 1/2 in (12 mm). Fold one leg of the 10 kΩ back on itself, so the thin leg fills the barrel. In one butt splice, crimp the signal core into one end and that folded leg into the other. Tug each side: neither should move.
6. **Joint B.** In a second splice, lead wire 4 goes into one end, and the other 10 kΩ leg and one leg of the 15 kΩ go in together at the other end. Crimp and tug.
7. **Joint C.** In a third splice, lead wire 3 goes into one end, and the other 15 kΩ leg and the ground core go in together at the other end. Crimp and tug.
8. **Check with the meter on ohms** before anything has power (table below). The first row alone tells you whether it’s right.
9. **Insulate.** The splices are bare metal, so shrink the pieces over A, B and C separately (B and C must not touch), then the large piece over the whole divider.
10. **Gauge end.** Join the signal core to the AEM **white** wire (Connector A pin 9) and the ground core to the **brown** wire (pin 10). Crimp each in a butt splice and heat shrink it, or use the 2-pin connector. Leave the AEMnet wires (pins 3 and 4) alone.
11. **Ground the gauge at the cluster’s ground.** Put the gauge’s black power ground on the same ground point the cluster harness uses, so the two grounds agree.

### Ohm check, before power

Meter on ohms, gauge end not joined yet (or the gauge unplugged).

| Meter between | Built right | Resistors swapped | 15 kΩ at joint A |
| --- | --- | --- | --- |
| Plug position 4 and position 3 | 15 kΩ | 10 kΩ | 25 kΩ |
| Signal core and position 4 | 10 kΩ | 15 kΩ | 10 kΩ |
| Signal core and position 3 | 25 kΩ | 25 kΩ | 15 kΩ |
| Ground core and position 3 | 0 Ω | 0 Ω | 0 Ω |

0 Ω between positions 4 and 3 means joints B and C are touching. An open reading (OL) means a crimp didn’t catch the wire or the resistor leg: cut it out and crimp a new splice.

## Check it before and after plugging in

The divider passes 60% of the gauge’s voltage (15 kΩ ÷ 25 kΩ). The cluster reads up to about 3.1 V on these pins, so even the gauge’s 5 V maximum stays inside it.

| Boost | AEM white to brown | Cluster pin 4 to pin 3 |
| --- | --- | --- |
| 0 psi (engine off) | 0.50 V | 0.30 V |
| 7.5 psi | 2.50 V | 1.50 V |
| 15 psi (top of the gauge) | 4.50 V | 2.70 V |
| 5 V, the most the output gives | 5.00 V | 3.00 V |

1. **Check the gauge output.** Key on, engine off, lead not plugged in. AEM’s manual says the brown wire must sit on power ground for a bench reading, so clip the pin 3 lead to ground with a jumper for this check. White to brown should read 0.50 V.
2. **Check the divider.** With the same jumper, measure plug position 4 to position 3: 0.29–0.31 V. About 0.20 V: the resistors are swapped. About 0.50 V: the 15 kΩ is missing or at joint A. 0 V: joint A or B is open, or B touches C. Don’t plug in above 3.0 V.
3. **Plug in.** Key off, remove the jumper, plug the lead into the ADC Exp. socket, key on.
4. **Check from the phone.** On Remote’s Boost card (next section), **Pin voltage** should read 0.28–0.32 V. A lower reading means something on the cluster’s board also loads that pin. The cluster’s input circuit isn’t published, so this check is the proof; see the calibration step below if it’s off.

## Set it up in Remote

The Boost card shows up with Remote firmware 1.4.0 or later. Boost stays off until you turn it on, so the cluster works as before.

1. **Turn it on.** Boost card › **Boost input** on, **Signal wire on**: ADC Exp. pin 4 (OUT−). It starts at pin 2, so change it. Tap **Save to cluster**.
2. **Zero it.** Key on, engine off: **Pin voltage** about 0.30 V and **Boost now** 0.0 psi. Open **Calibration** and tap **Zero (engine off)**, then **Save to cluster**. Zero moves both calibration points by the same amount, so the reading now becomes 0 psi.
3. **Set the overboost warning.** It starts at 10.0 psi. Set it a little above the most boost you expect, then **Save to cluster**. Above it the MFA switches to the boost page and flashes between its normal colour and its warning colour (set by Warning colour) until boost drops 0.5 psi below the warning. Then it goes back to the page you were on. Enter 0 to turn the warning off.
4. **Check it against the AEM.** After a drive, compare the Boost card’s **Peak** with the gauge’s own peak (press **PEAK** on the AEM). Within about 0.2 psi, you’re done.
5. **If the peaks differ,** set Calibration › **mV at full scale** to: mV at 0 psi + (mV at full scale − mV at 0 psi) × cluster peak ÷ AEM peak. Example: with the defaults (300 and 2700), a cluster peak of 7.0 psi against an AEM peak of 7.3 psi gives 300 + 2400 × 7.0 ÷ 7.3 = 2601. Tap **Set calibration**, then **Save to cluster**.

**A gauge that also reads vacuum** (*Remote firmware 1.5.0*): the AEM 30-0309 starts at 0 psi, so leave **Low end (psi)** at 0. For a gauge whose output starts below 0, such as a −30 inHg to 35 psi gauge, enter its low-end pressure as a negative number: −14.7 psi for −30 inHg, at the low-end voltage (0.5 V through the divider is 300 mV). Set **Full scale** to its top pressure. The Remote and the fast log then show vacuum as a negative pressure. The MFA shows it as 0. **Zero (engine off)** still makes atmospheric 0 psi.

**On the cluster:** the MFA’s boost page comes after outside temperature. It reads **b7.45** for 7.45 psi with Miles on, or bar with Miles off, and from 10 psi it drops the b (**12.34**). The b can be switched off on the Boost card (Letter b on the boost page). Dashes mean no reading: the pin is outside the calibrated range, so check the wiring. MFA reset on the boost page clears the peak, the overboost count and the time in boost. Until the MFA stalk is wired, Remote’s MFA **Next page** gets you there.

**What it keeps:** the peak and the rpm it happened at, an all-time peak, the number of overboosts, and the time spent above 1 psi. They’re saved on the cluster every 30 seconds and at key-off. **Reset peak** clears all but the all-time peak; **Reset all** clears that too. The drive log gets a boost column, and Peaks gets a **Max boost** tile.

## Add the wideband

A gaugeless AEM X-Series Inline (30-0310) goes on plug position 2 through a second divider of the same values, and shares position 3 for ground. It needs Remote firmware 1.4.0. The kit comes with the Bosch LSU 4.9 sensor and a weld-in bung.

| Part | Qty | What it’s for |
| --- | --- | --- |
| 10 kΩ resistor, 1% metal film, ¼ W | 1 | In line on the controller’s white wire |
| 15 kΩ resistor, 1% metal film, ¼ W | 1 | From position 2 to position 3 |
| 2-core 22 AWG wire, twisted or shielded | Controller to cluster | White and brown from the controller |

1. **Mount the sensor.** Put the bung 18 inches (45 cm) after the exhaust port, in the downpipe, with the sensor more than 10° above horizontal but not straight up. The exhaust ahead of it must be leak-free, or it reads lean.
2. **Power the controller.** Red to switched 12 V with a 5 A fuse, black to the same ground point as the cluster.
3. **Build the second divider on lead wire 2,** the one you left taped. It is the same as the boost one: the controller’s **white** core through the 10 kΩ to a joint with the 15 kΩ and lead wire 2.
4. **Share the ground.** Leave joint C as it is. Cut lead wire 3 about halfway between the plug and joint C, and strip both ends. In a butt splice, the plug side goes into one end; the joint C side, the other leg of the second 15 kΩ and the controller’s **brown** core go in together at the other end. Crimp, tug, then heat shrink.
5. **Ohm check, before power** (gauge and controller unplugged): position 2 to 3 reads 15 kΩ, the wideband’s white core to position 2 reads 10 kΩ, and position 2 to position 4 reads 30 kΩ. If position 2 to 4 reads 0 Ω, the two dividers are touching.
6. **Turn it on in Remote.** Wideband card › **Wideband input** on, **Signal wire on** ADC Exp. pin 2 (OUT+). Tap **Save to cluster**. With the engine off, **Mixture now** shows **Engine off**: the wideband is only read while the tach shows the engine running. The pin voltage still shows, so you can check the wiring with the key on. Start the engine and it shows **Warming up** while the controller puts out under 0.5 V, usually within 30 seconds, and then the reading. A warmed-up engine at 14.7 AFR shows about 1.86 V on the pin.
7. **Set the lean warning** from your tune: the leanest mixture you accept, and the boost above which it counts (3.0 psi to start). It needs the boost input on. Tap **Save to cluster**.

**On the cluster:** the wideband page comes after boost. It reads **14.70** for AFR with Miles on, or **L1.00** for lambda with Miles off, and dashes while the sensor warms up or reports a fault. If the mixture stays leaner than your limit for half a second under boost, the MFA switches to the wideband page and flashes in its warning colour, ahead of overboost. MFA reset on that page clears the leanest reading and the warning count. Lifting off the throttle reads full lean while the ECU cuts fuel; that isn’t under boost, so it doesn’t warn.

## Good to know

- **Never wire the white wire straight to the cluster.** The gauge puts out up to 5 V and the pin is a 3.3 V input. The divider is what makes it safe.
- **Leave ADC Exp. pin 1 empty.** It’s the cluster’s 3.3 V supply, with no fuse.
- **Pin 4 for boost, pin 2 for a wideband.** Both pins read the same way, but the stock firmware’s wideband reading uses pin 2, so boost goes on pin 4.
- **A wideband later.** A gaugeless AEM X-Series Inline (30-0310) uses the same white and brown output and the same 0.5–4.5 V range, so it takes a second divider with the same values: white through 10 kΩ to position 2, a 15 kΩ from position 2 to position 3, brown to position 3. Firmware 1.4.0 reads it: see Add the wideband, above.
- **Economy is only a rough guess.** Without a MAP sensor, the MFA economy page works from rpm and speed with a fixed manifold pressure, so it can’t see throttle or boost. A proper estimate needs its own absolute MAP sensor on pin 2, one that reads vacuum. The AEM can’t stand in because it only reads above atmosphere, and pin 2 goes to the wideband. Keep *Consumption sensor option* off and use Remote’s fuel log for real MPG.
- **AEMnet (CAN) isn’t usable here.** The Digifiz Next has no CAN transceiver, so the analog output is the way in.
- **Sensor errors.** The AEM’s valid output is 0.50–4.50 V. Outside that (a pin reading below about 0.24 V or above about 2.76 V), the cluster shows dashes, doesn’t count peaks and doesn’t warn. Under the range is **Warming up** for the first minute after the engine starts, then **No signal**: nothing connected, no power to the controller, or a controller fault. Over the range is **Sensor error**, the controller’s own fault signal.
- **Accuracy.** With 1% resistors the divider’s ratio is within about 0.8%, about 0.1 psi at 15 psi, and the cluster’s own input adds a little more. Zero takes out any offset; the AEM peak check takes out the rest.
- **No capacitor needed.** The firmware smooths both readings, so each divider is just its two resistors. If the Pin voltage on the Boost or Wideband card jumps around by a few hundredths of a volt with the engine running, add a 0.1 µF ceramic capacitor (printed 104, no polarity) across that 15 kΩ.

Sources: [AEM X-Series boost gauge 30-0309 instructions](https://documents.aemelectronics.com/41b574e3b44087a3dd14704b4f0de4b4dce18705.pdf) (pinout, 0.5–4.5 V scaling, brown-wire grounding, peak recall); [AEM X-Series Inline wideband 30-0310 instructions](https://bar-tek.com/media/80/e9/29/1706516779/30-0310-X-Series-Inline-Wideband-UEGO-Sensor-Controller.pdf) (wiring, sensor mounting, scaling, warm-up and error voltages); the Digifiz Next manual’s connector table (ADC Exp. pins); Remote firmware 1.4.0.
