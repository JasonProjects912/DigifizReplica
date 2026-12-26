# Wideband card (status v6): readings in AFR and lambda, sensor states, lean-under-boost warning, stats, log column, MFA page 8
import json, urllib.request, urllib.parse
from playwright.sync_api import sync_playwright
B = 'http://127.0.0.1:8765'
def fw(**q): return json.load(urllib.request.urlopen(B + '/__fw?' + '&'.join(f'{k}={v}' for k, v in q.items())))
def st(**q): urllib.request.urlopen(B + '/__st?set=' + urllib.parse.quote(json.dumps(q)))
def sp(n, v): urllib.request.urlopen(urllib.request.Request(B + '/set_param', data=json.dumps({'name': n, 'value': v}).encode(), headers={'Content-Type': 'application/json'}))
def pv(n): return [p for p in json.load(urllib.request.urlopen(B + '/params?type=params'))['params'] if p['name'] == n][0]['value']
D7 = {63: '0', 6: '1', 91: '2', 79: '3', 102: '4', 109: '5', 125: '6', 7: '7', 127: '8', 111: '9', 0: ' ', 64: '-', 124: 'b', 56: 'L'}
def digits(pg, tag='a'):
    f = pg.eval_on_selector_all('#lvFace .d' + tag, 'e=>e.map(x=>x.getAttribute("fill")!=="#141618")')
    return ''.join(D7.get(sum(1 << k for k in range(7) if f[i * 7 + k]), '?') for i in range(len(f) // 7))
errs = []
fw(mode='remote', layout=4, display='NEXT'); sp('Miles option', 1)
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2, accept_downloads=True); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
    pg.goto(B + '/'); pg.wait_for_selector('#conn.on'); pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(1800)
    tiles = lambda: [t.replace('\n', ' ') for t in pg.eval_on_selector_all('#wbTiles .tile', 'e=>e.map(x=>x.innerText)')]
    pg.locator('#wbCard').scroll_into_view_if_needed(); pg.wait_for_timeout(400)
    print('card shown', pg.is_visible('#wbCard'), '| switch', pg.is_checked('#wbSw'), '| settings hidden', not pg.is_visible('#wbSet'))
    pg.click('#wbSw', force=True); pg.wait_for_timeout(2200)
    print('on: Wideband input =', pv('Wideband input'), '| cal', pg.input_value('#wbLo'), pg.input_value('#wbAlo'), pg.input_value('#wbHi'), pg.input_value('#wbAhi'))
    st(afrSet=14.7); pg.wait_for_timeout(1800); print('14.7 (miles on):', tiles()[:2], '|', pg.inner_text('#wbLeanN')[:70])
    st(wbMv=100); pg.wait_for_timeout(1500); print('warming up:', tiles()[0], '|', pg.inner_text('#wbNote')[:60])
    st(wbMv=2900); pg.wait_for_timeout(1500); print('sensor error:', tiles()[0], '|', pg.inner_text('#wbNote')[:60]); st(wbMv=None)
    # Lean warning needs boost
    pg.locator('#bstCard').scroll_into_view_if_needed(); pg.click('#bstSw', force=True); pg.wait_for_timeout(800)
    pg.locator('#wbCard').scroll_into_view_if_needed(); pg.wait_for_timeout(1200)
    pg.fill('#wbLean', '12.5'); pg.fill('#wbLeanB', '3'); pg.click('[data-a=wbLeanSet]'); pg.wait_for_timeout(1000)
    print('warning set: lean x100', pv('Lean warning AFR x100'), 'boost x10', pv('Lean warning above boost psi x10'), '|', pg.inner_text('#wbLeanN')[:90])
    sp('MFA function state', 4); st(boostPsi=6, afrSet=11.8); pg.wait_for_timeout(1500)
    st(afrSet=13.4); pg.wait_for_timeout(2200)
    print('13.4 AFR at 6 psi:', tiles(), '| MFA page', pv('MFA function state'), '|', pg.inner_text('#wbNote')[:40])
    st(afrSet=11.8); pg.wait_for_timeout(1800); print('  back to 11.8: MFA page', pv('MFA function state'), '| tiles', tiles()[3])
    # Live face: MFA page 8 digits, lean flash
    sp('MFA function state', 8); pg.click('#liveSw', force=True); pg.wait_for_timeout(1500)
    print('face page 8 at 11.8 AFR:', repr(digits(pg)), '| dot', pg.get_attribute('#lvFace .pmd', 'fill') != '#141618')
    sp('MFA function state', 4); st(afrSet=13.4); pg.wait_for_timeout(1800)
    cols = set()
    for i in range(14): cols.add(tuple(sorted(set(x for x in pg.eval_on_selector_all('#lvFace .da', 'e=>e.map(x=>x.getAttribute("fill"))') if x != '#141618')))); pg.wait_for_timeout(90)
    print('lean on the face: MFA', repr(digits(pg)), 'colours seen', cols)
    st(afrSet=11.8); pg.wait_for_timeout(1500)
    st(boostMv=None)
    # Overboost and lean together: lean wins
    sp('Overboost psi x10', 50); st(afrSet=13.4); pg.wait_for_timeout(2000); print('overboost and lean together: MFA page', pv('MFA function state'))
    sp('Overboost psi x10', 100); st(afrSet=11.8); pg.wait_for_timeout(1800)
    with pg.expect_download() as dl:
        pg.click('[data-a=logGo]'); pg.wait_for_timeout(2000); pg.click('[data-a=logGo]')
    csv = open(dl.value.path()).read().splitlines(); print('log:', csv[0], '|', csv[1])
    print('peaks:', [t.replace('\n', ' ') for t in pg.eval_on_selector_all('#pkTiles .tile', 'e=>e.map(x=>x.innerText)')][-2:])
    pg.click('#liveSw', force=True)
    # Metric: lambda
    st(boostPsi=0); pg.wait_for_timeout(1200)
    sp('Miles option', 0); pg.reload(); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(1500)
    pg.locator('#wbCard').scroll_into_view_if_needed(); st(afrSet=14.7); pg.wait_for_timeout(1800)
    print('metric:', tiles(), '| units', pg.inner_text('#wbCard .wbU'), pg.inner_text('#wbBU'))
    sp('MFA function state', 8); pg.click('#liveSw', force=True); pg.wait_for_timeout(1500); print('face page 8 lambda:', repr(digits(pg)))
    st(wbMv=100); pg.wait_for_timeout(1000); print('  warming up:', repr(digits(pg))); st(wbMv=None)
    pg.click('#liveSw', force=True)
    pg.locator('#wbCard').scroll_into_view_if_needed(); pg.click('[data-a=wbReset]'); pg.wait_for_timeout(1500); print('reset:', tiles()[2:])
    pg.fill('#wbLean', '0.85'); pg.fill('#wbLeanB', '0.2'); pg.click('[data-a=wbLeanSet]'); pg.wait_for_timeout(800); print('metric warning: lean x100', pv('Lean warning AFR x100'), 'boost x10', pv('Lean warning above boost psi x10'))
    pg.fill('#wbLean', '3'); pg.click('[data-a=wbLeanSet]'); pg.wait_for_timeout(500); print('bad value refused:', pg.inner_text('#toast')[:50])
    b.close()
sp('Miles option', 0); sp('Wideband input', 0); sp('Boost input', 0); sp('Lean warning AFR x100', 0); sp('MFA function state', 0); st(afrSet=None, boostPsi=None, wbMv=None)
print('errors', errs)
