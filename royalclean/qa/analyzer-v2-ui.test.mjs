// Offline source/graph checks, not browser, phone capture or live backend tests.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';

const root = resolve(new URL('..', import.meta.url).pathname);
const read = path => readFile(join(root, path), 'utf8');
const temp = await mkdtemp(join(root, 'node_modules/.analyzer-v2-wiring-'));
after(() => rm(temp, { recursive: true, force: true }));

// Keep production-tile assertions in analyzer-tiles.test.mjs unchanged.
test('the original authoritative V2 is preserved byte exactly', async () => {
  const bytes = await readFile(join(root, 'docs/TENOUTTATEN_ANALYZER_INTEGRATION_CONTRACT_V2.md'));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), 'c36464df5e52bca43d5181692ea62b7eb7e5307af6dfed97192279084cd3220a');
});

test('a separate lazy local preview route and explicit demo entries do not enable the production tile', async () => {
  const app = await read('src/App.tsx');
  assert.match(app, /lazy\(\(\) => import\("\.\/analyzer\/AnalyzerPreview"\)\)/);
  assert.match(app, /path === "\/clean\/analyzer-preview"/);
  assert.match(app, /Try local Analyzer demo/);
  assert.match(app, /onReturn=\{\(\) => navigate\("\/clean\/job"\)\}/);
  assert.match(app, /registerNavigationGuard=\{registerManagerNavigationGuard\}/);
  const tile = await read('src/components/CleaningApplications.tsx');
  assert.match(tile, /\sdisabled\s/);
  assert.doesNotMatch(tile, /analyzer-preview|onClick=.*[Aa]naly/);
});

test('the local route is listed in the current route manifest', async () => {
  const manifest = JSON.parse(await read('public/manus-routes.json'));
  assert.equal(manifest.routes.filter(route => route.path === '/clean/analyzer-preview').length, 1);
});

test('the bundled local preview has no OPS, Supabase or AI runtime dependency', async () => {
  const result = await build({ entryPoints: [join(root, 'src/analyzer/AnalyzerPreview.tsx')], bundle: true, outdir: temp, platform: 'node', format: 'cjs', loader: { '.css': 'empty' }, external: ['react', 'react/jsx-runtime'], metafile: true });
  const inputs = Object.keys(result.metafile.inputs);
  assert.ok(inputs.some(path => path.endsWith('analyzer/localApi.ts')));
  assert.ok(inputs.some(path => path.endsWith('analyzer/contract.ts')));
  assert.ok(!inputs.some(path => /supabase|opsAuth|OpsCleanerPortal|practiceTurnover|practiceClock/i.test(path)));
  for (const path of inputs.filter(path => /src\/analyzer\//.test(path))) {
    const source = await readFile(resolve(root, path), 'utf8');
    assert.doesNotMatch(source, /\bfetch\s*\(|XMLHttpRequest|\.functions\.invoke\s*\(|createClient\s*\(|SERVICE_ROLE|ANTHROPIC_API_KEY|OPENAI_API_KEY/);
    assert.doesNotMatch(source, /https?:\/\/[^\s]*supabase\.co/);
  }
});

test('the screen uses verified local drafts, media recovery and registered navigation protection', async () => {
  const source = await read('src/analyzer/AnalyzerPreview.tsx');
  for (const symbol of ['loadDraft', 'saveDraft', 'listLocalMedia', 'storeMedia', 'readLocalBlob', 'stageUpload', 'registerNavigationGuard', 'beforeunload']) assert.ok(source.includes(symbol), symbol);
  assert.match(source, /revokeObjectURL/);
  assert.match(source, /pending_action/);
  assert.match(source, /recovery_required/);
});

test('capture, original preview and review/receipt fields are wired into the screen', async () => {
  const source = await read('src/analyzer/AnalyzerPreview.tsx');
  for (const symbol of ['MediaRecorder', 'getUserMedia', 'room_label', 'cleaner_disagrees', 'cleaner_note', 'attach_to_issue_id', 'assessment_id', 'issue_id', 'submitted_at']) assert.ok(source.includes(symbol), symbol);
  assert.match(source, /capture=/);
  assert.match(source, /<video/);
  assert.match(source, /<audio/);
});

test('the local simulator uses no live configuration switch or production fallback', async () => {
  const files = ['src/analyzer/contract.ts', 'src/analyzer/localApi.ts', 'src/analyzer/AnalyzerPreview.tsx'];
  for (const file of files) {
    const source = await read(file);
    assert.doesNotMatch(source, /import\.meta\.env|process\.env|SUPABASE_SERVICE_ROLE_KEY|window\.location\.assign|postMessage\s*\(/);
  }
  const contract = await read('src/analyzer/contract.ts');
  assert.match(contract, /local-simulation/);
  assert.match(contract, /Unspecified wire envelopes/);
});
