# Compare two folders of test/mobile_shot.py screenshots: same size and same pixels, or where they differ
import sys, glob, os
from PIL import Image, ImageChops
a, b = sys.argv[1], sys.argv[2]
bad = 0
for f in sorted(glob.glob(a + '/*.png')):
    g = os.path.join(b, os.path.basename(f))
    if not os.path.exists(g): print(os.path.basename(f), 'missing in', b); bad += 1; continue
    x, y = Image.open(f).convert('RGB'), Image.open(g).convert('RGB')
    if x.size != y.size: print(os.path.basename(f), 'size', x.size, '->', y.size); bad += 1; continue
    box = ImageChops.difference(x, y).getbbox()
    print(os.path.basename(f), 'identical' if box is None else 'differs in ' + str(box))
    if box: bad += 1
sys.exit(1 if bad else 0)
