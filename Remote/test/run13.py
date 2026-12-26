# Demo page: the firmware card works on the simulated cluster and never calls the page's own host
import http.server, threading, functools
from playwright.sync_api import sync_playwright
h = functools.partial(http.server.SimpleHTTPRequestHandler, directory='build/site')
class Q(h.func): 
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8780), functools.partial(Q, directory='build/site'))
threading.Thread(target=srv.serve_forever, daemon=True).start()
reqs, errs = [], []
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}, accept_downloads=True)
    pg.on('request', lambda r: reqs.append(r.method + ' ' + r.url.split('8780')[-1])); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://127.0.0.1:8780/demo.html'); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(1200)
    print('demo fw:', pg.inner_text('#fwVer'), '|', pg.inner_text('#fwSub'))
    print('demo rows: clock12', pg.is_visible('[data-k=clock12]'), '| logo', pg.is_visible('[data-k=logo]'))
    pg.click('[data-a=theme][data-i="3"]'); pg.wait_for_timeout(500); print('theme:', pg.inner_text('#thmRes'))
    pg.set_input_files('#fwFile', 'dist/digifiz-next-remote-1.4.0-4mb.bin'); pg.wait_for_timeout(800); print('file:', pg.inner_text('#fwInfo'))
    with pg.expect_download() as dl:
        pg.click('#fwBk')
    pg.wait_for_timeout(1800); pg.click('#fwGo')
    pg.wait_for_timeout(1200); print('during:', pg.inner_text('#fwGo'))
    pg.wait_for_function("document.getElementById('toast').textContent.indexOf('Demo:')===0", timeout=15000); print('toast:', pg.inner_text('#toast'), '| box hidden', not pg.is_visible('#fwBox'))
    pg.click('[data-a=portal]'); pg.wait_for_timeout(300); print('portal toast:', pg.inner_text('#toast'))
    b.close()
print('requests:', sorted(set(reqs)))
print('errors', errs)
