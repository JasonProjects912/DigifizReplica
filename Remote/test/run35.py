# Check engine light (1.5.0): the cluster reads the ECU's wire, judges it only once the engine has run for the start
# delay, spots flashing, keeps a log of changes, and can light the logo as a check engine light.
import json, re, time, urllib.request, urllib.parse
BM = open('build/bookmarklet.txt').read()
from playwright.sync_api import sync_playwright
B = 'http://127.0.0.1:8765'
def fw(**q): return json.load(urllib.request.urlopen(B + '/__fw?' + '&'.join(f'{k}={v}' for k, v in q.items())))
def sp(n, v): urllib.request.urlopen(urllib.request.Request(B + '/set_param', data=json.dumps({'name': n, 'value': v}).encode(), headers={'Content-Type': 'application/json'}))
def pv(n): return [p for p in json.load(urllib.request.urlopen(B + '/params?type=params'))['params'] if p['name'] == n][0]['value']
def st(**s): urllib.request.urlopen(B + '/__st?set=' + urllib.parse.quote(json.dumps(s)))
def engine(on): urllib.request.urlopen(B + '/__engine?off=' + ('0' if on else '1'))
def api(): return json.load(urllib.request.urlopen(B + '/api/cel'))
errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    # Original firmware: no card
    fw(mode='stock'); ctx = b.new_context(viewport={'width': 390, 'height': 844}, accept_downloads=True)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
    pg.goto(B + '/'); pg.wait_for_function("window.socket && window.socket.readyState===1"); pg.evaluate('u=>{location.href=u}', BM); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(1500)
    print('stock firmware: card shown', pg.is_visible('#celCard'), '| logo toggle shown', pg.is_visible('[data-t=logoCel]'))

    fw(mode='remote', layout=4, display='NEXT'); sp('Miles option', 1); sp('Boost input', 2); sp('Wideband input', 1); sp('Fast log', 1)
    urllib.request.urlopen(B + '/api/flog?from=0&max=1').read()  # the mock starts keeping readings at its first fast log request (the firmware, when Fast log is turned on)
    st(mil='off', milKeyOff=False, drive=False); engine(False)
    pg.goto(B + '/'); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(1500)
    card = lambda: pg.inner_text('#celTiles').replace('\n', ' ') + ' | ' + pg.inner_text('#celNow')
    logt = lambda: pg.inner_text('#celLog').replace('\n', ' / ')
    pg.locator('#celCard').scroll_into_view_if_needed(); pg.wait_for_timeout(2200)
    print('card shown', pg.is_visible('#celCard'), '| delay field', pg.input_value('#celDl'))
    print('key on, engine off:', card())
    print('  log:', logt())
    st(milKeyOff=True); pg.wait_for_timeout(1800); print('no wire to the cluster:', card()); st(milKeyOff=False)

    # Start with a known code: the light stays on
    st(mil='on'); engine(True); pg.wait_for_timeout(2200); print('2 s after start:', card())
    pg.wait_for_timeout(4500); print('6.5 s after start:', card()); print('  log:', logt())
    engine(False); pg.wait_for_timeout(2000); engine(True); pg.wait_for_timeout(7000); print('next start, still on:', pg.inner_text('#celTiles').replace('\n', ' '), '| log entries', len(api()['log']))

    # Live readings tile, wiring check, logo toggle and the face
    pg.locator('#liveSw').scroll_into_view_if_needed(); pg.click('#liveSw'); pg.wait_for_timeout(1500)
    print('live tile:', pg.inner_text('#lvCelT').replace('\n', ' ') if pg.is_visible('#lvCelT') else 'hidden'); pg.click('#liveSw')
    pg.click('#wireSw'); pg.wait_for_timeout(1500); print('wiring check row:', [r for r in pg.inner_text('#wires').split('\n\n') if 'Check engine' in r] or pg.inner_text('#wires').replace('\n', ' ')[:200]); pg.click('#wireSw')
    pg.locator('#celCard').scroll_into_view_if_needed(); pg.click('#celCard [data-t=logoCel]'); pg.wait_for_timeout(600)
    print('logo toggle: setting', pv('Logo light shows check engine'), '| theme card toggle checked', pg.is_checked('[data-t=logoCel] >> nth=1'), pg.is_checked('#celCard [data-t=logoCel]'), '|', pg.inner_text('#toast'))
    pg.locator('#thFace').scroll_into_view_if_needed(); pg.wait_for_timeout(2500)
    print('face logo with the light on:', pg.get_attribute('#thFace .plg', 'fill'))

    # A misfire: the ECU flashes it, then it stays on
    pg.locator('#celCard').scroll_into_view_if_needed(); st(mil='flash'); pg.wait_for_timeout(4500); print('flashing:', card()); print('  log:', logt())
    pg.locator('#thFace').scroll_into_view_if_needed(); fills = set()
    for _ in range(12): fills.add(pg.get_attribute('#thFace .plg', 'fill')); pg.wait_for_timeout(250)
    print('face logo while flashing:', sorted(fills))
    pg.locator('#celCard').scroll_into_view_if_needed(); st(mil='on'); pg.wait_for_timeout(4000); print('flashing stopped:', card()); print('  log:', logt())
    st(mil='off'); pg.wait_for_timeout(4000); print('code cleared:', card()); print('  log:', logt())
    pg.locator('#thFace').scroll_into_view_if_needed(); pg.wait_for_timeout(1500); print('face logo with the light off:', pg.get_attribute('#thFace .plg', 'fill'))

    # Fast log: the last 30 s has the check engine column and says it flashed
    # (the card on screen keeps the status coming, which is what moves the mock's check engine light along)
    st(mil='flash'); time.sleep(8); st(mil='off'); time.sleep(4); pg.locator('#fastCard').scroll_into_view_if_needed(); pg.wait_for_timeout(500)
    try:
        with pg.expect_download(timeout=15000) as dl: pg.click('#fastLastB')
    except Exception as e:
        print('  no download:', pg.inner_text('#fastRes')[:300], '| toast', pg.inner_text('#toast'), errs); raise
    txt = open(dl.value.path()).read(); lines = txt.split('\n'); hi = [i for i, l in enumerate(lines) if l.startswith('time_s,')][0]; cols = lines[hi].split(',')
    rows = [l.split(',') for l in lines[hi + 1:] if l and not l.startswith('#')]; ci = cols.index('check_engine')
    print('fast log: column', 'check_engine' in cols, '| values', sorted(set(r[ci] for r in rows)), '| meta', [l for l in lines[:hi] if 'check engine' in l][:1])
    print('  footer:', [l for l in lines if l.startswith('# check engine light flashed')], '| result', re.search(r'The check engine light flashed.*? s\.', pg.inner_text('#fastRes')).group(0) if 'check engine' in pg.inner_text('#fastRes') else pg.inner_text('#fastRes'))

    # Start delay and clearing the log
    pg.locator('#celCard').scroll_into_view_if_needed()
    pg.fill('#celDl', '40'); pg.click('[data-a=celDlSet]'); pg.wait_for_timeout(300); print('delay 40:', pg.inner_text('#toast'))
    pg.fill('#celDl', '8'); pg.click('[data-a=celDlSet]'); pg.wait_for_timeout(600); print('delay 8:', pv('Check engine start delay s'), '|', pg.inner_text('#toast'))
    st(mil='on'); pg.wait_for_timeout(4000); n0 = len(api()['log'])
    pg.click('[data-a=celClr]'); pg.wait_for_timeout(1200); print('cleared:', logt(), '| on the cluster', len(api()['log']), 'entries (was', n0, ')')
    engine(False); pg.wait_for_timeout(2000); engine(True); pg.wait_for_timeout(6000); print('6 s after start with an 8 s delay:', pg.inner_text('#celTiles').replace('\n', ' '))
    pg.wait_for_timeout(4000); print('10 s after start, still on: log', logt())
    pg.locator('#celCard').screenshot(path='test/shots/cel35.png')
    sp('Check engine start delay s', 5); sp('Logo light shows check engine', 0); sp('Fast log', 0); sp('Boost input', 0); sp('Wideband input', 0); sp('Miles option', 0)
    st(mil='off', milKeyOff=False); engine(True); urllib.request.urlopen(B + '/__st?set=' + urllib.parse.quote('{}'))
    ctx.close(); b.close()
print('errors', errs)
