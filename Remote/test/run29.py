# Outside temperature card (status v7): live resistance, sensor picker, one- and two-point calibration,
# older firmware (ntc_r fallback, key-on note), no-signal state, command-line quick buttons
import json, math, urllib.request, urllib.parse
from playwright.sync_api import sync_playwright
B = 'http://127.0.0.1:8765'
def fw(**q): return json.load(urllib.request.urlopen(B + '/__fw?' + '&'.join(f'{k}={v}' for k, v in q.items())))
def st(**q): urllib.request.urlopen(B + '/__st?set=' + urllib.parse.quote(json.dumps(q)))
def sp(n, v): urllib.request.urlopen(urllib.request.Request(B + '/set_param', data=json.dumps({'name': n, 'value': v}).encode(), headers={'Content-Type': 'application/json'}))
def pv(n): return [p for p in json.load(urllib.request.urlopen(B + '/params?type=params'))['params'] if p['name'] == n][0]['value']
def ntc(r25, b, f):  # what an NTC reads in ohms at f deg F
    k = (f - 32) * 5 / 9 + 273.15; return r25 * math.exp(b * (1 / k - 1 / 298.15))
errs = []
fw(mode='remote', layout=4, display='NEXT'); sp('Miles option', 1); sp('Fahreheit option', 1)
sp('Air default resistance', 500); sp('Air thermistor beta', 3600)
# An MK3 sensor (3,000 ohm, beta 3600) in a 45 F garage, read with the MK1/MK2 settings
st(ambTrue=(45 - 32) * 5 / 9, ambSens=[3000, 3600], flt=[0, 0, 0, 0])
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
    pg.goto(B + '/'); pg.wait_for_selector('#conn.on'); pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(1800)
    tiles = lambda: [t.replace('\n', ' ') for t in pg.eval_on_selector_all('#ambTiles .tile', 'e=>e.map(x=>x.innerText)')]
    pg.locator('#ambCard').scroll_into_view_if_needed(); pg.wait_for_timeout(2200)
    print('card shown', pg.is_visible('#ambCard'), '| picker', pg.input_value('#ambSel'), '| tiles', tiles())
    print('  note:', pg.inner_text('#ambSelN'))
    print('  live note:', pg.inner_text('#ambNote')[:80])
    pg.screenshot(path='test/shots/amb1.png', full_page=False)
    # Pick MK3
    pg.select_option('#ambSel', 'mk3'); pg.wait_for_timeout(2200)
    print('MK3 picked: R25', pv('Air default resistance'), 'beta', pv('Air thermistor beta'), '| tiles', tiles(), '| savebar', pg.inner_text('#saveTx'))
    # One-point calibration: the thermometer says 48 F (the sensor really is at 45 F, so the fit moves R25)
    pg.click('#ambCalD summary'); pg.fill('#ambReal', '48'); pg.click('[data-a=ambCal]'); pg.wait_for_timeout(2200)
    r25 = pv('Air default resistance'); print('one-point at 48 F: R25', r25, 'beta', pv('Air thermistor beta'), '| picker', pg.input_value('#ambSel'))
    print('  result:', pg.inner_text('#ambCalRes')); print('  tiles', tiles())
    exp = round(ntc(3000, 3600, 45) / math.exp(3600 * (1 / ((48 - 32) * 5 / 9 + 273.15) - 1 / 298.15)))
    print('  expected R25 about', exp)
    # Two-point: the truck outside at 20 F, sensor really at 20 F; thermometer agrees
    st(ambTrue=(20 - 32) * 5 / 9); pg.wait_for_timeout(1500)
    pg.fill('#ambReal', '20'); pg.click('[data-a=ambCal]'); pg.wait_for_timeout(2200)
    print('two-point (48 F then 20 F): R25', pv('Air default resistance'), 'beta', pv('Air thermistor beta'))
    print('  result:', pg.inner_text('#ambCalRes')); print('  tiles', tiles())
    print('  two-point note:', pg.inner_text('#ambTwoN')[:90])
    # Exact two-point when both thermometer readings are true
    pg.evaluate("localStorage.removeItem('dr_amb_p1')"); sp('Air default resistance', 500); sp('Air thermistor beta', 3600)
    st(ambTrue=(45 - 32) * 5 / 9); pg.wait_for_timeout(1500); pg.fill('#ambReal', '45'); pg.click('[data-a=ambCal]'); pg.wait_for_timeout(2000)
    st(ambTrue=(15 - 32) * 5 / 9); pg.wait_for_timeout(1500); pg.fill('#ambReal', '15'); pg.click('[data-a=ambCal]'); pg.wait_for_timeout(2000)
    print('true two-point: R25', pv('Air default resistance'), 'beta', pv('Air thermistor beta'), '(sensor is 3000 / 3600) | tiles', tiles())
    # Bad inputs
    pg.fill('#ambReal', ''); pg.click('[data-a=ambCal]'); pg.wait_for_timeout(300); print('empty refused:', pg.inner_text('#toast'))
    pg.fill('#ambReal', '200'); pg.click('[data-a=ambCal]'); pg.wait_for_timeout(300); print('200 F refused:', pg.inner_text('#toast'))
    # No signal
    st(flt=[0, 0, 0, 1]); pg.wait_for_timeout(2200); print('no signal: tiles', tiles(), '|', pg.inner_text('#ambNote')[:70])
    pg.fill('#ambReal', '40'); pg.click('[data-a=ambCal]'); pg.wait_for_timeout(1500); print('  calibrate refused:', pg.inner_text('#toast'))
    st(flt=[0, 0, 0, 0]); pg.wait_for_timeout(1500)
    # Back to MK1/MK2 from the picker
    pg.select_option('#ambSel', 'mk2'); pg.wait_for_timeout(1500); print('MK1/MK2 again: R25', pv('Air default resistance'), 'beta', pv('Air thermistor beta'), '| custom option disabled', pg.eval_on_selector('#ambSel option[value=cus]', 'e=>e.disabled'))
    # Metric
    sp('Fahreheit option', 0); pg.reload(); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(1500); pg.locator('#ambCard').scroll_into_view_if_needed(); pg.wait_for_timeout(2000)
    print('metric: tiles', tiles(), '| unit', pg.inner_text('#ambU'), '|', pg.inner_text('#ambTwoN')[:80])
    # Command line quick buttons
    pg.locator('#cmdD').scroll_into_view_if_needed(); pg.click('#cmdD summary'); pg.click('[data-c="ntc_r 0"]'); pg.wait_for_timeout(800)
    print('ntc_r button log:', pg.inner_text('#log').strip().replace('\n', ' | ')[:120])
    pg.click('[data-c="about 0"]'); pg.wait_for_timeout(600); print('about button: ', pg.inner_text('#log').strip().splitlines()[-1])
    pg.fill('#cmd', 'ntc_r 0'); pg.press('#cmd', 'Enter'); pg.wait_for_timeout(600); print('typed + Enter: input cleared', pg.input_value('#cmd') == '')
    b.close()
    # Older Remote firmware (status v6): resistance comes from ntc_r, changes apply at the next key-on
    st(statusV=6, ambTrue=(45 - 32) * 5 / 9); sp('Fahreheit option', 1)
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(B + '/'); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(1500); pg.locator('#ambCard').scroll_into_view_if_needed(); pg.wait_for_timeout(5500)
    print('v6 firmware: tiles', [t.replace('\n', ' ') for t in pg.eval_on_selector_all('#ambTiles .tile', 'e=>e.map(x=>x.innerText)')], '|', pg.inner_text('#ambNote'))
    b.close()
    # Stock firmware: no status at all; the card still works through 248 and ntc_r
    fw(mode='stock', layout=4, display='NEXT'); st(statusV=None, noStatus=True)
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}); pg.on('pageerror', lambda e: errs.append(str(e)))
    BM = open('build/bookmarklet.txt').read()
    pg.goto(B + '/'); pg.wait_for_function("window.socket && window.socket.readyState===1"); pg.evaluate('u=>{location.href=u}', BM)
    pg.wait_for_selector('#conn.on', timeout=8000); pg.wait_for_timeout(1500); pg.locator('#ambCard').scroll_into_view_if_needed(); pg.wait_for_timeout(9000)
    print('stock firmware: card', pg.is_visible('#ambCard'), '| tiles', [t.replace('\n', ' ') for t in pg.eval_on_selector_all('#ambTiles .tile', 'e=>e.map(x=>x.innerText)')])
    b.close()
fw(mode='remote', layout=4, display='NEXT'); st(statusV=None, noStatus=False, ambTrue=None, ambSens=None, flt=[0, 0, 0, 0])
sp('Miles option', 0); sp('Fahreheit option', 0); sp('Air default resistance', 500); sp('Air thermistor beta', 3600)
print('errors', errs)
