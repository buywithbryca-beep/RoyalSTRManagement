#!/usr/bin/env python3
"""One-off/read-only snapshot preparation. Normal builds need only build.py."""
from pathlib import Path
from bs4 import BeautifulSoup
import json
ROOT=Path(__file__).resolve().parents[1]
arrow='<svg class="r-arrow" viewBox="0 0 34 24" aria-hidden="true"><path d="M2 12h28M23 5l7 7-7 7M2 8h6"/></svg>'

def soup(text): return BeautifulSoup(text,'html.parser')
def replace_icons(doc):
    for old in list(doc.select('svg.lucide')):
        classes=old.get('class',[]);kind=' '.join(classes)
        if any(x in kind for x in ['arrow-up-right','arrow-down','arrow-right','arrow-left']):
            node=soup(arrow).svg
            keep=[c for c in classes if not c.startswith('lucide')]
            node['class']=['r-arrow']+keep+(['is-down'] if 'arrow-down' in kind else [])+(['is-left'] if 'arrow-left' in kind else [])
            old.replace_with(node)
        elif 'file-text' in kind: old.replace_with(soup('<span class="r-file" aria-hidden="true">PDF</span>').span)
        elif 'shield-check' in kind: old.replace_with(soup('<span class="r-note" aria-hidden="true">NOTE</span>').span)
        elif 'map-pin' in kind: old.decompose()
        elif 'check' in kind:old.replace_with(soup('<span class="r-check" aria-hidden="true">✓</span>').span)
    for a in doc.select('a[href]'):
        href=a['href']
        if href=='/sample-guest-guide': a['href']='https://premiumstays.vip/sample-guest-guide';a['target']='_blank';a['rel']='noopener noreferrer'
        elif href=='/seton-social':a['href']='https://premiumstays.vip/seton-social';a['target']='_blank';a['rel']='noopener noreferrer'
    return doc

header='''<header class="masthead"><a class="identity" href="index.html" aria-label="Royal STR home"><span class="wordmark">ROYAL <strong>STR</strong></span><span class="identity-description">Short term rental<br>management</span></a><p class="masthead-note">THE ART &amp; BUSINESS OF HOSTING</p><nav class="masthead-nav" aria-label="Main navigation"><a class="nav-link" href="services.html">What we do for you</a><a class="nav-link" href="investor.html">Investor edition</a><button class="menu-trigger" type="button" data-open="navigation-dialog" aria-haspopup="dialog" aria-controls="navigation-dialog">Menu</button><a class="enquire" href="index.html#enquire">Enquire ARROW</a></nav></header>'''.replace('ARROW',arrow)
footer='''<footer class="client-footer"><div><a class="identity" href="index.html" aria-label="Royal STR home"><span class="wordmark">ROYAL <strong>STR</strong></span></a><p>Considered spaces. Capable hosting.<br>Services and fees are agreed with each owner. Bookings, revenue, licensing approvals and financial results are not guaranteed.</p></div><nav aria-label="Footer navigation"><a href="services.html">What we do</a><a href="investor.html">Investor edition</a><a href="portfolio.html">Property portfolio</a><a href="index.html#enquire">Let's talk</a></nav></footer>'''
menu='''<dialog id="navigation-dialog" aria-label="Royal STR navigation"><div class="dialog-top"><p class="eyebrow">Royal STR / In this edition</p><button class="close" type="button" data-close aria-label="Close navigation">×</button></div><nav class="menu-list" aria-label="Page navigation"><a href="index.html">The opening</a><a href="services.html">What we do for you</a><a href="investor.html">The investor edition</a><a href="portfolio.html">Property portfolio</a><a href="index.html#enquire">Your property, next</a><small>Thoughtful design. Pricing strategy.<br>The business behind the stay.</small></nav></dialog>'''
for name,text in [('header.html',header),('footer.html',footer),('menu.html',menu)]: (ROOT/'source'/name).write_text(text+'\n')

