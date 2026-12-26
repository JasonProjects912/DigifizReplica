import json, urllib.request, urllib.parse
from playwright.sync_api import sync_playwright
B = 'http://127.0.0.1:8765'
def L(): return json.load(urllib.request.urlopen(B + '/__log'))
def fw(**q): return json.load(urllib.request.urlopen(B + '/__fw?' + '&'.join(f'{k}={v}' for k, v in q.items())))
def stset(**q): return json.load(urllib.request.urlopen(B + '/__st?set=' + urllib.parse.quote(json.dumps(q))))
errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    for sv in (1, 2):
        fw(mode='remote', layout=4); stset(statusV=sv, inp=0xFFFF & ~2, lamp=8, flt=[0, 0, 0, 0], drive=False, noStatus=False)
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
        pg.goto(B + '/'); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(2200)
        v = pg.is_visible
        print(f'status v{sv}: peaks', v('#pkCard'), 'trip', v('#tripCard'), 'wiring', v('#wireCard'), 'lightshow', v('#fxCard'), 'beeper', v('#bzCard'), '| test button', v('#bzTest'))
        if sv == 2:
            n0 = len(L()['log']); pg.click('#bzTest'); pg.wait_for_timeout(600)
            print('  sent:', [x for x in L()['log'][n0:] if 'beep' in x], '| toast:', pg.inner_text('#toast'), '| button disabled:', pg.is_disabled('#bzTest'))
            pg.wait_for_timeout(3500); print('  re-enabled:', not pg.is_disabled('#bzTest'))
            pg.locator('#bzCard').screenshot(path='/tmp/bz.png')
        pg.close()
    print('errors', errs)
