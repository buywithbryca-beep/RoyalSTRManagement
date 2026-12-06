import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const dir = await mkdtemp(join(tmpdir(), 'tenouttaten-route-intent-'));
after(() => rm(dir, { recursive: true, force: true }));
await build({ entryPoints: [join(root, 'src/auth/routeIntent.ts')], outfile: join(dir, 'intent.mjs'), bundle: true, platform: 'node', format: 'esm', logLevel: 'silent' });
const { hasOpsAccountEntryIntent: intent } = await import(pathToFileURL(join(dir, 'intent.mjs')));

test('normal personal links and every supported recovery intent are handled before ordinary page routing', () => {
  for (const path of ['/?code=fixture_personal_0001', '/?CODE=fixture_personal_0001', '/reset-password', '/reset-password/', '/reset-password?code=fixture_pkce_0000001', '/reset-password#type=recovery&access_token=fixture&refresh_token=fixture', '/?error_description=fixture', '/clean/ops#access_token=fixture']) {
    assert.equal(intent(new URL(`https://www.tenouttaten.ca${path}`)), true, path);
  }
});

test('ordinary workspace routes and unrelated legacy invitation fragments are not account-entry credentials', () => {
  for (const path of ['/', '/clean/ops', '/clean/ops/jobs/fixture', '/clean/practice', '/clean/try#invitation=fixture', '/clean/ops?job=fixture']) {
    assert.equal(intent(new URL(`https://www.tenouttaten.ca${path}`)), false, path);
  }
});

test('App retains captured entry after URL cleanup and mounts it before normal production portals', async () => {
  const app = await readFile(join(root, 'src/App.tsx'), 'utf8');
  assert.ok(app.includes('useState(() => hasOpsAccountEntryIntent(window.location))'));
  assert.ok(app.indexOf('if (accountEntry || path === "/reset-password")') < app.indexOf('if (path === "/clean/ops"'));
  assert.ok(app.includes('registerNavigationGuard={registerManagerNavigationGuard}'));
  assert.ok(app.includes('setAccountEntry(false)'));
  const wrapper = await readFile(join(root, 'src/auth/OpsAccountRoute.tsx'), 'utf8');
  assert.ok(wrapper.includes('getExplicitOpsClient()'));
  assert.ok(!wrapper.includes('createClient('));
});

test('credential pages disable outgoing referrers and recovery is an explicit existing endpoint request only', async () => {
  const html = await readFile(join(root, 'index.html'), 'utf8');
  assert.ok(html.includes('<meta name="referrer" content="no-referrer" />'));
  const recovery = await readFile(join(root, 'src/auth/ForgotPasswordRequest.tsx'), 'utf8');
  assert.ok(recovery.includes("api.functions.invoke('password-reset', { body: { email: address } })"));
  assert.ok(recovery.includes('If this is an eligible active account'));
  assert.ok(!recovery.includes('useEffect'));
  assert.ok(!recovery.includes('new SupabaseClient'));
});

for (const veto of [true, false]) test(`shared router ${veto ? 'retains' : 'clears'} captured account intent when Back is ${veto ? 'vetoed' : 'accepted'}`, async () => {
  const { default: ts } = await import('typescript');
  const { default: vm } = await import('node:vm');
  const app = await readFile(join(root, 'src/App.tsx'), 'utf8');
  const route = app.slice(app.indexOf('function useRoute('), app.indexOf('function Mark('));
  const listeners = new Map();
  let capturedEntry = true;
  let accepted = 0;
  const location = { pathname: '/', search: '', hash: '' }; // credentials already scrubbed
  const context = vm.createContext({
    window: { location, addEventListener: (name, callback) => listeners.set(name, callback), removeEventListener() {},
      history: { pushState() {} }, alert() {}, confirm: () => true, scrollTo() {} },
    useState: initial => [typeof initial === 'function' ? initial() : initial, () => {}],
    useRef: current => ({ current }), useEffect: callback => callback(), useCallback: callback => callback,
    hasPendingMedia: () => false,
  });
  vm.runInContext(ts.transpileModule(route + '\nthis.runRoute = useRoute;', { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText, context);
  context.runRoute(false, { current: false }, { current: null }, { current: false }, { current: () => !veto }, () => { accepted++; capturedEntry = intent(location); });
  listeners.get('popstate')();
  assert.equal(capturedEntry, veto, 'a refused Back must not drop the mounted account controller');
  assert.equal(accepted, veto ? 0 : 1);
  assert.ok(!app.includes('const updateIntent = () => setAccountEntry'), 'no independent unguarded route-intent listener');
});

test('portable hosting configurations retain password recovery deep links without caching credentials', async () => {
  const vercel = JSON.parse(await readFile(join(root, 'vercel.json'), 'utf8'));
  assert.ok(vercel.rewrites.some(rule => rule.source === '/reset-password' && rule.destination === '/index.html'));
  assert.ok(vercel.headers.some(rule => rule.source === '/reset-password' && rule.headers.some(header => header.key === 'Cache-Control' && header.value === 'no-store')));
  const render = await readFile(join(root, 'render.yaml'), 'utf8');
  assert.match(render, /source: \/reset-password\n\s+destination: \/index\.html/);
  assert.match(render, /path: \/reset-password\n\s+name: Cache-Control\n\s+value: no-store/);
  const netlify = await readFile(join(root, 'netlify.toml'), 'utf8');
  assert.match(netlify, /from = "\/reset-password"\n\s+to = "\/index\.html"\n\s+status = 200/);
  assert.match(netlify, /for = "\/reset-password"\n\s+\[headers.values\]\n\s+Cache-Control = "no-store"/);
});
