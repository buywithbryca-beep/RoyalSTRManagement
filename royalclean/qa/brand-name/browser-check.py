"""Visible-name regression only. Fresh fictional context; all OPS/provider calls intercepted."""
from pathlib import Path
import ast,json,os,re,subprocess,time,urllib.request
from datetime import datetime,timezone
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2];BASE='http://127.0.0.1:3126'
RESULT={'at':datetime.now(timezone.utc).isoformat(),'scope':'Synthetic visible-name/metadata regression; no owner state, production writes or device installation','checks':[],'errors':[],'external_requests':[]}
tree=ast.parse((ROOT/'qa/ops_manager_browser.py').read_text());body=[]
for n in tree.body:
    if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='server' for t in n.targets):break
    body.append(n)
ns={'__file__':str(ROOT/'qa/ops_manager_browser.py')};exec(compile(ast.Module(body=body,type_ignores=[]),ns['__file__'],'exec'),ns);ns['BASE']=BASE

def check(name,value):
    RESULT['checks'].append({'name':name,'pass':bool(value)})
    print(('PASS ' if value else 'FAIL ')+name,flush=True)
    if not value:raise AssertionError(name)
def audit(page,label):
    page.locator('.brand-wordmark').first.wait_for(state='attached')
    if page.locator('.brand-wordmark:visible').count():
        check(label+' correct visible parent/module name',page.locator('.brand-wordmark:visible').first.inner_text().replace('\n',' ').strip()=='tenouttaten. Clean')
    else:
        check(label+' correct visible mobile manager brand',page.locator('.manager-eyebrow').is_visible() and page.locator('.manager-eyebrow').inner_text()=='TENOUTTATEN CLEAN OPERATIONS')
    check(label+' no visible RoyalClean copy',not re.search('royalclean',page.locator('body').inner_text(),re.I))
    check(label+' no horizontal overflow',page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'))
    check(label+' browser title corrected',page.title().startswith('TenOuttaTen Clean'))
    check(label+' exact local UI font',page.evaluate('getComputedStyle(document.querySelector(".brand-wordmark-title")).fontFamily.includes("Google Sans Flex")'))
server=None
try:
    server=subprocess.Popen(['node','serve.mjs'],cwd=ROOT,env={**os.environ,'PORT':'3126','HOST':'127.0.0.1'},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    for _ in range(80):
        try:
            with urllib.request.urlopen(BASE+'/clean/') as r:
                if r.status==200:break
        except Exception:time.sleep(.1)
    else:raise RuntimeError('Fixture server not ready')
    with sync_playwright() as p:
        b=p.chromium.launch(headless=True)
        for width in [375,390,430,1440]:
            c=b.new_context(viewport={'width':width,'height':844},service_workers='block');c.route('**/*',ns['intercept']({}));c.add_init_script('navigator.serviceWorker.register=async()=>({waiting:null,installing:null,addEventListener(){},update:async()=>{}});')
            g=c.new_page();g.on('pageerror',lambda e:RESULT['errors'].append(str(e)))
            g.goto(BASE+'/clean/');g.locator('.topbar').wait_for();audit(g,str(width)+' Today')
            check(str(width)+' supplied icon retained',g.locator('.brand img').first.get_attribute('src')=='/clean/assets/royalclean-app-icon.webp')
            check(str(width)+' brand and badge do not overlap',g.evaluate('''()=>{const a=document.querySelector('.topbar .brand').getBoundingClientRect(),b=document.querySelector('.practice-badge').getBoundingClientRect();return !a.width || !b.width || a.right<=b.left;}'''))
            g.locator('.practice-badge').click();g.locator('dialog[open]').wait_for();check(str(width)+' About uses new wordmark/copy',g.locator('.about-brand .brand-wordmark').count()==1 and 'TenOuttaTen Clean Practice Mode' in g.locator('dialog[open]').inner_text() and 'RoyalClean' not in g.locator('dialog[open]').inner_text())
            g.get_by_role('button',name='Got it',exact=True).click()
            g.goto(BASE+'/clean/profile');g.locator('.topbar').wait_for();audit(g,str(width)+' Profile');check(str(width)+' install help corrected','KEEP TENOUTTATEN CLEAN HANDY' in g.locator('body').inner_text())
            g.goto(BASE+'/clean/ops');g.get_by_label('Existing OPS email').wait_for();audit(g,str(width)+' OPS login');ns['login'](g);g.locator('.manager-shell').wait_for();audit(g,str(width)+' Manager')
            ns['section'](g,'Reports');g.wait_for_url('**/clean/ops/reports');audit(g,str(width)+' Reports')
            g.goto(BASE+'/clean/ops/jobs/'+ns['JOB']);g.get_by_text('Synthetic stored evidence',exact=True).first.wait_for();audit(g,str(width)+' Report detail');check(str(width)+' QC writes still disabled',g.locator('#rc-manager-note').is_disabled())
            c.close()
        b.close()
    manifest=json.loads((ROOT/'public/clean/manifest.webmanifest').read_text());old=json.loads(subprocess.check_output(['git','show','124597446d95c539869c179baf9710b691909f08:public/clean/manifest.webmanifest'],cwd=ROOT))
    check('Home-screen display names corrected',manifest['name']=='TenOuttaTen Clean' and manifest['short_name']=='TenOuttaTen')
    check('All non-name manifest identity/routing/icon fields unchanged',{k:v for k,v in manifest.items() if k not in ['name','short_name']}=={k:v for k,v in old.items() if k not in ['name','short_name']})
    check('Offline shell display title corrected','<title>TenOuttaTen Clean · Cleaner</title>' in (ROOT/'dist/clean/sw.js').read_text())
    check('No browser runtime errors',not RESULT['errors']);RESULT['external_requests']=ns['RESULTS']['unexpected_requests'];check('No unexpected real-provider requests',not RESULT['external_requests'])
finally:
    (ROOT/'qa/brand-name/browser-results.json').write_text(json.dumps(RESULT,indent=2)+'\n')
    if server:
        server.terminate()
        try:server.wait(timeout=5)
        except subprocess.TimeoutExpired:server.kill();server.wait()
