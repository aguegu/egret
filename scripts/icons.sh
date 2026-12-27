#!/bin/sh
# Every icon in public/, from assets/icon/egret.svg (ours), by rsvg-convert.
#   sh scripts/icons.sh
set -e
cd "$(dirname "$0")/.."
src=assets/icon/egret.svg
cp "$src" public/favicon.svg
rsvg-convert -w 192 -h 192 "$src" -o public/android-chrome-192x192.png
rsvg-convert -w 512 -h 512 "$src" -o public/android-chrome-512x512.png
rsvg-convert -w 180 -h 180 -b '#2f7f78' "$src" -o public/apple-touch-icon.png
rsvg-convert -w 512 -h 512 -b '#2f7f78' "$src" -o public/maskable-512x512.png
rsvg-convert -w 48 -h 48 "$src" -o /tmp/egret-48.png
# an .ico may hold a PNG as it is
python3 - <<'PY'
import struct
d = open('/tmp/egret-48.png', 'rb').read()
open('public/favicon.ico', 'wb').write(struct.pack('<HHHBBBBHHII', 0, 1, 1, 48, 48, 0, 0, 1, 32, len(d), 22) + d)
PY
rm /tmp/egret-48.png
