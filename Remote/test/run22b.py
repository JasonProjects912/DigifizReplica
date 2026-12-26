import json, urllib.request
from playwright.sync_api import sync_playwright
BM = open('build/bookmarklet.txt').read(); B = 'http://127.0.0.1:8765'
def sp(n, v): urllib.request.urlopen(urllib.request.Request(B + '/set_param', data=json.dumps({'name': n, 'value': v}).encode(), headers={'Content-Type': 'application/json'}))
def fw(**q): return json.load(urllib.request.urlopen(B + '/__fw?' + '&'.join(f'{k}={v}' for k, v in q.items())))
errs = []
fw(mode='stock', layout=4, display='NEXT')
# A cluster set up by an older Remote for a 7200 limiter: flash at 6800, red zone at redSeg 0
for n, v in [('RPM color mode', 2), ('RPM alert threshold', 6800), ('Redline segments', 0), ('Custom scheme', 0)]: sp(n, v)
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
    pg.goto(B + '/'); pg.wait_for_function("window.socket && window.socket.readyState===1"); pg.evaluate("localStorage.clear()"); pg.evaluate('u=>{location.href=u}', BM)
    pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(1500)
    print('older setup: limiter', pg.input_value('#revIn'), '|', pg.inner_text('#revRes'))
    pg.click('#revSw', force=True); pg.wait_for_timeout(800); pg.click('#revSw', force=True); pg.wait_for_timeout(1500)
    print('after off/on:', pg.inner_text('#revRes'))
    # Fahrenheit labels and a non-stock coolant scale
    sp('Fahrenheit option', 1) if False else None
    b.close()
print('errors', errs)
