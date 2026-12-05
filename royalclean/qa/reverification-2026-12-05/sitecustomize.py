"""Opt-in subprocess instrumentation for the December 5 local QA review only."""
import atexit
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

OUTPUT = os.environ.get('ROYALCLEAN_QA_BROWSER_AUDIT')
if OUTPUT:
    from playwright.sync_api import BrowserType, Browser
    audit = {'started_at': datetime.now(timezone.utc).isoformat(), 'browser_versions': [], 'contexts': [], 'runtime_errors': [], 'console_errors': [], 'external_request_attempts': [], 'network_policy': 'Context routing rejects non-loopback application requests; Chromium deny proxy 127.0.0.1:9 with explicit 127.0.0.1 bypass also covers service-worker external fetches. No owner/MCP browser.'}
    seen = set()

    def event_request(request):
        url = request.url
        parsed = urlparse(url)
        if parsed.scheme not in ('blob', 'data') and parsed.hostname != '127.0.0.1':
            audit['external_request_attempts'].append({'url': url, 'method': request.method})

    def page_record(page):
        if id(page) in seen:
            return
        seen.add(id(page))
        page.on('pageerror', lambda error: audit['runtime_errors'].append({'url': page.url, 'error': str(error)}))
        page.on('console', lambda message: audit['console_errors'].append({'url': page.url, 'text': message.text, 'location': message.location}) if message.type == 'error' else None)

    def deny_external(route):
        parsed = urlparse(route.request.url)
        if parsed.scheme in ('blob', 'data') or parsed.hostname == '127.0.0.1':
            route.continue_()
        else:
            route.abort()

    def context_record(context, kind, options):
        audit['contexts'].append({'kind': kind, 'headless': options.get('headless'), 'viewport': options.get('viewport'), 'locale': options.get('locale'), 'service_workers': options.get('service_workers', 'allow')})
        context.on('request', event_request)
        context.on('page', page_record)
        context.route('**/*', deny_external)
        for page in context.pages:
            page_record(page)
        return context

    def protected_options(kwargs):
        kwargs = dict(kwargs)
        kwargs['args'] = list(kwargs.get('args', [])) + ['--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=127.0.0.1', '--disable-background-networking']
        return kwargs

    original_persistent = BrowserType.launch_persistent_context
    original_launch = BrowserType.launch
    original_new_context = Browser.new_context

    def persistent(self, *args, **kwargs):
        protected = protected_options(kwargs)
        context = original_persistent(self, *args, **protected)
        if context.browser:
            audit['browser_versions'].append(context.browser.version)
        return context_record(context, 'persistent temporary profile', kwargs)

    def launch(self, *args, **kwargs):
        browser = original_launch(self, *args, **protected_options(kwargs))
        audit['browser_versions'].append(browser.version)
        return browser

    def new_context(self, *args, **kwargs):
        return context_record(original_new_context(self, *args, **kwargs), 'isolated context', kwargs)

    BrowserType.launch_persistent_context = persistent
    BrowserType.launch = launch
    Browser.new_context = new_context

    def save():
        audit['finished_at'] = datetime.now(timezone.utc).isoformat()
        Path(OUTPUT).write_text(json.dumps(audit, indent=2) + '\n')
    atexit.register(save)
