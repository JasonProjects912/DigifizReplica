# Fast log (firmware 1.5.0): turning it on, whole-drive recording at ~100 readings a second with the CSV and AFR map,
# Save last 30 s, an unsaved recording recovered after a reload, the card on older firmware, and no memory on the cluster
import json, urllib.request, urllib.parse, os
from playwright.sync_api import sync_playwright
B = 'http://127.0.0.1:8765'
def fw(**q): return json.load(urllib.request.urlopen(B + '/__fw?' + '&'.join(f'{k}={v}' for k, v in q.items())))
def st(**q): urllib.request.urlopen(B + '/__st?set=' + urllib.parse.quote(json.dumps(q)))
def sp(n, v): urllib.request.urlopen(urllib.request.Request(B + '/set_param', data=json.dumps({'name': n, 'value': v}).encode(), headers={'Content-Type': 'application/json'}))
def pv(n): return [p for p in json.load(urllib.request.urlopen(B + '/params?type=params'))['params'] if p['name'] == n][0]['value']
def drive(on): urllib.request.urlopen(B + '/__drive?on=' + ('1' if on else '0'))
errs = []
os.makedirs('test/shots', exist_ok=True)
fw(mode='remote', layout=4, display='NEXT'); sp('Miles option', 1); sp('Fahreheit option', 1); sp('Fast log', 0)
sp('Boost input', 2); sp('Wideband input', 1); st(noFlog=False, flCap=None); drive(True)

def csv_info(path):
    txt = open(path).read().split('\n')
    meta = [l for l in txt if l.startswith('#')]
    rows = [l for l in txt if l and not l.startswith('#')]
    head, data = rows[0], rows[1:]
    t = [float(r.split(',')[0]) for r in data]
    rate = (len(t) - 1) / (t[-1] - t[0]) if len(t) > 1 and t[-1] > t[0] else 0
    return meta, head, data, rate

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, accept_downloads=True)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
    pg.goto(B + '/'); pg.wait_for_selector('#conn.on'); pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(1800)
    pg.locator('#fastCard').scroll_into_view_if_needed(); pg.wait_for_timeout(500)
    print('card shown', pg.is_visible('#fastCard'), '| switch row', pg.is_visible('#fastSw'), '| off note', pg.is_visible('#fastOff'), '| buttons', pg.is_visible('#fastB'))
    pg.screenshot(path='test/shots/fl0.png')
    # Turn it on from the card
    pg.click('#fastCard .sw'); pg.wait_for_timeout(900)
    print('turned on: setting', pv('Fast log'), '| buttons', pg.is_visible('#fastB'), '| savebar', pg.inner_text('#saveTx'))
    # Whole drive: record ~6 s
    pg.click('#fastB'); pg.wait_for_timeout(6200)
    print('recording:', pg.inner_text('#fastRes'))
    with pg.expect_download() as dl:
        pg.click('#fastB')
    p = dl.value.path(); name = dl.value.suggested_filename
    meta, head, data, rate = csv_info(p)
    print('saved', name, '|', len(data), 'rows, about', round(rate), 'a second')
    print('  header:', head)
    print('  meta:', ' / '.join(m[2:] for m in meta if not m.startswith('# columns')))
    print('  first row:', data[0]); print('  a boosted row:', next((r for r in data if r.split(',')[3] and float(r.split(',')[3]) > 3), 'none'))
    print('  result:', pg.inner_text('#fastRes'))
    print('  map rows with data:', pg.eval_on_selector_all('#fastMap tr', "e=>e.filter(r=>[...r.querySelectorAll('td')].some(t=>t.className)).map(r=>r.querySelector('th').innerText+':'+[...r.querySelectorAll('td')].map(t=>t.className?t.innerText.split('\\n')[0]+'/'+t.className:'.').join(' '))"))
    pg.locator('#fastMap').scroll_into_view_if_needed(); pg.screenshot(path='test/shots/fl1.png')
    # Save last 30 s (the mock has been filling its ring since Fast log was turned on)
    pg.wait_for_timeout(1500)
    with pg.expect_download() as dl:
        pg.click('#fastLastB')
    meta2, head2, data2, rate2 = csv_info(dl.value.path())
    print('last 30 s:', dl.value.suggested_filename, '|', len(data2), 'rows, about', round(rate2), 'a second | kind', [m for m in meta2 if m.startswith('# kind')])
    # A recording interrupted by a reload is offered back
    pg.click('#fastB'); pg.wait_for_timeout(12500)   # autosave runs every 10 s
    n_before = pg.inner_text('#fastRes')
    pg.reload(); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(2500)
    pg.locator('#fastCard').scroll_into_view_if_needed()
    print('after reload:', n_before, '| pending shown', pg.is_visible('#fastPend'), '|', pg.inner_text('#fastPend').split('\n')[0] if pg.is_visible('#fastPend') else '')
    with pg.expect_download() as dl:
        pg.click('[data-a=fastRec]')
    meta3, head3, data3, rate3 = csv_info(dl.value.path())
    print('  recovered file:', len(data3), 'rows | pending now', pg.is_visible('#fastPend'))
    pg.reload(); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(2000)
    print('  after saving, pending again?', pg.is_visible('#fastPend'))
    # Older Remote firmware (1.4.0): no Fast log setting, no /api/flog
    sp('Fast log', 0)
    st(noFlog=True)
    # A cluster without memory for the buffer
    st(noFlog=False, flCap=0); sp('Fast log', 1); pg.reload(); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(1800)
    pg.locator('#fastCard').scroll_into_view_if_needed(); pg.click('#fastLastB'); pg.wait_for_timeout(800)
    print('no memory, last 30 s:', pg.inner_text('#fastRes'))
    pg.click('#fastB'); pg.wait_for_timeout(1200)
    print('no memory, record:', pg.inner_text('#fastRes'))
    st(flCap=None); sp('Fast log', 0)
    b.close()
drive(False)
print('errors', errs)
