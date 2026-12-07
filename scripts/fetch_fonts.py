#!/usr/bin/env python3
"""Download the site's web fonts once so they are served from our own domain.

Third-party font CSS blocks first paint and needs two extra connections (slow on weak networks). This
fetches the Latin subset of each family exactly as the Google Fonts CSS API serves it, writes the
woff2 files to assets/fonts/ and generates:
  assets/fonts/base.css            Geist, Geist Mono, Instrument Serif (every page)
  assets/fonts/chapter-<slug>.css  each role chapter's own typefaces (loaded only when needed)
Run it again only when the font list changes; the generated files are committed.
"""
import json
import re
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets/fonts'
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
BASE = 'Geist:wght@300..700&family=Geist+Mono:wght@400;500&family=Instrument+Serif:ital@0;1'


def get(url, binary=False):
    request = urllib.request.Request(url, headers={'User-Agent': UA})
    data = urllib.request.urlopen(request, timeout=30).read()
    return data if binary else data.decode()


def faces(query):
    """Latin @font-face blocks for a Google Fonts `family=` query string."""
    css = get(f'https://fonts.googleapis.com/css2?family={query}&display=swap')
    found = []
    for comment, block in re.findall(r'/\* ([\w-]+) \*/\s*(@font-face \{.*?\})', css, flags=re.S):
        if comment != 'latin':
            continue
        family = re.search(r"font-family: '([^']+)'", block).group(1)
        style = re.search(r'font-style: (\w+)', block).group(1)
        weight = re.search(r'font-weight: ([\d ]+)', block).group(1).strip().replace(' ', '-')
        url = re.search(r'url\((https://[^)]+\.woff2)\)', block).group(1)
        found.append((family, style, weight, url, block))
    return found


def build(query, files, name):
    css = ''
    for family, style, weight, url, block in faces(query):
        slug = f"{family.lower().replace(' ', '-')}-{weight}-{style}.woff2"
        if slug not in files:
            (OUT / slug).write_bytes(get(url, binary=True))
            files.add(slug)
        local = re.sub(r'src: url\([^)]+\) format\(\'woff2\'\);', f"src: url('/assets/fonts/{slug}') format('woff2');", block)
        css += local.replace('\n', ' ') + '\n'
    (OUT / name).write_text(css)
    return css.count('@font-face')


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    files = set()
    print('base.css:', build(BASE, files, 'base.css'), 'faces')
    for role in json.loads((ROOT / 'content/experience.json').read_text()):
        n = build(role['font']['query'], files, f"chapter-{role['slug']}.css")
        print(f"chapter-{role['slug']}.css:", n, 'faces')
    total = sum(path.stat().st_size for path in OUT.glob('*.woff2'))
    print(len(files), 'font files', round(total / 1024), 'KB')


if __name__ == '__main__':
    main()
