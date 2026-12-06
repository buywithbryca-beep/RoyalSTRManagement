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
  assert.match(app, /Try Analyzer sandbox/);
  assert.match(app, /import \{ ProfileNavigation \} from "\.\/components\/ProfileNavigation"/);
  const navigation = await read('src/components/ProfileNavigation.tsx');
  assert.match(navigation, /Try local Analyzer practice/);
  assert.match(navigation, /path: "\/clean\/analyzer-practice"/);
  assert.match(app, /path === "\/clean\/analyzer-practice"/);
  assert.match(app, /<SandboxAnalyzerPreview/);
  assert.match(app, /onReturn=\{\(\) => navigate\("\/clean\/job"\)\}/);
  assert.match(app, /registerNavigationGuard=\{registerManagerNavigationGuard\}/);
  const tile = await read('src/components/CleaningApplications.tsx');
  assert.match(tile, /disabled=\{!production\?\.analyzerAvailable\}/);
  assert.doesNotMatch(tile, /analyzer-preview/);
  assert.match(tile, /onClick=\{production\?\.analyzerAvailable \? production\.onAnalyzer : undefined\}/);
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
  assert.match(contract, /V2\.3 shared boundary/);
});

test('V2.3 issue envelopes, visual minimum and readiness guidance are explicit', async () => {
  const source = await read('src/analyzer/AnalyzerPreview.tsx');
  const refresh = source.slice(source.indexOf('async function refreshIssues'), source.indexOf('function fulfilled'));
  assert.match(refresh, /setIssues\(result\.issues\)/);
  assert.doesNotMatch(refresh, /result\.open_issues/);
  assert.match(source, /if \('issues' in result\).*setIssues\(result\.issues\)/);
  assert.match(source, /if \('open_issues' in result\).*setIssues\(result\.open_issues\)/);
  assert.match(source, /if \(!hasRegisteredVisual\(\)\)/);
  assert.match(source, /unsettledMedia \|\| !canAnalyzeAgain \|\| !hasRegisteredVisual\(\)/);
  assert.match(source, /item\.kind !== 'voice'.*status === 'registered'.*receipt\?\.media\.some/);
  assert.doesNotMatch(source, /just a note|Notes alone work|written note is enough/i);
  assert.match(source, /For words only, return to cleaning and use Report Issue/);
  assert.match(source, /production \? 'At least one registered photo or video is required/);
  assert.match(source, /yes: 'Ready', no: 'Not ready', unsure: 'Unsure'/);
  assert.match(source, /guidance only, not management approval/);
});

test('shared visible location controls use verified sections and only mapped optional rooms', async () => {
  const source = await read('src/analyzer/AnalyzerPreview.tsx');
  assert.equal((source.match(/function locationControls\(review: boolean\)/g) ?? []).length, 1);
  assert.match(source, /\{locationControls\(false\)\}/);
  assert.match(source, /\{locationControls\(true\)\}/);
  assert.match(source, /className="ap-field">Cleaning section<select/);
  assert.match(source, /Physical room .*\(optional\)/);
  assert.match(source, /Use section title/);
  assert.match(source, /section\.rooms\.map\(room => <option/);
  assert.match(source, /Other location · without checklist/);
  assert.match(source, /room_label: selected === 'other' \? ' ' : null/);
  assert.match(source, /if \(review\) edit\(\{ final: \{ \.\.\.draftRef\.current\.final, \.\.\.next \} \}\)/);
  assert.match(source, /job_id: client\(\)\.jobId, \.\.\.roomFields\(\)/);
  assert.match(source, /final: \{ \.\.\.finding, \.\.\.finalRoomFields\(\)/);
  assert.doesNotMatch(source, /sections.*find\([^\n]*\.name ===|rooms.*find\([^\n]*\.name ===/);
});

test('actual UI location helpers preserve zero/one/multi mappings, fallback and independent final correction', async () => {
  const source = await read('src/analyzer/AnalyzerPreview.tsx');
  const helpers = source.slice(source.indexOf('  function validLocation('), source.indexOf('  function locationControls('));
  const transformed = await import('esbuild').then(({ transform }) => transform(helpers, { loader: 'ts', format: 'esm' }));
  const room = id => ({ id, name: `Room ${id}`, floor: '' });
  const context = { rooms: [room('home'), room('one'), room('a'), room('b')], sections: [
    { job_section_id: 'zero', title: 'Arrival', rooms: [] },
    { job_section_id: 'single', title: 'Kitchen checklist', rooms: [room('one')] },
    { job_section_id: 'multi', title: 'Bathrooms', rooms: [room('a'), room('b')] },
  ] };
  const draftRef = { current: { job_section_id: 'single', room_id: '', room_label: '', final: {} } };
  const ui = new Function('context', 'draftRef', 'roomLabelLimit', `${transformed.code}\nreturn { validLocation, roomFields, finalRoomFields, finalLocation, locationName };`)(context, draftRef, 80);
  assert.equal(ui.validLocation({ job_section_id: 'zero' }), true);
  assert.equal(ui.locationName({ job_section_id: 'zero' }), 'Arrival');
  assert.deepEqual(ui.roomFields({ job_section_id: 'single' }), { job_section_id: 'single' });
  assert.equal(ui.locationName({ job_section_id: 'single' }), 'Room one');
  assert.deepEqual(ui.roomFields({ job_section_id: 'multi' }), { job_section_id: 'multi' });
  assert.equal(ui.locationName({ job_section_id: 'multi' }), 'Bathrooms');
  assert.deepEqual(ui.roomFields({ job_section_id: 'multi', room_id: 'b' }), { job_section_id: 'multi', room_id: 'b' });
  assert.equal(ui.validLocation({ job_section_id: 'multi', room_id: 'home' }), false);
  assert.equal(ui.validLocation({ job_section_id: 'unverified' }), false);
  assert.equal(ui.validLocation({ job_section_id: 'zero', room_id: 'one' }), false);
  assert.deepEqual(ui.roomFields({ room_id: 'home' }), { job_section_id: null, room_id: 'home', room_label: null });
  assert.deepEqual(ui.roomFields({ room_label: '  Hallway  ' }), { job_section_id: null, room_id: null, room_label: 'Hallway' });
  assert.equal(ui.validLocation({ room_label: ' ' }), false);
  assert.deepEqual(ui.finalRoomFields(), { job_section_id: 'single' });
  draftRef.current.final = { job_section_id: null, room_id: null, room_label: 'Corrected hallway' };
  assert.deepEqual(ui.finalRoomFields(), { job_section_id: null, room_id: null, room_label: 'Corrected hallway' });
  assert.equal(draftRef.current.job_section_id, 'single');
  draftRef.current.final = { job_section_id: null };
  assert.deepEqual(ui.finalRoomFields(), { job_section_id: null, room_id: null, room_label: '' });
});
