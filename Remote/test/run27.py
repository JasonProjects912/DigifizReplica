# Live face digits: firmware 1.3.1 segments (status v5) and the cluster's rules on older firmware (v4) must agree.
import json, urllib.request, urllib.parse
from playwright.sync_api import sync_playwright
B = 'http://127.0.0.1:8765'
def fw(**q): return json.load(urllib.request.urlopen(B + '/__fw?' + '&'.join(f'{k}={v}' for k, v in q.items())))
def st(**q): urllib.request.urlopen(B + '/__st?set=' + urllib.parse.quote(json.dumps(q)))
def sp(n, v): urllib.request.urlopen(urllib.request.Request(B + '/set_param', data=json.dumps({'name': n, 'value': v}).encode(), headers={'Content-Type': 'application/json'}))
D7 = {63: '0', 6: '1', 91: '2', 79: '3', 102: '4', 109: '5', 125: '6', 7: '7', 127: '8', 111: '9', 0: ' ', 64: '-', 124: 'b'}
def digits(pg, tag):
    f = pg.eval_on_selector_all('#lvFace .d' + tag, 'e=>e.map(x=>x.getAttribute("fill")!=="#141618")')
    return ''.join(D7.get(sum(1 << k for k in range(7) if f[i * 7 + k]), '?') for i in range(len(f) // 7))
def on(pg, q): return [x != '#141618' for x in pg.eval_on_selector_all('#lvFace ' + q, 'e=>e.map(x=>x.getAttribute("fill"))')]
def labels(pg): return ''.join('x' if 'rgb' in x and x not in ('#151718',) and lab(x) else '.' for x in pg.eval_on_selector_all('#lvFace .pm', 'e=>e.map(x=>x.getAttribute("fill"))'))
def lab(c): import re; v = [int(n) for n in re.findall(r'\d+', c)]; return sum(v) > 150
errs = []
fw(mode='remote', layout=4, display='NEXT')
sp('Gallons option', 1); sp('Fahreheit option', 1); sp('Miles option', 1); sp('Boost input', 1)
st(h=9, m=5, spdSet=47.8, fuelSet=41, oilSet=16.6, ambSet=-26.7, boostPsi=7.45, lamp=4 | 8 | 1024 | 256)
cases = [(4, 'oil 61.9 F'), (5, 'outside -16.1 F'), (0, 'trip time 25 min'), (1, 'distance 12'), (3, 'mean speed 38.5'), (2, 'economy 1520? (trip avg)'), (7, 'boost 7.45')]
res = {}
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for sv in [5, 4]:
        st(statusV=sv)
        pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(B + '/'); pg.wait_for_selector('#conn.on'); pg.evaluate("localStorage.clear(); localStorage.setItem('dr_clock_auto','0')"); pg.reload(); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(1500)
        pg.click('#liveSw', force=True); pg.wait_for_timeout(1500)
        row = []
        for page, name in cases:
            sp('MFA function state', page); pg.wait_for_timeout(900)
            row.append((name, digits(pg, 'a'), ''.join('o' if x else '.' for x in on(pg, '.pmc') + on(pg, '.pmd')), labels(pg)))
        pg.locator('#bstCard').scroll_into_view_if_needed(); pg.click('[data-t=bLetter]', force=True); pg.wait_for_timeout(1200); row.append(('boost, b off (Boost card switch)', digits(pg, 'a'), '', ''))
        pg.click('[data-t=bLetter]', force=True); pg.wait_for_timeout(900)
        st(boostMv=100); pg.wait_for_timeout(900); row.append(('boost, no reading', digits(pg, 'a'), '', '')); st(boostMv=None)
        row.append(('speed 47.8', digits(pg, 's'), '', '')); row.append(('fuel 41 L = 10.8 gal', digits(pg, 'f'), '', ''))
        row.append(('clock', digits(pg, 'h') + ':' + digits(pg, 'm'), '', '')); row.append(('odometer', digits(pg, 'o'), '', ''))
        row.append(('refuel R (below 3 gal)', pg.get_attribute('#lvFace .prr', 'fill'), '', ''))
        st(fuelSet=11); pg.wait_for_timeout(900); row.append(('fuel 11 L = 2.9 gal, R', digits(pg, 'f') + ' ' + pg.get_attribute('#lvFace .prr', 'fill'), '', '')); st(fuelSet=41)
        lamps = pg.eval_on_selector_all('#lvFace .pl', 'e=>e.map(x=>(x.getAttribute("stroke-dasharray")?"outline ":"")+x.getAttribute("fill"))')
        row.append(('lamps', ' | '.join(lamps), '', ''))
        res[sv] = row
        if sv == 5: pg.locator('#lvFace').screenshot(path='/tmp/face131.png')
        pg.close()
    b.close()
for (n, a, d, l), (_, a4, d4, l4) in zip(res[5], res[4]):
    print(('SAME ' if (a, d, l) == (a4, d4, l4) else 'DIFF ') + n.ljust(26), repr(a), d, l, '' if (a, d, l) == (a4, d4, l4) else '| v4: ' + repr(a4) + ' ' + d4 + ' ' + l4)
sp('Gallons option', 0); sp('Fahreheit option', 0); sp('Miles option', 0); sp('Boost input', 0); st(spdSet=None, fuelSet=None, oilSet=None, ambSet=None, boostPsi=None, statusV=None, lamp=8)
print('errors', errs)
