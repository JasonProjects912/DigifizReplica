import json, urllib.request, urllib.parse
from playwright.sync_api import sync_playwright
BM = open('build/bookmarklet.txt').read(); B = 'http://127.0.0.1:8765'
def L(): return json.load(urllib.request.urlopen(B + '/__log'))
def pv(*ns):
    l = L()['list']; return [next(p['value'] for p in l if p['name'] == n) for n in ns]
def fw(**q): return json.load(urllib.request.urlopen(B + '/__fw?' + '&'.join(f'{k}={v}' for k, v in q.items())))
def stset(**q): return json.load(urllib.request.urlopen(B + '/__st?set=' + urllib.parse.quote(json.dumps(q))))
errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, accept_downloads=True)
    # 1. original firmware: new cards that need 1.2 stay hidden, the rest show
    fw(mode='stock', layout=4, about='old')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
    pg.goto(B + '/'); pg.wait_for_function("window.socket && window.socket.readyState===1"); pg.evaluate("localStorage.clear()"); pg.evaluate('u=>{location.href=u}', BM)
    pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(1800)
    vis = lambda s: pg.is_visible(s)
    print('original fw: peaks', vis('#pkCard'), 'trip', vis('#tripCard'), 'wiring', vis('#wireCard'), 'lightshow', vis('#fxCard'), '| speed warn', vis('#spdwCard'), 'beeper', vis('#bzCard'), 'fuel log', vis('#flCard'), 'economy', vis('#ecCard'), 'service', vis('#svCard'))
    pg.click('#liveSw', force=True); pg.wait_for_timeout(5000); print('  live (one at a time):', pg.inner_text('#tiles').replace('\n', ' '))
    pg.close()
    # 2. Remote firmware 1.2
    fw(mode='remote', layout=4); stset(inp=0xFFFF & ~2, lamp=8, flt=[0, 0, 0, 0], drive=False)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
    pg.goto(B + '/'); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(2000)
    print('fw 1.2: peaks', vis('#pkCard'), 'trip', vis('#tripCard'), 'wiring', vis('#wireCard'), 'lightshow', vis('#fxCard'), 'beeper', vis('#bzCard'), 'economy', vis('#ecCard'))
    print('  clock auto toast/state:', pg.is_checked('#clkAuto'), '| log has clock set:', any(x.startswith('255 ') for x in L()['log']))
    print('  trips:', pg.inner_text('#trips').replace('\n', ' | '))
    # live readings via one status reply, with a faulty oil sender
    stset(flt=[0, 255, 0, 0]); n0 = len(L()['log'])
    pg.click('#liveSw', force=True); pg.wait_for_timeout(3000)
    lg = L()['log'][n0:]; print('  live:', pg.inner_text('#tiles').replace('\n', ' '), '| note:', pg.inner_text('#liveNote'))
    print('  requests in 3 s: status', sum(1 for x in lg if x == 'remote_status 0'), '| single readings', sum(1 for x in lg if x in ('245 0', '246 0', '250 0', '249 0')))
    stset(flt=[0, 0, 0, 0], drive=True); pg.wait_for_timeout(4000); print('  peaks while driving:', pg.inner_text('#pkTiles').replace('\n', ' '))
    pg.click('#liveSw', force=True); stset(drive=False)
    # wiring check: turn on high beam, press MFA reset, left turn lamp
    pg.click('#wireSw', force=True); pg.wait_for_timeout(1200)
    stset(inp=(0xFFFF & ~2) & ~(1 << 11) & ~(1 << 7), lamp=8 | 1); pg.wait_for_timeout(1200)
    rows = pg.eval_on_selector_all('#wires .wr', 'e=>e.map(r=>r.firstChild.textContent+": "+r.lastChild.textContent)'); print('  wiring:', rows)
    pg.evaluate("()=>document.querySelector('#wireCard').scrollIntoView()"); pg.wait_for_timeout(200); pg.screenshot(path='test/shots/22_wiring.png')
    pg.click('#wireSw', force=True)
    # display test sets test mode on, then back off
    pg.click('#dispB'); pg.wait_for_timeout(1200); on = pv('Test mode')[0]; pg.wait_for_timeout(10500); print('  display test: on during', on, '| after', pv('Test mode')[0])
    # recording
    pg.click('#logB'); stset(drive=True); pg.wait_for_timeout(3500)
    with pg.expect_download() as dl:
        pg.click('#logB')
    path = dl.value.path(); lines = open(path).read().strip().split('\n'); print('  drive log:', dl.value.suggested_filename, len(lines) - 1, 'rows | header', lines[0], '| row', lines[1])
    stset(drive=False)
    # beeper (inverted setting) and overheat
    pg.click('#bzSw', force=True); pg.wait_for_timeout(700); print('  beeper on -> Buzzer option', pv('Buzzer option'), '|', pg.inner_text('#bzRes'))
    pg.click('[data-t=hotBeep]', force=True); pg.wait_for_timeout(700); print('  overheat ->', pv('Overheat beeper'), '|', pg.inner_text('#bzRes'))
    # light show
    pg.select_option('#fxSel', '9'); pg.wait_for_timeout(700); print('  light show:', pv('LED effect'), '| hue enabled', not pg.is_disabled('#fxHue'))
    pg.select_option('#fxSel', '0'); pg.wait_for_timeout(500)
    # speed warning uses the warning colour, flash mode
    pg.fill('#spdwIn', '75'); pg.click('#spdwSw', force=True); pg.wait_for_timeout(900)
    print('  speed warning:', pv('Speed color mode', 'Speed alert threshold', 'Speed alert R', 'Speed alert G', 'Speed alert B'), '|', pg.inner_text('#spdwRes'))
    # fuel log: two full fill-ups 300 miles apart
    pg.fill('#flIn', '10'); pg.click('[data-a=flAdd]'); pg.wait_for_timeout(800)
    urllib.request.urlopen(urllib.request.Request(B + '/__st?set=' + urllib.parse.quote(json.dumps({'mileage': (123456 + 300) * 3600}))))
    pg.fill('#flIn', '12.5'); pg.click('[data-a=flAdd]'); pg.wait_for_timeout(800)
    print('  fuel log:', pg.inner_text('#flRes'), '| list:', pg.inner_text('#flList').replace('\n', ' / '))
    # economy settings
    pg.fill('#ccIn', '1984'); pg.click('[data-a=ccSet]'); pg.wait_for_timeout(700); print('  economy:', pv('Engine size cc'), '|', pg.inner_text('#ecNote')[:70])
    # service: oil change done now, then 2,500 mi later
    pg.click('[data-a=svDone][data-i="0"]'); pg.wait_for_timeout(800)
    urllib.request.urlopen(B + '/__st?set=' + urllib.parse.quote(json.dumps({'mileage': (123456 + 300 + 2500) * 3600})))
    pg.evaluate("()=>document.querySelector('[data-a=svDone][data-i=\"1\"]').scrollIntoView()"); pg.click('[data-a=svDone][data-i="1"]'); pg.wait_for_timeout(800)
    print('  service:', pg.inner_text('#svList').replace('\n', ' / ')[:260])
    with pg.expect_download() as dl:
        pg.click('[data-a=bk]')
    bk = json.load(open(dl.value.path())); print('  backup keeps:', sorted(k for k in bk.get('app', {}) if k in ('dr_fuel_log', 'dr_service', 'dr_clock_auto', 'dr_spdw_warn')))
    for sel, name in (('#pkCard', '23_peaks'), ('#flCard', '24_fuel'), ('#svCard', '25_service'), ('#fxCard', '26_fx')):
        pg.evaluate(f"()=>document.querySelector('{sel}').scrollIntoView()"); pg.wait_for_timeout(200); pg.screenshot(path=f'test/shots/{name}.png')
    b.close()
fw(mode='stock', layout=4, about='new'); print('errors', errs)
