import json, urllib.request, time
from playwright.sync_api import sync_playwright
BM = open('build/bookmarklet.txt').read()
B = 'http://127.0.0.1:8765'
def L(): return json.load(urllib.request.urlopen(B + '/__log'))
def pv(n): return next(p['value'] for p in L()['list'] if p['name'] == n)
def setp(n, v):
    r = urllib.request.Request(B + '/set_param', data=json.dumps({'name': n, 'value': v}).encode(), method='POST', headers={'Content-Type': 'application/json'})
    urllib.request.urlopen(r).read()
C = ['Coolant color mode', 'Coolant alert threshold', 'Coolant alert hysteresis', 'Coolant alert R']
def cs(): return [pv(n) for n in C]
errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, accept_downloads=True)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
    pg.goto(B + '/'); pg.evaluate('u=>{location.href=u}', BM); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(700)
    # ---- coolant
    print('cool card visible:', pg.is_visible('#coolCard'), '| input', pg.input_value('#coolIn'), pg.inner_text('#coolU'), '|', pg.inner_text('#coolRes'))
    pg.click('#coolSw'); pg.wait_for_timeout(900); print('on:', cs(), '|', pg.inner_text('#coolRes'), '|', pg.inner_text('#saveTx'))
    pg.click('[data-t=fahr]', force=True); pg.wait_for_timeout(600); print('fahrenheit ->', pg.input_value('#coolIn'), pg.inner_text('#coolU'), '|', pg.inner_text('#coolRes'))
    pg.fill('#coolIn', '221'); pg.dispatch_event('#coolIn', 'change'); pg.wait_for_timeout(900); print('221F ->', cs(), '|', pg.inner_text('#coolRes'))
    pg.fill('#coolIn', '300'); pg.dispatch_event('#coolIn', 'change'); pg.wait_for_timeout(700); print('300F ->', pg.is_checked('#coolSw'), cs())
    pg.fill('#coolIn', '221'); pg.click('#coolSw'); pg.wait_for_timeout(800); print('re-on:', cs())
    pg.click('#coolSw'); pg.wait_for_timeout(800); print('off:', cs(), '|', pg.inner_text('#coolRes'))
    pg.click('[data-a=save]'); pg.wait_for_timeout(400)
    pg.click('[data-a=alTest][data-k=cool]'); pg.wait_for_timeout(1500); print('during test:', cs(), 'btn disabled', pg.is_disabled('[data-a=alTest][data-k=cool]'))
    pg.wait_for_timeout(5200); print('after test:', cs(), '|', pg.inner_text('#saveTx'), '| sw', pg.is_checked('#coolSw'))
    pg.evaluate("()=>document.querySelector('#coolCard').scrollIntoView({block:'center'})"); pg.wait_for_timeout(200); pg.screenshot(path='test/shots/9_cool.png')
    # ---- backup
    print('restore-last visible before backup:', pg.is_visible('#rsLastB'))
    with pg.expect_download() as dl:
        pg.click('[data-a=bk]')
    f = dl.value; path = '/tmp/' + f.suggested_filename; f.save_as(path)
    bk = json.load(open(path)); pg.wait_for_timeout(300)
    print('file:', f.suggested_filename, '| kind', bk['kind'], '| odo', bk['odometer'], bk['odometerUnit'], '| n', len(bk['settings']), '| app', bk['app'], '| has MFA state', 'MFA function state' in bk['settings'])
    print('bkRes:', pg.inner_text('#bkRes')); print('restore-last btn:', pg.is_visible('#rsLastB'), pg.inner_text('#rsLastB'))
    pg.evaluate("()=>document.querySelector('[data-a=bk]').scrollIntoView({block:'center'})"); pg.wait_for_timeout(200); pg.screenshot(path='test/shots/10_bk.png')
    # ---- mess things up
    setp('Fuel tank capacity', 40); setp('Main R color', 10); setp('Lambda V high', 3.1); setp('Coolant color mode', 2)
    pg.fill('#odoIn', '5'); pg.click('[data-a=odo]'); pg.wait_for_timeout(700)
    pg.click('[data-a=save]'); pg.wait_for_timeout(400)
    # ---- restore from file
    pg.set_input_files('#rsFile', path); pg.wait_for_timeout(1200)
    print('sum:', pg.inner_text('#rsSum')); print('odo row:', pg.inner_text('#rsOdo').replace('\n', ' | ')); print('go btn:', pg.inner_text('#rsGo'), pg.is_disabled('#rsGo'))
    pg.click('#rsBox summary'); pg.wait_for_timeout(200); print('list:', pg.inner_text('#rsList').replace('\n', ' ; '))
    pg.evaluate("()=>document.querySelector('#rsBox').scrollIntoView({block:'center'})"); pg.wait_for_timeout(200); pg.screenshot(path='test/shots/11_rs.png')
    pg.click('#rsOdoSw', force=True); pg.click('#rsGo'); pg.wait_for_timeout(2500)
    print('after restore:', pv('Fuel tank capacity'), pv('Main R color'), pv('Lambda V high'), pv('Coolant color mode'), '| mileage', L()['mileage'] // 3600)
    print('bkRes:', pg.inner_text('#bkRes'), '| box shown', pg.is_visible('#rsBox'), '|', pg.inner_text('#saveTx'), '| odo text', pg.inner_text('#odo'))
    print('last cmds:', [x for x in L()['log'] if not x.startswith('set_param')][-4:])
    # ---- restore last (local copy): should all match
    pg.click('#rsLastB'); pg.wait_for_timeout(1200); print('restore last:', pg.inner_text('#rsSum'), '| go disabled', pg.is_disabled('#rsGo'))
    pg.click('[data-a=rsNo]'); pg.wait_for_timeout(200); print('cancel hides box:', not pg.is_visible('#rsBox'))
    # ---- bad file
    open('/tmp/bad.json', 'w').write('{"hello":1}')
    pg.set_input_files('#rsFile', '/tmp/bad.json'); pg.wait_for_timeout(500); print('bad file toast:', pg.inner_text('#toast'))
    # ---- reload keeps restore-last
    pg.reload(); pg.wait_for_timeout(500); pg.evaluate('u=>{location.href=u}', BM); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(800)
    print('after reload restore-last:', pg.is_visible('#rsLastB'), '| cool input', pg.input_value('#coolIn'), pg.inner_text('#coolU'))
    b.close()
print('errors', errs)
