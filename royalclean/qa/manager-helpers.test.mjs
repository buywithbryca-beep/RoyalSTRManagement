import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const temp = await mkdtemp(join(tmpdir(), 'royalclean-manager-helpers-'));
after(() => rm(temp, { recursive: true, force: true }));
execFileSync(join(root, 'node_modules/.bin/tsc'), ['--target','ES2022','--module','ES2022','--moduleResolution','bundler','--strict','--skipLibCheck','--rootDir',join(root,'src'),'--outDir',temp,join(root,'src/manager/helpers.ts')], { cwd: root, stdio: 'pipe' });
const source = await readFile(join(temp, 'manager/helpers.js'), 'utf8');
await writeFile(join(temp, 'helpers.mjs'), source);
const h = await import(pathToFileURL(join(temp, 'helpers.mjs')));
const base = { id:'practice-willow', propertyId:'willow', cleanerId:'maya', scheduledStartAt:'2026-12-05T18:00:00.000Z', cancelled:false, attendance:null, submission:null, review:null };
const snapshot = (jobs) => ({ jobs, properties:[{id:'willow',timeZone:'America/Edmonton'}] });
const filter = (overrides = {}) => ({cleanerId:'',propertyId:'',from:'',to:'',status:'',...overrides});

test('zero duration is recorded, not unknown', () => assert.equal(h.formatManagerDuration(0),'00:00:00'));
test('unknown duration stays unknown', () => assert.equal(h.formatManagerDuration(null),'Not recorded'));
test('invalid negative duration is not displayed', () => assert.equal(h.formatManagerDuration(-1),'Not recorded'));
test('nonfinite duration is not displayed', () => assert.equal(h.formatManagerDuration(Infinity),'Not recorded'));
test('duration includes complete seconds without submission delay', () => assert.equal(h.formatManagerDuration(3662),'01:01:02'));
test('unknown cleaning fee is not illustrative estimated earnings', () => assert.equal(h.formatManagerMoney(null,'CAD'),'Not connected'));
test('exact CAD minor units are formatted correctly', () => assert.match(h.formatManagerMoney(1234,'CAD'),/12\.34/));
test('zero-decimal currency uses currency precision', () => assert.match(h.formatManagerMoney(1234,'JPY'),/1,234/));
test('invalid amount is flagged', () => assert.equal(h.formatManagerMoney(1.1,'CAD'),'Invalid recorded amount'));
test('bad currency is not silently changed to CAD', () => assert.equal(h.formatManagerMoney(1,'INVALID'),'Unknown currency'));
test('property date uses its local day, not UTC day', () => assert.equal(h.managerDateKey('2026-12-06T02:00:00.000Z','America/Edmonton'),'2026-12-05'));
test('unknown timestamp is not replaced with current time', () => assert.equal(h.formatManagerTime(null,'America/Edmonton'),'Not recorded'));
test('invalid timestamp is visible', () => assert.equal(h.formatManagerTime('bad','UTC'),'Invalid recorded time'));
test('invalid timezone gets explicitly labelled UTC fallback', () => assert.match(h.formatManagerTime('2026-12-05T18:00:00.000Z','Bad/Zone'),/UTC fallback/));
test('historical winter time conversion is property local', () => assert.equal(h.managerLocalInputToIso('2025-12-05T11:00','America/Edmonton'),'2025-12-05T18:00:00.000Z'));
test('calendar summer conversion accounts for DST', () => assert.equal(h.managerLocalInputToIso('2026-07-05T11:00','America/Edmonton'),'2026-07-05T17:00:00.000Z'));
test('nonexistent DST time is rejected', () => assert.throws(() => h.managerLocalInputToIso('2026-03-08T02:30','America/Edmonton'),/does not exist/));
test('historical ambiguous DST time is rejected', () => assert.throws(() => h.managerLocalInputToIso('2025-11-02T01:30','America/Edmonton'),/occurs twice/));
test('nonexistent calendar date is rejected', () => assert.throws(() => h.managerLocalInputToIso('2026-02-30T11:00','UTC'),/does not exist/));
test('invalid local time hour is rejected', () => assert.throws(() => h.managerLocalInputToIso('2026-12-05T25:00','UTC'),/valid date/));
test('unknown timezone is rejected for scheduling', () => assert.throws(() => h.managerLocalInputToIso('2026-12-05T11:00','Bad/Zone')));
test('scheduled work never implies submission', () => assert.equal(h.managerWorkStatus(base),'Scheduled'));
test('clock out without submission stays distinct', () => assert.equal(h.managerWorkStatus({...base,attendance:{endedAt:'2026-12-05T19:00:00.000Z'}}),'Clocked out, submission pending'));
test('cancelled record is explicitly cancelled', () => assert.equal(h.managerWorkStatus({...base,cancelled:true}),'Cancelled'));
test('local completion is never described as OPS approval', () => assert.equal(h.managerWorkStatus({...base,submission:{id:'s'}}),'Completed locally'));
test('lateness is provisional when scheduled assigned but not arrived', () => assert.equal(h.isManagerLate(base,Date.parse(base.scheduledStartAt)+1),true));
test('arrival clears provisional lateness', () => assert.equal(h.isManagerLate({...base,attendance:{startedAt:base.scheduledStartAt}},Date.parse(base.scheduledStartAt)+1),false));
test('cancelled assignment never counts as late', () => assert.equal(h.isManagerLate({...base,cancelled:true},Date.parse(base.scheduledStartAt)+1),false));
test('unassigned appointment is not a late cleaner', () => assert.equal(h.isManagerLate({...base,cleanerId:null},Date.parse(base.scheduledStartAt)+1),false));
test('combined property/cleaner/status filters use intersection', () => {
 const jobs=[{...base,submission:{firstSubmittedAt:'2026-12-06T02:00:00.000Z'},review:{status:'approved'}},{...base,id:'other',cleanerId:'alex',submission:{firstSubmittedAt:'2026-12-06T02:00:00.000Z'},review:{status:'approved'}}];
 assert.deepEqual(h.filterManagerJobs(snapshot(jobs),filter({cleanerId:'maya',propertyId:'willow',status:'approved',from:'2026-12-05',to:'2026-12-05'})).map(x=>x.id),['practice-willow']);
});
test('completion date is first saved submission, not schedule date', () => {
 const job={...base,scheduledStartAt:'2026-12-01T18:00:00.000Z',submission:{firstSubmittedAt:'2026-12-06T02:00:00.000Z'}};
 assert.equal(h.filterManagerJobs(snapshot([job]),filter({from:'2026-12-05',to:'2026-12-05'})).length,1);
 assert.equal(h.filterManagerJobs(snapshot([job]),filter({from:'2026-12-05',to:'2026-12-05'}),'schedule').length,0);
});
test('schedule filtering uses schedule rather than completion', () => assert.equal(h.filterManagerJobs(snapshot([base]),filter({from:'2026-12-05',to:'2026-12-05'}),'schedule').length,1));
test('unsubmitted work has no completion date', () => assert.equal(h.filterManagerJobs(snapshot([base]),filter({from:'2026-12-05'})).length,0));
test('needs review does not include changes requested', () => {
 const jobs=[{...base,submission:{firstSubmittedAt:'2026-12-05T18:00:00.000Z'},review:{status:'pending'}},{...base,id:'correction',submission:{firstSubmittedAt:'2026-12-05T18:00:00.000Z'},review:{status:'changes_requested'}}];
 assert.deepEqual(h.filterManagerJobs(snapshot(jobs),filter({status:'pending'})).map(x=>x.id),['practice-willow']);
});
test('history ordering has deterministic job ID tie breaker', () => {
 const jobs=['z','a'].map(id=>({...base,id,submission:{firstSubmittedAt:'2026-12-05T18:00:00.000Z'}}));
 assert.deepEqual(h.filterManagerJobs(snapshot(jobs),filter()).map(x=>x.id),['a','z']);
});

