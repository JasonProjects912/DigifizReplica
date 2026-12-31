# Fast log for tuning (1.5.0): chip/tune and notes, marks, numbered pulls, "just the pulls", fuel cut left out of the map,
# AFR delay, oil and outside temps; on a laptop: two/three columns, live chart, space bar marks, writing to a file as it records.
# The mock drive repeats every 40 s: a pull 0-12 s, a lift with fuel cut 12-19 s, cruise after.
import json, time, urllib.request, re
from playwright.sync_api import sync_playwright
B = 'http://127.0.0.1:8765'
def fw(**q): return json.load(urllib.request.urlopen(B + '/__fw?' + '&'.join(f'{k}={v}' for k, v in q.items())))
def sp(n, v): urllib.request.urlopen(urllib.request.Request(B + '/set_param', data=json.dumps({'name': n, 'value': v}).encode(), headers={'Content-Type': 'application/json'}))
def drive(on): urllib.request.urlopen(B + '/__drive?on=' + ('1' if on else '0'))
def until(sec):  # wait until this many seconds into the mock's 40 s loop
    w = (sec - time.time() % 40) % 40; time.sleep(w)
def parse(txt):
    lines = txt.split('\n'); head = [l for l in lines if l.startswith('#')]; rows = [l for l in lines if l and not l.startswith('#')]
    return head, rows[0].split(','), [r.split(',') for r in rows[1:]]
