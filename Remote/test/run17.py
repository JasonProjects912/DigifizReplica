import json, urllib.request
from playwright.sync_api import sync_playwright
BM = open('build/bookmarklet.txt').read(); B = 'http://127.0.0.1:8765'
def L(): return json.load(urllib.request.urlopen(B + '/__log'))
def pv(*ns):
    l = L()['list']; return [next(p['value'] for p in l if p['name'] == n) for n in ns]
def warn(k): return pv(k + ' color mode', k + ' alert R', k + ' alert G', k + ' alert B')
errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2, accept_downloads=True); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
    pg.goto(B + '/'); pg.wait_for_function("window.socket && window.socket.readyState===1"); pg.evaluate("localStorage.clear()"); pg.evaluate('u=>{location.href=u}', BM)
    pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(1500)
    print('cards: builder', pg.is_visible('#sbCard'), '| warning colour', pg.is_visible('#wcSel'), '| preview shapes', pg.eval_on_selector('#sbPrev', 'e=>e.children.length'))
    # Classic: turn warnings and the rev limiter on
    pg.click('[data-a=theme][data-i="0"]'); pg.wait_for_timeout(800)
    for k in ('fuel', 'oil', 'cool'):
        pg.click('#' + k + 'Sw', force=True); pg.wait_for_timeout(900)
    pg.fill('#revIn', '7200'); pg.click('#revSw', force=True); pg.wait_for_timeout(1500)
    print('Classic: fuel', warn('Fuel'), '| oil', warn('Oil MFA'), '| coolant', warn('Coolant'), '| rpm', pv('RPM alert R', 'RPM alert G', 'RPM alert B'))
    print('  explains:', pg.inner_text('#wcRes'))
    pg.click('#twoB'); pg.wait_for_function("document.getElementById('thmRes').textContent.indexOf('Green & red')>=0", timeout=30000); pg.wait_for_timeout(1500)
    print('Green & red: fuel', warn('Fuel'), '| oil', warn('Oil MFA'), '| coolant', warn('Coolant'), '| rpm', pv('RPM alert R', 'RPM alert G', 'RPM alert B'))
    print('  explains:', pg.inner_text('#wcRes'))
    pg.select_option('#wcSel', 'off'); pg.wait_for_timeout(1500)
    print('Flash off: fuel', warn('Fuel'), '| oil', warn('Oil MFA'), '|', pg.inner_text('#wcRes'))
    pg.select_option('#wcSel', 'auto'); pg.wait_for_timeout(1500); print('Auto again: fuel', warn('Fuel'))
    # builder starts from Green & red
    print('builder says:', pg.inner_text('#sbRes'))
    pg.click('[data-a=sbPick][data-p=tach][data-c="4"]'); pg.click('[data-a=sbPick][data-p=speed][data-c="5"]'); pg.click('[data-a=sbPick][data-p=label][data-c="7"]')
    pg.evaluate("""()=>{const i=document.querySelector('input[type=color][data-p=fuel]'); i.value='#ff00aa'; i.dispatchEvent(new Event('input',{bubbles:true}))}""")
    pg.wait_for_timeout(300); print('after picks:', pg.inner_text('#sbRes'), '| fuel custom ring', pg.eval_on_selector('input[data-p=fuel]', 'e=>e.parentNode.classList.contains("on")'))
    pg.evaluate("()=>document.querySelector('#sbCard').scrollIntoView()"); pg.wait_for_timeout(200); pg.screenshot(path='test/shots/21_builder.png', full_page=False)
    pg.click('[data-a=sbApply]'); pg.wait_for_function("document.getElementById('thmRes').textContent.indexOf('My style')>=0", timeout=30000); pg.wait_for_timeout(1500)
    sc = L()['scheme']
    print('My style rows: tach', (sc[17]['r'], sc[17]['g'], sc[17]['b']), 'end', sc[17]['end_segment'], '| speed', (sc[27]['r'], sc[27]['g'], sc[27]['b']), '| fuel', (sc[25]['r'], sc[25]['g'], sc[25]['b']), '| label backlight', (sc[19]['r'], sc[19]['g'], sc[19]['b']))
    print('  main colour', pv('Main R color', 'Main G color', 'Main B color'), '| fuel warning', warn('Fuel'), '| rpm warning', pv('RPM alert R', 'RPM alert G', 'RPM alert B'))
    print('  theme:', pg.inner_text('#thmRes'), '| builder:', pg.inner_text('#sbRes'))
    with pg.expect_download() as dl:
        pg.click('[data-a=bk]')
    bk = json.load(open(dl.value.path())); print('backup app keys:', sorted(k for k in bk.get('app', {}) if 'style' in k or 'theme' in k))
    n0 = len(L()['log']); pg.click('#revSw', force=True); pg.wait_for_timeout(1500)
    print('rev limit off: tach row re-sent', [x for x in L()['log'][n0:] if x.startswith('scheme')], '| end', L()['scheme'][17]['end_segment'])
    b.close()
print('errors', errs)
