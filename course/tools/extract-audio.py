#!/usr/bin/env python3
"""Move the inline base64 audio out of course/a1.html into course/audio/.

Why: a1.html embedded 3,299 clips as data: URIs, which made the page 68.7 MB.
Every deploy clears the service-worker cache, so each update cost the learner a
full 68 MB download on a phone. The clips are now separate files (fetched once,
cached by the service worker) and the page is 3.5 MB.

Run from the repo root after editing the course data blocks:
    python3 course/tools/extract-audio.py
It rewrites course/a1.html in place and is safe to run twice: a second run finds
no data: URIs and changes nothing.
"""
import re, json, hashlib, base64, os, sys
from pathlib import Path

SRC = Path('/tmp/site/course/a1.html')
OUTDIR = Path('/tmp/site/course/audio')
OUTDIR.mkdir(exist_ok=True)
EXT = {'audio/ogg': '.ogg', 'audio/mpeg': '.mp3', 'audio/wav': '.wav', 'audio/mp4': '.m4a', 'audio/x-wav': '.wav'}
RX = re.compile(r'^data:(audio/[a-z0-9.+-]+);base64,(.+)$', re.S)

s = SRC.read_text(encoding='utf-8')
written = {}
stats = {}
total_bytes = 0

def san(t):
    t = re.sub(r'[^A-Za-z0-9_-]+', '-', t or '').strip('-').lower()
    return t[:36] or 'clip'

GENERIC = {'data', 'src', 'clip', 'audio', 'value', 'url', 'file'}
def slug(path):
    # the readable id, skipping a trailing generic field name: <id> rather than <id>-data
    parts = [p for p in path if isinstance(p, str) and not p.isdigit()]
    while len(parts) > 1 and parts[-1] in GENERIC:
        parts.pop()
    return '-'.join(parts[-2:]) if parts else 'clip'

def walk(node, path, block, log):
    global total_bytes
    if isinstance(node, dict):
        return {k: walk(v, path + [k], block, log) for k, v in node.items()}
    if isinstance(node, list):
        return [walk(v, path + [str(i)], block, log) for i, v in enumerate(node)]
    if isinstance(node, str) and node.startswith('data:audio/'):
        m = RX.match(node)
        if not m:
            log.append('unparsed data uri at ' + '/'.join(path))
            return node
        mime, b64 = m.group(1), m.group(2)
        raw = base64.b64decode(b64)
        h = hashlib.sha1(raw).hexdigest()[:8]
        name = f'{san(slug(path))}-{h}{EXT.get(mime, ".bin")}'
        p = OUTDIR / name
        if name not in written:
            p.write_bytes(raw)
            written[name] = len(raw)
            total_bytes += len(raw)
        return 'audio/' + name
    return node

def process(match):
    attrs, body = match.group(1), match.group(2)
    idm = re.search(r'id="([^"]+)"', attrs)
    if 'application/json' not in attrs or not idm:
        return match.group(0)
    bid = idm.group(1)
    if 'data:audio/' not in body:
        stats[bid] = (len(body), len(body), 0)
        return match.group(0)
    log = []
    try:
        obj = json.loads(body)
    except Exception as e:
        print('SKIP', bid, 'json error', e); return match.group(0)
    new = walk(obj, [], bid, log)
    out = json.dumps(new, ensure_ascii=False, separators=(',', ':'))
    stats[bid] = (len(body), len(out), body.count('data:audio/'))
    for l in log[:3]: print('  warn', l)
    return f'<script{attrs}>{out}</script>'

new_html = re.sub(r'<script([^>]*)>(.*?)</script>', lambda m: process(re.match(r'<script([^>]*)>(.*?)</script>', m.group(0), re.S)), s, flags=re.S)
SRC.write_text(new_html, encoding='utf-8')
print('blocks:')
for k, (a, b, n) in stats.items():
    if n: print(f'  {k}: {a//1024} KB -> {b//1024} KB ({n} clips)')
print('clips written', len(written), 'bytes', round(total_bytes/1e6, 1), 'MB')
print('html now', round(len(new_html.encode())/1e6, 2), 'MB')
