# Wideband status (1.5.0): under the low end is "Warming up" only for the first minute (counted again from engine
# start, and nothing is read without a tach signal: "Engine off"), then "No signal" (nothing connected, no power, or a controller fault); over the high end is "Sensor error".
# The mock's warm-up allowance is shortened to 3 s here.
import json, time, urllib.request, urllib.parse
from playwright.sync_api import sync_playwright
B = 'http://127.0.0.1:8765'
def fw(**q): return json.load(urllib.request.urlopen(B + '/__fw?' + '&'.join(f'{k}={v}' for k, v in q.items())))
def sp(n, v): urllib.request.urlopen(urllib.request.Request(B + '/set_param', data=json.dumps({'name': n, 'value': v}).encode(), headers={'Content-Type': 'application/json'}))
def st(**s): urllib.request.urlopen(B + '/__st?set=' + urllib.parse.quote(json.dumps(s)))
def eng(off): urllib.request.urlopen(B + '/__engine?off=' + ('1' if off else '0'))
errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    fw(mode='remote', layout=4, display='NEXT'); sp('Wideband input', 1); eng(True); st(wbMv=0, wbWarmMs=3000, wbLow=0)
    pg = b.new_page(viewport={'width': 390, 'height': 844}); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(B + '/'); pg.wait_for_selector('#conn.on'); pg.locator('#wbCard').scroll_into_view_if_needed()
    def show(label):
        pg.wait_for_timeout(1300)
        t = pg.inner_text('#wbTiles').split('\n'); print(f'{label}: {t[1]} | pin {t[3]} | note: {pg.inner_text("#wbNote")[:150]}')
    show('engine off, nothing connected'); time.sleep(3.5); show('engine off, nothing connected, later')
    st(wbMv=3200); show('engine off, pin over the high end (open air)'); st(wbMv=0)
    pg.locator('#wbCard').screenshot(path='test/shots/wb33a.png')
    eng(False); show('engine starts: warming up')
    time.sleep(3.5); show('still nothing, after the allowance')
    st(wbMv=3200); show('controller fault, over 4.5 V')
    st(wbMv=None); show('controller reading')
    st(wbMv=100); show('back under the low end')
    eng(True); st(wbMv=None, wbWarmMs=None); sp('Wideband input', 0)
    b.close()
print('errors', errs)
