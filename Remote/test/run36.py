# 1.5.1: Save to cluster says so when the cluster couldn't store the settings and keeps "Unsaved changes";
# the Firmware card shows the settings storage readout, and hides it for firmware that doesn't report it.
import json, urllib.request, urllib.parse
from playwright.sync_api import sync_playwright
BM=open('build/bookmarklet.txt').read(); B='http://127.0.0.1:8765'
def setst(d): urllib.request.urlopen(B+'/__st?set='+urllib.parse.quote(json.dumps(d))).read()
def setfw(q): urllib.request.urlopen(B+'/__fw?'+q).read()
errs=[]; bad=[]
setfw('mode=remote&nvs=1')
CHG = """(()=>{const d=document.getElementById('allD'); if(!d.open){d.open=true; d.dispatchEvent(new Event('toggle'));} })()"""
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=b.new_page(viewport={'width':390,'height':844},device_scale_factor=2); pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(B+'/'); pg.evaluate('u=>{location.href=u}',BM); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(900)
    def change():
        pg.evaluate(CHG); pg.wait_for_timeout(400)
        pg.evaluate("document.querySelector('#plist input[type=checkbox][data-pi]').click()"); pg.wait_for_timeout(1000)
    def save():
        pg.evaluate("document.querySelector('[data-a=save]').click()"); pg.wait_for_timeout(900)
        return pg.inner_text('#toast'), pg.inner_text('#saveTx'), pg.inner_text('#fwNvs'), pg.inner_text('#fwNvsSub')
    print('readout at start:', pg.inner_text('#fwNvs'), '|', pg.inner_text('#fwNvsSub'))
    if pg.inner_text('#fwNvs') != '57% full' or 'No save since' not in pg.inner_text('#fwNvsSub'): bad.append('start readout')
    change(); r=save(); print('normal save:', r)
    if r[0]!='Saved to cluster' or r[1]!='All changes saved' or 'Last save stored' not in r[3]: bad.append('normal save')
    setst({'storeFull': True}); change(); r=save(); print('storage full:', r)
    if 'couldn\u2019t store' not in r[0] or r[1]!='Unsaved changes' or r[2]!='100% full' or 'couldn\u2019t be stored' not in r[3]: bad.append('full save')
    if 'bad' not in pg.get_attribute('#fwNvs','class'): bad.append('full not red')
    pg.evaluate("document.getElementById('fwNvsR').scrollIntoView({block:'center'})"); pg.wait_for_timeout(300)
    pg.screenshot(path='test/shots/36_store_failed.png')
    setst({'storeFull': False}); r=save(); print('after space freed:', r)
    if r[0]!='Saved to cluster' or r[1]!='All changes saved' or 'bad' in pg.get_attribute('#fwNvs','class'): bad.append('retry save')
    b.close()
    # firmware that doesn't report storage: the row stays hidden
    setfw('nvs=0')
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=b.new_page(viewport={'width':390,'height':844}); pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(B+'/'); pg.evaluate('u=>{location.href=u}',BM); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(900)
    vis = pg.evaluate("getComputedStyle(document.getElementById('fwNvsR')).display")
    print('older firmware, row display:', vis)
    if vis != 'none': bad.append('row shown without readout')
    b.close(); setfw('nvs=1&mode=stock')
print('problems', bad)
if bad: errs.append('checks failed: '+', '.join(bad))
print('errors',errs)
