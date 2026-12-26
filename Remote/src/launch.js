/* Start-up checks for the bookmarklet: right page? cluster page connected? Then go(). */
function launch(go) {
  var CL = 'http://192.168.4.1/', d = document;
  if (window.__drOn) {
    alert('Digifiz Remote is already open on this page.\n\nTo start over: reload the page, wait for the green "Connected" dot, then tap the bookmark again.');
    return;
  }
  function isWs(s) { return !!s && typeof s.readyState === 'number' && typeof s.send === 'function'; }
  var ip = /^\d{1,3}(\.\d{1,3}){3}$/.test(location.hostname);
  if (location.protocol !== 'http:' || (!ip && !isWs(window.socket))) {
    if (confirm('Digifiz Remote only works on your cluster\u2019s own page.\n\n' +
      '1. Turn the ignition on.\n' +
      '2. In Wi-Fi settings, join the cluster\u2019s network (usually Digifiz_AP). Turn mobile data off.\n' +
      '3. Open 192.168.4.1 in this browser.\n' +
      '4. Wait for the green "Connected" dot.\n' +
      '5. Tap this bookmark again.\n\n' +
      'Already on the cluster\u2019s Wi-Fi? Tap OK to open 192.168.4.1 now.')) location.href = CL;
    return;
  }
  function start() {
    // Remember the original page's firmware version and layout (its About tab) before Remote replaces the page
    try {
      var m = (d.body.textContent || '').match(/(4|8) MB (?:legacy )?firmware \/ partition layout\s*[\u2014-]\s*(\S+)/);
      if (m) window.__drStock = { layout: +m[1], version: m[2] };
    // Firmware before the 8 MB option (v1.0.24 and older) only has the two-OTA table, which is the 4 MB layout
    else if ((m = (d.body.textContent || '').match(/OTA [\d.]+ Mb version\s+(\S+)/))) window.__drStock = { layout: 4, version: m[1] };
    } catch (e) {}
    window.__drOn = 1; go();
  }
  // Older pages without the stock WebSocket: start straight away, as before
  if (!isWs(window.socket) || window.socket.readyState === 1) return start();
  var b = d.createElement('div'), t0 = Date.now();
  b.setAttribute('role', 'status');
  b.style.cssText = 'position:fixed;left:12px;right:12px;bottom:16px;z-index:2147483647;background:#16191c;color:#fff;border:2px solid #ff9f1a;border-radius:14px;padding:14px 16px;font:16px/1.4 -apple-system,system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.45)';
  b.innerHTML = '<b style="color:#ff9f1a">Waiting for the cluster to connect\u2026</b><br>Digifiz Remote opens by itself as soon as the green \u201cConnected\u201d dot shows.';
  d.body.appendChild(b);
  var iv = setInterval(function () {
    var s = window.socket;
    if (isWs(s) && s.readyState === 1) { clearInterval(iv); b.remove(); start(); }
    else if (Date.now() - t0 > 15000) {
      clearInterval(iv); b.remove();
      alert('The cluster page didn\u2019t connect.\n\n' +
        '\u2022 Check that the ignition is on.\n' +
        '\u2022 Check you\u2019re on the cluster\u2019s Wi-Fi (usually Digifiz_AP) with mobile data off.\n' +
        '\u2022 Reload this page, wait for the green "Connected" dot, then tap the bookmark again.');
    }
  }, 250);
}
