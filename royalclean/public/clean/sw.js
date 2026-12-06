/* RoyalClean local app shell only. No API/auth/guest/access/job/photo responses.
 * Version this file with releases. Only an explicit client request activates updates.
 * Original images are in IndexedDB, never CacheStorage or a remote upload.
 */
const CACHE = 'royalclean-shell-v2';
const SHELL = '/clean/';
const SHELL_ICONS = [
  '/clean/assets/icons/icon-192.png', '/clean/assets/icons/icon-512.png',
  '/clean/assets/icons/icon-maskable-512.png', '/clean/assets/icons/apple-touch-icon.png',
];
const SHELL_FONTS = [
  '/clean/assets/fonts/GeistSerif-Regular.woff2',
  '/clean/assets/fonts/GeistMono-Regular.woff2',
  '/clean/assets/fonts/GeistMono-Medium.woff2',
];
// Explicit non-confidential, checked-in public practice fixtures only. Never add
// guest/access/auth responses or user-selected photo URLs to this list.
const STATIC_PUBLIC_ASSETS = [
  ...SHELL_ICONS, ...SHELL_FONTS, '/clean/assets/royalclean-mark.svg',
  '/clean/assets/royalclean-app-icon.webp', '/clean/assets/royalclean-wordmark.webp',
];
const BLOCKED_SEGMENTS = /\/(?:api|auth|guest|guests|access|confidential|backend)(?:\/|[.-]|$)/i;
function immutableAsset(url) {
  return url.origin === self.location.origin && !url.search &&
    (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/clean/assets/')) &&
    !BLOCKED_SEGMENTS.test(url.pathname) &&
    /-[\w-]{8,}\.(?:js|css|woff2?|ttf|otf|png|jpe?g|webp|gif|svg|ico)$/i.test(url.pathname);
}
function safeResponse(response) {
  return response.ok && !response.redirected && response.type !== 'opaque' &&
    !/no-store|private/i.test(response.headers.get('cache-control') || '') &&
    !response.headers.get('vary')?.split(',').some((part) => /^(cookie|authorization|\*)$/i.test(part.trim()));
}
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    // Never store the live navigation response: it might be personalized by a
    // future hosting layer. Construct a known empty shell from static Vite URLs.
    const response = await fetch(SHELL, { credentials: 'omit', cache: 'reload' });
    // no-store on live HTML is expected and respected: its body is inspected,
    // never cached. Only immutable URLs feed the newly constructed empty shell.
    if (!response.ok || response.redirected || response.type === 'opaque' || new URL(response.url).origin !== self.location.origin || !/text\/html/i.test(response.headers.get('content-type') || '')) throw new Error('No public cleaner app shell.');
    const html = await response.text();
    const scripts = [];
    const styles = [];
    for (const tag of html.matchAll(/<(script|link)\b[^>]*>/gi)) {
      const text = tag[0];
      const attribute = text.match(/\b(?:src|href)\s*=\s*["']([^"']+)["']/i);
      if (!attribute) continue;
      const url = new URL(attribute[1], self.location.origin + SHELL);
      if (!immutableAsset(url)) continue;
      if (tag[1].toLowerCase() === 'script' && /\btype\s*=\s*["']module["']/i.test(text) && url.pathname.endsWith('.js')) scripts.push(url.pathname);
      if (tag[1].toLowerCase() === 'link' && /\brel\s*=\s*["']stylesheet["']/i.test(text) && url.pathname.endsWith('.css')) styles.push(url.pathname);
    }
    if (!scripts.length) throw new Error('A production Vite build is required for offline installation.');
    const cache = await caches.open(CACHE);
    // Only the entry files at install (Dec 6, 2026). Workspace code, maps and the photo converter are cached the
    // first time they are used (fetch handler below), so installing is light and one missing file cannot block it.
    for (const path of [...scripts, ...styles]) {
      const asset = await fetch(path, { credentials: 'omit', cache: 'reload' });
      if (safeResponse(asset) && !/text\/html/i.test(asset.headers.get('content-type') || '')) await cache.put(path, asset);
    }
    for (const path of STATIC_PUBLIC_ASSETS) {
      const icon = await fetch(path, { credentials: 'omit', cache: 'reload' });
      const type = icon.headers.get('content-type') || '';
      if (safeResponse(icon) && (/image\//i.test(type) || (SHELL_FONTS.includes(path) && /^font\/woff2(?:;|$)/i.test(type)))) await cache.put(path, icon);
    }
    const safeShell = '<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="referrer" content="no-referrer"><meta name="theme-color" content="#FFFFFF"><title>TenOuttaTen Clean · Cleaner</title><link rel="manifest" type="application/json" href="/clean/manifest.json"><link rel="apple-touch-icon" href="/clean/assets/icons/apple-touch-icon.png">' + styles.map((url) => '<link rel="stylesheet" crossorigin href="' + url + '">').join('') + '</head><body><div id="root"></div>' + scripts.map((url) => '<script type="module" crossorigin src="' + url + '"></script>').join('') + '</body></html>';
    await cache.put(SHELL, new Response(safeShell, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' } }));
    // No skipWaiting here. Existing tabs and their drafts keep their worker.
  })());
});
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('royalclean-shell-') && key !== CACHE) await caches.delete(key);
    // No clients.claim(): first install starts controlling after a normal reload.
  })());
});
self.addEventListener('message', (event) => {
  if (event.data?.type !== 'ROYALCLEAN_ACTIVATE_UPDATE') return;
  const source = event.source;
  if (!source?.url) return;
  const url = new URL(source.url);
  if (url.origin === self.location.origin && url.pathname.startsWith('/clean/')) event.waitUntil(self.skipWaiting());
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || request.headers.has('authorization') || BLOCKED_SEGMENTS.test(url.pathname)) return;
  if (request.mode === 'navigate') {
    if (!url.pathname.startsWith('/clean/')) return;
    // Online responses are not cached. Offline fallback is the empty static shell.
    event.respondWith(fetch(request).catch(async () => (await caches.open(CACHE)).match(SHELL).then((response) => response || new Response('TenOuttaTen Clean needs one successful online installation before opening offline.', { status: 503, headers: { 'Content-Type': 'text/plain' } }))));
    return;
  }
  if (!immutableAsset(url) && !(STATIC_PUBLIC_ASSETS.includes(url.pathname) && !url.search)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(request);
    if (saved) return saved;
    // Credentials are omitted even for public build assets; never cache HTML fallback.
    const response = await fetch(request.url, { credentials: 'omit' });
    if ((immutableAsset(url) || STATIC_PUBLIC_ASSETS.includes(url.pathname)) && safeResponse(response) && !/text\/html/i.test(response.headers.get('content-type') || '')) await cache.put(request, response.clone());
    return response;
  })());
});
