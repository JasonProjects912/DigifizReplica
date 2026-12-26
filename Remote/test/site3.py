from playwright.sync_api import sync_playwright
import http.server, threading, functools
h=functools.partial(http.server.SimpleHTTPRequestHandler, directory='build/site')
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8779),h); threading.Thread(target=srv.serve_forever,daemon=True).start()
errs=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    p=b.new_page(viewport={'width':390,'height':844}); p.on('pageerror',lambda e:errs.append(str(e)))
    p.goto('http://127.0.0.1:8779/index.html'); p.wait_for_timeout(1500)
    p.screenshot(path='test/shots/16_site_top.png', full_page=True); p.locator('iframe').scroll_into_view_if_needed(); f=p.frame_locator('iframe'); f.locator('#conn.on').wait_for()
    f.locator('#tankIn').fill('55'); f.locator('[data-a=tank]').click(); p.wait_for_timeout(600)
    print('boost card present:', f.locator('#bstCard').count(), '| tank after 55:', f.locator('#tankCur').inner_text(), '/', f.locator('#tankL').inner_text())
    print('copy matches:', p.eval_on_selector('#code','e=>e.value')==open('build/bookmarklet.txt').read())
    b.close()
print('errors', errs); srv.shutdown()
