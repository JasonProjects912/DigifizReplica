"""Builds the installer page and the demo from build/ (run `node build.js` first).

build/site/index.html  site_template.html with the bookmarklet in the copy box
build/site/demo.html   the demo (Remote on a simulated cluster)
build/site/firmware/   firmware files from dist, if present
"""
import html, os, shutil

ROOT = os.path.dirname(os.path.abspath(__file__))
B = os.path.join(ROOT, 'build')
SITE = os.path.join(B, 'site')
DIST = os.path.join(ROOT, 'dist')

os.makedirs(SITE, exist_ok=True)
bm = open(os.path.join(B, 'bookmarklet.txt')).read()
tpl = open(os.path.join(ROOT, 'site_template.html')).read()
assert tpl.count('__BOOKMARKLET__') == 1
# A textarea decodes entities, so & < > are escaped; quotes can stay
open(os.path.join(SITE, 'index.html'), 'w').write(tpl.replace('__BOOKMARKLET__', html.escape(bm, quote=False)))

demo = open(os.path.join(B, 'demo.js')).read()
assert '</script' not in demo.lower()
open(os.path.join(SITE, 'demo.html'), 'w').write(
    '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8">'
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>Digifiz Remote demo</title></head><body>'
    '<script>window.confirm=function(){return true};window.alert=function(){};</script>'
    '<script>' + demo + '</script></body></html>')

if os.path.isdir(DIST):
    fw = os.path.join(SITE, 'firmware')
    shutil.rmtree(fw, ignore_errors=True)
    shutil.copytree(DIST, fw)

for root, _, files in os.walk(SITE):
    for f in sorted(files):
        p = os.path.join(root, f)
        print(f'{os.path.relpath(p, SITE):48s} {os.path.getsize(p):>9,d}')
