# Full-page phone screenshots of the Remote, for checking a change leaves the phone layout alone.
# Usage: python3 test/mobile_shot.py OUTDIR [fastlog_on]
# Masks the parts that change by themselves (clocks, uptime). Compare two runs with test/mobile_cmp.py.
import sys, json, urllib.request
from playwright.sync_api import sync_playwright
B = 'http://127.0.0.1:8765'
out = sys.argv[1]; fl = len(sys.argv) > 2 and sys.argv[2] == '1'
def sp(n, v): urllib.request.urlopen(urllib.request.Request(B + '/set_param', data=json.dumps({'name': n, 'value': v}).encode(), headers={'Content-Type': 'application/json'}))
urllib.request.urlopen(B + '/__fw?mode=remote&layout=4&display=NEXT')
sp('Fast log', 1 if fl else 0)
MASK = ['svg.face', '#pvR', '#pvT', '#trips', '#fwSub', '#tiles', '#pkTiles', '#bstTiles', '#wbTiles', '#ambTiles', '#svList', '#flList']
HIDE = '#clk,#clkPhone,#odo,#pvRV,#pvTV,#spdCur,#rpmCur{color:transparent!important}'
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for w in (390, 430, 820):
        pg = b.new_page(viewport={'width': w, 'height': 844}, device_scale_factor=1)
        pg.goto(B + '/'); pg.wait_for_selector('#conn.on'); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(2500)
        pg.add_style_tag(content='*{animation:none!important;transition:none!important;caret-color:transparent!important}' + HIDE)
        pg.screenshot(path=f'{out}/w{w}{"-fl" if fl else ""}.png', full_page=True, mask=[pg.locator(s) for s in MASK], mask_color='#ff00ff')
        pg.close()
    b.close()
sp('Fast log', 0)
print('shots in', out)