// Native OPS state is authoritative; practice expectations above remain unchanged.
const nativeJob = (status = 'scheduled', overrides = {}) => ({
  ...base, readiness: 'unknown',
  native: { status, offerStatus: null, arrivalConfirmedAt: null, checkinVerification: 'not_checked', checkoutVerification: 'not_checked', isTest: false, lateGraceMinutes: 10, paidAt: null, submissionHistoryAvailable: false, evidenceIsImmutableOriginal: false, ...overrides },
});
test('native status wins over current submission and practice review state', () => {
  const labels = { unassigned:'Unassigned', scheduled:'Scheduled', in_progress:'In progress', awaiting_qc:'Awaiting QC', corrections_required:'Corrections required', approved:'Approved', not_guest_ready:'Not guest ready', cancelled:'Cancelled' };
  for (const [status, label] of Object.entries(labels)) assert.equal(h.managerWorkStatus({ ...nativeJob(status), submission:{id:'current'}, review:{status:'approved'} }), label);
});
test('unknown native status remains visible, never completed locally', () => assert.equal(h.managerWorkStatus({ ...nativeJob('new_native_state'), submission:{id:'current'} }), 'OPS status: new_native_state'));
test('native late classification requires known grace', () => assert.equal(h.isManagerLate(nativeJob('scheduled', {lateGraceMinutes:null}), Date.parse(base.scheduledStartAt)+3600000), false));
test('native lateness starts strictly after scheduled plus grace', () => {
  const job = nativeJob();
  assert.equal(h.isManagerLate(job, Date.parse(base.scheduledStartAt)+600000), false);
  assert.equal(h.isManagerLate(job, Date.parse(base.scheduledStartAt)+600001), true);
});
test('native zero grace is a real recorded policy', () => assert.equal(h.isManagerLate(nativeJob('scheduled', {lateGraceMinutes:0}), Date.parse(base.scheduledStartAt)+1), true));
test('native test work is excluded from late counts', () => assert.equal(h.isManagerLate(nativeJob('scheduled', {isTest:true}), Date.parse(base.scheduledStartAt)+3600000), false));
test('native lateness applies only to scheduled status', () => {
  for (const status of ['unassigned','in_progress','awaiting_qc','corrections_required','approved','not_guest_ready','cancelled']) assert.equal(h.isManagerLate(nativeJob(status), Date.parse(base.scheduledStartAt)+3600000), false);
});
test('arrival intent is not check-in and does not clear native late status', () => assert.equal(h.isManagerLate(nativeJob('scheduled', {arrivalConfirmedAt:base.scheduledStartAt}), Date.parse(base.scheduledStartAt)+600001), true));
test('invalid native grace cannot imply a late cleaner', () => {
  for (const lateGraceMinutes of [-1, Infinity, NaN, undefined]) assert.equal(h.isManagerLate(nativeJob('scheduled', {lateGraceMinutes}), Date.parse(base.scheduledStartAt)+3600000), false);
});
test('manual OPS approval is explicitly not GPS verification', () => assert.match(h.managerVerificationLabel('manual_approved'), /Manually approved.*not GPS verification/));
test('manual pending and rejected verification remain distinct', () => {
  assert.match(h.managerVerificationLabel('manual_pending'), /pending review/);
  assert.match(h.managerVerificationLabel('manual_rejected'), /rejected/);
});
test('test verification bypass never proves physical attendance', () => assert.match(h.managerAttendanceLabel(nativeJob('in_progress', {isTest:true,checkinVerification:'verified'})), /Test work.*not physical attendance proof.*Verified by OPS/));
test('native attendance exposes separate check in and checkout verification', () => assert.match(h.managerAttendanceLabel(nativeJob('awaiting_qc', {checkinVerification:'verified',checkoutVerification:'failed'})), /Check in: Verified by OPS.*Check out: Verification failed/));
test('native readiness remains declared by the cleaner, not certified by a manager', () => assert.match(h.managerReadinessLabel({...nativeJob('approved'),readiness:'guest_ready'}), /Guest ready.*declared by the cleaner, not certified by a manager/));
test('unrecorded native readiness stays unknown, not ready', () => assert.match(h.managerReadinessLabel(nativeJob()), /^Not recorded/));
test('native pending filter follows awaiting_qc even without a submitted timestamp', () => {
  const jobs = [nativeJob('awaiting_qc'), {...nativeJob('corrections_required'),id:'correction',submission:{firstSubmittedAt:base.scheduledStartAt},review:{status:'pending'}}];
  assert.deepEqual(h.filterManagerJobs(snapshot(jobs),filter({status:'pending'})).map(x=>x.id), ['practice-willow']);
});
test('native correction filter does not require an immutable submission row', () => assert.equal(h.filterManagerJobs(snapshot([nativeJob('corrections_required')]),filter({status:'changes_requested'})).length,1));
test('native incomplete departure awaiting_qc stays pending, not approved', () => {
  const job = {...nativeJob('awaiting_qc'),readiness:'not_guest_ready',submission:{firstSubmittedAt:base.scheduledStartAt},attendance:{endedAt:base.scheduledStartAt},review:{status:'approved'}};
  assert.equal(h.filterManagerJobs(snapshot([job]),filter({status:'pending'})).length,1);
  assert.equal(h.filterManagerJobs(snapshot([job]),filter({status:'approved'})).length,0);
});
test('native active status is not hidden by retained current submission', () => assert.equal(h.filterManagerJobs(snapshot([{...nativeJob('in_progress'),submission:{firstSubmittedAt:base.scheduledStartAt}}]),filter({status:'active'})).length,1));
test('native scheduled and unassigned status filters are distinct', () => {
  assert.equal(h.managerStatusMatches(nativeJob('unassigned'),'scheduled'),false);
  assert.equal(h.managerStatusMatches(nativeJob('unassigned'),'unassigned'),true);
});
test('native report date uses current submitted timestamp, never scheduled date', () => {
  const job = {...nativeJob('corrections_required'),submission:{firstSubmittedAt:'2026-12-07T18:00:00.000Z'}};
  assert.equal(h.filterManagerJobs(snapshot([job]),filter({from:'2026-12-07',to:'2026-12-07'})).length,1);
  assert.equal(h.filterManagerJobs(snapshot([job]),filter({from:'2026-12-05',to:'2026-12-05'})).length,0);
});

