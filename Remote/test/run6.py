import json, urllib.request
from playwright.sync_api import sync_playwright
BM=open('build/bookmarklet.txt').read()
N=['Redline segments','RPM color mode','RPM alert threshold','RPM alert hysteresis','RPM alert R','Color alert blink period ms']
def ps():
    L=json.load(urllib.request.urlopen('http://127.0.0.1:8765/__log'))['list']; return {n:int(next(p['value'] for p in L if p['name']==n)) for n in N}
errs=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=b.new_page(viewport={'width':390,'height':844},device_scale_factor=2); pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('dialog',lambda d:d.accept())
    pg.goto('http://127.0.0.1:8765/'); pg.evaluate('u=>{location.href=u}',BM); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(600)
    print('start:', pg.is_checked('#revSw'), '|', pg.inner_text('#revRes'))
    pg.fill('#revIn',''); pg.click('#revSw'); pg.wait_for_timeout(400); print('no limit entered -> switch', pg.is_checked('#revSw'))
    pg.fill('#revIn','7200'); pg.click('#revSw'); pg.wait_for_timeout(900)
    print('on 7200:', ps(), '|', pg.inner_text('#revRes'), '|', pg.inner_text('#saveTx'))
    pg.fill('#revIn','6500'); pg.dispatch_event('#revIn','change'); pg.wait_for_timeout(900); print('change to 6500:', ps()['Redline segments'], ps()['RPM alert threshold'], '|', pg.inner_text('#revRes'))
    pg.evaluate("()=>document.querySelector('#revCard').scrollIntoView({block:'center'})"); pg.wait_for_timeout(200); pg.screenshot(path='test/shots/8_rev.png')
    pg.click('#revSw'); pg.wait_for_timeout(900); print('off:', ps(), '|', pg.inner_text('#revRes'))
    pg.fill('#revIn','7200'); pg.click('#revSw'); pg.wait_for_timeout(900); pg.click('[data-a=save]'); pg.wait_for_timeout(400)
    pg.reload(); pg.wait_for_timeout(500); pg.evaluate('u=>{location.href=u}',BM); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(800)
    print('after reload:', pg.is_checked('#revSw'), pg.input_value('#revIn'), '|', pg.inner_text('#revRes'))
    b.close()
print('errors', errs)
