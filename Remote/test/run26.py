# Semi-live previews: the Colour theme and Style builder faces follow the cluster; sliders and Sweep show test values for a while
import json, urllib.request, urllib.parse
from playwright.sync_api import sync_playwright
B = 'http://127.0.0.1:8765'
BM = open('build/bookmarklet.txt').read()
def L(): return json.load(urllib.request.urlopen(B + '/__log'))['log']
def fw(**q): return json.load(urllib.request.urlopen(B + '/__fw?' + '&'.join(f'{k}={v}' for k, v in q.items())))
def st(**q): urllib.request.urlopen(B + '/__st?set=' + urllib.parse.quote(json.dumps(q)))
def sp(n, v): urllib.request.urlopen(urllib.request.Request(B + '/set_param', data=json.dumps({'name': n, 'value': v}).encode(), headers={'Content-Type': 'application/json'}))
D7 = {63: '0', 6: '1', 91: '2', 79: '3', 102: '4', 109: '5', 125: '6', 7: '7', 127: '8', 111: '9', 0: ' ', 64: '-', 124: 'b'}
def digits(pg, face, tag):
    f = pg.eval_on_selector_all(face + ' .d' + tag, 'e=>e.map(x=>x.getAttribute("fill")!=="#141618")')
    return ''.join(D7.get(sum(1 << k for k in range(7) if f[i * 7 + k]), '?') for i in range(len(f) // 7))
def lit(pg, face, c): return sum(1 for x in pg.eval_on_selector_all(face + ' .' + c, 'e=>e.map(x=>x.getAttribute("fill"))') if x != '#151718')
def show(pg, face): return 'speed %r clock %r mfa %r fuel %r odo %r | tach %d coolant %d' % (digits(pg, face, 's'), digits(pg, face, 'h') + ':' + digits(pg, face, 'm'), digits(pg, face, 'a'), digits(pg, face, 'f'), digits(pg, face, 'o'), lit(pg, face, 'pb'), lit(pg, face, 'pc'))
def polls(): return sum(1 for x in L() if 'remote_status' in x)
def gets(): return sum(1 for x in L() if x.startswith('245 '))
def slide(pg, q, v): pg.evaluate("([q,v])=>{var e=document.querySelector(q);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}", [q, v])
errs = []
for mode in ['remote', 'stock']:
    fw(mode=mode, layout=4, display='NEXT'); st(h=14, m=7, lamp=1 | 8)
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
        if mode == 'remote': pg.goto(B + '/'); pg.wait_for_selector('#conn.on'); pg.evaluate("localStorage.clear()"); pg.reload()
        else: pg.goto(B + '/'); pg.wait_for_function("window.socket && window.socket.readyState===1"); pg.evaluate("localStorage.clear()"); pg.evaluate('u=>{location.href=u}', BM)
        pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(1500)
        print('==', mode)
        n0, g0 = polls(), gets(); pg.wait_for_timeout(2500); print('  off screen: status polls', polls() - n0, '| rpm reads', gets() - g0)
        pg.locator('#thFace').scroll_into_view_if_needed(); pg.wait_for_timeout(2600)
        print('  theme face:', show(pg, '#thFace'))
        print('  note:', pg.inner_text('#thFace ~ p.pvN') if pg.query_selector('#thFace ~ p.pvN') else pg.eval_on_selector('.pvN', 'e=>e.textContent'))
        print('  sliders:', pg.inner_text('#pvRV'), pg.inner_text('#pvTV'))
        n0, g0 = polls(), gets(); pg.wait_for_timeout(4000); print('  per second on screen: status %.2f | rpm reads %.2f' % ((polls() - n0) / 4, (gets() - g0) / 4))
        slide(pg, '#pvR', 6000); slide(pg, '#pvT', 118); pg.wait_for_timeout(300)
        print('  slider 6000 / 118C: tach', lit(pg, '#thFace', 'pb'), 'coolant', lit(pg, '#thFace', 'pc'), '|', pg.eval_on_selector('.pvN', 'e=>e.textContent')[:40])
        pg.wait_for_timeout(2500); print('  2.8 s later: tach', lit(pg, '#thFace', 'pb'))
        pg.wait_for_timeout(2200); print('  5 s later: tach', lit(pg, '#thFace', 'pb'), 'coolant', lit(pg, '#thFace', 'pc'), '|', pg.eval_on_selector('.pvN', 'e=>e.textContent')[:40], '| sliders', pg.inner_text('#pvRV'), pg.inner_text('#pvTV'))
        pg.click('#thFace ~ .pvSw'); pg.wait_for_timeout(1500); a = lit(pg, '#thFace', 'pb'); pg.wait_for_timeout(500); bb = lit(pg, '#thFace', 'pb')
        print('  sweep running: tach', a, '->', bb, '|', pg.eval_on_selector('.pvN', 'e=>e.textContent')[:30])
        pg.click('#thFace ~ .pvSw'); pg.wait_for_timeout(300); print('  sweep stopped: tach', lit(pg, '#thFace', 'pb'), '|', pg.eval_on_selector('.pvN', 'e=>e.textContent')[:30])
        pg.locator('#sbPrev').scroll_into_view_if_needed(); pg.wait_for_timeout(2600); print('  builder face:', show(pg, '#sbPrev'))
        pg.locator('#bkCard, #fwCard').first.scroll_into_view_if_needed() if pg.query_selector('#fwCard') else pg.evaluate('scrollTo(0,0)')
        pg.evaluate('scrollTo(0,0)'); pg.wait_for_timeout(800); n0, g0 = polls(), gets(); pg.wait_for_timeout(3000); print('  scrolled away: status polls', polls() - n0, '| rpm reads', gets() - g0)
        pg.locator('#thFace').screenshot(path='/tmp/semilive-%s.png' % mode)
        b.close()
print('errors', errs)
