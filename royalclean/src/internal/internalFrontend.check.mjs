import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const facade = read('./internalClient.ts');
const portal = read('./InternalTestingPortal.tsx');
const report = read('./InternalTestReport.tsx');
const nativeApi = read('../cleaner/nativeCleanerApi.ts');
const workflow = read('../cleaner/NativeCleanerWorkflow.tsx');
const grid = read('../components/CleaningApplications.tsx');

test('internal capability never establishes or changes production authentication', () => {
  assert.match(facade, /getExplicitOpsClient\(\)/);
  assert.match(facade, /inspectOpsClientInputs\(import\.meta\.env\)/);
  assert.doesNotMatch(facade + portal + report, /createClient\(|auth\.(?:setSession|signIn|signOut)|royalclean\.ops\.auth\.v1/);
  assert.match(facade, /operation<\{ user: \{ id: string \} \}>\('auth', \{\}\)/);
  assert.match(facade, /async getSession\(\)[\s\S]*?await getUser\(\)/);
});

test('all facade remote operations go through approved real server HTTP and private storage', () => {
  assert.match(facade, /functions\/v1\/tenouttaten-internal/);
  for (const action of ['query', 'rpc', 'upload', 'download']) assert.ok(facade.includes(`operation('${action}'`) || facade.includes(`>('${action}'`), action);
  assert.match(facade, /transport\.response\('analyzer', \{ body: options\.body \}, session\.token\)/);
  assert.match(facade, /new FunctionsHttpError\(response\)/);
  assert.match(facade, /method: 'PUT'/);
  assert.match(facade, /uploaded\.Key !== `\$\{bucket\}\/\$\{path\}`/);
  assert.match(facade, /data: await response\.blob\(\)/);
  assert.doesNotMatch(facade, /setSession\(/);
});

test('invite fragment stays shareable and capabilities use only their internal namespace', () => {
  assert.match(facade, /tenouttaten\.internal\.v1/);
  assert.match(facade, /window\.location\.hash\.slice\(1\)/);
  assert.match(facade, /\/clean\/try#\$\{linkKey\}/);
  assert.doesNotMatch(facade + portal, /history\.(?:replaceState|pushState)|location\.hash\s*=/);
  assert.match(portal, /persistInternalSession\(linkKeyRef\.current, result\.session\)/);
});

test('original six-application grid and actual production analyzer adapter are reused without clock gate', () => {
  assert.equal((grid.match(/\{ title: "/g) ?? []).length, 5);
  assert.match(grid, /KDABRA Analyzer/);
  assert.match(portal, /CleaningApplications[\s\S]*?analyzerAvailable: true, onAnalyzer: openAnalyzer, onSection: openSection/);
  assert.match(portal, /createProductionAnalyzerClient\(\{ client: sdk, jobId: result\.session\.job_id, cleanerId: result\.session\.cleaner_id \}\)/);
  assert.match(portal, /<AnalyzerPreview[\s\S]*?apiClient=\{runtime\.analyzer\}/);
  assert.doesNotMatch(portal, /getLocalAnalyzerClient|SandboxAnalyzerPreview|PracticeProvider|createMemory/);
});

test('only the optional internal finish branch skips foreground GPS', () => {
  assert.match(workflow, /internalTesting = false/);
  assert.match(workflow, /internalTesting \? null : await requestFreshLocation\(\)/);
  assert.match(nativeApi, /internalTesting = false/);
  assert.match(nativeApi, /internalTesting \? null : validateFreshLocation\(location!\)/);
  assert.match(nativeApi, /if \(!internalTesting\) \{ const again = validateFreshLocation/);
  assert.match(nativeApi, /p_lat: valid\?\.ok \? valid\.value\.latitude : null/);
  assert.match(workflow, /internalTesting \? 'INTERNAL TESTING · THE SETON SOCIAL' : 'SELECTED CLEANING JOB'/);
});

test('SMS is explicit, fixed, consented and uncertain outcomes are never automatically retried', () => {
  assert.match(facade, /TenOuttaTen internal test\. This is a test message\./);
  assert.match(portal, /transport\.request\('sms', \{ to, consent: true \}, runtime\.session\.token\)/);
  assert.match(portal, /onClick=\{\(\) => void sendSms\(\)\}/);
  assert.match(portal, /status === 'sending' \? \{ \.\.\.stored, status: 'uncertain'/);
  assert.match(portal, /sms && sms\.status !== 'refused'/);
  assert.doesNotMatch(portal, /\.setSession/);
});

test('limited test QC reuses native manager components while retaining capability scope and all child guards', () => {
  const adapter = read('./internalManagerAdapter.ts');
  assert.match(adapter, /expected_updated_at: job\.updated_at/);
  assert.match(adapter, /decision: input.status === 'approved' \? 'approve' : 'corrections'/);
  assert.match(adapter, /'manager_snapshot', \{\}, session.token/);
  assert.match(portal, /<ManagerWorkspace/);
  assert.match(portal, /<ManagerCleanDetail/);
  assert.doesNotMatch(portal, /InternalTestReport|OpsManagerPortal|role:\s*['"]admin/);
  assert.match(portal, /hasUnsavedChanges: probe/);
  assert.match(portal, /workflowGuard, analyzerGuard, managerGuard, detailGuard/);
});

test('legacy invitation portal has no rejected administrator launcher or test-share entry branch', () => {
  assert.doesNotMatch(portal, /adminTestLaunchClient|admin_open_job|launchAdminTestJob|readAdminTestJobId|readSharedTestSession|resumeSharedTestJob|cleanerTestShareUrl|copyCleanerTestLink|Copy cleaner test link/);
  assert.doesNotMatch(portal, /adminMode|shareMode|scopedJobMode|#test|URLSearchParams|window\.location\.search/);
  assert.match(portal, /const invite = readInternalInvite\(\); linkKeyRef\.current = invite\.linkKey/);
  assert.match(portal, /bootPromise\.current \?\?= bootstrapInternal\(transport, invite\.linkKey, invite\.session\)/);
  assert.match(portal, /internalShareUrl\(linkKeyRef\.current\)/);
});

test('normal manager renders native cleaning-job entry, not Open as cleaner or a special launcher', () => {
  const manager = read('../manager/OpsManagerPortal.tsx');
  const detail = read('../manager/ManagerCleanDetail.tsx');
  const workspace = read('../manager/ManagerWorkspace.tsx');
  assert.doesNotMatch(manager + detail + workspace, /Open as cleaner|adminTestLaunchClient|admin_open_job|launchAdminTestJob|InternalTestingPortal|\/clean\/try|Copy cleaner test link/);
  assert.match(detail, /navigate\(`\/clean\/ops\/work\/\$\{encodeURIComponent\(job\.id\)\}`\)/);
  assert.match(detail, />Open cleaning job<\/button>/);
});

test('normal authenticated admin-as-self work still uses OpsCleanerPortal and the actual actor', () => {
  const manager = read('../manager/OpsManagerPortal.tsx');
  const cleaner = read('../cleaner/OpsCleanerPortal.tsx');
  assert.match(manager, /const selectedJobId = administratorWorkJobId\(path\)/);
  assert.match(manager, /if \(identity && adapter && path\.startsWith\(`\$\{PORTAL\}\/work\/`\)\)/);
  assert.match(manager, /<OpsCleanerPortal[^>]*administrator selectedJobId=\{selectedJobId\}/);
  assert.match(manager, /readOpsManagerIdentity\(api\)/);
  assert.match(cleaner, /jobId = current\.job\.id, cleanerId = current\.identity\.id/);
  assert.match(cleaner, /cleanerId=\{current\.identity\.id\}/);
  assert.doesNotMatch(cleaner, /adminTestLaunchClient|admin_open_job|InternalTestingPortal|internalTesting[ =]|#test/);
});
