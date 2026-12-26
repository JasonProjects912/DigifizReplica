import json, urllib.request
from playwright.sync_api import sync_playwright
BM = open('build/bookmarklet.txt').read(); B = 'http://127.0.0.1:8765'
def fw(**q): return json.load(urllib.request.urlopen(B + '/__fw?' + '&'.join(f'{k}={v}' for k, v in q.items())))
errs = []
fw(mode='stock', layout=4, display='NEXT')
def fills(pg, sel, cls): return pg.eval_on_selector_all(sel + ' .' + cls, 'e=>e.map(x=>x.getAttribute("fill"))')
def runs(a):
    from itertools import groupby
    return [(k, len(list(g))) for k, g in groupby(a)]
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
    pg.goto(B + '/'); pg.wait_for_function("window.socket && window.socket.readyState===1"); pg.evaluate("localStorage.clear()"); pg.evaluate('u=>{location.href=u}', BM)
    pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(1500)
    print('theme face: bars', len(fills(pg, '#thFace', 'pb')), 'coolant', len(fills(pg, '#thFace', 'pc')), '| lit at 3000:', runs(fills(pg, '#thFace', 'pb')))
    print('  sliders:', pg.inner_text('#pvRV'), pg.inner_text('#pvTV'), '| coolant lit at 90C:', runs(fills(pg, '#thFace', 'pc')))
    out = pg.evaluate("()=>{const s=document.getElementById('thFace'),vb=s.viewBox.baseVal;let n=0;for(const e of s.children){const r=e.getBBox();if(r.x<vb.x-.5||r.y<vb.y-.5||r.x+r.width>vb.x+vb.width+.5||r.y+r.height>vb.y+vb.height+.5)n++}return n}")
    print('  elements outside the face:', out)
    pg.locator('#thFace').scroll_into_view_if_needed(); pg.locator('#thFace').screenshot(path='/tmp/face_classic.png')
    # pick the Red theme: face follows
    pg.click('[data-a=theme][data-i="3"]'); pg.wait_for_timeout(1200)
    print('red theme: speed digit colour', pg.eval_on_selector_all('#thFace rect', 'e=>[...new Set(e.map(x=>x.getAttribute("fill")))].slice(0,12)'))
    # Green & red, zones in builder, apply; theme face shows zones
    pg.click('#twoB'); pg.wait_for_function("document.getElementById('thmRes').textContent.indexOf('Green & red')>=0", timeout=30000); pg.wait_for_timeout(1200)
    print('builder follows theme (no edits):', pg.inner_text('#sbRes'))
    pg.click('#sbTZone', force=True); pg.click('#sbZone', force=True); pg.wait_for_timeout(300)
    print('builder draft: ', pg.inner_text('#sbRes'), '| theme face tach still plain?', runs(fills(pg, '#thFace', 'pb'))[:2])
    pg.click('[data-a=sbApply]'); pg.wait_for_function("document.getElementById('thmRes').textContent.indexOf('My style')>=0", timeout=30000); pg.wait_for_timeout(1500)
    pg.fill('#pvR', '8000'); pg.dispatch_event('#pvR', 'input'); pg.fill('#pvT', '125'); pg.dispatch_event('#pvT', 'input'); pg.wait_for_timeout(100)
    print('after apply, 8000 rpm: theme face', runs(fills(pg, '#thFace', 'pb')), '| builder face', runs(fills(pg, '#sbPrev', 'pb')))
    print('  coolant at 125C', runs(fills(pg, '#thFace', 'pc')))
    # rev-limit on: above 7000 the bar blinks off
    pg.click('#revSw', force=True); pg.wait_for_timeout(1500)
    seen = set()
    for i in range(8): seen.add(tuple(runs(fills(pg, '#thFace', 'pb'))[:1][0])); pg.wait_for_timeout(70)
    print('rev on, 8000 rpm, blink states seen:', seen)
    pg.locator('#thFace').screenshot(path='/tmp/face_zones.png')
    # sweep
    pg.click('#thFace ~ button.pvSw' if pg.locator('#thFace ~ button.pvSw').count() else '.pvSw >> nth=0'); pg.wait_for_timeout(1000)
    a = pg.inner_text('#pvRV'); pg.wait_for_timeout(700); bb = pg.inner_text('#pvRV')
    print('sweep running:', a, '->', bb, '| buttons', pg.eval_on_selector_all('.pvSw', 'e=>e.map(x=>x.textContent)'))
    pg.click('.pvSw >> nth=1'); pg.wait_for_timeout(300); print('stopped:', pg.eval_on_selector_all('.pvSw', 'e=>e.map(x=>x.textContent)'))
    pg.evaluate("()=>document.querySelector('#sbCard').scrollIntoView()"); pg.wait_for_timeout(200); pg.locator('#sbPrev').screenshot(path='/tmp/face_builder.png')
    b.close()
print('errors', errs)