errs = []
STUB = """window.__chunks = []; window.__closed = false;
window.showSaveFilePicker = async (o) => { window.__picked = o.suggestedName; return { name: 'test-stream.csv',
  createWritable: async () => ({ write: async (s) => { window.__chunks.push(s); }, close: async () => { window.__closed = true; } }) }; };"""

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    fw(mode='remote', layout=4, display='NEXT'); sp('Fast log', 1); sp('Boost input', 2); sp('Wideband input', 1); sp('Miles option', 1); sp('Fahreheit option', 1); drive(True)

    # ---- Phone
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, accept_downloads=True)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(B + '/'); pg.wait_for_selector('#conn.on'); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(1500)
    pg.locator('#fastCard').scroll_into_view_if_needed(); pg.locator('#fastCard').screenshot(path='test/shots/fl32a.png')
    pg.click('#fastOpt summary'); pg.fill('#fastChip', 'ABA stage1 v3'); pg.fill('#fastNotes', '91 octane'); pg.fill('#fastDelay', '0'); pg.locator('#fastDelay').dispatch_event('change')
    print('phone options: threshold', pg.input_value('#fastThr'), pg.inner_text('#fastThrU'), '| pulls option enabled', not pg.eval_on_selector('#fastKeep option[value=pulls]', 'e=>e.disabled'),
          '| file option shown', pg.is_visible('#fastFileRow'), '| key hint shown', pg.is_visible('#fastKeys'))
    pg.locator('#fastCard').screenshot(path='test/shots/fl32b.png')
    until(36); pg.click('#fastB'); t0 = time.time()
    time.sleep(6); pg.click('#fastLastB'); time.sleep(9); pg.click('#fastLastB'); time.sleep(11)
    print('phone recording:', pg.inner_text('#fastRes'), '| second button', pg.inner_text('#fastLastB'), '| chart shown', pg.is_visible('#fastChart'), '| pulls listed', pg.is_visible('#fastPulls .pl'))
    pg.locator('#fastCard').screenshot(path='test/shots/fl32c.png')
    with pg.expect_download() as dl: pg.click('#fastB')
    name = dl.value.suggested_filename; txt = open(dl.value.path()).read(); head, cols, data = parse(txt)
    ci = {c: i for i, c in enumerate(cols)}
    pulls = sorted(set(r[ci['pull']] for r in data if r[ci['pull']])); marks = [(r[ci['marker']], r[ci['time_s']]) for r in data if r[ci['marker']]]
    print('saved', name, '|', len(data), 'rows')
    print('  head:', [h for h in head if re.match(r'# (chip|notes|saved|pulls|AFR delay|rpm and speed)', h)])
    print('  columns:', ','.join(cols))
    print('  pull numbers in rows:', pulls, '| rows in pull 1:', sum(1 for r in data if r[ci['pull']] == '1'), '| marks in rows:', marks)
    print('  temps in a row: coolant', data[50][ci['coolant_F']], 'oil', data[50][ci['oil_F']], 'outside', data[50][ci['outside_F']])
    print('  footer:', [h[:160] for h in head if re.match(r'# (readings|pulls:|marks)', h) and txt.index(h) > txt.index(','.join(cols))])
    boosted = [r for r in data if r[ci['pull']] == '1' and r[ci['boost_psi']] and float(r[ci['boost_psi']]) > 2]
    print('  pull 1 boosted rows', len(boosted), '| first pull row', data[[r[ci['pull']] for r in data].index('1')][:5] if '1' in pulls else '')
    mp = pg.inner_text('#fastMap'); print('  map note:', re.search(r'Left out:.*', mp).group(0) if 'Left out' in mp else mp[-200:])
    off = pg.eval_on_selector_all('#fastMap tr', "e=>e.slice(1).map(r=>[r.querySelector('th').innerText, r.querySelectorAll('td')[0].innerText.split('\\n')[0]]).filter(x=>x[1]!=='\u00b7')")
    print('  map Off-boost column:', off)
    print('  pulls on the card:', pg.inner_text('#fastPulls').replace('\n', ' | ')[:300])
    print('  result:', pg.inner_text('#fastRes'))

    # AFR delay on a "last 30 s" save
    pg.fill('#fastDelay', '200'); pg.locator('#fastDelay').dispatch_event('change')
    with pg.expect_download() as dl2: pg.click('#fastLastB')
    h2, c2, d2 = parse(open(dl2.value.path()).read())
    print('last 30 s with delay:', dl2.value.suggested_filename, '| head', [h for h in h2 if 'AFR delay' in h], '| map note', re.search(r'AFR delay: [^.]*', pg.inner_text('#fastMap')).group(0))

    # Just the pulls
    pg.select_option('#fastKeep', 'pulls'); pg.fill('#fastDelay', '0'); pg.locator('#fastDelay').dispatch_event('change')
    until(36); pg.click('#fastB'); time.sleep(26)
    with pg.expect_download() as dl3: pg.click('#fastB')
    h3, c3, d3 = parse(open(dl3.value.path()).read()); i3 = c3.index('pull')
    print('just the pulls:', len(d3), 'rows, all in a pull:', all(r[i3] for r in d3), '| pulls', sorted(set(r[i3] for r in d3)), '| footer', [h for h in h3 if h.startswith('# readings')])
    print('  result:', pg.inner_text('#fastRes'))
    pg.select_option('#fastKeep', 'drive'); pg.locator('#fastKeep').dispatch_event('change')
    ctx.close()

    # ---- Laptop
    ctx = b.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True); ctx.add_init_script(STUB)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); downloads = []; pg.on('download', lambda d: downloads.append(d.suggested_filename))
    pg.goto(B + '/'); pg.wait_for_selector('#conn.on'); pg.wait_for_timeout(1500)
    grp = pg.evaluate("[...document.querySelectorAll('#dr .wgrp')].filter(g=>g.style.display!=='none').map(g=>g.querySelector('.wgh').textContent+':'+g.querySelectorAll('.wcols > .wcol').length)")
    print('laptop 1440: groups', grp, '| nav', pg.inner_text('#wnav').replace('\n', ' | '), '| loose cards', pg.evaluate("document.querySelectorAll('#dr > section').length"),
          '| fast card at the top of', pg.evaluate("document.querySelector('#fastCard').closest('.wgrp').querySelector('.wgh').textContent"),
          '| page width', pg.evaluate("document.querySelector('#dr').getBoundingClientRect().width"), '| key hint', pg.is_visible('#fastKeys') or 'in closed options')
    pg.screenshot(path='test/shots/fl32d.png')
    pg.click('#fastOpt summary'); print('  file option shown', pg.is_visible('#fastFileRow'), '| chip kept', pg.input_value('#fastChip'))
    pg.click('#fastFileRow label.sw'); pg.click('#fastOpt summary')
    until(36); pg.click('#fastB'); time.sleep(1.5)
    print('  picked file, suggested name', pg.evaluate('window.__picked'), '|', pg.inner_text('#fastRes')[:60])
    time.sleep(5); pg.keyboard.press('Space'); time.sleep(4)
    pg.focus('#fastB'); pg.keyboard.press('Space'); time.sleep(0.5)
    print('  space on the focused Stop button: still recording', 'Recording' in pg.inner_text('#fastRes'), '|', pg.inner_text('#fastRes'))
    time.sleep(6)
    print('  chart shown', pg.is_visible('#fastChart'), '| chart drawn', pg.evaluate("(()=>{const c=document.querySelector('#fastChart'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i])n++;return n})()") > 1000)
    pg.locator('#fastCard').screenshot(path='test/shots/fl32e.png')
    time.sleep(10); pg.click('#fastB'); pg.wait_for_function('window.__closed', timeout=10000); pg.wait_for_timeout(500)
    st = ''.join(pg.evaluate('window.__chunks')); hs, cs, ds = parse(st); ps = cs.index('pull'); ms = cs.index('marker')
    print('  streamed file:', len(ds), 'rows | writes', pg.evaluate('window.__chunks.length'), '| pulls', sorted(set(r[ps] for r in ds if r[ps])), '| marks', [r[ms] for r in ds if r[ms]],
          '| downloads', downloads)
    print('  footer:', [h[:120] for h in hs if re.match(r'# (readings|marks)', h)])
    print('  times in order:', all(float(ds[i][0]) < float(ds[i + 1][0]) for i in range(len(ds) - 1)), '| result:', pg.inner_text('#fastRes'))
    pg.set_viewport_size({'width': 1700, 'height': 900}); pg.wait_for_timeout(300)
    print('laptop 1700: columns per group', pg.evaluate("[...new Set([...document.querySelectorAll('#dr .wcols')].map(r=>r.children.length))]"))
    pg.click('#wnav a:has-text("Warnings")'); pg.wait_for_timeout(1200)
    print('  Warnings link: heading', pg.evaluate("document.querySelector('#wg2 .wgh').getBoundingClientRect().top|0"), 'px from the top, header', pg.evaluate("document.querySelector('header').offsetHeight"), 'px')
    pg.set_viewport_size({'width': 800, 'height': 900}); pg.wait_for_timeout(400)
    print('narrowed to 800: groups', pg.evaluate("document.querySelectorAll('#dr .wgrp').length"), '| nav', pg.evaluate("!!document.querySelector('#wnav')"), '| cards back in order', pg.evaluate("[...document.querySelectorAll('#dr > section')].length"),
          '| fast card back in place', pg.evaluate("document.querySelector('#fastCard').previousElementSibling.id"))
    pg.screenshot(path='test/shots/fl32f.png')
    ctx.close()
    sp('Fast log', 0); drive(False); sp('Miles option', 0); sp('Fahreheit option', 0)
    b.close()
print('errors', errs)
