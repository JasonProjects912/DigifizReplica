/* Digifiz Remote — phone-first control panel for Digifiz Next (PHOL-LABS).
   Runs on top of the cluster's own page. env = {send, params, setParam, portal} */
function DR(env) {
  var d = document, P = {}, LIST = [], dirty = false, liveOn = false, liveT = 0;
  var KEYS = {
    miles: /^miles option$/i, fahr: /^fahre/i, gal: /^gallons option$/i, mpg: /^mpg option$/i,
    wifiOff: /^wifi auto off$/i, mfaEn: /^mfa option enable$/i, auto: /^auto brightness$/i,
    bright: /^brightness level$/i, spd: /^speed coefficient$/i, rpm: /^rpm coefficient$/i,
    tank: /^fuel tank capacity$/i, backR: /^back r color$/i, backG: /^back g color$/i, backB: /^back b color$/i,
    clock12: /^12-hour clock$/i, logo: /^logo light$/i, logoCel: /^logo light shows check engine$/i, celDelay: /^check engine start delay s$/i,
    mainR: /^main r color$/i, maxRpm: /^maximum rpm$/i, mainG: /^main g color$/i, mainB: /^main b color$/i,
    redSeg: /^redline segments$/i, custom: /^custom scheme$/i, rpmMode: /^rpm color mode$/i, rpmThr: /^rpm alert threshold$/i, rpmHys: /^rpm alert hysteresis$/i,
    rpmR: /^rpm alert r$/i, rpmG: /^rpm alert g$/i, rpmB: /^rpm alert b$/i, blinkMs: /^color alert blink period ms$/i,
    mfaState: /^mfa function state$/i, mfaBlock: /^mfa block ind\.$/i, lowL: /^low fuel threshold \(l\)$/i, lowG: /^low fuel threshold \(gal\)$/i,
    g1: /^1-st gear coefficient$/i, g2: /^2-nd gear coefficient$/i, g3: /^3-rd gear coefficient$/i, g4: /^4-th gear coefficient$/i,
    g5: /^5-th gear coefficient$/i, g6: /^6-th gear coefficient$/i, gearInd: /^gear change indicator$/i, gearRef: /^gear indicator in refuel$/i,
    buzz: /^buzzer option$/i, hotBeep: /^overheat beeper$/i, cc: /^engine size cc$/i, ecal: /^economy calibration %$/i, consum: /^consumption sensor option$/i,
    fx: /^led effect$/i, fxHue: /^effect hue$/i, fxVal: /^effect value$/i, testMode: /^test mode$/i, inv03: /^invert 0\.3 bar input$/i,
    cmin: /^min\. coolant temp\.$/i, cmax: /^max\. coolant temp\.$/i,
    bIn: /^boost input$/i, bLo: /^boost mv at 0 psi$/i, bHi: /^boost mv at full scale$/i, bFs: /^boost full scale psi x10$/i, bPlo: /^boost psi at low end x10$/i, bWarn: /^overboost psi x10$/i, bLetter: /^boost page b$/i,
    wIn: /^wideband input$/i, wLo: /^wideband mv at low end$/i, wHi: /^wideband mv at high end$/i, wAlo: /^wideband afr at low end x100$/i,
    wAhi: /^wideband afr at high end x100$/i, wLean: /^lean warning afr x100$/i, wLeanB: /^lean warning above boost psi x10$/i,
    aB: /^air thermistor beta$/i, aR: /^air default resistance$/i, fl: /^fast log$/i
  };
  [['cool', 'coolant'], ['oil', 'oil mfa'], ['fuel', 'fuel'], ['spdw', 'speed']].forEach(function (a) {
    [['Mode', 'color mode'], ['Thr', 'alert threshold'], ['Hys', 'alert hysteresis'], ['R', 'alert r'], ['G', 'alert g'], ['B', 'alert b']]
      .forEach(function (f) { KEYS[a[0] + f[0]] = new RegExp('^' + a[1] + ' ' + f[1] + '$', 'i'); });
  });
  // Colour themes: [name, main colour]. Classic is the firmware's own default.
  // A two-tone theme writes the cluster's per-segment colour table (custom scheme)
  // A style gives each part of the display its own colour (the cluster's per-segment table, "custom scheme").
  // Labels are the lit scale numbers, units and MFA legend; their backlight runs at about a third.
  var PARTS = [['tach', 'Tach bar'], ['cool', 'Coolant bar'], ['speed', 'Speed'], ['clock', 'Clock & odometer'], ['mfa', 'MFA'], ['fuel', 'Fuel'], ['label', 'Labels'], ['logo', 'Logo']];
  var PAL = [['Classic', [180, 240, 6]], ['Green', [30, 255, 10]], ['Amber', [255, 120, 0]], ['Red', [255, 20, 0]], ['Blue', [0, 120, 255]],
    ['White', [210, 225, 255]], ['Soft white', [140, 140, 130]], ['Off', [0, 0, 0]]];
  var G = [30, 255, 10], R = [255, 20, 0], SW = [140, 140, 130];
  var TWO = { name: 'Green & red', tach: G, nums: R, st: { tach: G, cool: G, speed: R, clock: R, mfa: R, fuel: R, label: SW, logo: SW } };
  var MINE = 'My style';
  // Coolant bar zones: segments counted from the bottom (1..14); yellow and red start at y and r
  var ZG = [30, 255, 10], ZY = [255, 190, 0], ZR = [255, 20, 0];
  function zOk(z) { return !!z && z.y >= 2 && z.r > z.y && z.r <= 14; }
  // The bar spans the cluster's min..max coolant settings (60-120 °C stock, so 90 °C fills 7 of 14: the middle).
  // Segment n lights once the coolant reaches cTemp(n).
  function cScale() { var lo = val('cmin'), hi = val('cmax'); return lo != null && hi != null && hi > lo ? [lo, hi] : [60, 120]; }
  function cTemp(n) { var s = cScale(); return s[0] + n * (s[1] - s[0]) / 14; }
  function cBar(t) { var s = cScale(); return Math.max(2, Math.min(14, Math.ceil((t - s[0]) * 14 / (s[1] - s[0]) - 1e-9))); }
  function coolWarn() { return key('coolMode') && val('coolMode') > 0 ? val('coolThr') : (+store('dr_cool_warn') || 110); }
  // Default zones: green through normal running and fan cycling, yellow above where the fans normally hold it
  // (105 °C), red from the coolant warning (110 °C unless set otherwise)
  function zDef() { var y = cBar(105), r = Math.max(cBar(coolWarn()), y + 1); if (r > 14) { r = 14; y = 13; } return { y: y, r: r }; }
  // Tach zones: the bar has 49 segments over 0-8000 rpm; segment n (1..49) lights at n * 8000 / 49 rpm
  var TSEG = 8000 / 49;
  function tSeg(rpm) { return Math.max(2, Math.min(49, Math.round(rpm / TSEG))); }
  function tRpm(n) { return Math.round(n * TSEG / 50) * 50; }
  function fmtN(x) { return String(x).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function tzOk(t) { return !!t && t.y >= 2 && t.r > t.y && t.r <= 49; }
  // Most VW engines cut at 7200 rpm. Yellow 1500 below the limiter, red 600 below; the shift flash comes 200 below.
  function revLim() { var v = parseInt(store('dr_rev_limit'), 10); return v >= 3000 && v <= 8000 ? v : 7200; }
  function tzDef(lim) { var L = lim || revLim(), y = tSeg(L - 1500), r = Math.max(tSeg(L - 600), y + 1); return { y: Math.min(y, 48), r: Math.min(r, 49) }; }
  // Warning colour for the coolant, oil, fuel and rev-limit warnings. A warning swaps a readout between its own
  // colour and this one, so Auto avoids red on a readout that is already red.
  var WSTY = [['auto', 'Auto: red, or yellow on red numbers'], ['red', 'Red'], ['yellow', 'Yellow'], ['white', 'White'], ['off', 'Flash off (the number blinks)']];
  var WCOL = { red: [255, 0, 0], yellow: [255, 190, 0], white: [255, 255, 255], off: [0, 0, 0] };
  var FX = ['Off', 'Colour cycle', 'Fire', 'Magic', 'Plasma', 'Clouds', 'Afterglow', 'Colour shift', 'Segment fire', 'Rainbow', 'Glitter', 'Wave', 'Breathing', 'Confetti'];
  var THEMES = [['Classic', [180, 240, 6]], ['Green', [40, 255, 30]], ['Amber', [255, 120, 0]],
    ['Red', [255, 20, 0]], ['Blue', [0, 120, 255]], ['White', [210, 225, 255]]];
  var CSS =
    ':root{--bg:#0d0f10;--card:#181b1d;--line:#2a2f33;--tx:#eef1f2;--mut:#9aa3a8;--acc:#ffa31a;--ok:#3ddc84;--bad:#ff5a4f}' +
    '*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}' +
    'html{scroll-padding:80px 0 110px;overflow-x:hidden}html,body{margin:0;background:var(--bg);color:var(--tx);font:16px/1.4 -apple-system,BlinkMacSystemFont,"SF Pro Text",Roboto,sans-serif}' +
    '#dr{max-width:560px;margin:0 auto;padding:0 12px 110px}' +
    'header{position:sticky;top:0;z-index:5;background:rgba(13,15,16,.94);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:space-between;padding:calc(10px + env(safe-area-inset-top)) max(16px,calc(50vw - 268px)) 10px;border-bottom:1px solid var(--line);margin:0 0 12px}' +
    'h1{font-size:19px;margin:0;letter-spacing:.2px}h1 b{color:var(--acc)}' +
    '#conn{display:flex;align-items:center;gap:7px;font-size:14px;color:var(--mut);background:var(--card);border:1px solid var(--line);border-radius:20px;padding:6px 12px}' +
    '#conn i{width:9px;height:9px;border-radius:50%;background:var(--bad)}#conn.on i{background:var(--ok)}' +
    '.c{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:14px;margin:0 0 12px}' +
    '.c h2{font-size:13px;font-weight:600;color:var(--mut);text-transform:uppercase;letter-spacing:.8px;margin:0 0 10px}' +
    '.g2{display:grid;grid-template-columns:1fr 1fr;gap:10px}.g3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px}' +
    'button{font:inherit;font-weight:600;color:var(--tx);background:#262b2f;border:1px solid #343a3f;border-radius:12px;min-height:50px;padding:10px 12px;width:100%}' +
    'button:active{transform:scale(.98);background:#30363b}button.p{background:var(--acc);color:#1a1000;border-color:var(--acc)}' +
    'button.big{min-height:64px;font-size:18px}button:disabled{opacity:.45}' +
    'label.btn{display:flex;align-items:center;justify-content:center;text-align:center;font-weight:600;background:#262b2f;border:1px solid #343a3f;border-radius:12px;min-height:50px;padding:10px 12px;cursor:pointer}label.btn:active{background:#30363b}' +
    '.themes{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.themes button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:70px;font-weight:600}.sbr{padding:9px 0 10px;border-top:1px solid var(--line)}.sbr>span{display:block;font-size:14px;color:var(--mut);margin-bottom:7px}.sbd{display:flex;gap:8px;flex-wrap:nowrap}.sbd button{width:30px;height:30px;min-height:0;padding:0;flex:0 0 30px;border-radius:50%;background:var(--c);border:2px solid #2a2f33}.sbd button.off{background:linear-gradient(135deg,transparent 44%,#8a9298 44%,#8a9298 56%,transparent 56%),#000;border-color:#4a5156}.sbd button.on{border-color:#fff;box-shadow:0 0 0 2px var(--acc)}.cus{position:relative;width:30px;height:30px;flex:0 0 30px;border-radius:50%;background:conic-gradient(red,yellow,lime,cyan,blue,magenta,red);border:2px solid #2a2f33}.cus.on{border-color:#fff;box-shadow:0 0 0 2px var(--acc)}.cus input{opacity:0;position:absolute;inset:0;width:100%;height:100%;padding:0;border:0}.face{display:block;width:100%;margin:10px 0 4px;border-radius:12px;background:#050606}.trips{display:grid;grid-template-columns:1fr 1fr;gap:10px}.trip{background:#0f1214;border:1px solid #2a2f33;border-radius:12px;padding:10px 12px}.trip.on{border-color:var(--acc)}.trip b{display:block;margin-bottom:6px}.trip div{display:flex;justify-content:space-between;font-size:14px;padding:2px 0}.trip span{color:var(--mut)}.wr{display:flex;justify-content:space-between;align-items:center;min-height:40px;border-top:1px solid var(--line);font-size:15px}.wr i{font-style:normal;font-size:13px;padding:3px 10px;border-radius:999px;background:#22272b;color:var(--mut)}.wr i.on{background:var(--ok);color:#06210f}.wr i.on.al{background:var(--acc);color:#2a1600}.wr.hit{background:rgba(255,163,26,.12)}.fl,.sv{border-top:1px solid var(--line);padding:9px 0;font-size:14px}.fl{display:flex;justify-content:space-between}.sv .g3{display:grid;grid-template-columns:1fr 1fr auto;gap:8px;align-items:end}.sv label{font-size:12px;color:var(--mut)}.sv input{min-height:40px;font-size:15px}input.hue{-webkit-appearance:none;appearance:none;height:14px;border-radius:7px;margin:14px 0;background:linear-gradient(90deg,red,yellow,lime,cyan,blue,magenta,red)}input.hue::-webkit-slider-thumb{-webkit-appearance:none;width:26px;height:26px;border-radius:50%;background:#fff;border:2px solid #222}input.hue:disabled{opacity:.35}.tile .bad{color:var(--bad);font-size:15px}.fws{display:grid;grid-template-columns:30px 1fr auto;gap:10px;align-items:center;min-height:56px;border-top:1px solid var(--line)}.fws>span{width:26px;height:26px;border-radius:50%;background:#22272b;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:600}.fws.done>span{background:var(--ok);color:#06210f}.fws small{display:block;color:var(--mut);font-size:13px}.fws button{width:auto;min-height:44px;padding:0 16px}.themes button.wide{grid-column:span 3;flex-direction:row;gap:12px;min-height:56px}.themes button.wide small{display:block;font-weight:400;opacity:.75;font-size:12px}.themes button i{display:block;width:22px;height:22px;border-radius:50%;box-shadow:0 0 12px}.themes button.sel{border-color:var(--acc);box-shadow:inset 0 0 0 1px var(--acc)}' +
    '.flmap{width:100%;table-layout:fixed;border-collapse:collapse;font:12px/1.2 "SF Mono",ui-monospace,Menlo,monospace;margin-top:8px;font-variant-numeric:tabular-nums}.flmap th{color:var(--mut);font-weight:500;padding:4px 2px;text-align:center}.flmap td{text-align:center;padding:5px 1px;border:1px solid var(--bg);border-radius:4px;background:#14171a;color:#59626a}.flmap td small{display:block;font-size:9px;opacity:.7}.flmap td.fr{background:#123a5c;color:#cfe6ff}.flmap td.fg{background:#14452a;color:#c9f5d9}.flmap td.fy{background:#5a4210;color:#ffe2a8}.flmap td.fx{background:#5c1914;color:#ffd2cc}.flmap th.rp{text-align:right;padding-right:6px;width:40px}.fllg{display:flex;gap:10px;flex-wrap:wrap;font-size:12px;color:var(--mut);margin-top:6px}.fllg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:4px;vertical-align:-1px}' +
    '#fastChart{display:none;width:100%;height:250px;margin-top:10px;border-radius:12px;background:#0b0d0e;border:1px solid var(--line)}' +
    '#fastPulls .pl{font-size:14px;padding:7px 0;border-top:1px solid var(--line)}#fastPulls .pl:first-of-type{border-top:0}#fastKeys{display:none}#fastOpt{margin-top:12px}' +
    '#dr.wide{max-width:1468px}#dr.wide .wgh{font-size:19px;font-weight:700;color:var(--tx);letter-spacing:0;text-transform:none;margin:22px 4px 10px}' +
    '#dr.wide .wgrp:first-child .wgh{margin-top:6px}#dr.wide .wcols{display:flex;gap:12px;align-items:flex-start}#dr.wide .wcol{flex:1 1 0;min-width:0}' +
    '#wnav{display:flex;flex-wrap:wrap;gap:4px;justify-content:center;flex:1;margin:0 16px}#wnav a{color:var(--mut);text-decoration:none;font-size:14px;font-weight:600;padding:6px 10px;border-radius:14px}' +
    '#wnav a:hover{color:var(--tx);background:var(--card)}' +
    '@media (min-width:1100px){header{padding-left:max(16px,calc(50vw - 722px));padding-right:max(16px,calc(50vw - 722px))}' +
      '#savebar div{max-width:1444px}#fastCard.rec #fastChart{display:block}#fastKeys{display:block}.flmap{max-width:760px}}' +
    '.prog{height:10px;border-radius:6px;background:#262b2f;overflow:hidden;margin-top:10px}.prog i{display:block;height:100%;width:0;background:var(--acc);transition:width .2s}' +
    '.fh{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}#rsList{font-size:14px;color:var(--mut);margin:6px 0 0}#rsList div{border-top:1px solid var(--line);padding:6px 0}' +
    '.row{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:48px;border-top:1px solid var(--line)}.row:first-of-type{border-top:0}' +
    '.row span small{display:block;color:var(--mut);font-size:13px}' +
    '.v{font:700 30px/1.1 "SF Mono",ui-monospace,Menlo,monospace;color:var(--acc);font-variant-numeric:tabular-nums}' +
    '.mut{color:var(--mut);font-size:14px;margin:8px 0 0}' +
    'input[type=number],input[type=text],input[type=search],select{font:inherit;font-size:17px;color:var(--tx);background:#0f1214;border:1px solid #343a3f;border-radius:12px;min-height:50px;padding:10px 12px;width:100%}' +
    'input:focus{outline:2px solid var(--acc);outline-offset:-1px}' +
    'label.f{display:block;font-size:13px;color:var(--mut);margin:12px 0 6px}' +
    '.sw{position:relative;width:54px;height:32px;flex:none}.sw input{opacity:0;position:absolute;inset:0;margin:0;z-index:1}' +
    '.sw span{position:absolute;inset:0;border-radius:20px;background:#3a4045;transition:.2s}.sw span:after{content:"";position:absolute;left:3px;top:3px;width:26px;height:26px;border-radius:50%;background:#fff;transition:.2s}' +
    '.sw input:checked+span{background:var(--ok)}.sw input:checked+span:after{transform:translateX(22px)}' +
    'input[type=range]{width:100%;height:40px;accent-color:var(--acc)}' +
    '.tiles{display:grid;grid-template-columns:1fr 1fr;gap:8px}.tile{background:#0f1214;border:1px solid var(--line);border-radius:12px;padding:10px}.tile small{color:var(--mut);font-size:12px;text-transform:uppercase;letter-spacing:.6px}' +
    '.tile .v{font-size:26px}.tile .v small{display:block;text-transform:none;letter-spacing:0;font-size:12px}.res{background:#0f1214;border:1px dashed #3a4045;border-radius:12px;padding:10px 12px;margin:10px 0}' +
    'details>summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:600;color:var(--mut);text-transform:uppercase;letter-spacing:.8px}' +
    'details>summary::-webkit-details-marker{display:none}details>summary:after{content:"+";font-size:22px;color:var(--acc)}details[open]>summary:after{content:"\\2212"}details[open]>summary{margin-bottom:10px}' +
    '.prm{border-top:1px solid var(--line);padding:10px 0}.prm b{font-weight:600}.prm small{display:block;color:var(--mut);font-size:13px;margin:2px 0 8px}.prm .ln{display:flex;gap:8px;align-items:center}.prm .ln button{width:auto;min-width:72px}' +
    '#log{background:#070809;border:1px solid var(--line);border-radius:12px;padding:10px;font:13px/1.4 ui-monospace,Menlo,monospace;white-space:pre-wrap;max-height:220px;overflow:auto;margin:10px 0 0;color:#b9f6ca}' +
    '#savebar{position:fixed;left:0;right:0;bottom:0;z-index:6;padding:10px 12px calc(10px + env(safe-area-inset-bottom));background:rgba(13,15,16,.96);border-top:1px solid var(--line)}' +
    '#savebar div{max-width:560px;margin:0 auto;display:flex;gap:10px;align-items:center}#savebar span{flex:1;font-size:14px;color:var(--mut)}#savebar button{width:auto;flex:none;min-width:150px}' +
    '#savebar.dirty span{color:var(--acc);font-weight:600}' +
    '#toast{position:fixed;left:50%;top:calc(70px + env(safe-area-inset-top));transform:translateX(-50%) translateY(-20px);opacity:0;z-index:9;background:#fff;color:#111;font-weight:600;padding:10px 16px;border-radius:12px;transition:.25s;pointer-events:none;max-width:90vw;text-align:center}' +
    '#toast.on{opacity:1;transform:translateX(-50%)}#toast.err{background:var(--bad);color:#fff}' +
    '.warn{color:var(--acc)}' +
    '.cell{border-top:1px solid var(--line);padding:9px 0}.cell b{font-weight:600}.cell small{display:block;color:var(--mut);font-size:13px;margin-top:2px}.cell .fx{color:var(--bad)}.cell .on{color:var(--acc)}.nt{color:var(--tx)}.v.bad{color:var(--bad)}';

  var H =
    '<header><h1>Digifiz <b>Remote</b></h1><div id="conn"><i></i><span>Connecting…</span></div></header>' +
    '<main id="dr">' +
    c('MFA display', '<div class="g2"><button class="big p" data-a="mfa">Next page</button><button class="big" data-a="mfareset">Reset value</button></div>' +
      '<div class="row" style="margin-top:8px"><span>Memory<small id="memNote">Two separate sets of trip numbers</small></span><div class="g2" style="width:150px;flex:none;gap:6px"><button data-a="mem" data-v="0" id="mem0">1</button><button data-a="mem" data-v="1" id="mem1">2</button></div></div>' +
      '<p class="mut">Reset clears the value on the page that’s showing, in the memory that’s selected.</p>') +
    c('Clock', '<div class="row"><span>Cluster<small id="clkPhone"></small></span><span class="v" id="clk">--:--</span></div><button class="p" data-a="sync">Set clock to phone time</button>' + tg('clock12', '12-hour clock', '7:36 instead of 19:36') +
      '<div class="row"><span>Keep in sync<small>Sets the cluster from the phone when they differ by a minute or more</small></span><label class="sw"><input type="checkbox" id="clkAuto"><span></span></label></div>') +
    c('Odometer', '<div class="row"><span>Current reading</span><span class="v" id="odo">—</span></div>' +
      '<label class="f" for="odoIn">New odometer reading</label><div class="g2"><input id="odoIn" type="number" inputmode="numeric" placeholder="e.g. 123456"><button data-a="odo">Set odometer</button></div>' +
      '<p class="mut">Tip: note your reading before any firmware update.</p><div style="margin-top:10px"><button data-a="trip">Reset trip</button></div>') +
    '<section class="c"><div class="row" style="min-height:40px"><span><b>Live readings</b><small>Turn off when you’re done</small></span><label class="sw"><input type="checkbox" id="liveSw"><span></span></label></div>' +
      '<svg id="lvFace" class="face" viewBox="278 108 780 345" role="img" aria-label="Your cluster, live" style="display:none"></svg><p class="mut" id="lvNR" style="display:none;margin:0 0 6px">Outlined lamps (battery, high beam, headlights) are lit by the cluster\u2019s own circuit, not its firmware, so it can\u2019t report them.</p>' +
      '<div class="row" id="lvRateRow" style="display:none"><span>Updates per second<small>Faster looks smoother and uses a little more battery</small></span>' +
      '<select id="lvRate" style="width:auto"><option value="2">2</option><option value="5">5</option><option value="10">10</option></select></div>' +
      '<div class="tiles" id="tiles" style="margin-top:8px"></div><p class="mut" id="liveNote"></p></section>' +
    '<section class="c" id="pkCard"><h2>Peaks &amp; drive log</h2><div class="tiles" id="pkTiles"></div>' +
      '<p class="mut" id="pkNote">Peaks count while Live readings, the wiring check or a recording is on.</p>' +
      '<div class="g2" style="margin-top:10px"><button data-a="pkReset">Reset peaks</button><button class="p" data-a="logGo" id="logB">Start recording</button></div>' +
      '<div class="res" id="logRes">Records a reading about twice a second and saves it as a spreadsheet (CSV). Keep the screen on and this page open.</div></section>' +
    '<section class="c" id="fastCard" style="display:none"><h2>Fast log</h2>' +
      '<p class="mut" id="fastOld" style="display:none">Needs Digifiz Remote firmware 1.5.0 or later. It records about 100 readings a second of rpm, speed, boost and AFR for tuning.</p><div id="fastMain">' +
      '<div class="row"><span>Fast log<small>About 100 readings a second of rpm, speed, boost and AFR, for tuning</small></span><label class="sw"><input type="checkbox" id="fastSw"><span></span></label></div>' +
      '<p class="mut" id="fastOff">Off. When it\u2019s on, the cluster keeps the last 30 seconds in its memory (not its flash) for this card to save. It uses about 48 KB of the cluster\u2019s RAM.</p>' +
      '<div id="fastSet"><div class="g2"><button class="p" data-a="fastGo" id="fastB">Start fast recording</button><button data-a="fastLast" id="fastLastB">Save last 30 s</button></div>' +
      '<canvas id="fastChart" role="img" aria-label="Live rpm, boost and AFR for the last 20 seconds"></canvas>' +
      '<div class="res" id="fastRes">Record a whole drive, or tap Save last 30 s right after a pull. The file is a spreadsheet (CSV) with the calibration written at the top.</div>' +
      '<div id="fastPulls"></div>' +
      '<details id="fastOpt"><summary>Recording options</summary>' +
        '<label class="f" for="fastChip" style="margin-top:0">Chip or tune</label><input id="fastChip" type="text" maxlength="40" autocomplete="off" placeholder="e.g. ABA stage 1 v3">' +
        '<label class="f" for="fastNotes">Notes</label><input id="fastNotes" type="text" maxlength="120" autocomplete="off" placeholder="e.g. 91 octane, cold morning">' +
        '<p class="mut">Both go at the top of the file, and the chip or tune goes in its name too.</p>' +
        '<label class="f" for="fastKeep">Save</label><select id="fastKeep"><option value="drive">The whole drive</option><option value="pulls">Just the pulls</option></select>' +
        '<label class="f" for="fastThr">A pull is boost above (<span id="fastThrU">psi</span>)</label><input id="fastThr" type="number" inputmode="decimal" step="0.1" min="0.3">' +
        '<p class="mut" id="fastThrN"></p>' +
        '<label class="f" for="fastDelay">AFR delay for the map (ms)</label><input id="fastDelay" type="number" inputmode="numeric" step="10" min="0" max="1000">' +
        '<p class="mut">The wideband sees exhaust a moment after it leaves the engine, so its reading is a little late. This moves each AFR reading back to the rpm and boost it came from. To find it, look in a log for a sharp rise in boost and see how much later the AFR moves. 0 leaves the map as read; the file always has the AFR as read.</p>' +
        '<div class="row" id="fastFileRow" style="display:none"><span>Write to a file as it records<small>On a computer in Chrome or Edge. You pick the file when you tap Start</small></span><label class="sw"><input type="checkbox" id="fastFile"><span></span></label></div>' +
        '<p class="mut" id="fastKeys">While recording, press the space bar or M to mark a moment. On a phone, tap Mark.</p>' +
      '</details></div>' +
      '<div class="res" id="fastPend" style="display:none"></div><div id="fastMap"></div></div></section>' +
    '<section class="c" id="bstCard"><h2>Boost</h2>' +
      '<div class="row"><span>Boost input<small>A boost gauge\u2019s analog output, through a divider, on the ADC Exp. plug</small></span><label class="sw"><input type="checkbox" id="bstSw"><span></span></label></div>' +
      '<p class="mut" id="bstOff">Off, and nothing changes on the cluster. Turn it on once the gauge output is wired to the ADC Exp. plug through a divider (the pin must stay under 3.3 V).</p><div id="bstSet">' +
      '<label class="f" for="bstPin">Signal wire on</label><select id="bstPin"><option value="1">ADC Exp. pin 2 (OUT+)</option><option value="2">ADC Exp. pin 4 (OUT\u2212)</option></select>' +
      '<div class="tiles" id="bstTiles" style="margin-top:12px"></div><p class="mut" id="bstNote"></p>' +
      '<div class="g2" style="margin-top:10px"><button data-a="bstReset">Reset peak</button><button data-a="bstAll">Reset all</button></div>' +
      '<p class="mut">Reset peak clears the peak, overboost count and time in boost (so does MFA reset on the boost page). Reset all clears the all-time peak too. The cluster keeps these through key-off.</p>' +
      tg('bLetter', 'Letter b on the boost page', 'Shows b7.45 instead of 7.45. The b goes once boost reaches 10') +
      '<label class="f" for="bstWarn">Overboost warning above (<span id="bstWU">psi</span>)</label><div class="g2"><input id="bstWarn" type="number" inputmode="decimal" step="0.1" min="0" placeholder="0 = off"><button data-a="bstWarnSet">Set warning</button></div>' +
      '<p class="mut" id="bstWarnN"></p>' +
      '<details id="bstCal"><summary>Calibration</summary>' +
      '<p class="mut" style="margin-top:0" id="bstCalN">The pin voltage at 0 psi and at full scale. The defaults suit an AEM 0\u201315 psi gauge output (0.5\u20134.5 V) through a 10k/15k divider.</p>' +
      '<div class="g2"><label class="f" style="margin:0"><span id="bstLoL">mV at 0 psi</span><input id="bstLo" type="number" inputmode="numeric"></label><label class="f" style="margin:0">mV at full scale<input id="bstHi" type="number" inputmode="numeric"></label></div>' +
      '<div class="g2"><label class="f" id="bstPloL">Low end (psi)<input id="bstPlo" type="number" inputmode="decimal" step="0.1" max="0" min="-15"></label><label class="f"><span>Full scale (psi)</span><input id="bstFs" type="number" inputmode="decimal" step="0.1"></label></div>' +
      '<div class="g2" style="margin-top:10px"><button data-a="bstZero">Zero (engine off)</button><button class="p" data-a="bstCalSet">Set calibration</button></div>' +
      '<p class="mut" id="bstCalRes">Zero with the key on and the engine off: both points move so the reading now becomes 0 psi.</p></details></div></section>' +
    '<section class="c" id="wbCard"><h2>Wideband</h2>' +
      '<div class="row"><span>Wideband input<small>A wideband controller\u2019s analog output, through a divider, on the ADC Exp. plug</small></span><label class="sw"><input type="checkbox" id="wbSw"><span></span></label></div>' +
      '<p class="mut" id="wbOff">Off, and nothing changes on the cluster. Turn it on once the controller\u2019s output is wired to the ADC Exp. plug through a divider (the pin must stay under 3.3 V).</p><div id="wbSet">' +
      '<label class="f" for="wbPin">Signal wire on</label><select id="wbPin"><option value="1">ADC Exp. pin 2 (OUT+)</option><option value="2">ADC Exp. pin 4 (OUT\u2212)</option></select>' +
      '<div class="tiles" id="wbTiles" style="margin-top:12px"></div><p class="mut" id="wbNote"></p>' +
      '<div style="margin-top:10px"><button data-a="wbReset">Reset leanest</button></div>' +
      '<p class="mut">Clears the leanest reading under boost and the warning count (so does MFA reset on the wideband page). The cluster keeps these through key-off.</p>' +
      '<label class="f" for="wbLean">Lean warning when leaner than (<span class="wbU">AFR</span>)</label><input id="wbLean" type="number" inputmode="decimal" step="0.1" min="0" placeholder="0 = off">' +
      '<label class="f" for="wbLeanB">while boost is above (<span id="wbBU">psi</span>)</label><div class="g2"><input id="wbLeanB" type="number" inputmode="decimal" step="0.1" min="0"><button data-a="wbLeanSet">Set warning</button></div>' +
      '<p class="mut" id="wbLeanN"></p>' +
      '<details id="wbCal"><summary>Calibration</summary>' +
      '<p class="mut" style="margin-top:0">The pin voltage at each end of the controller\u2019s range and the AFR there. The defaults suit an AEM X-Series (0.5\u20134.5 V for 8.50\u201318.00 AFR) through a 10k/15k divider.</p>' +
      '<div class="g2"><label class="f" style="margin:0">mV at low end<input id="wbLo" type="number" inputmode="numeric"></label><label class="f" style="margin:0">AFR at low end<input id="wbAlo" type="number" inputmode="decimal" step="0.01"></label></div>' +
      '<div class="g2"><label class="f">mV at high end<input id="wbHi" type="number" inputmode="numeric"></label><label class="f">AFR at high end<input id="wbAhi" type="number" inputmode="decimal" step="0.01"></label></div>' +
      '<button class="p" data-a="wbCalSet" style="margin-top:10px">Set calibration</button><p class="mut" id="wbCalRes"></p></details></div></section>' +
    '<section class="c" id="celCard" style="display:none"><h2>Check engine light</h2>' +
      '<div class="tiles" id="celTiles"></div><p class="mut" id="celNow"></p>' +
      tg('logoCel', 'Show it on the logo', 'The PHL logo stays dark until it\u2019s on, then lights amber and flashes with it') +
      '<label class="f" for="celDl">Start delay (seconds)</label><div class="g2"><input id="celDl" type="number" inputmode="numeric" min="1" max="30"><button data-a="celDlSet">Set</button></div>' +
      '<p class="mut" id="celDlN">How long the engine runs before the light counts, so the key-on bulb check and cranking don\u2019t.</p>' +
      '<h2 style="margin:16px 0 0">Log</h2><div id="celLog"></div>' +
      '<div class="g2" style="margin-top:10px"><button data-a="celRef">Refresh</button><button data-a="celClr">Clear log</button></div>' +
      '<p class="mut">The cluster keeps the last 16 changes, with the key off too. A light that\u2019s on at every start, from a code you know about, is logged once.</p></section>' +
    '<section class="c" id="ambCard"><h2>Outside temperature</h2>' +
      '<p class="mut" style="margin-top:0">Pick the sensor your car has. The firmware starts out set for the MK1/MK2 sensor, so an MK3 or later sensor reads far too cold until you change it.</p>' +
      '<div class="tiles" id="ambTiles" style="margin-top:12px"></div>' +
      '<label class="f" for="ambSel">Sensor</label><select id="ambSel"></select><p class="mut" id="ambSelN"></p>' +
      '<details id="ambCalD"><summary>Calibrate to a thermometer</summary>' +
      '<p class="mut" style="margin-top:0">Leave a thermometer next to the sensor for 10 minutes, out of the sun and away from engine heat, then enter what it reads.</p>' +
      '<label class="f" for="ambReal">Thermometer reads (<span id="ambU">\u00b0F</span>)</label><div class="g2"><input id="ambReal" type="number" inputmode="decimal" step="0.1"><button class="p" data-a="ambCal">Calibrate</button></div>' +
      '<p class="mut" id="ambCalRes"></p>' +
      '<p class="mut" id="ambTwoN"></p></details>' +
      '<p class="mut" id="ambNote"></p></section>' +
    '<section class="c" id="tripCard"><h2>Trip computer</h2><div class="trips" id="trips"></div>' +
      '<p class="mut">Only the selected memory counts distance and time. Switch with the MFA memory button (MFA 1 / MFA 2).</p><button data-a="tripRf" style="margin-top:8px">Refresh</button></section>' +
    '<section class="c" id="wireCard"><div class="row" style="min-height:40px"><span><b>Wiring check</b><small>Flip a switch and watch its row</small></span><label class="sw"><input type="checkbox" id="wireSw"><span></span></label></div>' +
      '<div id="wires" style="display:none"></div>' +
      '<button data-a="dispTest" id="dispB" style="margin-top:10px">Display test (10 seconds)</button>' +
      '<p class="mut">The display test sweeps every digit and the tach to 8,000, so warnings may flash as it passes them. The odometer isn\u2019t affected.</p></section>' +
    c('Brightness', '<div class="row"><span>Automatic<small>Uses the light sensor</small></span><label class="sw"><input type="checkbox" data-t="auto"><span></span></label></div>' +
      '<label class="f" for="br">Manual level: <b id="brV">—</b></label><input type="range" id="br" min="0" max="60" step="1"><p class="mut" id="brNote">Used when Automatic is off. 45–55 is plenty; above 60 shortens LED life.</p>') +
    c('Colour theme', '<svg id="thFace" class="face" viewBox="278 108 780 345" role="img" aria-label="Your cluster with the theme it has now"></svg>' +
      '<div class="g2"><label class="f" style="margin:0">Tach <b id="pvRV"></b><input type="range" id="pvR" min="0" max="8000" step="50" value="3000"></label>' +
      '<label class="f" style="margin:0">Coolant <b id="pvTV"></b><input type="range" id="pvT" min="40" max="130" step="1" value="90"></label></div>' +
      '<button data-a="pvSweep" class="pvSw" style="margin:8px 0 4px">Sweep</button><p class="mut pvN" style="margin:0 0 12px"></p><div class="themes">' + THEMES.map(function (t, i) { return '<button data-a="theme" data-i="' + i + '"><i style="background:rgb(' + t[1].join(',') + ');color:rgb(' + t[1].join(',') + ')"></i>' + t[0] + '</button>'; }).join('') +
      '<button data-a="theme" data-i="two" class="wide" id="twoB"><i style="background:linear-gradient(90deg,rgb(' + TWO.tach.join(',') + ') 50%,rgb(' + TWO.nums.join(',') + ') 50%);color:rgb(' + TWO.nums.join(',') + ')"></i><span>' + TWO.name + '<small>Green tach, red numbers</small></span></button></div>' +
      '<div class="res" id="thmRes"></div>' +
      '<label class="f" for="wcSel">Warning colour</label><select id="wcSel">' + WSTY.map(function (w) { return '<option value="' + w[0] + '">' + w[1] + '</option>'; }).join('') + '</select>' +
      '<p class="mut" id="wcRes"></p>' + tg('logo', 'Logo light', 'The PHL logo on the faceplate') +
      tg('logoCel', 'Logo light shows check engine', 'Dark until the check engine light is on with the engine running, then amber') +
      '<p class="mut">A theme sets the display colour and, when it\u2019s on, the top light strip. Tap Save to keep it.</p>') +
    '<section class="c" id="sbCard"><h2>Style builder</h2>' +
      '<p class="mut" style="margin-top:0">Pick a colour for each part and check the preview, then apply it. The themes above stay as they are.</p>' +
      '<svg id="sbPrev" class="face" viewBox="278 108 780 345" role="img" aria-label="Preview of your style"></svg><button data-a="pvSweep" class="pvSw">Sweep</button><p class="mut pvN" style="margin:4px 0 0"></p>' +
      PARTS.map(function (pt) {
        return '<div class="sbr"><span>' + pt[1] + '</span><div class="sbd">' + PAL.map(function (c, i) {
          return '<button data-a="sbPick" data-p="' + pt[0] + '" data-c="' + i + '" aria-label="' + pt[1] + ': ' + c[0] + '" style="--c:rgb(' + c[1].join(',') + ')"' + (i === 7 ? ' class="off"' : '') + '></button>';
        }).join('') + '<label class="cus" aria-label="' + pt[1] + ': any colour"><input type="color" data-p="' + pt[0] + '"></label></div></div>';
      }).join('') +
      '<div class="sbr"><div class="row" style="border:0;padding:0"><span>Tach zones<small>Green, then yellow, then red as the revs climb</small></span>' +
        '<label class="sw"><input type="checkbox" id="sbTZone"><span></span></label></div>' +
        '<div class="g2" id="sbTZoneSet" style="margin-top:8px"><label class="f" style="margin:0">Yellow from (rpm)<select id="sbTy"></select></label>' +
        '<label class="f" style="margin:0">Red from (rpm)<select id="sbTr"></select></label></div>' +
        '<p class="mut" id="sbTZoneN" style="margin:8px 0 0"></p></div>' +
      '<div class="sbr"><div class="row" style="border:0;padding:0"><span>Coolant zones<small>Green, then yellow, then red as the bar fills</small></span>' +
        '<label class="sw"><input type="checkbox" id="sbZone"><span></span></label></div>' +
        '<div class="g2" id="sbZoneSet" style="margin-top:8px"><label class="f" style="margin:0">Yellow from bar<select id="sbZy"></select></label>' +
        '<label class="f" style="margin:0">Red from bar<select id="sbZr"></select></label></div>' +
        '<p class="mut" id="sbZoneN" style="margin:8px 0 0"></p></div>' +
      '<div class="g2" style="margin-top:12px"><button data-a="sbFrom">Start from current</button><button class="p" data-a="sbApply">Apply to cluster</button></div>' +
      '<div class="res" id="sbRes"></div></section>' +
    '<section class="c" id="fxCard"><h2>Parked light show</h2>' +
      '<label class="f" for="fxSel" style="margin-top:0">Effect</label><select id="fxSel">' + FX.map(function (n, i) { return '<option value="' + i + '">' + n + '</option>'; }).join('') + '</select>' +
      '<label class="f" for="fxHue">Colour</label><input type="range" id="fxHue" min="0" max="255" step="1" class="hue">' +
      '<label class="f" for="fxVal">Brightness</label><input type="range" id="fxVal" min="10" max="255" step="1">' +
      '<p class="mut">Plays only while parked with the ignition on. It switches off by itself the moment the engine runs or the car moves. Tap Save to keep it.</p></section>' +
    '<section class="c" id="topCard"><h2>Top light strip</h2>' +
      '<div class="row"><span>Light strip<small>The glow along the top of the cluster</small></span><label class="sw"><input type="checkbox" id="topSw"><span></span></label></div>' +
      '<label class="f" for="topLv">Strip brightness: <b id="topV">100%</b></label><input type="range" id="topLv" min="5" max="100" step="5" value="100">' +
      '<p class="mut">Changes show right away. Tap Save to keep them after the key is off.</p></section>' +
    c('Units & options', tg('miles', 'Miles', 'mph and miles') + tg('fahr', 'Fahrenheit', '°F temperatures') + tg('gal', 'Gallons', 'Fuel in gallons') + tg('mpg', 'MPG', 'Economy in mpg') +
      tg('mfaEn', 'MFA stalk buttons', 'Use wired MFA buttons') + tg('wifiOff', 'Wi-Fi auto off', 'Hotspot turns off a minute after start-up unless a phone is connected')) +
    c('Calibrate speedometer', '<div class="row"><span>Current value</span><span class="v" id="spdCur">—</span></div>' +
      '<div class="g2"><div><label class="f" for="spdShown">Cluster shows (<span class="su">mph</span>)</label><input id="spdShown" type="number" inputmode="decimal" value="100"></div>' +
      '<div><label class="f" for="spdGps">GPS shows (<span class="su">mph</span>)</label><input id="spdGps" type="number" inputmode="decimal" placeholder="e.g. 57"></div></div>' +
      '<div class="res" id="spdRes">Hold a steady speed, read your GPS app, enter both numbers.</div><button class="p" data-a="spd" disabled>Apply</button>') +
    c('Calibrate tach', '<div class="row"><span>Current value</span><span class="v" id="rpmCur">—</span></div>' +
      '<div class="g2"><div><label class="f" for="rpmShown">Cluster shows (rpm)</label><input id="rpmShown" type="number" inputmode="numeric" placeholder="e.g. 1600"></div>' +
      '<div><label class="f" for="rpmReal">Actual (rpm)</label><input id="rpmReal" type="number" inputmode="numeric" placeholder="e.g. 800"></div></div>' +
      '<button data-a="rpmRead" style="margin-top:10px">Fill “cluster shows” from live rpm</button>' +
      '<div class="res" id="rpmRes">Compare against a scan tool, timing light, or your idle spec.</div><button class="p" data-a="rpm" disabled>Apply</button>') +
    '<section class="c" id="revCard"><h2>Rev limit &amp; shift light</h2>' +
      '<label class="f" for="revIn" style="margin-top:0">Your rev limiter (rpm)</label><input id="revIn" type="number" inputmode="numeric" placeholder="e.g. 7200">' +
      '<div class="row" style="margin-top:6px"><span><b>Rev-limit setup</b><small>Red zone 600 rpm before the limiter, then the tach flashes 200 rpm before it</small></span><label class="sw"><input type="checkbox" id="revSw"><span></span></label></div>' +
      '<div class="res" id="revRes">Enter your rev limiter, then turn this on.</div></section>' +
    alCard('cool', 'Coolant warning', 'Warn above', 'Coolant warning', 'Temp bar flashes when the engine runs hot', 'The test flashes the bar now so you can see it, then puts everything back.') +
    alCard('oil', 'Oil temp warning', 'Warn above', 'Oil temp warning', 'Oil temp on the MFA flashes when it runs hot (shows on the oil page)', 'The test switches the MFA to the oil page and flashes it, then puts everything back.') +
    '<section class="c" id="gearCard"><h2>Gear flash</h2>' +
      '<div class="row"><span><b>Gear flash</b><small>After each shift, the gear number flashes for a moment in the low-fuel warning spot</small></span><label class="sw"><input type="checkbox" id="gearSw"><span></span></label></div>' +
      '<div class="res" id="gearRes"></div>' +
      '<label class="f" for="gearN">Forward gears</label><input id="gearN" type="number" inputmode="numeric" value="5">' +
      '<button class="p" data-a="gLearn" id="gLearnB" style="margin-top:10px">Start learning</button>' +
      '<div class="res" id="gLive" style="display:none"></div>' +
      '<div id="gFound" style="display:none"><div class="res" id="gFoundTx"></div><div class="g2"><button class="p" data-a="gUse" id="gUseB">Use these</button><button data-a="gDrop">Discard</button></div></div>' +
      '<p class="mut">Phone in a mount with the screen on and this page open, tap Start learning before you pull out. Drive through every gear, holding each one steady for about 5 seconds. Tap Stop once you’re parked. Don’t handle the phone while driving. Learn again if you switch mph/km/h or recalibrate the speedometer.</p></section>' +
    c('Fuel tank', '<div class="row"><span>Tank size<small id="tankL"></small></span><span class="v" id="tankCur">—</span></div>' +
      '<label class="f" for="tankIn">Tank size in <span id="tankU">liters</span></label><div class="g2"><input id="tankIn" type="number" inputmode="decimal" placeholder="e.g. 55"><button data-a="tank">Set tank size</button></div>' +
      '<p class="mut">The cluster stores it in whole liters (1–99). Gauge off at full or empty? Adjust “Fuel tank min/max resistance” under All settings.</p>') +
    alCard('fuel', 'Low fuel color', 'Warn below', 'Low fuel color', 'Fuel number changes colour when you’re low', 'The test shows the warning now so you can see it, then puts everything back.') +
    alCard('spdw', 'Speed warning', 'Warn above', 'Speed warning', 'Speed digits flash above this speed', 'Uses the warning colour. There\u2019s no parked test: it shows the next time you pass the speed.', true) +
    '<section class="c" id="bzCard"><h2>Beeper</h2>' +
      '<div class="row" data-k="buzz"><span>Warning beeper<small>Beeps when oil pressure stays below 1.8 bar at higher rpm</small></span><label class="sw"><input type="checkbox" id="bzSw"><span></span></label></div>' +
      tg('hotBeep', 'Overheat beeper', 'Also beeps while the coolant warning is on') + '<div class="res" id="bzRes"></div>' +
      '<button data-a="beepTest" id="bzTest" style="margin-top:10px">Test beeper (3 seconds)</button><p class="mut" id="bzTestN" style="display:none">The test sounds even when the warning beeper is switched off, so you can check the wiring.</p></section>' +
    '<section class="c" id="flCard"><h2>Fuel log</h2>' +
      '<label class="f" for="flIn" style="margin-top:0">Fuel added (<span id="flU">gal</span>)</label><div class="g2"><input id="flIn" type="number" inputmode="decimal" placeholder="e.g. 9.4"><button class="p" data-a="flAdd">Log fill-up</button></div>' +
      '<div class="row"><span>Filled to full<small>Real economy needs full-to-full fill-ups</small></span><label class="sw"><input type="checkbox" id="flFull" checked><span></span></label></div>' +
      '<div class="res" id="flRes"></div><div id="flList"></div><button data-a="flUndo" style="margin-top:8px">Undo last entry</button></section>' +
    '<section class="c" id="ecCard"><h2>Economy estimate</h2>' +
      '<p class="mut" style="margin-top:0" id="ecNote"></p>' +
      '<label class="f" for="ccIn">Engine size (cc)</label><div class="g2"><input id="ccIn" type="number" inputmode="numeric" placeholder="e.g. 1984"><button data-a="ccSet">Set</button></div>' +
      '<label class="f" for="ecIn">Calibration (%)</label><div class="g2"><input id="ecIn" type="number" inputmode="numeric" placeholder="100"><button data-a="ecSet">Set</button></div>' +
      '<button data-a="ecMatch" id="ecMatch" style="margin-top:10px;display:none">Match the fuel log</button><div class="res" id="ecRes"></div></section>' +
    '<section class="c" id="svCard"><h2>Service reminders</h2><div id="svList"></div><button data-a="svAdd" style="margin-top:8px">Add a reminder</button>' +
      '<p class="mut">Due dates use the odometer. Tap Done when you do the job.</p></section>' +
    c('Backup &amp; restore', '<button class="p" data-a="bk">Back up settings</button>' +
      '<div class="res" id="bkRes">Saves every setting and the odometer to a file on your phone.</div>' +
      '<div class="g2"><label class="btn" for="rsFile">Restore from file</label><button data-a="rsLast" id="rsLastB">Restore last backup</button></div>' +
      '<input type="file" id="rsFile" class="fh" accept=".json,application/json,text/plain">' +
      '<div id="rsBox" style="display:none"><div class="res" id="rsSum"></div><div id="rsOdo"></div>' +
      '<details><summary>See changes</summary><div id="rsList"></div></details>' +
      '<div class="g2" style="margin-top:10px"><button class="p" data-a="rsGo" id="rsGo">Restore</button><button data-a="rsNo">Cancel</button></div></div>' +
      '<p class="mut">Segment colors set in the original portal aren’t included.</p>') +
    c('Firmware', '<div class="row"><span>Installed<small id="fwSub">Checking…</small></span><span class="v" id="fwVer">—</span></div>' +
      '<div class="row" id="fwNvsR" style="display:none"><span>Settings storage<small id="fwNvsSub"></small></span><span class="v" id="fwNvs" style="font-size:22px;white-space:nowrap">—</span></div>' +
      '<label class="btn" for="fwFile" style="margin-top:8px">Choose firmware file</label><input type="file" id="fwFile" class="fh" accept=".bin,application/octet-stream">' +
      '<div id="fwBox" style="display:none"><div class="res" id="fwInfo"></div><div class="prog" id="fwProg" style="display:none"><i id="fwBar"></i></div>' +
      '<div class="fws"><span>1</span><div><b>Save a backup</b><small id="fwBkTx">Settings and odometer, saved to Files</small></div><button data-a="fwBk" id="fwBk">Save backup</button></div>' +
      '<div class="fws"><span>2</span><div><b>Install</b><small id="fwGoTx">Then keep the ignition on until it restarts</small></div><button data-a="fwGo" id="fwGo">Install</button></div>' +
      '<button data-a="fwNo" id="fwNo" style="margin-top:8px">Cancel</button></div>' +
      '<p class="mut">Keep the ignition on and the phone near the car until the cluster restarts, about a minute.</p>') +
    '<section class="c"><details id="allD"><summary>All settings</summary><input type="search" id="q" placeholder="Search settings"><div id="plist"></div></details></section>' +
    '<section class="c"><details id="cmdD"><summary>Command line</summary><div class="g2" style="grid-template-columns:1fr auto"><input id="cmd" type="text" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="e.g. ntc_r 0"><button data-a="cmd" style="width:auto;min-width:80px">Send</button></div>' +
      '<div class="g3" style="margin-top:8px"><button data-a="cmdQ" data-c="about 0">About</button><button data-a="cmdQ" data-c="ntc_r 0">Sensor ohms</button><button data-a="cmdQ" data-c="adc 0">Raw inputs</button></div>' +
      '<div id="log"></div><p class="mut">Commands go straight to the cluster, the same as on the original page. Some change settings or reset counters; the three buttons above only read. A command needs a value after it, such as <b>ntc_r 0</b>.</p></details></section>' +
    c('More', '<button data-a="portal">Open the original page</button><p class="mut">Wi-Fi name &amp; password and segment colors are there.</p>' +
      '<details id="wnD" style="margin-top:12px"><summary>What\u2019s new in 1.5.1</summary><ul class="mut" style="margin:0;padding-left:18px">' +
      '<li><b>Settings that stick</b> (Remote firmware): the cluster stores only the settings you changed, so a save no longer fails when its storage fills up. If a save still can\u2019t be stored, Save to cluster says so instead of \u201cSaved\u201d.</li>' +
      '<li><b>Storage readout</b>: the Firmware card shows how full the cluster\u2019s settings storage is and whether the last save was stored.</li></ul>' +
      '<p class="mut" style="margin:8px 0 4px">New in 1.5.0</p><ul class="mut" style="margin:0;padding-left:18px">' +
      '<li><b>Check engine light</b> (Remote firmware): the cluster reads the ECU\u2019s check engine wire once the engine has run for a start delay, shows Off, On or Flashing on its own card, keeps a log of changes, and can light the PHL logo as a check engine light.</li>' +
      '<li><b>Fast log</b> for tuning: about 100 readings a second of rpm, speed, boost and AFR, with pulls, marks and an AFR map.</li>' +
      '<li><b>On a laptop</b>: cards grouped by what they\u2019re for, with links at the top, and a live chart while recording.</li>' +
      '<li><b>Boost</b>: gauges that also read vacuum, and Zero always uses a fresh reading.</li>' +
      '<li><b>Wideband</b>: Engine off and No signal instead of warming up forever.</li>' +
      '<li><b>Sensors</b>: an impossible temperature counts as a fault, and a loose plug no longer makes a warning flicker.</li></ul>' +
      '<p class="mut">The full change log and the guides are in the <a href="https://github.com/JasonProjects912/DigifizReplica/blob/main/CHANGELOG.md" target="_blank" rel="noopener" style="color:var(--acc)">Digifiz Remote change log</a> on GitHub (needs internet).</p></details>') +
    '</main><div id="savebar"><div><span id="saveTx">All changes saved</span><button class="p" data-a="save">Save to cluster</button></div></div><div id="toast"></div>';

  function alCard(k, t, lb, sw, sub, note, noTest) {
    return '<section class="c" id="' + k + 'Card"><h2>' + t + '</h2><label class="f" for="' + k + 'In" style="margin-top:0">' + lb + ' (<span id="' + k + 'U"></span>)</label><input id="' + k + 'In" type="number" inputmode="decimal">' +
      '<div class="row" style="margin-top:6px"><span><b>' + sw + '</b><small>' + sub + '</small></span><label class="sw"><input type="checkbox" id="' + k + 'Sw"><span></span></label></div>' +
      '<div class="res" id="' + k + 'Res"></div>' + (noTest ? '' : '<button data-a="alTest" data-k="' + k + '">Test it (5 seconds)</button>') + '<p class="mut">' + note + '</p></section>';
  }
  function c(t, b) { return '<section class="c"><h2>' + t + '</h2>' + b + '</section>'; }
  function tg(k, t, s) { return '<div class="row" data-k="' + k + '"><span>' + t + '<small>' + s + '</small></span><label class="sw"><input type="checkbox" data-t="' + k + '"><span></span></label></div>'; }

  d.title = 'Digifiz Remote';
  var vp = d.querySelector('meta[name=viewport]') || d.createElement('meta');
  vp.name = 'viewport'; vp.content = 'width=device-width,initial-scale=1,viewport-fit=cover';
  d.head.innerHTML = ''; d.head.appendChild(vp); d.title = 'Digifiz Remote';
  [['apple-mobile-web-app-capable', 'yes'], ['mobile-web-app-capable', 'yes'], ['apple-mobile-web-app-title', 'Digifiz'], ['apple-mobile-web-app-status-bar-style', 'black'], ['theme-color', '#0d0f10']]
    .forEach(function (m) { var e = d.createElement('meta'); e.name = m[0]; e.content = m[1]; d.head.appendChild(e); });
  var st = d.createElement('style'); st.textContent = CSS; d.head.appendChild(st);
  d.body.className = ''; d.body.removeAttribute('style'); d.body.innerHTML = H;

  function $(s) { return d.querySelector(s); }
  function $$(s) { return Array.prototype.slice.call(d.querySelectorAll(s)); }
  var toastT;
  function toast(m, err) { var t = $('#toast'); t.textContent = m; t.className = 'on' + (err ? ' err' : ''); clearTimeout(toastT); toastT = setTimeout(function () { t.className = ''; }, 2200); }
  function log(m) { var l = $('#log'); l.textContent += m + '\n'; l.scrollTop = 1e9; }
  function num(reply) { var a = String(reply).trim().split('\n'); return parseFloat(a[a.length - 1]); }
  function setDirty(v) { dirty = v; $('#savebar').className = v ? 'dirty' : ''; $('#saveTx').textContent = v ? 'Unsaved changes' : 'All changes saved'; }
  function conn(on, tx) { var e = $('#conn'); e.className = on ? 'on' : ''; e.lastChild.textContent = tx || (on ? 'Connected' : 'Offline · tap'); }
  function key(k) { return P[k] || null; }
  function val(k) { var p = key(k); return p ? Number(p.value) : null; }
  function cmd(c, quiet) {
    return env.send(c).then(function (r) { if (!quiet) log('> ' + c + '\n' + String(r).trim()); return r; },
      function (e) { if (!quiet) toast('No reply from cluster', true); throw e; });
  }
  function setP(k, v, fallback) {
    var p = key(k);
    var done = function () { if (p) p.value = v; setDirty(true); render(); };
    if (p) return env.setParam(p.name, v).then(done, function () { toast('Couldn’t change ' + p.name, true); });
    if (fallback != null) return cmd(fallback + ' ' + Math.round(v)).then(done);
    toast('This firmware doesn’t have that setting', true); return Promise.resolve();
  }
  var U = function () { return { mi: val('miles') === 1, f: val('fahr') === 1, gal: val('gal') === 1 }; };

  function render() {
    var u = U();
    $$('[data-t]').forEach(function (i) { var k = i.getAttribute('data-t'), p = key(k); var r = i.closest('.row'); if (!p) { if (r && r.dataset.k) r.style.display = 'none'; return; } if (r) r.style.display = ''; i.checked = Number(p.value) === 1; });
    $$('.su').forEach(function (e) { e.textContent = u.mi ? 'mph' : 'km/h'; });
    var b = val('bright'); if (b != null) { $('#br').value = b; $('#brV').textContent = b; }
    var rk = ['redSeg', 'rpmMode', 'rpmThr', 'rpmHys', 'rpmR', 'rpmG', 'rpmB', 'blinkMs'].every(key);
    $('#revCard').style.display = rk ? '' : 'none';
    if (rk) {
      var ron = val('rpmMode') > 0; $('#revSw').checked = ron;
      if (!$('#revIn').value) $('#revIn').value = store('dr_rev_limit') || (ron ? revGuess() : 7200);
      var seg = val('redSeg'), tz = curTz(), redAt = tz ? tRpm(tz.r) : tRpm(42 - seg);
      var zt = tz ? ' Tach zones: yellow from about <b>' + fmtN(tRpm(tz.y)) + '</b>, red from about <b>' + fmtN(redAt) + '</b> rpm.' : '';
      $('#revRes').innerHTML = ron ? (tz ? 'On.' + zt + ' The tach blinks above <b class="warn">' + fmtN(val('rpmThr')) + '</b> rpm.' :
        'On. Red zone starts about <b class="warn">' + fmtN(redAt) + '</b> rpm; tach flashes above <b class="warn">' + fmtN(val('rpmThr')) + '</b> rpm.') +
        (revOld() ? ' This was set up with the older order (flash before red). Turn it off and on again to update it.' : '') :
        'Off.' + (tz ? zt + ' No shift flash.' : ' Red zone starts about ' + fmtN(redAt) + ' rpm (' + seg + ' redline segments).') + ' Enter your rev limiter, then turn this on.';
    }
    var mb = key('mfaBlock'), me = val('mfaEn') === 1;
    [0, 1].forEach(function (i) { var e = $('#mem' + i); e.className = mb && val('mfaBlock') === i ? 'p' : ''; e.disabled = me; });
    $('#memNote').textContent = me ? 'Set by the stalk’s memory lever while MFA stalk buttons is on' : 'Two separate sets of trip numbers';
    Object.keys(AL).forEach(alRender);
    gearRender();
    themeRender(); newRender();
    var bk = back(); $('#topCard').style.display = bk ? '' : 'none';
    if (bk) { var on = bk[0] + bk[1] + bk[2] > 0; $('#topSw').checked = on; if (on) { var bs = base(), lv = Math.round(Math.max(bk[0] / (bs[0] || 1), bk[1] / (bs[1] || 1), bk[2] / (bs[2] || 1)) * 100); if (lv > 0 && lv <= 100) { $('#topLv').value = lv; $('#topV').textContent = lv + '%'; } } }
    $('#brNote').className = 'mut' + (b > 60 ? ' warn' : '');
    if (val('spd') != null) $('#spdCur').textContent = val('spd');
    if (val('rpm') != null) $('#rpmCur').textContent = val('rpm');
    var t = val('tank'); if (t != null) { $('#tankCur').textContent = u.gal ? (t / 3.785).toFixed(1) + ' gal' : t + ' L'; $('#tankL').textContent = u.gal ? t + ' liters stored' : ''; }
    $('#tankU').textContent = u.gal ? 'gallons' : 'liters'; $('#tankIn').placeholder = u.gal ? 'e.g. 14.5' : 'e.g. 55';
    var sv = $('#spdShown'); if (!sv.dataset.touched) sv.value = u.mi ? 60 : 100;
    calcSpd(); calcRpm();
    wideLayout();
  }
  // Laptop layout: on a wide window (1100 px and up) the cards are grouped by what they're for, each group
  // under a heading with its cards packed into two or three columns, and the header gets links to the groups.
  // It's laid out when the page loads, and again only if the window changes width or a card appears or goes,
  // so a card that grows later only pushes its own column down. Phones keep the single column, in its own order.
  var WL = null, WL_CARDS = null;
  var WL_GROUPS = [
    ['Tuning', ['fastCard', 'bstCard', 'wbCard', 'pkCard']],
    ['Driving', ['MFA display', 'Live readings', 'tripCard', 'Clock', 'Odometer']],
    ['Warnings', ['celCard', 'revCard', 'coolCard', 'oilCard', 'fuelCard', 'spdwCard', 'gearCard', 'bzCard']],
    ['Calibration and sensors', ['Calibrate speedometer', 'Calibrate tach', 'Fuel tank', 'ambCard', 'wireCard']],
    ['Look and lights', ['Brightness', 'Colour theme', 'sbCard', 'fxCard', 'topCard']],
    ['Fuel and service', ['flCard', 'ecCard', 'svCard']],
    ['Setup', ['Units & options', 'Backup & restore', 'Firmware', 'All settings', 'Command line', 'More']]];
  function wlKey(c) {
    if (c.id) return c.id;
    var h = c.querySelector('h2') || c.querySelector('summary') || c.querySelector('b');
    return h ? h.textContent.trim() : '';
  }
  function wideLayout(force) {
    var dr = $('#dr'); if (!WL_CARDS) WL_CARDS = [].slice.call(dr.children);
    var w = window.innerWidth, n = w >= 1600 ? 3 : w >= 1100 ? 2 : 1;
    var vis = n > 1 ? WL_CARDS.map(function (c) { return c.style.display === 'none' ? 0 : 1; }).join('') : '';
    if (!force && WL && WL.n === n && WL.vis === vis) return;
    var y = window.scrollY;
    WL_CARDS.forEach(function (c) { dr.appendChild(c); });
    [].slice.call(dr.children).forEach(function (e) { if (WL_CARDS.indexOf(e) < 0) dr.removeChild(e); });
    var nav = $('#wnav'); if (nav) nav.parentNode.removeChild(nav);
    dr.classList.toggle('wide', n > 1); WL = { n: n, vis: vis };
    if (n > 1) {
      var byKey = {}, used = [];
      WL_CARDS.forEach(function (c) { byKey[wlKey(c)] = c; });
      var groups = WL_GROUPS.map(function (g) { return [g[0], g[1].map(function (k) { var c = byKey[k]; if (c) used.push(c); return c; }).filter(Boolean)]; });
      var rest = WL_CARDS.filter(function (c) { return used.indexOf(c) < 0; });
      if (rest.length) groups[groups.length - 1][1] = groups[groups.length - 1][1].concat(rest); // anything new goes under Setup
      nav = document.createElement('nav'); nav.id = 'wnav'; nav.setAttribute('aria-label', 'Groups');
      groups.forEach(function (g, gi) {
        var shown = g[1].some(function (c) { return c.style.display !== 'none'; });
        var sec = document.createElement('div'); sec.className = 'wgrp'; sec.id = 'wg' + gi; if (!shown) sec.style.display = 'none';
        var h = document.createElement('h2'); h.className = 'wgh'; h.textContent = g[0]; sec.appendChild(h);
        dr.appendChild(sec);
        var cards = g[1];
        if (cards[0] && cards[0].id === 'fastCard') { var top = document.createElement('div'); top.className = 'wtop'; top.appendChild(cards[0]); sec.appendChild(top); cards = cards.slice(1); }
        var row = document.createElement('div'), cols = []; row.className = 'wcols'; sec.appendChild(row);
        for (var i = 0; i < n; i++) { var d = document.createElement('div'); d.className = 'wcol'; row.appendChild(d); cols.push(d); }
        cards.forEach(function (c) {
          var k = 0; for (var j = 1; j < n; j++) if (cols[j].offsetHeight < cols[k].offsetHeight) k = j;
          cols[k].appendChild(c);
        });
        if (shown) { var a = document.createElement('a'); a.href = '#wg' + gi; a.textContent = g[0]; a.addEventListener('click', function (ev) { ev.preventDefault(); var hh = document.querySelector('header').offsetHeight; window.scrollTo({ top: Math.max(0, h.getBoundingClientRect().top + window.scrollY - hh - 12), behavior: 'smooth' }); }); nav.appendChild(a); }
      });
      var hd = document.querySelector('header'); hd.insertBefore(nav, $('#conn'));
    }
    window.scrollTo(0, y);
  }
  var wlT; window.addEventListener('resize', function () { clearTimeout(wlT); wlT = setTimeout(function () { wideLayout(); }, 150); });

  function loadParams() {
    return env.params().then(function (j) {
      LIST = (j && j.params) || []; P = {};
      LIST.forEach(function (p) { for (var k in KEYS) if (!P[k] && KEYS[k].test(p.name)) P[k] = p; });
      render(); if ($('#allD').open) drawList();
    }, function () { toast('Couldn’t read settings (older firmware?)', true); });
  }
  function readOdo() { return cmd('139 0', 1).then(function (r) { var v = num(r); if (!isNaN(v)) { ODO = Math.floor(v / 3600); $('#odo').textContent = ODO.toLocaleString() + (U().mi ? ' mi' : ' km'); svRender(); } }); }
  var CLK = null;
  function readClock() {
    return cmd('238 0', 1).then(function (h) { return cmd('237 0', 1).then(function (m) { h = num(h); m = num(m); if (!isNaN(h) && !isNaN(m)) { CLK = h * 60 + m; CLKT = Date.now(); $('#clk').textContent = pad(h) + ':' + pad(m); } }); });
  }
  // Keep in sync: set the cluster from the phone when they differ by a minute or more
  function clockAuto() {
    if (store('dr_clock_auto') === '0' || CLK == null) return;
    var n = new Date(), now = n.getHours() * 60 + n.getMinutes(), diff = Math.abs(now - CLK); diff = Math.min(diff, 1440 - diff);
    if (diff < 1) return;
    return cmd('255 ' + n.getHours()).then(function () { return cmd('254 ' + n.getMinutes()); }).then(function () { toast('Cluster clock set from your phone'); return readClock(); });
  }
  $('#clkAuto').addEventListener('change', function () { store('dr_clock_auto', this.checked ? '1' : '0'); if (this.checked) clockAuto(); });
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function tick() { var n = new Date(); $('#clkPhone').textContent = 'Phone: ' + pad(n.getHours()) + ':' + pad(n.getMinutes()); } tick(); setInterval(tick, 1000);

  function calcSpd() {
    var cur = val('spd'), s = parseFloat($('#spdShown').value), g = parseFloat($('#spdGps').value), b = $('[data-a=spd]');
    if (cur == null || !(s > 0) || !(g > 0)) { b.disabled = true; $('#spdRes').textContent = 'Hold a steady speed, read your GPS app, enter both numbers.'; return; }
    var n = Math.round(cur * g / s); n = Math.max(10, Math.min(255, n));
    b.disabled = n === cur; b.dataset.v = n;
    $('#spdRes').innerHTML = 'New value <b class="warn">' + n + '</b> (now ' + cur + '). Cluster will read ' + (s * n / cur).toFixed(1) + ' at this speed.';
  }
  function calcRpm() {
    var cur = val('rpm'), s = parseFloat($('#rpmShown').value), a = parseFloat($('#rpmReal').value), b = $('[data-a=rpm]');
    if (cur == null || !(s > 0) || !(a > 0)) { b.disabled = true; $('#rpmRes').textContent = 'Compare against a scan tool, timing light, or your idle spec.'; return; }
    var n = Math.round(cur * a / s); n = Math.max(100, Math.min(10000, n));
    b.disabled = n === cur; b.dataset.v = n;
    $('#rpmRes').innerHTML = 'New value <b class="warn">' + n + '</b> (now ' + cur + ').';
  }
  ['#spdShown', '#spdGps'].forEach(function (s) { $(s).addEventListener('input', calcSpd); });
  $('#spdShown').addEventListener('input', function () { this.dataset.touched = 1; });
  ['#rpmShown', '#rpmReal'].forEach(function (s) { $(s).addEventListener('input', calcRpm); });

  var LIVE = [['246 0', 'Speed', function (v, u) { return Math.round(v) + (u.mi ? ' mph' : ' km/h'); }],
    ['245 0', 'RPM', function (v) { return Math.round(v); }],
    ['250 0', 'Coolant', tmp], ['249 0', 'Oil', tmp], ['248 0', 'Outside', tmp],
    ['247 0', 'Fuel', function (v, u) { return u.gal ? (v / 3.785).toFixed(1) + ' gal' : v.toFixed(1) + ' L'; }]];
  function tmp(v, u) { return u.f ? Math.round(v * 9 / 5 + 32) + '°F' : Math.round(v) + '°C'; }
  $('#tiles').innerHTML = LIVE.map(function (x, i) { return '<div class="tile"><small>' + x[1] + '</small><div class="v" id="lv' + i + '">—</div></div>'; }).join('') +
    '<div class="tile" id="lvCelT" style="display:none"><small>Check engine</small><div class="v" id="lvCel">—</div></div>';
  $('#tiles').style.display = 'none';
  function liveLoop() {
    if (!liveOn) return;
    var u = U(), i = 0;
    (function next() {
      if (!liveOn) return;
      if (i >= LIVE.length) { liveT = setTimeout(liveLoop, 700); return; }
      var x = LIVE[i], idx = i++;
      cmd(x[0], 1).then(function (r) { var v = num(r); $('#lv' + idx).textContent = isNaN(v) ? '—' : x[2](v, u); if (!isNaN(v)) { var q = {}; q[['spd', 'rpm', 'cool', 'oil', 'amb', 'fuel'][idx]] = v; lvSet(q); } next(); }, function () { liveT = setTimeout(liveLoop, 1500); });
    })();
  }
  $('#liveSw').addEventListener('change', function () { liveOn = this.checked; $('#tiles').style.display = liveOn ? '' : 'none'; lvShow(); clearTimeout(liveT); if (liveOn) (ST ? poll() : liveLoop()); else slowPoll(); });
  d.addEventListener('visibilitychange', function () { if (d.hidden) { clearTimeout(liveT); clearTimeout(pollT); } else { if (liveOn) (ST ? poll() : liveLoop()); else if (wireOn || LOG.on) poll(); else slowPoll(); if (GL.on) gLoop(); } });

  // ---- Firmware 1.2 status: everything in one reply (null = not asked yet, false = firmware without it)
  var ST = null, pollT = 0, wireOn = false, SP = { t: 0, vis: {}, busy: false };
  function stat() {
    // The firmware only runs a text command that has a value after it, so send "remote_status 0"
    return cmd('remote_status 0', 1).then(function (r) {
      var i = r.indexOf('{'), j = r.lastIndexOf('}'); if (i < 0 || j < i) throw new Error('none');
      var o = JSON.parse(r.slice(i, j + 1)); if (!(o.v >= 1)) throw new Error('version'); return o;
    });
  }
  function statProbe() { return stat().then(function (o) { ST = o; onStat(o); render(); slowPoll(); }, function () { ST = false; render(); slowPoll(); }); }
  function poll() {
    clearTimeout(pollT);
    if (!ST || d.hidden || !(liveOn || wireOn || LOG.on || FL.on)) return slowPoll();
    clearTimeout(SP.t); var t0 = Date.now();
    stat().then(function (o) { ST = o; onStat(o); pollT = setTimeout(poll, Math.max(0, (liveOn ? 1000 / lvRate() : 450) - (Date.now() - t0))); }, function () { pollT = setTimeout(poll, 1500); });
  }
  function ok(v) { return typeof v === 'number' && v > -900; }
  function onStat(o) {
    var u = U(), vals = [o.spd, o.rpm, o.cool, o.oil, o.amb, o.fuel], bad = [false, false, fltOn(o, 0), fltOn(o, 1), fltOn(o, 3), fltOn(o, 2)];
    LV.st = Date.now();
    if (liveOn) LIVE.forEach(function (x, i) {
      $('#lv' + i).innerHTML = bad[i] ? '<span class="bad">No signal</span>' : ok(vals[i]) ? x[2](vals[i], u) : '—';
    });
    var nb = ['coolant', 'oil temp', 'fuel', 'outside temp'].filter(function (n, i) { return fltOn(o, i); });
    $('#lvCelT').style.display = liveOn && celFw() ? '' : 'none';
    if (liveOn && celFw()) $('#lvCel').innerHTML = celNowTx(o)[0];
    $('#liveNote').textContent = nb.length ? 'No signal from the ' + nb.join(', ') + ' sender: the wire is open or shorted, or nothing is connected.' : '';
    if (liveOn || wireOn || LOG.on) pkAdd(o);
    if (LOG.on && Date.now() - (LOG.lt || 0) >= 440) { LOG.lt = Date.now(); logAdd(o); }
    if (FL.on) fastTemp(o);
    lvSet(o);
    if (wireOn) wireDraw(o);
    tripDraw(o);
    ecRender();
    bstRender();
    wbRender();
    ambRender();
    celRender();
  }

  // ---- Peaks and drive log
  var PK = null, LOG = { on: false, rows: [], t0: 0 };
  // A sensor counts as faulty once the cluster has had steady bad readings (it counts them; 255 is about 2.5 s), as
  // the cluster's own display does, so a loose plug doesn't make it flicker. Order: coolant, oil, fuel, outside.
  function fltOn(o, i) { return !!(o && o.flt && o.flt[i] >= 255); }
  function pkReset() { PK = { rpm: 0, spd: 0, cool: null, oil: null, bst: null, wbl: null }; pkDraw(); }
  // Under boost, for the wideband: at least the lean-warning boost, and never under 1 psi (as the cluster counts it)
  function wbBoosted(o) { return ok(o.bst) && o.bst * 10 >= Math.max(10, val('wLeanB') || 0); }
  function pkAdd(o) {
    if (!PK) pkReset();
    if (ok(o.rpm)) PK.rpm = Math.max(PK.rpm, o.rpm);
    if (ok(o.spd)) PK.spd = Math.max(PK.spd, o.spd);
    if (!o.flt[0] && ok(o.cool)) PK.cool = PK.cool == null ? o.cool : Math.max(PK.cool, o.cool);
    if (!o.flt[1] && ok(o.oil)) PK.oil = PK.oil == null ? o.oil : Math.max(PK.oil, o.oil);
    if (ok(o.bst)) PK.bst = PK.bst == null ? o.bst : Math.max(PK.bst, o.bst);
    if (o.wbs === 2 && ok(o.wb) && wbBoosted(o)) PK.wbl = PK.wbl == null ? o.wb : Math.max(PK.wbl, o.wb);
    pkDraw();
  }
  function pkDraw() {
    var u = U(), p = PK || { rpm: 0, spd: 0, cool: null, oil: null };
    $('#pkTiles').innerHTML = [['Max RPM', Math.round(p.rpm)], ['Top speed', Math.round(p.spd) + (u.mi ? ' mph' : ' km/h')],
      ['Max coolant', p.cool == null ? '—' : tmp(p.cool, u)], ['Max oil', p.oil == null ? '—' : tmp(p.oil, u)]].concat(bstOn() ? [['Max boost', p.bst == null ? '—' : fmtB(p.bst)]] : []).concat(wbOn() ? [['Leanest under boost', p.wbl == null ? '—' : fmtW(p.wbl)]] : [])
      .map(function (t) { return '<div class="tile"><small>' + t[0] + '</small><div class="v">' + t[1] + '</div></div>'; }).join('');
  }
  function logAdd(o) {
    if (LOG.rows.length >= 20000) return logStop('The log is full (about 2 hours). ');
    LOG.rows.push([((Date.now() - LOG.t0) / 1000).toFixed(1), Math.round(o.rpm), o.spd.toFixed(1), o.cool, o.oil, o.amb, o.fuel, Math.floor(o.odo / 3600), ok(o.bst) ? o.bst : null, o.wbs === 2 && ok(o.wb) ? o.wb : null, o.cel]);
    var sec = Math.round((Date.now() - LOG.t0) / 1000);
    $('#logRes').textContent = 'Recording: ' + Math.floor(sec / 60) + ' min ' + (sec % 60) + ' s, ' + LOG.rows.length + ' readings.';
  }
  function logStop(pre) {
    LOG.on = false; $('#logB').textContent = 'Start recording'; poll();
    if (!LOG.rows.length) { $('#logRes').textContent = (pre || '') + 'Nothing was recorded.'; return; }
    var u = U(), tc = function (c) { return c <= -900 ? '' : u.f ? Math.round(c * 9 / 5 + 32) : Math.round(c); };
    var csv = ['time_s,rpm,speed_' + (u.mi ? 'mph' : 'kmh') + ',coolant_' + (u.f ? 'F' : 'C') + ',oil_' + (u.f ? 'F' : 'C') + ',outside_' + (u.f ? 'F' : 'C') + ',fuel_' + (u.gal ? 'gal' : 'L') + ',odometer' + (LOG.b ? ',boost_' + (u.mi ? 'psi' : 'bar') : '') + (LOG.w ? (u.mi ? ',afr' : ',lambda') : '') + (LOG.c ? ',check_engine' : '')]
      .concat(LOG.rows.map(function (r) { return [r[0], r[1], r[2], tc(r[3]), tc(r[4]), tc(r[5]), u.gal ? (r[6] / 3.785).toFixed(1) : r[6], r[7]].concat(LOG.b ? [r[8] == null ? '' : u.mi ? r[8].toFixed(1) : (r[8] * PSI_BAR).toFixed(2)] : [])
        .concat(LOG.w ? [r[9] == null ? '' : u.mi ? r[9].toFixed(2) : (r[9] / 14.7).toFixed(3)] : []).concat(LOG.c ? [CEL_W[r[10]] || ''] : []).join(','); })).join('\n');
    var n = new Date(), nm = 'digifiz-drive-' + ymd() + '-' + pad(n.getHours()) + pad(n.getMinutes()) + '.csv';
    saveFile(nm, csv + '\n');
    $('#logRes').textContent = (pre || '') + 'Saved ' + LOG.rows.length + ' readings as ' + nm + '.';
  }

  // ---- Fast log (firmware 1.5.0). The cluster keeps ~100 readings a second in RAM (GET /api/flog);
  // this page downloads them as they come, saves to IndexedDB as it goes, and writes a CSV on Stop
  // (or, on a computer in Chrome or Edge, straight to a file as it records). It also numbers pulls,
  // takes marks, and draws a live chart and an AFR map.
  var FL = { on: false }, FLP = null, FLW = null, FLX = null; // FLP: an unsaved recording found at start; FLX: /api/flog answers
  var FL_SB = 16, FL_MAX = 400, FL_PRE = 3000, FL_POST = 2000, FL_MIN = 1000, FL_GAP = 1000, FL_LAG = 4500, FL_CUT = 16.5;
  var flOptDone = false;
  function fastFw() { return !!key('fl'); }
  function fastFileOk() { return typeof window.showSaveFilePicker === 'function'; }
  function fastShow() {
    var fw = fastFw(), old = !fw && !!(ST && ST.v >= 6);
    $('#fastCard').style.display = fw || old || FLP ? '' : 'none';
    $('#fastCard').classList.toggle('rec', !!FL.on);
    $('#fastOld').style.display = old ? '' : 'none'; $('#fastMain').style.display = fw || FLP ? '' : 'none';
    if (!fw) { $('#fastSw').closest('.row').style.display = 'none'; $('#fastOff').style.display = 'none'; $('#fastSet').style.display = 'none'; return; }
    var on = val('fl') === 1; $('#fastSw').closest('.row').style.display = '';
    $('#fastSw').checked = on; $('#fastOff').style.display = on ? 'none' : ''; $('#fastSet').style.display = on || FL.on ? '' : 'none';
    fastOptLoad();
    var u = U(), boost = val('bIn') > 0, k = $('#fastKeep');
    $('#fastThrU').textContent = u.mi ? 'psi' : 'bar';
    k.options[1].disabled = !boost; if (!boost && k.value === 'pulls') k.value = 'drive';
    $('#fastThrN').textContent = boost ? 'Each pull is numbered in the file, with 3 seconds before it and 2 after. It counts once boost has been above this for a second.' :
      'Pulls are found from boost, so they need the boost input turned on.';
    $('#fastFileRow').style.display = fastFileOk() ? '' : 'none';
  }
  // Recording options, kept on this phone or computer
  function fastOptLoad() {
    if (flOptDone) return; flOptDone = true;
    var u = U(), thr = parseFloat(store('dr_fl_thr')); if (!(thr > 0)) thr = 2;
    $('#fastChip').value = store('dr_fl_chip') || ''; $('#fastNotes').value = store('dr_fl_notes') || '';
    $('#fastKeep').value = store('dr_fl_keep') === 'pulls' ? 'pulls' : 'drive';
    $('#fastThr').value = u.mi ? thr.toFixed(1) : (thr * PSI_BAR).toFixed(2);
    $('#fastDelay').value = String(Math.max(0, Math.min(1000, parseInt(store('dr_fl_delay'), 10) || 0)));
    $('#fastFile').checked = store('dr_fl_file') === '1';
  }
  function fastOpts() {
    var u = U(), t = parseFloat($('#fastThr').value), thr = t > 0 ? (u.mi ? t : t / PSI_BAR) : 2;
    return { chip: $('#fastChip').value.trim().slice(0, 40), notes: $('#fastNotes').value.trim().slice(0, 120), keep: $('#fastKeep').value === 'pulls' && val('bIn') > 0 ? 'pulls' : 'drive',
      thr: Math.max(0.3, thr), delay: Math.max(0, Math.min(1000, Math.round(+$('#fastDelay').value || 0))) };
  }
  function fastOptSave() {
    var o = fastOpts();
    store('dr_fl_chip', o.chip); store('dr_fl_notes', o.notes); store('dr_fl_keep', $('#fastKeep').value); store('dr_fl_thr', String(o.thr));
    store('dr_fl_delay', String(o.delay)); store('dr_fl_file', $('#fastFile').checked ? '1' : '0');
  }
  ['#fastChip', '#fastNotes', '#fastKeep', '#fastThr', '#fastDelay', '#fastFile'].forEach(function (s) { $(s).addEventListener('change', fastOptSave); });

  function fastParse(buf) {
    var v = new DataView(buf);
    if (buf.byteLength < 24 || v.getUint32(0, true) !== 0x314c4644) throw new Error('flog'); // "DFL1"
    var h = { head: v.getUint32(4, true), first: v.getUint32(8, true), count: v.getUint16(12, true), cap: v.getUint16(14, true),
      sb: v.getUint16(16, true), flags: v.getUint16(18, true), heap: v.getUint32(20, true) };
    if (h.sb !== FL_SB || buf.byteLength < 24 + h.count * FL_SB) throw new Error('flog');
    h.data = new Uint8Array(buf.slice(24, 24 + h.count * FL_SB));
    FLX = true; return h;
  }
  function fastGet(from, max) { return env.flog(from, max).then(fastParse); }
  // One 16-byte reading. dec keeps the time running on if the cluster restarts mid-drive.
  function fastDec(dec, v, o) {
    var t = v.getUint32(o, true);
    if (dec.prev != null && t < dec.prev) dec.add += dec.prev - t + 10;
    dec.prev = t;
    var b = v.getInt16(o + 8, true), a = v.getUint16(o + 10, true);
    return { t: t + dec.add, rpm: v.getUint16(o + 4, true), spd: v.getUint16(o + 6, true) / 10, bp: b === -32768 ? null : b / 100,
      af: a ? a / 100 : null, bmv: v.getUint16(o + 12, true) & 4095, cel: v.getUint16(o + 12, true) >> 12 & 3, w: v.getUint16(o + 14, true) };
  }
  function fastEach(parts, f) {
    var dec = { prev: null, add: 0 };
    parts.forEach(function (p) { var v = new DataView(p.buffer, p.byteOffset, p.byteLength), n = p.byteLength / FL_SB; for (var i = 0; i < n; i++) f(fastDec(dec, v, i * FL_SB)); });
  }
  // Pulls: boost above the threshold for at least a second; a dip of under a second (a shift) stays in the same pull
  function pullNew(thr) { return { thr: thr, act: false, list: [], cur: null }; }
  function pullStep(P, r) {
    if (r.bp != null && r.bp >= P.thr) {
      if (!P.act) { P.act = true; P.st = r.t; P.s = { r0: r.rpm, r1: r.rpm, pk: r.bp, pkr: r.rpm, ln: null }; P.cur = null; }
      P.lb = r.t; var s = P.s;
      if (r.rpm > s.r1) s.r1 = r.rpm; if (r.bp > s.pk) { s.pk = r.bp; s.pkr = r.rpm; } if (r.af != null && (s.ln == null || r.af > s.ln)) s.ln = r.af;
      if (!P.cur && P.lb - P.st >= FL_MIN) { P.cur = { n: P.list.length + 1, st: P.st, t0: P.st - FL_PRE, t1: 0, s: s }; P.list.push(P.cur); }
      if (P.cur) { P.cur.t1 = P.lb + FL_POST; P.cur.dur = P.lb - P.st; }
    } else if (P.act && r.t - P.lb >= FL_GAP) { P.act = false; P.cur = null; }
  }
  // Walkers over pulls, marks and temperatures for rows in time order
  function pullAt(w, t) { var l = w.a; while (w.i < l.length && l[w.i].t1 < t) w.i++; return w.i < l.length && l[w.i].t0 <= t ? l[w.i].n : 0; }
  function markAt(w, t) { var m = []; while (w.i < w.a.length && w.a[w.i].t <= t) m.push(w.a[w.i++].n); return m.join(' '); }
  function tmpAt(w, t) { while (w.i < w.a.length && w.a[w.i][0] <= t) w.v = w.a[w.i++]; return w.v || w.a[0] || null; }
  function fastRowCsv(r, t0, u, tv, pull, mark, cl) {
    var tc = function (c) { return c == null ? '' : u.f ? Math.round(c * 9 / 5 + 32) : Math.round(c); }, w = r.w;
    return ((r.t - t0) / 1000).toFixed(3) + ',' + r.rpm + ',' + r.spd.toFixed(1) + ',' +
      (r.bp == null ? '' : u.mi ? r.bp.toFixed(2) : (r.bp * PSI_BAR).toFixed(3)) + ',' + (r.af == null ? '' : r.af.toFixed(2)) + ',' + (r.af == null ? '' : (r.af / 14.7).toFixed(3)) + ',' +
      r.bmv + ',' + (w & 4095) + ',' + ((w >> 12) & 3) + ',' + ((w >> 14) & 1) + ',' + ((w >> 15) & 1) + ',' + (cl ? r.cel : '') + ',' +
      (tv ? tc(tv[1]) + ',' + tc(tv[2]) + ',' + tc(tv[3]) : ',,') + ',' + (pull || '') + ',' + (mark || '') + '\n';
  }
  function fastBst(p, u) { return u.mi ? p.toFixed(1) + ' psi' : (p * PSI_BAR).toFixed(2) + ' bar'; }
  function fastAfr(a, u) { return u.mi ? 'AFR ' + a.toFixed(1) : '\u03bb ' + (a / 14.7).toFixed(2); }
  function fastHead(log, u) {
    var o = log.opts || {}, h = ['# Digifiz Remote fast log\n', '# recorded: ' + (log.t0 ? new Date(log.t0) : new Date()).toString() + '\n'];
    (log.meta || []).forEach(function (m) { h.push('# ' + m[0] + ': ' + m[1] + '\n'); });
    if (o.chip) h.push('# chip or tune: ' + o.chip + '\n');
    if (o.notes) h.push('# notes: ' + o.notes + '\n');
    if (log.kind !== 'last') h.push('# saved: ' + (o.keep === 'pulls' ? 'just the pulls' : 'the whole drive') + '\n');
    if (o.thr) h.push('# pulls: boost above ' + fastBst(o.thr, u) + ' for at least 1 s (a dip under 1 s stays in the same pull), with 3 s before and 2 s after, numbered in the pull column\n');
    h.push('# AFR delay used for the map: ' + (o.delay || 0) + ' ms (the afr column is always as read)\n');
    h.push('# rpm and speed: the cluster works them out about 32 times a second, so each value repeats for about 3 readings; boost and AFR are read at every reading. Speed comes straight from the speed sensor, without the speedometer\u2019s smoothing, in the cluster\u2019s units\n');
    h.push('# columns: time from the first reading; boost and AFR are blank when there is no reading; wb_state 0 off, 1 not ready (engine not running, or warming up), 2 reading, 3 error (wb_mv under the low end: no signal for over a minute with the engine running; over the high end: the controller\u2019s sensor error); overboost and lean_warning are 1 while the cluster\u2019s warning is on; check_engine is the engine\u2019s check engine light, 0 engine not running or inside the start delay, 1 off, 2 on, 3 flashing (a misfire), blank when the firmware doesn\u2019t log it; coolant, oil and outside temperatures are read about twice a second and blank if the sensor reads faulty; pull is the pull number; marker is the mark number where Mark was pressed; a summary is at the end\n');
    h.push('time_s,rpm,speed_' + (u.mi ? 'mph' : 'kmh') + ',boost_' + (u.mi ? 'psi' : 'bar') + ',afr,lambda,boost_mv,wb_mv,wb_state,overboost,lean_warning,check_engine,coolant_' + (u.f ? 'F' : 'C') +
      ',oil_' + (u.f ? 'F' : 'C') + ',outside_' + (u.f ? 'F' : 'C') + ',pull,marker\n');
    return h;
  }
  function fastPullTx(p, t0, u) {
    var s = p.s;
    return p.n + ' at ' + ((p.st - t0) / 1000).toFixed(1) + ' s: ' + (p.dur / 1000).toFixed(1) + ' s of boost, ' + fmtN(s.r0) + '\u2013' + fmtN(s.r1) + ' rpm, peak ' + fastBst(s.pk, u) +
      ' at ' + fmtN(s.pkr) + ' rpm' + (s.ln != null ? ', leanest ' + fastAfr(s.ln, u) : '');
  }
  function fastFoot(st, u) {
    var f = ['# readings: ' + st.n + ' over ' + st.span.toFixed(1) + ' s, about ' + Math.round(st.rate) + ' a second' +
      (st.keep === 'pulls' ? '; ' + st.written + ' written (just the pulls)' : '') +
      (st.gaps ? '; ' + st.gaps + ' readings missed (Wi-Fi gaps longer than the cluster\u2019s buffer)' : '') + (st.restarts ? '; the cluster restarted ' + st.restarts + ' time(s)' : '') + '\n'];
    f.push('# pulls: ' + (st.pulls.length ? st.pulls.map(function (p) { return fastPullTx(p, st.t0, u); }).join('; ') : 'none') + '\n');
    if (st.cl) f.push('# check engine light flashed (a misfire): ' + (st.celF.length ? st.celF.map(function (c) { return 'at ' + ((c.t - st.t0) / 1000).toFixed(1) + ' s for ' + Math.max(0.1, (c.e - c.t) / 1000).toFixed(1) + ' s'; }).join('; ') : 'never') + '\n');
    f.push('# marks: ' + (st.marks.length ? st.marks.map(function (m) { return m.n + ' at ' + ((m.t - st.t0) / 1000).toFixed(1) + ' s'; }).join('; ') : 'none') + '\n');
    return f;
  }
  function fastCelLogged(log) { return (log.meta || []).some(function (m) { return m[0] === 'check engine light'; }); }
  function fastName(kind, chip, d) {
    var c = (chip || '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 32);
    return 'digifiz-fastlog-' + (c ? c + '-' : '') + (kind === 'last' ? 'last30-' : '') + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes()) + '.csv';
  }
  function fastMeta(kind) {
    var u = U(), pin = function (x) { return x === 1 ? 'ADC Exp. pin 2 (OUT+)' : x === 2 ? 'ADC Exp. pin 4 (OUT-)' : 'off'; };
    var m = [['kind', kind === 'last' ? 'the last ' + (FL.cap ? Math.round(FL.cap / 100) : 30) + ' seconds before saving' : 'whole drive'],
      ['firmware', (FW && FW.version) || 'unknown'], ['remote', 'Digifiz Remote 1.5.1'],
      ['units', (u.mi ? 'mph, psi' : 'km/h, bar') + ', ' + (u.f ? 'F' : 'C') + '; AFR is gasoline AFR, lambda = AFR / 14.7'],
      ['boost input', pin(val('bIn'))], ['wideband input', pin(val('wIn'))]];
    if (val('bIn') > 0) m.push(['boost calibration', val('bLo') + ' mV = ' + (key('bPlo') ? val('bPlo') / 10 : 0) + ' psi, ' + val('bHi') + ' mV = ' + (val('bFs') / 10) + ' psi; overboost warning ' + (val('bWarn') ? (val('bWarn') / 10) + ' psi' : 'off')]);
    if (val('wIn') > 0) m.push(['wideband calibration', val('wLo') + ' mV = AFR ' + (val('wAlo') / 100).toFixed(2) + ', ' + val('wHi') + ' mV = AFR ' + (val('wAhi') / 100).toFixed(2) +
      '; lean warning ' + (val('wLean') ? 'AFR ' + (val('wLean') / 100).toFixed(2) + ' above ' + (val('wLeanB') / 10) + ' psi' : 'off')]);
    if (celFw()) m.push(['check engine light', 'logged, read once the engine has run ' + val('celDelay') + ' s']);
    if (key('cc')) m.push(['engine', val('cc') + ' cc']);
    var rl = store('dr_rev_limit'); if (rl) m.push(['rev limit', rl + ' rpm']);
    return m;
  }
  function fastWake(on) {
    try {
      if (on && navigator.wakeLock && !FLW) navigator.wakeLock.request('screen').then(function (w) { FLW = w; }, function () {});
      if (!on && FLW) { FLW.release(); FLW = null; }
    } catch (e) {}
  }
  // IndexedDB: the recording so far, so a reload or a crash loses seconds, not the drive
  var IDB = null;
  function idb() {
    if (!IDB) IDB = new Promise(function (res, rej) {
      try { var r = indexedDB.open('dr_fastlog', 1); r.onupgradeneeded = function () { r.result.createObjectStore('c', { autoIncrement: true }); };
        r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; } catch (e) { rej(e); }
    });
    return IDB;
  }
  function idbDo(mode, f) {
    return idb().then(function (db) { return new Promise(function (res, rej) {
      var tx = db.transaction('c', mode), rq = f(tx.objectStore('c'));
      tx.oncomplete = function () { res(rq && rq.result); }; tx.onerror = tx.onabort = function () { rej(tx.error); };
    }); });
  }
  function idbClear() { return idbDo('readwrite', function (s) { return s.clear(); }).catch(function () {}); }
  function fastAutosave(force) {
    if (!FL.on || FL.saving || FL.noIdb) return;
    if (!force && Date.now() - FL.lastSave < 10000) return;
    var pend = FL.pending; FL.pending = []; FL.lastSave = Date.now();
    var tmp = FL.tmp.slice(FL.tmpSaved); FL.tmpSaved = FL.tmp.length;
    if (!pend.length && !tmp.length) return;
    var len = 0; pend.forEach(function (p) { len += p.length; });
    var cat = new Uint8Array(len), o = 0; pend.forEach(function (p) { cat.set(p, o); o += p.length; });
    FL.saving = true;
    idbDo('readwrite', function (s) {
      if (!FL.metaSaved) { s.add({ k: 'm', meta: FL.meta, t0: FL.t0, opts: FL.opts }); FL.metaSaved = true; }
      return s.add({ k: 'd', d: cat, tmp: tmp, gaps: FL.gaps, marks: FL.marks.slice() });
    }).catch(function () { FL.noIdb = true; }).then(function () { FL.saving = false; });
  }
  function fastRecover() {
    idbDo('readonly', function (s) { return s.getAll(); }).then(function (all) {
      var m = (all || []).filter(function (x) { return x.k === 'm'; })[0], ds = (all || []).filter(function (x) { return x.k === 'd'; });
      var n = 0; ds.forEach(function (x) { n += x.d.length / FL_SB; }); if (!n || FL.on) return;
      var last = ds[ds.length - 1];
      FLP = { parts: ds.map(function (x) { return x.d; }), n: n, gaps: last.gaps || 0, marks: last.marks || [],
        tmp: [].concat.apply([], ds.map(function (x) { return x.tmp || (x.cool || []).map(function (c) { return [c[0], c[1], null, null]; }); })),
        meta: (m && m.meta) || [['kind', 'whole drive (recovered)']], t0: m && m.t0, opts: (m && m.opts) || { thr: 2, delay: 0, keep: 'drive' }, kind: 'drive' };
      fastPendShow(); fastShow();
    }, function () {});
  }
  function fastPendShow() {
    var e = $('#fastPend'); if (!FLP) { e.style.display = 'none'; return; }
    var t = FLP.t0 ? new Date(FLP.t0) : null;
    e.style.display = ''; e.innerHTML = 'A fast recording' + (t ? ' from ' + t.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' ' + pad(t.getHours()) + ':' + pad(t.getMinutes()) : '') +
      ' (' + fmtN(FLP.n) + ' readings) wasn\u2019t saved.<div class="g2" style="margin-top:8px"><button class="p" data-a="fastRec">Save it</button><button data-a="fastDrop">Discard</button></div>';
  }
  function fastStatus(pre) {
    if (!FL.on) return;
    var s = Math.round((Date.now() - FL.t0) / 1000), r = FL.n && FL.span ? FL.n / FL.span : 0, np = FL.P ? FL.P.list.length : 0, nm = FL.marks.length;
    $('#fastRes').textContent = (pre || '') + 'Recording' + (FL.wname ? ' to ' + FL.wname : '') + ': ' + Math.floor(s / 60) + ' min ' + pad(s % 60) + ' s, ' + fmtN(FL.n) + ' readings' + (r ? ' (' + Math.round(r) + ' a second)' : '') +
      (np ? ', ' + np + (np === 1 ? ' pull' : ' pulls') : '') + (nm ? ', ' + nm + (nm === 1 ? ' mark' : ' marks') : '') +
      (FL.gaps ? ', ' + fmtN(FL.gaps) + ' missed' : '') + (FL.fails > 2 ? '. Waiting for the cluster\u2026' : '.') +
      (FL.wErr ? ' Writing to the file failed; the recording is still kept here.' : FL.noIdb && !FL.ws ? ' This browser can\u2019t save as it goes, so keep this page open.' : '');
  }
  function fastPullsShow(list, t0, live) {
    var e = $('#fastPulls'), u = U();
    if (!list || !list.length) { e.innerHTML = ''; return; }
    var rows = list.slice(-12).map(function (p) { return '<div class="pl"><b>Pull ' + fastPullTx(p, t0, u).replace(' at ', '</b> at '); });
    e.innerHTML = '<h2 style="margin:14px 0 2px">Pulls</h2>' + (list.length > 12 ? '<p class="mut" style="margin:0">The last 12 of ' + list.length + '.</p>' : '') + rows.join('</div>') + '</div>' +
      (live && FL.P && FL.P.act && FL.P.cur ? '<p class="mut" style="margin:4px 0 0">Pull ' + FL.P.cur.n + ' in progress\u2026</p>' : '');
  }
  // Temperatures from the status feed, on the cluster's clock
  function fastTemp(o) {
    var v = function (x, bad) { return ok(x) && !bad ? x : null; };
    var tv = [v(o.cool, fltOn(o, 0)), v(o.oil, fltOn(o, 1)), v(o.amb, fltOn(o, 3))];
    if (FL.tcLast == null) { FL.tmp0 = tv; return; }
    var t = Math.round(FL.tcLast + (Date.now() - FL.tcWall)), l = FL.tmp[FL.tmp.length - 1];
    if (l && t < l[0]) t = l[0];
    FL.tmp.push([t, tv[0], tv[1], tv[2]]);
  }
  function fastMark() {
    if (!FL.on) return;
    if (FL.tcLast == null) return toast('Wait for the first readings, then mark.', true);
    var t = Math.round(FL.tcLast + (Date.now() - FL.tcWall)), l = FL.marks[FL.marks.length - 1];
    if (l && t < l.t) t = l.t;
    FL.marks.push({ n: FL.marks.length + 1, t: t }); toast('Mark ' + FL.marks.length); fastStatus();
  }
  function fastBegin() {
    fastOptSave();
    if (!($('#fastFile').checked && fastFileOk())) return fastStart();
    var nm = fastName('drive', fastOpts().chip, new Date());
    window.showSaveFilePicker({ suggestedName: nm, types: [{ description: 'CSV spreadsheet', accept: { 'text/csv': ['.csv'] } }] }).then(function (fh) {
      return fh.createWritable().then(function (ws) { fastStart({ ws: ws, name: fh.name || nm }); },
        function () { toast('Couldn\u2019t write to that file, so recording without it.', true); fastStart(); });
    }, function (e) {
      if (e && e.name === 'AbortError') toast('Not started: no file picked. Turn off \u201cWrite to a file\u201d to record without one.', true);
      else { toast('Couldn\u2019t open a file, so recording without it.', true); fastStart(); }
    });
  }
  function fastStart(file) {
    FL = { on: true, seq: null, parts: [], pending: [], n: 0, gaps: 0, t0: Date.now(), lastSave: Date.now(), tmp: [], tmpSaved: 0, fails: 0, span: 0, kind: 'drive',
      opts: fastOpts(), dec: { prev: null, add: 0 }, marks: [], live: [], cel: celFw() };
    FL.P = pullNew(FL.opts.thr); FL.meta = fastMeta('drive');
    if (ST) fastTemp(ST);
    if (file) {
      var u = U(); FL.ws = file.ws; FL.wname = file.name; FL.wq = []; FL.wN = 0; FL.wp = Promise.resolve();
      FL.wpp = { a: FL.P.list, i: 0 }; FL.wmp = { a: FL.marks, i: 0 }; FL.wtp = { a: FL.tmp, i: 0, v: null };
      fastWrite(fastHead({ meta: FL.meta, opts: FL.opts, t0: FL.t0, kind: 'drive' }, u).join(''));
    }
    FLP = null; fastPendShow(); $('#fastMap').innerHTML = ''; $('#fastPulls').innerHTML = '';
    $('#fastB').textContent = 'Stop and save'; $('#fastLastB').textContent = 'Mark'; $('#fastRes').textContent = 'Starting\u2026';
    try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (e) {}
    fastShow(); fastWake(true); idbClear().then(function () { fastTick(); }); poll();
    FL.ct = setInterval(fastChart, 150);
  }
  function fastWrite(s) { var ws = FL.ws; FL.wp = FL.wp.then(function () { return ws.write(s); }).catch(function () { FL.wErr = true; }); }
  // Rows go to the file 4.5 s behind, once it's known whether they belong to a pull
  function fastEmit(final) {
    if (!FL.ws || FL.t0c == null) return;
    var cut = final ? Infinity : FL.tcLast - FL_LAG, s = '', u = U(), i = 0, q = FL.wq;
    while (i < q.length && q[i].t <= cut) {
      var r = q[i++], pull = pullAt(FL.wpp, r.t), mark = markAt(FL.wmp, r.t), tv = tmpAt(FL.wtp, r.t);
      if (FL.opts.keep === 'pulls' && !pull) continue;
      s += fastRowCsv(r, FL.t0c, u, tv, pull, mark, FL.cel); FL.wN++;
    }
    if (i) FL.wq = q.slice(i);
    if (s) fastWrite(s);
  }
  function fastTick() {
    if (!FL.on) return;
    fastGet(FL.seq == null ? 4294967295 : FL.seq, FL_MAX).then(function (h) {
      if (!FL.on) return;
      FL.fails = 0; FL.cap = h.cap;
      if (!h.cap) {
        if (h.flags & 2) return fastStop('The cluster doesn\u2019t have enough free memory for the fast log. ');
        FL.t = setTimeout(fastTick, 400); return; // the buffer starts with the next reading
      }
      if (FL.seq == null) FL.seq = h.head;
      else if (h.head < FL.seq) { FL.seq = 0; FL.restarts = (FL.restarts || 0) + 1; } // the cluster restarted
      else {
        if (h.first > FL.seq) FL.gaps += h.first - FL.seq;
        if (h.count) {
          FL.parts.push(h.data); FL.pending.push(h.data); FL.n += h.count;
          var v = new DataView(h.data.buffer), r = null, np = FL.P.list.length;
          for (var i = 0; i < h.count; i++) {
            r = fastDec(FL.dec, v, i * FL_SB);
            if (FL.t0c == null) { FL.t0c = r.t; if (FL.tmp0) FL.tmp.push([r.t, FL.tmp0[0], FL.tmp0[1], FL.tmp0[2]]); }
            pullStep(FL.P, r); FL.live.push([r.t, r.rpm, r.bp, r.af, FL.cel ? r.cel : 0]);
            if (FL.ws) FL.wq.push(r);
          }
          FL.tcLast = r.t; FL.tcWall = Date.now(); FL.span = Math.max(0.001, (r.t - FL.t0c) / 1000);
          var k = 0; while (k < FL.live.length && FL.live[k][0] < r.t - 21000) k++; if (k) FL.live.splice(0, k);
          if (FL.ws) fastEmit(false);
          if (FL.P.list.length !== np || FL.P.act) fastPullsShow(FL.P.list, FL.t0c, true);
        }
        FL.seq = h.first + h.count;
      }
      fastStatus(); fastAutosave();
      FL.t = setTimeout(fastTick, h.count >= FL_MAX ? 0 : 250);
    }, function () { if (!FL.on) return; FL.fails++; fastStatus(); FL.t = setTimeout(fastTick, 700); });
  }
  function fastStop(pre) {
    if (!FL.on) return;
    FL.on = false; clearTimeout(FL.t); clearInterval(FL.ct); fastWake(false);
    $('#fastB').textContent = 'Start fast recording'; $('#fastLastB').textContent = 'Save last 30 s'; fastShow();
    var log = { parts: FL.parts, n: FL.n, gaps: FL.gaps, tmp: FL.tmp, marks: FL.marks, meta: FL.meta, kind: 'drive', restarts: FL.restarts, opts: FL.opts, t0: FL.t0 };
    if (FL.ws) {
      var u = U(), F = FL, ws = FL.ws;
      fastEmit(true);
      if (F.t0c != null) fastWrite(fastFoot({ n: F.n, span: F.span, rate: F.span > 0 ? (F.n - 1) / F.span : 0, gaps: F.gaps, restarts: F.restarts, pulls: F.P.list, marks: F.marks,
        written: F.wN, keep: F.opts.keep, t0: F.t0c }, u).join(''));
      F.wp.then(function () { return ws.close(); }).then(function () {
        if (F.n) fastSave(log, pre, { file: F.wname, err: F.wErr }); else $('#fastRes').textContent = (pre || '') + 'Nothing was recorded.';
      }, function () { if (F.n) fastSave(log, (pre || '') + 'Writing to the file failed, so here it is as a download. '); });
      idbClear(); return;
    }
    if (!FL.n) { $('#fastRes').textContent = (pre || '') + 'Nothing was recorded.'; idbClear(); return; }
    fastSave(log, pre);
    idbClear();
  }
  function fastLast(b) {
    if (val('fl') !== 1) return toast('Turn on Fast log first. It keeps the last 30 seconds from then on.', true);
    b.disabled = true; $('#fastRes').textContent = 'Reading the last 30 seconds\u2026';
    var parts = [], n = 0, end = null, opts = fastOpts(); fastOptSave();
    var step = function (from) {
      return fastGet(from, FL_MAX).then(function (h) {
        if (!h.cap) throw new Error(h.flags & 2 ? 'mem' : 'empty');
        if (end == null) end = h.head;
        var c = Math.min(h.count, end - h.first);
        if (c > 0) { parts.push(h.data.slice(0, c * FL_SB)); n += c; }
        FL.cap = h.cap;
        if (c > 0 && h.first + c < end) return step(h.first + c);
      });
    };
    step(0).then(function () {
      b.disabled = false;
      if (!n) { $('#fastRes').textContent = 'Nothing to save yet: the cluster starts keeping readings when Fast log is turned on.'; return; }
      var tv = null; if (ST) { var v = function (x, bad) { return ok(x) && !bad ? x : null; }; tv = [0, v(ST.cool, fltOn(ST, 0)), v(ST.oil, fltOn(ST, 1)), v(ST.amb, fltOn(ST, 3))]; }
      opts.keep = 'drive';
      fastSave({ parts: parts, n: n, gaps: 0, tmp: tv ? [tv] : [], marks: [], meta: fastMeta('last'), kind: 'last', opts: opts, t0: Date.now() });
    }, function (e) {
      b.disabled = false;
      $('#fastRes').textContent = e && e.message === 'mem' ? 'The cluster doesn\u2019t have enough free memory for the fast log.' :
        e && e.message === 'empty' ? 'Nothing to save yet: the cluster starts keeping readings when Fast log is turned on.' : 'Couldn\u2019t read the fast log from the cluster.';
    });
  }
  // The CSV and the AFR map. Pass 1 finds the pulls; pass 2 writes the rows and fills the map.
  var FL_RPM = [1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 7000];
  var FL_BST = [[-1e9, 0.5, 'Off'], [0.5, 2, '0.5'], [2, 4, '2'], [4, 6, '4'], [6, 8, '6'], [8, 10, '8'], [10, 12, '10'], [12, 1e9, '12+']];
  function fastSave(log, pre, wrote) {
    var u = U(), o = log.opts || { thr: 2, delay: 0, keep: 'drive' }, P = pullNew(o.thr || 2), t0 = null, tLast = 0;
    fastEach(log.parts, function (r) { if (t0 == null) t0 = r.t; tLast = r.t; pullStep(P, r); });
    var keep = log.kind !== 'last' && o.keep === 'pulls' ? 'pulls' : 'drive', d = o.delay || 0, out = wrote ? null : fastHead(log, u), s = '', written = 0;
    var cells = {}, anyB = false, anyW = false, cutN = 0, cutEnd = -1, q = [], qi = 0, cl = fastCelLogged(log), celF = [], celOn = null;
    var tmp = (log.tmp || []).slice().sort(function (a, b) { return a[0] - b[0]; });
    var pw = { a: P.list, i: 0 }, mw = { a: (log.marks || []).slice().sort(function (a, b) { return a.t - b.t; }), i: 0 }, tw = { a: tmp, i: 0, v: null };
    fastEach(log.parts, function (r) {
      var pull = pullAt(pw, r.t), mark = markAt(mw, r.t), tv = tmpAt(tw, r.t);
      if (keep === 'pulls' && !pull) return;
      written++;
      if (out) { s += fastRowCsv(r, t0, u, tv, pull, mark, cl); if (s.length > 65536) { out.push(s); s = ''; } }
      if (cl) { if (r.cel === 3) { if (!celOn) celF.push(celOn = { t: r.t, e: r.t }); else celOn.e = r.t; } else celOn = null; }
      if (r.bp != null) anyB = true; if (r.af != null) anyW = true;
      // Map: the AFR read now belongs to the rpm and boost of d ms ago
      var bi = 0; if (r.bp != null) for (var k = 0; k < FL_BST.length; k++) if (r.bp >= FL_BST[k][0] && r.bp < FL_BST[k][1]) { bi = k; break; }
      q.push({ t: r.t, rpm: r.rpm, bi: bi, off: r.bp == null || r.bp < 0.5 });
      while (qi + 1 < q.length && q[qi + 1].t <= r.t - d) qi++;
      if (qi > 2000) { q = q.slice(qi); qi = 0; }
      var c = q[qi]; if (c.t > r.t - d || c.t < r.t - d - 60) c = null;
      if (r.af == null || !c) return;
      if (c.off && (r.af >= FL_CUT || r.t < cutEnd)) { if (r.af >= FL_CUT) cutEnd = r.t + 500; cutN++; return; } // decel fuel cut and its recovery
      if (c.rpm < 750) return;
      var ri = Math.round(c.rpm / 500) - 2; if (ri > 12) ri = 12;
      var x = cells[ri + ',' + c.bi] || (cells[ri + ',' + c.bi] = [0, 0]); x[0] += r.af; x[1]++;
    });
    var span = t0 != null ? (tLast - t0) / 1000 : 0, rate = span > 0 ? (log.n - 1) / span : 0;
    var st = { n: log.n, span: span, rate: rate, gaps: log.gaps, restarts: log.restarts, pulls: P.list, marks: mw.a, written: written, keep: keep, t0: t0, cl: cl, celF: celF };
    var nm = wrote ? wrote.file : fastName(log.kind, o.chip, new Date());
    if (out) { if (s) out.push(s); out = out.concat(fastFoot(st, u)); saveFile(nm, out); }
    $('#fastRes').textContent = (pre || '') + 'Saved ' + fmtN(log.n) + ' readings (' + span.toFixed(1) + ' s, about ' + Math.round(rate) + ' a second)' +
      (keep === 'pulls' ? ', ' + fmtN(written) + ' of them in pulls,' : '') + (wrote ? ' to ' : ' as ') + nm + '.' +
      (P.list.length ? ' ' + P.list.length + (P.list.length === 1 ? ' pull.' : ' pulls.') : '') +
      (log.gaps ? ' ' + fmtN(log.gaps) + ' readings were missed while the phone wasn\u2019t keeping up.' : '') +
      (celF.length ? ' The check engine light flashed (a misfire) at ' + celF.map(function (f) { return ((f.t - t0) / 1000).toFixed(1) + ' s'; }).join(', ') + '.' : '') + (wrote && wrote.err ? ' Some of the file may not have been written.' : '');
    fastPullsShow(P.list, t0, false);
    fastMap(cells, anyB, anyW, { cut: rate > 0 ? cutN / rate : cutN / 100, delay: d });
  }
  function fastMap(cells, anyB, anyW, x) {
    var e = $('#fastMap'), u = U();
    if (!anyW) { e.innerHTML = '<p class="mut" style="margin-top:10px">No AFR map: the log has no wideband readings.</p>'; return; }
    var cols = anyB ? FL_BST : [[-1e9, 1e9, 'All']], minN = 10;
    var lab = function (b) { return b[2] === 'Off' || b[2] === 'All' ? b[2] : u.mi ? b[2] : b[2] === '12+' ? '0.83+' : (parseFloat(b[2]) * PSI_BAR).toFixed(2); };
    var cls = function (af, boosted) { return boosted ? (af < 11 ? 'fr' : af <= 12.5 ? 'fg' : af <= 13.2 ? 'fy' : 'fx') : (af < 12.5 ? 'fr' : af <= 15.2 ? 'fg' : 'fy'); };
    var h = '<h2 style="margin:14px 0 4px">AFR map</h2><p class="mut" style="margin:0">Average ' + (u.mi ? 'AFR' : 'lambda') + ' by rpm and boost' + '.' + (anyB ? ' Each boost column runs from its number to the next, in ' + (u.mi ? 'psi' : 'bar') + '.' : ' Boost input is off, so there\u2019s one column.') +
      ' The small number is seconds of readings; a cell needs 0.1 s.</p><table class="flmap"><tr><th class="rp">rpm</th>' + cols.map(function (b) { return '<th>' + lab(b) + '</th>'; }).join('') + '</tr>';
    for (var r = FL_RPM.length - 1; r >= 0; r--) {
      var row = '', any = false;
      for (var c = 0; c < cols.length; c++) {
        var y = cells[r + ',' + (anyB ? c : 0)];
        if (!anyB) { y = null; for (var k = 0; k < FL_BST.length; k++) { var z = cells[r + ',' + k]; if (z) { y = y || [0, 0]; y[0] += z[0]; y[1] += z[1]; } } }
        if (y && y[1] >= minN) { any = true; var af = y[0] / y[1]; row += '<td class="' + cls(af, anyB && c > 0) + '">' + (u.mi ? af.toFixed(1) : (af / 14.7).toFixed(2)) + '<small>' + (y[1] / 100).toFixed(1) + '</small></td>'; }
        else row += '<td>\u00b7</td>';
      }
      h += '<tr' + (any ? '' : ' style="opacity:.45"') + '><th class="rp">' + FL_RPM[r] + '</th>' + row + '</tr>';
    }
    h += '</table><div class="fllg"><span><i style="background:#123a5c"></i>rich</span><span><i style="background:#14452a"></i>typical</span><span><i style="background:#5a4210"></i>leaner</span><span><i style="background:#5c1914"></i>lean under boost</span></div>' +
      '<p class="mut" style="margin-top:6px">Under boost: rich below ' + (u.mi ? '11.0' : '\u03bb 0.75') + ', lean above ' + (u.mi ? '13.2' : '\u03bb 0.90') + '. Off boost: rich below ' + (u.mi ? '12.5' : '\u03bb 0.85') + '. A guide only; the CSV has every reading.' +
      ' Left out: ' + (x.cut ? x.cut.toFixed(1) + ' s' : 'nothing') + ' of decel fuel cut (off boost and leaner than ' + (u.mi ? 'AFR ' + FL_CUT.toFixed(1) : '\u03bb ' + (FL_CUT / 14.7).toFixed(2)) + ', and the half second after).' +
      ' AFR delay: ' + (x.delay ? x.delay + ' ms' : 'off') + '.</p>';
    e.innerHTML = h;
  }
  // Live chart, on wide screens while recording: the last 20 s of rpm, boost and AFR
  function fastChart() {
    var cv = $('#fastChart'); if (!FL.on || !cv.offsetParent || !FL.live.length) return;
    var dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    var g = cv.getContext('2d'), u = U(), L = FL.live, tE = L[L.length - 1][0], tS = tE - 20000, x = function (t) { return 54 + (t - tS) / 20000 * (W - 64); };
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    var lanes = [
      { k: 1, lab: 'RPM', col: '#9fc2e0', lo: 0, hi: Math.max(7000, +store('dr_rev_limit') || 0), fmt: function (v) { return fmtN(Math.round(v)); } },
      { k: 2, lab: 'BOOST', col: '#ffa31a', lo: 0, hi: 10, fmt: function (v) { return fastBst(v, u); }, ref: FL.opts.thr },
      { k: 3, lab: u.mi ? 'AFR' : 'LAMBDA', col: '#3ddc84', lo: 10, hi: 18, fmt: function (v) { return u.mi ? v.toFixed(1) : (v / 14.7).toFixed(2); }, ref: 14.7 }];
    var lh = (H - 8) / 3;
    L.forEach(function (p) { if (p[2] != null) { if (p[2] > lanes[1].hi - 1) lanes[1].hi = Math.ceil(p[2] + 1); if (p[2] < lanes[1].lo) lanes[1].lo = Math.floor(p[2]); } });
    g.fillStyle = 'rgba(255,90,79,.22)'; var cf = null; L.forEach(function (p, i) { var on = p[4] === 3; if (on && cf == null) cf = p[0]; if (cf != null && (!on || i === L.length - 1)) { g.fillRect(x(Math.max(cf, tS)), 0, Math.max(2, x(p[0]) - x(Math.max(cf, tS))), H); cf = null; } });
    FL.P.list.forEach(function (p) { if (p.t1 < tS || p.t0 > tE) return; g.fillStyle = 'rgba(255,163,26,.10)'; g.fillRect(x(Math.max(p.t0, tS)), 0, x(Math.min(p.t1, tE)) - x(Math.max(p.t0, tS)), H); });
    lanes.forEach(function (ln, i) {
      var y0 = 4 + i * lh, y = function (v) { return y0 + lh - 6 - (Math.max(ln.lo, Math.min(ln.hi, v)) - ln.lo) / (ln.hi - ln.lo) * (lh - 22); }, last = null;
      g.strokeStyle = '#2a2f33'; g.lineWidth = 1; g.beginPath(); g.moveTo(54, y0 + lh - 0.5); g.lineTo(W - 10, y0 + lh - 0.5); g.stroke();
      if (ln.ref != null && ln.ref > ln.lo && ln.ref < ln.hi) { g.setLineDash([4, 4]); g.beginPath(); g.moveTo(54, y(ln.ref)); g.lineTo(W - 10, y(ln.ref)); g.stroke(); g.setLineDash([]); }
      g.strokeStyle = ln.col; g.lineWidth = 1.6; g.beginPath(); var pen = false;
      L.forEach(function (p) { var v = p[ln.k]; if (v == null) { pen = false; return; } last = v; if (pen) g.lineTo(x(p[0]), y(v)); else { g.moveTo(x(p[0]), y(v)); pen = true; } });
      g.stroke();
      g.fillStyle = '#9aa3a8'; g.font = '600 10px -apple-system,BlinkMacSystemFont,sans-serif'; g.fillText(ln.lab, 6, y0 + 12);
      g.fillStyle = ln.col; g.font = '600 13px ui-monospace,Menlo,monospace'; g.fillText(last == null ? '\u2014' : ln.fmt(last), 6, y0 + 30);
    });
    FL.marks.forEach(function (m) { if (m.t < tS || m.t > tE + 500) return; var mx = x(Math.min(m.t, tE)); g.strokeStyle = '#eef1f2'; g.lineWidth = 1; g.beginPath(); g.moveTo(mx, 0); g.lineTo(mx, H); g.stroke();
      g.fillStyle = '#eef1f2'; g.font = '600 11px -apple-system,sans-serif'; g.fillText(String(m.n), mx + 3, 12); });
  }
  // Space bar or M marks while recording (not while typing in a box)
  document.addEventListener('keydown', function (e) {
    if (!FL.on || e.ctrlKey || e.metaKey || e.altKey) return;
    var tg = e.target && e.target.tagName; if (tg === 'INPUT' || tg === 'TEXTAREA' || tg === 'SELECT') return;
    if (e.key === ' ' || e.key === 'm' || e.key === 'M') { e.preventDefault(); if (!e.repeat) fastMark(); }
  }, true);
  document.addEventListener('keyup', function (e) { if (FL.on && e.key === ' ' && e.target && e.target.tagName === 'BUTTON') e.preventDefault(); }, true);
  $('#fastSw').addEventListener('change', function () {
    var on = this.checked;
    if (!on && FL.on) fastStop();
    setP('fl', on ? 1 : 0).then(function () { toast(on ? 'Fast log on. Tap Save to keep it on after a restart.' : 'Fast log off. Tap Save.'); fastShow(); });
  });
  fastRecover();

  // ---- Slow poll: while a preview face or the Boost card is on screen and nothing faster runs, read the cluster
  // every 2 s (1 s for boost). Stock firmware has no status reply, so the previews ask one reading at a time.
  function slowPoll() {
    clearTimeout(SP.t);
    if (SP.busy || d.hidden || liveOn || wireOn || LOG.on || FL.on || ST == null) return;
    var bc = (SP.vis.bst && bstOn()) || (SP.vis.wb && wbOn()) || (SP.vis.amb && ambFw()) || (SP.vis.cel && celFw()), pc = SP.vis.th || SP.vis.sb, t0 = Date.now();
    if (!bc && !pc) return;
    function again(ms) { SP.busy = false; clearTimeout(SP.t); SP.t = setTimeout(slowPoll, Math.max(200, ms - (Date.now() - t0))); }
    SP.busy = true;
    if (ST) return stat().then(function (o) { ST = o; onStat(o); again(bc ? 1000 : 2000); }, function () { again(3000); });
    var i = 0, ks = [[1, 'rpm'], [2, 'cool'], [0, 'spd'], [5, 'fuel'], [3, 'oil'], [4, 'amb']];
    (function next() {
      if (liveOn || d.hidden) { SP.busy = false; return; }
      if (i >= ks.length) return again(2000);
      var x = ks[i++];
      cmd(LIVE[x[0]][0], 1).then(function (r) { var v = num(r); if (!isNaN(v)) { var q = {}; q[x[1]] = v; lvSet(q); if (x[1] === 'amb' && SP.vis.amb) ambRender(); } next(); }, function () { again(3000); });
    })();
  }
  function spWatch(q, k) {
    var e = $(q); if (!e) return;
    if (!window.IntersectionObserver) { SP.vis[k] = true; return; }
    new IntersectionObserver(function (es) { var was = SP.vis[k]; SP.vis[k] = es[es.length - 1].isIntersecting; if (SP.vis[k] && !was) slowPoll(); }).observe(e);
  }
  spWatch('#thFace', 'th'); spWatch('#sbPrev', 'sb'); spWatch('#bstCard', 'bst'); spWatch('#wbCard', 'wb'); spWatch('#ambCard', 'amb'); spWatch('#celCard', 'cel'); // the whole card, so readings keep coming while you're in its calibration

  // ---- Check engine light (status v8 and /api/cel). The cluster reads the ECU's check engine wire 32 times a second
  // and only judges it once the engine has run for the start delay, so the key-on bulb check and cranking don't count.
  // It keeps the last 16 changes in its memory. State: 0 engine off or starting, 1 off, 2 on, 3 flashing.
  var CEL = { log: null, t: 0, busy: false, last: null }, CEL_W = ['not running', 'off', 'on', 'flashing'];
  function celFw() { return !!(ST && ST.v >= 8 && key('celDelay') && env.cel); }
  function celNowTx(o) {
    if (!o || o.cel == null) return ['\u2014', ''];
    if (o.cel === 3) return ['<span class="bad">Flashing</span>', 'The ECU is flashing it: a misfire bad enough to damage a catalyst. Back off, then check the misfire counts with VCDS.'];
    if (o.cel === 2) return ['<span class="warn">On</span>', 'The ECU has a fault code stored. VCDS shows which one.'];
    if (o.cel === 1) return ['<span class="nt">Off</span>', 'The ECU isn\u2019t showing a fault.'];
    if (ok(o.rpm) && o.rpm >= 300) return ['<span class="nt">Starting</span>', 'Read in ' + Math.max(1, Math.ceil((o.celt || 0) / 10)) + ' s, once the engine has run for the start delay.'];
    return ['<span class="nt">Engine off</span>', 'It\u2019s only read with the engine running, because at key-on the ECU lights it to check the bulb.'];
  }
  function celRender() {
    if (!celFw()) return;
    var o = ST || {}, n = celNowTx(o), off = o.cel === 0 && !(ok(o.rpm) && o.rpm >= 300);
    $('#celTiles').innerHTML = [['Now', n[0]], ['ECU wire', o.celw ? 'Lit' : '<span class="nt">Not lit</span>']]
      .map(function (x) { return '<div class="tile"><small>' + x[0] + '</small><div class="v">' + x[1] + '</div></div>'; }).join('');
    $('#celNow').textContent = n[1] + (off ? (o.celw ? ' The wire is lit now, so the cluster can see it.' :
      ' The wire isn\u2019t lit now. With the key on and the engine off the ECU normally lights it, so check its wire to the cluster (pin 20 of the Mk3 plug, or pin 13 of the service connector on Mk1 and Mk2 boards).') : '');
    var dl = $('#celDl'); if (d.activeElement !== dl) dl.value = val('celDelay');
    // The log, while the card is on screen: when the state changes, and every 15 s
    if (SP.vis.cel && !CEL.busy && (CEL.log == null || o.cel !== CEL.last || Date.now() - CEL.t > 15000)) celFetch();
    CEL.last = o.cel;
    if (CEL.log == null) $('#celLog').innerHTML = '<p class="mut" style="margin:6px 0 0">Loading\u2026</p>';
  }
  function celFetch() {
    CEL.busy = true;
    return env.cel().then(function (j) { CEL.busy = false; CEL.t = Date.now(); CEL.log = j && j.log || []; celLogDraw(); return true; },
      function () { CEL.busy = false; CEL.t = Date.now(); return false; });
  }
  // The cluster's clock, kept as its own local time
  function celWhen(t) {
    if (!t) return 'Clock not set';
    try { return new Date(t * 1000).toLocaleString([], { timeZone: 'UTC', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch (e) { return new Date(t * 1000).toUTCString(); }
  }
  function celLogDraw() {
    var u = U(), L = (CEL.log || []).slice().reverse();
    if (!L.length) { $('#celLog').innerHTML = '<p class="mut" style="margin:6px 0 0">Nothing logged yet.</p>'; return; }
    $('#celLog').innerHTML = L.map(function (e) {
      var s = e[2], start = e[3] & 1, w = s === 3 ? 'Flashing' : s === 2 ? (start ? 'On' : 'Came on') : (start ? 'Off' : 'Went off');
      if (start) w += ' at start';
      if (s === 3) w += e[8] ? ', for ' + e[8] + ' s' : ', still flashing';
      var x = [celWhen(e[0]), fmtN(e[1]) + (u.mi ? ' mi' : ' km'), fmtN(e[4]) + ' rpm', Math.round(e[5] / 10) + (u.mi ? ' mph' : ' km/h')];
      if (e[6] !== -32768) x.push(fmtB(e[6] / 10));
      if (e[7]) x.push(fmtW(e[7] / 10));
      return '<div class="cell"><b class="' + (s === 3 ? 'fx' : s === 2 ? 'on' : '') + '">' + w + '</b><small>' + x.join(' \u00b7 ') + '</small></div>';
    }).join('');
  }

  // ---- Boost (firmware 1.3.0: status v4 and the boost input settings). Off by default; the cluster does the work.
  var PSI_BAR = 0.0689476;
  function bstFw() { return !!(ST && ST.v >= 4 && key('bIn')); }
  function bstOn() { return bstFw() && val('bIn') > 0; }
  function fmtB(psi) { return U().mi ? psi.toFixed(1) + ' psi' : (psi * PSI_BAR).toFixed(2) + ' bar'; }
  function bstRender() {
    if (!bstFw()) return;
    var on = val('bIn') > 0, u = U(), o = ST, w = val('bWarn');
    $('#bstSw').checked = on; $('#bstSet').style.display = on ? '' : 'none'; $('#bstOff').style.display = on ? 'none' : '';
    if (!on) return;
    if (d.activeElement !== $('#bstPin')) $('#bstPin').value = String(val('bIn'));
    $('#bstWU').textContent = u.mi ? 'psi' : 'bar';
    $('#bstWarn').placeholder = w ? 'now ' + (u.mi ? (w / 10).toFixed(1) : (w / 10 * PSI_BAR).toFixed(2)) : '0 = off';
    $('#bstWarnN').textContent = w ? 'On: above ' + fmtB(w / 10) + ' the MFA jumps to the boost page and flashes in its warning colour until boost drops back. Enter 0 to turn it off.' :
      'Off. Enter a pressure to make the MFA jump to the boost page and flash above it.';
    var vac = !!key('bPlo');
    $('#bstPloL').style.display = vac ? '' : 'none'; $('#bstLoL').textContent = vac ? 'mV at the low end' : 'mV at 0 psi';
    $('#bstCalN').textContent = vac ? 'The pin voltage and pressure at each end of the gauge\u2019s range. The defaults suit an AEM 0\u201315 psi gauge output (0.5\u20134.5 V) through a 10k/15k divider, with a low end of 0. For a gauge that also reads vacuum, enter its low end as a negative pressure: \u221214.7 psi for \u221230 inHg. The MFA shows vacuum as 0; the Remote and the fast log show it.' :
      'The pin voltage at 0 psi and at full scale. The defaults suit an AEM 0\u201315 psi gauge output (0.5\u20134.5 V) through a 10k/15k divider.';
    [['#bstLo', val('bLo')], ['#bstHi', val('bHi')], ['#bstFs', val('bFs') / 10]].concat(vac ? [['#bstPlo', val('bPlo') / 10]] : []).forEach(function (x) { var e = $(x[0]); if (d.activeElement !== e && !e.dataset.ed) e.value = String(x[1]); });
    var pk = o.bpk || [0, 0, 0, 0], v = ok(o.bst), lo = val('bLo'), hi = val('bHi');
    $('#bstTiles').innerHTML = [['Boost now', v ? fmtB(o.bst) : '<span class="bad">No reading</span>'], ['Pin voltage', ((o.bmv || 0) / 1000).toFixed(2) + ' V'],
      ['Peak', pk[0] ? fmtB(pk[0] / 10) + '<small>at ' + fmtN(pk[1]) + ' rpm</small>' : '—'], ['All-time peak', pk[2] ? fmtB(pk[2] / 10) + '<small>at ' + fmtN(pk[3]) + ' rpm</small>' : '—'],
      ['Overboosts', String(o.bov || 0)], ['Time in boost', Math.floor((o.bt || 0) / 60) + ':' + pad((o.bt || 0) % 60)]]
      .map(function (t) { return '<div class="tile"><small>' + t[0] + '</small><div class="v">' + t[1] + '</div></div>'; }).join('');
    $('#bstNote').innerHTML = !v ? 'No reading: the pin is at ' + ((o.bmv || 0) / 1000).toFixed(2) + ' V, outside ' + ((lo - 60) / 1000).toFixed(2) + '\u2013' + ((hi + 60) / 1000).toFixed(2) +
      ' V. Check the divider, the ground wire and that the gauge has power. Until it reads again the MFA shows dashes and nothing is counted.' :
      o.bon ? '<b class="warn">Overboost now.</b>' : 'Updates about once a second while this card is on screen. Peak and time in boost count from 1 psi.';
  }
  function bstCmd(all) {
    cmd('boost_reset ' + all, 1).then(function () { toast(all ? 'All boost stats reset' : 'Boost peak reset'); return stat().then(function (o) { ST = o; onStat(o); }); },
      function () { toast('Couldn\u2019t reach the cluster', true); });
  }
  $('#bstSw').addEventListener('change', function () {
    var on = this.checked;
    setP('bIn', on ? +$('#bstPin').value || 1 : 0).then(function () { toast(on ? 'Boost input on. Tap Save.' : 'Boost input off. Tap Save.'); render(); bstRender(); pkDraw(); slowPoll(); });
  });
  $('#bstPin').addEventListener('change', function () { var v = +this.value; setP('bIn', v).then(function () { toast('Reading pin ' + (v === 1 ? 2 : 4) + '. Tap Save.'); render(); }); });
  ['#bstLo', '#bstHi', '#bstFs', '#bstPlo'].forEach(function (q) { $(q).addEventListener('input', function () { this.dataset.ed = 1; }); });

  // ---- Wideband (firmware 1.4.0: status v6 and the wideband input settings). Off by default; AFR with Miles on, lambda off.
  function wbFw() { return !!(ST && ST.v >= 6 && key('wIn')); }
  function wbOn() { return wbFw() && val('wIn') > 0; }
  function fmtW(afr) { return U().mi ? afr.toFixed(2) + ' AFR' : '\u03bb ' + (afr / 14.7).toFixed(2); }
  function wbRender() {
    if (!wbFw()) return;
    var on = val('wIn') > 0, u = U(), o = ST, lim = val('wLean'), lb = val('wLeanB');
    $('#wbSw').checked = on; $('#wbSet').style.display = on ? '' : 'none'; $('#wbOff').style.display = on ? 'none' : '';
    if (!on) return;
    if (d.activeElement !== $('#wbPin')) $('#wbPin').value = String(val('wIn'));
    $$('.wbU').forEach(function (e) { e.textContent = u.mi ? 'AFR' : 'lambda'; }); $('#wbBU').textContent = u.mi ? 'psi' : 'bar';
    $('#wbLean').placeholder = lim ? 'now ' + (u.mi ? (lim / 100).toFixed(1) : (lim / 1470).toFixed(2)) : '0 = off';
    $('#wbLeanB').placeholder = 'now ' + (u.mi ? (lb / 10).toFixed(1) : (lb / 10 * PSI_BAR).toFixed(2));
    var lbt = fmtB(Math.max(10, lb) / 10);
    $('#wbLeanN').textContent = !bstOn() ? 'Needs the boost input on: the warning only watches the mixture under boost.' :
      lim ? 'On: leaner than ' + fmtW(lim / 100) + ' for half a second while boost is above ' + lbt + ', the MFA jumps to the wideband page and flashes. Enter 0 to turn it off.' :
      'Off. Enter the leanest mixture you accept under boost, from your tune.';
    [['#wbLo', val('wLo')], ['#wbHi', val('wHi')], ['#wbAlo', (val('wAlo') / 100).toFixed(2)], ['#wbAhi', (val('wAhi') / 100).toFixed(2)]].forEach(function (x) {
      var e = $(x[0]); if (d.activeElement !== e && !e.dataset.ed) e.value = String(x[1]);
    });
    var k = o.wbk || [0, 0, 0], s = o.wbs, wv = ((o.wbmv || 0) / 1000).toFixed(2) + ' V', nosig = s === 3 && (o.wbmv || 0) + 60 < val('wLo'), off = s === 1 && !(o.rpm >= 300);
    $('#wbTiles').innerHTML = [['Mixture now', s === 2 && ok(o.wb) ? fmtW(o.wb) : off ? 'Engine off' : s === 1 ? 'Warming up' : '<span class="bad">' + (nosig ? 'No signal' : s === 3 ? 'Sensor error' : 'No reading') + '</span>'],
      ['Pin voltage', ((o.wbmv || 0) / 1000).toFixed(2) + ' V'],
      ['Leanest under boost', k[0] ? fmtW(k[0] / 100) + '<small>at ' + fmtB(k[1] / 10) + ', ' + fmtN(k[2]) + ' rpm</small>' : '\u2014'],
      ['Lean warnings', String(o.wbn || 0)]]
      .map(function (t) { return '<div class="tile"><small>' + t[0] + '</small><div class="v">' + t[1] + '</div></div>'; }).join('');
    $('#wbNote').innerHTML = off ? 'Engine off: the wideband is only read while the tach shows the engine running, because with the key on and the engine off a hot sensor reads open air. The pin is at ' + wv + ', so you can still check the wiring.' :
      s === 1 ? 'Warming up: the controller puts out under 0.5 V until its sensor is hot, usually within 30 seconds. The MFA shows dashes and nothing is counted yet. If it\u2019s still under that a minute after the engine starts, this says No signal.' :
      nosig ? 'No signal: the pin has been at ' + wv + ', under the calibrated range, for over a minute with the engine running. Nothing is connected, the controller has no power, or it has a fault. Check its wiring and fuse, and its status light.' :
      s === 3 ? 'Sensor error: the pin is at ' + wv + ', above the calibrated range (the controller puts out over 4.5 V for a sensor fault). Check the sensor and its plug.' :
      o.wbl ? '<b class="warn">Lean under boost now.</b>' : 'Updates about once a second while this card is on screen. Leanest counts above ' + lbt + ' of boost.';
  }
  function wbCmd() {
    cmd('wb_reset 0', 1).then(function () { toast('Leanest reading reset'); return stat().then(function (o) { ST = o; onStat(o); }); }, function () { toast('Couldn\u2019t reach the cluster', true); });
  }

  // ---- Outside temperature: which sensor, and calibration to a thermometer (the firmware's own NTC settings)
  var AMBS = [['mk2', 'MK1/MK2: 171 919 379 A', 500, 3600, 'The firmware default.'],
    ['mk3', 'MK3: 357 919 379 A', 3000, 3600, 'About 3,000 \u03a9 at 25 \u00b0C.'],
    ['mk4', 'MK4 and later: 1J0 919 379 A', 1200, 3600, 'About 1,200 \u03a9 at 25 \u00b0C.']];
  var AMB = { r: NaN, t: 0, busy: false };
  $('#ambSel').innerHTML = AMBS.map(function (a) { return '<option value="' + a[0] + '">' + a[1] + '</option>'; }).join('') + '<option value="cus">Custom (calibrated)</option>';
  function ambFw() { return !!(key('aB') && key('aR')); }
  // Remote firmware with status v7 reports the sensor's resistance and applies new settings at once
  function ambLive() { return !!(ST && ST.v >= 7); }
  function ambCalc(r, r25, b) { var x = Math.log(r / r25) / b + 1 / 298.15; return r > 0 && r25 > 0 && b > 0 && x > 0 ? 1 / x - 273.15 : NaN; }
  function fmtOhm(r) { return r >= 10000 ? (r / 1000).toFixed(1) + ' k\u03a9' : fmtN(Math.round(r)) + ' \u03a9'; }
  function ambP1() { try { var p = JSON.parse(store('dr_amb_p1') || 'null'); return p && p.r > 0 && p.k > 0 ? p : null; } catch (e) { return null; } }
  // The sensor's resistance now, in ohms (NaN when the input is open or shorted)
  function ambRes() {
    if (ambLive()) return stat().then(function (o) { ST = o; onStat(o); return o.ar > 0 ? o.ar : NaN; });
    return cmd('ntc_r 0', 1).then(function (r) {
      var m = /Ambient:\s*([-+\d.eE]+|nan|inf)/i.exec(r), v = m ? parseFloat(m[1]) : NaN;
      AMB.r = v > 0 && isFinite(v) ? v : NaN; AMB.t = Date.now(); return AMB.r;
    });
  }
  function ambRender() {
    if (!ambFw()) return;
    var u = U(), r25 = val('aR'), b = val('aB'), live = ambLive(), o = ST || {};
    if (!live && SP.vis.amb && !AMB.busy && Date.now() - AMB.t > 4000) {
      AMB.busy = true; ambRes().then(function () { AMB.busy = false; ambRender(); }, function () { AMB.busy = false; AMB.t = Date.now(); });
    }
    var r = live ? (o.ar > 0 ? o.ar : NaN) : AMB.r, lv = LV || {}, bad = fltOn(lv, 3), t = lv.amb;
    $('#ambU').textContent = u.f ? '\u00b0F' : '\u00b0C';
    $('#ambTiles').innerHTML = [['Cluster reads', bad ? '<span class="bad">No signal</span>' : ok(t) ? tmp(t, u) : '\u2014'],
      ['Sensor', r > 0 ? fmtOhm(r) : bad ? '<span class="bad">Open or shorted</span>' : '\u2014']]
      .map(function (x) { return '<div class="tile"><small>' + x[0] + '</small><div class="v">' + x[1] + '</div></div>'; }).join('');
    var cur = AMBS.filter(function (a) { return a[2] === r25 && a[3] === b; })[0], sel = $('#ambSel');
    sel.querySelector('option[value=cus]').disabled = !!cur;
    if (d.activeElement !== sel) sel.value = cur ? cur[0] : 'cus';
    var at = r > 0 ? ' At this reading: ' + AMBS.map(function (a) { var x = ambCalc(r, a[2], a[3]); return a[1].split(':')[0] + ' shows ' + (isNaN(x) ? '\u2014' : tmp(x, u)); }).join(', ') + '.' : '';
    $('#ambSelN').textContent = (cur ? cur[4] : 'Custom: ' + fmtN(r25) + ' \u03a9 at 25 \u00b0C, beta ' + b + '.') + at;
    var p1 = ambP1(), dd = u.f ? '18 \u00b0F' : '10 \u00b0C';
    $('#ambTwoN').textContent = p1 ? 'This phone kept your last reading: ' + tmp(p1.k - 273.15, u) + ' at ' + fmtOhm(p1.r) + '. A new one at least ' + dd + ' warmer or colder also sets the beta, which keeps the reading right across the seasons.' :
      'A second calibration at least ' + dd + ' warmer or colder, on another day, also sets the beta, which keeps the reading right across the seasons. This phone keeps the last one.';
    $('#ambNote').textContent = bad ? 'No signal from the outside temperature sensor: the wire is open or shorted, or nothing is connected. The MFA shows dashes.' :
      live ? 'Updates about once a second while this card is on screen. A change shows on the cluster right away; tap Save to keep it.' :
      'This firmware uses new values from the next key-on, after you tap Save.';
  }
  $('#ambSel').addEventListener('change', function () {
    var v = this.value, p = AMBS.filter(function (a) { return a[0] === v; })[0];
    if (!p) return ambRender();
    setP('aR', p[2]).then(function () { return setP('aB', p[3]); }).then(function () {
      $('#ambCalRes').textContent = ''; toast('Set for the ' + p[1].split(':')[0] + ' sensor. Tap Save.'); render(); ambRender();
    });
  });
  $('#wbSw').addEventListener('change', function () {
    var on = this.checked;
    setP('wIn', on ? +$('#wbPin').value || 1 : 0).then(function () { toast(on ? 'Wideband input on. Tap Save.' : 'Wideband input off. Tap Save.'); render(); wbRender(); pkDraw(); slowPoll(); });
  });
  $('#wbPin').addEventListener('change', function () { var v = +this.value; setP('wIn', v).then(function () { toast('Reading pin ' + (v === 1 ? 2 : 4) + '. Tap Save.'); render(); }); });
  ['#wbLo', '#wbHi', '#wbAlo', '#wbAhi'].forEach(function (q) { $(q).addEventListener('input', function () { this.dataset.ed = 1; }); });

  // ---- Trip computer
  function hm(sec) { var m = Math.floor(sec / 60); return Math.floor(m / 60) + ':' + pad(m % 60); }
  function tripDraw(o) {
    var u = U();
    $('#trips').innerHTML = o.trip.map(function (t, i) {
      var econ = o.map >= 0 && t[3] > 0 ? (u.mpg ? (235.215 / t[3]).toFixed(1) + ' mpg' : t[3].toFixed(1) + ' L/100') : null;
      return '<div class="trip' + (o.blk === i ? ' on' : '') + '"><b>Memory ' + (i + 1) + (o.blk === i ? ' · on' : '') + '</b>' +
        '<div><span>Distance</span>' + (t[0] / 3600).toFixed(1) + (u.mi ? ' mi' : ' km') + '</div>' +
        '<div><span>Avg speed</span>' + Math.round(t[1]) + (u.mi ? ' mph' : ' km/h') + '</div>' +
        '<div><span>Time</span>' + hm(t[2]) + '</div>' + (econ ? '<div><span>Economy</span>' + econ + '</div>' : '') + '</div>';
    }).join('');
  }

  // ---- Wiring check: lamps as the cluster shows them, switches as it reads them (inputs pull to ground)
  function lo(o, b) { return !(o.in & (1 << b)); }
  var WIRE = [['Left turn', function (o) { return !!(o.lamp & 1); }], ['Right turn', function (o) { return !!(o.lamp & 2); }],
    ['Hazards', function (o) { return lo(o, 15); }], ['High beam', function (o) { return lo(o, 11); }], ['Lights on', function (o) { return lo(o, 8); }],
    ['Front fog', function (o) { return lo(o, 10); }], ['Rear fog', function (o) { return lo(o, 9); }], ['Rear defrost', function (o) { return lo(o, 3); }],
    ['Brake warning', function (o) { return !!(o.lamp & 4); }], ['Check engine', function (o) { return o.celw != null ? !!o.celw : !!(o.lamp & 128); }],
    ['Oil 0.3 bar switch', function (o) { return (((o.in >> 1) & 1) ^ (val('inv03') === 1 ? 1 : 0)) === 0; }, 'Low pressure', 'OK'],
    ['Oil 1.8 bar switch', function (o) { return !!((o.in >> 2) & 1); }, 'Below 1.8 bar', 'Above 1.8 bar'],
    ['MFA mode button', function (o) { return lo(o, 5); }, 'Pressed', 'Released'], ['MFA memory button', function (o) { return lo(o, 6); }, 'Pressed', 'Released'],
    ['MFA reset button', function (o) { return lo(o, 7); }, 'Pressed', 'Released']];
  var WPREV = [];
  function wireDraw(o) {
    if (!$('#wires').children.length) $('#wires').innerHTML = WIRE.map(function (w, i) { return '<div class="wr" id="wr' + i + '"><span>' + w[0] + '</span><i></i></div>'; }).join('');
    WIRE.forEach(function (w, i) {
      var on = w[1](o), row = $('#wr' + i), pill = row.lastChild;
      pill.className = on ? (w[2] && w[0].indexOf('Oil') === 0 ? 'on al' : 'on') : ''; pill.textContent = on ? (w[2] || 'On') : (w[3] || 'Off');
      if (WPREV[i] !== undefined && WPREV[i] !== on) { row.classList.add('hit'); setTimeout(function () { row.classList.remove('hit'); }, 1200); }
      WPREV[i] = on;
    });
  }
  $('#wireSw').addEventListener('change', function () { wireOn = this.checked; $('#wires').style.display = wireOn ? '' : 'none'; WPREV = []; poll(); });

  // ---- Fuel log: real economy from full-to-full fill-ups
  function flLoad() { try { var a = JSON.parse(store('dr_fuel_log')); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function flStats(a) {
    var spans = [], last = null, fuel = 0;
    a.forEach(function (e) {
      if (last) fuel += e.q;
      if (e.f) { if (last && e.o > last.o && fuel > 0) spans.push({ e: e, dist: e.o - last.o, fuel: fuel }); last = e; fuel = 0; }
    });
    var td = 0, tf = 0; spans.forEach(function (x) { td += x.dist; tf += x.fuel; });
    return { spans: spans, dist: td, fuel: tf };
  }
  function econTx(dist, fuel) {
    var u = U();
    if (u.mi && u.gal) return (dist / fuel).toFixed(1) + ' mpg';
    if (!u.mi && !u.gal) return (fuel / dist * 100).toFixed(1) + ' L/100 km';
    return (dist / fuel).toFixed(1) + (u.mi ? ' mi' : ' km') + ' per ' + (u.gal ? 'gal' : 'L');
  }
  function flRender() {
    var u = U(), a = flLoad(), s2 = flStats(a);
    $('#flU').textContent = u.gal ? 'gal' : 'L';
    var tx = s2.spans.length ? 'Average <b class="warn">' + econTx(s2.dist, s2.fuel) + '</b> over ' + Math.round(s2.dist).toLocaleString() + (u.mi ? ' mi' : ' km') + '.' :
      a.length ? 'Log your next full fill-up to see real economy.' : 'Fill the tank to full, then log it here. The next full fill-up gives your first real number.';
    var fl = ST ? ST.fuel : null;
    if (s2.spans.length && fl > 0) {
      var have = u.gal ? fl / 3.785 : fl, per = s2.dist / s2.fuel;
      tx += ' Range left: about <b>' + Math.round(have * per).toLocaleString() + (u.mi ? ' mi' : ' km') + '</b>.';
    }
    $('#flRes').innerHTML = tx;
    var econOf = {}; s2.spans.forEach(function (x) { econOf[x.e.t] = econTx(x.dist, x.fuel); });
    $('#flList').innerHTML = a.slice(-5).reverse().map(function (e) {
      return '<div class="fl"><span>' + new Date(e.t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' · ' + e.q + (u.gal ? ' gal' : ' L') + (e.f ? '' : ' (partial)') +
        ' · ' + e.o.toLocaleString() + '</span><b>' + (econOf[e.t] || '') + '</b></div>';
    }).join('');
  }

  // ---- Economy estimate (needs a manifold pressure sensor on the cluster)
  function ecRender() {
    if (!key('cc')) return;
    var sensor = val('consum') === 1;
    $('#ecNote').textContent = sensor ? 'The cluster estimates economy from its manifold pressure sensor. Set your engine size, then calibrate against the fuel log.' :
      'No manifold pressure sensor is set up on the cluster, so the MFA economy reads zero. These settings take effect once one is fitted.';
    if (!$('#ccIn').value) $('#ccIn').placeholder = val('cc') + ' (now)';
    if (!$('#ecIn').value) $('#ecIn').placeholder = val('ecal') + ' (now)';
    var s2 = flStats(flLoad()), est = ST && ST.trip ? ST.trip[ST.blk][3] : 0;
    var can = sensor && s2.spans.length && est > 0;
    $('#ecMatch').style.display = can ? '' : 'none';
    $('#ecRes').textContent = 'Engine size ' + val('cc') + ' cc, calibration ' + val('ecal') + '%.' + (can ? ' Cluster says ' + (U().mpg ? (235.215 / est).toFixed(1) + ' mpg' : est.toFixed(1) + ' L/100 km') + '; the fuel log says ' + econTx(s2.dist, s2.fuel) + '.' : '');
  }

  // ---- Service reminders
  var SVDEF = function () { var mi = U().mi; return [['Oil change', mi ? 3000 : 5000], ['Air filter', mi ? 15000 : 25000], ['Spark plugs', mi ? 30000 : 50000], ['Timing belt', mi ? 60000 : 100000]].map(function (x) { return { n: x[0], every: x[1], last: null }; }); };
  function svLoad() { try { var a = JSON.parse(store('dr_service')); return Array.isArray(a) ? a : SVDEF(); } catch (e) { return SVDEF(); } }
  function svSave(a) { store('dr_service', JSON.stringify(a)); svRender(); }
  var ODO = null;
  function svRender() {
    var u = U(), a = svLoad(), un = u.mi ? ' mi' : ' km';
    $('#svList').innerHTML = a.map(function (x, i) {
      var st2 = x.last == null ? 'Not logged yet' : ODO == null ? 'Due at ' + (x.last + x.every).toLocaleString() + un :
        (x.last + x.every - ODO >= 0 ? 'Due in ' + (x.last + x.every - ODO).toLocaleString() + un : '<b class="warn">Overdue by ' + (ODO - x.last - x.every).toLocaleString() + un + '</b>');
      return '<div class="sv"><div class="row" style="min-height:30px;border:0"><span><b>' + x.n.replace(/[<>&]/g, '') + '</b><small>' + st2 + '</small></span><button data-a="svDel" data-i="' + i + '" aria-label="Remove ' + x.n.replace(/[<>&"]/g, '') + '" style="min-height:34px;width:auto;padding:0 12px">Remove</button></div>' +
        '<div class="g3"><div><label for="sve' + i + '">Every (' + un.trim() + ')</label><input id="sve' + i + '" data-i="' + i + '" data-f="every" type="number" inputmode="numeric" value="' + x.every + '"></div>' +
        '<div><label for="svl' + i + '">Last done at</label><input id="svl' + i + '" data-i="' + i + '" data-f="last" type="number" inputmode="numeric" value="' + (x.last == null ? '' : x.last) + '" placeholder="odometer"></div>' +
        '<button data-a="svDone" data-i="' + i + '" style="min-height:40px">Done now</button></div></div>';
    }).join('');
    $$('#svList input').forEach(function (inp) {
      inp.addEventListener('change', function () {
        var a2 = svLoad(), v = parseInt(this.value, 10), f = this.dataset.f, i = +this.dataset.i;
        if (f === 'every' && !(v > 0)) return svRender();
        a2[i][f] = isNaN(v) ? null : v; svSave(a2);
      });
    });
  }

  // ---- Beeper and light show
  function bzRender() {
    if (!key('buzz')) return;
    var on = val('buzz') === 0; $('#bzSw').checked = on;
    $('#bzRes').textContent = on ? (val('hotBeep') === 1 ? 'Beeps for low oil pressure and for overheating.' : 'Beeps for low oil pressure.') :
      val('hotBeep') === 1 ? 'The beeper is off, so the overheat beep won\u2019t sound either. Turn the warning beeper on.' : 'The beeper is off.';
  }
  $('#bzSw').addEventListener('change', function () {
    var on = this.checked; setP('buzz', on ? 0 : 1).then(function () { toast(on ? 'Beeper on. Tap Save.' : 'Beeper off. Tap Save.'); render(); });
  });
  function fxRender() {
    if (!key('fx')) return;
    $('#fxSel').value = String(Math.max(0, Math.min(FX.length - 1, val('fx') || 0)));
    $('#fxHue').value = val('fxHue') || 0; $('#fxVal').value = val('fxVal') || 30;
    var off = (val('fx') || 0) === 0; $('#fxHue').disabled = off; $('#fxVal').disabled = off;
  }
  $('#fxSel').addEventListener('change', function () { var v = +this.value; setP('fx', v).then(function () { toast(v ? FX[v] + ' while parked. Tap Save.' : 'Light show off. Tap Save.'); render(); }); });
  [['#fxHue', 'fxHue'], ['#fxVal', 'fxVal']].forEach(function (x) { $(x[0]).addEventListener('change', function () { setP(x[1], +this.value).then(function () { render(); }); }); });

  $$('[data-t]').forEach(function (i) {
    i.addEventListener('change', function () { var k = i.getAttribute('data-t'); setP(k, i.checked ? 1 : 0, k === 'auto' ? 13 : null).then(function () { toast('Updated'); if (k === 'miles') readOdo(); }); });
  });
  $('#br').addEventListener('input', function () { $('#brV').textContent = this.value; });
  $('#br').addEventListener('change', function () { var v = +this.value; setP('bright', v, 14).then(function () { toast('Brightness ' + v + (val('auto') === 1 ? ' (turn Automatic off to use it)' : '')); }); });
  function seqRaw(list) {
    return list.reduce(function (pr, kv) { return pr.then(function () { var p = key(kv[0]); return env.setParam(p.name, kv[1]).then(function () { p.value = kv[1]; }); }); }, Promise.resolve());
  }
  function setSeq(list) {
    return seqRaw(list).then(function () { return cmd('159 0', 1).catch(function () {}); })
      .then(function () { setDirty(true); render(); });
  }
  var revQ = Promise.resolve();
  function revRun(f) { revQ = revQ.then(f, f); return revQ; }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function revApply() {
    var lim = parseInt($('#revIn').value, 10);
    if (!(lim >= 3000 && lim <= 8000)) { $('#revIn').value = ''; render(); return toast('Enter a rev limiter between 3000 and 8000', true); }
    tzFollow(revLim(), lim); store('dr_rev_limit', lim);
    // In order: red zone 600 rpm before the limiter, then the flash 200 rpm before it
    var seg = Math.max(0, Math.min(31, 42 - tSeg(lim - 600))), wc = rpmFlash();
    return setSeq([['redSeg', seg], ['rpmThr', lim - 200], ['rpmHys', 200], ['rpmR', wc[0]], ['rpmG', wc[1]], ['rpmB', wc[2]], ['blinkMs', 250], ['rpmMode', 2]])
      .then(twoTach).then(function () { toast('Set for a ' + fmtN(lim) + ' rpm limiter. Tap Save.'); }, function () { toast('Couldn’t change the tach settings', true); render(); });
  }
  // The tach zones on the cluster, if the style on it has them
  function curTz() { var st = curStyle(); return st && tzOk(st.tz) ? st.tz : null; }
  // With tach zones the shift flash blinks the bar off and on, so it doesn't add a fourth colour
  function rpmFlash() { return curTz() ? WCOL.off : wColor('rpm'); }
  // Set up before 1.2.7: flash 400 rpm before the limiter and the red zone after it
  function revOld() {
    if (!(val('rpmMode') > 0)) return false;
    var t = val('rpmThr'), s = val('redSeg');
    return s === Math.max(0, Math.min(31, 44 - Math.floor((t + 400) * 49 / 8000))) && s !== Math.max(0, Math.min(31, 42 - tSeg(t - 400)));
  }
  function revGuess() { return revOld() ? val('rpmThr') + 400 : val('rpmThr') + 200; }
  // Tach zones left at the defaults move with the limiter; zones you picked yourself stay put
  function tzFollow(oldL, newL) {
    if (oldL === newL) return false;
    var a = JSON.stringify(tzDef(oldL)), moved = false;
    if (store('dr_theme') === MINE) {
      var st = myStyle(); if (st && tzOk(st.tz) && JSON.stringify(st.tz) === a) { st.tz = tzDef(newL); store('dr_style', JSON.stringify(st)); moved = true; }
    }
    if (SB && tzOk(SB.tz) && JSON.stringify(SB.tz) === a) SB.tz = tzDef(newL);
    return moved;
  }
  $('#revSw').addEventListener('change', function () {
    if (this.checked) return revRun(revApply);
    revRun(function () { return setSeq([['rpmMode', 0], ['redSeg', 8], ['blinkMs', 1000]]).then(twoTach); }).then(function () { toast('Back to the stock tach setup. Tap Save.'); }, function () { toast('Couldn’t change the tach settings', true); render(); });
  });
  $('#revIn').addEventListener('change', function () {
    var lim = parseInt(this.value, 10);
    setTimeout(function () {
      if ($('#revSw').checked) return revRun(revApply);
      // Off: still keep the limiter, so tach zones left at their defaults follow it
      if (lim >= 3000 && lim <= 8000 && lim !== revLim()) {
        var moved = tzFollow(revLim(), lim); store('dr_rev_limit', lim);
        if (moved) revRun(twoTach).then(function () { toast('Tach zones moved for a ' + fmtN(lim) + ' rpm limiter. Tap Save.'); render(); }, function () { toast('Couldn’t change the tach colours', true); });
        else render();
      }
    }, 300);
  });
  try { var rl = localStorage.getItem('dr_rev_limit'); if (rl) $('#revIn').value = rl; } catch (e) {}
  function blk(k) { return ['Mode', 'Thr', 'Hys', 'R', 'G', 'B'].map(function (f) { return k + f; }); }
  var TEMP = { u: function () { return U().f ? '°F' : '°C'; }, show: function (c) { return U().f ? Math.round(c * 9 / 5 + 32) : Math.round(c); },
    parse: function (x) { return U().f ? Math.round((x - 32) * 5 / 9) : Math.round(x); } };
  var AL = {
    cool: { lo: 80, hi: 130, def: function () { return 110; }, mode: 2, hys: 5, test: 0, cv: TEMP, w: 'above',
      on: 'Temp bar flashes above', name: 'Coolant warning', probe: '250 0', sensor: 'coolant' },
    oil: { lo: 100, hi: 150, def: function () { return 130; }, mode: 2, hys: 5, test: 0, cv: TEMP, w: 'above',
      on: 'Oil temp on the MFA flashes above', name: 'Oil temp warning', probe: '249 0', sensor: 'oil temp', mfa: 4 },
    fuel: { lo: 1, hi: 30, def: function () { return U().gal && val('lowG') > 0 ? Math.round(val('lowG') * 3.785) : val('lowL') > 0 ? val('lowL') : 10; }, mode: 1, hys: 2, test: 99, w: 'below',
      cv: { u: function () { return U().gal ? 'gal' : 'L'; }, show: function (l) { return U().gal ? +(l / 3.785).toFixed(1) : Math.round(l); }, parse: function (x) { return U().gal ? Math.round(x * 3.785) : Math.round(x); } },
      on: 'Fuel number changes colour below', name: 'Low fuel color' },
    spdw: { lo: 20, hi: 250, def: function () { return U().mi ? 80 : 130; }, mode: 2, hys: 3, test: null, w: 'above',
      cv: { u: function () { return U().mi ? 'mph' : 'km/h'; }, show: function (x) { return Math.round(x); }, parse: function (x) { return Math.round(x); } },
      on: 'Speed digits flash above', name: 'Speed warning' }
  };
  function alRender(k) {
    var a = AL[k], ok = blk(k).every(key), cd = $('#' + k + 'Card'); cd.style.display = ok ? '' : 'none'; if (!ok) return;
    var on = val(k + 'Mode') > 0, ci = $('#' + k + 'In'), un = a.cv.u();
    $('#' + k + 'Sw').checked = on; $('#' + k + 'U').textContent = un;
    if (ci.dataset.u !== un) { ci.value = ''; ci.dataset.u = un; }
    if (!ci.value) ci.value = a.cv.show(on ? val(k + 'Thr') : (+store('dr_' + k + '_warn') || a.def()));
    ci.placeholder = 'e.g. ' + a.cv.show(a.def());
    var x = parseFloat(ci.value), th = a.cv.show(on ? val(k + 'Thr') : (isNaN(x) ? a.def() : a.cv.parse(x))) + ' ' + un;
    $('#' + k + 'Res').innerHTML = on ? 'On. ' + a.on + ' <b class="warn">' + th + '</b>.' : 'Off. Turn this on to get it ' + a.w + ' ' + th + '.';
  }
  function alApply(k) {
    var a = AL[k], x = parseFloat($('#' + k + 'In').value), v = isNaN(x) ? NaN : a.cv.parse(x);
    if (!(v >= a.lo && v <= a.hi)) { $('#' + k + 'In').value = ''; render(); return toast('Pick ' + a.cv.show(a.lo) + '–' + a.cv.show(a.hi) + ' ' + a.cv.u(), true); }
    store('dr_' + k + '_warn', v);
    var wc = wColor(k);
    return setSeq([[k + 'Thr', v], [k + 'Hys', a.hys], [k + 'R', wc[0]], [k + 'G', wc[1]], [k + 'B', wc[2]], [k + 'Mode', wMode(k, a.mode)]])
      .then(function () { toast(a.name + ' set: ' + a.cv.show(v) + ' ' + a.cv.u() + '. Tap Save.'); }, function () { toast('Couldn’t change the ' + a.name.toLowerCase() + ' settings', true); render(); });
  }
  Object.keys(AL).forEach(function (k) {
    $('#' + k + 'Sw').addEventListener('change', function () {
      if (this.checked) return revRun(function () { return alApply(k); });
      revRun(function () { return setSeq([[k + 'Mode', 0]]); }).then(function () { toast(AL[k].name + ' off. Tap Save.'); }, function () { toast('Couldn’t change the setting', true); render(); });
    });
    $('#' + k + 'In').addEventListener('change', function () { setTimeout(function () { if ($('#' + k + 'Sw').checked) revRun(function () { return alApply(k); }); }, 300); });
  });
  function alTest(k) {
    var a = AL[k], ks = blk(k), was = ks.map(function (x) { return [x, val(x)]; }), wd = dirty, btn = $('[data-a=alTest][data-k=' + k + ']');
    if (a.mfa != null && key('mfaState')) was.push(['mfaState', val('mfaState')]);
    var probe = a.probe ? cmd(a.probe, 1).then(function (r) {
      var t = num(r);
      if (isNaN(t) || t < -40 || t > 150) { toast('No reading from the ' + a.sensor + ' sensor', true); return false; }
      if (t < 2) { toast('It’s below freezing. Let the engine warm a little, then test.', true); return false; }
      return true;
    }) : Promise.resolve(true);
    return probe.then(function (go) {
      if (!go) return;
      btn.disabled = true;
      var wc = wColor(k), t = [[k + 'R', wc[0]], [k + 'G', wc[1]], [k + 'B', wc[2]], [k + 'Thr', a.test], [k + 'Mode', 2]];
      if (a.mfa != null && key('mfaState')) t.push(['mfaState', a.mfa]);
      return seqRaw(t)
        .then(function () { toast(wc === WCOL.off ? 'Watch the cluster: it should blink off and on' : 'Watch the cluster: it should flash ' + wName(wc)); return wait(5000); })
        .then(function () { return seqRaw(was); }, function (e) { return seqRaw(was).then(function () { throw e; }); })
        .then(function () { setDirty(wd); render(); toast('Test done. Settings put back.'); }, function () { toast('Test didn’t finish. Check the switch above.', true); loadParams(); });
    }).then(function () { btn.disabled = false; }, function () { btn.disabled = false; });
  }

  // ---- Gear flash: learn speed/rpm ratios while driving
  var ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th'], GDEF = [1000, 2000, 3000, 4000, 5000, 10000], GK = ['g1', 'g2', 'g3', 'g4', 'g5', 'g6'];
  var GL = { on: false, s: [], t: 0, busy: false, found: null };
  function gOk() { return ['g1', 'g2', 'g3', 'g4', 'g5', 'gearInd', 'gearRef'].every(key); }
  function gCur() { return GK.map(function (k) { return key(k) ? val(k) : 0; }); }
  function gLearned() { var c = gCur(); return c[0] > 0 && c.some(function (v, i) { return v !== GDEF[i]; }); }
  function gUnit() { return U().mi ? 'mph' : 'km/h'; }
  function gList(r, raw) { return r.map(function (x, i) { return (raw ? '' : ORD[i] + ' ') + '<b>' + (x * 1000).toFixed(1) + '</b>'; }).join(raw ? ', ' : ' · ') + ' ' + gUnit() + ' per 1000 rpm'; }
  function gearRender() {
    var ok = gOk(); $('#gearCard').style.display = ok ? '' : 'none'; if (!ok) return;
    var on = val('gearInd') === 1; $('#gearSw').checked = on;
    var c = gCur().filter(function (v) { return v > 0; }).map(function (v) { return v / 100000; });
    $('#gearRes').innerHTML = (gLearned() ? 'Learned: ' + gList(c) + '.' : 'Not learned yet. Learn your gears below, then it turns on.') + (on ? ' <b class="warn">On.</b>' : gLearned() ? ' Off.' : '');
  }
  function gLoop() {
    if (!GL.on || GL.busy) return; GL.busy = true;
    cmd('245 0', 1).then(function (r) {
      var rpm = num(r);
      return cmd('246 0', 1).then(function (q) {
        var sp = num(q), good = rpm >= 1000 && rpm <= 7500 && sp >= 8;
        if (good) GL.s.push(sp / rpm);
        $('#gLive').innerHTML = 'Learning… <b>' + GL.s.length + '</b> readings. ' + (good ? 'Now ' + (sp / rpm * 1000).toFixed(1) + ' ' + gUnit() + ' per 1000 rpm.' : 'Waiting until you’re moving.');
      });
    }).catch(function () { $('#gLive').textContent = 'Lost the connection. Still trying…'; })
      .then(function () { GL.busy = false; if (GL.on) GL.t = setTimeout(gLoop, 250); });
  }
  function gFind(s, n) {
    var x = s.map(Math.log).sort(function (a, b) { return a - b; }), d = [], pk = [], out = [];
    if (x.length < n * 4) return [];
    for (var g = x[0] - 0.1; g <= x[x.length - 1] + 0.1; g += 0.01) {
      var sum = 0; for (var i = 0; i < x.length; i++) { var z = (x[i] - g) / 0.03; if (z * z < 16) sum += Math.exp(-z * z / 2); }
      d.push([g, sum]);
    }
    for (i = 1; i < d.length - 1; i++) if (d[i][1] > d[i - 1][1] && d[i][1] >= d[i + 1][1] && d[i][1] >= 4) pk.push(d[i]);
    pk.sort(function (a, b) { return b[1] - a[1]; });
    pk.forEach(function (p) { if (out.length < n && out.every(function (o) { return Math.abs(o - p[0]) >= 0.12; })) out.push(p[0]); });
    return out.sort(function (a, b) { return a - b; }).map(function (c) {
      var m = x.filter(function (v) { return Math.abs(v - c) <= 0.05; }); return Math.exp(m[Math.floor(m.length / 2)]);
    });
  }
  function gStop() {
    GL.on = false; clearTimeout(GL.t); $('#gLearnB').textContent = 'Keep learning'; $('#gLive').innerHTML = 'Stopped with <b>' + GL.s.length + '</b> readings.';
    var n = Math.max(3, Math.min(6, parseInt($('#gearN').value, 10) || 5)), r = gFind(GL.s, n), full = r.length === n;
    GL.found = full ? r : null;
    $('#gFound').style.display = ''; $('#gUseB').disabled = !full;
    $('#gFoundTx').innerHTML = full ? 'Found all ' + n + ' gears: ' + gList(r) + '. Look right? Tap Use these.'
      : 'Found ' + r.length + ' of ' + n + ' gears' + (r.length ? ' (' + gList(r, 1) + ')' : '') + '. Tap Keep learning and hold each gear steady a little longer.';
  }
  function gUse() {
    if (!GL.found) return;
    var r = GL.found, list = GK.filter(key).map(function (k, i) { return [k, i < r.length ? Math.round(r[i] * 100000) : 0]; });
    revRun(function () {
      return seqRaw(list.concat([['gearRef', 1], ['gearInd', 1]])).then(function () {
        GL.s = []; GL.found = null; $('#gFound').style.display = 'none'; $('#gLive').style.display = 'none'; $('#gLearnB').textContent = 'Start learning';
        setDirty(true); render(); toast('Gears saved. Tap Save, then turn the key off and on.');
        $('#gearRes').innerHTML += ' <b class="warn">Tap Save, then turn the key off and on once.</b>';
      }, function () { toast('Couldn’t change the gear settings', true); loadParams(); });
    });
  }
  $('#gearSw').addEventListener('change', function () {
    var sw = this;
    if (sw.checked && !gLearned()) { sw.checked = false; return toast('Learn your gears first', true); }
    revRun(function () { return seqRaw(sw.checked ? [['gearRef', 1], ['gearInd', 1]] : [['gearInd', 0]]); })
      .then(function () { setDirty(true); render(); toast('Gear flash ' + (sw.checked ? 'on' : 'off') + '. Tap Save.'); }, function () { toast('Couldn’t change the setting', true); render(); });
  });
  function back() { return key('backR') && key('backG') && key('backB') ? [val('backR'), val('backG'), val('backB')] : null; }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function base() {
    var s = store('dr_top_base'); if (s) { var a = s.split(',').map(Number); if (a.length === 3 && a[0] + a[1] + a[2] > 0) return a; }
    var m = [val('mainR'), val('mainG'), val('mainB')]; return m[0] + m[1] + m[2] > 0 ? m : [180, 240, 6];
  }
  function setTop(rgb, msg) {
    return cmd('set_c_back ' + rgb.join(' ')).then(function (r) {
      if (!/Success/.test(r)) throw new Error('nope');
      ['backR', 'backG', 'backB'].forEach(function (k, i) { key(k).value = rgb[i]; });
      setDirty(true); render(); toast(msg);
    }).catch(function () { toast('Couldn’t change the light strip', true); render(); });
  }
  function scaled() { var lv = +$('#topLv').value / 100; return base().map(function (c) { return Math.round(c * lv); }); }
  $('#topSw').addEventListener('change', function () {
    if (this.checked) setTop(scaled(), 'Light strip on');
    else { var bk = back(); if (bk && bk[0] + bk[1] + bk[2] > 0 && +$('#topLv').value === 100) store('dr_top_base', bk.join(',')); setTop([0, 0, 0], 'Light strip off'); }
  });
  $('#topLv').addEventListener('input', function () { $('#topV').textContent = this.value + '%'; });
  $('#topLv').addEventListener('change', function () { if ($('#topSw').checked) setTop(scaled(), 'Strip at ' + this.value + '%'); else toast('Turn the strip on to use this'); });

  function drawList() {
    var q = ($('#q').value || '').toLowerCase();
    $('#plist').innerHTML = LIST.filter(function (p) { return p.name && p.name !== 'N/a' && (!q || (p.name + ' ' + p.info).toLowerCase().indexOf(q) >= 0); }).map(function (p, i) {
      var isB = /bool/.test(p.type) || (!/float/.test(p.type) && Number(p.min) === 0 && Number(p.max) === 1), id = LIST.indexOf(p);
      var ctl = isB ? '<label class="sw"><input type="checkbox" data-pi="' + id + '"' + (Number(p.value) === 1 ? ' checked' : '') + '><span></span></label>'
        : '<input type="number" inputmode="decimal" step="any" data-pv="' + id + '" value="' + esc(p.value) + '"><button data-ps="' + id + '">Set</button>';
      return '<div class="prm"><b>' + esc(p.name) + '</b><small>' + esc(p.info || '') + (isB ? '' : rng(p)) + '</small><div class="ln">' + ctl + '</div></div>';
    }).join('') || '<p class="mut">No matches.</p>';
  }
  function rng(p) { var a = Number(p.min), b = Number(p.max); return b > a ? ' · ' + +a.toFixed(4) + '–' + +b.toFixed(4) : ''; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  $('#allD').addEventListener('toggle', function () { if (this.open) drawList(); });
  $('#q').addEventListener('input', drawList);
  $('#plist').addEventListener('change', function (e) {
    var i = e.target.getAttribute('data-pi'); if (i == null) return; var p = LIST[i], v = e.target.checked ? 1 : 0;
    env.setParam(p.name, v).then(function () { p.value = v; setDirty(true); render(); toast(p.name + ': ' + (v ? 'on' : 'off')); }, function () { e.target.checked = !v; toast('Couldn’t change ' + p.name, true); });
  });
  $('#plist').addEventListener('click', function (e) {
    var i = e.target.getAttribute('data-ps'); if (i == null) return; var p = LIST[i], inp = $('[data-pv="' + i + '"]'), v = parseFloat(inp.value);
    var a = Number(p.min), b = Number(p.max);
    if (isNaN(v)) return toast('Enter a number', true);
    if (b > a && (v < a || v > b)) return toast('Allowed range ' + +a.toFixed(4) + '–' + +b.toFixed(4), true);
    env.setParam(p.name, v).then(function () { p.value = v; setDirty(true); render(); toast(p.name + ' set to ' + v); }, function () { toast('Couldn’t change ' + p.name, true); });
  });

  var BK = 'digifiz-remote-backup', APPK = ['dr_rev_limit', 'dr_cool_warn', 'dr_oil_warn', 'dr_fuel_warn', 'dr_spdw_warn', 'dr_top_base', 'dr_theme', 'dr_style', 'dr_warn_style', 'dr_fuel_log', 'dr_service', 'dr_clock_auto', 'dr_live_rate'], SKIP = /^(mfa function state|mfa block ind\.|test mode|n\/a)$/i, RS = null, BKD = false, FW = null, FWF = null, FWU = '';
  function ymd() { var n = new Date(); return n.getFullYear() + '-' + pad(n.getMonth() + 1) + '-' + pad(n.getDate()); }
  function odoNow() { return cmd('139 0', 1).then(function (r) { var o = num(r); return isNaN(o) ? null : Math.floor(o / 3600); }, function () { return null; }); }
  function saveFile(name, txt) { // txt: a string, or an array of strings for big files
    var parts = Array.isArray(txt) ? txt : [txt];
    if (env.download) return env.download(name, parts.join(''));
    var u = URL.createObjectURL(new Blob(parts, { type: 'application/octet-stream' })), a = d.createElement('a');
    a.href = u; a.download = name; d.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(u); a.remove(); }, 5000);
  }
  function bkDate(b) { var t = new Date(b.created); return isNaN(t) ? 'an unknown date' : t.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) + ' ' + pad(t.getHours()) + ':' + pad(t.getMinutes()); }
  function bkShow() { var b = parseBk(store('dr_backup')); $('#rsLastB').style.display = b ? '' : 'none'; if (b) $('#rsLastB').textContent = 'Restore backup from ' + bkDate(b).split(' ').slice(0, 2).join(' ').replace(/,$/, ''); }
  function backup() {
    var bt = $('[data-a=bk]'); bt.disabled = true; $('#bkRes').textContent = 'Reading settings…';
    return env.params().then(function (j) {
      var list = (j && j.params) || []; if (!list.length) throw new Error('empty');
      return odoNow().then(function (odo) {
        var s = {}, app = {}, n = 0;
        list.forEach(function (p) { if (p.name && !SKIP.test(p.name)) { s[p.name] = Number(p.value); n++; } });
        APPK.forEach(function (k) { var v = store(k); if (v) app[k] = v; });
        var unit = s['Miles option'] === 1 ? 'mi' : 'km';
        var b = { kind: BK, version: 1, created: new Date().toISOString(), odometer: odo, odometerUnit: unit, settings: s, app: app };
        var txt = JSON.stringify(b, null, 1), name = 'digifiz-backup-' + ymd() + '.json';
        store('dr_backup', txt); saveFile(name, txt); bkShow();
        $('#bkRes').innerHTML = 'Saved <b>' + n + '</b> settings' + (odo != null ? ' and the odometer (' + odo.toLocaleString() + ' ' + unit + ')' : '') +
          ' to <b>' + name + '</b> in Files › Downloads. A copy also stays in Safari on this phone.';
        toast('Backup saved'); BKD = true; return true;
      });
    }).catch(function () { $('#bkRes').textContent = 'Couldn’t read the settings. Check the connection and try again.'; toast('Backup failed', true); return false; })
      .then(function (ok) { bt.disabled = false; return ok; });
  }
  function parseBk(t) { try { var b = JSON.parse(t); return b && b.kind === BK && b.settings && typeof b.settings === 'object' ? b : null; } catch (e) { return null; } }
  function same(a, b) { return Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)); }
  function rsPrep(txt) {
    var b = parseBk(txt); if (!b) return toast('That isn’t a Digifiz Remote backup', true);
    $('#rsSum').textContent = 'Comparing with the cluster…'; $('#rsBox').style.display = '';
    env.params().then(function (j) {
      var list = (j && j.params) || [], by = {}, ch = [], skip = 0;
      list.forEach(function (p) { by[p.name] = p; });
      Object.keys(b.settings).forEach(function (n) {
        if (!n || SKIP.test(n)) return;
        var p = by[n], v = Number(b.settings[n]), lo = p && Number(p.min), hi = p && Number(p.max);
        if (!p || isNaN(v) || (hi > lo && (v < lo || v > hi))) { skip++; return; }
        if (!same(Number(p.value), v)) ch.push({ p: p, v: v });
      });
      return odoNow().then(function (cur) {
        var odo = b.odometer != null && cur != null && cur !== b.odometer ? b.odometer : null;
        RS = { b: b, ch: ch, odo: odo };
        $('#rsSum').innerHTML = 'Backup from <b>' + bkDate(b) + '</b>: ' + (ch.length ? '<b class="warn">' + ch.length + '</b> setting' + (ch.length > 1 ? 's differ' : ' differs') + ' from the cluster.' : 'all settings already match the cluster.') +
          (skip ? ' ' + skip + ' don’t apply to this firmware and will be skipped.' : '');
        $('#rsList').innerHTML = ch.map(function (c) { return '<div>' + esc(c.p.name) + ': ' + esc(+Number(c.p.value).toFixed(4)) + ' → <b>' + esc(+c.v.toFixed(4)) + '</b></div>'; }).join('') || '<div>Nothing to change.</div>';
        $('#rsList').parentNode.style.display = ch.length ? '' : 'none';
        $('#rsOdo').innerHTML = odo != null ? '<div class="row"><span>Also set odometer to ' + odo.toLocaleString() + ' ' + (b.odometerUnit || '') + '<small>Cluster shows ' + cur.toLocaleString() + ' now</small></span><label class="sw"><input type="checkbox" id="rsOdoSw"><span></span></label></div>' : '';
        $('#rsGo').disabled = !ch.length && odo == null;
        $('#rsGo').textContent = ch.length ? 'Restore ' + ch.length + ' setting' + (ch.length > 1 ? 's' : '') : 'Restore';
      });
    }).catch(function () { $('#rsSum').textContent = 'Couldn’t read the cluster’s settings. Check the connection and try again.'; $('#rsGo').disabled = true; });
  }
  function rsGo() {
    if (!RS) return;
    var r = RS, odoOn = $('#rsOdoSw') && $('#rsOdoSw').checked, bad = [], i = 0, g = $('#rsGo');
    if (!r.ch.length && !odoOn) return toast('Turn on the odometer switch, or Cancel', true);
    g.disabled = true;
    revRun(function () {
      return r.ch.reduce(function (pr, c) {
        return pr.then(function () { g.textContent = 'Restoring ' + (++i) + ' of ' + r.ch.length + '…'; return env.setParam(c.p.name, c.v).catch(function () { bad.push(c.p.name); }); });
      }, Promise.resolve()).then(function () { return odoOn ? cmd('11 ' + r.odo, 1).catch(function () { bad.push('Odometer'); }) : 0; })
        .then(function () { return cmd('159 0', 1).catch(function () {}); });
    }).then(function () {
      Object.keys(r.b.app || {}).forEach(function (k) { if (APPK.indexOf(k) >= 0) store(k, r.b.app[k]); });
      var key2 = r.ch.some(function (c) { return /reboot/i.test(c.p.info) || /gear coefficient|speed source/i.test(c.p.name); });
      RS = null; $('#rsBox').style.display = 'none'; setDirty(true);
      $('#revIn').value = store('dr_rev_limit') || ''; Object.keys(AL).forEach(function (k) { $('#' + k + 'In').value = ''; });
      $('#bkRes').innerHTML = 'Restored ' + (r.ch.length - bad.length) + ' setting' + (r.ch.length - bad.length === 1 ? '' : 's') + (odoOn && bad.indexOf('Odometer') < 0 ? ' and the odometer' : '') + '. <b class="warn">Tap Save to cluster.</b>' +
        (key2 ? ' Then turn the key off and on once.' : '') + (bad.length ? ' Couldn’t change: ' + esc(bad.join(', ')) + '.' : '');
      toast(bad.length ? 'Restored with ' + bad.length + ' problem' + (bad.length > 1 ? 's' : '') : 'Restored. Tap Save.', bad.length > 0);
      return loadParams().then(readOdo);
    });
  }
  $('#rsFile').addEventListener('change', function () {
    var f = this.files && this.files[0], inp = this; if (!f) return;
    var fr = new FileReader(); fr.onload = function () { rsPrep(String(fr.result)); inp.value = ''; }; fr.onerror = function () { toast('Couldn’t open that file', true); }; fr.readAsText(f);
  });
  bkShow();

  // ---- Colour themes
  function newRender() {
    var v12 = !!ST;
    fastShow(); $('#pkCard').style.display = v12 ? '' : 'none'; $('#tripCard').style.display = v12 ? '' : 'none'; $('#wireCard').style.display = v12 ? '' : 'none';
    $('#dispB').style.display = key('testMode') ? '' : 'none';
    $('#fxCard').style.display = v12 && key('fx') ? '' : 'none';
    $('#bzCard').style.display = key('buzz') ? '' : 'none';
    var bt = !!(ST && ST.v >= 2); $('#bzTest').style.display = bt ? '' : 'none'; $('#bzTestN').style.display = bt ? '' : 'none';
    $('#ecCard').style.display = key('cc') ? '' : 'none';
    $('#bstCard').style.display = bstFw() ? '' : 'none';
    $('#wbCard').style.display = wbFw() ? '' : 'none';
    $('#ambCard').style.display = ambFw() ? '' : 'none';
    $('#celCard').style.display = celFw() ? '' : 'none';
    try { $('#clkAuto').checked = store('dr_clock_auto') !== '0'; } catch (e) {}
    if (!PK) pkDraw();
    bzRender(); fxRender(); flRender(); ecRender(); svRender(); bstRender(); wbRender(); ambRender(); celRender();
  }
  function themeIdx() {
    if (val('custom') === 1) return store('dr_theme') === TWO.name ? 'two' : store('dr_theme') === MINE && myStyle() ? 'mine' : 'own';
    var m = [val('mainR'), val('mainG'), val('mainB')];
    for (var i = 0; i < THEMES.length; i++) if (THEMES[i][1].every(function (c, j) { return c === m[j]; })) return i;
    return -1;
  }
  function themeRender() {
    if (!key('mainR')) return;
    var i = themeIdx(), tbl = key('custom') && env.setColorScheme;
    $$('[data-a=theme]').forEach(function (b) { b.classList.toggle('sel', b.dataset.i === String(i)); });
    $('#twoB').style.display = tbl ? '' : 'none'; $('#sbCard').style.display = tbl ? '' : 'none';
    wRender(); face($('#thFace'), nowStyle(), 'now'); if (liveOn) face($('#lvFace'), nowStyle(), 'live'); sbRender();
    $('#thmRes').innerHTML = i === 'two' ? 'Current: <b>' + TWO.name + '</b>' : i === 'mine' ? 'Current: <b>' + MINE + '</b> (style builder)' :
      i === 'own' ? 'Current: segment colours set on the original page' :
      i >= 0 ? 'Current: <b>' + THEMES[i][0] + '</b>' : 'Current: custom colour (' + [val('mainR'), val('mainG'), val('mainB')].join(', ') + ')';
  }
  // The cluster's default colour table, with each range given its own colour. Rows: last segment + 1, type, source, r, g, b.
  // Source 0 = this colour, 3 = the light strip's colour. The coolant bar (segments 1-14) always takes three rows, one per
  // zone (the same colour when zones are off), and the tach always takes three rows (17-19: green, yellow, red, or the
  // tach colour twice and the red zone), so every later row keeps its place. TBLV marks clusters that have this 31-row table.
  var TBLV = '31';
  function dim(c) { return c.map(function (x) { return Math.round(x * 0.36); }); }
  function coolRows(st) {
    var z = st.zones;
    if (zOk(z)) return [[z.y, 5, 0, ZG], [z.r, 5, 0, ZY], [15, 5, 0, ZR]];
    return [[5, 5, 0, st.cool], [10, 5, 0, st.cool], [15, 5, 0, st.cool]];
  }
  // Tach segment n is LED 27 + n. Without zones the red zone starts where the redline-segments setting puts it.
  function tachRows(st) {
    var t = st.tz, rs = val('redSeg');
    if (tzOk(t)) return [[27 + t.y, 3, 0, ZG], [27 + t.r, 3, 0, ZY], [77, 4, 0, ZR]];
    rs = rs == null ? 8 : rs;
    return [[68 - rs, 3, 0, st.tach], [69 - rs, 3, 0, st.tach], [77, 4, 0, [120, 8, 2]]];
  }
  function styleTable(st) {
    var L = dim(st.label);
    return [[1, 10, 0, L]].concat(coolRows(st), [[16, 10, 0, st.logo], [17, 22, 0, [2, 240, 2]], [18, 23, 0, [2, 240, 2]], [19, 21, 0, [240, 2, 2]],
      [20, 20, 0, [240, 2, 2]], [21, 19, 0, [240, 2, 2]], [22, 18, 0, [2, 240, 2]], [23, 17, 0, [2, 240, 2]], [24, 16, 0, [2, 2, 120]],
      [25, 15, 0, [60, 80, 2]], [26, 14, 0, [60, 80, 2]], [27, 13, 0, [2, 240, 2]], [28, 12, 0, [2, 80, 2]]], tachRows(st), [
      [95, 9, 0, L], [137, 8, 0, st.clock], [138, 10, 0, L], [168, 2, 0, st.clock], [175, 24, 0, st.label], [206, 25, 0, st.mfa],
      [221, 6, 0, st.fuel], [227, 7, 0, [80, 2, 2]], [269, 1, 0, st.speed], [270, 10, 0, L], [302, 26, 3, [60, 80, 2]]])
      .map(function (r, i) { return { i: i, end_segment: r[0], type: r[1], basecolor_enabled: r[2], r: r[3][0], g: r[3][1], b: r[3][2] }; });
  }
  function okStyle(st) { return !!st && (!st.zones || zOk(st.zones)) && (!st.tz || tzOk(st.tz)) && PARTS.every(function (pt) { var c = st[pt[0]]; return c && c.length === 3 && c.every(function (x) { return x >= 0 && x <= 255; }); }); }
  function myStyle() { try { var st = JSON.parse(store('dr_style')); return okStyle(st) ? st : null; } catch (e) { return null; } }
  // The style on the cluster now, if a per-part one is on
  function curStyle() {
    if (val('custom') !== 1) return null;
    return store('dr_theme') === TWO.name ? TWO.st : store('dr_theme') === MINE ? myStyle() : null;
  }
  function twoOn() { return !!curStyle(); }
  // A readout's own colour, from the style if one is on
  function shade(k) { var st = curStyle(); return st ? st[{ rpm: 'tach', cool: 'cool', oil: 'mfa', fuel: 'fuel' }[k] || 'speed'] : [val('mainR'), val('mainG'), val('mainB')]; }
  function reddish(c) { return c[0] >= 150 && c[1] < 100 && c[2] < 100; }
  function wStyle() { var w = store('dr_warn_style'); return WCOL[w] ? w : 'auto'; }
  function wColor(k) { var w = wStyle(); return w === 'auto' ? (reddish(shade(k)) ? WCOL.yellow : WCOL.red) : WCOL[w]; }
  // Flash off only makes sense as a flash, so a steady warning (low fuel) flashes then
  function wMode(k, mode) { return wStyle() === 'off' ? 2 : mode; }
  function wName(c) { return c === WCOL.yellow ? 'yellow' : c === WCOL.white ? 'white' : c === WCOL.off ? 'off' : 'red'; }
  // Recolours every warning that is on, so it still shows after a theme or style change
  function wRefresh() {
    var list = [];
    Object.keys(AL).forEach(function (k) {
      if (!blk(k).every(key) || !(val(k + 'Mode') > 0)) return;
      var c = wColor(k); list.push([k + 'R', c[0]], [k + 'G', c[1]], [k + 'B', c[2]], [k + 'Mode', wMode(k, AL[k].mode)]);
    });
    if (key('rpmMode') && val('rpmMode') > 0) { var c = rpmFlash(); list.push(['rpmR', c[0]], ['rpmG', c[1]], ['rpmB', c[2]]); }
    return list.length ? setSeq(list) : Promise.resolve();
  }
  function wRender() {
    if (!$('#wcSel')) return;
    var on = Object.keys(AL).some(function (k) { return blk(k).every(key); }); $('#wcSel').style.display = on ? '' : 'none';
    $('#wcSel').previousSibling.style.display = on ? '' : 'none'; $('#wcRes').style.display = on ? '' : 'none';
    $('#wcSel').value = wStyle();
    var f = { cool: 'temp bar', oil: 'oil temp', fuel: 'fuel', rpm: 'tach', spdw: 'speed' }, parts = Object.keys(f).map(function (k) {
      var c = k === 'rpm' ? rpmFlash() : wColor(k); return f[k] + (c === WCOL.off ? ' blinks off' : ' turns ' + wName(c)); });
    $('#wcRes').textContent = 'With this theme: ' + parts.join(', ') + '.';
  }
  // The firmware moves the red zone only in its default table, so the tach row is sent again after a red-zone change
  function sendTable(rows) { return rows.reduce(function (p, r) { return p.then(function () { return env.setColorScheme(r); }); }, Promise.resolve()).then(function () { store('dr_tbl', TBLV); }); }
  function twoTach() {
    var st = curStyle(); if (!st) return Promise.resolve();
    var rows = styleTable(st);
    if (store('dr_tbl') !== TBLV) return sendTable(rows);
    return sendTable(rows.slice(17, 20));
  }
  function applyStyle(st, name) {
    if (themeIdx() === 'own' && !confirm('This replaces the segment colours set on the original page. Continue?')) return render();
    var bk = back(), stripOn = bk && bk[0] + bk[1] + bk[2] > 0, rows = styleTable(st), n = 0;
    return revRun(function () {
      return rows.reduce(function (p, r) { return p.then(function () { toast('Setting colours ' + (++n) + ' of ' + rows.length + '…'); return env.setColorScheme(r); }); }, Promise.resolve())
        .then(function () { store('dr_tbl', TBLV); })
        // The main colour follows the speed, for anything the table leaves to it
        .then(function () { return setSeq([['mainR', st.speed[0]], ['mainG', st.speed[1]], ['mainB', st.speed[2]], ['custom', 1]]); })
        .then(function () {
          if (name === MINE) store('dr_style', JSON.stringify(st)); SB = null; SBD = false; // the builder follows the new theme
          store('dr_theme', name); if (st.tach.some(function (x) { return x > 0; })) store('dr_top_base', st.tach.join(','));
          return wRefresh();
        }).then(function () {
          if (stripOn) return setTop(scaled(), name + ' applied. Tap Save.');
          render(); toast(name + ' applied. Tap Save.');
        }, function () { toast('Couldn’t change the colours. Nothing is saved until you tap Save.', true); render(); });
    });
  }
  function applyTwo() { return applyStyle(TWO.st, TWO.name); }

  // ---- Style builder
  var SB = null;
  // The builder follows the cluster's theme until you change something in it (SBD)
  var SBD = false;
  function sbStart() { return JSON.parse(JSON.stringify(nowStyle())); }
  function hex(c) { return '#' + c.map(function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function rgb(c) { return 'rgb(' + c.join(',') + ')'; }
  // Screen stand-in for an LED colour: off parts show as a faint outline
  function lit(c, f) { var k = f || 1; return c[0] + c[1] + c[2] > 0 ? 'rgb(' + c.map(function (x) { return Math.round(x * k); }).join(',') + ')' : '#151718'; }
  // ---- The cluster face, traced from photos of a Digifiz Next. The 49 tach segments stand on a scale line that climbs
  // steeply, bends and runs nearly flat past 5000 rpm; every 1000 rpm takes the same width. Colours come from the same
  // table the cluster gets, so zones and the red zone show where the cluster puts them.
  var TC = [0, .235, .47, .66, .84, .95, .985, .995, 1], S7 = [[.14, 0, .72, .11], [.86, .07, .14, .4], [.86, .53, .14, .4], [.14, .89, .72, .11], [0, .53, .14, .4], [0, .07, .14, .4], [.14, .445, .72, .11]],
    D7 = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111], PV = { rpm: 3000, t: 90, ph: 0, on: 0, bt: 0, ovT: 0, ovTm: 0 }, PVF = {},
    LV = { rpm: 0, rd: 0, t: -999, a: 0, has: false };
  function tcv(u) {
    u = Math.max(0, Math.min(1, u)); var s = u * 8, i = Math.min(7, Math.floor(s)), t = s - i, a = i ? TC[i - 1] : -TC[1], b = TC[i], c = TC[i + 1], e = i < 7 ? TC[i + 2] : 1;
    return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t * t + (3 * b - a - 3 * c + e) * t * t * t);
  }
  function tly(x) { return 303 - 146 * tcv((x - 323) / 513); }
  function r1(x) { return Math.round(x * 10) / 10; }
  function rowAt(rows, led) { var s = 0; for (var i = 0; i < rows.length; i++) { if (led >= s && led < rows[i].end_segment) return [rows[i].r, rows[i].g, rows[i].b]; s = rows[i].end_segment; } return [0, 0, 0]; }
  function d7(o, x, y, w, h, p, s, c, tag) {
    for (var i = 0; i < s.length; i++) {
      var m = d7m(s[i]);
      S7.forEach(function (q, k) { o.push('<rect class="d' + tag + '" x="' + r1(x + i * p + q[0] * w) + '" y="' + r1(y + q[1] * h) + '" width="' + r1(q[2] * w) + '" height="' + r1(q[3] * h) + '" fill="' + (m >> k & 1 ? lit(c) : '#141618') + '"/>'); });
    }
  }
  function d7m(ch) { return ch === '-' ? 64 : ch === 'b' ? 124 : ch === 'L' ? 56 : ch >= '0' && ch <= '9' ? D7[+ch] : 0; }
  function fl(e, c) { if (e._f !== c) { e._f = c; e.setAttribute('fill', c); } }
  // A digit field on a face: s holds one character per digit position
  function setD(f, tag, s, col) { var e = f.dg[tag], c = col || lit(f.dc[tag]); for (var i = 0; i < s.length; i++) for (var k = 0, m = d7m(s[i]); k < 7; k++) fl(e[i * 7 + k], m >> k & 1 ? c : '#141618'); }
  // What the cluster shows now: its style, or its single colour on every part
  function nowStyle() {
    var st = curStyle(); if (st) return st;
    var m = [val('mainR'), val('mainG'), val('mainB')]; if (!(m[0] + m[1] + m[2] > 0)) m = PAL[0][1];
    var o = {}; PARTS.forEach(function (pt) { o[pt[0]] = m.slice(); }); return o;
  }
  // Lamps left to right are LEDs 27 down to 16; LB is each one's bit in the live lamp states
  var LX = [307, 370, 433, 497, 557, 613, 753, 807, 863, 917, 970, 1020], LB = [4096, 32, 16, 64, 2048, 1, 2, 4, 8, 1024, 256, 512];
  function face(svg, st, k) {
    var u = U(), key = JSON.stringify([st, u, ODO, val('redSeg')]); if (PVF[k] && PVF[k].key === key && PVF[k].svg === svg) return pvUpdate();
    var rows = styleTable(st), o = [], lb = lit(st.label, .8), i, n, x, y, m;
    o.push('<rect x="278" y="108" width="780" height="345" rx="18" fill="#0a0c0d"/><circle cx="303" cy="180" r="20" fill="none" stroke="#2a2e30" stroke-width="3"/>',
      '<rect class="plg" x="950" y="146" width="40" height="16" rx="4" fill="' + lit(st.logo) + '"/>');
    for (n = 0; n < 49; n++) { x = 324 + n * 513 / 49; var p = tly(x) - 4, q = tly(x + 7.75) - 4; o.push('<polygon class="pb" points="' + [x, p, x + 7.75, q, x + 7.75, q - 26, x, p - 26].map(r1).join(' ') + '"/>'); }
    for (y = '', x = 323; x <= 836; x += 6) y += (x > 323 ? 'L' : 'M') + x + ' ' + r1(tly(x) + 2);
    o.push('<path d="' + y + '" fill="none" stroke="' + lb + '" stroke-width="4"/>');
    for (i = 1; i <= 16; i++) {
      x = 323 + i * 513 / 16; y = tly(x); m = i % 2 === 0;
      o.push('<rect x="' + r1(x - (m ? 3 : 2)) + '" y="' + r1(y + 3) + '" width="' + (m ? 6 : 4) + '" height="' + (m ? 10 : 5) + '" fill="' + lb + '"/>');
      if (m) o.push('<text x="' + r1(x) + '" y="' + r1(y + 30) + '" font-size="18" text-anchor="middle" fill="' + lb + '">' + i / 2 + '</text>');
    }
    o.push('<rect x="806" y="' + r1(tly(820) + 4) + '" width="28" height="6" fill="#8a1c10"/><text x="352" y="322" font-size="13" fill="' + lb + '">1/MIN\u00d71000</text>');
    d7(o, 604, 232, 54, 68, 68, u.mi ? ' 55' : ' 88', st.speed, 's');
    o.push('<rect x="812" y="290" width="44" height="14" rx="3" fill="' + lb + '"/><text x="834" y="301" font-size="11" text-anchor="middle" fill="#050606">' + (u.mi ? 'MPH' : 'KM/H') + '</text>',
      '<rect x="975" y="272" width="6" height="22" rx="3" fill="' + lb + '"/><circle cx="978" cy="297" r="6" fill="' + lb + '"/>');
    for (n = 0; n < 14; n++) o.push('<rect class="pc" x="1027" y="' + r1(296.1 - n * 3.9) + '" width="13" height="3"/>');
    o.push('<line x1="292" y1="330" x2="1042" y2="330" stroke="#1d2022" stroke-width="1.5"/>');
    LX.forEach(function (x, k) { o.push(LB[k] & NRL ? '<rect class="pl" x="' + (x - 19) + '" y="341" width="38" height="24" rx="3" fill="#0a0c0d" stroke="' + lit(rowAt(rows, 27 - k), .6) + '" stroke-width="1.5" stroke-dasharray="4 3"/>' :
      '<rect class="pl" x="' + (x - 20) + '" y="340" width="40" height="26" rx="3" fill="' + lit(rowAt(rows, 27 - k), .3) + '"/>'); });
    [[703, 52], [758, 36], [797, 40], [840, 40]].forEach(function (b, k) { o.push('<rect class="pm" x="' + b[0] + '" y="368" width="' + b[1] + '" height="13" rx="2" fill="' + lit(st.label, k === 2 ? .8 : .3) + '"/>'); });
    // Beside the MFA: distance (MI or KM) above, trip time below
    [398, 420].forEach(function (y) { o.push('<rect class="pm" x="702" y="' + y + '" width="26" height="14" rx="2" fill="' + lit(st.label, .3) + '"/>'); });
    d7(o, 300, 400, 22, 34, 26, ('      ' + (ODO == null ? 84989 : ODO)).slice(-6), st.clock, 'o');
    o.push('<rect x="458" y="423" width="20" height="10" rx="2" fill="' + lb + '"/><circle class="pkc" cx="585" cy="408" r="2.5" fill="' + lit(st.clock) + '"/><circle class="pkc" cx="585" cy="428" r="2.5" fill="' + lit(st.clock) + '"/>');
    d7(o, 510, 398, 30, 38, 38, ' 9', st.clock, 'h'); d7(o, 595, 398, 30, 38, 35, '41', st.clock, 'm');
    d7(o, 735, 398, 30, 38, 35, '  61', st.mfa, 'a'); d7(o, 913, 398, 26, 38, 30, '10', st.fuel, 'f');
    o.push('<circle class="pmc" cx="802" cy="408" r="2.5" fill="#141618"/><circle class="pmc" cx="802" cy="428" r="2.5" fill="#141618"/><circle class="pmd" cx="802.5" cy="434" r="2.5" fill="#141618"/>',
      '<rect x="974" y="410" width="14" height="20" rx="2" fill="' + lb + '"/><text class="prr" x="1000" y="414" font-size="30" font-style="italic" fill="#3a1210">R</text>');
    svg.innerHTML = o.join('');
    var g = function (c) { return svg.querySelectorAll('.' + c); };
    PVF[k] = { key: key, svg: svg, st: st, lg: g('plg')[0], b: g('pb'), c: g('pc'), l: g('pl'), m: g('pm'), mc: g('pmc'), md: g('pmd'), kc: g('pkc'), r: g('prr')[0], tz: tzOk(st.tz),
      dg: { s: g('ds'), o: g('do'), h: g('dh'), m: g('dm'), a: g('da'), f: g('df') }, dc: { s: st.speed, o: st.clock, h: st.clock, m: st.clock, a: st.mfa, f: st.fuel },
      lc: LX.map(function (z, n) { return rowAt(rows, 27 - n); }),
      tc: Array.apply(null, Array(49)).map(function (z, n) { return rowAt(rows, 28 + n); }), cc: Array.apply(null, Array(14)).map(function (z, n) { return rowAt(rows, 1 + n); }) };
    if (k === 'live' ? liveOn : LV.has) lvDigits(PVF[k]);
    pvUpdate();
  }
  // Light a face's tach and coolant bar for rpm and coolant t (°C), with the rev-limit flash and coolant warning as the
  // cluster does them. Returns true while one of them blinks.
  function pvDraw(f, rpm, t) {
    var s = cScale(), n = Math.max(1, Math.min(49, Math.floor(Math.min(rpm, val('maxRpm') || 8000) * 49 / 8000))),
      cn = t > -900 ? Math.max(0, Math.min(14, Math.floor((t - s[0]) * 14 / (s[1] - s[0])))) : 0, rm = val('rpmMode') || 0, cm = val('coolMode') || 0,
      rh = rm > 0 && rpm > val('rpmThr'), ch = cm > 0 && t > val('coolThr'), ra = rh && (rm === 1 || PV.ph), ca = ch && (cm === 1 || PV.ph),
      rc = f.tz ? WCOL.off : [val('rpmR'), val('rpmG'), val('rpmB')], cc = [val('coolR'), val('coolG'), val('coolB')], i;
    for (i = 0; i < 49; i++) fl(f.b[i], i < n ? lit(ra ? rc : f.tc[i]) : '#151718');
    for (i = 0; i < 14; i++) fl(f.c[i], i < cn ? lit(ca ? cc : f.cc[i]) : '#151718');
    return (rh && rm === 2) || (ch && cm === 2);
  }
  // Test values (a slider moved in the last 4 s, or Sweep running) or no readings yet: the previews show the sliders
  function pvTest() { return !!PV.on || Date.now() < PV.ovT || !LV.has; }
  function pvVals(k) { return k === 'live' ? [LV.rd, LV.t] : pvTest() ? [PV.rpm, PV.t] : [liveOn ? LV.rd : LV.rpm, LV.t]; }
  function pvUpdate() {
    var bl = false, test = pvTest();
    ['now', 'sb', 'live'].forEach(function (k) {
      var f = PVF[k]; if (!f || !f.svg.isConnected || (k === 'live' && !liveOn)) return;
      var v = pvVals(k); bl = pvDraw(f, v[0], v[1]) || bl;
    });
    if (!test) { PV.rpm = Math.round(LV.rpm / 50) * 50; if (LV.t > -900) PV.t = Math.round(LV.t); }
    $('#pvR').value = PV.rpm; $('#pvT').value = PV.t; $('#pvRV').textContent = fmtN(Math.round(PV.rpm)); $('#pvTV').textContent = TEMP.show(PV.t) + TEMP.u();
    var nt = !LV.has ? '' : test ? 'Showing test values. Back to the cluster\u2019s readings a few seconds after you let go.' : 'Tach and coolant show the cluster\u2019s readings. Drag a slider or tap Sweep to try other values.';
    $$('.pvN').forEach(function (e) { if (e.textContent !== nt) e.textContent = nt; });
    var ob = obNow(); if (ob || PV.ob) { PV.ob = ob; lvDraw(); } bl = bl || ob;
    if (bl && !PV.bt) PV.bt = setInterval(function () { PV.ph ^= 1; pvUpdate(); }, (val('blinkMs') || 1000) / 2);
    if (!bl && PV.bt) { clearInterval(PV.bt); PV.bt = 0; PV.ph = 0; }
  }
  // ---- Live view: the face driven by the cluster's readings. The tach eases between readings so it moves smoothly.
  var CLKT = 0;
  function lvRate() { var r = +store('dr_live_rate'); return r === 2 || r === 10 ? r : 5; }
  $('#lvRate').value = String(lvRate());
  $('#lvRate').addEventListener('change', function () { store('dr_live_rate', this.value); });
  function lvShow() {
    var on = liveOn; $('#lvFace').style.display = on ? '' : 'none'; $('#lvNR').style.display = on ? '' : 'none'; $('#lvRateRow').style.display = on && ST ? '' : 'none';
    if (!on) { cancelAnimationFrame(LV.a); LV.a = 0; return; }
    face($('#lvFace'), nowStyle(), 'live');
    if (!LV.a) { var last = 0; LV.a = requestAnimationFrame(function step(t) {
      if (!liveOn) { LV.a = 0; return; }
      var dt = last ? t - last : 16; last = t;
      LV.rd += (LV.rpm - LV.rd) * Math.min(1, dt * lvRate() / 1000); if (Math.abs(LV.rpm - LV.rd) < 1) LV.rd = LV.rpm;
      if (PVF.live && !d.hidden) pvDraw(PVF.live, LV.rd, LV.t);
      LV.a = requestAnimationFrame(step);
    }); }
  }
  function lvSet(o) {
    ['rpm', 'spd', 'cool', 'oil', 'amb', 'fuel', 'odo', 'lamp', 'mfa', 'clk', 'trip', 'blk', 'econ', 'bst', 'bon', 'wb', 'wbs', 'wbl', 'sg', 'flt', 'cel', 'celw'].forEach(function (k) { if (o[k] != null) LV[k] = o[k]; });
    if (o.cool != null) LV.t = fltOn(o, 0) ? -999 : o.cool;
    if (!liveOn && o.rpm != null) LV.rd = LV.rpm;
    LV.has = true; lvDraw(); pvUpdate();
  }
  function lvDraw() { ['now', 'sb', 'live'].forEach(function (k) { if (PVF[k] && PVF[k].svg.isConnected && (k === 'live' ? liveOn : true)) lvDigits(PVF[k]); }); }
  // Firmware glyph bits (bit0 f, bit1 e, bit2 d, bit3 c, bit4 b, bit5 a, bit6 g) to the face's (bit0 a ... bit5 f, bit6 g)
  function g2f(v) { return (v >> 5 & 1) | (v >> 4 & 1) << 1 | (v >> 3 & 1) << 2 | (v >> 2 & 1) << 3 | (v >> 1 & 1) << 4 | (v & 1) << 5 | (v >> 6 & 1) << 6; }
  function setM(f, tag, ms, c) { var e = f.dg[tag]; c = c || lit(f.dc[tag]); for (var i = 0; i < ms.length; i++) for (var k = 0, m = ms[i]; k < 7; k++) fl(e[i * 7 + k], m >> k & 1 ? c : '#141618'); }
  // The cluster's number rules, for firmware that doesn't send its digits: it cuts decimals off rather than rounding,
  // and below 1000 it always lights the digit before the last two (062)
  function mNum(n) {
    n = Math.trunc(n); if (n >= 0) return n >= 1000 ? String(Math.min(n, 9999)) : ' ' + ('00' + n).slice(-3);
    var a = Math.min(-n, 9999); return a >= 1000 ? String(a) : a >= 100 ? '-' + String(a) : ' -' + ('0' + a).slice(-2);
  }
  function mfaPage() { return LV.mfa != null ? LV.mfa : val('mfaState'); }
  // Overboost: on the boost page the MFA flashes between its colour and the MFA warning colour
  function obNow() { var p = mfaPage(); return (LV.bon === 1 && p === 7) || (LV.wbl === 1 && p === 8); }
  function mfaCol(f) {
    if (!(obNow() && PV.ph)) return lit(f.dc.a);
    var w = [val('oilR'), val('oilG'), val('oilB')]; return lit(w[0] + w[1] + w[2] > 0 ? w : [255, 0, 0]);
  }
  // Lamps the firmware never switches: the cluster's own circuit lights them, so the face draws them as outlines
  var NRL = 1024 | 2048 | 4096;
  // Speed, odometer, fuel, clock, MFA and lamps on a face, from the latest readings
  function lvDigits(f) {
    var u = U(); if (!LV.has) return;
    function r(s, n) { return ('      ' + s).slice(-n); }
    var pg = mfaPage(), mc = mfaCol(f), sg = LV.sg, k;
    if (sg && sg.length >= 23) {
      // Firmware 1.3.1: exactly the segments the cluster is lighting
      var G = sg.map(g2f);
      setM(f, 's', G.slice(0, 3)); setM(f, 'o', G.slice(3, 9)); setM(f, 'h', G.slice(9, 11)); setM(f, 'm', G.slice(11, 13));
      f.kc.forEach(function (e) { fl(e, sg[13] ? lit(f.dc.h) : '#141618'); });
      setM(f, 'a', G.slice(14, 18), mc);
      [f.mc[0], f.mc[1]].forEach(function (e) { fl(e, sg[18] & 3 ? mc : '#141618'); }); fl(f.md[0], sg[18] & 4 ? mc : '#141618');
      [12, 16, 32, 64, 2, 1].forEach(function (b, n) { fl(f.m[n], lit(f.st.label, sg[19] & b ? .8 : .3)); });
      setM(f, 'f', G.slice(20, 22)); fl(f.r, sg[22] ? '#ff2a1a' : '#3a1210');
    } else {
      if (ok(LV.spd)) setD(f, 's', r(Math.floor(LV.spd), 3));
      if (LV.odo != null) setD(f, 'o', r(Math.floor(LV.odo / 3600) % 1000000, 6));
      if (LV.fuel != null) {
        var fx = u.gal ? LV.fuel / 3.785 : LV.fuel, lowv = u.gal ? val('lowG') : val('lowL');
        setD(f, 'f', fltOn(LV, 2) ? '--' : r(Math.min(99, Math.floor(fx)), 2)); fl(f.r, lowv > 0 && fx < lowv ? '#ff2a1a' : '#3a1210');
      }
      var c = LV.clk != null ? LV.clk : CLK != null ? (CLK + Math.floor((Date.now() - CLKT) / 60000)) % 1440 : null;
      if (c != null) { var h = Math.floor(c / 60); if (val('clock12') === 1) h = h % 12 || 12; setD(f, 'h', r(h, 2)); setD(f, 'm', pad(c % 60)); }
      f.kc.forEach(function (e) { fl(e, lit(f.dc.h)); });
      // MFA page: 0 trip time, 1 distance, 2 economy, 3 average speed, 4 oil temp, 5 outside temp, 7 boost (with the boost input on)
      var t = LV.trip && LV.trip[LV.blk || 0], mv = '', dot = false, deg = function (x) { return Math.trunc(u.f ? x * 9 / 5 + 32 : x); };
      if (t && pg === 0) { var th = Math.floor(t[2] / 3600); mv = (th >= 10 ? String(th % 100) : '0' + th) + pad(Math.floor(t[2] % 3600 / 60)); }
      else if (t && pg === 1) mv = mNum(t[0] / 3600);
      else if (t && pg === 2) { mv = mNum(Math.min(9999, (u.mpg ? (t[3] > 0 ? 235.215 / t[3] : 0) : t[3]) * 100)); dot = true; }
      else if (pg === 7) {
        var bl = val('bLetter') !== 0 ? 'b' : ' ';
        if (ok(LV.bst)) { var bn = Math.max(0, Math.min(9999, Math.round((u.mi ? LV.bst : LV.bst * PSI_BAR) * 100))); mv = bn < 1000 ? bl + ('00' + bn).slice(-3) : String(bn); dot = true; } else mv = bl + '---';
      }
      else if (pg === 8) {
        if (LV.wbs === 2 && ok(LV.wb)) { mv = u.mi ? mNum(Math.round(LV.wb * 100)) : 'L' + mNum(Math.round(LV.wb / 14.7 * 100)).slice(1); dot = true; } else mv = u.mi ? '----' : 'L---';
      }
      else if (t && pg === 3) mv = mNum(Math.abs(t[1]));
      else if (pg === 4) mv = LV.flt && LV.flt[1] ? '--  ' : ok(LV.oil) ? mNum(deg(LV.oil)) : '';
      else if (pg === 5) mv = LV.flt && LV.flt[3] ? '--  ' : ok(LV.amb) ? mNum(deg(LV.amb)) : '';
      setD(f, 'a', r(String(mv).slice(-4), 4), mc);
      [f.mc[0], f.mc[1]].forEach(function (e) { fl(e, pg === 0 && mv !== '' ? mc : '#141618'); }); fl(f.md[0], dot ? mc : '#141618');
      for (k = 0; k < 6; k++) fl(f.m[k], lit(f.st.label, { 2: 0, 3: 1, 4: 2, 5: 3, 1: 4, 0: 5 }[pg] === k ? .8 : .3));
    }
    if (LV.lamp != null) for (k = 0; k < 12; k++) if (!(LB[k] & NRL)) fl(f.l[k], lit(f.lc[k], LV.lamp & LB[k] ? 1 : .3));
    // The logo as a check engine light: dark, amber while it's on, following the ECU while it flashes
    if (f.lg) fl(f.lg, val('logoCel') === 1 ? (LV.cel === 2 || (LV.cel === 3 && LV.celw) ? 'rgb(255,110,0)' : '#151718') : lit(f.st.logo));
  }
  function pvHold() { PV.ovT = Date.now() + 4000; clearTimeout(PV.ovTm); PV.ovTm = setTimeout(pvUpdate, 4050); }
  $('#pvR').addEventListener('input', function () { PV.rpm = +this.value; pvHold(); pvUpdate(); });
  $('#pvT').addEventListener('input', function () { PV.t = +this.value; pvHold(); pvUpdate(); });
  // Sweep: like the display test, up to the top of the scale and back, with the coolant rising past its warning
  function pvSweep() {
    var on = !PV.on, t0 = 0, s = cScale(), r0 = PV.rpm, c0 = PV.t;
    $$('.pvSw').forEach(function (b) { b.textContent = on ? 'Stop' : 'Sweep'; });
    if (!on) { cancelAnimationFrame(PV.on); PV.on = 0; PV.rpm = r0; PV.t = c0; PV.ovT = 0; return pvUpdate(); }
    function step(t) {
      if (!t0) t0 = t; var p = ((t - t0) / 4000) % 1, k = p < .5 ? p * 2 : 2 - p * 2;
      PV.rpm = Math.round(k * (val('maxRpm') || 8000) / 50) * 50; PV.t = Math.round(s[0] + k * (s[1] - s[0] + 5));
      // Three sweeps, then back to where the sliders were
      if (t - t0 > 12000) { PV.rpm = r0; PV.t = c0; PV.on = 0; PV.ovT = 0; $$('.pvSw').forEach(function (b) { b.textContent = 'Sweep'; }); return pvUpdate(); }
      pvUpdate(); PV.on = requestAnimationFrame(step);
    }
    PV.on = requestAnimationFrame(step);
  }
  function sbPreview() { face($('#sbPrev'), SB, 'sb'); }
  function sbRender() {
    if (!$('#sbCard') || $('#sbCard').style.display === 'none') return;
    if (!SB || !SBD) SB = sbStart();
    PARTS.forEach(function (pt) {
      var c = SB[pt[0]], hit = -1;
      PAL.forEach(function (q, i) { if (q[1].every(function (x, j) { return x === c[j]; })) hit = i; });
      $$('[data-a=sbPick][data-p=' + pt[0] + ']').forEach(function (b) { b.classList.toggle('on', +b.dataset.c === hit); });
      var cu = $('input[type=color][data-p=' + pt[0] + ']'); cu.value = hex(c); cu.parentNode.classList.toggle('on', hit < 0);
    });
    // Tach zones: rpm pickers in whole segments (about 160 rpm each)
    var ton = tzOk(SB.tz), L = revLim(), td = tzDef(L);
    $('#sbTZone').checked = ton; $('#sbTZoneSet').style.display = ton ? '' : 'none';
    fillSel('#sbTy', 12, 48, function (n) { return fmtN(tRpm(n)); }); fillSel('#sbTr', 13, 49, function (n) { return fmtN(tRpm(n)); });
    if (ton) { $('#sbTy').value = String(SB.tz.y); $('#sbTr').value = String(SB.tz.r); }
    $('#sbTZoneN').textContent = 'For a ' + fmtN(L) + ' rpm limiter (set on the Rev limit card) the defaults are yellow from about ' + fmtN(tRpm(td.y)) +
      ' and red from about ' + fmtN(tRpm(td.r)) + '. Each tach segment is about 160 rpm. With the rev-limit setup on, the bar blinks just before the limiter.';
    // Coolant zones: segment pickers that show the temperature each one lights at
    var zon = zOk(SB.zones), zd = zDef(), u = TEMP.u(), mid = Math.floor((90 - cScale()[0]) * 14 / (cScale()[1] - cScale()[0]));
    $('#sbZone').checked = zon; $('#sbZoneSet').style.display = zon ? '' : 'none';
    fillSel('#sbZy', 2, 13, function (n) { return n + ' (' + TEMP.show(cTemp(n)) + u + ')'; }); fillSel('#sbZr', 3, 14, function (n) { return n + ' (' + TEMP.show(cTemp(n)) + u + ')'; });
    if (zon) { $('#sbZy').value = String(SB.zones.y); $('#sbZr').value = String(SB.zones.r); }
    $('#sbZoneN').textContent = 'The bar has 14 segments, counted from the bottom. A warmed-up engine (about ' + TEMP.show(90) + u + ') fills ' + mid +
      (mid === 7 ? ', the middle of the bar' : '') + '. The defaults turn yellow above where the fans normally hold it (from segment ' + zd.y + ', ' + TEMP.show(cTemp(zd.y)) + u +
      ') and red from the coolant warning (segment ' + zd.r + ', ' + TEMP.show(cTemp(zd.r)) + u + '). The coolant warning still flashes the whole bar.';
    // A part's own colour isn't used while its zones are on
    $$('[data-a=sbPick][data-p=cool]').forEach(function (b) { b.disabled = zon; b.style.opacity = zon ? '.35' : ''; });
    var cc = $('input[type=color][data-p=cool]'); cc.disabled = zon; cc.parentNode.style.opacity = zon ? '.35' : '';
    $$('[data-a=sbPick][data-p=tach]').forEach(function (b) { b.disabled = ton; b.style.opacity = ton ? '.35' : ''; });
    var tcu = $('input[type=color][data-p=tach]'); tcu.disabled = ton; tcu.parentNode.style.opacity = ton ? '.35' : '';
    sbPreview();
    var same = JSON.stringify(SB) === JSON.stringify(curStyle());
    $('#sbRes').innerHTML = same ? 'This is the style on the cluster now.' : 'Preview only. Tap <b>Apply to cluster</b> to see it on the display.';
  }
  function fillSel(q, lo, hi, f) {
    var e = $(q), h = '';
    for (var n = lo; n <= hi; n++) h += '<option value="' + n + '">' + f(n) + '</option>';
    if (e._h !== h) { var v = e.value; e.innerHTML = h; e._h = h; if (v) e.value = v; }
  }
  $('#sbZone').addEventListener('change', function () {
    if (this.checked) SB.zones = zDef(); else delete SB.zones;
    SBD = true; sbRender();
  });
  $('#sbTZone').addEventListener('change', function () {
    if (this.checked) SB.tz = tzDef(); else delete SB.tz;
    SBD = true; sbRender();
  });
  ['sbTy', 'sbTr'].forEach(function (id) {
    $('#' + id).addEventListener('change', function () {
      var y = +$('#sbTy').value, r = +$('#sbTr').value;
      if (id === 'sbTy' && r <= y) r = Math.min(49, y + 1);
      if (id === 'sbTr' && y >= r) y = Math.max(2, r - 1);
      SB.tz = { y: y, r: r }; SBD = true; sbRender();
    });
  });
  ['sbZy', 'sbZr'].forEach(function (id) {
    $('#' + id).addEventListener('change', function () {
      var y = +$('#sbZy').value, r = +$('#sbZr').value;
      if (id === 'sbZy' && r <= y) r = Math.min(14, y + 1);
      if (id === 'sbZr' && y >= r) y = Math.max(2, r - 1);
      SB.zones = { y: y, r: r }; SBD = true; sbRender();
    });
  });
  $$('#sbCard input[type=color]').forEach(function (inp) {
    inp.addEventListener('input', function () {
      var h = this.value; SB[this.dataset.p] = [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }); SBD = true; sbRender();
    });
  });
  $('#wcSel').addEventListener('change', function () {
    store('dr_warn_style', this.value); wRender();
    revRun(wRefresh).then(function () { toast('Warning colour set. Tap Save.'); render(); }, function () { toast('Couldn’t change the warning colour', true); render(); });
  });
  function applyTheme(i) {
    if (i === 'two') return applyTwo();
    var t = THEMES[i], c = t[1], bk = back(), stripOn = bk && bk[0] + bk[1] + bk[2] > 0;
    return revRun(function () {
      // A single-colour theme turns the per-segment table off; it stays stored on the cluster
      return setSeq([['mainR', c[0]], ['mainG', c[1]], ['mainB', c[2]]].concat(val('custom') === 1 ? [['custom', 0]] : [])).then(function () {
        store('dr_theme', ''); SB = null; SBD = false; return wRefresh(); }).then(function () {
        store('dr_top_base', c.join(','));
        if (stripOn) return setTop(scaled(), t[0] + ' theme. Tap Save.');
        toast(t[0] + ' theme. Tap Save.');
      }, function () { toast('Couldn’t change the colour', true); render(); });
    });
  }

  // ---- Firmware: version, file check, install over Wi-Fi
  function fwText(b, o, n) { var t = ''; for (var i = 0; i < n && b[o + i]; i++) t += String.fromCharCode(b[o + i]); return t; }
  function fwShow() {
    if (!FW) return;
    $('#fwVer').textContent = FW.version || (FW.remote ? '—' : 'Original');
    $('#fwSub').textContent = (FW.remote ? 'Digifiz Remote firmware' : 'Original firmware') + (FW.display ? ' · ' + DNAME(FW.display) : '') + (FW.layout ? ' · ' + FW.layout + ' MB layout' + (FW.guess ? ' (likely)' : '') : '');
    // Firmware 1.5.1 reports how full its settings storage (NVS) is and whether the last save stuck
    var n = FW.nvs, r = $('#fwNvsR');
    if (!r) return;
    r.style.display = n && n.ok ? '' : 'none';
    if (!n || !n.ok) return;
    var room = n.used + n.avail, pct = room > 0 ? Math.min(100, Math.round(n.used * 100 / room)) : 0;
    $('#fwNvs').textContent = pct + '% full';
    $('#fwNvs').className = 'v' + (n.save === 'failed' || pct >= 95 ? ' bad' : '');
    $('#fwNvsSub').textContent = (n.save === 'stored' ? 'Last save stored' : n.save === 'failed' ? 'Last save couldn\u2019t be stored' : 'No save since the cluster started') +
      ' · ' + n.changed + ' setting' + (n.changed === 1 ? '' : 's') + ' changed from default';
  }
  function fwLoad() {
    return env.fwInfo().then(function (j) { FW = j; }, function () { FW = { version: '', layout: 0, remote: false }; }).then(fwShow);
  }
  // Cluster types share one firmware source. Remote builds carry DFZ-DISPLAY-<TYPE>; original builds give
  // themselves away by a setting only the Next has, or the diagnostics page only the ReFIZ has.
  function DNAME(t) { return t === 'NEXT' ? 'Digifiz Next' : t === 'REFIZ' ? 'ReFIZ' : 'different cluster'; }
  function fwType(txt) {
    var t = /DFZ-DISPLAY-([A-Z0-9]+)/.exec(txt);
    if (t) return t[1];
    var n = txt.indexOf('rpmAlertColor_rU8') >= 0, r = txt.indexOf('/refiz_diagnostic') >= 0;
    return n && !r ? 'NEXT' : r && !n ? 'REFIZ' : '';
  }
  // Release zips hold more than the firmware: name each of the other files so people pick the right one
  function fwWrongFile(b, le32) {
    var h = String.fromCharCode.apply(null, b.subarray(0, 16)), ff = true;
    for (var i = 0; i < Math.min(b.length, 64); i++) if (b[i] !== 0xFF) { ff = false; break; }
    if (b[0] === 0x50 && b[1] === 0x4B) return 'This is a zip file. Open it in Files to unzip it, then pick Digifiz.bin from inside.';
    if (b[0] === 0x7F && h.slice(1, 4) === 'ELF') return 'This is the .elf debug file. Pick the .bin firmware file instead.';
    if (/^:[0-9A-Fa-f]{10}/.test(h)) return 'This is firmware for the older Arduino-based Digifiz boards. Those are installed over USB, not over Wi-Fi.';
    if (b[0] === 0xAA && b[1] === 0x50) return 'This is the partition table file from the release. Pick Digifiz.bin instead.';
    if (ff && b.length <= 0x4000) return 'This is the ota_data file from the release. Pick Digifiz.bin instead.';
    if (b[0] === 0xE9 && b.length >= 36 && le32(32) !== 0xABCD5432 && b.length < 0x10000) return 'This is the bootloader file from the release. Pick Digifiz.bin instead.';
    return '';
  }
  function fwCheck(f, b) {
    var why = '', le32 = function (o) { return (b[o] | b[o + 1] << 8 | b[o + 2] << 16 | b[o + 3] << 24) >>> 0; };
    // Layout: Remote builds carry DFZ-LAYOUT-4MB / -8MB; original builds have the 8 MB-only oscilloscope page
    var txt = '', CH = 0x8000;
    for (var i = 0; i < b.length; i += CH) txt += String.fromCharCode.apply(null, b.subarray(i, i + CH));
    var tg = /DFZ-LAYOUT-([48])MB/.exec(txt), mb = tg ? +tg[1] : txt.indexOf('/oscilloscope_dump') >= 0 ? 8 : 4;
    var slot = FW && FW.layout === 8 ? 0x3F0000 : 0x100000;
    var ft = fwType(txt), ct = FW && FW.display || '';
    why = fwWrongFile(b, le32);
    if (why) ;
    else if (b.length < 288 || b[0] !== 0xE9) why = 'This isn’t a firmware file.';
    else if ((b[12] | b[13] << 8) !== 9) why = 'This firmware is for a different chip, not the ESP32-S3.';
    else if (le32(32) !== 0xABCD5432) why = 'This firmware file is damaged or incomplete.';
    else if (fwText(b, 80, 32) !== 'Digifiz') why = 'This isn’t Digifiz firmware.';
    else if (ft && ct && ft !== ct) why = 'This firmware is for ' + (ft === 'NEXT' || ft === 'REFIZ' ? 'a ' + DNAME(ft) + ' cluster' : 'a different cluster') + ', but this one is ' + (ct === 'NEXT' || ct === 'REFIZ' ? 'a ' + DNAME(ct) : 'a different cluster') + '. Its display wouldn’t work here. Use a ' + DNAME(ct) + ' file.';
    else if (FW && FW.layout && mb !== FW.layout) why = 'This file is for the ' + mb + ' MB layout, but this cluster runs the ' + FW.layout + ' MB layout. Use the ' + FW.layout + ' MB file.';
    else if (f.size > slot) why = 'This file is too big for this cluster’s firmware slot.';
    FWF = why ? null : f;
    FWU = why || (ft && ct) ? '' : !ft ? 'Remote can’t tell which cluster this file is for. Only install it if it came from a ' + DNAME(ct || 'NEXT') + ' release.' :
      'This file is for the ' + DNAME(ft) + ', but Remote can’t tell which cluster this is. Only install it if this cluster is a ' + DNAME(ft) + '.';
    $('#fwBox').style.display = ''; $('#fwProg').style.display = 'none'; $('#fwBar').style.width = '0';
    $('#fwGo').disabled = !!why; $('#fwNo').disabled = false; fwSteps();
    $('#fwInfo').innerHTML = why ? '<b class="warn">' + why + '</b>' :
      'Digifiz firmware <b>' + esc(fwText(b, 48, 32)) + '</b>, built ' + esc(fwText(b, 128, 16)) + ', for ' + (ft ? 'the ' + DNAME(ft) + ' with ' : '') + 'the ' + mb + ' MB layout (' + (f.size / 1048576).toFixed(2) + ' MB).' +
      (FWU ? ' <b class="warn">' + FWU + '</b>' : '') +
      (FW && FW.guess ? ' This cluster’s layout is a best guess: check the About tab on the original page if you’re unsure.' : '') +
      (FW && !FW.layout ? ' Couldn’t tell this cluster’s layout: check the About tab on the original page first.' : '');
  }
  $('#fwFile').addEventListener('change', function () {
    var f = this.files && this.files[0], inp = this; if (!f) return;
    var fr = new FileReader();
    fr.onload = function () { inp.value = ''; fwCheck(f, new Uint8Array(fr.result)); };
    fr.onerror = function () { toast('Couldn’t open that file', true); };
    fr.readAsArrayBuffer(f.size > 0x400000 ? f.slice(0, 0x400000) : f);
  });
  var BKT = null;
  function fwSteps() {
    var b1 = $('#fwBk'), b2 = $('#fwGo');
    b1.parentNode.classList.toggle('done', BKD); b1.className = BKD ? '' : 'p'; b2.className = BKD ? 'p' : '';
    b1.textContent = BKD ? 'Save again' : 'Save backup';
    $('#fwBkTx').textContent = BKD ? 'Backup saved' + (BKT ? ' at ' + pad(BKT.getHours()) + ':' + pad(BKT.getMinutes()) : '') : 'Settings and odometer, saved to Files';
  }
  function fwReset(label) { $('#fwGo').disabled = !FWF; $('#fwBk').disabled = false; $('#fwNo').disabled = false; $('#fwGo').textContent = label || 'Install'; fwSteps(); }
  function fwFail(m) {
    $('#fwInfo').innerHTML = '<b class="warn">' + esc(m) + '</b> The current firmware is still installed.';
    $('#fwProg').style.display = 'none'; fwReset(); toast('Update didn’t install', true);
  }
  // Resolves once the page is in front again (a download prompt can push it back) and has settled
  function front() {
    return new Promise(function (res) {
      (function chk() { if (d.hidden) return setTimeout(chk, 300); setTimeout(res, 1500); })();
    });
  }
  function fwSend(f, again) {
    var g = $('#fwGo'), last = 0;
    $('#fwProg').style.display = ''; g.textContent = 'Installing… 0%';
    env.fwUpload(f, function (p) { last = p; $('#fwBar').style.width = p + '%'; g.textContent = 'Installing… ' + p + '%'; }).then(function () { fwDone(); }, function (e) {
      if (e && e.net && last >= 100) {
        // The whole file went over and the connection dropped: the cluster is most likely restarting
        return fwDone('The file went over, then the connection dropped. The cluster is probably restarting, so this page will reconnect by itself. Check the version here once it does.');
      }
      if (e && e.net && !again) {
        $('#fwInfo').textContent = 'The connection dropped for a moment. Trying again…';
        return wait(2500).then(function () { fwSend(f, true); });
      }
      fwFail((e && e.message) || 'The update didn’t install.');
    });
  }
  function fwDone(msg) {
    var g = $('#fwGo');
    {
      $('#fwBar').style.width = '100%'; g.textContent = 'Restarting…';
      $('#fwInfo').innerHTML = msg || 'Installed. The cluster is restarting, and this page reconnects by itself. If the phone drops the cluster’s Wi-Fi, rejoin it.';
      // On the cluster the page moves to the new firmware's own page; the demo stays here
      return env.fwAwait().then(function () {
        FWF = null; $('#fwBox').style.display = 'none'; $('#fwProg').style.display = 'none'; fwReset();
        toast('Demo: nothing was installed. On a cluster, the new firmware is running now.');
      }, function () {
        $('#fwInfo').innerHTML = 'Installed, but the cluster hasn’t come back yet. Check the phone is on the cluster’s Wi-Fi, then open 192.168.4.1.';
      });
    }
  }
  function fwBackup() {
    $('#fwBk').disabled = true; $('#fwBk').textContent = 'Saving…';
    return backup().then(function (ok) { if (ok) BKT = new Date(); return front().then(function () { $('#fwBk').disabled = false; fwSteps(); return ok; }); });
  }
  function fwInstall() {
    if (!FWF) return;
    if (!BKD && !confirm('You haven’t saved a backup yet. Install without one?')) return;
    if (FWU && !confirm(FWU + ' Installing firmware for a different cluster would stop the display working. Install anyway?')) return;
    if (!confirm('Install this firmware now? Keep the ignition on until the cluster restarts.')) return;
    $('#fwGo').disabled = $('#fwBk').disabled = $('#fwNo').disabled = true; $('#fwGo').textContent = 'Starting…';
    front().then(function () { fwSend(FWF); });
  }

  var A = {
    bk: backup,
    theme: function (b) { applyTheme(b.dataset.i === 'two' ? 'two' : +b.dataset.i); },
    pkReset: function () { pkReset(); toast('Peaks reset'); },
    fastGo: function () { if (FL.on) fastStop(); else fastBegin(); },
    fastLast: function (b) { if (FL.on) fastMark(); else fastLast(b); },
    fastRec: function () { var p = FLP; FLP = null; fastPendShow(); fastShow(); if (p) { fastSave(p); idbClear(); } },
    fastDrop: function () { FLP = null; fastPendShow(); fastShow(); idbClear(); toast('Discarded'); },
    logGo: function () {
      if (LOG.on) return logStop();
      LOG = { on: true, rows: [], t0: Date.now(), b: bstOn(), w: wbOn(), c: celFw() }; $('#logB').textContent = 'Stop and save'; $('#logRes').textContent = 'Recording…'; poll();
    },
    tripRf: function () { if (ST) stat().then(function (o) { ST = o; onStat(o); toast('Trip memories updated'); }); },
    beepTest: function (b) {
      b.disabled = true;
      cmd('beep_test 0', 1).then(function () { toast('Beeping for 3 seconds'); return wait(3500); }, function () { toast('Couldn\u2019t reach the cluster', true); })
        .then(function () { b.disabled = false; });
    },
    dispTest: function (b) {
      b.disabled = true;
      setP('testMode', 1).then(function () { toast('Display test running…'); return wait(10000); })
        .then(function () { return setP('testMode', 0); }, function () { return setP('testMode', 0); })
        .then(function () { toast('Display test done'); b.disabled = false; render(); }, function () { b.disabled = false; toast('Couldn\u2019t stop the display test. Turn the ignition off and on.', true); });
    },
    flAdd: function () {
      var q = parseFloat($('#flIn').value), full = $('#flFull').checked;
      if (!(q > 0 && q < 400)) return toast('Enter how much fuel went in', true);
      odoNow().then(function (o) {
        if (o == null) return toast('Couldn\u2019t read the odometer', true);
        var a = flLoad(); a.push({ t: Date.now(), o: o, q: Math.round(q * 100) / 100, f: full }); store('dr_fuel_log', JSON.stringify(a));
        $('#flIn').value = ''; flRender(); ecRender(); toast('Fill-up logged at ' + o.toLocaleString());
      });
    },
    flUndo: function () { var a = flLoad(); if (!a.length) return; if (!confirm('Remove the last fill-up from the log?')) return; a.pop(); store('dr_fuel_log', JSON.stringify(a)); flRender(); ecRender(); },
    ccSet: function () { var v = parseInt($('#ccIn').value, 10); if (!(v >= 500 && v <= 8000)) return toast('Enter 500–8000 cc', true); setP('cc', v).then(function () { $('#ccIn').value = ''; toast('Engine size ' + v + ' cc. Tap Save.'); render(); }); },
    ecSet: function () { var v = parseInt($('#ecIn').value, 10); if (!(v >= 50 && v <= 200)) return toast('Enter 50–200%', true); setP('ecal', v).then(function () { $('#ecIn').value = ''; toast('Calibration ' + v + '%. Tap Save.'); render(); }); },
    ecMatch: function () {
      var s2 = flStats(flLoad()), est = ST.trip[ST.blk][3], real = U().mi && U().gal ? 235.215 / (s2.dist / s2.fuel) : s2.fuel / s2.dist * 100;
      var v = Math.max(50, Math.min(200, Math.round(val('ecal') * real / est)));
      setP('ecal', v).then(function () { toast('Calibration ' + v + '%. Tap Save.'); render(); });
    },
    svAdd: function () { var n = prompt('Name the reminder (e.g. Brake fluid)'); if (!n || !n.trim()) return; var a = svLoad(); a.push({ n: n.trim().slice(0, 40), every: U().mi ? 10000 : 15000, last: null }); svSave(a); },
    svDel: function (b) { var a = svLoad(), i = +b.dataset.i; if (!confirm('Remove ' + a[i].n + '?')) return; a.splice(i, 1); svSave(a); },
    svDone: function (b) { var i = +b.dataset.i; odoNow().then(function (o) { if (o == null) return toast('Couldn\u2019t read the odometer', true); ODO = o; var a = svLoad(); a[i].last = o; svSave(a); toast(a[i].n + ' logged at ' + o.toLocaleString()); }); },
    sbPick: function (b) { SB[b.dataset.p] = PAL[+b.dataset.c][1].slice(); SBD = true; sbRender(); },
    pvSweep: pvSweep,
    bstReset: function () { bstCmd(0); },
    wbReset: function () { wbCmd(); },
    celRef: function () { celFetch().then(function (ok) { toast(ok ? 'Log updated' : 'Couldn\u2019t reach the cluster', !ok); }); },
    celClr: function () {
      if (!confirm('Clear the check engine log on the cluster?')) return;
      cmd('cel_clear 0', 1).then(function () { CEL.log = []; celLogDraw(); toast('Log cleared'); return celFetch(); }, function () { toast('Couldn\u2019t reach the cluster', true); });
    },
    celDlSet: function () {
      var v = Math.round(+$('#celDl').value);
      if (!(v >= 1 && v <= 30)) return toast('Enter 1 to 30 seconds', true);
      setP('celDelay', v).then(function () { toast('Start delay ' + v + ' s. Tap Save to keep it.'); });
    },
    wbLeanSet: function () {
      var mi = U().mi, a = parseFloat($('#wbLean').value), b = parseFloat($('#wbLeanB').value);
      var l100 = isNaN(a) ? val('wLean') : Math.round(mi ? a * 100 : a * 1470), b10 = isNaN(b) ? val('wLeanB') : Math.round(mi ? b * 10 : b * 10 / PSI_BAR);
      if (l100 !== 0 && !(l100 >= 900 && l100 <= 2000)) return toast(mi ? 'Enter 9.0–20.0 AFR, or 0 for off' : 'Enter lambda 0.61–1.36, or 0 for off', true);
      if (!(b10 >= 10 && b10 <= 1000)) return toast(mi ? 'Enter a boost of 1–100 psi' : 'Enter a boost of 0.07–6.9 bar', true);
      setP('wLean', l100).then(function () { return setP('wLeanB', b10); }).then(function () {
        $('#wbLean').value = ''; $('#wbLeanB').value = ''; toast(l100 ? 'Lean warning set. Tap Save.' : 'Lean warning off. Tap Save.'); render(); wbRender();
      });
    },
    wbCalSet: function () {
      var lo = parseInt($('#wbLo').value, 10), hi = parseInt($('#wbHi').value, 10), alo = Math.round(parseFloat($('#wbAlo').value) * 100), ahi = Math.round(parseFloat($('#wbAhi').value) * 100);
      if (!(lo >= 0 && hi <= 3300 && hi >= lo + 100)) return toast('mV at high end must be at least 100 above mV at low end, and 3300 at most', true);
      if (!(alo >= 500 && ahi <= 3000 && ahi > alo)) return toast('Enter AFRs of 5.00–30.00, high end above low end', true);
      setP('wLo', lo).then(function () { return setP('wHi', hi); }).then(function () { return setP('wAlo', alo); }).then(function () { return setP('wAhi', ahi); })
        .then(function () { ['#wbLo', '#wbHi', '#wbAlo', '#wbAhi'].forEach(function (q) { delete $(q).dataset.ed; }); $('#wbCalRes').textContent = 'Calibration set. Tap Save to keep it.'; toast('Calibration set. Tap Save.'); render(); wbRender(); });
    },
    bstAll: function () { if (confirm('Reset the all-time peak too? This can\u2019t be undone.')) bstCmd(1); },
    bstWarnSet: function () {
      var v = parseFloat($('#bstWarn').value), mi = U().mi; if (isNaN(v)) v = 0;
      var p10 = Math.round(mi ? v * 10 : v * 10 / PSI_BAR);
      if (p10 < 0 || p10 > 1000) return toast(mi ? 'Enter 0\u2013100 psi' : 'Enter 0\u20136.9 bar', true);
      setP('bWarn', p10).then(function () { $('#bstWarn').value = ''; toast(p10 ? 'Warning above ' + fmtB(p10 / 10) + '. Tap Save.' : 'Overboost warning off. Tap Save.'); render(); });
    },
    bstCalSet: function () {
      var vac = !!key('bPlo'), lo = parseInt($('#bstLo').value, 10), hi = parseInt($('#bstHi').value, 10), fs = Math.round(parseFloat($('#bstFs').value) * 10);
      var plo = vac ? Math.round(parseFloat($('#bstPlo').value || '0') * 10) : 0;
      if (!(lo >= 0 && hi <= 3300 && hi >= lo + 100)) return toast('mV at full scale must be at least 100 above mV at the low end, and 3300 at most', true);
      if (!(fs >= 10 && fs <= 1000)) return toast('Enter a full scale of 1\u2013100 psi', true);
      if (!(plo >= -150 && plo <= 0)) return toast('Enter a low end from \u221215 to 0 psi (0 for a gauge that starts at 0 psi)', true);
      var p = setP('bLo', lo).then(function () { return setP('bHi', hi); }).then(function () { return setP('bFs', fs); });
      if (vac) p = p.then(function () { return setP('bPlo', plo); });
      p.then(function () { ['#bstLo', '#bstHi', '#bstFs', '#bstPlo'].forEach(function (q) { delete $(q).dataset.ed; }); toast('Calibration set. Tap Save.'); render(); bstRender(); });
    },
    bstZero: function () {
      // Moves both points so the reading now is 0 psi, keeping the span. With a low end of 0 (most gauges) 0 psi is the
      // low end itself; for a vacuum gauge 0 psi sits part way up, by the low end's share of the range.
      // Always from a fresh reading: the one on screen can be old if the readings had paused.
      stat().then(function (o) { ST = o; onStat(o); zeroAt(o.bmv); }, function () { toast('Couldn\u2019t reach the cluster', true); });
      function zeroAt(m) {
        var lo = val('bLo'), hi = val('bHi'), plo = key('bPlo') ? val('bPlo') : 0, phi = val('bFs');
        var nlo = Math.round(m + plo * (hi - lo) / (phi - plo)), dl = nlo - lo;
        if (!(m > 100) || (!plo && !(m < 900))) return toast('The pin reads ' + ((m || 0) / 1000).toFixed(2) + ' V. Zero needs the gauge powered with the engine off' + (plo ? '.' : ' (about 0.30 V).'), true);
        if (nlo < 0 || hi + dl > 3300) return toast('That would put the calibration outside 0\u20133.3 V. Check the divider and the low end.', true);
        setP('bLo', nlo).then(function () { return setP('bHi', hi + dl); }).then(function () {
          ['#bstLo', '#bstHi'].forEach(function (q) { delete $(q).dataset.ed; });
          $('#bstCalRes').textContent = 'Zeroed: the reading now is 0 psi. The low end is ' + nlo + ' mV and full scale ' + (hi + dl) + ' mV. Tap Save to keep it.'; toast('Zeroed. Tap Save.'); render(); bstRender();
        });
      }
    },
    sbFrom: function () { SBD = false; SB = sbStart(); sbRender(); toast('Builder reset to what the cluster shows now'); },
    sbApply: function () { if (!okStyle(SB)) return toast('Pick a colour for every part', true); applyStyle(JSON.parse(JSON.stringify(SB)), MINE); },
    fwGo: fwInstall,
    fwBk: fwBackup,
    fwNo: function () { FWF = null; $('#fwBox').style.display = 'none'; },
    rsLast: function () { rsPrep(store('dr_backup')); },
    rsGo: rsGo,
    rsNo: function () { RS = null; $('#rsBox').style.display = 'none'; },
    alTest: function (b) { revRun(function () { return alTest(b.dataset.k); }); },
    gLearn: function () {
      if (GL.on) return gStop();
      GL.on = true; $('#gLearnB').textContent = 'Stop'; $('#gFound').style.display = 'none'; $('#gLive').style.display = ''; $('#gLive').textContent = 'Learning… waiting until you’re moving.'; gLoop();
    },
    gUse: gUse,
    gDrop: function () { GL.s = []; GL.found = null; $('#gFound').style.display = 'none'; $('#gLive').style.display = 'none'; $('#gLearnB').textContent = 'Start learning'; },
    mfa: function () { cmd('29 0').then(function () { toast('Next MFA page'); }); },
    mem: function (b) {
      var v = +b.dataset.v, p = key('mfaBlock');
      if (!p) return cmd('30 0').then(function () { toast('MFA memory switched'); });
      env.setParam(p.name, v).then(function () { p.value = v; render(); toast('MFA memory ' + (v + 1)); }, function () { toast('Couldn’t switch memory', true); });
    },
    mfareset: function () { cmd('28 0').then(function () { toast('MFA value reset'); setDirty(true); }); },
    sync: function () {
      var n = new Date();
      cmd('255 ' + n.getHours()).then(function () { return cmd('254 ' + n.getMinutes()); }).then(function () { toast('Clock set to ' + pad(n.getHours()) + ':' + pad(n.getMinutes())); return readClock(); });
    },
    odo: function () {
      var v = parseInt($('#odoIn').value, 10);
      if (!(v >= 0 && v <= 999999)) return toast('Enter 0–999999', true);
      if (!confirm('Set the odometer to ' + v.toLocaleString() + (U().mi ? ' miles' : ' km') + '?')) return;
      cmd('11 ' + v).then(function () { setDirty(true); $('#odoIn').value = ''; toast('Odometer set — tap Save'); return readOdo(); });
    },
    trip: function () { if (confirm('Reset the trip odometer?')) cmd('253 0').then(function () { setDirty(true); toast('Trip reset'); }); },
    spd: function () { var v = +$('[data-a=spd]').dataset.v; setP('spd', v, 1).then(function () { $('#spdGps').value = ''; calcSpd(); toast('Speedometer set to ' + v); }); },
    rpm: function () { var v = +$('[data-a=rpm]').dataset.v; setP('rpm', v, 22).then(function () { $('#rpmShown').value = ''; $('#rpmReal').value = ''; calcRpm(); toast('Tach set to ' + v); }); },
    rpmRead: function () { cmd('245 0', 1).then(function (r) { var v = Math.round(num(r)); if (isNaN(v)) return; $('#rpmShown').value = v; calcRpm(); toast('Cluster reads ' + v + ' rpm'); }); },
    tank: function () {
      var gal = U().gal, g = parseFloat($('#tankIn').value); if (!(g > 0)) return toast(gal ? 'Enter gallons' : 'Enter liters', true);
      var l = Math.round(gal ? g * 3.785 : g); if (l < 1 || l > 99) return toast(gal ? 'Must be about 0.3–26 gallons (1–99 L)' : 'Must be 1–99 liters', true);
      setP('tank', l, 15).then(function () { $('#tankIn').value = ''; toast('Tank set to ' + l + ' L'); });
    },
    ambCal: function () {
      var u = U(), x = parseFloat($('#ambReal').value);
      if (isNaN(x)) return toast('Enter what the thermometer reads', true);
      var c = u.f ? (x - 32) * 5 / 9 : x;
      if (!(c >= -40 && c <= 60)) return toast(u.f ? 'Enter \u221240 to 140 \u00b0F' : 'Enter \u221240 to 60 \u00b0C', true);
      var k = c + 273.15;
      ambRes().then(function (r) {
        if (!(r > 0)) return toast('No sensor reading. Check the sensor and its plug.', true);
        var b = val('aB') || 3600, p1 = ambP1(), two = false, odd = false;
        if (p1 && Math.abs(p1.k - k) >= 10) {
          var b2 = Math.log(p1.r / r) / (1 / p1.k - 1 / k);
          if (b2 >= 2000 && b2 <= 6000) { b = Math.round(b2); two = true; } else odd = true;
        }
        var r25 = Math.round(r / Math.exp(b * (1 / k - 1 / 298.15)));
        if (!(r25 >= 50 && r25 <= 60000)) return toast('That doesn\u2019t fit a car outside temperature sensor. Check the thermometer and the sensor.', true);
        store('dr_amb_p1', JSON.stringify({ r: Math.round(r), k: Math.round(k * 10) / 10, ts: Date.now() }));
        var go = setP('aR', r25); if (two && b !== val('aB')) go = go.then(function () { return setP('aB', b); });
        return go.then(function () {
          $('#ambReal').value = '';
          $('#ambCalRes').innerHTML = (two ? 'Used this reading and your earlier one (' + tmp(p1.k - 273.15, u) + '): <b>' + fmtN(r25) + ' \u03a9</b> at 25 \u00b0C, beta <b>' + b + '</b>.' :
            'Set <b>' + fmtN(r25) + ' \u03a9</b> at 25 \u00b0C (beta ' + b + ').') + ' The cluster now reads ' + tmp(ambCalc(r, r25, b), u) + '. Tap Save.' +
            (odd ? ' Your earlier reading didn\u2019t fit with this one, so only the resistance changed.' : '');
          toast('Calibrated. Tap Save.'); render(); ambRender();
        });
      }, function () { toast('Couldn\u2019t reach the cluster', true); });
    },
    cmdQ: function (b) { cmd(b.dataset.c); },
    cmd: function () { var v = $('#cmd').value.trim(); if (v) cmd(v).then(function () { $('#cmd').value = ''; }); },
    // Firmware 1.4.1 and 1.5.1 reply after the write, and say when the cluster couldn't store it.
    save: function () { cmd('230 0').then(function (r) { if (/STORE_FAILED/.test(r)) toast('The cluster couldn\u2019t store your settings. They stay until the key goes off.', true); else if (/SAVE/.test(r)) { setDirty(false); toast('Saved to cluster'); } else toast('Save not confirmed', true); if (FW && FW.nvs) fwLoad(); }); },
    portal: function () { if (!dirty || confirm('You have unsaved changes. Leave anyway?')) env.portal(); }
  };
  d.body.addEventListener('click', function (e) { var b = e.target.closest('[data-a]'); if (b && !b.disabled && A[b.dataset.a]) A[b.dataset.a](b); });
  $('#cmd').addEventListener('keydown', function (e) { if (e.key === 'Enter') A.cmd(); });
  $('#conn').addEventListener('click', function () { if (!this.classList.contains('on')) start(); });
  window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  function start() {
    conn(false, 'Connecting…');
    env.connect(function (on) { conn(on); if (!on) { liveOn = false; $('#liveSw').checked = false; $('#tiles').style.display = 'none'; lvShow(); } })
      .then(function () { conn(true); return loadParams(); })
      .then(readOdo).then(readClock).then(clockAuto).then(statProbe).then(function () { if (!FW) fwLoad(); })
      .catch(function () { conn(false, 'Offline · tap'); });
  }
  start();
}
