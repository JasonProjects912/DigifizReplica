/* Simulated Digifiz Next: replies the way the firmware's protocol.c does. Used for the demo and for tests. */
function mockDevice(paramsJson) {
  var list = JSON.parse(JSON.stringify(paramsJson.params));
  var st = { mileage: 123456 * 3600, daily: [0, 0], h: 12, m: 0, log: [], up: 412.6,
    // Inputs pull to ground when active. Engine off: the 0.3 bar switch is closed (bit 1 low), the 1.8 bar one open (bit 2 high).
    inp: 0xFFFF & ~2, lamp: 8, flt: [0, 0, 0, 0], trip: [[12.3 * 3600, 38.5, 1520, 0], [842 * 3600, 44.1, 61200, 0]], noStatus: false,
    // Boost (status v4): peaks [since reset x10, rpm, all-time x10, rpm], overboost count, seconds in boost
    bpk: [0, 0, 0, 0], bov: 0, bt: 0, btf: 0, bOv: false, bLast: 0,
    // Wideband (status v6): leanest under boost [AFR x100, psi x10, rpm], lean warning count
    wbk: [0, 0, 0], wbn: 0, wbL: false, wbMs: 0, wbLast: 0 };
  function p(name) { for (var i = 0; i < list.length; i++) if (list[i].name === name) return list[i]; return null; }
  function pv(name, v) { var x = p(name); if (!x) return 0; if (v !== undefined) x.value = v; return Number(x.value); }
  function f3(v) { return v.toFixed(3) + '\n'; }
  var R = { 1: ['PARAMETER_SPEEDCOEEFICIENT', 'Speed coefficient'], 22: ['PARAMETER_RPMCOEFFICIENT', 'RPM Coefficient'],
    13: ['PARAMETER_AUTO_BRIGHTNESS', 'Auto brightness'], 14: ['PARAMETER_BRIGHTNESS_LEVEL', 'Brightness level'],
    15: ['PARAMETER_TANK_CAPACITY', 'Fuel tank capacity'], 5: ['PARAMETER_TANKMINRESISTANCE', 'Fuel tank min. resistance'],
    6: ['PARAMETER_TANKMAXRESISTANCE', 'Fuel tank max. resistance'] };
  function boostNow() {
    var t = (Date.now() / 1000) % 9, j = (Math.random() - 0.5) * 0.3;
    if (st.engineOff) return 0;
    if (t < 4) return -7.4 + j;
    if (t < 5.2) return -7.4 + (t - 4) / 1.2 * 14.7;
    if (t < 6.4) return 7.3 + j;
    if (t < 7) return -9.5;
    return -9.5 + (t - 7) / 2 * 2.1;
  }
  function adc() {
    var psi = boostNow(), vh = pv('Barometer V high'), v;
    if (vh > 2.8) v = 0.33 + (psi + 15) / 30 * 2.64 + 0.01;
    else if (vh > 2.35) v = 0.33 + (psi + 30) / 60 * 2.64 + 0.01;
    else v = ((psi + 12.2) * 6.89476 - 1.1) / 62.88 * 0.6 + 0.02;
    var raw = Math.max(0, Math.min(4095, v / 3.3 * 4095));
    return 'ADC:\n' + [1820, 2110, 960, 0, 3905, 1490, 2048, raw].map(f3).join('');
  }
  // Simulated drive through 5 gears: 6 s steady per gear, 2 s clutch-in shift (rpm falls, speed holds)
  var GR = [6.2, 11.0, 17.2, 22.7, 27.9];
  function driveNow() {
    var t = (Date.now() / 1000) % 40, g = Math.floor(t / 8), ph = t - g * 8, mi = pv('Miles option') === 1;
    var k = GR[g] / 1000 * (mi ? 1 : 1.609), rpm = 2200 + ph * 180 + (Math.random() - 0.5) * 40;
    if (ph > 6) { var base = 2200 + 6 * 180; return { rpm: base - (ph - 6) * 700, spd: Math.round(base * k) }; }
    return { rpm: rpm, spd: Math.round(rpm * k) };
  }
  // The pin sees an AEM 0-15 psi output (0.5-4.5 V) through a 10k/15k divider; boostOff shifts it like a sensor offset.
  // The reading then goes through the cluster's calibration the way boost.c does it.
  function boostSim(rpm) {
    var now = Date.now(), dt = st.bLast ? Math.min(1, (now - st.bLast) / 1000) : 0; st.bLast = now;
    if (!pv('Boost input')) { st.bOv = false; return { bst: -999, bmv: 0, bon: 0 }; }
    var psi = st.boostPsi != null ? st.boostPsi : Math.max(0, Math.min(12, (rpm - 1800) / 1500 * 8)),
      mv = st.boostMv != null ? st.boostMv : Math.round(300 + psi / 15 * 2400 + (st.boostOff || 0)),
      lo = pv('Boost mV at 0 psi'), hi = pv('Boost mV at full scale'), fs = pv('Boost full scale psi x10') / 10, w = pv('Overboost psi x10');
    if (hi <= lo + 10 || mv + 60 < lo || mv > hi + 60) { st.bOv = false; return { bst: -999, bmv: mv, bon: 0 }; }
    var plo = (pv('Boost psi at low end x10') || 0) / 10; // like the firmware: 0, or negative for a gauge that reads vacuum
    var p = Math.max(plo, plo + (mv - lo) * (fs - plo) / (hi - lo)), p10 = Math.round(p * 10);
    if (p10 >= 10) { st.btf += dt; if (st.btf >= 1) { st.bt += Math.floor(st.btf); st.btf %= 1; } }
    if (p10 > st.bpk[0]) { st.bpk[0] = p10; st.bpk[1] = Math.round(rpm); }
    if (p10 > st.bpk[2]) { st.bpk[2] = p10; st.bpk[3] = Math.round(rpm); }
    if (!w) st.bOv = false; else if (!st.bOv && p10 > w) { st.bOv = true; st.bov++; } else if (st.bOv && p10 + 5 < w) st.bOv = false;
    return { bst: Math.round(p * 100) / 100, bmv: mv, bon: st.bOv ? 1 : 0 };
  }
  // Status v5 "sg": the segments the cluster lights, built with the firmware's own number rules (glyph bit0 f ... bit5 a, bit6 g)
  var GL = [63, 24, 118, 124, 89, 109, 111, 56, 127, 125], GM = 64, GB = 79;
  function gd(n) { return GL[Math.floor(Math.abs(n)) % 10]; }
  function mnum(n) {
    n = Math.trunc(n);
    if (n >= 0) { n = Math.min(n, 9999); return n >= 1000 ? [gd(n / 1000), gd(n / 100), gd(n / 10), gd(n)] : [0, gd(n / 100), gd(n / 10), gd(n)]; }
    var a = Math.min(-n, 9999); return a >= 1000 ? [gd(a / 1000), gd(a / 100), gd(a / 10), gd(a)] : a >= 100 ? [GM, gd(a / 100), gd(a / 10), gd(a)] : [0, GM, gd(a / 10), gd(a)];
  }
  function segs(o, bs, ws) {
    var fa = pv('Fahreheit option') === 1, ga = pv('Gallons option') === 1, mpg = pv('MPG option') === 1, mi = pv('Miles option') === 1;
    var sp = Math.floor(o.spd), out = sp >= 100 ? [gd(sp / 100), gd(sp / 10), gd(sp)] : sp >= 10 ? [0, gd(sp / 10), gd(sp)] : [0, 0, gd(sp)];
    var od = String(Math.floor(o.odo / 3600) % 1000000); od = ('      ' + od).slice(-6);
    for (var i = 0; i < 6; i++) out.push(od[i] === ' ' ? 0 : GL[+od[i]]);
    var h = st.h || 0, m = st.m || 0; if (pv('12-hour clock') === 1) h = h % 12 || 12;
    out.push(h >= 10 ? gd(h / 10) : 0, gd(h), gd(m / 10), gd(m), 3);
    var pg = o.mfa, t = st.trip[pv('MFA block ind.') || 0], dg = [0, 0, 0, 0], dots = 0, ind = 0, deg = function (x) { return fa ? x * 9 / 5 + 32 : x; };
    if (pg === 0) { var th = Math.floor(t[2] / 3600), tm = Math.floor(t[2] % 3600 / 60); dg = [th >= 10 ? gd(th / 10) : GL[0], gd(th), gd(tm / 10), gd(tm)]; dots = 3; ind = 1; }
    else if (pg === 1) { dg = mnum(t[0] / 3600); ind = 2; }
    else if (pg === 2) { dg = mnum((mpg ? (t[3] > 0 ? 235.215 / t[3] : 0) : t[3]) * 100); dots = 4; ind = 12; }
    else if (pg === 3) { dg = mnum(Math.abs(t[1])); ind = 16; }
    else if (pg === 4) { dg = mnum(deg(o.oil)); ind = 32; }
    else if (pg === 5) { dg = mnum(deg(o.amb)); ind = 64; }
    else if (pg === 7) {
      var L = pv('Boost page b') !== 0;
      if (!bs || bs.bst <= -900) dg = [L ? GB : 0, GM, GM, GM];
      else { var n = Math.min(9999, Math.round((mi ? bs.bst : bs.bst * 0.0689476) * 100)); dg = mnum(n); if (n < 1000 && L) dg[0] = GB; dots = 4; }
    }
    else if (pg === 8) {
      if (!ws || ws.wbs !== 2) dg = [mi ? GM : 7, GM, GM, GM];
      else { dg = mnum(Math.round((mi ? ws.wb : ws.wb / 14.7) * 100)); if (!mi) dg[0] = 7; dots = 4; }
    }
    out = out.concat(dg, [dots, ind]);
    var fx = ga ? o.fuel / 3.785 : o.fuel, fv = Math.min(99, Math.floor(fx));
    out.push(fv >= 10 ? gd(fv / 10) : 0, gd(fv), fx < (ga ? pv('Low fuel threshold (gal)') : pv('Low fuel threshold (L)')) ? 63 : 0);
    return out;
  }
  // A wideband controller's 0-5 V output (AEM: 0.5-4.5 V = 8.5-18.0 AFR) through a 10k/15k divider, read like wideband.c
  function wbSim(rpm, bs) {
    var now = Date.now(), dt = st.wbLast ? Math.min(1000, now - st.wbLast) : 0; st.wbLast = now;
    if (!pv('Wideband input')) { st.wbL = false; st.wbMs = 0; return { wb: -999, wbs: 0, wbmv: 0, wbl: 0 }; }
    var psi = bs && bs.bst > -900 ? bs.bst : null;
    var a = st.afrSet != null ? st.afrSet : (psi != null && psi > 1 ? 11.8 : 14.7) + (Math.random() - 0.5) * 0.1;
    var mv = st.wbMv != null ? st.wbMv : Math.round(300 + (a - 8.5) / 9.5 * 2400);
    var lo = pv('Wideband mV at low end'), hi = pv('Wideband mV at high end'), alo = pv('Wideband AFR at low end x100') / 100, ahi = pv('Wideband AFR at high end x100') / 100;
    // Like the firmware: nothing is read without a tach signal (engine off); with the engine running, under the low end
    // is warming up for the first minute, then no signal
    if (rpm < 300) { st.wbLow = 0; st.wbL = false; st.wbMs = 0; return { wb: -999, wbs: 1, wbmv: mv, wbl: 0 }; }
    var warm = st.wbWarmMs != null ? st.wbWarmMs : 60000;
    if (mv + 60 < lo) { st.wbLow = Math.min(warm, (st.wbLow || 0) + dt); st.wbL = false; st.wbMs = 0; return { wb: -999, wbs: st.wbLow < warm ? 1 : 3, wbmv: mv, wbl: 0 }; }
    st.wbLow = 0;
    if (mv > hi + 60) { st.wbL = false; st.wbMs = 0; return { wb: -999, wbs: 3, wbmv: mv, wbl: 0 }; }
    var afr = Math.max(alo, Math.min(ahi, alo + (mv - lo) * (ahi - alo) / (hi - lo))), a100 = Math.round(afr * 100);
    var lb = Math.max(10, pv('Lean warning above boost psi x10')), boosted = psi != null && psi * 10 >= lb, lim = pv('Lean warning AFR x100');
    if (boosted && a100 > st.wbk[0]) st.wbk = [a100, Math.round(psi * 10), Math.round(rpm)];
    if (!lim || !boosted) { st.wbL = false; st.wbMs = 0; }
    else if (!st.wbL) { if (a100 > lim) { st.wbMs += dt; if (st.wbMs >= 500) { st.wbL = true; st.wbn++; } } else st.wbMs = 0; }
    else if (a100 + 20 < lim) { st.wbL = false; st.wbMs = 0; }
    return { wb: Math.round(afr * 100) / 100, wbs: 2, wbmv: mv, wbl: st.wbL ? 1 : 0 };
  }
  // Outside temperature like the firmware: the sensor's resistance, read through the cluster's own NTC settings.
  // ambTrue (deg C) with ambSens [R25, beta] models a real sensor (an MK3 one by default); without it the
  // reading is ambSet (or 4.5) and the resistance is what the current settings make of it.
  function ambNow() {
    var r25 = pv('Air default resistance'), b = pv('Air thermistor beta'), K = function (c) { return c + 273.15; };
    if (st.flt && st.flt[3]) return { amb: st.ambSet != null ? st.ambSet : 4.5, ar: NaN };
    if (st.ambTrue == null) { var a = st.ambSet != null ? st.ambSet : 4.5; return { amb: a, ar: r25 > 0 && b > 0 ? r25 * Math.exp(b * (1 / K(a) - 1 / 298.15)) : NaN }; }
    var sn = st.ambSens || [3000, 3600], ar = sn[0] * Math.exp(sn[1] * (1 / K(st.ambTrue) - 1 / 298.15));
    var x = r25 > 0 && b > 0 ? Math.log(ar / r25) / b + 1 / 298.15 : 0;
    return { amb: x > 0 ? Math.round((1 / x - 273.15) * 10) / 10 : -60, ar: ar };
  }
  // Check engine light like cel.c: the ECU's wire read 32 times a second, judged once the engine has run for the start
  // delay. st.mil is what the ECU does with the engine running: 'off' (default), 'on' or 'flash'; with the engine
  // off it lights it to check the bulb (st.milKeyOff: it doesn't). The log is st.celLog, as /api/cel sends it.
  var CS = { hist: [], t: 0, raw: false, rawSince: 0, wire: false, judged: false, run: 0, lastEdge: 0, edges: [], state: 0, wait: 0, fi: -1, fs: 0, rpm: 0, ctx: null };
  st.celLog = []; st.celSteady = 1;
  function milLit(t, rpm) { return rpm < 300 ? !st.milKeyOff : st.mil === 'on' || (st.mil === 'flash' && Math.floor(t / 500) % 2 === 0); }
  function celAdd(s, fl) {
    var n = new Date(), c = CS.ctx || {};
    st.celLog.push([Date.UTC(n.getFullYear(), n.getMonth(), n.getDate(), n.getHours(), n.getMinutes(), n.getSeconds()) / 1000, Math.floor(st.mileage / 3600), s, fl,
      Math.round(CS.rpm), Math.round((c.spd || 0) * 10), c.bst != null && c.bst > -900 ? Math.round(c.bst * 10) : -32768, c.wb != null && c.wb > 0 ? Math.round(c.wb * 10) : 0, 0]);
    if (st.celLog.length > 16) st.celLog.shift();
    return st.celLog[st.celLog.length - 1];
  }
  function celSteadyIs(s, fl) { if (s !== st.celSteady) { st.celSteady = s; celAdd(s, fl); } }
  function celStep(t, rpm) {
    var raw = milLit(t, rpm), edge = false;
    if (raw !== CS.raw) { CS.raw = raw; CS.rawSince = t; }
    if (raw !== CS.wire && t - CS.rawSince >= 90) { CS.wire = raw; edge = true; }
    if (rpm < 300) { if (CS.state === 3 && CS.fi) CS.fi[8] = Math.max(1, Math.round((CS.lastEdge - CS.fs) / 1000)); CS.state = 0; CS.judged = false; CS.run = 0; CS.edges = []; CS.wait = 0; CS.fi = null; return; }
    if (edge) CS.lastEdge = t;
    var settled = t - CS.lastEdge, delay = (pv('Check engine start delay s') || 5) * 1000;
    if (!CS.judged) {
      if (CS.run < delay) CS.run += 31;
      if (CS.run < delay) { var left = delay - CS.run; if (settled < 2500 && 2500 - settled > left) left = 2500 - settled; CS.state = 0; CS.wait = Math.ceil(left / 100); CS.edges = []; return; }
    }
    if (edge) { CS.edges.push(t); if (CS.edges.length > 3) CS.edges.shift(); }
    var inW = CS.edges.filter(function (e) { return t - e <= 4000; });
    if (CS.state !== 3 && inW.length >= 3) { CS.state = 3; CS.fs = inW[0]; CS.fi = celAdd(3, CS.judged ? 0 : 1); CS.judged = true; CS.wait = 0; return; }
    if (settled >= 2500) {
      var s = CS.wire ? 2 : 1;
      if (CS.state === 3) { if (CS.fi) CS.fi[8] = Math.max(1, Math.round((CS.lastEdge - CS.fs) / 1000)); CS.fi = null; CS.edges = []; }
      CS.state = s; celSteadyIs(s, CS.judged ? 0 : 1); CS.judged = true; CS.wait = 0;
    } else if (!CS.judged) { CS.state = 0; CS.wait = Math.ceil((2500 - settled) / 100); }
  }
  function celSim(rpm, ctx) {
    var now = Date.now();
    if (rpm != null) CS.rpm = rpm; if (ctx) CS.ctx = ctx;
    if (!CS.t || now - CS.t > 20000) CS.t = now - 31;
    for (var t = CS.t + 31; t <= now; t += 31) {
      var was = CS.state; celStep(t, CS.rpm); CS.t = t;
      if (CS.state !== was) { CS.hist.push([t, CS.state]); if (CS.hist.length > 200) CS.hist.shift(); }
    }
  }
  // For the fast log, which builds its readings later: the state at a past moment
  function celAt(ms) { var s = CS.state; for (var i = CS.hist.length - 1; i >= 0; i--) { if (CS.hist[i][0] <= ms) return CS.hist[i][1]; s = i ? CS.hist[i - 1][1] : 0; } return s; }
  function celJson() { celSim(); return { v: 1, state: CS.state, wire: CS.wire ? 1 : 0, wait: CS.wait, delay: pv('Check engine start delay s') || 5, log: st.celLog.map(function (e) { return e.slice(); }) }; }
  function handle(line) {
    st.log.push(line);
    var a = String(line).trim().split(/\s+/), n = parseInt(a[0], 10), v = parseInt(a[1], 10) || 0;
    // Like protocol.c: a command with no space and value is ignored (only "backup" is allowed alone)
    if (String(line).trim().indexOf(' ') < 0 && String(line).trim() !== 'backup') return '';
    if (a[0] === 'adc') return adc();
    if (a[0] === 'remote_status') {
      if (st.noStatus) return '';
      var dv = st.drive ? driveNow() : { rpm: st.engineOff ? 0 : 820 + (Math.random() - 0.5) * 20, spd: 0 }, r1 = function (x) { return Math.round(x * 10) / 10; };
      var sv = st.statusV || 8, am = ambNow(), bs = sv >= 4 ? boostSim(dv.rpm) : null, ws = sv >= 6 ? wbSim(dv.rpm, bs) : null;
      if (st.spdSet != null) dv.spd = st.spdSet;
      if (sv >= 8) celSim(dv.rpm, { spd: dv.spd, bst: bs && bs.bst, wb: ws && ws.wbs === 2 ? ws.wb : 0 });
      // Like the firmware: overboost shows the boost page, then goes back to the page you were on
      // Like the firmware: a warning shows its page (lean under boost ahead of overboost), then the MFA goes back
      var want = ws && ws.wbl ? 8 : bs && bs.bon ? 7 : null, cur = pv('MFA function state');
      if (want != null) { if (st.mfaBefore == null) st.mfaBefore = cur; pv('MFA function state', want); }
      else if (st.mfaBefore != null) { if (cur === 7 || cur === 8) pv('MFA function state', st.mfaBefore); st.mfaBefore = null; }
      var o = { spd: dv.spd, oil: st.oilSet != null ? st.oilSet : r1(92 + (Math.random() - 0.5)), amb: am.amb,
        fuel: st.fuelSet != null ? st.fuelSet : Math.round(pv('Fuel tank capacity') * 0.62), odo: st.mileage, mfa: pv('MFA function state') || 0 };
      return JSON.stringify({ v: sv, rpm: Math.round(dv.rpm), spd: o.spd, cool: r1(88 + (Math.random() - 0.5)), oil: o.oil, amb: o.amb,
        fuel: o.fuel, odo: st.mileage, up: st.up, in: st.inp, lamp: st.lamp, flt: st.flt, trip: st.trip,
        blk: pv('MFA block ind.') || 0, map: pv('Consumption sensor option') === 1 ? 35.2 : -1, econ: 0,
        mfa: sv >= 3 ? pv('MFA function state') || 0 : undefined, clk: sv >= 3 ? (st.h || 0) * 60 + (st.m || 0) : undefined,
        bst: bs ? bs.bst : undefined, bmv: bs ? bs.bmv : undefined, bpk: bs ? st.bpk : undefined, bov: bs ? st.bov : undefined, bt: bs ? st.bt : undefined, bon: bs ? bs.bon : undefined,
        wb: ws ? ws.wb : undefined, wbs: ws ? ws.wbs : undefined, wbmv: ws ? ws.wbmv : undefined, wbk: ws ? st.wbk : undefined, wbn: ws ? st.wbn : undefined, wbl: ws ? ws.wbl : undefined,
        ar: sv >= 7 ? (isFinite(am.ar) ? Math.round(am.ar) : -999) : undefined,
        cel: sv >= 8 ? CS.state : undefined, celw: sv >= 8 ? (CS.wire ? 1 : 0) : undefined, celt: sv >= 8 ? CS.wait : undefined,
        sg: sv >= 5 ? segs(o, bs, ws) : undefined }) + '\n';
    }
    if (a[0] === 'ntc_r') { var nr = ambNow().ar; return 'NTC_RESISTANCES_OHM:\nAmbient:\n' + (isFinite(nr) ? f3(nr) : 'nan\n') + 'Oil:\n' + f3(1200) + 'Coolant:\n' + f3(180); }
    if (a[0] === 'about') return 'Digifiz Next (demo)\nFirmware v1.0.24-remote-1.4.0\n';
    if (a[0] === 'cel_clear') { if ((st.statusV || 8) < 8) return ''; st.celLog = []; if (CS.state === 1 || CS.state === 2) st.celSteady = CS.state; CS.fi = null; return 'cel_clear ok\n'; }
    if (a[0] === 'wb_reset') { if ((st.statusV || 6) < 6) return ''; st.wbk = [0, 0, 0]; st.wbn = 0; return 'wb_reset ok\n'; }
    if (a[0] === 'boost_reset') { if ((st.statusV || 6) < 4) return ''; st.bpk[0] = st.bpk[1] = 0; st.bov = 0; st.bt = 0; st.btf = 0; if (v === 1) st.bpk[2] = st.bpk[3] = 0; return 'boost_reset ok\n'; }
    if (a[0] === 'beep_test') { if ((st.statusV || 2) < 2) return ''; st.beeps = (st.beeps || 0) + 1; return 'beep_test ok\n'; }
    if (a[0] === 'set_c_back') { if (a.length < 4) return 'Invalid color format.\n'; pv('Back R color', +a[1]); pv('Back G color', +a[2]); pv('Back B color', +a[3]); return 'Successfully set new colors.\n'; }
    if (isNaN(n)) return a[0] === 'help' ? 'Digifiz Next (demo)\n' : '';
    if (n < 128) {
      if (n === 11) { st.mileage = v * 3600; return 'PARAMETER_MILEAGE\n'; }
      if (n === 12) { st.daily[0] = v; return 'PARAMETER_DAILY_MILEAGE\n'; }
      if (n === 28) return 'PARAMETER_COMMAND_MFA_RESET\n';
      if (n === 29) {
        var nx = pv('MFA function state') + 1, bo = pv('Boost input') > 0, wo = pv('Wideband input') > 0;
        pv('MFA function state', nx === 6 ? (bo ? 7 : wo ? 8 : 0) : nx === 8 ? (wo ? 8 : 0) : nx > 5 ? 0 : nx); return 'PARAMETER_COMMAND_MFA_MODE\n';
      }
      if (n === 30) return 'PARAMETER_COMMAND_MFA_BLOCK\n';
      if (R[n]) { pv(R[n][1], n === 14 ? Math.min(v, 70) : v); return R[n][0] + '\n'; }
      return '';
    }
    if (n === 255) { st.h = v; return 'PARAMETER_SET_HOUR\n'; }
    if (n === 254) { st.m = v; return 'PARAMETER_SET_MINUTE\n'; }
    if (n === 253) { st.daily[0] = 0; return 'PARAMETER_RESET_DAILY_MILEAGE\n'; }
    if (n === 252) return 'PARAMETER_RESET_DIGIFIZ\n';
    if (n === 230) { st.lastSave = st.storeFull ? 'failed' : 'stored'; return st.storeFull ? 'PARAMETER_STORE_FAILED\n' : 'PARAMETER_SAVE_PARAMS\n'; }
    var mi = pv('Miles option') === 1, j = function (x) { return x + (Math.random() - 0.5) * x * 0.02; };
    if (st.drive && (n === 245 || n === 246)) { var dv = driveNow(); return n === 245 ? 'PARAMETER_GET_RPM\n' + f3(dv.rpm) : 'PARAMETER_GET_SPEED\n' + f3(dv.spd); }
    if (n === 246) return 'PARAMETER_GET_SPEED\n' + f3(0);
    if (n === 245) return 'PARAMETER_GET_RPM\n' + f3(j(820) * pv('RPM Coefficient') / 1500);
    if (n === 250) return 'PARAMETER_GET_COOLANT_TEMPERATURE\n' + f3(j(88));
    if (n === 249) return 'PARAMETER_GET_OIL_TEMPERATURE\n' + f3(j(92));
    if (n === 248) return 'PARAMETER_GET_AMBIENT_TEMPERATURE\n' + f3(ambNow().amb);
    if (n === 247) return 'PARAMETER_GET_FUEL_IN_TANK\n' + f3(pv('Fuel tank capacity') * 0.62);
    if (n === 238) return 'PARAMETER_GET_HOUR\n' + st.h + '\n';
    if (n === 237) return 'PARAMETER_GET_MINUTE\n' + st.m + '\n';
    var r = n - 128;
    if (r === 11) return 'PARAMETER_MILEAGE\n' + st.mileage + '\n';
    if (r === 12) return 'PARAMETER_DAILY_MILEAGE\n' + st.daily[0] + '\n';
    if (R[r]) return R[r][0] + '\n' + f3(pv(R[r][1]));
    return '';
  }
  // Fast log like fastlog.c: 100 readings a second in a 3000-reading ring, built from the simulated drive
  var FLm = { buf: [], head: 0, last: 0, t0: 0 };
  // Fast-log readings for a 40 s loop: a pull through three gears (0-12 s), a lift with fuel cut
  // (12-19 s, the wideband pegs lean) and cruise (19-40 s). Speed is in the cluster's units, like the firmware.
  function flAt(ms) {
    var t = (ms / 1000) % 40, n = Math.random() - 0.5, rpm, psi, afr, kmh;
    if (t < 12) {
      var g = Math.floor(t / 4), ph = t - g * 4;
      rpm = ph < 3.6 ? 2400 + ph * 1100 : 6360 - (ph - 3.6) * 7000;
      psi = Math.max(0, Math.min(12, (rpm - 1800) / 1500 * 4)); afr = 11.6 + (rpm - 3000) / 4000 * 0.8;
      kmh = Math.min(rpm, 6360) * GR[g + 1] / 1000 * 1.609;
    } else if (t < 19) { var d = (t - 12) / 7; rpm = 4200 - d * 1800; psi = 0; afr = d < 0.85 ? 18 : 14.7; kmh = rpm * GR[3] / 1000 * 1.609; }
    else { rpm = 2400; psi = 0; afr = 14.7; kmh = 2400 * GR[3] / 1000 * 1.609; }
    if (!st.drive) { rpm = st.engineOff ? 0 : 820; psi = 0; afr = 14.7; kmh = 0; }
    rpm += n * 40; if (psi > 0) psi += n * 0.1; if (afr < 18) afr += n * 0.1;
    var spd = pv('Miles option') === 1 ? kmh * 0.6214 : kmh;
    var bOn = pv('Boost input') > 0, wOn = pv('Wideband input') > 0;
    var bmv = bOn ? Math.round(300 + Math.max(0, psi) / 15 * 2400) : 0, wmv = wOn ? Math.round(300 + (afr - 8.5) / 9.5 * 2400) : 0;
    return { t: ms - FLm.t0 + 5000, rpm: Math.max(0, Math.round(rpm)), spd10: Math.round(spd * 10), bst: bOn ? Math.round(Math.max(0, psi) * 100) : -32768,
      afr: wOn ? Math.round(afr * 100) : 0, bmv: (bmv & 4095) | ((st.statusV || 8) >= 8 ? celAt(ms) << 12 : 0), wmv: (wmv & 4095) | ((wOn ? 2 : 0) << 12) };
  }
  function flog(from, max) {
    if ((st.statusV || 8) >= 8) celSim();
    var on = pv('Fast log') === 1, now = Date.now(), cap = on ? (st.flCap != null ? st.flCap : 3000) : 0;
    if (on && cap && !FLm.last) { FLm.last = now; FLm.t0 = now; }
    if (on && cap) {
      var n = Math.floor((now - FLm.last) / 10);
      if (n > cap) { FLm.head += n - cap; FLm.buf = []; FLm.last += (n - cap) * 10; n = cap; }
      for (var i = 0; i < n; i++) { FLm.last += 10; FLm.buf.push(flAt(FLm.last)); FLm.head++; }
      if (FLm.buf.length > cap) FLm.buf.splice(0, FLm.buf.length - cap);
    }
    var h = FLm.head, oldest = h - FLm.buf.length; from = Math.max(oldest, Math.min(h, from)); var c = Math.max(0, Math.min(max, h - from));
    var ab = new ArrayBuffer(24 + c * 16), v = new DataView(ab);
    [68, 70, 76, 49].forEach(function (x, i) { v.setUint8(i, x); });
    v.setUint32(4, h, true); v.setUint32(8, from, true); v.setUint16(12, c, true); v.setUint16(14, on ? cap : 0, true); v.setUint16(16, 16, true);
    v.setUint16(18, (on ? 1 : 0) | (on && !cap ? 2 : 0), true); v.setUint32(20, 120000, true);
    for (var k = 0; k < c; k++) {
      var s = FLm.buf[from - oldest + k], o = 24 + k * 16;
      v.setUint32(o, s.t >>> 0, true); v.setUint16(o + 4, s.rpm, true); v.setUint16(o + 6, s.spd10, true); v.setInt16(o + 8, s.bst, true);
      v.setUint16(o + 10, s.afr, true); v.setUint16(o + 12, s.bmv, true); v.setUint16(o + 14, s.wmv, true);
    }
    st.flogCalls = (st.flogCalls || 0) + 1;
    return ab;
  }
  return {
    state: st, list: list, handle: handle, flog: flog, cel: celJson,
    params: function () { return { params: JSON.parse(JSON.stringify(list)) }; },
    setParam: function (name, value) { var x = p(name); if (!x) return false; x.value = Number(value); st.log.push('set_param ' + name + '=' + value); return true; }
  };
}
function mockEnv(dev, onPortal) {
  // Settings storage readout (firmware 1.5.1): a cluster with plenty of room, or a full one with storeFull
  function mockNvs(s) { return { ok: true, used: s.storeFull ? 378 : 214, free: s.storeFull ? 126 : 290, avail: s.storeFull ? 0 : 164, total: 504, store_bytes: 208, changed: 12, save: s.lastSave || 'none' }; }
  function later(f) { return new Promise(function (res, rej) { setTimeout(function () { try { res(f()); } catch (e) { rej(e); } }, 60 + Math.random() * 90); }); }
  return {
    connect: function (onState) { return later(function () { onState(true); }); },
    send: function (c) { return later(function () { return dev.handle(c); }); },
    params: function () { return later(dev.params); },
    flog: function (from, max) { return later(function () { if (dev.state.noFlog) throw new Error('404'); return dev.flog(from, max); }); },
    cel: function () { return later(function () { if (dev.state.noCel) throw new Error('404'); return dev.cel(); }); },
    setParam: function (n, v) { return later(function () { if (!dev.setParam(n, v)) throw new Error('404'); return 'ok'; }); },
    portal: function () { if (onPortal) onPortal(); },
    setColorScheme: function (row) { return later(function () { (dev.state.scheme = dev.state.scheme || [])[row.i] = row; dev.state.log.push('scheme ' + row.i + ' ' + row.end_segment); return 'ok'; }); },
    fwInfo: function () { return later(function () { return { version: 'remote-1.0', layout: 4, remote: true, nvs: mockNvs(st) }; }); },
    fwUpload: function (f, onProgress) {
      return new Promise(function (res) {
        var p = 0, t = setInterval(function () { p += 10; onProgress(Math.min(p, 100)); if (p >= 100) { clearInterval(t); res('Firmware update complete, rebooting now!'); } }, 200);
      });
    },
    fwAwait: function () { return new Promise(function (res) { setTimeout(res, 2500); }); }
  };
}
