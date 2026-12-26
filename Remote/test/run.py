import json, time, urllib.request, sys
from playwright.sync_api import sync_playwright

BM = open('build/bookmarklet.txt').read()
OUT = 'test/shots'
def log():
    return json.load(urllib.request.urlopen('http://127.0.0.1:8765/__log'))
def param(name):
    return next(p['value'] for p in log()['list'] if p['name'] == name)

errors = []
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('dialog', lambda d: d.accept())
    pg.goto('http://127.0.0.1:8765/')
    pg.wait_for_timeout(500)
    # run exactly as Safari would: navigate to the javascript: URL
    pg.evaluate('u => { location.href = u }', BM)
    pg.wait_for_selector('#conn.on', timeout=5000)
    pg.wait_for_timeout(800)
    print('odo shown:', pg.inner_text('#odo'), '| clock:', pg.inner_text('#clk'), '| spd:', pg.inner_text('#spdCur'), '| rpm:', pg.inner_text('#rpmCur'), '| tank:', pg.inner_text('#tankCur'))
    pg.screenshot(path=f'{OUT}/1_top.png')

    pg.click('[data-a=mfa]'); pg.wait_for_timeout(300)
    pg.click('[data-a=sync]'); pg.wait_for_timeout(600)
    print('after sync, cluster clock:', pg.inner_text('#clk'), 'server h/m', log()['h'], log()['m'])

    pg.fill('#odoIn', '84990'); pg.click('[data-a=odo]'); pg.wait_for_timeout(600)
    print('odo after set:', pg.inner_text('#odo'), 'server raw', log()['mileage'], '| savebar:', pg.inner_text('#saveTx'))

    # units: miles + fahrenheit toggle
    pg.click('[data-t=miles]'); pg.wait_for_timeout(400)
    pg.click('[data-t=fahr]'); pg.wait_for_timeout(400)
    print('Miles option ->', param('Miles option'), '| Fahreheit option ->', param('Fahreheit option'), '| unit label', pg.inner_text('.su'))

    # speedo calibration
    pg.fill('#spdShown', '60'); pg.fill('#spdGps', '57'); pg.wait_for_timeout(100)
    print('spd preview:', pg.inner_text('#spdRes'))
    pg.click('[data-a=spd]'); pg.wait_for_timeout(400)
    print('Speed coefficient ->', param('Speed coefficient'))

    # live + tach calibration
    pg.click('#liveSw'); pg.wait_for_timeout(2500)
    print('live tiles:', pg.inner_text('#tiles').replace('\n', ' '))
    pg.screenshot(path=f'{OUT}/2_live.png')
    pg.click('[data-a=rpmRead]'); pg.wait_for_timeout(1200)
    pg.fill('#rpmReal', '820'); pg.dispatch_event('#rpmReal', 'input'); pg.wait_for_timeout(100)
    print('rpm preview:', pg.inner_text('#rpmRes'))
    pg.click('[data-a=rpm]'); pg.wait_for_timeout(500)
    print('RPM Coefficient ->', param('RPM Coefficient'))
    pg.click('#liveSw'); pg.wait_for_timeout(300)

    # brightness slider + tank
    pg.evaluate("()=>{const r=document.querySelector('#br');r.value=50;r.dispatchEvent(new Event('change',{bubbles:true}))}"); pg.wait_for_timeout(400)
    print('Brightness level ->', param('Brightness level'))
    pg.fill('#tankIn', '15'); pg.click('[data-a=tank]'); pg.wait_for_timeout(400)
    print('Fuel tank capacity ->', param('Fuel tank capacity'), '| shown', pg.inner_text('#tankCur'))

    # all settings search + set
    pg.click('#allD summary'); pg.fill('#q', 'speed alert'); pg.wait_for_timeout(200)
    n = pg.locator('#plist .prm').count(); print('search "speed alert" matches:', n)
    pg.screenshot(path=f'{OUT}/3_settings.png', full_page=False)
    pg.fill('#q', 'wifi'); pg.wait_for_timeout(150)
    pg.click('#plist .sw input'); pg.wait_for_timeout(400)
    print('WiFi Auto Off via list ->', param('WiFi Auto Off'))

    # command line
    pg.click('text=Command line'); pg.fill('#cmd', '129 0'); pg.press('#cmd', 'Enter'); pg.wait_for_timeout(400)
    print('log tail:', pg.inner_text('#log').strip().split('\n')[-2:])

    pg.click('[data-a=save]'); pg.wait_for_timeout(400)
    print('after save:', pg.inner_text('#saveTx'))
    print('server cmd log:', [l for l in log()['log'] if not l.startswith(('245','246','247','248','249','250'))])
    pg.screenshot(path=f'{OUT}/4_full.png', full_page=True)

    # guard on an https page
    pg2 = ctx.new_page(); msgs = []
    pg2.on('dialog', lambda d: (msgs.append(d.message), d.dismiss()))
    pg2.set_content('<p>other site</p>')
    pg2.evaluate("()=>{try{Object.defineProperty(window,'__t',{})}catch(e){}}")
    b.close()
print('page errors:', errors)
