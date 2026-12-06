import { createClient } from '@supabase/supabase-js';
import { randomUUID, createHash } from 'node:crypto';
import { readFile, writeFile, appendFile, access, copyFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

const ROOT = '/home/ubuntu/royalclean';
const OUT = `${ROOT}/qa/analyzer-v23`;
const URL = 'http://127.0.0.1:54330';
const JOB = '30000000-5a4d-0000-0000-000000000002';
const JOB1 = '30000000-5a4d-0000-0000-000000000001';
const SOCKET = '/tmp/tmp.Xh8bBAWjGx';
const marker = `${OUT}/http-results.json`;
const continuePreflight = process.argv.slice(2).includes('--continue-preflight');
assert.ok(process.argv.slice(2).every(a => a === '--continue-preflight'), 'Unknown harness argument');
let preflightContinuation = null;
let preflightContext = null;
let markerExists = false;
try { await access(marker); markerExists = true; } catch (e) { if (e.code !== 'ENOENT') throw e; }
if (markerExists) {
  if (!continuePreflight) throw new Error('Canonical HTTP results already exist: only an authorized zero-write --continue-preflight is allowed. Never replay committed actions.');
  const previous = JSON.parse(await readFile(marker, 'utf8'));
  assert.equal(previous.job_id, JOB);
  assert.equal(previous.base_url, URL);
  assert.equal(previous.preflight_diagnosis?.type, 'owned_harness_title_assumption_error_not_backend_restriction');
  assert.equal(previous.outcome, 'BLOCKED_OR_FAIL');
  assert.ok(Object.values(previous.usage).every(n => n === 0), 'Prior usage must be entirely zero');
  assert.deepEqual(Object.keys(previous.ids), ['cleaner_id'], 'Prior preflight must contain no request or native write IDs');
  assert.ok(Object.values(previous.count_deltas).every(n => n === 0), 'Prior count deltas must be entirely zero');
  assert.deepEqual(previous.initial_state, previous.final_state);
  assert.deepEqual(previous.initial_counts, previous.final_counts);
  assert.deepEqual(previous.baseline_sql_counts, previous.final_sql_counts);
  preflightContext = previous.context_initial;
  const transcript = (await readFile(`${OUT}/http-transcript.jsonl`, 'utf8')).trim().split('\n').filter(Boolean).map(JSON.parse);
  for (const e of [...previous.events, ...transcript]) {
    assert.ok((e.kind === 'http_wire' && ((e.path === '/auth/v1/token?grant_type=password' && e.method === 'POST') || (e.path === '/functions/v1/cleaner-analyzer' && e.body?.action === 'context'))) || (e.kind === 'action_result' && e.body?.action === 'context'), 'Prior transcript contains an action other than read-only auth/context');
  }
  const freshResponse = await fetch(`${URL}/sandbox/state`, {signal:AbortSignal.timeout(20000)});
  assert.equal(freshResponse.status, 200);
  const freshState = await freshResponse.json();
  assert.deepEqual(freshState, previous.final_state, 'Shared runtime changed since zero-write preflight; coordinate instead of replaying');
  const proofSql = `BEGIN READ ONLY; SELECT row_to_json(t) FROM (SELECT (SELECT count(*) FROM public.cleaner_analyzer_requests LIMIT 1) requests, (SELECT count(*) FROM public.issues LIMIT 1) issues, (SELECT count(*) FROM public.rs_observations WHERE kind='assessment' LIMIT 1) assessments, (SELECT count(*) FROM public.rs_captures LIMIT 1) captures, (SELECT count(*) FROM public.notifications LIMIT 1) alerts, (SELECT count(*) FROM public.photos LIMIT 1) photos, (SELECT count(*) FROM public.issue_evidence LIMIT 1) evidence, (SELECT count(*) FROM storage.objects LIMIT 1) staged_files LIMIT 1) t LIMIT 1; COMMIT;`;
  const freshSqlCounts = JSON.parse(execFileSync('psql', ['-X','-q','-A','-t','-h',SOCKET,'-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1','-c',proofSql], {encoding:'utf8',timeout:15000}).trim());
  assert.deepEqual(freshSqlCounts, previous.final_sql_counts, 'Fresh read-only SQL counts differ from zero-write preflight');
  const files = ['results.json','run.log','transcript.jsonl','summary.md','baseline-state.json','final-state.json','sql-proof.jsonl'];
  for (const file of files) {
    try { await access(`${OUT}/http-preflight-${file}`); throw new Error(`Preserved preflight already exists: ${file}; refusing overwrite`); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  }
  const preserved = [];
  for (const file of files) {
    const source = `${OUT}/http-${file}`, destination = `${OUT}/http-preflight-${file}`;
    const bytes = await readFile(source);
    await copyFile(source, destination, constants.COPYFILE_EXCL);
    preserved.push({path:destination,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
  }
  preflightContinuation = {authorized_mode:'--continue-preflight',prior_started_at:previous.started_at,prior_finished_at:previous.finished_at,prior_checks:{pass:previous.pass_count,fail:previous.fail_count},zero_writes_verified:true,fresh_state_unchanged:true,fresh_sql_counts:freshSqlCounts,sql:proofSql,preserved_files:preserved};
} else if (continuePreflight) throw new Error('--continue-preflight requires the existing zero-write preflight evidence');
const started = new Date().toISOString();
const run = {
  started_at: started, base_url: URL, job_id: JOB, sdk: '2.120.0',
  classification: 'Actual installed Supabase SDK over HTTP to the supplied V2.3 gateway and local real Postgres rules. Sandbox auth, storage transport and AI provider are supplied stand-ins; not production Supabase storage/auth or real AI acceptance.',
  owned_files: ['qa/analyzer-v23-http.mjs', 'qa/analyzer-v23/http-*'],
  limits: { distinct_requests: 3, unique_submissions: 3, engine_attempts: 4 },
  preflight_continuation: preflightContinuation,
  checks: [], events: [], ids: {}, initial_state: null, final_state: null,
  usage: { distinct_requests: 0, unique_submissions: 0, submit_http_calls: 0, analyze_http_calls: 0, engine_calls_requested: 0, native_report_success_rpc_calls: 0 },
  caveats: [
    'Official unchanged 34-check smoke is not rerun. Archived 129 DB / 12 gateway suites are not claimed.',
    'No app, build, server, runtime, proxy, browser, Git, fixture reset, global switch or job-status mutation. Only authorized test evidence and resulting issue/section persistence are written.',
    'Photo-only calls send frames as an empty object. The contract defines a video capture-ID object map, but no video frames transport is exercised here; browser MP4 is outside this run.',
    'Lost Report Issue response is simulated caller ignorance after one observed successful RPC, not an actual server/network drop.',
    'Switch-off/unlinked Report Issue independence is source/previous official smoke coverage only; global switch is not toggled.'
  ], outcome: 'RUNNING', fatal: null, resume_plan: null
};
await writeFile(marker, JSON.stringify(run, null, 2) + '\n');
const journal = `${OUT}/http-transcript.jsonl`;
const sqlFile = `${OUT}/http-sql-proof.jsonl`;
await writeFile(journal, '');
await writeFile(sqlFile, '');
if (preflightContinuation) await appendFile(sqlFile, JSON.stringify({at:new Date().toISOString(),label:'continue_preflight_fresh_zero_write_counts',socket:SOCKET,sql:preflightContinuation.sql,rows:[preflightContinuation.fresh_sql_counts]})+'\n');
const redact = (x) => {
  if (Array.isArray(x)) return x.map(redact);
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k,v]) => [k, /token|password|authorization|apikey/i.test(k) ? '[REDACTED]' : redact(v)]));
  return x;
};
async function event(e) {
  const v = { at: new Date().toISOString(), ...redact(e) };
  run.events.push(v);
  await appendFile(journal, JSON.stringify(v) + '\n');
  await writeFile(marker, JSON.stringify(run, null, 2) + '\n');
}
function check(name, fn) {
  try { fn(); run.checks.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (e) { run.checks.push({ name, status: 'FAIL', error: e.message }); console.log(`FAIL ${name}: ${e.message}`); }
}
function must(name, fn) { check(name, fn); if (run.checks.at(-1).status === 'FAIL') throw new Error(`Prerequisite failed: ${name}`); }
function equalKeys(obj, keys) { assert.deepEqual(Object.keys(obj).sort(), [...keys].sort()); }
const RKEYS = ['request_id','job_id','state','media','analysis_current','analysis_attempts','assessment_id','issue_id','attached_to_existing','created_at','updated_at','submitted_at'];
const AKEYS = ['condition','summary','component','visible_condition','urgency','urgency_reason','safety_now','questions','retake','cleaner_guidance','suggested_urgency'];
const OKEYS = ['issue_id','job_section_id','room','category','urgency','title','created_at','from'];
function receipt(r) { equalKeys(r, RKEYS); assert.equal(r.job_id, JOB); for (const m of r.media) equalKeys(m, ['capture_id','kind']); }
function privateKeysAbsent(obj) {
  if (!obj || typeof obj !== 'object') return;
  for (const [k,v] of Object.entries(obj)) {
    assert.ok(!['cost','trade','professional_required','technical_name','alternatives','causes','considerations','time_range','next_step','related_components','guest_name','door_code','wifi','pay','financials','owner_reports'].includes(k), `Hidden field ${k}`);
    privateKeysAbsent(v);
  }
}
function analysis(a) {
  equalKeys(a, AKEYS); equalKeys(a.cleaner_guidance, ['safe_steps','do_not','guest_ready']);
  assert.ok(['yes','no','unsure'].includes(a.cleaner_guidance.guest_ready));
  assert.equal(a.suggested_urgency, {low:'low',moderate:'needs_attention',high:'before_next_guest',immediate:'critical'}[a.urgency]);
  privateKeysAbsent(a);
}
const qstr = s => `'${String(s).replaceAll("'", "''")}'`;
async function sql(label, q) {
  assert.ok(/\bLIMIT\s+(?:[1-9]|1[0-9]|20)\b/i.test(q));
  assert.ok(!/\b(update|insert|delete|alter|create|drop|truncate|reset|set)\b/i.test(q), 'Read-only SQL only');
  const wrapped = `BEGIN READ ONLY; SELECT coalesce(json_agg(t), '[]'::json) FROM (${q}) t LIMIT 1; COMMIT;`;
  const text = execFileSync('psql', ['-X','-q','-A','-t','-h',SOCKET,'-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1','-c',wrapped], { encoding:'utf8', timeout:15000 });
  const rows = JSON.parse(text.trim());
  await appendFile(sqlFile, JSON.stringify({at:new Date().toISOString(),label,socket:SOCKET,sql:wrapped,rows})+'\n');
  return rows;
}
async function state(label) {
  const res = await fetch(`${URL}/sandbox/state`, { signal:AbortSignal.timeout(20000) });
  assert.equal(res.status, 200); const v = await res.json();
  await writeFile(`${OUT}/http-${label}-state.json`, JSON.stringify({ captured_at:new Date().toISOString(), state:v },null,2)+'\n');
  return v;
}
function counts(s) { return Object.fromEntries(['requests','issues','assessments','captures','notifications','issue_photos','issue_evidence','staged_files'].map(k=>[k,s[k].length])); }
const sdkFetch = async (input, init) => {
  const req = new Request(input, init);
  const path = new globalThis.URL(req.url);
  if (path.origin !== URL) throw new Error(`Refusing external network: ${path.origin}`);
  const body = req.method === 'POST' && req.headers.get('content-type')?.includes('application/json') ? await req.clone().json().catch(()=>null) : null;
  const res = await fetch(req, { signal:AbortSignal.timeout(45000) });
  const json = await res.clone().json().catch(()=>null);
  await event({kind:'http_wire',method:req.method,path:path.pathname+path.search,status:res.status,body,response:json,client:req.headers.get('x-client-info')});
  return res;
};
const sb = createClient(URL, 'sandbox-anon', { auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}, global:{fetch:sdkFetch,headers:{Origin:'http://localhost:3000'}} });
async function invoke(body, expected=null) {
  if (body.action === 'submit') run.usage.submit_http_calls++;
  if (body.action === 'analyze') run.usage.analyze_http_calls++;
  if (body.action === 'analyze' && !expected) { assert.ok(run.usage.engine_calls_requested < run.limits.engine_attempts, 'Task engine call bound reached'); run.usage.engine_calls_requested++; }
  const r = await sb.functions.invoke('cleaner-analyzer', {body});
  let data = r.data;
  if (r.error?.context) data = await r.error.context.clone().json().catch(()=>null);
  if (expected) {
    must(`${body.action} ${body.request_id ?? JOB} rejects ${expected}`, ()=>{
      assert.equal(data?.error?.code, expected); equalKeys(data.error,['code','message','retry_after_seconds','receipt']); assert.ok(data.error.message); privateKeysAbsent(data);
    });
  } else if (r.error || data?.error) {
    await event({kind:'unexpected_restriction',body,result:data,sdk_error:r.error?.message});
    throw new Error(`Unexpected ${body.action} restriction: ${JSON.stringify(data ?? r.error?.message)}`);
  }
  await event({kind:'action_result',body,result:data,expected_error:expected});
  return data;
}
async function rpc(name, args, expectError=null) {
  const r = await sb.rpc(name,args);
  await event({kind:'native_rpc',name,args,data:r.data,error:r.error});
  if (expectError) must(`${name} exact refusal ${expectError}`, ()=>assert.equal(r.error?.message,expectError));
  else { if (r.error) throw new Error(`${name}: ${r.error.message}`); assert.match(r.data,/^[a-f0-9-]{36}$/i); }
  return r;
}
async function readIssues(extra={}) {
  const cols = 'id,job_section_id,section_label,category,urgency,status,notes,created_at';
  let query = sb.from('issues').select(cols).eq('job_id',JOB).in('status',['open','in_progress']).order('created_at',{ascending:false}).limit(20);
  for (const [k,v] of Object.entries(extra)) query = query.eq(k,v);
  const r = await query;
  if (r.error) throw new Error(`issues read: ${r.error.message}`);
  for (const row of r.data) equalKeys(row,cols.split(','));
  return r.data;
}
let uid, kitchen, bathrooms, arrival, selectedRoom, baselineSql, baselineCounts;
const cases = {};
try {
  run.initial_state = await state('baseline');
  run.initial_counts = counts(run.initial_state);
  baselineCounts = run.initial_counts;
  baselineSql = (await sql('baseline_server_counts', `SELECT (SELECT count(*) FROM public.cleaner_analyzer_requests LIMIT 1) requests, (SELECT count(*) FROM public.issues LIMIT 1) issues, (SELECT count(*) FROM public.rs_observations WHERE kind='assessment' LIMIT 1) assessments, (SELECT count(*) FROM public.rs_captures LIMIT 1) captures, (SELECT count(*) FROM public.notifications LIMIT 1) alerts, (SELECT count(*) FROM public.photos LIMIT 1) photos, (SELECT count(*) FROM public.issue_evidence LIMIT 1) evidence, (SELECT count(*) FROM storage.objects LIMIT 1) staged_files LIMIT 1`))[0];
  run.baseline_sql_counts = baselineSql;
  const invariantQuery = `SELECT (SELECT count(*) FROM public.rs_properties LIMIT 1) homes, (SELECT count(*) FROM public.rs_rooms LIMIT 1) rooms, (SELECT count(*) FROM public.rs_walkthroughs LIMIT 1) walkthroughs, to_regclass('public.rs_tasks')::text repair_task_relation LIMIT 1`;
  run.baseline_home_room_task_counts = (await sql('baseline_home_room_walkthrough_task_counts', invariantQuery))[0];
  const signatures = await sql('actual_native_signatures', `SELECT p.proname, pg_get_function_arguments(p.oid) arguments, pg_get_function_result(p.oid) result FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('report_issue','register_photo') ORDER BY p.proname LIMIT 20`);
  must('actual register_photo signature before named RPC', ()=>assert.equal(signatures.find(x=>x.proname==='register_photo').arguments,'p_job_id uuid, p_section_id uuid, p_item_id uuid, p_issue_id uuid, p_type photo_type, p_path text, p_caption text'));
  const auth = await sb.auth.signInWithPassword({email:'casey@sandbox.test',password:'sandbox-pass'});
  if (auth.error) throw auth.error; uid = auth.data.user.id; run.ids.cleaner_id = uid;
  const ctx = await invoke({action:'context',job_id:JOB});
  run.context_initial = ctx;
  if (preflightContinuation) must('fresh read-only context still matches preserved zero-write preflight', ()=>assert.deepEqual(ctx, preflightContext));
  must('real SDK corrections_required context exact wire and locked home', ()=>{
    equalKeys(ctx,['practice','home','job','rooms','sections','limits']); equalKeys(ctx.home,['name','locked']); equalKeys(ctx.job,['id','date','status']); assert.equal(ctx.practice,false); assert.equal(ctx.home.locked,true); assert.equal(ctx.job.status,'corrections_required');
    equalKeys(ctx.limits,['max_media','max_voice','max_mb','left_this_job','left_today']); assert.deepEqual(ctx.limits.max_mb,{photo:15,video:50,voice:10}); assert.ok(ctx.limits.left_this_job>=3); assert.ok(ctx.limits.left_today>=3);
    for (const s of ctx.sections) equalKeys(s,['job_section_id','title','rooms']); privateKeysAbsent(ctx);
  });
  kitchen = ctx.sections.find(s=>s.title==='Kitchen'); bathrooms = ctx.sections.find(s=>s.title==='Bathrooms'); arrival=ctx.sections.find(s=>s.title==='Arrival and initial condition'); selectedRoom=bathrooms?.rooms.find(r=>r.name==='Bathroom');
  must('sections resolved by title: zero, one and multiple physical rooms', ()=>{assert.equal(kitchen.rooms.length,1);assert.equal(arrival.rooms.length,0);assert.equal(bathrooms.rooms.length,2);assert.ok(selectedRoom);});
  run.ids.sections={kitchen:kitchen.job_section_id,bathrooms:bathrooms.job_section_id,arrival:arrival.job_section_id}; run.ids.rooms={kitchen:kitchen.rooms[0].id,chosen_bathroom:selectedRoom.id};
  const sections1 = await sb.from('job_sections').select('id,job_id,title,status').eq('job_id',JOB1).order('position',{ascending:true}).limit(20);
  if(sections1.error) throw new Error(sections1.error.message);
  const foreign=sections1.data.find(s=>s.title==='Kitchen'); assert.ok(foreign);
  run.ids.cross_clean_section=foreign.id;
  const beforeCross=await state('before-cross-clean');
  await rpc('report_issue',{p_job_id:JOB,p_section_id:foreign.id,p_category:'maintenance',p_urgency:'low',p_notes:`HTTP V23 cross-clean rejection ${started}`},'Section does not belong to this job.');
  const afterCross=await state('after-cross-clean');
  check('0090 foreign JOB1 section refusal writes no issue and mutates no section',()=>{assert.deepEqual(afterCross.issues,beforeCross.issues);assert.deepEqual(afterCross.sections,beforeCross.sections);});
  const initialIssues=await readIssues(); run.initial_open_issues=initialIssues;
  const nativeNotes=`HTTP V23 notes-only Report Issue fixture ${started}`;
  const native=await rpc('report_issue',{p_job_id:JOB,p_section_id:bathrooms.job_section_id,p_category:'maintenance',p_urgency:'low',p_notes:nativeNotes});
  run.usage.native_report_success_rpc_calls++; run.ids.native_issue_id=native.data;
  const candidateRows=await readIssues({reported_by:uid,notes:nativeNotes});
  const recovered=candidateRows.filter(r=>Date.parse(r.created_at)>=Date.now()-10*60*1000);
  check('native notes-only report one RPC then observed recent exact-notes same-ID lookup',()=>{assert.equal(recovered.length,1);assert.equal(recovered[0].id,native.data);assert.equal(run.usage.native_report_success_rpc_calls,1);assert.equal(recovered[0].section_label,'Bathrooms');});
  run.native_recovery={mode:'observed response then caller-ignorance simulation; no network drop',same_id:recovered[0]?.id,job_filter:JOB,reported_by:uid,recent_minutes:10,exact_notes:nativeNotes,rows:candidateRows};
  const jpg=await readFile(`${ROOT}/qa/analyzer-v21/fixtures/public-icon-fixture.jpg`);
  run.fixture={path:'qa/analyzer-v21/fixtures/public-icon-fixture.jpg',bytes:jpg.length,sha256:createHash('sha256').update(jpg).digest('hex'),content_type:'image/jpeg'};
  assert.equal(jpg[0],0xff);assert.equal(jpg[1],0xd8);
  const nativePath=`${JOB}/${randomUUID()}.jpg`;const caption=`Existing native issue JPEG fixture ${started}`;
  const up=await sb.storage.from('job-photos').upload(nativePath,jpg,{contentType:'image/jpeg',upsert:false});if(up.error) throw new Error(up.error.message);
  const photo=await rpc('register_photo',{p_job_id:JOB,p_section_id:bathrooms.job_section_id,p_item_id:null,p_issue_id:native.data,p_type:'damage',p_path:nativePath,p_caption:caption});
  run.ids.native_photo_id=photo.data;run.native_photo={path:nativePath,caption};
  const pRead=await sb.from('photos').select('id,job_id,job_section_id,issue_id,photo_type,storage_path,caption,uploaded_by').eq('job_id',JOB).eq('issue_id',native.data).limit(20);if(pRead.error)throw new Error(pRead.error.message);
  check('native existing issue original JPEG photo and caption read through actual SDK',()=>{assert.equal(pRead.data.length,1);assert.equal(pRead.data[0].id,photo.data);assert.equal(pRead.data[0].caption,caption);assert.equal(pRead.data[0].storage_path,nativePath);assert.equal(pRead.data[0].uploaded_by,uid);});

  for (const name of ['kitchen_corrected','arrival_zero_room','bathrooms_no_choice']) {
    const c=cases[name]={request_id:randomUUID(),capture_id:randomUUID(),device_time:new Date().toISOString(),note:`HTTP V23 ${name} fixture only ${started}`};
    run.ids[name]=c;run.usage.distinct_requests++;
    const start=await invoke({action:'start',job_id:JOB,request_id:c.request_id});receipt(start.receipt);
    if(name==='kitchen_corrected'){
      const again=await invoke({action:'start',job_id:JOB,request_id:c.request_id});check('same-ID start replays same receipt',()=>assert.deepEqual(again,start));
      const noMedia=await invoke({action:'analyze',request_id:c.request_id,job_section_id:kitchen.job_section_id,note:c.note},'MEDIA_NOT_READY');
      check('notes-only Analyzer counts no attempt and same request stays open',()=>{assert.equal(noMedia.error.receipt.analysis_attempts,0);assert.equal(noMedia.error.receipt.state,'open');assert.deepEqual(noMedia.error.receipt.media,[]);});
    }
    c.path=`cleaning/${JOB}/${uid}/${c.request_id}/${c.capture_id}.jpg`;
    const uploaded=await sb.storage.from('rs-media').upload(c.path,jpg,{contentType:'image/jpeg',upsert:false});if(uploaded.error)throw new Error(`upload ${name}: ${uploaded.error.message}`);
    const mediaBody={action:'add_media',request_id:c.request_id,capture_id:c.capture_id,kind:'photo',content_type:'image/jpeg',device_time:c.device_time};
    const added=await invoke(mediaBody);check(`${name} authoritative receipt original JPEG media`,()=>{receipt(added.receipt);assert.deepEqual(added.receipt.media,[{kind:'photo',capture_id:c.capture_id}]);});
    if(name==='kitchen_corrected'){
      const repeated=await invoke(mediaBody);check('same-ID add_media replay is unchanged',()=>assert.deepEqual(repeated,added));
      await invoke({action:'analyze',request_id:c.request_id,job_section_id:kitchen.job_section_id,room_id:selectedRoom.id,note:c.note},'INVALID_REQUEST');
      const noAttempt=await invoke({action:'status',request_id:c.request_id});check('wrong-room analysis refusal spends no engine attempt',()=>assert.equal(noAttempt.receipt.analysis_attempts,0));
    }
    const section=name==='kitchen_corrected'?kitchen:name==='arrival_zero_room'?arrival:bathrooms;
    c.analyze_body={action:'analyze',request_id:c.request_id,job_section_id:section.job_section_id,note:c.note,frames:{}};
    const a=await invoke(c.analyze_body);c.analysis=a.analysis;
    check(`${name} exact analysis/open_issues/receipt DTO private allowlist`,()=>{equalKeys(a,['receipt','analysis','open_issues']);receipt(a.receipt);analysis(a.analysis);for(const i of a.open_issues)equalKeys(i,OKEYS);privateKeysAbsent(a);assert.equal(a.receipt.analysis_attempts,1);assert.equal(a.receipt.analysis_current,true);assert.equal(a.receipt.state,'analyzed');});
    if(name==='bathrooms_no_choice') check('analyze open_issues includes native Report Issue attachment target',()=>{assert.ok(a.open_issues.some(i=>i.issue_id===native.data&&i.from==='report'&&i.job_section_id===bathrooms.job_section_id));});
    const st=await invoke({action:'status',request_id:c.request_id});c.analyzed_status=st;
    check(`${name} exact status draft section/room/label/note recovery`,()=>{
      equalKeys(st,['receipt','analysis','final','draft']);equalKeys(st.draft,['job_section_id','room_id','room_label','note']);assert.equal(st.draft.job_section_id,section.job_section_id);assert.equal(st.draft.note,c.note);assert.equal(st.draft.room_id,name==='kitchen_corrected'?kitchen.rooms[0].id:null);assert.equal(st.draft.room_label,name==='kitchen_corrected'?null:section.title);analysis(st.analysis);assert.equal(st.final,null);privateKeysAbsent(st);
    });
    c.title=`HTTP V23 ${name} reviewed fixture`;c.description=`Cleaner correction description ${name}; no actual cleaning data.`;
    c.submit_body={action:'submit',request_id:c.request_id,final:{title:c.title,description:c.description,category:'maintenance',urgency:name==='kitchen_corrected'?'critical':'low',job_section_id:name==='kitchen_corrected'?bathrooms.job_section_id:section.job_section_id,...(name==='kitchen_corrected'?{room_id:selectedRoom.id}:{})},cleaner_disagrees:true,cleaner_note:`Cleaner review note ${name}`,attach_to_issue_id:name==='bathrooms_no_choice'?native.data:null};
    if(name==='kitchen_corrected'){
      const wrong={...c.submit_body,final:{...c.submit_body.final,room_id:kitchen.rooms[0].id}};
      const beforeWrong=await state('before-wrong-room-submit');await invoke(wrong,'INVALID_REQUEST');const afterWrong=await state('after-wrong-room-submit');
      check('wrong-room submit refusal is atomic with no persistence mutation',()=>{assert.deepEqual(afterWrong,beforeWrong);});
      const pair=await Promise.all([invoke(c.submit_body),invoke(c.submit_body)]);c.receipt=pair[0].receipt;
      check('same-ID simultaneous submit returns exactly the same receipt',()=>assert.deepEqual(pair[0],pair[1]));
      const beforeRepeat=await state('before-repeat-submit');const repeat=await invoke(c.submit_body);const afterRepeat=await state('after-repeat-submit');
      check('same-ID repeated submit returns same receipt and changes no rows',()=>{assert.deepEqual(repeat.receipt,c.receipt);assert.deepEqual(afterRepeat,beforeRepeat);});
    }else{const submitted=await invoke(c.submit_body);c.receipt=submitted.receipt;}
    run.usage.unique_submissions++;
    check(`${name} submitted same-ID receipt with assessment and issue`,()=>{receipt(c.receipt);assert.equal(c.receipt.state,'submitted');assert.ok(c.receipt.assessment_id);assert.ok(c.receipt.issue_id);assert.equal(c.receipt.attached_to_existing,name==='bathrooms_no_choice');if(name==='bathrooms_no_choice')assert.equal(c.receipt.issue_id,native.data);});
    c.submitted_status=await invoke({action:'status',request_id:c.request_id});
    check(`${name} submitted status preserves exact corrected draft and final`,()=>{const s=c.submitted_status;equalKeys(s,['receipt','analysis','final','draft']);assert.deepEqual(s.receipt,c.receipt);assert.equal(s.draft.room_id,name==='kitchen_corrected'?selectedRoom.id:null);assert.equal(s.draft.room_label,name==='kitchen_corrected'?null:section.title);assert.equal(s.draft.job_section_id,name==='kitchen_corrected'?bathrooms.job_section_id:section.job_section_id);assert.equal(s.draft.note,c.note);assert.deepEqual(s.final,{title:c.title,description:c.description,category:'maintenance',urgency:c.submit_body.final.urgency,disagrees:true});analysis(s.analysis);privateKeysAbsent(s);});
  }
  const receipts=await invoke({action:'receipts',job_id:JOB});run.receipts=receipts;
  check('receipts recover all three preserved submitted request IDs',()=>{equalKeys(receipts,['receipts']);for(const c of Object.values(cases))assert.deepEqual(receipts.receipts.find(r=>r.request_id===c.request_id),c.receipt);privateKeysAbsent(receipts);});
  const open=await invoke({action:'open_issues',job_id:JOB});run.open_issues_final=open;
  check('actual Analyzer open_issues exact envelope, DTO and newest-first ordering',()=>{equalKeys(open,['issues']);for(const i of open.issues)equalKeys(i,OKEYS);for(let i=1;i<open.issues.length;i++)assert.ok(Date.parse(open.issues[i-1].created_at)>=Date.parse(open.issues[i].created_at));privateKeysAbsent(open);});
  const dto=await readIssues();run.report_issue_dto_final=dto;
  check('Report Issue exact DTO includes native and Analyzer findings on own job',()=>{for(const id of [native.data,cases.kitchen_corrected.receipt.issue_id,cases.arrival_zero_room.receipt.issue_id])assert.ok(dto.some(i=>i.id===id));assert.equal(dto.length,initialIssues.length+3);});
  const ownIds=Object.values(cases).map(c=>qstr(c.request_id)).join(',');
  const reqRows=await sql('owned_requests_full_persistence',`SELECT id,job_id,cleaner_id,property_id,home_id,state,job_section_id,room_id,room_label,note,analysis_attempts,media_version,analyzed_version,observation_id,issue_id,attached_to_existing,final,analysis->>'urgency' engine_urgency,analysis_model,created_at,submitted_at FROM public.cleaner_analyzer_requests WHERE id IN (${ownIds}) ORDER BY created_at LIMIT 20`);
  const obsRows=await sql('owned_assessments_original_engine_and_cleaner_report',`SELECT id,property_id,capture_id,room_id,kind,created_by,model,data->>'urgency' engine_urgency,data->'cost' engine_private_cost,data->>'trade' engine_private_trade,data->'source' source,data->'cleaner_report' cleaner_report FROM public.rs_observations WHERE data->'source'->>'request_id' IN (${ownIds}) ORDER BY created_at LIMIT 20`);
  const capRows=await sql('owned_physical_captures_and_media',`SELECT c.id,c.property_id,c.walkthrough_id,c.room_id,c.kind,c.storage_path,c.content_type,c.device_time,c.created_by,m.request_id,m.size_bytes FROM public.rs_captures c JOIN public.cleaner_analyzer_media m ON m.capture_id=c.id WHERE m.request_id IN (${ownIds}) ORDER BY c.created_at LIMIT 20`);
  const mapping=await sql('actual_verified_home_room_section_mapping',`SELECT j.id job_id,j.status job_status,j.cleaner_id,j.checked_out_at,j.property_id,p.name cleaning_home,p.rs_property_id linked_home,p.rs_link_verified_by,p.rs_link_verified_at,js.id job_section_id,js.title,js.status section_status,m.rs_room_id,m.verified_by,m.verified_at,r.name physical_room,r.property_id room_home FROM public.jobs j JOIN public.properties p ON p.id=j.property_id JOIN public.job_sections js ON js.job_id=j.id LEFT JOIN public.cleaning_section_rooms m ON m.property_id=p.id AND m.template_section_id=js.source_section_id LEFT JOIN public.rs_rooms r ON r.id=m.rs_room_id WHERE j.id=${qstr(JOB)} ORDER BY js.position,r.name LIMIT 20`);
  const issueRows=await sql('own_job_issues_exact_persistence',`SELECT id,property_id,job_id,job_section_id,section_label,category,urgency,status,notes,reported_by,created_at FROM public.issues WHERE job_id=${qstr(JOB)} ORDER BY created_at DESC LIMIT 20`);
  const evidence=await sql('owned_assessment_issue_evidence',`SELECT e.id,e.issue_id,e.observation_id,e.added_by,e.added_at FROM public.issue_evidence e JOIN public.cleaner_analyzer_requests q ON q.observation_id=e.observation_id WHERE q.id IN (${ownIds}) ORDER BY e.added_at LIMIT 20`);
  const alertRows=await sql('own_job_notifications',`SELECT id,recipient_id,type,title,body,job_id,created_at FROM public.notifications WHERE job_id=${qstr(JOB)} ORDER BY created_at DESC LIMIT 20`);
  const photoRows=await sql('native_existing_issue_registered_photo_storage_bytes',`SELECT p.id,p.job_id,p.job_section_id,p.issue_id,p.photo_type,p.storage_path,p.caption,p.uploaded_by,o.bucket_id,o.metadata FROM public.photos p JOIN storage.objects o ON o.bucket_id='job-photos' AND o.name=p.storage_path WHERE p.id=${qstr(photo.data)} LIMIT 20`);
  run.sql_proof={requests:reqRows,assessments:obsRows,captures:capRows,mapping,issues:issueRows,evidence,notifications:alertRows,photos:photoRows};
  for(const [name,c]of Object.entries(cases))check(`${name} real SQL home, physical room, section, issue/evidence, original urgency and cleaner corrections`,()=>{
    const r=reqRows.find(r=>r.id===c.request_id),o=obsRows.find(o=>o.id===c.receipt.assessment_id),p=capRows.find(p=>p.id===c.capture_id);assert.ok(r&&o&&p);
    const room=name==='kitchen_corrected'?selectedRoom.id:null;assert.equal(r.home_id,mapping[0].linked_home);assert.equal(o.property_id,r.home_id);assert.equal(p.property_id,r.home_id);assert.equal(o.room_id,room);assert.equal(p.room_id,room);assert.equal(p.walkthrough_id,null);assert.equal(p.created_by,uid);assert.equal(o.created_by,uid);assert.equal(p.storage_path,c.path);assert.equal(p.content_type,'image/jpeg');assert.equal(p.size_bytes,jpg.length);assert.equal(Date.parse(p.device_time),Date.parse(c.device_time));
    assert.equal(o.engine_urgency,'moderate');assert.equal(r.engine_urgency,'moderate');assert.equal(o.cleaner_report.urgency,c.submit_body.final.urgency);assert.equal(o.cleaner_report.title,c.title);assert.equal(o.cleaner_report.description,c.description);assert.equal(o.cleaner_report.disagrees,true);assert.equal(o.cleaner_report.note,c.submit_body.cleaner_note);assert.equal(o.source.app,'tenouttaten');assert.equal(o.source.job_id,JOB);assert.equal(o.source.request_id,c.request_id);assert.equal(o.source.cleaner_id,uid);assert.equal(o.source.note,c.note);assert.equal(o.source.room_label,name==='kitchen_corrected'?null:name==='arrival_zero_room'?arrival.title:bathrooms.title);assert.ok(o.engine_private_cost);assert.ok(o.engine_private_trade);
    assert.equal(reqRows.filter(x=>x.id===c.request_id).length,1);assert.equal(obsRows.filter(x=>x.id===c.receipt.assessment_id).length,1);assert.equal(evidence.filter(x=>x.observation_id===o.id&&x.issue_id===c.receipt.issue_id).length,1);
    if(name!=='bathrooms_no_choice'){
      const i=issueRows.find(i=>i.id===c.receipt.issue_id);assert.ok(i);assert.equal(i.status,'open');assert.equal(i.category,'maintenance');assert.equal(i.urgency,c.submit_body.final.urgency);assert.equal(i.reported_by,uid);assert.equal(i.job_section_id,name==='kitchen_corrected'?bathrooms.job_section_id:arrival.job_section_id);assert.equal(i.section_label,name==='kitchen_corrected'?bathrooms.title:arrival.title);assert.equal(i.notes,c.title+(name==='kitchen_corrected'?` (${selectedRoom.name})`:'')+`: ${c.description}`);
    }
  });
  check('real SQL section attention exact; zero/no-choice physical rooms are not created',()=>{for(const title of [arrival.title,bathrooms.title]){const rows=mapping.filter(m=>m.title===title);assert.ok(rows.length);assert.ok(rows.every(m=>m.section_status==='needs_attention'));}assert.equal(mapping.find(m=>m.title==='Kitchen').section_status,run.initial_state.sections.find(s=>s.id===kitchen.job_section_id).status);});
  check('real SQL native photo caption and exact original bytes metadata',()=>{assert.equal(photoRows.length,1);assert.equal(photoRows[0].metadata.size,jpg.length);assert.equal(photoRows[0].metadata.mimetype,'image/jpeg');assert.equal(photoRows[0].caption,caption);assert.equal(photoRows[0].issue_id,native.data);});
  check('three real management cleaner_finding alerts contain no private cost/trade',()=>{const alerts=alertRows.filter(a=>a.type==='cleaner_finding'&&Date.parse(a.created_at)>=Date.parse(started));assert.equal(alerts.length,3);for(const a of alerts){assert.ok(!/\$150|cost|handyman|plumber|trade/i.test(a.body));}for(const c of Object.values(cases))assert.equal(alerts.filter(a=>a.body.endsWith(`: ${c.title}.`)).length,1);});
  run.final_home_room_task_counts = (await sql('final_home_room_walkthrough_task_counts', invariantQuery))[0];
  check('real SQL creates no new Home, physical room, or walkthrough; repair-task table remains absent in supplied sandbox', ()=>{assert.deepEqual(run.final_home_room_task_counts,run.baseline_home_room_task_counts);assert.equal(run.final_home_room_task_counts.repair_task_relation,null);});
  run.context_final=await invoke({action:'context',job_id:JOB});
  check('bounded task submits three findings and spends three counted analyses',()=>{assert.equal(run.context_initial.limits.left_this_job-run.context_final.limits.left_this_job,3);assert.equal(run.context_initial.limits.left_today-run.context_final.limits.left_today,3);assert.equal(run.usage.unique_submissions,3);assert.equal(run.usage.distinct_requests,3);assert.ok(reqRows.reduce((n,r)=>n+r.analysis_attempts,0)<=4);});
  run.outcome=run.checks.some(c=>c.status==='FAIL')?'FAIL':'PASS';
}catch(e){
  run.outcome='BLOCKED_OR_FAIL';run.fatal={message:e.message,stack:e.stack};
  run.resume_plan='Do not rerun this script, reset the runtime, or create replacement request IDs. Inspect the last preserved HTTP action and http-final-state.json; call status on each recorded same request_id first. Continue only that ID from its durable state, within the remaining daily/per-job limits. Coordinate any shared-state/global change with the parent.';
  console.error(`STOP: ${e.message}`);
}finally{
  try{run.final_state=await state('final');run.final_counts=counts(run.final_state);if(baselineCounts){run.count_deltas=Object.fromEntries(Object.keys(baselineCounts).map(k=>[k,run.final_counts[k]-baselineCounts[k]]));}
    if(run.outcome==='PASS')check('all server count deltas: 3 requests, 3 issues incl native, 3 assessments/captures/alerts/evidence, 1 photo, 4 original staged files',()=>assert.deepEqual(run.count_deltas,{requests:3,issues:3,assessments:3,captures:3,notifications:3,issue_photos:1,issue_evidence:3,staged_files:4}));
    if(run.initial_state){check('JOB1 requests and sections retained byte-for-byte in shared runtime',()=>{assert.deepEqual(run.final_state.requests.filter(r=>r.job_id===JOB1),run.initial_state.requests.filter(r=>r.job_id===JOB1));assert.deepEqual(run.final_state.sections.filter(r=>r.job_id===JOB1),run.initial_state.sections.filter(r=>r.job_id===JOB1));});}
    run.final_sql_counts=(await sql('final_server_counts',`SELECT (SELECT count(*) FROM public.cleaner_analyzer_requests LIMIT 1) requests,(SELECT count(*) FROM public.issues LIMIT 1) issues,(SELECT count(*) FROM public.rs_observations WHERE kind='assessment' LIMIT 1) assessments,(SELECT count(*) FROM public.rs_captures LIMIT 1) captures,(SELECT count(*) FROM public.notifications LIMIT 1) alerts,(SELECT count(*) FROM public.photos LIMIT 1) photos,(SELECT count(*) FROM public.issue_evidence LIMIT 1) evidence,(SELECT count(*) FROM storage.objects LIMIT 1) staged_files LIMIT 1`))[0];
    run.final_settings=await sql('final_switch_and_limits_unchanged_read_only',`SELECT cleaner_analyzer,ca_max_per_job,ca_max_per_day FROM public.app_settings WHERE id=1 LIMIT 1`);
  }catch(e){run.final_capture_error=e.message;run.outcome='BLOCKED_OR_FAIL';}
  run.finished_at=new Date().toISOString();run.pass_count=run.checks.filter(c=>c.status==='PASS').length;run.fail_count=run.checks.filter(c=>c.status==='FAIL').length;if(run.fail_count&&run.outcome==='PASS')run.outcome='FAIL';
  await writeFile(marker,JSON.stringify(run,null,2)+'\n');
  const lines=[`# V2.3 bounded SDK/HTTP acceptance`, ``, `Outcome: ${run.outcome}. Checks: ${run.pass_count} passed; ${run.fail_count} failed.`, `Started: ${started}; finished: ${run.finished_at}.`, ``, run.classification, ``, `## Usage`, JSON.stringify(run.usage,null,2), ``, `## Server counts`, `Baseline: ${JSON.stringify(run.initial_counts)}`, `Final: ${JSON.stringify(run.final_counts)}`, `Delta: ${JSON.stringify(run.count_deltas)}`, ``, `## Preserved IDs`, '```json',JSON.stringify(run.ids,null,2),'```',``, `## Checks`,...run.checks.map(c=>`- ${c.status}: ${c.name}${c.error?` — ${c.error}`:''}`),``, `## Caveats`,...run.caveats.map(c=>`- ${c}`),...(run.fatal?[``, `## Blocker`,run.fatal.message,run.resume_plan]:[])];
  await writeFile(`${OUT}/http-summary.md`,lines.join('\n')+'\n');
  console.log(JSON.stringify({outcome:run.outcome,pass:run.pass_count,fail:run.fail_count,usage:run.usage,initial:run.initial_counts,final:run.final_counts,deltas:run.count_deltas,ids:run.ids,fatal:run.fatal?.message},null,2));
  sb.auth.stopAutoRefresh();
}
process.exitCode=run.outcome==='PASS'?0:1;
