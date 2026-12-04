"""Focused synthetic role-boundary test, not authenticated production security."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from datetime import datetime, timezone
import base64
import json
import subprocess
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
BUILD = ROOT / 'qa/media/build'
BASE = 'http://127.0.0.1:3115'
REPORT = ROOT / 'qa/media/hero-guard-results.json'
result = {'scope': 'isolated synthetic local hero/manager guard; no production auth', 'checked_at': datetime.now(timezone.utc).isoformat(), 'checks': [], 'errors': [], 'external_requests': []}


def check(name, value):
    result['checks'].append({'name': name, 'pass': bool(value)})
    print(('PASS ' if value else 'FAIL ') + name, flush=True)
    if not value:
        raise AssertionError(name)


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BUILD), **kwargs)
    def log_message(self, *args):
        pass


subprocess.run([str(ROOT/'node_modules/.bin/vite'), 'build', '--config', 'qa/media/vite.config.mjs'], cwd=ROOT, check=True)
server = ThreadingHTTPServer(('127.0.0.1', 3115), Handler)
Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        context = browser.new_context(viewport={'width': 390, 'height': 844})
        context.route('**/*', lambda route: route.continue_() if route.request.url.startswith(BASE) else (result['external_requests'].append(route.request.url), route.abort())[-1])
        page = context.new_page()
        page.on('pageerror', lambda error: result['errors'].append(str(error)))
        page.goto(BASE+'/index.html', wait_until='networkidle')
        page.wait_for_function('!!window.media')
        page.evaluate('(b64)=>{window.heroContext={jobId:"practice-willow",scope:"hero",key:"property"};window.originalBytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));window.heroFile=new File([originalBytes],"fictionalhero.png",{type:"image/png"})}', base64.b64encode((ROOT/'public/clean/assets/icons/icon-192.png').read_bytes()).decode())
        check('cleaner hero insertion rejected at service boundary', page.evaluate('async()=>{try{await media.savePracticeMedia(heroContext,heroFile);return false}catch(e){media.clearPracticeMediaFailure(heroContext);return e.message.includes("read only")&&(await media.countPracticeMedia("practice-willow")).persistedCount===0}}'))
        page.evaluate('window.__manager=true')
        check('local manager hero insertion confirms original bytes', page.evaluate('async()=>{window.hero=await media.savePracticeMedia(heroContext,heroFile);let saved=(await media.listPracticeMedia("practice-willow"))[0];let b=new Uint8Array(await saved.blob.arrayBuffer());return b.length===originalBytes.length&&b.every((v,i)=>v===originalBytes[i])}'))
        page.evaluate('window.__manager=false')
        check('cleaner hero caption change rejected', page.evaluate('async()=>{try{await media.updatePracticeMediaCaption(heroContext,hero.id,"forbidden");return false}catch(e){media.clearPracticeMediaFailure(heroContext);return e.message.includes("read only")&&(await media.listPracticeMedia("practice-willow"))[0].caption!=="forbidden"}}'))
        check('cleaner hero deletion rejected', page.evaluate('async()=>{try{await media.deletePracticeMedia(heroContext,hero.id);return false}catch(e){media.clearPracticeMediaFailure(heroContext);return e.message.includes("read only")&&(await media.countPracticeMedia("practice-willow")).persistedCount===1}}'))
        page.evaluate('window.__manager=true;window.__locked=true')
        check('submitted lock overrides local manager hero permission', page.evaluate('async()=>{try{await media.updatePracticeMediaCaption(heroContext,hero.id,"forbidden");return false}catch(e){media.clearPracticeMediaFailure(heroContext);return e.message.includes("locked")&&(await media.countPracticeMedia("practice-willow")).persistedCount===1}}'))
        check('no runtime JavaScript errors', not result['errors'])
        check('no external application requests', not result['external_requests'])
        context.close()
        browser.close()
except Exception as error:
    result['failure'] = str(error)
    raise
finally:
    server.shutdown()
    server.server_close()
    REPORT.write_text(json.dumps(result, indent=2)+'\n')
    print(json.dumps({'checks': len(result['checks']), 'passed': sum(c['pass'] for c in result['checks']), 'failure': result.get('failure')}), flush=True)
