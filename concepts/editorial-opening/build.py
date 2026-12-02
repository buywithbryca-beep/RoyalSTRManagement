#!/usr/bin/env python3
"""Build the self-contained Royal STR cover study with Python 3, no packages."""
from pathlib import Path
import base64
import json
import mimetypes
import os
import re

ROOT = Path(__file__).resolve().parent
ASSETS = {
    'NEWSREADER': 'Newsreader-Variable.ttf',
    'MANROPE': 'Manrope-Variable.ttf',
    'HERO': 'soft-kitchen.webp',
}
html = (ROOT / 'source/index.template.html').read_text(encoding='utf-8')
html = html.replace('@@ENQUIRY_FORM@@', (ROOT / 'source/enquiry-form.html').read_text(encoding='utf-8').strip())
html = html.replace('@@ENQUIRY_SCRIPT@@', (ROOT / 'source/enquiry-submit.js').read_text(encoding='utf-8').strip())
for name, filename in ASSETS.items():
    token = f'@@{name}@@'
    if token not in html:
        raise ValueError(f'Missing asset token: {token}')
    asset = ROOT / 'assets' / filename
    mime = 'font/ttf' if asset.suffix == '.ttf' else mimetypes.guess_type(filename)[0]
    if not mime:
        raise ValueError(f'Unknown asset MIME type: {filename}')
    html = html.replace(token, f'data:{mime};base64,' + base64.b64encode(asset.read_bytes()).decode('ascii'))
config = json.loads((ROOT / 'config.public.json').read_text(encoding='utf-8'))
config['supabaseUrl'] = os.environ.get('ROYAL_STR_SUPABASE_URL', config['supabaseUrl'])
config['supabasePublishableKey'] = os.environ.get('ROYAL_STR_SUPABASE_PUBLISHABLE_KEY', config['supabasePublishableKey'])
if not config['supabaseUrl'].startswith('https://') or not config['supabasePublishableKey'].startswith('sb_publishable_'):
    raise ValueError('Only the approved HTTPS Supabase URL and public publishable key belong in browser configuration.')
html = html.replace('@@PUBLIC_CONFIG@@', json.dumps(config).replace('<', '\\u003c'))
licenses = '\n\n'.join((ROOT / 'licenses' / f'{name}-OFL.txt').read_text(encoding='utf-8') for name in ['newsreader', 'manrope'])
html = html.replace('<head>', '<head>\n<!-- Embedded font licenses:\n' + licenses.replace('--', '—') + '\n-->')
if re.search(r'@@[A-Z_]+@@', html):
    raise ValueError('An unreplaced template token remains.')
(ROOT / 'dist').mkdir(exist_ok=True)
for target in [ROOT / 'index.html', ROOT / 'dist/index.html']:
    target.write_text(html, encoding='utf-8')
print(f'Built identical index.html and dist/index.html ({len(html.encode("utf-8")):,} bytes each).')
print('One approved photo and both open-license fonts embedded; no asset CDN or new backend.')
