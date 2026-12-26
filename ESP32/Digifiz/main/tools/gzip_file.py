"""Compress a file with gzip for embedding in the firmware (mtime 0 keeps builds reproducible)."""
import gzip
import sys

src, dst = sys.argv[1], sys.argv[2]
with open(src, 'rb') as f:
    data = f.read()
with open(dst, 'wb') as out:
    out.write(gzip.compress(data, compresslevel=9, mtime=0))
