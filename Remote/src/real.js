/* Talks to the real cluster: WebSocket /ws for commands, /params and /set_param for settings. */
function realEnv(opt) {
  var ws = null, q = [], busy = null, timer = 0;
  function fail(e) { if (busy) { clearTimeout(timer); busy.rej(e); busy = null; } while (q.length) q.shift().rej(e); }
  function pump() {
    if (busy || !q.length || !ws || ws.readyState !== 1) return;
    busy = q.shift();
    ws.send(JSON.stringify({ name: 'remote', msg: busy.c + '\n' }));
    timer = setTimeout(function () { var b = busy; busy = null; b.rej(new Error('timeout')); pump(); }, 3000);
  }
  function ok(r) { if (!r.ok) throw new Error(r.status); return r; }
  return {
    connect: function (onState) {
      try { if (window.socket) { window.socket.onclose = window.socket.onmessage = window.socket.onerror = null; window.socket.close(); } } catch (e) {}
      try { if (ws) { ws.onclose = null; ws.close(); } } catch (e) {}
      return new Promise(function (res, rej) {
        ws = new WebSocket('ws://' + location.host + '/ws');
        var opened = false;
        ws.onopen = function () { opened = true; onState(true); res(); pump(); };
        ws.onclose = function () { fail(new Error('closed')); onState(false); if (!opened) rej(new Error('closed')); };
        ws.onerror = function () { if (!opened) rej(new Error('ws')); };
        ws.onmessage = function (e) {
          if (!busy) return;
          var m = '';
          try { m = JSON.parse(e.data).msg || ''; } catch (x) { m = String(e.data); }
          clearTimeout(timer); var b = busy; busy = null; b.res(m); pump();
        };
      });
    },
    send: function (c) { return new Promise(function (res, rej) { q.push({ c: c, res: res, rej: rej }); pump(); }); },
    params: function () { return fetch('/params?type=params', { cache: 'no-store' }).then(ok).then(function (r) { return r.json(); }); },
    cel: function () { return fetch('/api/cel', { cache: 'no-store' }).then(ok).then(function (r) { return r.json(); }); },
    flog: function (from, max) { return fetch('/api/flog?from=' + from + '&max=' + max, { cache: 'no-store' }).then(ok).then(function (r) { return r.arrayBuffer(); }); },
    setParam: function (name, value) {
      return fetch('/set_param', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: name, value: value }) }).then(ok);
    },
    portal: function () { if (opt && opt.portal) location.href = opt.portal; else location.reload(); },
    // One row of the per-segment colour table, the way the original page sends it
    setColorScheme: function (row) {
      return fetch('/set_color_scheme', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ scheme: [row] }) }).then(ok);
    },
    // Firmware: version and layout, upload, and waiting for the restart
    fwInfo: function () {
      return fetch('/api/version', { cache: 'no-store' }).then(ok).then(function (r) { return r.json(); })
        // Remote builds before 1.2.3 don't report a display; they were only ever built for the Digifiz Next
        .then(function (j) { return { version: j.version, layout: j.layout_mb, remote: true, display: String(j.display || 'NEXT').toUpperCase(), nvs: j.nvs || null }; })
        .catch(function () {
          var st = window.__drStock;
          // Original firmware: only the ReFIZ build has this read-only diagnostics page
          var disp = fetch('/refiz_diagnostic', { cache: 'no-store' }).then(function (r) { return r.ok ? 'REFIZ' : r.status === 404 ? 'NEXT' : ''; }, function () { return ''; });
          if (st && st.layout) return disp.then(function (d) { return { version: st.version, layout: st.layout, remote: false, display: d }; });
          // Only the 8 MB build has this address; a HEAD request doesn't run it
          return Promise.all([disp, fetch('/oscilloscope_dump', { method: 'HEAD', cache: 'no-store' })]).then(function (x) {
            return { version: st ? st.version : '', layout: x[1].status === 405 || x[1].ok ? 8 : 4, remote: false, guess: true, display: x[0] };
          });
        });
    },
    fwUpload: function (f, onProgress) {
      return new Promise(function (res, rej) {
        var x = new XMLHttpRequest();
        x.upload.onprogress = function (e) { if (e.lengthComputable) onProgress(Math.round(e.loaded / e.total * 100)); };
        x.onload = function () { if (x.status === 200) res(x.responseText); else rej(new Error(x.responseText || 'Error ' + x.status)); };
        x.onerror = function () { var e = new Error('The upload was interrupted. Check the Wi-Fi and try again.'); e.net = true; rej(e); };
        x.open('POST', '/update'); x.send(f);
      });
    },
    // Waits for the cluster to come back (either firmware serves /params), then opens its page
    fwAwait: function () {
      return new Promise(function (res, rej) {
        var t0 = Date.now();
        setTimeout(function poll() {
          fetch('/params?type=params', { cache: 'no-store' }).then(ok).then(function () { location.href = '/'; })
            .catch(function () { if (Date.now() - t0 < 150000) setTimeout(poll, 3000); else rej(new Error('timeout')); });
        }, 8000);
      });
    }
  };
}
