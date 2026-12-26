import json, urllib.request
from playwright.sync_api import sync_playwright
BM = open('build/bookmarklet.txt').read()
B = 'http://127.0.0.1:8765'; F = 'dist/'
def fw(**q): return json.load(urllib.request.urlopen(B + '/__fw?' + '&'.join(f'{k}={v}' for k, v in q.items())))
def L(): return json.load(urllib.request.urlopen(B + '/__log'))
errs, dialogs = [], []
def on_dialog(d):
    dialogs.append(d.message)
    (d.dismiss if 'can’t tell' in d.message else d.accept)()
def check(pg, name):
    pg.set_input_files('#fwFile', F + name); pg.wait_for_timeout(700)
    t = pg.inner_text('#fwInfo').replace('\n', ' ')
    print(f'  {name:26} install {"OFF" if pg.is_disabled("#fwGo") else "on "} | {t[:170]}')
def open_remote(pg, native):
    if native: pg.goto(B + '/')
    else:
        pg.goto(B + '/'); pg.wait_for_function("window.socket && window.socket.readyState===1"); pg.evaluate('u=>{location.href=u}', BM)
    pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(1800)
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, accept_downloads=True)
    for title, q, native, files in [
        ('A. Digifiz Next, original firmware', dict(mode='stock', layout=4, display='NEXT', about='old'), False,
         ['refiz.bin', 'next-official-4mb.bin', 'next-remote-1.2.3-4mb.bin', 'next-remote-1.2.3-8mb.bin', 'bootloader.bin', 'partition-table.bin', 'ota_data_initial.bin', 'Digifiz.elf', 'refiz-firmware.zip', 'digifiz-g2.hex', 'unknown.bin']),
        ('B. ReFIZ, original firmware', dict(mode='stock', layout=4, display='REFIZ', about='old'), False, ['next-remote-1.2.3-4mb.bin', 'next-official-4mb.bin', 'refiz.bin']),
        ('C. Cluster type unknown', dict(mode='stock', layout=4, display='ERR', about='old'), False, ['next-remote-1.2.3-4mb.bin', 'refiz.bin']),
        ('D. Digifiz Next on Remote 1.2.3', dict(mode='remote', layout=4, display='NEXT', apiDisplay='1'), True, ['refiz.bin', 'next-remote-1.2.3-4mb.bin']),
        ('E. Digifiz Next on Remote 1.2.2 (no type reported)', dict(mode='remote', layout=4, display='NEXT', apiDisplay='0'), True, ['refiz.bin', 'next-remote-1.2.3-4mb.bin'])]:
        fw(**q); pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', on_dialog)
        open_remote(pg, native); print(title, '->', pg.inner_text('#fwSub'))
        for f in files: check(pg, f)
        if title.startswith('A'):
            # unknown file: install asks first; declining sends nothing
            n0 = len(L().get('uploads', [])) if isinstance(L(), dict) else 0
            up0 = json.load(urllib.request.urlopen(B + '/__fw')).get('uploads', [])
            pg.set_input_files('#fwFile', F + 'unknown.bin'); pg.wait_for_timeout(500)
            pg.click('#fwBk'); pg.wait_for_timeout(2500); dialogs.clear(); pg.click('#fwGo'); pg.wait_for_timeout(1500)
            up1 = json.load(urllib.request.urlopen(B + '/__fw')).get('uploads', [])
            print('  unknown file, Install: asked ->', [d[:95] for d in dialogs], '| declined, uploads sent:', len(up1) - len(up0))
        pg.close()
    print('errors', errs)
