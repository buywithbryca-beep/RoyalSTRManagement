import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const temp = await mkdtemp(join(tmpdir(), 'royalclean-seton-'));
after(() => rm(temp, { recursive: true, force: true }));
execFileSync(join(root, 'node_modules/.bin/tsc'), ['--target', 'ES2022', '--module', 'ES2022', '--moduleResolution', 'bundler', '--strict', '--skipLibCheck', '--rootDir', join(root, 'src'), '--outDir', temp, ...['practice', 'practiceRoomConfig', 'practiceTurnoverConfig'].map(name => join(root, 'src/services/' + name + '.ts'))], { cwd: root, stdio: 'pipe' });
async function load(name) {
  const path = join(temp, name + '.mjs');
  await writeFile(path, await readFile(join(temp, 'services', name + '.js')));
  return import(pathToFileURL(path));
}
const { practiceService } = await load('practice');
const { getPracticeRooms } = await load('practiceRoomConfig');
const { getPracticeTurnoverConfig } = await load('practiceTurnoverConfig');
const job = practiceService.getTodayJob();
const rooms = getPracticeRooms(job.id);
const references = rooms.flatMap(room => room.references);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const source = path => readFile(join(root, path), 'utf8');

test('sample name, address and kitchen cover are updated with stable job/cleaner identity', () => {
  assert.equal(job.name, 'Seton Social');
  assert.equal(job.address, '12345 45 St SE, Calgary');
  assert.equal(job.image, '/clean/assets/seton-social/kitchen.webp');
  assert.equal(job.id, 'practice-willow');
  assert.equal(job.assignedCleanerId, 'practice-maya');
});

test('other sample properties and assignments are unchanged', () => {
  assert.deepEqual(practiceService.getUpcomingJobs().map(job => [job.id, job.name, job.address]), [
    ['practice-cedar', 'Cedar House', '28 Cedar Way, Calgary'],
    ['practice-parkview', 'The Parkview Suite', '306 Parkview Place, Calgary'],
  ]);
});

test('eight rooms and existing check identities remain intact', () => {
  assert.deepEqual(rooms.map(room => room.id), ['entry', 'kitchen', 'living-room', 'primary-bedroom', 'bedroom-2', 'bathroom', 'laundry', 'balcony']);
  assert.equal(rooms.flatMap(room => room.checklist).length, 21);
  assert.equal(rooms.find(room => room.id === 'kitchen').checklist[0].id, 'kitchen-counters');
  assert.equal(rooms.find(room => room.id === 'living-room').checklist[0].id, 'living-room-sofas');
  assert.deepEqual(getPracticeRooms('unknown'), []);
});

test('all ten supplied photos are read-only references, not cleaning evidence', () => {
  assert.equal(references.length, 10);
  assert.equal(new Set(references.map(reference => reference.src)).size, 10);
  for (const reference of references) {
    assert.match(reference.src, /^\/clean\/assets\/seton-social\/[a-z0-9-]+\.(?:webp|jpeg)$/);
    assert.match(reference.caption, /not actual cleaning evidence/i);
  }
  for (const id of ['entry', 'living-room', 'primary-bedroom']) {
    assert.match(rooms.find(room => room.id === id).references[0].caption, /virtually staged/i);
  }
  assert.equal(rooms.find(room => room.id === 'laundry').references.length, 2);
  assert.equal(rooms.find(room => room.id === 'balcony').references.length, 0);
});

test('turnover display name changes without altering inventory or final-check identities', () => {
  const config = getPracticeTurnoverConfig(job.id);
  assert.equal(config.propertyName, 'Seton Social');
  assert.deepEqual(config.inventory.map(item => item.expectedQuantity), [24, 8, 2, 12, 1, 4, 10]);
  assert.deepEqual(config.departureChecks.map(check => check.id), ['keys-returned', 'supplies-checked', 'lost-found-checked', 'doors-secured']);
  assert.equal(getPracticeTurnoverConfig('unknown'), null);
});

test('preserved property originals and browser copies match the recorded hashes', async () => {
  const manifest = JSON.parse(await source('assets/source/seton-social/manifest.json'));
  assert.equal(Object.keys(manifest.assets).length, 10);
  for (const asset of Object.values(manifest.assets)) {
    assert.equal(sha(await readFile(join(root, asset.original_path))), asset.original_sha256);
    assert.equal(sha(await readFile(join(root, asset.browser_path))), asset.browser_sha256);
    assert.ok(asset.dimensions.width > 0 && asset.dimensions.height > 0);
  }
});

test('both supplied Laundry originals are unchanged and add no cleaning or inventory requirements', async () => {
  const laundry = rooms.find(room => room.id === 'laundry');
  assert.deepEqual(laundry.references.map(reference => reference.src), [
    '/clean/assets/seton-social/linencloset.jpeg',
    '/clean/assets/seton-social/laundry.jpeg',
  ]);
  assert.deepEqual(laundry.checklist.map(item => item.id), ['laundry-linen', 'laundry-surfaces']);
  const expected = {
    'linencloset.jpeg': '378795984df415fb56edcc7807343d3e5fe84a0d3f11d2a90fb3b5ba9d1e7873',
    'laundry.jpeg': '37b38c9735e6112a22333778be25fc4406c8e8d35ef45e0bd7853c006d568dc5',
  };
  for (const [name, hash] of Object.entries(expected)) {
    const bytes = await readFile(join(root, 'public/clean/assets/seton-social', name));
    assert.equal(sha(bytes), hash);
    assert.deepEqual([...bytes.subarray(0, 2)], [0xff, 0xd8]);
  }
});

test('new header branding, wordmark and favicon remain local runtime assets', async () => {
  assert.match(await source('src/App.tsx'), /src="\/clean\/assets\/royalclean-app-icon\.webp"/);
  assert.match(await source('src/App.tsx'), /<BrandWordmark\s*\/>/);
  assert.match(await source('src/components/BrandWordmark.tsx'), /tenouttaten/);
  assert.match(await source('src/components/BrandWordmark.tsx'), /brand-wordmark-module">Clean/);
  assert.match(await source('src/manager/ManagerWorkspace.tsx'), /src="\/clean\/assets\/royalclean-app-icon\.webp"/);
  assert.match(await source('index.html'), /type="image\/png" href="\/clean\/assets\/icons\/icon-192\.png"/);
});

test('all new bundled photos and logos are in the explicit safe shell asset list', async () => {
  const sw = await source('public/clean/sw.js');
  for (const reference of references) assert.ok(sw.includes("'" + reference.src + "'"));
  for (const name of ['royalclean-app-icon.webp', 'royalclean-wordmark.webp']) assert.ok(sw.includes("'/clean/assets/" + name + "'"));
  const manifest = JSON.parse(await source('public/clean/manifest.webmanifest'));
  assert.equal(manifest.scope, '/clean/');
  assert.equal(manifest.start_url, '/clean/');
  assert.equal(manifest.icons.find(icon => icon.purpose === 'maskable').sizes, '512x512');
});
