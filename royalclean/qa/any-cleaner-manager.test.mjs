// Offline fixtures and SQL/source contracts only. No live auth, database, Storage,
// deployment, browser, accounts, AI calls or physical GPS acceptance is exercised.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const root = fileURLToPath(new URL('../', import.meta.url));
const temporary = await mkdtemp(join(tmpdir(), 'any-cleaner-manager-'));
after(() => rm(temporary, { recursive: true, force: true }));
const require = createRequire(join(root, 'package.json'));
const { build } = require('esbuild');
await build({ entryPoints: ['supabase/functions/tenouttaten-internal/delegatedManager.ts', 'src/internal/internalManagerAdapter.ts', 'src/manager/opsGateway.ts', 'src/manager/opsMapping.ts', 'src/manager/opsReadTypes.ts'].map(p => join(root,p)), outdir: temporary, bundle: true, platform: 'node', format: 'esm', outExtension: { '.js': '.mjs' }, logLevel: 'silent' });
const { createDelegatedManagerActions, mergeManagerPayloads } = await import(pathToFileURL(join(temporary,'supabase/functions/tenouttaten-internal/delegatedManager.mjs')));
const { decodeInternalManagerData, mergeInternalManagerRows } = await import(pathToFileURL(join(temporary,'src/internal/internalManagerAdapter.mjs')));
const { createOpsGraph } = await import(pathToFileURL(join(temporary,'src/manager/opsMapping.mjs')));
const { createOpsManagerGateway, OPS_STORAGE_ORIGIN } = await import(pathToFileURL(join(temporary,'src/manager/opsGateway.mjs')));
const { OPS_READ_SCHEMA } = await import(pathToFileURL(join(temporary,'src/manager/opsReadTypes.mjs')));
const uid = n => `00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const ADMIN = uid(1), CLEANER = uid(2), PROPERTY = uid(10), HOME = uid(11), TEMPLATE = uid(20), SOURCE = uid(21), JOB = uid(30), SECTION = uid(31), ITEM = uid(32), PHOTO = uid(33), LINK = uid(40), SESSION = uid(41), REQUEST = uid(50), CAPTURE = uid(51), ASSESSMENT = uid(52);
const START = '2026-12-06T01:00:00.000Z', END = '2026-12-06T02:00:00.000Z', FUTURE = '2099-01-01T00:00:00.000Z';
const HASH = 'd'.repeat(64), UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aB6kAAAAASUVORK5CYII=', 'base64');
function native(table, patch) {
  const defaults = Object.fromEntries(Object.entries(OPS_READ_SCHEMA[table]).map(([field,kind]) => [field,kind.endsWith('?') ? null : kind === 'bool' ? false : kind === 'int' || kind === 'number' ? 0 : kind === 'id' ? uid(999) : kind === 'time' ? START : kind === 'money' ? 0 : kind === 'date' ? '2026-12-06' : '']));
  return { ...defaults,...patch };
}
const nativeEmpty = () => Object.fromEntries(Object.keys(OPS_READ_SCHEMA).map(t => [t,[]]));
const payloadEmpty = () => ({ rows:nativeEmpty(),internal_sessions:[],analyzer_reports:[],analyzer_media:[],assessments:[],captures:[],journal:[] });
const fields = {
  cleaner_analyzer_requests:'id,job_id,cleaner_id,property_id,home_id,state,job_section_id,room_id,room_label,note,analysis,cleaner_view,analysis_model,analysis_attempts,analyzed_at,observation_id,issue_id,final,created_at,updated_at,submitted_at',
  cleaner_analyzer_media:'capture_id,request_id,kind,storage_path,content_type,size_bytes,device_time,created_at',
  rs_observations:'id,property_id,capture_id,room_id,text,data,model,created_at,kind,created_by,subject',
  rs_captures:'id,property_id,room_id,kind,storage_path,content_type,device_time,created_by,created_at',
};
function tables() {
  const rows = nativeEmpty();
  rows.profiles = [native('profiles',{ id:ADMIN,role:'admin',active:true,full_name:'Fixture admin' }),native('profiles',{ id:CLEANER,role:'cleaner',active:true,full_name:'Different native cleaner' })];
  rows.properties = [native('properties',{ id:PROPERTY,name:'Not Seton',timezone:'America/Edmonton',default_template_id:TEMPLATE,checkin_radius_m:100,rs_property_id:HOME,rs_link_verified_at:START })];
  rows.templates = [native('templates',{ id:TEMPLATE,kind:'cleaning',property_id:PROPERTY,name:'Actual property checklist' })];
  rows.template_sections = [native('template_sections',{ id:SOURCE,template_id:TEMPLATE,title:'Kitchen',mandatory:true })];
  rows.job_sections = [native('job_sections',{ id:SECTION,job_id:JOB,source_section_id:SOURCE,title:'Copied actual kitchen',status:'completed',completed_at:END,notes:'Saved cleaner notes' })];
  rows.job_items = [native('job_items',{ id:ITEM,job_id:JOB,job_section_id:SECTION,kind:'check',checked:true,label:'Saved task' })];
  rows.jobs = [native('jobs',{ id:JOB,property_id:PROPERTY,cleaner_id:CLEANER,status:'awaiting_qc',scheduled_start:START,scheduled_end:END,external_source:'seed',external_id:SESSION,updated_at:END,checked_in_at:null,checked_out_at:END,submitted_at:END,checkin_verification:'not_checked',checkout_verification:'not_checked',pay_type:'flat',payment_status:'unpaid',offer_status:'accepted',created_by:ADMIN })];
  rows.photos = [native('photos',{ id:PHOTO,property_id:PROPERTY,job_id:JOB,job_section_id:SECTION,photo_type:'completed',storage_path:`${JOB}/${PHOTO}.jpg`,uploaded_at:END })];
  rows.app_settings = [native('app_settings',{ id:1,late_grace_min:15,max_gps_accuracy_m:100 })];
  Object.assign(rows,{
    tenouttaten_internal_links:[{ id:LINK,property_id:PROPERTY,cleaner_id:CLEANER,active:true,expires_at:FUTURE,launch_kind:'admin_job',launched_by:ADMIN,key_hash:'DO-NOT-RETURN-KEY' }],
    tenouttaten_internal_sessions:[{ id:SESSION,link_id:LINK,job_id:JOB,expires_at:FUTURE,checked_in_at:START,checked_out_at:END,review_notes:[{ decision:'corrections',note:'Saved real QC note',at:END }],created_at:START,checkin_lat:51.1,checkin_lng:-114.1,checkin_accuracy_m:8,checkin_gps_captured_at:START,checkout_lat:51.2,checkout_lng:-114.2,checkout_accuracy_m:9,checkout_gps_captured_at:END,token_hash:HASH,admin_token_hash:'DO-NOT-RETURN-ADMIN-HASH',sms_attempts:['DO-NOT-RETURN-SMS'] }],
    tenouttaten_internal_uploads:[],rs_properties:[{ id:HOME }],cleaner_analyzer_requests:[],cleaner_analyzer_media:[],rs_observations:[],rs_captures:[],
  });
  return rows;
}
function analyzer(rows) {
  const path = `cleaning/${JOB}/${CLEANER}/${REQUEST}/${CAPTURE}.jpg`;
  rows.cleaner_analyzer_requests.push({ id:REQUEST,job_id:JOB,cleaner_id:CLEANER,property_id:PROPERTY,home_id:HOME,state:'submitted',job_section_id:SECTION,room_id:null,room_label:'Actual kitchen',note:'Actual finding',analysis:{ summary:'Saved analyzer finding' },cleaner_view:{ summary:'Saved cleaner view' },analysis_model:'stored-model',analysis_attempts:1,analyzed_at:END,observation_id:ASSESSMENT,issue_id:null,final:{ summary:'Final actual result' },created_at:START,updated_at:END,submitted_at:END,media_version:1,analyzed_version:1,attached_to_existing:false });
  rows.cleaner_analyzer_media.push({ capture_id:CAPTURE,request_id:REQUEST,kind:'photo',storage_path:path,content_type:'image/jpeg',size_bytes:png.length,device_time:START,created_at:START });
  rows.rs_observations.push({ id:ASSESSMENT,property_id:HOME,capture_id:CAPTURE,room_id:null,text:'Actual stored assessment',data:{ actual:true },model:'stored-model',created_at:END,kind:'cleaning',created_by:CLEANER,subject:null });
  rows.rs_captures.push({ id:CAPTURE,property_id:HOME,room_id:null,kind:'photo',storage_path:path,content_type:'image/jpeg',device_time:START,created_by:CLEANER,created_at:START });
  rows.tenouttaten_internal_uploads.push({ id:uid(70),session_id:SESSION,bucket:'rs-media',path,size_bytes:png.length,content_type:'image/jpeg',request_id:REQUEST });
  return path;
}
function fixture(rows = tables(), options = {}) {
  const state = { active:true,...options }, calls = { reads:[],guard:0,rpc:[],signed:[],info:[],edge:[] };
  const demand = (ok,message,code='INVALID_REQUEST',status=400) => { if (!ok) throw Object.assign(new Error(message),{ code,status }); };
  const guard = async () => { calls.guard++; demand(state.active,'Administrator revoked.','SIGN_IN',401); };
  class Query {
    constructor(table) { this.table=table; this.filters=[]; this.bounds=null; }
    select(columns,opts) { this.columns=columns.split(',');this.count=opts?.count;return this; }
    eq(k,v) { this.filters.push(r=>r[k]===v);return this; }
    is(k,v) { return this.eq(k,v); }
    in(k,values) { this.filters.push(r=>values.includes(r[k]));return this; }
    or(expression) { const values=expression.match(/property_id\.in\.\(([^)]*)\)/)?.[1].split(',') ?? [];this.filters.push(r=>r.property_id===null || values.includes(r.property_id));return this; }
    order(k) { this.key=k;return this; }
    range(a,b) { this.bounds=[a,b];return this; }
    limit(n) { this.limitValue=n;return this; }
    abortSignal() { return this; }
    maybeSingle() { this.single=true;return this; }
    async result() {
      calls.reads.push({table:this.table,columns:this.columns,bounds:this.bounds,count:this.count});
      await state.beforeRead?.(this,rows,calls);
      if (state.failTable===this.table) return { data:null,count:null,error:{ message:'fixture DB error' } };
      let selected=[...(rows[this.table] ?? [])].filter(r=>this.filters.every(f=>f(r))).sort((a,b)=>String(a[this.key ?? 'id']).localeCompare(String(b[this.key ?? 'id'])));
      const count=selected.length;
      if (this.bounds) selected=selected.slice(this.bounds[0],this.bounds[1]+1);
      if (this.limitValue) selected=selected.slice(0,this.limitValue);
      if (state.cap && this.bounds) selected=selected.slice(0,state.cap);
      if (state.duplicateTable===this.table && this.bounds?.[0]>0) selected=rows[this.table].slice(0,selected.length);
      const data=selected.map(r=>Object.fromEntries(this.columns.map(c=>[c,r[c]])));
      await state.afterRead?.(this,rows,calls);
      return { data:this.single ? data[0] ?? null : data,count:state.noCount===this.table ? null : state.changeCount?.(this,count) ?? count,error:null };
    }
    then(resolve,reject) { return this.result().then(resolve,reject); }
  }
  const svc = { from:table=>new Query(table),storage:{ from:bucket=>({
    async info(path) { calls.info.push({bucket,path});await state.afterInfo?.();return {data:{ name:path,bucketId:bucket,size:state.infoSize ?? png.length,contentType:'image/jpeg' },error:null}; },
    async createSignedUrl(path,seconds) { calls.signed.push({bucket,path,seconds});await state.afterSign?.();return { data:{ signedUrl:`${OPS_STORAGE_ORIGIN}/storage/v1/object/sign/${bucket}/${path}?token=FIXTURE` },error:null }; },
  }) } };
  const one=async (table,columns,filters) => { let q=svc.from(table).select(columns);for(const [k,v]of Object.entries(filters))q=q.eq(k,v);return (await q.limit(1).maybeSingle()).data; };
  const call=async (name,args) => {
    calls.rpc.push({name,args});assert.equal(name,'tenouttaten_internal_review');await state.beforeReview?.();
    const session=rows.tenouttaten_internal_sessions.find(s=>s.token_hash===args.p_token_hash), job=rows.jobs.find(j=>j.id===args.p_job);
    demand(session && job && job.updated_at===args.p_expected && job.status==='awaiting_qc','CAS refused.','CONFLICT',409);
    job.status=args.p_decision==='approve'?'approved':'corrections_required';job.updated_at=new Date(Date.parse(job.updated_at)+1).toISOString();session.review_notes.push({decision:args.p_decision,note:args.p_note,at:job.updated_at});
    await state.afterReview?.();return {ok:true,job_id:job.id,status:job.status,updated_at:job.updated_at,token_hash:HASH};
  };
  const api=createDelegatedManagerActions({svc,call,one,demand,id:v=>typeof v==='string'&&UUID.test(v),dbError:e=>{throw new Error(e.message);},fields});
  return {rows,state,calls,api,guard,svc};
}
const read = async f => (await f.api.snapshot(f.guard)).data;
const reviewBody = () => ({job_id:JOB,expected_updated_at:END,decision:'approve',note:'Fixture explicit QC'});
const noSecrets = value => assert.doesNotMatch(JSON.stringify(value),/DO-NOT-RETURN|token_hash|admin_token_hash|key_hash|sms_attempts|access_token|"secret"/);

test('offline: any actual property/cleaner returns native snapshot, session GPS/reviews and saved Analyzer records without secrets',async()=>{
  const f=fixture();analyzer(f.rows);const data=await read(f), decoded=decodeInternalManagerData(data);
  assert.equal(data.rows.properties[0].name,'Not Seton');assert.equal(data.rows.profiles[0].id,CLEANER);
  assert.equal(data.internal_sessions[0].launched_by,ADMIN);assert.equal(data.internal_sessions[0].checkin_lat,51.1);
  assert.equal(decoded.sessions[0].review_notes[0].note,'Saved real QC note');assert.equal(decoded.sessions[0].checkin.accuracyMetres,8);
  assert.equal(decoded.reports[0].analysis.summary,'Saved analyzer finding');assert.equal(decoded.reports[0].assessments[0].text,'Actual stored assessment');assert.equal(decoded.reports[0].captures[0].id,CAPTURE);
  assert.deepEqual([...decoded.internalJobIds],[JOB]);assert.deepEqual([...decoded.delegatedJobIds],[JOB]);assert.equal(data.rows.app_settings[0].id,1);noSecrets(data);
  assert.ok(f.calls.guard>f.calls.reads.length*2);assert.equal(f.calls.rpc.length,0);assert.ok(f.calls.reads.filter(r=>r.bounds).every(r=>r.count==='exact'&&r.bounds[1]-r.bounds[0]===199));
});
test('offline: explicitly admin-issued is_test cleaner gets only the exact verified null-checkin exception',async()=>{
  const f=fixture();f.rows.profiles[1].is_test=true;const data=await read(f), decoded=decodeInternalManagerData(data);
  assert.doesNotThrow(()=>createOpsGraph(decoded.rows,decoded.internalJobIds,decoded.delegatedJobIds));
  assert.throws(()=>createOpsGraph(decoded.rows,decoded.internalJobIds),/timestamp relationship/);
  const legacy=structuredClone(data);delete legacy.internal_sessions[0].launch_kind;assert.throws(()=>decodeInternalManagerData(legacy),/verified internal job/);
  assert.throws(()=>decodeInternalManagerData(data,{property_id:PROPERTY,cleaner_id:CLEANER,job_id:JOB}),/verified internal job/);
});
test('offline: marker alone or swapped session/property/cleaner/issuer/home metadata cannot qualify a delegated job',async()=>{
  const data=await read(fixture());
  for(const field of ['id','link_id','launched_by','home_id','property_id','cleaner_id']){
    const copy=structuredClone(data);delete copy.internal_sessions[0][field];assert.throws(()=>decodeInternalManagerData(copy),/could not be read completely/,field);
  }
  for(const field of ['id','property_id','cleaner_id']){const copy=structuredClone(data);copy.internal_sessions[0][field]=uid(888);assert.throws(()=>decodeInternalManagerData(copy),/admin-issued internal job/);}
});
test('offline: missing real Analyzer home stays null and does not fabricate Seton or hide the native job',async()=>{
  const f=fixture();f.rows.properties[0].rs_property_id=null;f.rows.properties[0].rs_link_verified_at=null;f.rows.rs_properties=[];
  const data=await read(f);assert.equal(data.internal_sessions[0].home_id,null);assert.equal(decodeInternalManagerData(data).rows.jobs[0].id,JOB);
});
test('offline: expired/inactive links retain saved history but cannot be revived for QC',async()=>{
  const f=fixture();f.rows.tenouttaten_internal_links[0].active=false;f.rows.tenouttaten_internal_links[0].expires_at=START;f.rows.tenouttaten_internal_sessions[0].expires_at=START;
  assert.equal((await read(f)).rows.jobs.length,1);await assert.rejects(f.api.review(reviewBody(),f.guard),/cannot be revived/);assert.equal(f.calls.rpc.length,0);
});
test('offline: fresh guard is mandatory before any read and rechecked after each completed database read',async()=>{
  const f=fixture();await assert.rejects(f.api.snapshot(undefined),/administrator authentication/);assert.equal(f.calls.reads.length,0);
  f.state.afterRead=()=>{f.state.active=false;};await assert.rejects(read(f),/Administrator revoked/);assert.equal(f.calls.reads.length,1);
});
test('offline: partial count/capped pagination, changed counts, duplicate pages and row bounds fail closed',async()=>{
  for(const options of [{cap:1},{noCount:'profiles'}]){const rows=tables();rows.job_items.push({...rows.job_items[0],id:uid(34)});const f=fixture(rows,options);await assert.rejects(read(f),/incomplete/);}
  const many=tables();many.job_items=Array.from({length:201},(_,i)=>({...many.job_items[0],id:uid(1000+i)}));
  for(const options of [{duplicateTable:'job_items'},{changeCount:(q,count)=>q.table==='job_items'&&q.bounds?.[0]>0?count+1:count}])await assert.rejects(read(fixture(structuredClone(many),options)),/incomplete/);
  const f=fixture();f.state.changeCount=(q,count)=>q.table==='tenouttaten_internal_links'?501:count;await assert.rejects(read(f),/bounded read/);
});
test('offline: seed/session/link identity and current home are revalidated, never filtered into a successful partial snapshot',async()=>{
  for(const mutate of [r=>r.jobs[0].external_source='hospitable',r=>r.jobs[0].external_id=uid(998),r=>r.jobs[0].cleaner_id=ADMIN,r=>r.tenouttaten_internal_links[0].launched_by=null]){const f=fixture();mutate(f.rows);await assert.rejects(read(f),/incomplete/);}
  const f=fixture();let properties=0;f.state.afterRead=(q,r)=>{if(q.table==='properties'&&++properties===1)r.properties[0].rs_property_id=null;};await assert.rejects(read(f),/incomplete/);
});
test('offline: Analyzer home, cleaner, section, assessment and capture must all match the exact actual job',async()=>{
  for(const mutate of [r=>r.cleaner_analyzer_requests[0].home_id=uid(998),r=>r.cleaner_analyzer_requests[0].cleaner_id=ADMIN,r=>r.cleaner_analyzer_requests[0].job_section_id=uid(998),r=>r.rs_observations[0].created_by=ADMIN,r=>r.rs_captures[0].property_id=uid(998)]){const f=fixture();analyzer(f.rows);mutate(f.rows);await assert.rejects(read(f),/incomplete/);}
});
test('offline: service-only QC uses the existing internal review with a selected server-local hash and returns only acknowledgement fields',async()=>{
  const f=fixture(), saved=await f.api.review(reviewBody(),f.guard);assert.equal(saved.data.status,'approved');assert.deepEqual(Object.keys(saved.data).sort(),['job_id','ok','status','updated_at']);noSecrets(saved);
  assert.equal(f.calls.rpc[0].name,'tenouttaten_internal_review');assert.equal(f.calls.rpc[0].args.p_token_hash,HASH);assert.equal(f.rows.tenouttaten_internal_sessions[0].review_notes.at(-1).note,'Fixture explicit QC');
});
test('offline: QC returns null for legacy jobs and fails on changed authority after a committed service call',async()=>{
  const f=fixture();assert.equal(await f.api.review({...reviewBody(),job_id:uid(998)},f.guard),null);assert.equal(f.calls.rpc.length,0);
  f.state.afterReview=()=>{f.state.active=false;};await assert.rejects(f.api.review(reviewBody(),f.guard),/Administrator revoked/);assert.equal(f.rows.jobs[0].status,'approved');
});
test('offline: historical actual Analyzer private files remain readable without asserting or reviving their expired capability',async()=>{
  const f=fixture(),path=analyzer(f.rows);f.rows.tenouttaten_internal_links[0].active=false;f.rows.tenouttaten_internal_links[0].expires_at=START;
  const signed=await f.api.download({bucket:'rs-media',path},f.guard);assert.match(signed.data.signedUrl,/token=FIXTURE$/);assert.equal(f.calls.signed[0].seconds,120);assert.equal(f.calls.rpc.length,0);noSecrets(signed);
});
test('offline: actual native pre-conversion evidence is downloadable by its exact stored photo association, not same-cleaner ownership',async()=>{
  const f=fixture(),path=f.rows.photos[0].storage_path;
  assert.ok((await f.api.download({bucket:'job-photos',path},f.guard)).data.signedUrl);
  assert.equal(await f.api.download({bucket:'job-photos',path:`${JOB}/${uid(998)}.jpg`},f.guard),null);
  assert.equal(f.calls.signed.length,1);
});
test('offline: Analyzer ledger mismatches, metadata size changes, path traversal and role revocation cannot sign a file',async()=>{
  for(const mutate of [f=>f.rows.tenouttaten_internal_uploads[0].session_id=uid(998),f=>f.state.infoSize=png.length+1,f=>f.state.afterInfo=()=>{f.state.active=false;}]){const f=fixture(),path=analyzer(f.rows);mutate(f);await assert.rejects(f.api.download({bucket:'rs-media',path},f.guard));assert.equal(f.calls.signed.length,0);}
  const f=fixture();await assert.rejects(f.api.download({bucket:'job-photos',path:`${JOB}/../secret.jpg`},f.guard),/Invalid private/);
});
test('offline: actual property hero and attached checklist references sign only their positively scoped native pointers',async()=>{
  const f=fixture(),hero=`${PROPERTY}/hero.jpg`,reference=`${PROPERTY}/reference.jpg`;
  f.rows.properties[0].photo_path=hero;f.rows.reference_photos.push(native('reference_photos',{id:uid(90),section_id:SOURCE,property_id:PROPERTY,storage_path:reference,media_kind:'photo'}));
  for(const path of [hero,reference])assert.ok((await f.api.download({bucket:'reference-photos',path},f.guard)).data.signedUrl);
  assert.equal(await f.api.download({bucket:'reference-photos',path:`${uid(998)}/hero.jpg`},f.guard),null);
});
test('offline: payload merge deduplicates native IDs, preserves numeric settings IDs and enforces aggregate bounds',async()=>{
  const data=await read(fixture()),old=payloadEmpty();old.rows.properties=[{...data.rows.properties[0],name:'Old value'}];old.rows.app_settings=[{...data.rows.app_settings[0]}];
  const merged=mergeManagerPayloads(old,data);assert.equal(merged.rows.properties.length,1);assert.equal(merged.rows.properties[0].name,'Not Seton');assert.equal(merged.rows.app_settings[0].id,1);assert.equal(typeof merged.rows.app_settings[0].id,'number');
  assert.equal(mergeInternalManagerRows(data.rows,decodeInternalManagerData(data)).jobs.length,1);
  const tooMany=payloadEmpty();tooMany.rows.jobs=Array.from({length:10001},(_,i)=>({id:uid(i+2000)}));assert.throws(()=>mergeManagerPayloads(tooMany),/bounded read/);
});
function gateway(f) {
  const client={...f.svc,auth:{getUser:async()=>({data:{user:{id:ADMIN}},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},rpc(name){return {abortSignal(){return this;},then(resolve,reject){return Promise.resolve({data:name==='is_admin'?f.state.active:[],error:null}).then(resolve,reject);}}},functions:{async invoke(name,{body}){assert.equal(name,'tenouttaten-internal');f.calls.edge.push(body.action);try{const data=body.action==='admin_manager_snapshot'?await f.api.snapshot(f.guard):body.action==='admin_manager_review'?await f.api.review(body,f.guard):await f.api.download(body,f.guard);return {data,error:null};}catch(error){return {data:null,error:{context:{status:error.status}}};}}}};
  return createOpsManagerGateway(client);
}
test('offline: deactivating the issued cleaner revokes review but preserves dashboard clocks, Analyzer history and private files',async()=>{
  const f=fixture(),path=analyzer(f.rows);f.rows.profiles.find(p=>p.id===CLEANER).active=false;f.rows.tenouttaten_internal_links[0].active=false;
  const data=await read(f),decoded=decodeInternalManagerData(data);assert.equal(decoded.sessions[0].reviewable,false);assert.equal(decoded.reports[0].captures[0].created_by,CLEANER);
  const api=gateway(f);try{const result=await api.getSnapshot();assert.equal(result.ok,true,result.error);const job=result.value.jobs.find(j=>j.id===JOB);assert.equal(job.canReview,false);assert.equal(job.recordedAttendance.checkin.latitude,51.1);assert.equal(job.actualAnalyzerReports[0].analysis.summary,'Saved analyzer finding');}finally{api.dispose();}
  assert.ok((await f.api.download({bucket:'rs-media',path},f.guard)).data.signedUrl);await assert.rejects(f.api.review(reviewBody(),f.guard),/cannot be revived/);assert.equal(f.calls.rpc.length,0);
});
test('offline: revoked same-job cleaner reassignment retains actual current assignment and exact original Analyzer owner without granting live review',async()=>{
  const f=fixture(),path=analyzer(f.rows),next=uid(3);f.rows.profiles.push(native('profiles',{id:next,role:'cleaner',active:true,full_name:'Current assignee'}));f.rows.jobs[0].cleaner_id=next;f.rows.tenouttaten_internal_links[0].active=false;
  const data=await read(f),decoded=decodeInternalManagerData(data);assert.equal(data.rows.jobs[0].cleaner_id,next);assert.equal(data.internal_sessions[0].cleaner_id,next);assert.equal(data.internal_sessions[0].issued_cleaner_id,CLEANER);assert.equal(data.internal_sessions[0].scope_active,false);assert.equal(decoded.reports[0].captures[0].created_by,CLEANER);
  assert.ok((await f.api.download({bucket:'rs-media',path},f.guard)).data.signedUrl);await assert.rejects(f.api.review(reviewBody(),f.guard),/cannot be revived/);
  const api=gateway(f);try{const result=await api.getSnapshot();assert.equal(result.ok,true,result.error);assert.equal(result.value.jobs.find(j=>j.id===JOB).canReview,false);}finally{api.dispose();}
  const invalid=structuredClone(data);invalid.internal_sessions[0].scope_active=true;assert.throws(()=>decodeInternalManagerData(invalid),/historical cleaner/);
});
test('offline: existing Manager Dashboard merges, decorates and reviews the real delegated job using the admin internal QC path',async()=>{
  const f=fixture();analyzer(f.rows);const api=gateway(f);
  try{
    const result=await api.getSnapshot();assert.equal(result.ok,true,result.error);const job=result.value.jobs.find(j=>j.id===JOB);
    assert.equal(job.internalTesting,true);assert.equal(job.rooms[0].notes,'Saved cleaner notes');assert.equal(job.recordedAttendance.checkin.latitude,51.1);assert.equal(job.actualAnalyzerReports[0].analysis.summary,'Saved analyzer finding');assert.equal(job.canReview,true);
    const reviewed=await api.review({jobId:JOB,expectedRevision:`ops-current:${END}`,status:'approved',note:'Gateway fixture QC'});assert.equal(reviewed.ok,true,reviewed.error);assert.ok(f.calls.edge.includes('admin_manager_review'));assert.equal(f.calls.rpc[0].name,'tenouttaten_internal_review');
  }finally{api.dispose();}
});
test('offline source/SQL contract: new scope is explicit, manager invocation is admin-only, old Seton links are separate and no extra reporting tables exist',async()=>{
  const sql=await readFile(join(root,'supabase/migrations/20261206095000_tenouttaten_any_cleaner_testing.sql'),'utf8');
  const legacy=await readFile(join(root,'supabase/functions/tenouttaten-internal/manager.ts'),'utf8');
  const edge=await readFile(join(root,'supabase/functions/tenouttaten-internal/index.ts'),'utf8');
  const source=await readFile(join(root,'supabase/functions/tenouttaten-internal/delegatedManager.ts'),'utf8');
  assert.match(sql,/launch_kind text not null default 'seton_invite'/);assert.match(sql,/launched_by uuid references public\.profiles/);assert.match(sql,/'admin_job',v_actor/);assert.match(sql,/'launch_kind',l\.launch_kind,'launched_by',l\.launched_by/);
  assert.match(legacy,/eq\('launch_kind', 'seton_invite'\)/);
  assert.match(edge,/async function invitationManager\(s: Scope\)[^]*?demand\(s\.launch_kind === 'seton_invite'/);
  assert.match(edge,/original\?\.token_hash === currentHash\(s\)/);
  assert.match(edge,/if\(\['manager_snapshot','manager_download','manager_review','review'\]\.includes\(b\.action\)\) await invitationManager\(s\)/);
  assert.doesNotMatch(source,/\.insert\(|\.update\(|\.delete\(|\.upsert\(|generateLink|verifyOtp|sendSms|createUser|select\(['"]\*/);
  assert.match(source,/await adminGuard\(\)[^]*?await call\('tenouttaten_internal_review'/);
});
