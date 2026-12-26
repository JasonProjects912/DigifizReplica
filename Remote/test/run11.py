import json, struct, urllib.request
from playwright.sync_api import sync_playwright
BM = open('build/bookmarklet.txt').read()
B = 'http://127.0.0.1:8765'
def L(): return json.load(urllib.request.urlopen(B + '/__log'))
def pv(*ns):
    l = L()['list']; return [next(p['value'] for p in l if p['name'] == n) for n in ns]
def fw(**q): return json.load(urllib.request.urlopen(B + '/__fw?' + '&'.join(f'{k}={v}' for k, v in q.items())))

def image(path, tag=b'DFZ-LAYOUT-4MB', chip=9, project=b'Digifiz', version=b'remote-1.0', size=300000, magic=0xE9):
    code = 3  # both layouts are built with an 8 MB flash header
    h = bytearray(24); h[0] = magic; h[1] = 4; h[2] = 2; h[3] = (code << 4) | 0xF; h[12:14] = struct.pack('<H', chip)
    seg = struct.pack('<II', 0x3C000020, 0x100)
    d = bytearray(256); d[0:4] = struct.pack('<I', 0xABCD5432); d[16:16 + len(version)] = version; d[48:48 + len(project)] = project
    d[80:88] = b'08:41:00'; d[96:107] = b'Dec 23 2026'; d[112:118] = b'v5.2.1'
    body = bytes(h) + seg + bytes(d) + b'\0' * 5000 + tag + b'\0'; open(path, 'wb').write(body + b'\0' * (size - len(body)))
image('/tmp/ok4.bin'); image('/tmp/ok8.bin', tag=b'DFZ-LAYOUT-8MB\0/oscilloscope_dump'); image('/tmp/c3.bin', chip=5); image('/tmp/other.bin', project=b'tasmota')
image('/tmp/stock4.bin', tag=b'', version=b'v2.1.1'); image('/tmp/stock8.bin', tag=b'/oscilloscope_dump', version=b'v2.1.1')
image('/tmp/big4.bin', size=1200000)
open('/tmp/junk.bin', 'wb').write(b'hello' * 100)

