import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const temp = await mkdtemp(join(root, 'node_modules/.profile-navigation-check-'));
after(() => rm(temp, { recursive: true, force: true }));
const output = join(temp, 'profile-navigation.cjs');
await build({ entryPoints:[join(root,'src/components/ProfileNavigation.tsx')], outfile:output, bundle:true, platform:'node', format:'cjs', jsx:'automatic', external:['react','react/jsx-runtime'], mainFields:['module','main'], loader:{'.css':'empty'} });
const { ProfileNavigation, PROFILE_NAVIGATION } = createRequire(import.meta.url)(output);
const html = renderToStaticMarkup(createElement(ProfileNavigation,{navigate(){},openPracticeManagement(){}}));
const entries = PROFILE_NAVIGATION.flatMap(group => group.entries);
function buttons(node) {
  if (!node || typeof node !== 'object') return [];
  return (node.type === 'button' ? [node] : []).concat([node.props?.children].flat(Infinity).flatMap(buttons));
}
test('normal entry offers exactly live Cleaner and Manager, never testing or login cards', () => {
  assert.equal(entries.length,2);
  assert.deepEqual(entries.map(entry=>entry.label),['Cleaner','Manager']);
  assert.deepEqual(entries.map(entry=>entry.path),['/clean/worker','/clean/ops']);
  assert.equal((html.match(/<button /g)||[]).length,2);
  assert.doesNotMatch(html,/Practice|testing|sandbox|sign in|Restart/i);
});
for (const entry of entries) test(entry.label+' opens its live route directly',()=>{
  const visited=[];
  const tree=ProfileNavigation({navigate:path=>visited.push(path),openPracticeManagement(){throw Error('No practice entry');}});
  buttons(tree).find(node=>node.props['aria-label']===entry.accessibleLabel).props.onClick();
  assert.deepEqual(visited,[entry.path]);
});
test('normal root and Profile display the workspace chooser without credentials',async()=>{
  const app=await readFile(join(root,'src/App.tsx'),'utf8');
  assert.match(app,/path === "\/" \|\| path === "\/clean" \|\| path === "\/clean\/profile"/);
  assert.match(app,/title="Choose your workspace"/);
  assert.match(app,/if \(path === "\/clean\/worker"\)/);
  assert.match(app,/<OpenTestingAccess><OpsCleanerPortal/);
  assert.match(app,/<OpenTestingAccess><OpsManagerPortal/);
});
test('the manager has Cleaner navigation and no testing banner or restart control',async()=>{
  const source=await readFile(join(root,'src/manager/OpsManagerPortal.tsx'),'utf8');
  assert.match(source,/<span>Manager<\/span>/);
  assert.match(source,/navigate\("\/clean\/worker"\)/);
  assert.doesNotMatch(source,/Open testing|Restart testing session/);
});
test('Cleaner lists real jobs and never forces the live administrator back to Manager',async()=>{
  const source=await readFile(join(root,'src/cleaner/OpsCleanerPortal.tsx'),'utf8');
  assert.match(source,/Choose a clean/);
  assert.match(source,/current\.choices\.map/);
  assert.match(source,/setLocalSelectedJobId\(jobId\)/);
  assert.match(source,/verifyAdministrator\(api, uid\)/);
  assert.doesNotMatch(source,/if \(navigate\) \{ navigate\("\/clean\/ops"\)/);
  assert.doesNotMatch(source,/signInWithPassword|type="password"|Open testing|Restart testing session/);
});
test('existing compact responsive styling and pending-media navigation are retained',async()=>{
  const css=await readFile(join(root,'src/components/ProfileNavigation.css'),'utf8');
  assert.match(css,/grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(css,/:focus-visible/);
  assert.match(css,/prefers-reduced-motion: reduce/);
  const app=await readFile(join(root,'src/App.tsx'),'utf8');
  assert.match(app,/managerGuard.current && !managerGuard.current\(\)/);
  assert.match(app,/if \(hasPendingMedia\(\)\)/);
  assert.doesNotMatch(app,/localStorage\.clear|indexedDB\.deleteDatabase/);
});
