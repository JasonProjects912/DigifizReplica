import json, urllib.request, time
from playwright.sync_api import sync_playwright
BM = open('build/bookmarklet.txt').read(); B = 'http://127.0.0.1:8765'
def L(): return json.load(urllib.request.urlopen(B + '/__log'))
def fw(**q): return json.load(urllib.request.urlopen(B + '/__fw?' + '&'.join(f'{k}={v}' for k, v in q.items())))
def st(**q): urllib.request.urlopen(B + '/__st?set=' + urllib.parse.quote(json.dumps(q)))
import urllib.parse
errs = []
fw(mode='remote', layout=4, display='NEXT')
D7 = {63: '0', 6: '1', 91: '2', 79: '3', 102: '4', 109: '5', 125: '6', 7: '7', 127: '8', 111: '9', 0: ' ', 64: '-'}
def digits(pg, tag):
    f = pg.eval_on_selector_all('#lvFace .d' + tag, 'e=>e.map(x=>x.getAttribute("fill")!=="#141618")')
    return ''.join(D7.get(sum(1 << k for k in range(7) if f[i * 7 + k]), '?') for i in range(len(f) // 7))
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
    pg.goto(B + '/'); pg.wait_for_selector('#conn.on'); pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(2200)
    print('face hidden before live:', not pg.is_visible('#lvFace'), '| rate row hidden:', not pg.is_visible('#lvRateRow'))
    st(lamp=1 | 4096 | 2048 | 256, h=14, m=7)
    urllib.request.urlopen(urllib.request.Request(B + '/set_param', data=json.dumps({'name': 'MFA function state', 'value': 4}).encode(), headers={'Content-Type': 'application/json'}))
    urllib.request.urlopen(B + '/__drive?on=1')
    pg.click('#liveSw', force=True); pg.wait_for_timeout(2500)
    print('live on: face', pg.is_visible('#lvFace'), '| rate row', pg.is_visible('#lvRateRow'), '| rate', pg.input_value('#lvRate'))
    print('  speed', repr(digits(pg, 's')), 'odo', repr(digits(pg, 'o')), 'clock', repr(digits(pg, 'h') + ':' + digits(pg, 'm')), 'mfa', repr(digits(pg, 'a')), 'fuel', repr(digits(pg, 'f')))
    lamps = pg.eval_on_selector_all('#lvFace .pl', 'e=>e.map(x=>x.getAttribute("fill"))'); print('  lamps', lamps)
    lit = lambda: sum(1 for x in pg.eval_on_selector_all('#lvFace .pb', 'e=>e.map(x=>x.getAttribute("fill"))') if x != '#151718')
    seq = []
    for i in range(12): seq.append(lit()); pg.wait_for_timeout(60)
    print('  tach bars lit over 0.7 s:', seq)
    for r in ['2', '5', '10']:
        pg.select_option('#lvRate', r); pg.wait_for_timeout(600)
        n0 = sum(1 for x in L()['log'] if 'remote_status' in x); pg.wait_for_timeout(3000); n1 = sum(1 for x in L()['log'] if 'remote_status' in x)
        print(f'  rate {r}: {(n1 - n0) / 3:.1f} status replies per second')
    # drive log stays at its own rate while live is fast
    pg.click('[data-a=logGo]'); pg.wait_for_timeout(3000); txt = pg.inner_text('#logRes'); pg.click('[data-a=logGo]'); pg.wait_for_timeout(500)
    print('  drive log over 3 s at 10/s live:', txt)
    # theme change: live face follows
    pg.click('[data-a=theme][data-i="3"]'); pg.wait_for_timeout(1500)
    print('  red theme speed colour:', pg.eval_on_selector_all('#lvFace .ds', 'e=>[...new Set(e.map(x=>x.getAttribute("fill")))]'))
    pg.locator('#lvFace').screenshot(path='/tmp/live.png')
    pg.click('#liveSw', force=True); pg.wait_for_timeout(500); print('live off: face hidden', not pg.is_visible('#lvFace'))
    n0 = sum(1 for x in L()['log'] if 'remote_status' in x); pg.wait_for_timeout(2000); print('  polls after off:', sum(1 for x in L()['log'] if 'remote_status' in x) - n0)
    b.close()
print('errors', errs)
