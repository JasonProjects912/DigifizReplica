import json, urllib.request
from playwright.sync_api import sync_playwright
BM = open('build/bookmarklet.txt').read()
B = 'http://127.0.0.1:8765'
def L(): return json.load(urllib.request.urlopen(B + '/__log'))
def pv(*ns):
    l = L()['list']; return [next(p['value'] for p in l if p['name'] == n) for n in ns]
def drive(on): urllib.request.urlopen(B + '/__drive?on=' + ('1' if on else '0')).read()
OIL = ['Oil MFA color mode', 'Oil MFA alert threshold', 'MFA function state']
FUEL = ['Fuel color mode', 'Fuel alert threshold', 'Fuel alert hysteresis']
G = ['1-st gear coefficient', '2-nd gear coefficient', '3-rd gear coefficient', '4-th gear coefficient', '5-th gear coefficient', '6-th gear coefficient', 'Gear change indicator', 'Gear indicator in refuel']
errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
    pg.goto(B + '/'); pg.evaluate('u=>{location.href=u}', BM); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(700)
    print('cards:', [pg.is_visible('#' + k + 'Card') for k in ['cool', 'oil', 'gear', 'fuel']])
    # oil
    print('oil:', pg.input_value('#oilIn'), pg.inner_text('#oilU'), '|', pg.inner_text('#oilRes'))
    pg.click('#oilSw'); pg.wait_for_timeout(900); print('oil on:', pv(*OIL), '|', pg.inner_text('#oilRes'))
    pg.click('[data-a=alTest][data-k=oil]'); pg.wait_for_timeout(1500); print('oil during test:', pv(*OIL)); pg.wait_for_timeout(5200); print('oil after test:', pv(*OIL), pg.inner_text('#oilRes'))
    # fuel
    print('fuel:', pg.input_value('#fuelIn'), pg.inner_text('#fuelU'), '|', pg.inner_text('#fuelRes'))
    pg.click('#fuelSw'); pg.wait_for_timeout(900); print('fuel on:', pv(*FUEL), '|', pg.inner_text('#fuelRes'))
    pg.click('[data-t=gal]', force=True); pg.wait_for_timeout(700); print('gallons ->', pg.input_value('#fuelIn'), pg.inner_text('#fuelU'), '|', pg.inner_text('#fuelRes'))
    pg.fill('#fuelIn', '3'); pg.dispatch_event('#fuelIn', 'change'); pg.wait_for_timeout(900); print('3 gal ->', pv(*FUEL), '|', pg.inner_text('#fuelRes'))
    pg.click('[data-a=alTest][data-k=fuel]'); pg.wait_for_timeout(1200); print('fuel during test:', pv(*FUEL)); pg.wait_for_timeout(5200); print('fuel after test:', pv(*FUEL))
    pg.evaluate("()=>document.querySelector('#fuelCard').scrollIntoView({block:'center'})"); pg.wait_for_timeout(200); pg.screenshot(path='test/shots/12_fuel.png')
    # gear
    print('gear:', pg.inner_text('#gearRes'))
    pg.click('#gearSw', force=True); pg.wait_for_timeout(500); print('switch before learning ->', pg.is_checked('#gearSw'), '|', pg.inner_text('#toast'))
    drive(True); pg.click('#gLearnB'); pg.wait_for_timeout(9000); print('live:', pg.inner_text('#gLive'))
    pg.click('#gLearnB'); pg.wait_for_timeout(300); print('short stop:', pg.inner_text('#gFoundTx'), '| use disabled', pg.is_disabled('#gUseB'), '| btn', pg.inner_text('#gLearnB'))
    pg.click('#gLearnB'); pg.wait_for_timeout(42000); pg.click('#gLearnB'); pg.wait_for_timeout(300); drive(False)
    print('long stop:', pg.inner_text('#gFoundTx'), '| use disabled', pg.is_disabled('#gUseB'))
    pg.evaluate("()=>document.querySelector('#gearCard').scrollIntoView({block:'center'})"); pg.wait_for_timeout(200); pg.screenshot(path='test/shots/13_gear.png')
    pg.click('#gUseB'); pg.wait_for_timeout(1200); print('applied:', pv(*G), '|', pg.inner_text('#gearRes'), '|', pg.inner_text('#saveTx'))
    pg.click('#gearSw', force=True); pg.wait_for_timeout(700); print('gear off:', pv('Gear change indicator'), pg.is_checked('#gearSw'))
    pg.click('#gearSw', force=True); pg.wait_for_timeout(700); print('gear on:', pv('Gear change indicator'), pg.is_checked('#gearSw'), '|', pg.inner_text('#gearRes'))
    b.close()
print('errors', errs)
