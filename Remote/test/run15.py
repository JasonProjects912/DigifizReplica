import json, urllib.request
from playwright.sync_api import sync_playwright
BM = open('build/bookmarklet.txt').read(); B = 'http://127.0.0.1:8765'
def fw(**q): return json.load(urllib.request.urlopen(B + '/__fw?' + '&'.join(f'{k}={v}' for k, v in q.items())))
errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for about in ('old', 'new'):
        fw(mode='stock', layout=4, about=about)
        pg = b.new_page(viewport={'width': 390, 'height': 844}); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(B + '/'); pg.wait_for_function("window.socket && window.socket.readyState===1"); pg.evaluate('u=>{location.href=u}', BM)
        pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(1200)
        print(about, 'About wording ->', pg.inner_text('#fwVer'), '|', pg.inner_text('#fwSub')); pg.close()
    b.close()
fw(mode='stock', layout=4, about='new'); print('errors', errs)
