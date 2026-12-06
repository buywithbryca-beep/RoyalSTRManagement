import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ScanIcon, TestTubeIcon } from '@phosphor-icons/react';
import ts from 'typescript';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const temp = await mkdtemp(join(root, 'node_modules/.profile-navigation-check-'));
after(() => rm(temp, { recursive: true, force: true }));
const output = join(temp, 'profile-navigation.cjs');
await build({ entryPoints: [join(root, 'src/components/ProfileNavigation.tsx')], outfile: output, bundle: true, platform: 'node', format: 'cjs', jsx: 'automatic', external: ['react', 'react/jsx-runtime'], mainFields: ['module', 'main'], loader: { '.css': 'empty' } });
const { ProfileNavigation, PROFILE_NAVIGATION } = createRequire(import.meta.url)(output);
const props = { navigate() {}, openPracticeManagement() {} };
const html = renderToStaticMarkup(createElement(ProfileNavigation, props));
const entries = PROFILE_NAVIGATION.flatMap(group => group.entries);
function buttons(node) {
  if (!node || typeof node !== 'object') return [];
  return (node.type === 'button' ? [node] : []).concat([node.props?.children].flat(Infinity).flatMap(buttons));
}

test('live workspaces lead, with legacy Practice explicitly secondary in the same compact native cards', () => {
  assert.equal(entries.length, 7);
  assert.equal((html.match(/<button /g) || []).length, 7);
  assert.ok(html.includes('aria-label="Workspaces"'));
  assert.ok(html.includes('aria-label="Legacy Practice · optional"'));
  assert.ok(html.includes('aria-label="Analyzer testing"'));
  assert.deepEqual(PROFILE_NAVIGATION[0].entries.map(entry => entry.path), ['/clean/worker', '/clean/ops']);
  assert.deepEqual(PROFILE_NAVIGATION[1].entries.map(entry => entry.path), ['/clean/practice', '/clean/manager', '/clean/management']);
  assert.equal((html.match(/type="button"/g) || []).length, 7);
  assert.ok(!html.includes('primary-button') && !html.includes('secondary-button'));
});

test('the primary Manager Dashboard opens shared production records rather than device practice', () => {
  const live = entries.find(entry => entry.accessibleLabel === 'Open manager dashboard');
  assert.equal(live.path, '/clean/ops');
  assert.equal(live.detail, 'Shared live cleaning records');
  const practice = entries.find(entry => entry.path === '/clean/manager');
  assert.match(practice.label, /Practice/);
});

for (const entry of entries) {
  test(entry.accessibleLabel + ' retains its exact existing action', () => {
    const visited = [];
    let practiceCount = 0;
    const tree = ProfileNavigation({ navigate: path => visited.push(path), openPracticeManagement: () => { practiceCount++; visited.push('/clean/management'); } });
    const button = buttons(tree).find(node => node.props['aria-label'] === entry.accessibleLabel);
    assert.ok(button);
    button.props.onClick();
    assert.deepEqual(visited, [entry.path]);
    assert.equal(practiceCount, entry.path === '/clean/management' ? 1 : 0);
    assert.ok(html.includes(entry.detail));
  });
}

