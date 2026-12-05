"""Bounded diagnostic for a reported local PWA installation regression."""
import os, subprocess, time, json
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[1]
server = subprocess.Popen(['node','serve.mjs'],cwd=ROOT,env={**os.environ,'PORT':'3107','HOST':'127.0.0.1'},stdout=subprocess.DEVNULL)
try:
    time.sleep(.5)
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True,args=['--no-sandbox'])
        context=browser.new_context()
        page=context.new_page()
        page.on('console',lambda m:print('CONSOLE',m.type,m.text,flush=True))
        page.on('response',lambda r:print('BAD RESPONSE',r.status,r.url,flush=True) if r.status>=400 else None)
        page.goto('http://127.0.0.1:3107/clean/job/rooms/entry',wait_until='networkidle')
        page.wait_for_timeout(3000)
        print('REGISTRATION',page.evaluate('async()=>{const r=await navigator.serviceWorker.getRegistration();return {active:r?.active?.state, installing:r?.installing?.state, waiting:r?.waiting?.state,controller:navigator.serviceWorker.controller?.state,cache:await caches.keys()}}'),flush=True)
        print('PWA COPY',page.locator('body').inner_text()[-1600:],flush=True)
        page.reload(wait_until='networkidle')
        print('AFTER RELOAD',page.evaluate('async()=>{const r=await navigator.serviceWorker.getRegistration();return {active:r?.active?.state,controller:navigator.serviceWorker.controller?.state}}'),flush=True)
        context.close();browser.close()
finally:
    server.terminate();server.wait(timeout=5)