test('existing manager live sections render shared native records without legacy property-management detours', async () => {
  const [{ build }, React, { renderToStaticMarkup }, { createRequire }] = await Promise.all([
    import('esbuild'), import('react'), import('react-dom/server'), import('node:module'),
  ]);
  const require = createRequire(import.meta.url);
  // Icons are irrelevant to source labels; avoid their Node-only CJS packaging issue.
  const icons = new Proxy({}, { get: () => () => React.createElement('svg', { 'aria-hidden':true }) });
  async function compile(name, extra = '') {
    const path = join(root, 'src/manager', name);
    const result = await build({ stdin:{ contents:await readFile(path,'utf8')+extra, resolveDir:join(root,'src/manager'), sourcefile:path, loader:'tsx' }, bundle:true, write:false, platform:'node', format:'cjs', packages:'external', loader:{'.css':'empty'}, jsx:'automatic', logLevel:'silent' });
    const module = {exports:{}};
    new Function('require','module','exports',result.outputFiles[0].text)((id) => id === '@phosphor-icons/react' ? icons : require(id), module, module.exports);
    return module.exports;
  }
  const views = await compile('ManagerWorkspace.tsx', '\nexport { HomeView, CalendarView, CleanerView, HomesView, PropertyConfiguration, QualityView, ReportsView };\n');
  const { ManagerCleanDetail } = await compile('ManagerCleanDetail.tsx');
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { value:{onLine:true}, configurable:true });
  try {
    const room = { id:'section', name:'Kitchen', instructions:'Recorded instructions', status:'done', notes:'', checks:[], references:[{src:'https://invalid.example/reference.mp4',caption:'Recorded reference',alt:'Current OPS reference video'}], photoIds:[] };
    const property = { id:'home',name:'Server property',address:'Recorded address',image:'https://invalid.example/property.webp',imageAlt:'Current OPS property hero',timeZone:'UTC',rooms:[room],inventory:[],finalChecks:[],configurationAvailable:true,opsConfiguration:true,heroMedia:null };
    const job = { ...nativeJob('corrections_required', {checkinVerification:'manual_approved',checkoutVerification:'failed'}), id:'job',propertyId:'home',cleanerId:'person',scheduledEndAt:'2026-12-05T20:00:00Z',guestArrivalAt:null,source:'hospitable',reservationLabel:null,revision:'current',note:'',attendance:{startedAt:base.scheduledStartAt,endedAt:'2026-12-05T19:00:00Z',durationSeconds:3600,verified:false},submission:{id:'job',firstSubmittedAt:'2026-12-05T19:01:00Z',revision:null,localOnly:false},review:{status:'changes_requested',note:'',at:null,localOnly:false},reviewHistory:[],readiness:'not_guest_ready',progress:{completed:1,total:1},evidenceCount:0,rooms:[room],inventory:[],issues:[],purchases:[{id:'purchase',description:'Recorded supply run',quantity:null,actualQuantity:null,amountMinor:1000,currency:'CAD',note:'',createdAt:'2026-12-05T19:00:00Z',photoIds:[],nativeStatus:'submitted',paidAt:null}],finalChecks:[],feeMinor:null,currency:'CAD',paymentStatus:'unpaid',canReview:false,canEditSchedule:false };
    const data = { mode:'ops',connected:true,fetchedAt:'2026-12-05T20:00:00Z',revision:'read',cleaners:[{id:'person',name:'Server cleaner',initials:'SC',active:true,note:'OPS cleaner',isTest:false}],properties:[property],jobs:[job],notifications:[{id:'notice',jobId:null,kind:'message',at:'2026-12-05T20:00:00Z',message:'Caller message',delivery:'recorded'}],warnings:[],journal:[{at:'2026-12-05T20:00:00Z',kind:'sync',title:'Caller sync',body:'Recorded journal',link:'/journal'}],reservations:[{id:'reservation',propertyId:'home',externalSource:'hospitable',externalId:'external',checkinDate:'2026-12-04',checkoutDate:'2026-12-05',active:true,jobId:'job'}],capabilities:{assignments:'unsupported',manualJobs:'unsupported',qc:'unsupported',hospitable:true,notifications:true,sharedHistory:true,googleSheets:false,fees:true} };
    const noop = () => {};
    const adapter = {hasPendingReview:()=>false};
    const common = {snapshot:data,now:Date.parse('2026-12-05T20:00:00Z'),navigate:noop,filters:filter(),setFilters:noop,adapter,mutate:noop,busy:false,stale:false,day:'2026-12-05',setDay:noop,month:'2026-12',setMonth:noop,registerNavigationGuard:noop,search:'',setSearch:noop,rosterStatus:'',setRosterStatus:noop};
    const render = (Component, props) => renderToStaticMarkup(React.createElement(Component, props));
    const initial = render(views.ManagerWorkspace,{...common,path:'/clean/manager',sourceMode:'ops',renderDetail:noop,onExit:noop});
    assert.match(initial,/Loading your records/);
    assert.doesNotMatch(initial,/Loading OPS records|authenticated admin session/);
    assert.doesNotMatch(initial,/Loading practice records|Local manager preview|OPERATIONS · PRACTICE/);
    assert.match(render(views.ManagerWorkspace,{...common,path:'/clean/manager',renderDetail:noop,onExit:noop}),/Loading practice records/);
    const returned = render(views.ManagerWorkspace,{...common,path:'/clean/manager',sourceMode:'ops',adapter:{...adapter,getCachedSnapshot:()=>data},renderDetail:noop,onExit:noop});
    assert.match(returned,/The day, at a glance/);
    assert.doesNotMatch(returned,/Loading your records|authenticated admin session/);
    const home = render(views.HomeView,common);
    assert.match(home,/Caller journal/); assert.match(home,/recorded only/); assert.doesNotMatch(home,/\/jobs\/null|\/jobs\/undefined/);
    const calendar = render(views.CalendarView,common);
    assert.match(calendar,/OPS controls unavailable with this adapter/); assert.match(calendar,/Save plus native offer is not atomic/); assert.match(calendar,/Paired turnover job/); assert.match(calendar,/https:\/\/royalstr-ops.netlify.app\/admin\/calendar/);
    assert.doesNotMatch(calendar,/Manual practice clean|Edit practice schedule|practice jobs/);
    const nativeCalendar = render(views.CalendarView,{...common,snapshot:{...data,capabilities:{...data.capabilities,assignments:'native',manualJobs:'native',qc:'native'},opsWrites:{manualJobs:true,assignments:true,qcApproval:true,callerId:'admin',assignableIds:['person']}}});
    assert.match(nativeCalendar,/Native cleaning management/); assert.match(nativeCalendar,/Manual cleaning job/); assert.match(nativeCalendar,/Internal invitation schedules remain protected/);
    assert.match(nativeCalendar,/offers are never automatically retried, and delivery is not guaranteed/); assert.match(nativeCalendar,/Existing reservations, guest messages, booking sync and payments are untouched/);
    assert.doesNotMatch(nativeCalendar,/OPS controls unavailable with this adapter|Open existing OPS calendar|Manual practice clean|Edit practice schedule|practice jobs/);
    const homes = render(views.HomesView,common);
    assert.match(homes,/OPS stored property media/); assert.match(homes,/here in TenOuttaTen/); assert.doesNotMatch(homes,/FICTIONAL PRACTICE PROPERTY|src="https:\/\/invalid.example|Add or manage homes in existing OPS/);
    const config = render(views.PropertyConfiguration,{property,navigate:noop,sourceMode:'ops'});
    assert.match(config,/<video[^>]*controls/); assert.match(config,/existing job reports stay unchanged/); assert.doesNotMatch(config,/\/admin\/properties\/home\/(?:setup|checklist)|href="\/clean\/management"/);
    assert.match(config,/actual checklist sections above/); assert.doesNotMatch(config,/No final instructions configured|(?:src|href)="https:\/\/invalid.example/);
    assert.doesNotMatch(render(views.CleanerView,common),/Fictional practice profiles/);
    const quality = render(views.QualityView,{...common,snapshot:{...data,jobs:[{...job,submission:null}]}});
    assert.match(quality,/Corrections required/); assert.doesNotMatch(quality,/Practice review only|First submitted/);
    const reports = render(views.ReportsView,common);
    assert.match(reports,/Payment: unpaid/); assert.match(reports,/Not recorded/); assert.doesNotMatch(reports,/Export practice CSV|Saved locally|Device records · unverified/);
    const detail = render(ManagerCleanDetail,{job,snapshot:data,adapter,navigate:noop,refresh:noop,registerNavigationGuard:noop});
    assert.match(detail,/<textarea[^>]*disabled/); assert.doesNotMatch(detail,/(?:src|href)="https:\/\/invalid.example/); assert.match(detail,/Not recorded purchased/); assert.match(detail,/not GPS verification/);
    assert.match(detail,/incomplete checkout is unknown/); assert.match(detail,/Cleaner readiness explanation · not a QC note/); assert.match(detail,/actual job checklist sections above/);
    assert.doesNotMatch(detail,/LOCAL PRACTICE|Original submissions remain locked|Approve in local practice|Original saved on this device|Confirm local review decision/);
  } finally {
    if (descriptor) Object.defineProperty(globalThis,'navigator',descriptor);
    else delete globalThis.navigator;
  }
});

// Private references are active-view blobs, never direct signed DOM URLs or cache writes.
async function managerBundle(name, extra = '', reactOverride) {
  const [{ build }, React, { createRequire }] = await Promise.all([import('esbuild'), import('react'), import('node:module')]);
  const require = createRequire(import.meta.url);
  const icons = new Proxy({}, { get: () => () => React.createElement('svg', { 'aria-hidden': true }) });
  const path = join(root, 'src/manager', name);
  const built = await build({ stdin:{contents:await readFile(path,'utf8')+extra,resolveDir:join(root,'src/manager'),sourcefile:path,loader:'tsx'},bundle:true,write:false,platform:'node',format:'cjs',packages:'external',loader:{'.css':'empty'},jsx:'automatic',logLevel:'silent' });
  const module = {exports:{}};
  new Function('require','module','exports',built.outputFiles[0].text)((id) => id === '@phosphor-icons/react' ? icons : id === 'react' && reactOverride ? reactOverride : require(id), module, module.exports);
  return module.exports;
}
const privateMedia = await managerBundle('PrivateOpsMedia.tsx', '\nexport { acquireFile };\n');
const privateOrigin = 'https://gshyqoxhlzlcscvpecah.supabase.co';
const privateOwner = '00000000-0000-0000-0000-000000000001';
const signedReference = (name = 'reference.jpg') => `${privateOrigin}/storage/v1/object/sign/reference-photos/${privateOwner}/${name}?token=PRIVATE-TEST-CAPABILITY`;
const waitFor = async (condition) => { for (let i=0;i<100;i++) { if (condition()) return; await new Promise((resolve) => setTimeout(resolve,2)); } assert.fail('Mocked media operation did not settle'); };
const mockResponse = (bytes = [1,2,3], type = 'image/jpeg', extra = {}) => new Response(new Uint8Array(bytes), { headers:{'content-type':type,...extra} });

 test('private references validate only the exact existing HTTPS signed origin, owner and canonical bucket path', () => {
  assert.equal(privateMedia.validateOpsSignedReference(signedReference()), signedReference());
  assert.equal(privateMedia.isOpsReferenceSource(signedReference()), true);
  assert.equal(privateMedia.isOpsReferenceSource('/clean/assets/practice.jpg'), false);
  const invalid = [
    signedReference().replace('https:', 'http:'), signedReference().replace('.supabase.co/', '.supabase.co.evil.invalid/'),
    signedReference().replace('https://', 'https://user@'), signedReference().replace('.co/', '.co:444/'),
    signedReference().replace('reference-photos/', 'job-photos/'), signedReference().replace(privateOwner,'not-an-owner'),
    signedReference('../secret.jpg'), signedReference('%2e%2e/secret.jpg'), signedReference('nested//file.jpg'),
    signedReference('%2Fsecret.jpg'), signedReference('%20secret.jpg'), signedReference('nested\\file.jpg'),
    signedReference()+'#fragment', signedReference()+'&token=SECOND', signedReference()+'&download=true',
    signedReference().replace('?token=PRIVATE-TEST-CAPABILITY',''), signedReference().replace('token=PRIVATE-TEST-CAPABILITY','token='),
  ];
  for (const value of invalid) assert.throws(() => privateMedia.validateOpsSignedReference(value), (error) => /OPS stored media/.test(error.message) && !/PRIVATE-TEST|https:|secret\.jpg/.test(error.message));
 });

test('private reference fetch omits credentials and auth headers, disables HTTP cache and rejects redirects', async () => {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (...args) => { calls.push(args); return mockResponse(); };
  try {
    const controller = new AbortController();
    const blob = await privateMedia.fetchPrivateOpsBlob(signedReference(), controller.signal);
    assert.deepEqual([...new Uint8Array(await blob.arrayBuffer())], [1,2,3]); assert.equal(blob.type,'image/jpeg');
    assert.equal(calls.length,1); assert.equal(calls[0][0],signedReference());
    assert.deepEqual(calls[0][1], {cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal});
    assert.equal(Object.hasOwn(calls[0][1],'headers'),false);
    await assert.rejects(privateMedia.fetchPrivateOpsBlob('https://public.invalid/private.jpg',controller.signal));
    assert.equal(calls.length,1,'Invalid capabilities never fetch');
    globalThis.fetch = async () => ({...mockResponse(),ok:true,redirected:true});
    await assert.rejects(privateMedia.fetchPrivateOpsBlob(signedReference(),controller.signal),/OPS stored media/);
  } finally { globalThis.fetch = original; }
});

test('private reference reads enforce both declared and streaming byte bounds and reject empty or non-media bodies', async () => {
  const original = globalThis.fetch;
  try {
    const signal = new AbortController().signal;
    globalThis.fetch = async () => mockResponse([1,2,3,4], 'image/jpeg', {'content-length':'4'});
    await assert.rejects(privateMedia.fetchPrivateOpsBlob(signedReference(),signal,3),/OPS stored media/);
    globalThis.fetch = async () => mockResponse([1,2,3,4]);
    await assert.rejects(privateMedia.fetchPrivateOpsBlob(signedReference(),signal,3),/OPS stored media/);
    globalThis.fetch = async () => mockResponse([]);
    await assert.rejects(privateMedia.fetchPrivateOpsBlob(signedReference(),signal),/OPS stored media/);
    globalThis.fetch = async () => mockResponse([1,2,3],'text/html');
    await assert.rejects(privateMedia.fetchPrivateOpsBlob(signedReference(),signal),/OPS stored media/);
    globalThis.fetch = async () => mockResponse([1,2,3],'video/mp4');
    assert.equal((await privateMedia.fetchPrivateOpsBlob(signedReference('reference.mp4'),signal)).type,'video/mp4');
    assert.equal(privateMedia.PRIVATE_OPS_MEDIA_LIMITS.fileBytes,100*1024*1024);
    assert.ok(privateMedia.PRIVATE_OPS_MEDIA_LIMITS.totalBytes <= 128*1024*1024);
  } finally { globalThis.fetch = original; }
});

test('private fetch and stalled streamed reads abort without leaking backend details or signed capabilities', async () => {
  const original = globalThis.fetch;
  try {
    let controller = new AbortController();
    globalThis.fetch = () => new Promise(() => {});
    let read = privateMedia.fetchPrivateOpsBlob(signedReference(),controller.signal); controller.abort();
    await assert.rejects(read,(error) => /OPS stored media/.test(error.message) && !error.message.includes('PRIVATE-TEST'));
    controller = new AbortController();
    globalThis.fetch = async () => new Response(new ReadableStream({start(){}}),{headers:{'content-type':'image/jpeg'}});
    read = privateMedia.fetchPrivateOpsBlob(signedReference(),controller.signal);
    await new Promise((resolve) => setTimeout(resolve,5)); controller.abort();
    await assert.rejects(read,/OPS stored media/);
    globalThis.fetch = async () => { throw new Error('https://SECRET.invalid/?token=PRIVATE-TEST'); };
    await assert.rejects(privateMedia.fetchPrivateOpsBlob(signedReference(),new AbortController().signal),(error) => !/SECRET|PRIVATE-TEST|https:/.test(error.message));
  } finally { globalThis.fetch = original; }
});

test('identical private reference leases share one fetch and revoke their blob only after the last view closes', async () => {
  const original = globalThis.fetch, create = URL.createObjectURL, revoke = URL.revokeObjectURL;
  const revoked = []; let reads = 0, objectUrls = 0;
  const states = [[],[]]; let releaseA, releaseB;
  globalThis.fetch = async () => { reads++; return mockResponse(); };
  URL.createObjectURL = () => `blob:private-test-${++objectUrls}`; URL.revokeObjectURL = (url) => revoked.push(url);
  try {
    releaseA = privateMedia.acquireFile(signedReference('shared.jpg'),(state) => states[0].push(state));
    releaseB = privateMedia.acquireFile(signedReference('shared.jpg'),(state) => states[1].push(state));
    await waitFor(() => states.every((history) => history.at(-1)?.url));
    assert.equal(reads,1); assert.equal(objectUrls,1); assert.equal(states[0].at(-1).url,states[1].at(-1).url);
    releaseA(); releaseA = null; assert.equal(revoked.length,0);
    releaseB(); releaseB = null; assert.deepEqual(revoked,['blob:private-test-1']);
  } finally { releaseA?.(); releaseB?.(); globalThis.fetch = original; URL.createObjectURL = create; URL.revokeObjectURL = revoke; }
});

test('private media errors are explicitly retryable even while another failed lease is still mounted', async () => {
  const original = globalThis.fetch;
  let calls = 0, releaseA, releaseB, releaseRetry; const first = [], second = [], retried = [];
  globalThis.fetch = async () => { calls++; if (calls === 1) throw new Error('PRIVATE-TEST'); return mockResponse(); };
  try {
    releaseA = privateMedia.acquireFile(signedReference('retry.jpg'),(state) => first.push(state));
    releaseB = privateMedia.acquireFile(signedReference('retry.jpg'),(state) => second.push(state));
    await waitFor(() => first.at(-1)?.error && second.at(-1)?.error);
    releaseA(); releaseA = null;
    releaseRetry = privateMedia.acquireFile(signedReference('retry.jpg'),(state) => retried.push(state));
    await waitFor(() => retried.at(-1)?.url);
    assert.equal(calls,2); assert.match(retried.at(-1).url,/^blob:/); assert.equal(retried.at(-1).error,'');
  } finally { releaseA?.(); releaseB?.(); releaseRetry?.(); globalThis.fetch = original; }
});

test('private reference concurrency is bounded and queued views cancel before fetching when unmounted', async () => {
  const original = globalThis.fetch;
  const calls = [], releases = [];
  globalThis.fetch = (source, options) => { calls.push([source,options]); return new Promise(() => {}); };
  try {
    for (let i=0;i<7;i++) releases.push(privateMedia.acquireFile(signedReference(`queued-${i}.jpg`),()=>{}));
    assert.equal(calls.length,privateMedia.PRIVATE_OPS_MEDIA_LIMITS.concurrency);
    for (let i=4;i<7;i++) { releases[i](); releases[i]=null; }
    for (let i=0;i<4;i++) { releases[i](); releases[i]=null; }
    await new Promise((resolve) => setTimeout(resolve,10));
    assert.equal(calls.length,4); assert.ok(calls.every(([,options]) => options.signal.aborted));
  } finally { releases.forEach((release) => release?.()); globalThis.fetch = original; }
});

test('private hero and implicit room references never expose signed URLs in SSR, while practice references keep original links', async () => {
  const [React,{renderToStaticMarkup}, components] = await Promise.all([import('react'),import('react-dom/server'),managerBundle('ManagerPropertyMedia.tsx')]);
  const render = (Component,props) => renderToStaticMarkup(React.createElement(Component,props));
  const property = {image:signedReference('hero.jpg'),imageAlt:'Current OPS hero',opsConfiguration:true,heroMedia:null};
  const hero = render(components.ManagerPropertyImage,{property});
  assert.match(hero,/^<img /,'Existing direct-child hero CSS must still apply');
  assert.match(hero,/OPS stored property media/); assert.doesNotMatch(hero,/PRIVATE-TEST|supabase\.co|saved on this device|device storage/);
  const detectedHero = render(components.ManagerPropertyImage,{property:{...property,opsConfiguration:undefined}});
  assert.doesNotMatch(detectedHero,/PRIVATE-TEST|supabase\.co/);
  const room = {name:'Kitchen',references:[{src:signedReference('room.mp4'),alt:'Current OPS reference video',caption:'Recorded current reference'}]};
  const reference = render(components.ManagerRoomReferences,{room});
  assert.match(reference,/<video[^>]*controls/); assert.match(reference,/Current OPS stored reference/); assert.doesNotMatch(reference,/PRIVATE-TEST|supabase\.co|Illustrative reference/);
  const practice = render(components.ManagerRoomReferences,{room:{...room,references:[{src:'/clean/assets/practice.jpg',alt:'Bundled practice reference',caption:'Practice'}]}});
  assert.match(practice,/href="\/clean\/assets\/practice.jpg"/); assert.match(practice,/src="\/clean\/assets\/practice.jpg"/); assert.match(practice,/Illustrative reference only/);
});

const evidenceFixture = () => {
  const photo = (id,scope,key) => ({id,scope,key,jobId:'job',name:`${id}.jpg`,caption:`Caption ${id}`,blob:new Blob([new Uint8Array([1,2,3])],{type:'image/jpeg'}),type:'image/jpeg',size:3,createdAt:base.scheduledStartAt});
  const rooms = [{id:'section',name:'Kitchen',instructions:'',checks:[],notes:'',status:'done',references:[],photoIds:['room-photo']}];
  const photos = [photo('room-photo','room','section'),photo('arrival','room','job'),photo('unlinked-inventory','inventory','job'),photo('linked-inventory','inventory','supply'),photo('issue-photo','issue','issue'),photo('purchase-photo','purchase','purchase'),photo('room-reference','reference','section'),photo('unsectioned-reference','reference','job'),photo('hero','hero','home')];
  const job = {...nativeJob('awaiting_qc',{incompleteCheckout:true,incompleteReason:'Could not complete linen delivery',incompleteOpenRooms:['Laundry','Guest bedroom'],readinessNote:'Guest readiness depends on the linen delivery'}),id:'job',propertyId:'home',cleanerId:null,revision:'current',submission:{id:'job',revision:null,firstSubmittedAt:base.scheduledStartAt},note:'',rooms,inventory:[{id:'supply',name:'Soap',unit:'',expected:2,actual:1,low:true,note:'',photoIds:['linked-inventory']}],issues:[{id:'issue',location:'Kitchen',category:'repair',urgency:'routine',note:'',createdAt:base.scheduledStartAt,photoIds:['issue-photo']}],purchases:[{id:'purchase',description:'Recorded run',quantity:null,amountMinor:100,currency:'CAD',note:'',photoIds:['purchase-photo']}],finalChecks:[],reviewHistory:[],feeMinor:null,currency:'CAD',paymentStatus:'unpaid',canReview:false};
  const snapshot = {mode:'ops',properties:[{id:'home',name:'OPS home',timeZone:'UTC'}],cleaners:[],capabilities:{qc:'unsupported'}};
  return {job,photos,snapshot};
};

test('additional evidence association includes unsectioned arrival, unlinked inventory and unrepresented native references without guessing a supply FK', async () => {
  const {additionalManagerEvidence} = await managerBundle('ManagerCleanDetail.tsx');
  const {job,photos} = evidenceFixture();
  assert.deepEqual(additionalManagerEvidence(job,photos).map((photo)=>photo.id),['arrival','unlinked-inventory','unsectioned-reference']);
  assert.equal(job.inventory[0].photoIds.includes('unlinked-inventory'),false);
  assert.deepEqual(additionalManagerEvidence({...job,rooms:[]},photos).map((photo)=>photo.id),['room-photo','arrival','unlinked-inventory','room-reference','unsectioned-reference']);
});

test('detail SSR displays unlinked evidence and separate native checkout/readiness explanations; print waits for actual photo loads and fails closed', async () => {
  const [React,{renderToStaticMarkup}] = await Promise.all([import('react'),import('react-dom/server')]);
  const {job,photos,snapshot} = evidenceFixture();
  let calls = 0, loaded = new Set(), displayFailed = false;
  const reactOverride = {...React,useState(initial) { const slot=calls++; return React.useState(slot===0 ? photos : slot===2 ? false : slot===4 ? displayFailed : slot===8 ? loaded : initial); }};
  const {ManagerCleanDetail} = await managerBundle('ManagerCleanDetail.tsx','',reactOverride);
  const descriptor = Object.getOwnPropertyDescriptor(globalThis,'navigator');
  Object.defineProperty(globalThis,'navigator',{value:{onLine:true},configurable:true});
  const render = (record=job) => { calls=0; return renderToStaticMarkup(React.createElement(ManagerCleanDetail,{job:record,snapshot,adapter:{hasPendingReview:()=>false},navigate(){},refresh(){},registerNavigationGuard(){}})); };
  try {
    let html = render();
    assert.match(html,/Additional job and unlinked inventory stored evidence/); assert.match(html,/Unlinked inventory stored evidence · supply item unknown/); assert.match(html,/Additional stored references · not cleaning evidence/);
    for (const id of ['arrival','unlinked-inventory','unsectioned-reference']) assert.match(html,new RegExp(`Caption ${id}`));
    assert.match(html,/Could not complete linen delivery/); assert.match(html,/Laundry, Guest bedroom/); assert.match(html,/Cleaner readiness explanation · not a QC note/); assert.match(html,/Guest readiness depends on the linen delivery/);
    assert.match(html,/disabled=""[^>]*>[^]*?Print cleaning report/);
    loaded = new Set(photos.filter((photo)=>photo.scope!=='hero').map((photo)=>photo.id));
    html = render();
    const print = [...html.matchAll(/<button\b[^>]*>[^]*?<\/button>/g)].map((match)=>match[0]).find((button)=>button.includes('Print cleaning report'));
    assert.ok(print); assert.doesNotMatch(print,/disabled/);
    loaded.delete('unsectioned-reference'); html = render(); assert.match(html,/disabled=""[^>]*>[^]*?Print cleaning report/);
    loaded.add('unsectioned-reference'); displayFailed=true; html=render(); assert.match(html,/disabled=""[^>]*>[^]*?Print cleaning report/);
    html=render({...job,native:{...job.native,incompleteCheckout:undefined,incompleteReason:null,incompleteOpenRooms:null,readinessNote:null}});
    assert.match(html,/incomplete checkout is unknown/); assert.match(html,/open rooms are unknown/); assert.doesNotMatch(html,/Guest readiness depends on the linen delivery|Could not complete linen delivery/);
  } finally { if(descriptor) Object.defineProperty(globalThis,'navigator',descriptor); else delete globalThis.navigator; }
});

test('fallback private references gate print until actual image or video display readiness and fail closed on display errors', async () => {
  const [React,{renderToStaticMarkup}] = await Promise.all([import('react'),import('react-dom/server')]);
  const fixture = evidenceFixture();
  const photos = fixture.photos.filter((photo)=>photo.id!=='room-reference');
  const job = {...fixture.job,rooms:[{...fixture.job.rooms[0],references:[{src:signedReference('fallback.mp4'),alt:'Current OPS reference video',caption:'Recorded fallback'}]}]};
  let calls=0, loaded=new Set(photos.filter((photo)=>photo.scope!=='hero').map((photo)=>photo.id)), failures=new Set();
  const reactOverride={...React,useState(initial) {const slot=calls++; return React.useState(slot===0?photos:slot===2?false:slot===8?loaded:slot===14?failures:initial);}};
  const {ManagerCleanDetail}=await managerBundle('ManagerCleanDetail.tsx','',reactOverride);
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'navigator');
  Object.defineProperty(globalThis,'navigator',{value:{onLine:true},configurable:true});
  const render=()=>{calls=0;return renderToStaticMarkup(React.createElement(ManagerCleanDetail,{job,snapshot:fixture.snapshot,adapter:{hasPendingReview:()=>false},navigate(){},refresh(){},registerNavigationGuard(){}}));};
  const print=(html)=>[...html.matchAll(/<button\b[^>]*>[^]*?<\/button>/g)].map((match)=>match[0]).find((button)=>button.includes('Print cleaning report'));
  try {
    let html=render(); assert.match(html,/<video[^>]*controls/); assert.match(print(html),/disabled/); assert.doesNotMatch(html,/PRIVATE-TEST|supabase\.co/);
    loaded.add('reference:section:0'); html=render(); assert.doesNotMatch(print(html),/disabled/);
    failures.add('reference:section:0'); html=render(); assert.match(print(html),/disabled/);
  } finally {if(descriptor)Object.defineProperty(globalThis,'navigator',descriptor);else delete globalThis.navigator;}
});

test('private active-view fetches have a finite timeout that aborts stalled work and reports a retryable error', async () => {
  const originalFetch=globalThis.fetch, originalTimer=globalThis.setTimeout;
  const states=[]; let timeout, signal, release;
  globalThis.fetch=(_source,options)=>{signal=options.signal;return new Promise(()=>{});};
  globalThis.setTimeout=(callback,ms,...args)=>{if(ms===privateMedia.PRIVATE_OPS_MEDIA_LIMITS.timeoutMs){timeout=callback;return originalTimer(()=>{},1000);}return originalTimer(callback,ms,...args);};
  try {
    release=privateMedia.acquireFile(signedReference('timeout.jpg'),(state)=>states.push(state));
    globalThis.setTimeout=originalTimer;
    assert.equal(privateMedia.PRIVATE_OPS_MEDIA_LIMITS.timeoutMs,60000); assert.equal(typeof timeout,'function'); timeout();
    await waitFor(()=>states.at(-1)?.error);
    assert.equal(signal.aborted,true); assert.match(states.at(-1).error,/Retry/); assert.doesNotMatch(states.at(-1).error,/PRIVATE-TEST|https:/);
  } finally {release?.();globalThis.fetch=originalFetch;globalThis.setTimeout=originalTimer;}
});