errs = []
fw(mode='stock', layout=4)
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, accept_downloads=True)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
    pg.goto(B + '/'); pg.wait_for_function("window.socket && window.socket.readyState===1"); pg.evaluate('u=>{location.href=u}', BM)
    pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(1500)
    # stock firmware: new switches hidden, version read from the original page
    print('stock: clock12 row visible', pg.is_visible('[data-k=clock12]'), '| logo row visible', pg.is_visible('[data-k=logo]'))
    print('stock fw:', pg.inner_text('#fwVer'), '|', pg.inner_text('#fwSub'))
    print('theme:', pg.inner_text('#thmRes'), '| selected', pg.eval_on_selector_all('[data-a=theme].sel', 'e=>e.map(x=>x.textContent)'))
    # themes
    pg.click('[data-a=theme][data-i="2"]'); pg.wait_for_timeout(1200)
    print('amber:', pv('Main R color', 'Main G color', 'Main B color'), '| strip', pv('Back R color', 'Back G color', 'Back B color'), '|', pg.inner_text('#thmRes'))
    pg.click('#topSw', force=True); pg.wait_for_timeout(800); print('strip off:', pv('Back R color', 'Back G color', 'Back B color'))
    pg.click('[data-a=theme][data-i="4"]'); pg.wait_for_timeout(1200)
    print('blue with strip off:', pv('Main R color', 'Main G color', 'Main B color'), '| strip', pv('Back R color', 'Back G color', 'Back B color'))
    pg.click('#topSw', force=True); pg.wait_for_timeout(800); print('strip back on:', pv('Back R color', 'Back G color', 'Back B color'))
    pg.evaluate("()=>document.querySelector('.themes').scrollIntoView({block:'center'})"); pg.wait_for_timeout(200); pg.screenshot(path='test/shots/17_theme.png')
    # firmware file checks
    for f in ['/tmp/junk.bin', '/tmp/c3.bin', '/tmp/other.bin', '/tmp/ok8.bin', '/tmp/stock8.bin', '/tmp/big4.bin', '/tmp/stock4.bin', '/tmp/ok4.bin']:
        pg.set_input_files('#fwFile', f); pg.wait_for_timeout(400)
        print(f.split('/')[-1], '->', pg.inner_text('#fwInfo'), '| install enabled', not pg.is_disabled('#fwGo'), '|', pg.inner_text('#fwGo'))
    pg.evaluate("()=>document.querySelector('#fwBox').scrollIntoView({block:'center'})"); pg.wait_for_timeout(200); pg.screenshot(path='test/shots/18_fw.png')
    # install: backup first, then upload, then the page moves to the built-in Remote
    print('steps before backup:', pg.inner_text('#fwBkTx'), '| primary is backup', 'p' in pg.get_attribute('#fwBk', 'class'))
    with pg.expect_download() as dl:
        pg.click('#fwBk')
    print('step 1 backup:', dl.value.suggested_filename); pg.wait_for_timeout(2000)
    print('steps after backup:', pg.inner_text('#fwBkTx'), '| primary is install', 'p' in pg.get_attribute('#fwGo', 'class'))
    fw(drop=1)  # the first upload loses its connection part-way
    pg.evaluate('window.__old = 1'); pg.click('#fwGo'); pg.wait_for_timeout(4500)
    print('after a dropped upload:', pg.inner_text('#fwInfo'))
    pg.wait_for_timeout(1500); print('during:', pg.inner_text('#fwGo'), '|', pg.inner_text('#fwInfo'))
    pg.wait_for_function('!window.__old', timeout=40000); pg.wait_for_selector('#conn.on', timeout=20000); pg.wait_for_timeout(1500)
    print('uploads:', fw()['uploads'], '| dropped:', fw().get('drops'), '| mode now', fw()['mode'])
    print('after install fw:', pg.inner_text('#fwVer'), '|', pg.inner_text('#fwSub'), '| title', pg.title())
    print('native: clock12 row', pg.is_visible('[data-k=clock12]'), '| logo row', pg.is_visible('[data-k=logo]'))
    pg.click('[data-t=clock12]', force=True); pg.wait_for_timeout(600); pg.click('[data-t=logo]', force=True); pg.wait_for_timeout(600)
    print('switches:', pv('12-hour clock', 'Logo light'))
    print('apple meta:', pg.eval_on_selector('meta[name=apple-mobile-web-app-capable]', 'e=>e.content'))
    pg.evaluate("()=>document.querySelector('[data-k=clock12]').scrollIntoView({block:'center'})"); pg.wait_for_timeout(200); pg.screenshot(path='test/shots/19_native.png')
    # wrong layout on the built-in Remote
    pg.set_input_files('#fwFile', '/tmp/ok8.bin'); pg.wait_for_timeout(400); print('native 8MB file ->', pg.inner_text('#fwInfo'))
    # going back: install an original firmware file from the built-in Remote
    pg.set_input_files('#fwFile', '/tmp/stock4.bin'); pg.wait_for_timeout(400); print('native, original file ->', pg.inner_text('#fwInfo'))
    pg.evaluate('window.__old = 1'); pg.click('#fwGo'); pg.wait_for_function('!window.__old', timeout=40000); pg.wait_for_timeout(800)
    print('after going back: mode', fw()['mode'], '| original page shown', pg.locator('#wsStatus').count() == 1, '| url', pg.url)
    fw(mode='remote'); pg.goto(B + '/'); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(800)
    # original page link
    pg.click('[data-a=portal]'); pg.wait_for_timeout(800); print('original page url:', pg.url)
    # 8 MB stock guess via HEAD probe (no About text)
    b.close()
fw(mode='stock', layout=4)
print('errors', errs)
