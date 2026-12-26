import json, urllib.request
from playwright.sync_api import sync_playwright
BM = open('build/bookmarklet.txt').read(); B = 'http://127.0.0.1:8765'
def L(): return json.load(urllib.request.urlopen(B + '/__log'))
def fw(**q): return json.load(urllib.request.urlopen(B + '/__fw?' + '&'.join(f'{k}={v}' for k, v in q.items())))
def cool(sc): return [(r['end_segment'], (r['r'], r['g'], r['b'])) for r in sc[1:4]]
errs = []
fw(mode='stock', layout=4, display='NEXT')
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
    pg.goto(B + '/'); pg.wait_for_function("window.socket && window.socket.readyState===1"); pg.evaluate("localStorage.clear()"); pg.evaluate('u=>{location.href=u}', BM)
    pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(1500)
    pg.fill('#revIn', '7200'); pg.click('#revSw', force=True); pg.wait_for_timeout(1500)
    pg.click('#twoB'); pg.wait_for_function("document.getElementById('thmRes').textContent.indexOf('Green & red')>=0", timeout=30000); pg.wait_for_timeout(1200)
    sc = L()['scheme']; n = len([r for r in sc if r])
    print('Green & red: rows', n, '| coolant rows', cool(sc), '| tach row 17 type', sc[17]['type'], 'end', sc[17]['end_segment'], '| ends ascending', all(sc[i]['end_segment'] < sc[i + 1]['end_segment'] for i in range(29)))
    print('  zones switch on?', pg.is_checked('#sbZone'), '| zone pickers shown', pg.is_visible('#sbZoneSet'))
    # zones on: defaults 10 / 13, preview, coolant colour pickers greyed out
    pg.click('#sbZone', force=True); pg.wait_for_timeout(300)
    print('zones on: yellow from', pg.input_value('#sbZy'), 'red from', pg.input_value('#sbZr'), '| coolant colour buttons disabled', pg.eval_on_selector('[data-a=sbPick][data-p=cool]', 'e=>e.disabled'), '|', pg.inner_text('#sbRes'))
    pg.fill('#pvT', '130'); pg.dispatch_event('#pvT', 'input'); pg.wait_for_timeout(100); fills = pg.eval_on_selector_all('#sbPrev .pc', 'e=>e.map(r=>r.getAttribute("fill"))')
    print('  preview bar (bottom up):', fills)
    # pickers keep yellow below red
    pg.select_option('#sbZr', '11'); pg.wait_for_timeout(200); print('  red 11 -> yellow', pg.input_value('#sbZy'), 'red', pg.input_value('#sbZr'))
    pg.select_option('#sbZy', '12'); pg.wait_for_timeout(200); print('  yellow 12 -> yellow', pg.input_value('#sbZy'), 'red', pg.input_value('#sbZr'))
    pg.select_option('#sbZy', '10'); pg.select_option('#sbZr', '13'); pg.wait_for_timeout(200)
    pg.evaluate("()=>document.querySelector('#sbCard').scrollIntoView()"); pg.wait_for_timeout(200); pg.locator('#sbCard').screenshot(path='/tmp/zones.png')
    pg.click('[data-a=sbApply]'); pg.wait_for_function("document.getElementById('thmRes').textContent.indexOf('My style')>=0", timeout=30000); pg.wait_for_timeout(1500)
    sc = L()['scheme']
    print('applied: coolant rows', cool(sc), '| tach row', sc[17]['type'], sc[17]['end_segment'], (sc[17]['r'], sc[17]['g'], sc[17]['b']), '| builder:', pg.inner_text('#sbRes'))
    # rev limit change: just the tach row
    n0 = len(L()['log']); pg.click('#revSw', force=True); pg.wait_for_timeout(1500)
    print('rev limit off: sent', [x for x in L()['log'][n0:] if x.startswith('scheme')])
    # a cluster with the older 28-row table: the next tach change rewrites everything
    pg.evaluate("()=>{for (const k of Object.keys(localStorage)) if (k.endsWith('dr_tbl')) localStorage.removeItem(k)}")
    n0 = len(L()['log']); pg.click('#revSw', force=True); pg.wait_for_timeout(4000)
    sent = [x for x in L()['log'][n0:] if x.startswith('scheme')]; print('old table, rev limit on: rows sent', len(sent), '| flag back', pg.evaluate("()=>Object.keys(localStorage).some(k=>k.endsWith('dr_tbl'))"))
    # zones off again: three rows of the coolant colour
    pg.click('#sbZone', force=True); pg.wait_for_timeout(200); pg.click('[data-a=sbApply]'); pg.wait_for_timeout(5000)
    sc = L()['scheme']; print('zones off: coolant rows', cool(sc), '| saved style has zones?', 'zones' in pg.evaluate("()=>{for (const k of Object.keys(localStorage)) if (k.endsWith('dr_style')) return localStorage[k]; return ''}"))
    b.close()
print('errors', errs)
