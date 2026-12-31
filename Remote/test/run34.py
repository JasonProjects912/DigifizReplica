# Sensor faults and boost calibration (1.5.0): a fault shows only once the cluster's count is steady (255), and the
# boost card takes a low-end pressure, so a gauge that reads vacuum works (and Zero keeps 0 psi at atmospheric).
import json, urllib.request, urllib.parse
from playwright.sync_api import sync_playwright
B = 'http://127.0.0.1:8765'
def fw(**q): return json.load(urllib.request.urlopen(B + '/__fw?' + '&'.join(f'{k}={v}' for k, v in q.items())))
def sp(n, v): urllib.request.urlopen(urllib.request.Request(B + '/set_param', data=json.dumps({'name': n, 'value': v}).encode(), headers={'Content-Type': 'application/json'}))
def pv(n): return [p for p in json.load(urllib.request.urlopen(B + '/params?type=params'))['params'] if p['name'] == n][0]['value']
def st(**s): urllib.request.urlopen(B + '/__st?set=' + urllib.parse.quote(json.dumps(s)))
errs = []
def until(pg, text, sec=10):
    for _ in range(sec * 4):
        if text in pg.inner_text('#bstTiles'): return True
        pg.wait_for_timeout(250)
    return False
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    fw(mode='remote', layout=4, display='NEXT'); st(flt=[0, 0, 0, 0], drive=False); sp('Boost input', 2); sp('Miles option', 1); sp('Boost psi at low end x10', 0); sp('Boost full scale psi x10', 150); sp('Boost mV at 0 psi', 300); sp('Boost mV at full scale', 2700)
    pg = b.new_page(viewport={'width': 390, 'height': 844}); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(B + '/'); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(1000)
    pg.click('#liveSw'); pg.wait_for_timeout(1500)
    tiles = lambda: pg.inner_text('#tiles').replace('\n', ' ')
    st(flt=[0, 12, 0, 0]); pg.wait_for_timeout(1800); print('oil count 12 (a few bad readings):', tiles())
    st(flt=[0, 255, 0, 0]); pg.wait_for_timeout(1800); print('oil count 255 (steady fault):    ', tiles())
    st(flt=[0, 0, 0, 0]); pg.click('#liveSw'); pg.wait_for_timeout(500)

    pg.locator('#bstCard').scroll_into_view_if_needed(); pg.click('#bstCal summary'); pg.wait_for_timeout(400)
    print('calibration fields:', pg.inner_text('#bstLoL'), '|', 'low end shown' if pg.is_visible('#bstPlo') else 'no low end', '| low end', pg.input_value('#bstPlo'))
    # A -30 inHg to 35 psi gauge: 0.5 V = -14.7 psi, 4.5 V = 35 psi, through the 10k/15k divider
    pg.fill('#bstLo', '300'); pg.fill('#bstHi', '2700'); pg.fill('#bstPlo', '-14.7'); pg.fill('#bstFs', '35'); pg.click('[data-a=bstCalSet]'); pg.wait_for_timeout(600)
    print('set: low end', pv('Boost psi at low end x10'), '| full scale', pv('Boost full scale psi x10'), '| mV', pv('Boost mV at 0 psi'), pv('Boost mV at full scale'))
    for mv, what in ((527, 'idle vacuum'), (1010, 'atmospheric'), (1493, '10 psi')):
        st(boostMv=mv); until(pg, f'{mv/1000:.2f} V'); pg.wait_for_timeout(300); print(f'  {what} ({mv} mV): boost now', pg.inner_text('#bstTiles').split('\n')[1])
    st(boostMv=1050); print('  waited for 1.05 V:', until(pg, '1.05 V'), '| tiles', pg.inner_text('#bstTiles').replace('\n',' ')[:60]); pg.click('[data-a=bstZero]'); pg.wait_for_timeout(700)
    print('zero at 1050 mV:', pg.inner_text('#bstCalRes'), '| now reads', pg.wait_for_timeout(2500) or pg.inner_text('#bstTiles').split('\n')[1])
    pg.fill('#bstPlo', '-20'); pg.click('[data-a=bstCalSet]'); pg.wait_for_timeout(400); print('low end -20:', pg.inner_text('#toast'))
    # back to the 0-15 psi defaults
    pg.fill('#bstLo', '300'); pg.fill('#bstHi', '2700'); pg.fill('#bstPlo', '0'); pg.fill('#bstFs', '15'); pg.click('[data-a=bstCalSet]'); pg.wait_for_timeout(600)
    print('reset to 0-15 psi:', pv('Boost mV at 0 psi'), pv('Boost mV at full scale'), pv('Boost psi at low end x10'), pv('Boost full scale psi x10'), '|', pg.inner_text('#toast'))
    st(boostMv=200); print('  waited for 0.20 V:', until(pg, '0.20 V'), '| tiles', pg.inner_text('#bstTiles').replace('\n',' ')[:60]); pg.wait_for_timeout(1200); print('0-15 psi gauge, 200 mV (under its 0 psi):', pg.inner_text('#bstTiles').split('\n')[1])
    pg.locator('#bstCard').screenshot(path='test/shots/bst34.png')
    st(boostMv=None); sp('Boost input', 0); sp('Miles option', 0)
    b.close()
print('errors', errs)
