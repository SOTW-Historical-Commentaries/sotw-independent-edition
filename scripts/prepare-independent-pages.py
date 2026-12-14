#!/usr/bin/env python3
from pathlib import Path
import re, shutil, sys
SOURCE = Path(sys.argv[1]).resolve()
DEST = Path(sys.argv[2]).resolve()
OLD = 'https://sotw-historical-commentaries.github.io/historical-commentary-resources/'
NEW = 'https://sotw-historical-commentaries.github.io/sotw-independent-edition/'
assert SOURCE != DEST and SOURCE not in DEST.parents and not DEST.exists()
assert (SOURCE/'mobile-bible-sotw/index.html').is_file()
assert not (SOURCE/'api/jacob-lannom').exists() and not (SOURCE/'api/jake').exists()
excluded = {'.git','.github','sources','SHA256SUMS.txt','PUBLISH_INDEPENDENT_TEST.md'}
shutil.copytree(SOURCE, DEST, ignore=lambda directory, names: [n for n in names if Path(directory)==SOURCE and n in excluded])
for p in DEST.rglob('*.html'):
    s = p.read_text(encoding='utf-8')
    t = s.replace(OLD, NEW)
    t = re.sub(r'<meta\s+name=["\']robots["\'][^>]*>', '', t, flags=re.I)
    t, n = re.subn(r'(<head\b[^>]*>)', r'\1\n<meta name="robots" content="noindex, nofollow">', t, count=1, flags=re.I)
    if n != 1: raise RuntimeError(f'No HTML head: {p}')
    if t != s: p.write_text(t,encoding='utf-8')
(DEST/'.nojekyll').touch()
(DEST/'legacy-review-index.html').write_bytes((DEST/'index.html').read_bytes())
(DEST/'index.html').write_text('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex, nofollow"><meta http-equiv="refresh" content="0;url=./mobile-bible-sotw/"><title>Servants of the Way | Bible Reader</title></head><body><a href="./mobile-bible-sotw/">Open the Bible Reader</a></body></html>\n',encoding='utf-8')
size = sum(p.stat().st_size for p in DEST.rglob('*') if p.is_file())
assert size < 1_000_000_000, f'Pages payload too large: {size}'
assert not any(p.is_symlink() for p in DEST.rglob('*'))
print(f'Pages payload: {size:,} bytes.')