home=soup((ROOT/'source/reference-source/Opening-original.template.html').read_text())
home.select_one('meta[name=description]')['content']='Royal STR short term rental management. Thoughtful design, pricing strategy and hands-on hosting, with investor research and property portfolios.'
home.header.replace_with(soup(header));h=home.select_one('h1');h.clear();h.append(soup('<span class="opening-top">A beautiful stay</span><span class="opening-sub">is only the <em>beginning.</em></span>'))
intro=home.select_one('.intro button');a=soup('<a class="text-link" href="services.html">The thinking behind the stay '+arrow+'</a>').a;intro.replace_with(a)
home.select_one('#approach-dialog').decompose()
home.select_one('.masthead .enquire').replace_with(soup('<button class="enquire" type="button" data-open="enquiry-dialog" aria-haspopup="dialog" aria-controls="enquiry-dialog">Enquire '+arrow+'</button>').button)
for span in home.select('span.bracket'):span.clear();span.append(soup(arrow))
for el in home.select('script'):el.decompose()
home.body.append(soup(menu))
home.select_one('.closing p').clear();home.select_one('.closing p').append(soup('Beautifully considered.<br><em>Intelligently managed.</em>'))
links='''<section class="edition-links" aria-label="Explore Royal STR"><article class="edition-feature"><p class="eyebrow">01 / The work behind the welcome</p><h2>More than a listing.<br>A business, <em>considered.</em></h2><p>From the first furnishing decision to the next reservation. Explore the same practical eleven-step service plan behind our Seton presentation.</p><a class="text-link" href="services.html">What we do for you ARROW</a></article><article class="edition-feature"><p class="eyebrow">02 / The investor edition</p><h2>Numbers.<br><em>With context.</em></h2><p>Original research, actual comparable listings and clear assumptions. Our Seton example shows how we approach an opportunity.</p><a class="text-link" href="investor.html">Open the investor edition ARROW</a></article><a class="portfolio-strap" href="portfolio.html"><span>THE PROPERTY PORTFOLIO</span><span>Currie, Calgary / Radium Hot Springs</span>ARROW</a></section>'''.replace('ARROW',arrow)
home.select_one('.closing').insert_before(soup(links))
home.select_one('.concept-note').clear();home.select_one('.concept-note').append(soup('<span>ROYAL STR / THE ART &amp; BUSINESS OF HOSTING</span><span>Client edition · Review copy</span>'))
home.style.append('\n@@CLIENT_CSS@@\n')
home.body.append(soup('<script>@@SHARED_JS@@\n@@HOME_FORM_SCRIPT@@</script>'))
(ROOT/'source/index.template.html').write_text(str(home)+'\n')

services=replace_icons(soup((ROOT/'source/services.snapshot.html').read_text()))
services.select_one('#sv-title').name='h1'
for text in services.find_all(string=True):
    val=str(text)
    if 'BNBManagement.ca / The owner' in val:text.replace_with(val.replace('BNBManagement.ca /','Royal STR /'))
    else:
        val=val.replace('not existing or proposed Seton amenities','not promises for every property').replace('not Seton ratings or pricing','not company-wide ratings or pricing').replace('not the Seton layout','a separate property layout').replace('Not the Seton layout.','Separate property example.').replace('not a Seton safety plan or Seton guest instructions.','not property-specific safety or arrival instructions.').replace('not a Seton quote or budget.','not a quote or budget for your property.').replace('not The Seton Social','a separate property').replace('not Seton','a separate property').replace('not a Seton amenity or proposal.','not a promised amenity for every property.').replace('not a Seton\n                    approval.','not an approval for your property.')
        if val!=str(text):text.replace_with(val)
services_html=str(services)
services_html=services_html.replace('not a Seton\n                    approval.','not an approval for your property.').replace('not a Seton approval.','not an approval for your property.').replace('not a Seton safety plan or Seton guest instructions.','not instructions for your property.').replace('not a Seton quote or budget.','not a quote or budget for your property.')
(ROOT/'source/services.body.html').write_text('<main id="main">'+services_html+'</main>\n')

investor=replace_icons(soup((ROOT/'source/investor.snapshot.html').read_text()))
for selector in ['.si-header','.si-footer','.si-skip']:
    node=investor.select_one(selector)
    if node:node.decompose()
section=investor.select_one('.sv-section')
if section:section.replace_with(soup('<section class="company-service-callout"><div><h2>The work behind the numbers.</h2><p>Our full eleven-step service plan has its own page, from launch preparation to pricing strategy and the longer term property picture.</p></div><a class="text-link" href="services.html">What we do for you '+arrow+'</a></section>'))
for a in investor.select('a[href="#what-we-do"]'):a['href']='services.html'
for i,report in enumerate(investor.select('.si-report')):
    button=report.select_one('.si-download');view=report.select_one('.si-report-actions a')
    button['type']='button';button['data-download']=view['href'];button['data-filename']=f'Seton_Report_{i+1}.pdf'
for tag in investor.select('.si-growth-presets button'):
    value=tag.get('aria-pressed');text=tag.get_text();tag['data-growth']=text.split('%')[0]
investor.select_one('#si-growth')['data-growth-range']='true'
video=investor.select_one('video')
if video:video['data-opportunity-video']='true'
notice='<aside class="review-notice"><strong>Royal STR / Seton investment example.</strong> These figures and projections relate only to the Seton property shown below. They are not forecasts for Currie, Radium or your property.</aside>'
(ROOT/'source/investor.body.html').write_text(notice+str(investor)+'\n')
(ROOT/'source/site-content.json').write_text(json.dumps({'futureFunnelLinks':[],'portfolioStatus':'Original PDFs kept private pending explicit approval of sanitized client-shareable versions.','investorScope':'Seton example only; original projections remain separate from property portfolio actuals.'},indent=2)+'\n')
print('Prepared editable homepage, services and investor bodies; no production files changed.')
