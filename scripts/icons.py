#!/usr/bin/env python3
# The installed app's icons, from public/favicon.svg, by rsvg-convert: the
# egret on its own green to the edges; on the maskable one well inside the safe
# zone (the middle 80 %).
#   python3 scripts/icons.py
import re
import subprocess
from pathlib import Path

PUBLIC = Path(__file__).resolve().parent.parent / 'public'
inner = re.search(r'<svg[^>]*>(.*)</svg>', (PUBLIC / 'favicon.svg').read_text(), re.S).group(1)
GREEN = re.search(r'<circle[^>]*fill="(#\w+)"', inner).group(1)


def png(scale, size, name):
    shift = 32 * (1 - scale)
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="{GREEN}"/>'
           f'<g transform="translate({shift} {shift}) scale({scale})">{inner}</g></svg>')
    subprocess.run(['rsvg-convert', '-w', str(size), '-h', str(size), '-o', str(PUBLIC / name)], input=svg.encode(), check=True)


png(1, 192, 'android-chrome-192x192.png')
png(1, 512, 'android-chrome-512x512.png')
png(0.8, 512, 'maskable-512x512.png')
