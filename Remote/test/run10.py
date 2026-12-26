from playwright.sync_api import sync_playwright
BM = open('build/bookmarklet.txt').read()
B = 'http://127.0.0.1:8765'
errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    def fresh():
        pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        return pg
    def run(pg): pg.evaluate('u=>{location.href=u}', BM)
    # 1. blank page -> wrong-page dialog, dismissed
    pg = fresh(); msgs = []
    pg.on('dialog', lambda dl: (msgs.append((dl.type, dl.message)), dl.dismiss()))
    pg.goto('about:blank'); run(pg); pg.wait_for_timeout(500)
    print('1 blank:', msgs[0][0], '| url', pg.url); print(msgs[0][1]); print('---')
    # 1b. accept -> goes to 192.168.4.1
    pg.route('http://192.168.4.1/**', lambda r: r.fulfill(status=200, content_type='text/html', body='<p>cluster page stand-in</p>'))
    pg.remove_listener('dialog', pg.listeners('dialog')[0]) if hasattr(pg, 'listeners') else None
    pg2 = fresh(); pg2.route('http://192.168.4.1/**', lambda r: r.fulfill(status=200, content_type='text/html', body='<p>cluster page stand-in</p>'))
    pg2.on('dialog', lambda dl: dl.accept()); pg2.goto('about:blank'); run(pg2); pg2.wait_for_timeout(1000)
    print('1b accept ->', pg2.url)
    # 2. http page with a domain name and no socket -> wrong page
    pg = fresh(); m2 = []; pg.on('dialog', lambda dl: (m2.append(dl.message[:50]), dl.dismiss()))
    pg.goto('http://localhost:8765/params?type=params'); run(pg); pg.wait_for_timeout(500); print('2 domain page:', m2)
    # 3. stock page connected -> launches; 4. second tap -> already open
    pg = fresh(); m3 = []; pg.on('dialog', lambda dl: (m3.append(dl.message), dl.accept()))
    pg.goto(B + '/'); pg.wait_for_function("window.socket && window.socket.readyState===1"); run(pg)
    pg.wait_for_selector('#conn.on', timeout=8000); print('3 connected page -> remote up, dialogs:', m3)
    run(pg); pg.wait_for_timeout(500); print('4 second tap:', m3[-1].split('\n')[0] if m3 else None)
    # 5. not connected yet -> banner, then opens by itself
    pg = fresh(); m5 = []; pg.on('dialog', lambda dl: (m5.append(dl.message), dl.accept()))
    pg.goto(B + '/'); pg.wait_for_function("window.socket && window.socket.readyState===1")
    pg.evaluate("()=>{window.__real=window.socket; window.socket={readyState:0,send:function(){}}}")
    run(pg); pg.wait_for_timeout(1200)
    print('5 banner:', pg.inner_text('[role=status]').replace('\n', ' | '), '| remote up?', pg.query_selector('#conn') is not None)
    pg.screenshot(path='test/shots/15_wait.png')
    pg.evaluate("()=>{window.socket=window.__real}"); pg.wait_for_selector('#conn.on', timeout=8000)
    print('5 after connect: banner gone', pg.query_selector('[role=status]') is None, '| dialogs', m5)
    # 6. never connects -> help after 15 s
    pg = fresh(); m6 = []; pg.on('dialog', lambda dl: (m6.append(dl.message), dl.accept()))
    pg.goto(B + '/'); pg.wait_for_function("window.socket && window.socket.readyState===1")
    pg.evaluate("()=>{window.socket.close(); window.socket={readyState:3,send:function(){}}}")
    run(pg); pg.wait_for_timeout(16000)
    print('6 timeout:', m6[0] if m6 else None, '| banner gone', pg.query_selector('[role=status]') is None)
    # 7. IP page without the stock socket -> starts as before
    pg = fresh(); pg.on('dialog', lambda dl: dl.accept())
    pg.goto(B + '/params?type=params'); run(pg); pg.wait_for_selector('#conn.on', timeout=8000); print('7 IP page without socket -> remote up')
    b.close()
print('errors', errs)