test('Analyzer sandbox uses scan corners and Practice uses a test tube, not sparkles', async () => {
  assert.ok(html.includes(renderToStaticMarkup(createElement(ScanIcon, { size: 25, weight: 'duotone', 'aria-hidden': 'true' }))));
  assert.ok(html.includes(renderToStaticMarkup(createElement(TestTubeIcon, { size: 25, weight: 'duotone', 'aria-hidden': 'true' }))));
  const app = await readFile(join(root, 'src/App.tsx'), 'utf8');
  assert.ok(!app.includes('SparkleIcon'));
  assert.match(app, /<ProfileNavigation\s+navigate=\{navigate\}/);
  assert.match(app, /openPracticeManagement=\{\(\) => \{\s+setManager\(true\);\s+navigate\("\/clean\/management"\);/);
});

test('new component has no persistence, auth, provider or production activation logic', async () => {
  const component = await readFile(join(root, 'src/components/ProfileNavigation.tsx'), 'utf8');
  assert.doesNotMatch(component, /localStorage|sessionStorage|indexedDB|supabase|fetch\(|createClient|useEffect/);
  const tile = await readFile(join(root, 'src/components/CleaningApplications.tsx'), 'utf8');
  assert.match(tile, /disabled=\{!production\?\.analyzerAvailable\}/);
  assert.match(tile, /onClick=\{production\?\.analyzerAvailable \? production\.onAnalyzer : undefined\}/);
  assert.match(tile, /KDABRA Analyzer is not available in Practice Mode/);
});

test('card layout wraps mobile labels and retains keyboard focus and reduced motion', async () => {
  const css = await readFile(join(root, 'src/components/ProfileNavigation.css'), 'utf8');
  assert.match(css, /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(css, /max-width: 760px/);
  assert.match(css, /min-height: 100px/);
  assert.match(css, /@media \(max-width: 600px\)/);
  assert.match(css, /overflow-wrap: anywhere/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.doesNotMatch(css, /(^|\n)(\.primary-button|\.secondary-button|button|body)\s*\{/);
});

test('actual App route conditions send ordinary entry to the existing live cleaner, never private try or Practice', async () => {
  const app = await readFile(join(root, 'src/App.tsx'), 'utf8');
  const parsed = ts.createSourceFile('App.tsx', app, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX);
  const conditions = new Map();
  function visit(node) {
    if (ts.isIfStatement(node)) {
      for (const component of ['OpsCleanerPortal', 'OpsManagerPortal', 'InternalTestingPortal', 'ManagerWorkspace']) {
        if (node.thenStatement.getText(parsed).includes(`<${component}`)) conditions.set(component, node.expression.getText(parsed));
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(parsed);
  const matches = (component, path) => new Function('path', `return (${conditions.get(component)});`)(path);
  for (const path of ['/', '/clean', '/clean/worker']) assert.equal(matches('OpsCleanerPortal', path), true, path);
  for (const path of ['/clean/profile', '/clean/practice', '/clean/job', '/clean/try', '/clean/ops']) assert.equal(matches('OpsCleanerPortal', path), false, path);
  for (const path of ['/clean/ops', '/clean/ops/calendar', '/clean/ops/jobs/real-id']) assert.equal(matches('OpsManagerPortal', path), true, path);
  for (const path of ['/', '/clean', '/clean/worker', '/clean/practice', '/clean/try/other']) assert.equal(matches('InternalTestingPortal', path), false, path);
  assert.equal(matches('InternalTestingPortal', '/clean/try'), true);
  assert.equal(matches('ManagerWorkspace', '/clean/manager'), true);
  assert.equal(matches('ManagerWorkspace', '/clean/ops'), false);
  assert.match(app, /const isToday = path === "\/clean\/practice"/);
  assert.match(app, /label: "Today", path: "\/clean\/practice"/);
  assert.match(app, /const navigationTabs = isProfile \? productionTabs : tabs/);
});

test('live entry preserves pending originals/navigation guards and does not reconcile the local Practice clean', async () => {
  const app = await readFile(join(root, 'src/App.tsx'), 'utf8');
  const reload = app.slice(app.indexOf('const reloadMedia = () =>'), app.indexOf('reloadMedia();'));
  assert.ok(reload.indexOf('if (!isPracticeWorkspace) return;') < reload.indexOf('listPracticeMedia(job.id)'));
  assert.ok(reload.indexOf('if (!isPracticeWorkspace) return;') < reload.indexOf('practiceTurnover.reconcileMedia'));
  const canLeave = app.slice(app.indexOf('const canLeave = () =>'), app.indexOf('const navigate = (next: string)'));
  assert.match(canLeave, /managerGuard.current && !managerGuard.current\(\)/);
  assert.match(canLeave, /if \(busy.current\)/);
  assert.match(canLeave, /if \(hasPendingMedia\(\)\)/);
  assert.match(canLeave, /if \(!blocked.current\) return true/);
  assert.doesNotMatch(app, /localStorage\.clear|indexedDB\.deleteDatabase|sessionStorage\.clear/);
  const profile = app.slice(app.indexOf('{path === "/clean/profile" && ('), app.indexOf('{!isToday &&'));
  assert.doesNotMatch(profile, /Maya Bennett|Fictional practice cleaner|Isolated Practice Mode/);
  assert.match(profile, /Cleaning operations/);
  assert.match(profile, /Live cleaning operations/);
});

test('existing manager sign-in truthfully describes live operations without owner-test-only claims or public admin access', async () => {
  const portal = await readFile(join(root, 'src/manager/OpsManagerPortal.tsx'), 'utf8');
  assert.match(portal, /Live cleaning operations\. Active administrators/);
  assert.match(portal, /Confirmed operations write live RoyalSTR records/);
  assert.doesNotMatch(portal, /identifiable owner test jobs|Confirmed test operations/);
  assert.match(portal, /readOpsManagerIdentity\(api\)/);
  assert.match(portal, /api\.auth\.signInWithPassword/);
  assert.match(portal, /createOpsManagerGateway\(api, \{ onAuthFailure: clearPrivateAccess \}\)/);
});
