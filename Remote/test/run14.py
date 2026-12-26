import json, urllib.request
from playwright.sync_api import sync_playwright
BM = open('build/bookmarklet.txt').read(); B = 'http://127.0.0.1:8765'
def L(): return json.load(urllib.request.urlopen(B + '/__log'))
def pv(*ns):
    l = L()['list']; return [next(p['value'] for p in l if p['name'] == n) for n in ns]
errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2); pg.on('pageerror', lambda e: errs.append(str(e)))
    dialogs = []; pg.on('dialog', lambda d: (dialogs.append(d.message), d.accept()))
    pg.goto(B + '/'); pg.wait_for_function("window.socket && window.socket.readyState===1"); pg.evaluate('u=>{location.href=u}', BM)
    pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(1500)
    print('two-tone button visible:', pg.is_visible('#twoB'), '| now:', pg.inner_text('#thmRes'))
    pg.click('#twoB'); pg.wait_for_function("document.getElementById('thmRes').textContent.indexOf('Green & red')>=0", timeout=30000); pg.wait_for_timeout(800)
    sc = L()['scheme']
    print('rows sent:', len([r for r in sc if r]), '| tach row:', sc[17]['end_segment'], (sc[17]['r'], sc[17]['g'], sc[17]['b']), '| speed row:', sc[27]['end_segment'], (sc[27]['r'], sc[27]['g'], sc[27]['b']), '| strip row source:', sc[29]['basecolor_enabled'])
    print('ascending ends:', all(sc[i]['end_segment'] < sc[i + 1]['end_segment'] for i in range(29)))
    print('main + custom:', pv('Main R color', 'Main G color', 'Main B color', 'Custom scheme'), '| strip:', pv('Back R color', 'Back G color', 'Back B color'))
    print('now:', pg.inner_text('#thmRes'), '| selected:', pg.eval_on_selector_all('[data-a=theme].sel', 'e=>e.map(x=>x.dataset.i)'), '| dialogs:', dialogs)
    pg.evaluate("()=>document.querySelector('.themes').scrollIntoView({block:'center'})"); pg.wait_for_timeout(200); pg.screenshot(path='test/shots/20_twotone.png')
    # rev limit 7200: red zone moves, so the tach row is sent again
    n0 = len(L()['log']); pg.fill('#revIn', '7200'); pg.click('#revSw', force=True); pg.wait_for_timeout(2500)
    new = [x for x in L()['log'][n0:] if x.startswith('scheme')]
    print('after rev limit: redSeg', pv('Redline segments'), '| scheme sends:', new, '| tach row end', L()['scheme'][17]['end_segment'])
    # back to a single colour
    pg.click('[data-a=theme][data-i="1"]'); pg.wait_for_timeout(1500)
    print('green theme: custom', pv('Custom scheme'), '| main', pv('Main R color', 'Main G color', 'Main B color'), '|', pg.inner_text('#thmRes'))
    # a custom scheme set elsewhere asks before replacing it
    urllib.request.urlopen(urllib.request.Request(B + '/set_param', data=json.dumps({'name': 'Custom scheme', 'value': 1}).encode(), headers={'Content-Type': 'application/json'}, method='POST'))
    pg.evaluate("localStorage.removeItem('dr_theme')"); pg.click('#syncB') if pg.locator('#syncB').count() else None
    pg.reload(); pg.wait_for_function("window.socket && window.socket.readyState===1"); pg.evaluate('u=>{location.href=u}', BM); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(1500)
    print('own scheme:', pg.inner_text('#thmRes'))
    dialogs.clear(); pg.click('#twoB'); pg.wait_for_timeout(500); print('asked first:', dialogs)
    pg.wait_for_function("document.getElementById('thmRes').textContent.indexOf('Green & red')>=0", timeout=30000)
    b.close()
print('errors', errs)
