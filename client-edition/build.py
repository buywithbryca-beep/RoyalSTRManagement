#!/usr/bin/env python3
"""Build Royal STR client HTML with Python 3 standard library only.

IMPORTANT: dist/media contains canonical checked-in original media, not disposable
output. This builder never deletes it. No package install or remote fetch occurs.
"""
from pathlib import Path
import base64
import hashlib
import json
import mimetypes
import os
import re

ROOT=Path(__file__).resolve().parent
SOURCE=ROOT/'source'
DIST=ROOT/'dist'
ARROW='<svg class="r-arrow" viewBox="0 0 34 24" aria-hidden="true"><path d="M2 12h28M23 5l7 7-7 7M2 8h6"/></svg>'
ASSETS={'NEWSREADER':'Newsreader-Variable.ttf','MANROPE':'Manrope-Variable.ttf','NEWSREADER_ITALIC':'Newsreader-Italic-Variable.ttf','HERO':'soft-kitchen.webp','MAGAZINE':'royalstr-magazine-stack-logo.png','BARLOW':'BarlowCondensed-SemiBold.ttf'}

def text(name):return (SOURCE/name).read_text(encoding='utf-8')

def embed(html):
    for token,name in ASSETS.items():
        p=ROOT/'assets'/name
        mime='font/ttf' if p.suffix=='.ttf' else mimetypes.guess_type(name)[0]
        html=html.replace('@@'+token+'@@',f'data:{mime};base64,'+base64.b64encode(p.read_bytes()).decode('ascii'))
    return html

config=json.loads((ROOT/'config.public.json').read_text())
config['supabaseUrl']=os.environ.get('ROYAL_STR_SUPABASE_URL',config['supabaseUrl'])
config['supabasePublishableKey']=os.environ.get('ROYAL_STR_SUPABASE_PUBLISHABLE_KEY',config['supabasePublishableKey'])
if not config['supabaseUrl'].startswith('https://') or not config['supabasePublishableKey'].startswith('sb_publishable_'):
    raise ValueError('Only an HTTPS Supabase URL and public publishable key may be embedded.')
records=json.loads(text('media-map.json'))
for record in records:
    p=ROOT/record['local']
    if not p.is_file() or hashlib.sha256(p.read_bytes()).hexdigest()!=record['sha256']:
        raise ValueError('Missing or changed canonical media: '+str(p))

home=text('index.template.html')
base_css=re.search(r'<style>([\s\S]*?)</style>',home).group(1).replace('@@CLIENT_CSS@@','').replace('\n@@LUNA_CSS@@','')
css=text('client.css')
shared_js=text('site.js')
form_js="(() => {\nconst reduced=matchMedia('(prefers-reduced-motion: reduce)');\n"+text('enquiry-submit.js')+'\n})();'
licenses='\n\n'.join(p.read_text() for p in sorted((ROOT/'licenses').glob('*.txt')) if p.name!='barlowcondensed-OFL.txt')
license_comment='<!-- Embedded font licences:\n'+licenses.replace('--','—')+'\n-->'

home=home.replace('@@CLIENT_CSS@@',css).replace('@@LUNA_CSS@@',text('luna.css')).replace('@@ENQUIRY_FORM@@',text('enquiry-form.html')).replace('@@SHARED_JS@@',shared_js).replace('@@HOME_FORM_SCRIPT@@',form_js).replace('@@PUBLIC_CONFIG@@',json.dumps(config).replace('<','\\u003c'))
pages={'index.html':home}
for filename,title,description,body_name,extra_css in [
    ('services.html','What We Do for You | Royal STR','Eleven connected services, from property preparation and considered design to pricing strategy, guest experience and the longer term plan.','services.body.html',text('reference-source/SetonServicesSection.css')),
    ('investor.html','The Investor Edition — Seton Example | Royal STR','The approved Seton investment example: original third-party reports, actual comparable listing links and clearly labelled illustrative growth scenarios.','investor.body.html',text('reference-source/SetonInvestmentOverview.css')),
    ('portfolio.html','The Property Portfolio | Royal STR','Currie, Calgary and Radium Hot Springs property portfolios. Client-shareable documents are reviewed for privacy and accurate claims.','portfolio.body.html',''),
]:
    subnav='<div class="client-subnav"><a href="index.html">'+ARROW.replace('class="r-arrow"','class="r-arrow is-left"')+' Back to Royal STR</a><span>'+('Seton investment example' if filename=='investor.html' else 'The work behind the welcome' if filename=='services.html' else 'The property portfolio')+'</span></div>'
    pages[filename]='''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="strict-origin-when-cross-origin"><meta name="theme-color" content="#141412"><title>'''+title+'''</title><meta name="description" content="'''+description+'''"/><style>'''+base_css+'\n'+extra_css+'\n'+css+'''</style></head><body><a class="skip-link" href="#'''+('si-main' if filename=='investor.html' else 'main')+'''">Skip to page content</a><div class="page">'''+text('header.html')+subnav+text(body_name)+text('footer.html')+'''</div>'''+text('menu.html')+'<script>'+shared_js+'</script></body></html>\n'

DIST.mkdir(exist_ok=True)
for name,html in pages.items():
    html=html.replace('@@ARROW@@',ARROW)
    html=html.replace('<head>','<head>\n'+license_comment+'\n',1)
    if name=='index.html':
        barlow_license=(ROOT/'licenses/barlowcondensed-OFL.txt').read_text().replace('--','—')
        html=html.replace('<head>','<head>\n<!-- Homepage display font licence:\n'+barlow_license+'\n-->\n',1)
    html=embed(html)
    if re.search(r'@@[A-Z_]+@@',html):raise ValueError('Unreplaced token in '+name)
    if 'https://fonts.' in html or re.search(r'(?:src|href|poster)=[\"\']/manus-storage/',html):
        pass  # Original media references are rewritten below, never left at runtime.
    for is_dist,target in [(False,ROOT/name),(True,DIST/name)]:
        final=html
        prefix='media/' if is_dist else 'dist/media/'
        for record in records:final=final.replace(record['original_url'],prefix+Path(record['local']).name)
        final=final.replace('@@MEDIA_PREFIX@@',prefix)
        if '/manus-storage/' in final:raise ValueError('Unresolved platform media dependency in '+name)
        if 'https://fonts.' in final:raise ValueError('Remote font CDN in '+name)
        target.write_text('\n'.join(line.rstrip() for line in final.splitlines()).rstrip()+'\n',encoding='utf-8')
    print(f'Built {name}: {len(html.encode()):,} bytes; local media paths adjusted per destination.')
print(f'Canonical media verified: {len(records)} files. Existing backend unchanged; no original private portfolio PDFs included.')
