import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const temp = await mkdtemp(join(root, 'node_modules/.analyzer-tiles-check-'));
after(() => rm(temp, { recursive: true, force: true }));
const output = join(temp, 'applications.cjs');
await build({ entryPoints: [join(root, 'src/components/CleaningApplications.tsx')], outfile: output, bundle: true, platform: 'node', format: 'cjs', jsx: 'automatic', external: ['react', 'react/jsx-runtime'], mainFields: ['module', 'main'] });
const { CLEANING_SECTIONS, CleaningApplications } = createRequire(import.meta.url)(output);
const source = path => readFile(join(root, path), 'utf8');
const visited = [];
const tree = CleaningApplications({ navigate: path => visited.push(path) });
const [grid, notice] = tree.props.children;
const [existing, analyzer] = grid.props.children;
const tiles = [...existing, analyzer];
const html = renderToStaticMarkup(createElement(CleaningApplications, { navigate: () => { throw Error('Rendering must not navigate'); } }));

// Intentional fail-closed UI preparation, not a fake production authorization test.
test('six application tiles have the exact row-major order and requested Analyzer subtitle', () => {
  assert.equal(tiles.length, 6);
  assert.deepEqual([...html.matchAll(/<strong>([^<]+)<\/strong>/g)].map(match => match[1]), ['Rooms', 'Inventory', 'Report Issue', 'Purchases', 'Before You Leave', 'KDABRA Analyzer']);
  assert.match(html, /<small>Scan &amp; assess concerns\.<\/small>/);
  assert.equal(grid.props['aria-label'], 'Cleaning applications');
});

test('Before You Leave and Analyzer are standard tiles, not full-width exceptions', () => {
  assert.deepEqual(tiles.map(tile => tile.props.className), Array(6).fill('section-tile'));
  assert.equal(grid.props.className, 'section-tiles');
  assert.doesNotMatch(html, /wide-tile|grid-column|style=/);
});

test('all six primary icons use identical 34px Phosphor duotone props and decorative semantics', () => {
  for (const tile of tiles) {
    const icon = tile.props.children[0].props.children;
    assert.equal(icon.props.size, 34);
    assert.equal(icon.props.weight, 'duotone');
    assert.equal(icon.props['aria-hidden'], 'true');
  }
  assert.equal((html.match(/class="tile-icon"/g) ?? []).length, 6);
});

test('the original five routes still go through the injected guarded navigation', () => {
  for (const tile of existing) tile.props.onClick();
  assert.deepEqual(visited, ['/clean/job/rooms', '/clean/job/inventory', '/clean/job/issues', '/clean/job/purchases', '/clean/job/before-you-leave']);
  assert.deepEqual(CLEANING_SECTIONS.map(section => section.path), ['rooms', 'inventory', 'issues', 'purchases', 'before-you-leave']);
});

test('Analyzer has a real disabled attribute, no handler or URL, and an accessible plain-language reason', () => {
  assert.equal(analyzer.props.disabled, true);
  assert.equal(analyzer.props.onClick, undefined);
  assert.equal(analyzer.props.href, undefined);
  assert.equal(analyzer.props.formAction, undefined);
  assert.equal(analyzer.props['aria-describedby'], notice.props.id);
  assert.equal(notice.props.children, 'KDABRA Analyzer is not available in Practice Mode.');
  assert.equal(tiles.filter(tile => tile.props.disabled).length, 1);
  assert.match(html, /disabled="" aria-describedby="analyzer-availability"/);
  assert.doesNotMatch(html, /href=|<iframe|<form/);
});

test('no caller-provided active job or identity can enable this unconnected production feature', () => {
  for (const fakeContext of [{ active: true }, { jobId: 'live-job', cleanerId: 'live-cleaner' }, { authorized: true, practice: false }]) {
    const rendered = CleaningApplications({ navigate: () => {}, ...fakeContext });
    assert.equal(rendered.props.children[0].props.children[1].props.disabled, true);
    assert.equal(rendered.props.children[0].props.children[1].props.onClick, undefined);
  }
});

test('the tile component has no client, fetch, auth, storage, analysis, URL or upload side effect', async () => {
  const component = await source('src/components/CleaningApplications.tsx');
  assert.doesNotMatch(component, /https?:\/\/|fetch\s*\(|createClient|supabase|window\.|localStorage|sessionStorage|postMessage|FormData|invoke\s*\(|useEffect/);
  assert.match(component, /from "@phosphor-icons\/react"/);
});

test('the app uses the grid with its existing save/pending-media/navigation guards', async () => {
  const app = await source('src/App.tsx');
  assert.match(app, /<CleaningApplications navigate=\{navigate\} \/>/);
  assert.match(app, /const sections = CLEANING_SECTIONS;/);
  assert.match(app, /if \(hasPendingMedia\(\)\)/);
  assert.match(app, /if \(!canLeave\(\)\) return;/);
  assert.match(app, /if \(managerGuard\.current && !managerGuard\.current\(\)\) return false;/);
  assert.doesNotMatch(app, /wide-tile|job\/analyzer|royalstr\.ca/);
});

test('the grid keeps two columns at mobile and desktop widths, readable labels and full-contrast disabled content', async () => {
  const css = await source('src/styles.css');
  assert.match(css, /\.section-tiles\s*\{[^}]*grid-template-columns:\s*1fr 1fr;/s);
  assert.doesNotMatch(css, /wide-tile/);
  assert.match(css, /\.section-tile:disabled\s*\{[^}]*opacity:\s*1;[^}]*cursor:\s*not-allowed;/s);
  assert.match(css, /\.section-tile small\s*\{[^}]*font-size:\s*12px;/s);
  assert.match(css, /\.tile-icon\s*\{[^}]*background:\s*var\(--color-cobalt\);[^}]*color:\s*var\(--color-white\);/s);
});
