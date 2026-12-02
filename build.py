#!/usr/bin/env python3
"""Rebuild the portable Royal STR landing page with Python 3, no dependencies."""
from pathlib import Path
import base64
import mimetypes
import re
import json
import os

ROOT = Path(__file__).resolve().parent
ASSETS = {
    'OUTFIT': 'Outfit-Variable.ttf',
    'BODONI': 'BodoniModa-Italic-Variable.ttf',
    'HERO': 'soft-kitchen.webp',
    'LIVING': 'townhouse-living.jpg',
    'DETAIL': 'sofa-detail.webp',
    'GARDEN': 'evening-garden.webp',
}
html = (ROOT / 'source' / 'index.template.html').read_text(encoding='utf-8')
for key, filename in ASSETS.items():
    token = f'@@{key}@@'
    if token not in html:
        raise ValueError(f'Missing template token: {token}')
    path = ROOT / 'assets' / filename
    mime = 'font/ttf' if path.suffix == '.ttf' else mimetypes.guess_type(filename)[0]
    if not mime:
        raise ValueError(f'Unknown MIME type: {filename}')
    uri = f'data:{mime};base64,' + base64.b64encode(path.read_bytes()).decode('ascii')
    html = html.replace(token, uri)
config = json.loads((ROOT / 'config.public.json').read_text(encoding='utf-8'))
config['supabaseUrl'] = os.environ.get('ROYAL_STR_SUPABASE_URL', config['supabaseUrl'])
config['supabasePublishableKey'] = os.environ.get('ROYAL_STR_SUPABASE_PUBLISHABLE_KEY', config['supabasePublishableKey'])
if not config['supabaseUrl'].startswith('https://') or not config['supabasePublishableKey'].startswith('sb_publishable_'):
    raise ValueError('Expected an HTTPS Supabase URL and public publishable key; never use a service-role secret here')
html = html.replace('@@PUBLIC_CONFIG@@', json.dumps(config).replace('<', '\\u003c'))
licenses = '\n\n'.join((ROOT / 'licenses' / name).read_text(encoding='utf-8') for name in ['outfit-OFL.txt', 'bodonimoda-OFL.txt'])
html = html.replace('<head>', '<head>\n<!-- Embedded font licenses:\n' + licenses.replace('--', '—') + '\n-->')
if re.search(r'@@[A-Z_]+@@', html):
    raise ValueError('An unreplaced template token remains')
output = ROOT / 'index.html'
output.write_text(html, encoding='utf-8')
(ROOT / 'dist').mkdir(exist_ok=True)
(ROOT / 'dist' / 'index.html').write_text(html, encoding='utf-8')
print(f'Built index.html and dist/index.html: {output.stat().st_size:,} bytes each; all fonts and four photos embedded.')
