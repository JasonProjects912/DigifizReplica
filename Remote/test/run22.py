import json, urllib.request
from playwright.sync_api import sync_playwright
BM = open('build/bookmarklet.txt').read(); B = 'http://127.0.0.1:8765'
def L(): return json.load(urllib.request.urlopen(B + '/__log'))
def fw(**q): return json.load(urllib.request.urlopen(B + '/__fw?' + '&'.join(f'{k}={v}' for k, v in q.items())))
def P(name): return [p for p in L()['list'] if p['name'] == name][0]['value'] if 'list' in L() and L()['list'] and isinstance(L()['list'][0], dict) else None
def tach(sc): return [(r['end_segment'], r['type'], (r['r'], r['g'], r['b'])) for r in sc[17:20]]
def rpm_at(led): return round((led - 27) * 8000 / 49)
errs = []
fw(mode='stock', layout=4, display='NEXT')
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
    pg.goto(B + '/'); pg.wait_for_function("window.socket && window.socket.readyState===1"); pg.evaluate("localStorage.clear()"); pg.evaluate('u=>{location.href=u}', BM)
    pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(1500)
    print('rev limiter prefilled:', pg.input_value('#revIn'), '|', pg.inner_text('#revRes'))
    # 1. rev-limit setup at 7200, no zones: red zone first, flash after
    pg.click('#revSw', force=True); pg.wait_for_timeout(1500)
    print('rev on (no zones):', pg.inner_text('#revRes'))
    # 2. coolant + tach zones defaults in the builder
    pg.click('#twoB'); pg.wait_for_function("document.getElementById('thmRes').textContent.indexOf('Green & red')>=0", timeout=30000); pg.wait_for_timeout(1200)
    sc = L()['scheme']; n = len([r for r in sc if r])
    print('Green & red: rows', n, '| tach rows', tach(sc), '| ends ascending', all(sc[i]['end_segment'] < sc[i + 1]['end_segment'] for i in range(n - 1)))
    pg.click('#sbZone', force=True); pg.wait_for_timeout(300)
    print('coolant zones on: yellow', pg.input_value('#sbZy'), 'red', pg.input_value('#sbZr'), '| option 7:', pg.eval_on_selector('#sbZy option[value="7"]', 'e=>e.textContent'), '|', pg.inner_text('#sbZoneN'))
    pg.click('#sbTZone', force=True); pg.wait_for_timeout(300)
    print('tach zones on: yellow', pg.input_value('#sbTy'), '=', pg.eval_on_selector('#sbTy', 'e=>e.options[e.selectedIndex].text'), '| red', pg.input_value('#sbTr'), '=', pg.eval_on_selector('#sbTr', 'e=>e.options[e.selectedIndex].text'),
          '| tach colour buttons disabled', pg.eval_on_selector('[data-a=sbPick][data-p=tach]', 'e=>e.disabled'))
    print('  note:', pg.inner_text('#sbTZoneN'))
    pg.fill('#pvR', '8000'); pg.dispatch_event('#pvR', 'input'); pg.wait_for_timeout(100); fills = pg.eval_on_selector_all('#sbPrev .pb', 'e=>e.map(r=>r.getAttribute("fill"))')
    from itertools import groupby
    print('  preview tach (runs):', [(k, len(list(g))) for k, g in groupby(fills)])
    pg.select_option('#sbTr', '30'); pg.wait_for_timeout(200); print('  red 30 -> yellow', pg.input_value('#sbTy'), 'red', pg.input_value('#sbTr'))
    pg.select_option('#sbTy', '35'); pg.select_option('#sbTr', '40'); pg.wait_for_timeout(200)
    pg.evaluate("()=>document.querySelector('#sbCard').scrollIntoView()"); pg.wait_for_timeout(200); pg.locator('#sbCard').screenshot(path='/tmp/tzones.png')
    pg.click('[data-a=sbApply]'); pg.wait_for_function("document.getElementById('thmRes').textContent.indexOf('My style')>=0", timeout=30000); pg.wait_for_timeout(1500)
    sc = L()['scheme']; ps = {p['name']: p['value'] for p in json.load(urllib.request.urlopen(B + '/params?type=params'))['params']}
    t = tach(sc)
    print('applied: rows', len([r for r in sc if r]), '| tach rows', t, '| yellow lights at', rpm_at(t[0][0]), 'red at', rpm_at(t[1][0]))
    print('  coolant rows', [(r['end_segment'], (r['r'], r['g'], r['b'])) for r in sc[1:4]], '| flash colour', (ps['RPM alert R'], ps['RPM alert G'], ps['RPM alert B']), 'mode', ps['RPM color mode'], 'thr', ps['RPM alert threshold'], 'redSeg', ps['Redline segments'])
    print('  rev card:', pg.inner_text('#revRes'), '| warning line:', pg.inner_text('#wcRes'))
    # 3. limiter change: default zones follow, picked zones stay
    pg.click('#sbTZone', force=True); pg.wait_for_timeout(200); pg.click('#sbTZone', force=True); pg.wait_for_timeout(200)  # back to defaults
    pg.click('[data-a=sbApply]'); pg.wait_for_timeout(6000)
    n0 = len(L()['log']); pg.fill('#revIn', '6500'); pg.dispatch_event('#revIn', 'change'); pg.wait_for_timeout(3000)
    sc = L()['scheme']; t = tach(sc); sent = [x for x in L()['log'][n0:] if x.startswith('scheme')]
    print('limiter 6500 (defaults): sent', sent, '| yellow at', rpm_at(t[0][0]), 'red at', rpm_at(t[1][0]), '|', pg.inner_text('#revRes'))
    ps = {p['name']: p['value'] for p in json.load(urllib.request.urlopen(B + '/params?type=params'))['params']}; print('  thr', ps['RPM alert threshold'], 'redSeg', ps['Redline segments'])
    pg.select_option('#sbTy', '30'); pg.wait_for_timeout(200); pg.click('[data-a=sbApply]'); pg.wait_for_timeout(6000)
    n0 = len(L()['log']); pg.fill('#revIn', '7200'); pg.dispatch_event('#revIn', 'change'); pg.wait_for_timeout(3000)
    t = tach(L()['scheme']); print('limiter 7200 (picked zones): yellow at', rpm_at(t[0][0]), 'red at', rpm_at(t[1][0]))
    # 4. rev-limit setup off with zones: zones stay, no flash
    pg.click('#revSw', force=True); pg.wait_for_timeout(2000); t = tach(L()['scheme'])
    print('rev off with zones:', pg.inner_text('#revRes'), '| tach rows', t)
    # 5. zones off: tach colour twice + red zone where redline segments puts it
    pg.click('#sbTZone', force=True); pg.wait_for_timeout(200); pg.click('[data-a=sbApply]'); pg.wait_for_timeout(6000)
    print('tach zones off: tach rows', tach(L()['scheme']), '| saved style has tz?', 'tz' in pg.evaluate("()=>{for (const k of Object.keys(localStorage)) if (k.endsWith('dr_style')) return localStorage[k]; return ''}"))
    # 6. an old 30-row table: next tach change rewrites all 31 rows
    pg.evaluate("()=>{for (const k of Object.keys(localStorage)) if (k.endsWith('dr_tbl')) localStorage.setItem(k,'30')}")
    n0 = len(L()['log']); pg.click('#revSw', force=True); pg.wait_for_timeout(5000)
    print('old table, rev on: rows sent', len([x for x in L()['log'][n0:] if x.startswith('scheme')]))
    # 7. older rev setup (flash 400 before limiter) is spotted
    urllib.request.urlopen(urllib.request.Request(B + '/set_param', data=json.dumps({'name': 'RPM alert threshold', 'value': 6800}).encode(), headers={'Content-Type': 'application/json'})) if False else None
    pg.evaluate("()=>{for (const k of Object.keys(localStorage)) if (k.endsWith('dr_rev_limit')) localStorage.removeItem(k)}")
    b.close()
print('errors', errs)
