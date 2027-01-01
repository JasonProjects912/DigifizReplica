#!/bin/bash
# Runs the Remote regression suite against the mock cluster (test/server.js).
# Needs: node, Python 3 with Playwright (pip install playwright) and Chrome at /usr/bin/google-chrome.
# Each script prints what it saw and ends with "errors [...]": an empty list means no page errors.
cd "$(dirname "$0")/.." || exit 1
[ -f build/bookmarklet.txt ] || node build.js
fail=0
for t in run run6 run7 run8 run9 run10 run11 run13 run14 run15 run17 run18 run19 run20 run21 run22 run22b run23 run24 run25 run26 run27 run28 run29 run30 run32 run33 run34 run35 run36 site3; do
  pkill -f "node test/server.js" 2>/dev/null; sleep 0.5
  (node test/server.js > test/server.log 2>&1 &); sleep 1.2
  out=$(timeout 400 python3 test/$t.py 2>&1); rc=$?
  echo "=== $t rc=$rc"; echo "$out" | tail -n 12
  [ $rc -ne 0 ] && fail=1
done
pkill -f "node test/server.js"
exit $fail
