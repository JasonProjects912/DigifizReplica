# Layout of every card at phone widths (size, each element's box inside its card, key styles), as JSON,
# for checking a change leaves the phone layout alone. Usage: python3 test/mobile_geom.py OUT.json
# Compare two with: python3 test/mobile_geom.py --cmp A.json B.json [card-id-to-skip ...]
import sys, json, urllib.request
if sys.argv[1] == '--cmp':
    a, b = json.load(open(sys.argv[2])), json.load(open(sys.argv[3])); skip = set(sys.argv[4:]); bad = 0
    for k in a:
        if k not in b: print(k, 'missing'); bad += 1; continue
        for card in a[k]:
            if card in skip: continue
            if card not in b[k]: print(k, card, 'missing'); bad += 1; continue
            if a[k][card] != b[k][card]:
                bad += 1; x, y = a[k][card], b[k][card]
                diff = [i for i in range(min(len(x), len(y))) if x[i] != y[i]]
                print(k, card, 'differs:', len(x), 'vs', len(y), 'entries; first', x[diff[0]] if diff else x[-1:], '->', y[diff[0]] if diff else y[-1:])
    print('layout identical' if not bad else f'{bad} difference(s)'); sys.exit(1 if bad else 0)
from playwright.sync_api import sync_playwright
B = 'http://127.0.0.1:8765'
def sp(n, v): urllib.request.urlopen(urllib.request.Request(B + '/set_param', data=json.dumps({'name': n, 'value': v}).encode(), headers={'Content-Type': 'application/json'}))
urllib.request.urlopen(B + '/__fw?mode=remote&layout=4&display=NEXT')
DYN_CSS = '#clk,#clkPhone,#odo,#pvRV,#pvTV,#spdCur,#rpmCur,#fwSub,#trips,#tiles,#pkTiles,#bstTiles,#wbTiles,#ambTiles,#svList,#flList,#liveNote,#pkNote,#bstNote,#wbNote,#ambNote'
JS = """() => {
  const DYN = '""" + DYN_CSS + """';
  const r = {}, st = ['fontSize','fontWeight','color','backgroundColor','display','borderTopWidth','paddingTop','marginTop'];
  const cards = [...document.querySelectorAll('#dr > section')];
  cards.forEach((c, i) => {
    if (getComputedStyle(c).display === 'none') return;
    const cb = c.getBoundingClientRect(), id = c.id || ('card' + i), out = [[Math.round(cb.width*2)/2, Math.round(cb.height*2)/2]];
    c.querySelectorAll('*').forEach((e, j) => {
      const b = e.getBoundingClientRect(), s = getComputedStyle(e);
      if (s.display === 'none' || (b.width === 0 && b.height === 0) || e.closest(DYN)) return; // hidden, or a value that changes by itself
      out.push([j, e.tagName, e.id || '', Math.round((b.x-cb.x)*2)/2, Math.round((b.y-cb.y)*2)/2, Math.round(b.width*2)/2, Math.round(b.height*2)/2].concat(st.map(k => s[k])));
    });
    r[id] = out;
  });
  const h = document.querySelector('header').getBoundingClientRect(), sb = document.querySelector('#savebar div').getBoundingClientRect();
  r.__frame = [[Math.round(h.height), Math.round(sb.x), Math.round(sb.width)], [Math.round(document.querySelector('#dr').getBoundingClientRect().width)]];
  return r;
}"""
res = {}
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for fl in (0, 1):
        sp('Fast log', fl)
        for w in (390, 430, 820):
            pg = b.new_page(viewport={'width': w, 'height': 844}, device_scale_factor=1)
            pg.goto(B + '/'); pg.wait_for_selector('#conn.on'); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(2500)
            pg.add_style_tag(content='#clk,#clkPhone,#odo,#pvRV,#pvTV,#spdCur,#rpmCur,#fwSub,#trips,#tiles,#pkTiles,#bstTiles,#wbTiles,#ambTiles,#svList,#flList,#liveNote,#pkNote,#bstNote,#wbNote,#ambNote{visibility:hidden!important}')
            res[f'w{w}-fl{fl}'] = pg.evaluate(JS)
            pg.close()
    b.close()
sp('Fast log', 0)
json.dump(res, open(sys.argv[1], 'w'))
print('layout saved to', sys.argv[1])
