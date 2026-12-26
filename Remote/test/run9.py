import json, urllib.request
from playwright.sync_api import sync_playwright
BM=open('build/bookmarklet.txt').read(); B='http://127.0.0.1:8765'
def pv(n): return next(p['value'] for p in json.load(urllib.request.urlopen(B+'/__log'))['list'] if p['name']==n)
errs=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=b.new_page(viewport={'width':390,'height':844},device_scale_factor=2); pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(B+'/'); pg.evaluate('u=>{location.href=u}',BM); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(700)
    st=lambda: (pg.get_attribute('#mem0','class'), pg.get_attribute('#mem1','class'), pg.is_disabled('#mem0'), pg.inner_text('#memNote'), pv('MFA Block ind.'), pv('MFA Option Enable'))
    print('start (stalk on):', st())
    pg.click('[data-t=mfaEn]', force=True); pg.wait_for_timeout(700); print('stalk off:', st())
    pg.click('#mem1'); pg.wait_for_timeout(500); print('memory 2:', st(), '|', pg.inner_text('#toast'), '|', pg.inner_text('#saveTx'))
    pg.click('#mem0'); pg.wait_for_timeout(500); print('memory 1:', st())
    pg.screenshot(path='test/shots/14_mem.png')
    b.close()
print('errors',errs)
