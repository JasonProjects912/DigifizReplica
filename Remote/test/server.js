// Mock Digifiz Next web server: "/" (stock-like portal), "/ws", "/params", "/set_param"
const http = require('http'), fs = require('fs'), vm = require('vm'), path = require('path');
const { WebSocketServer } = require('ws');
vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../src/mock.js'), 'utf8'));
const dev = mockDevice(JSON.parse(fs.readFileSync(path.join(__dirname, 'params.json'), 'utf8')));
const portal = `<!DOCTYPE html><html><head><title>Digifiz</title><style>body{font-family:Arial;background:#fff}</style></head>
<body><h3>Stock portal</h3><div id="wsStatus">..</div>
<script>var wsHostStr="ws://"+document.location.host+"/ws";var socket=new WebSocket(wsHostStr);
socket.onopen=function(){document.getElementById('wsStatus').textContent='Connected'};
socket.onclose=function(){document.getElementById('wsStatus').textContent='Disconnected'};
setInterval(function(){document.getElementById('wsStatus').className='x'},500);</script>
<div id="About" style="display:none">Copyright 2021-2025<br><strong>4 MB legacy firmware / partition layout</strong> &mdash; v2.1.0<br></div></body></html>`;
// Simulated firmware: 'stock' (original page at /) or 'remote' (built-in Remote at /, original at /classic)
const FWS = { mode: 'stock', layout: 4, downUntil: 0, uploads: [] };
const REMOTE_ONLY = ['12-hour clock', 'Logo light', 'Overheat beeper', 'Engine size cc', 'Economy calibration %', 'Boost input', 'Boost mV at 0 psi', 'Boost mV at full scale', 'Boost full scale psi x10', 'Boost psi at low end x10', 'Overboost psi x10', 'Boost page b', 'Wideband input', 'Wideband mV at low end', 'Wideband mV at high end', 'Wideband AFR at low end x100', 'Wideband AFR at high end x100', 'Lean warning AFR x100', 'Lean warning above boost psi x10', 'Remote as home page', 'Fast log', 'Logo light shows check engine', 'Check engine start delay s'];
function paramsFor() { const j = dev.params(); if (FWS.mode === 'stock') j.params = j.params.filter(p => !REMOTE_ONLY.includes(p.name)); return j; }
const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/__st') { const q = JSON.parse(u.searchParams.get('set') || '{}'); Object.assign(dev.state, q); res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ inp: dev.state.inp, lamp: dev.state.lamp, flt: dev.state.flt })); }
  if (u.pathname === '/__fw') { if (u.searchParams.get('mode')) FWS.mode = u.searchParams.get('mode'); if (u.searchParams.get('layout')) FWS.layout = +u.searchParams.get('layout'); if (u.searchParams.get('about')) FWS.about = u.searchParams.get('about'); if (u.searchParams.get('drop')) FWS.dropNext = true; if (u.searchParams.get('display')) FWS.display = u.searchParams.get('display'); if (u.searchParams.get('apiDisplay')) FWS.apiDisplay = u.searchParams.get('apiDisplay') === '1'; if (u.searchParams.get('nvs')) FWS.noNvs = u.searchParams.get('nvs') === '0'; res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(FWS)); }
  if (Date.now() < FWS.downUntil && !u.pathname.startsWith('/__')) { res.writeHead(503); return res.end(); }
  let page = FWS.layout === 8 ? portal.replace('4 MB legacy firmware', '8 MB firmware') : portal;
  if (FWS.about === 'old') page = portal.replace('<strong>4 MB legacy firmware / partition layout</strong> &mdash; v2.1.0', 'OTA 2.0 Mb version v1.0.24');
  if (u.pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    return res.end(FWS.mode === 'remote' ? fs.readFileSync(path.join(__dirname, '../build/native/remote.html')) : page);
  }
  if (u.pathname === '/classic' && FWS.mode === 'remote') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end(page); }
  if (u.pathname === '/api/version' && FWS.mode === 'remote') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ project: 'Digifiz', version: 'remote-1.0', date: 'Dec 23 2026', layout_mb: FWS.layout, flash_mb: FWS.layout, slot: 'ota_0', edition: 'remote', trial: false, ...(FWS.apiDisplay === false ? {} : { display: (FWS.display || 'NEXT').toLowerCase() }), ...(FWS.noNvs ? {} : { nvs: { ok: true, used: dev.state.storeFull ? 378 : 214, free: dev.state.storeFull ? 126 : 290, avail: dev.state.storeFull ? 0 : 164, total: 504, store_bytes: 208, changed: 12, save: dev.state.lastSave || 'none' } }) })); }
  if (u.pathname === '/refiz_diagnostic' && req.method === 'GET') { const on = FWS.mode !== 'remote' && FWS.display === 'REFIZ'; if (FWS.display === 'ERR') { res.writeHead(500); return res.end(); } res.writeHead(on ? 200 : 404, { 'Content-Type': 'application/json' }); return res.end(on ? '{"enabled":false,"bit_count":520}' : ''); }
  if (u.pathname === '/oscilloscope_dump') { res.writeHead(FWS.layout === 8 ? (req.method === 'GET' ? 200 : 405) : 404); return res.end(); }
  if (u.pathname === '/update' && req.method === 'POST') {
    if (FWS.dropNext) { FWS.dropNext = false; FWS.drops = (FWS.drops || 0) + 1; let got = 0; req.on('data', c => { got += c.length; if (got > 50000) req.socket.destroy(); }); return; }
    const chunks = []; req.on('data', c => chunks.push(c)); req.on('end', () => {
      const b = Buffer.concat(chunks); FWS.uploads.push(b.length);
      if (b[0] !== 0xE9) { res.writeHead(400); return res.end("This isn't a firmware file."); }
      // Like firmware 1.2.3's /update: refuse a file that is clearly for another cluster type
      if (FWS.mode === 'remote' && FWS.apiDisplay !== false) {
        const t = /DFZ-DISPLAY-([A-Z0-9]+)/.exec(b.toString('latin1')), n = b.includes('rpmAlertColor_rU8'), r = b.includes('/refiz_diagnostic');
        const ft = t ? t[1] : n && !r ? 'NEXT' : r && !n ? 'REFIZ' : '';
        FWS.serverChecked = (FWS.serverChecked || 0) + 1;
        if (ft && ft !== (FWS.display || 'NEXT')) { res.writeHead(400); return res.end('This firmware is for a ReFIZ cluster, not this Digifiz Next. Its display wouldn\'t work here, so nothing was installed.'); }
      }
      res.writeHead(200); res.end('Firmware update complete, rebooting now!\n');
      FWS.mode = b.includes('DFZ-LAYOUT-') ? 'remote' : 'stock'; FWS.downUntil = Date.now() + 5000;
      wss.clients.forEach(c => c.terminate());
    }); return;
  }
  // Firmware 1.5.0's fast log (binary, see fastlog.h); 404 on stock firmware or when the test sets noFlog
  if (u.pathname === '/api/cel') { if (FWS.mode !== 'remote' || dev.state.noCel) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(dev.cel())); }
  if (u.pathname === '/api/flog') { if (FWS.mode !== 'remote' || dev.state.noFlog) { res.writeHead(404); return res.end('Not found'); }
    const ab = dev.flog(+u.searchParams.get('from') || 0, Math.min(400, +u.searchParams.get('max') || 250)); res.writeHead(200, { 'Content-Type': 'application/octet-stream' }); return res.end(Buffer.from(ab)); }
  if (u.pathname === '/params' && u.searchParams.get('type') === 'params') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(paramsFor())); }
  if (u.pathname === '/set_color_scheme' && req.method === 'POST') {
    const chunks = []; req.on('data', c => chunks.push(c)); req.on('end', () => {
      const row = JSON.parse(Buffer.concat(chunks).toString()).scheme[0];
      (dev.state.scheme = dev.state.scheme || [])[row.i] = row; dev.state.log.push('scheme ' + row.i + ' ' + row.end_segment);
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{"status":"ok"}');
    }); return;
  }
  if (u.pathname === '/set_param' && req.method === 'POST') {
    let b = ''; req.on('data', c => b += c); req.on('end', () => {
      try { const j = JSON.parse(b); if (dev.setParam(j.name, j.value)) { res.writeHead(200); return res.end('{"status":"ok"}'); } res.writeHead(404); res.end('Parameter not found'); }
      catch (e) { res.writeHead(400); res.end('bad'); }
    }); return;
  }
  if (u.pathname === '/__drive') { dev.state.drive = u.searchParams.get('on') === '1'; res.writeHead(200); return res.end('ok'); }
  if (u.pathname === '/__engine') { dev.state.engineOff = u.searchParams.get('off') === '1'; res.writeHead(200); return res.end('ok'); }
  if (u.pathname === '/__log') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ log: dev.state.log, mileage: dev.state.mileage, h: dev.state.h, m: dev.state.m, list: dev.list, scheme: dev.state.scheme || [] })); }
  res.writeHead(404); res.end();
});
const wss = new WebSocketServer({ noServer: true });
let conns = 0;
srv.on('upgrade', (req, sock, head) => { if (Date.now() < FWS.downUntil) return sock.destroy(); if (req.url === '/ws') wss.handleUpgrade(req, sock, head, ws => wss.emit('connection', ws)); else sock.destroy(); });
wss.on('connection', ws => {
  conns++; ws.on('close', () => conns--);
  ws.on('message', d => { let msg = ''; try { const j = JSON.parse(d); msg = j.msg || ''; } catch (e) {}
    dev.state.noStatus = FWS.mode === 'stock'; // the original firmware has no remote_status
    const out = msg.split('\n').filter(Boolean).map(l => dev.handle(l)).join('');
    ws.send(JSON.stringify({ name: 'digifizReply', msg: out }, null, '\t')); });
});
srv.listen(8765, () => console.log('mock on 8765'));
