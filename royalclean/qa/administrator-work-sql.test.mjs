import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

// Offline only. Never connects to Supabase or applies SQL to a live database.
// Run: node --test qa/administrator-work-sql.test.mjs
// Optional module override: PGLITE_MODULE=/absolute/path/to/pglite/dist/index.js
// Missing PGlite is a hard failure, not a silently skipped database test.
const migration = await readFile(new URL('../supabase/migrations/20261206103500_tenouttaten_administrator_work.sql', import.meta.url), 'utf8');
const baselineText = await readFile(new URL('./administrator-work/native-baseline.json', import.meta.url), 'utf8');
const baseline = JSON.parse(baselineText);
const sha256 = text => createHash('sha256').update(text).digest('hex');
const stripComments = text => text.replace(/--[^\n]*/g, '');
const sql = stripComments(migration);
const replacements = ['job_editable_by_me', 'check_in', 'finish_clean', 'clock_out_incomplete', 'submit_supply_run', 'ca_eligible', 'ca_readable'];
const baselineFunctions = new Map([
  ...baseline.initial_functions,
  ...baseline.enums_and_dependencies.filter(row => row.kind === 'function').map(row => ({ ...row, proname: row.name })),
  ...baseline.uuid_dependency, ...baseline.work_dependencies, ...baseline.functions,
].map(row => [row.proname, row]));
const newFunctions = new Map([...migration.matchAll(/create(?: or replace)? function public\.(\w+)\([^]*?\$function\$[^]*?\$function\$\s*;/gi)].map(match => [match[1], match[0]]));

test('definition-only bounded migration changes only seven reviewed work helpers plus the new actor RPC', () => {
  assert.deepEqual([...newFunctions.keys()], [...replacements, 'tenouttaten_manager_work_actors']);
  assert.doesNotMatch(sql, /\b(?:create|alter|drop)\s+(?:table|policy|trigger|schema|type)|\bexecute\b\s+(?:format|'|\")|pg_get_functiondef|pg_proc|set_config|request\.jwt|impersonat/i);
  assert.doesNotMatch(sql, /(?:update|insert into|delete from)\s+public\.(?:profiles|audit_log|rs_contacts|app_settings)|set\s+cleaner_id|service_role\s*,?\s*authenticated/i);
  assert.doesNotMatch(sql, /create or replace function public\.(?:is_assigned|is_admin|ca_lock|ca_status|ca_receipts|ca_start|ca_submit|ca_upload_allowed|ca_practice)\b/i);
  assert.match(sql, /cardinality\(p_jobs\), 0\) > 200/);
  assert.match(sql, /where id = any\(p_jobs\) order by id limit 200/);
  assert.equal((newFunctions.get('tenouttaten_manager_work_actors').match(/limit 1\b/g) || []).length, 2);
  assert.match(sql, /revoke all on function public\.tenouttaten_manager_work_actors\(uuid\[\]\) from public, anon, authenticated, service_role/);
  assert.match(sql, /grant execute on function public\.tenouttaten_manager_work_actors\(uuid\[\]\) to authenticated/);
});

test('saved actual native definitions are hashed and changed functions keep exact native signature/defaults and security configuration', () => {
  assert.equal(sha256(baselineText), 'd75085c7ca3caa4cf9306f5f92c0f0f2ab9bef16d2e7814cb8903da56ca0fc4a');
  for (const group of Object.values(baseline).filter(Array.isArray)) {
    for (const row of group) if (row.definition_sha256) assert.equal(sha256(row.definition), row.definition_sha256);
  }
  for (const name of replacements) {
    const original = baselineFunctions.get(name).definition;
    assert.equal(newFunctions.get(name).split('AS $function$')[0], original.split('AS $function$')[0]);
    assert.match(newFunctions.get(name), /SECURITY DEFINER\n SET search_path TO ''/);
  }
  const checkin = newFunctions.get('check_in');
  assert.match(checkin, /v_practice := not v_admin and/);
  assert.equal((checkin.match(/if not v_admin and not v_practice and v_now/g) || []).length, 2);
  for (const name of ['check_in', 'finish_clean', 'clock_out_incomplete']) {
    assert.match(newFunctions.get(name), /for update/);
    assert.match(newFunctions.get(name), /public\.is_admin\(\) or public\.is_assigned\(p_job_id\)/);
    assert.match(newFunctions.get(name), /where id = auth\.uid\(\)/);
  }
});

let PGlite;
const candidates = [process.env.PGLITE_MODULE, process.argv[2]];
try { candidates.push(createRequire(import.meta.url).resolve('@electric-sql/pglite')); } catch {}
candidates.push('/home/ubuntu/pg-fixture/node_modules/@electric-sql/pglite/dist/index.js', '/tmp/manual-property-sql-test/node_modules/@electric-sql/pglite/dist/index.js');
for (const path of candidates.filter(Boolean)) {
  try { await access(path); ({ PGlite } = await import(pathToFileURL(path).href)); if (PGlite) break; } catch (error) { if (process.env.PGLITE_MODULE === path) throw error; }
}
assert.ok(PGlite, 'PGlite is required: supply PGLITE_MODULE pointing to an installed @electric-sql/pglite entry point; no dynamic tests were skipped.');

const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ADMIN = id(99), OTHER_ADMIN = id(94), CLEANER = id(98), OTHER = id(97), INACTIVE = id(96), TEST_CLEANER = id(95);
const JOB = id(100), PROP = id(10), HOME = id(20), SECTION = id(200), ITEM = id(300);
const one = async (db, query, params = []) => (await db.query(query, params)).rows[0];
const value = async (db, query, params = []) => (await one(db, query, params)).value;
async function actor(db, user = ADMIN, role = 'authenticated') {
  await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role',$2,false)", [user || '', role || '']);
}
async function roleCall(db, role, query, params = []) {
  await db.exec(`set role ${role}`);
  try { return await db.query(query, params); } finally { await db.exec('reset role'); }
}
async function job(db, jobId = JOB, status = 'scheduled', cleaner = CLEANER, start = "now()+interval '2 days'", end = "now()+interval '2 days 4 hours'") {
  await db.query(`insert into public.jobs(id,property_id,cleaner_id,status,scheduled_start,scheduled_end) values($1,$2,$3,$4,${start},${end})`, [jobId, PROP, cleaner, status]);
}
const checkIn = (db, jobId = JOB, lat = 53, lng = -113, accuracy = 10, reason = null) => value(db, 'select public.check_in($1,$2,$3,$4,$5) as value', [jobId, lat, lng, accuracy, reason]);
const finish = (db, jobId = JOB, readiness = 'guest_ready', note = null, checklist = { doors_locked: true }) => value(db, 'select public.finish_clean($1,53,-113,10,$2,$3,$4::jsonb) as value', [jobId, readiness, note, JSON.stringify(checklist)]);
const incomplete = (db, reason = 'The water supply was turned off.', consent = true, jobId = JOB) => value(db, 'select public.clock_out_incomplete($1,null,null,null,$2,$3) as value', [jobId, reason, consent]);
const actors = (db, jobs = [JOB]) => value(db, 'select public.tenouttaten_manager_work_actors($1::uuid[]) as value', [jobs]);

async function fixture() {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create schema auth; create schema storage;
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('role',nullif(current_setting('request.jwt.claim.role',true),'')) $$;
      grant usage on schema auth to anon,authenticated,service_role;
      create table auth.users(id uuid primary key);
    `);
    for (const row of baseline.enums_and_dependencies.filter(row => row.kind === 'enum')) {
      await db.exec(`create type public.${row.name} as enum (${JSON.parse(row.definition).map(label => `'${label}'`).join(',')});`);
    }
    const tables = new Map();
    for (const column of [...baseline.columns, ...baseline.extra_columns, ...baseline.inventory_columns]) {
      if (!tables.has(column.table_name)) tables.set(column.table_name, []);
      tables.get(column.table_name).push(column);
    }
    for (const [name, columns] of tables) {
      const defs = columns.map(c => {
        if (name === 'audit_log' && c.column_name === 'id') return 'id bigint generated always as identity primary key';
        return `${c.column_name} ${c.data_type}${c.column_default ? ` default ${c.column_default}` : ''}${c.not_null ? ' not null' : ''}${c.column_name === 'id' || (name === 'cleaner_analyzer_media' && c.column_name === 'capture_id') ? ' primary key' : ''}`;
      });
      await db.exec(`create table public.${name}(${defs.join(',')});`);
    }
    await db.exec(`create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,metadata jsonb,created_at timestamptz default now());
      alter table public.profiles add foreign key(id) references auth.users(id);
      alter table public.jobs add foreign key(cleaner_id) references public.profiles(id);
      alter table public.cleaner_analyzer_requests add foreign key(cleaner_id) references public.profiles(id);
      alter table public.cleaner_analyzer_media add foreign key(request_id) references public.cleaner_analyzer_requests(id);
      alter table public.supply_runs add foreign key(cleaner_id) references public.profiles(id);
      alter table public.rs_captures add foreign key(created_by) references public.profiles(id);
      alter table public.rs_observations add foreign key(created_by) references public.profiles(id);
      create index audit_entity_idx on public.audit_log(entity,entity_id,created_at);
      -- Fixture doubles ONLY: notification delivery and internal-map exclusion.
      -- Actual native work, analyzer, distance, checklist, audit and ACL bodies run below.
      create table public.fixture_notifications(kind text,title text,body text,job_id uuid,actor_id uuid);
      create function public.notify_admins(p_kind text,p_title text,p_body text,p_job uuid) returns void language sql as $$ insert into public.fixture_notifications values(p_kind,p_title,p_body,p_job,auth.uid()) $$;
      create function public.tenouttaten_internal_mapped_job(p_job uuid) returns boolean language sql stable as $$ select false $$;
    `);
    const order = ['is_admin','is_active_user','is_assigned','distance_m','try_uuid','job_editable_by_me','ca_practice','ca_readable','ca_eligible','ca_receipt','ca_section_rooms','ca_lock',
      'ca_start','ca_status','ca_receipts','ca_invalidate','ca_add_media','ca_remove_media','ca_resolve_room','ca_analysis_begin','ca_analysis_finish','ca_analysis_failed','ca_submit','ca_discard','ca_context','ca_upload_allowed','ca_open_issues',
      'ca_cleanup_done','ca_cleanup_list',
      'audit_row_change','check_in','finish_clean','clock_out_incomplete','submit_supply_run','section_missing','toggle_job_item','complete_section','mark_section_na','save_section_notes','register_photo','remove_photo','report_issue','save_supply_counts','submit_kdabra'];
    for (const name of order) {
      const original = baselineFunctions.get(name);
      assert.ok(original, `Missing actual native baseline ${name}`);
      await db.exec(original.definition + ';');
      const signature = original.signature || (await one(db, 'select p.oid::regprocedure::text as signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname=$1 and p.proname=$2 limit 1', ['public', name])).signature;
      await db.exec(`revoke all on function public.${signature} from public,anon,authenticated,service_role;`);
      const entries = original.acl.slice(1,-1).split(',');
      for (const entry of entries) {
        const [grantee, rights] = entry.split('=');
        if (rights.includes('X')) await db.exec(`grant execute on function public.${signature} to ${grantee || 'public'};`);
      }
    }
    await db.exec('create trigger jobs_audit after insert or update or delete on public.jobs for each row execute function public.audit_row_change();');
    const before = (await db.query("select p.proname,p.proacl::text as acl,pg_get_functiondef(p.oid) as definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' order by p.proname limit 100")).rows;
    await db.exec(migration);
    db.nativeBefore = before;
    await actor(db);
    for (const [user, userRole, active, isTest, name] of [[ADMIN,'admin',true,false,'Actual administrator'],[OTHER_ADMIN,'admin',true,false,'Other administrator'],[CLEANER,'cleaner',true,false,'Assigned cleaner'],[OTHER,'cleaner',true,false,'Other cleaner'],[INACTIVE,'admin',false,false,'Inactive administrator'],[TEST_CLEANER,'cleaner',true,true,'Assigned practice cleaner']]) {
      await db.query('insert into auth.users(id) values($1)', [user]);
      await db.query('insert into public.profiles(id,role,active,is_test,full_name) values($1,$2,$3,$4,$5)', [user,userRole,active,isTest,name]);
    }
    await db.query('insert into public.rs_properties(id,name) values($1,$2)', [HOME,'Native linked home']);
    await db.query('insert into public.properties(id,name,lat,lng,rs_property_id) values($1,$2,53,-113,$3)', [PROP,'Selected native property',HOME]);
    await db.exec('insert into public.app_settings(id,cleaner_analyzer) values(1,true);');
    await job(db);
    return db;
  } catch (error) { await db.close(); throw error; }
}

const dbTest = (name, run) => test(`isolated PostgreSQL: ${name}`, async () => {
  const db = await fixture(); try { await run(db); } finally { await db.close(); }
});

dbTest('compiles actual bodies, retains all existing ACLs and leaves is_assigned and strict request-ownership functions unchanged', async db => {
  const after = (await db.query("select p.proname,p.proacl::text as acl,pg_get_functiondef(p.oid) as definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' order by p.proname limit 100")).rows;
  for (const original of db.nativeBefore) {
    const current = after.find(row => row.proname === original.proname);
    assert.equal(current.acl, original.acl, original.proname);
    if (!replacements.includes(original.proname)) assert.equal(current.definition, original.definition, original.proname);
  }
  assert.equal(await value(db, 'select public.is_assigned($1) as value',[JOB]),false);
  await actor(db,CLEANER); assert.equal(await value(db,'select public.is_assigned($1) as value',[JOB]),true);
});

dbTest('admin never gets assigned test/seed fake GPS verification, and truthful manual check-in uses real server time and actual actor', async db => {
  await db.query("update public.jobs set cleaner_id=$1,external_source='seed' where id=$2",[TEST_CLEANER,JOB]);
  assert.equal((await checkIn(db,JOB,null,null,null)).ok,false);
  assert.equal((await one(db,'select status from public.jobs where id=$1',[JOB])).status,'scheduled');
  const result = await checkIn(db,JOB,null,null,null,'Location permission was unavailable on this device.');
  assert.equal(result.ok,true); assert.equal(result.verified,false);
  const row = await one(db,'select cleaner_id,status,checkin_verification,checkin_manual_reason,checked_in_at < scheduled_start as real_time,abs(extract(epoch from (now()-checked_in_at)))<10 as recent from public.jobs where id=$1',[JOB]);
  assert.equal(row.cleaner_id,TEST_CLEANER); assert.equal(row.checkin_verification,'manual_pending'); assert.equal(row.real_time,true); assert.equal(row.recent,true);
  const projection = (await actors(db)).jobs[0];
  assert.equal(projection.checkin_actor_id,ADMIN); assert.equal(projection.checkout_actor_id,null);
  assert.deepEqual(Object.keys(projection.checkin).sort(),['actor_id','at','full_name','role']);
  assert.equal(projection.checkin.actor_id,ADMIN); assert.equal(projection.checkin.full_name,'Actual administrator'); assert.equal(projection.checkin.role,'admin');
  const alert = await one(db,'select actor_id,title,kind from public.fixture_notifications limit 1');
  assert.equal(alert.actor_id,ADMIN); assert.equal(alert.kind,'manual_checkin'); assert.match(alert.title,/Actual administrator/);
});

dbTest('admin date-window bypass still requires genuine near/accurate GPS; ordinary cleaner dates and practice behavior are unchanged', async db => {
  assert.equal((await checkIn(db,JOB,53,-113,1000)).ok,false);
  assert.equal((await checkIn(db,JOB,54,-113,10)).ok,false);
  await actor(db,CLEANER); await assert.rejects(checkIn(db),/Check in opens/);
  await actor(db,OTHER); await assert.rejects(checkIn(db),/not assigned/);
  await actor(db,INACTIVE); await assert.rejects(checkIn(db),/not assigned/);
  await actor(db); assert.equal((await checkIn(db)).verified,true);
  await job(db,id(101),'scheduled',CLEANER,"now()-interval '2 days'","now()-interval '1 day'");
  await actor(db,CLEANER); await assert.rejects(checkIn(db,id(101)),/scheduled time.*passed/);
  await actor(db); assert.equal((await checkIn(db,id(101))).verified,true);
  await job(db,id(102),'scheduled',CLEANER,"now()-interval '10 minutes'","now()+interval '1 hour'");
  await actor(db,CLEANER); assert.equal((await checkIn(db,id(102))).verified,true);
  await job(db,id(103),'scheduled',TEST_CLEANER);
  await actor(db,TEST_CLEANER); assert.equal((await checkIn(db,id(103),null,null,null)).verified,true);
});

dbTest('native checklist/photos/issues/inventory/KDABRA keep actual actor and readiness guards, then genuine checkout goes to native QC once', async db => {
  await checkIn(db);
  await db.query('insert into public.job_sections(id,job_id,title) values($1,$2,$3)',[SECTION,JOB,'Kitchen']);
  await db.query('insert into public.job_items(id,job_id,job_section_id,label) values($1,$2,$3,$4)',[ITEM,JOB,SECTION,'Clean counter']);
  await db.query("insert into public.job_items(id,job_id,job_section_id,label,kind) values($1,$2,$3,'Kitchen proof','photo')",[id(301),JOB,SECTION]);
  await assert.rejects(finish(db),/finish these sections/);
  await assert.rejects(value(db,'select public.complete_section($1) as value',[SECTION]),/Still needed/);
  await db.query('select public.toggle_job_item($1,true)',[ITEM]);
  await assert.rejects(value(db,'select public.complete_section($1) as value',[SECTION]),/Kitchen proof/);
  await db.query("select public.register_photo($1,$2,$3,null,'completed',$4,'Actual actor evidence')",[JOB,SECTION,id(301),`${JOB}/kitchen.jpg`]);
  await db.query('select public.complete_section($1)',[SECTION]);
  const issue = await value(db,"select public.report_issue($1,$2,'safety','critical','A safety issue needs resolving') as value",[JOB,SECTION]);
  await assert.rejects(finish(db),/critical issue/);
  await db.query("update public.issues set status='resolved' where id=$1",[issue]);
  await assert.rejects(finish(db,JOB,'guest_ready_minor'),/explain what is still not ready/);
  await db.query("insert into public.supply_items(id,property_id,name,par) values($1,$2,'Soap',2)",[id(400),PROP]);
  await db.query('select public.save_supply_counts($1,$2::jsonb)',[JOB,JSON.stringify([{item_id:id(400),count:1}])]);
  await db.query("select public.submit_kdabra($1,$2,'Physical work proof',null,true)",[JOB,`${JOB}/kdabra.jpg`]);
  for (const [table,column] of [['photos','uploaded_by'],['issues','reported_by'],['supply_counts','counted_by'],['kdabra_checks','reported_by']]) assert.equal((await one(db,`select ${column} as actor from public.${table} limit 1`)).actor,ADMIN);
  const done = await finish(db); assert.equal(done.ok,true); assert.equal(done.verified,true);
  const row = await one(db,'select cleaner_id,status,submitted_at,checked_out_at,final_checklist from public.jobs where id=$1',[JOB]);
  assert.equal(row.cleaner_id,CLEANER); assert.equal(row.status,'awaiting_qc'); assert.deepEqual(row.final_checklist,{doors_locked:true}); assert.equal(+row.submitted_at,+row.checked_out_at);
  const projection = (await actors(db)).jobs[0]; assert.equal(projection.checkin.actor_id,ADMIN); assert.equal(projection.checkout.actor_id,ADMIN);
  await assert.rejects(checkIn(db),/already been started/); await assert.rejects(finish(db),/not in progress/); await assert.rejects(incomplete(db),/not in progress/);
  assert.equal(await value(db,'select public.job_editable_by_me($1) as value',[JOB]),false);
});

dbTest('incomplete checkout retains consent, meaningful reason, open rooms and truthful failed GPS without assigning the admin', async db => {
  await checkIn(db);
  await db.query('insert into public.job_sections(id,job_id,title) values($1,$2,$3)',[SECTION,JOB,'Unfinished bathroom']);
  await assert.rejects(incomplete(db,'The water supply was turned off.',false),/tick the box/);
  await assert.rejects(incomplete(db,'short',true),/few words/);
  const result = await incomplete(db); assert.equal(result.verified,false); assert.deepEqual(result.open_rooms,['Unfinished bathroom']);
  const row = await one(db,'select cleaner_id,status,readiness,incomplete_checkout,incomplete_reason,incomplete_consent_at,checkout_verification from public.jobs where id=$1',[JOB]);
  assert.equal(row.cleaner_id,CLEANER); assert.equal(row.status,'awaiting_qc'); assert.equal(row.readiness,'not_guest_ready'); assert.equal(row.incomplete_checkout,true); assert.ok(row.incomplete_consent_at); assert.equal(row.checkout_verification,'failed');
  assert.equal((await actors(db)).jobs[0].checkout.actor_id,ADMIN);
});

dbTest('submitted, cancelled, approved and paid history cannot be started/finished, but native explicit correction state is preserved', async db => {
  for (const status of ['unassigned','awaiting_qc','approved','not_guest_ready','cancelled']) {
    await db.query('update public.jobs set status=$1 where id=$2',[status,JOB]);
    await assert.rejects(checkIn(db),/already been started/); await assert.rejects(finish(db),/not in progress/); await assert.rejects(incomplete(db),/not in progress/);
    assert.equal(await value(db,'select public.job_editable_by_me($1) as value',[JOB]),false);
  }
  await db.query("update public.jobs set status='scheduled',payment_status='paid' where id=$1",[JOB]);
  await assert.rejects(checkIn(db),/paid jobs/);
  await db.query("update public.jobs set status='in_progress',checked_in_at=now()-interval '1 hour' where id=$1",[JOB]);
  await assert.rejects(finish(db),/paid jobs/); await assert.rejects(incomplete(db),/paid jobs/);
  assert.equal(await value(db,'select public.job_editable_by_me($1) as value',[JOB]),false);
  await db.query("update public.jobs set status='scheduled',payment_status='unpaid',submitted_at=now() where id=$1",[JOB]);
  await assert.rejects(checkIn(db),/Previously worked/);
  await db.query("update public.jobs set status='in_progress' where id=$1",[JOB]);
  await assert.rejects(finish(db),/Previously submitted/);
  await db.query("update public.jobs set status='corrections_required' where id=$1",[JOB]);
  assert.equal(await value(db,'select public.job_editable_by_me($1) as value',[JOB]),true);
  assert.equal((await finish(db)).ok,true);
});

dbTest('supply purchase uses actual auth.uid photo paths, ownership and amount checks rather than assigned-cleaner identity', async db => {
  const purchase = (amount=12.345,item=`${ADMIN}/item.jpg`,receipt=`${ADMIN}/receipt.jpg`,message=null) => value(db,'select public.submit_supply_run($1,$2,$3,$4,$5,$6,$7) as value',[amount,'Store','Bought supplies',item,receipt,JOB,message]);
  await assert.rejects(purchase(0),/receipt total/);
  await assert.rejects(purchase(12,`${CLEANER}/item.jpg`),/Photo path/);
  await db.query("insert into public.host_messages(id,cleaner_id,body) values($1,$2,'Private cleaner note')",[id(500),CLEANER]);
  await assert.rejects(purchase(12,`${ADMIN}/item.jpg`,`${ADMIN}/receipt.jpg`,id(500)),/Message not found/);
  const supply = await purchase();
  const row = await one(db,'select cleaner_id,job_id,property_id,amount,item_photo_path from public.supply_runs where id=$1',[supply]);
  assert.equal(row.cleaner_id,ADMIN); assert.equal(row.job_id,JOB); assert.equal(row.property_id,PROP); assert.equal(Number(row.amount),12.35);
  await actor(db,OTHER); await assert.rejects(purchase(12,`${OTHER}/i.jpg`,`${OTHER}/r.jpg`),/not yours/);
  await actor(db,INACTIVE); await assert.rejects(purchase(12,`${INACTIVE}/i.jpg`,`${INACTIVE}/r.jpg`),/account is not active/);
  await actor(db); await db.query("update public.jobs set status='cancelled' where id=$1",[JOB]); await assert.rejects(purchase(),/not available/);
});

dbTest('analyzer admits the active actual admin independently of assignee but preserves cleaner assignment/practice, active state, settings and linked-home checks', async db => {
  await db.query("update public.jobs set status='in_progress',cleaner_id=$1,external_source='seed' where id=$2",[TEST_CLEANER,JOB]);
  const eligible = user => value(db,'select public.ca_eligible($1,$2) as value',[JOB,user]);
  assert.equal(await eligible(ADMIN),'ok'); assert.equal(await eligible(INACTIVE),'NOT_A_CLEANER'); assert.equal(await eligible(CLEANER),'NOT_YOUR_JOB'); assert.equal(await eligible(TEST_CLEANER),'PRACTICE_ONLY');
  await db.exec('update public.app_settings set cleaner_analyzer=false'); assert.equal(await eligible(ADMIN),'ANALYZER_OFF');
  await db.exec('update public.app_settings set cleaner_analyzer=true');
  await db.query("update public.jobs set status='scheduled' where id=$1",[JOB]); assert.equal(await eligible(ADMIN),'JOB_NOT_ACTIVE');
  await db.query("update public.jobs set status='cancelled' where id=$1",[JOB]); assert.equal(await eligible(ADMIN),'NOT_YOUR_JOB');
  await db.query("update public.jobs set status='in_progress',payment_status='paid' where id=$1",[JOB]); assert.equal(await eligible(ADMIN),'JOB_NOT_ACTIVE');
  await db.query("update public.jobs set payment_status='unpaid' where id=$1",[JOB]);
  await db.query('update public.properties set rs_property_id=null where id=$1',[PROP]); assert.equal(await eligible(ADMIN),'HOME_NOT_LINKED');
});

dbTest('native analyzer start/media/lock/submit/status/receipts/discard consistently use the admin request owner and actual profile foreign keys', async db => {
  await checkIn(db);
  const request = id(600), capture = id(601), wrongRequest = id(602);
  const start = await value(db,'select public.ca_start($1,$2,$3) as value',[request,JOB,ADMIN]); assert.equal(start.receipt.request_id,request);
  assert.equal((await one(db,'select cleaner_id from public.cleaner_analyzer_requests where id=$1',[request])).cleaner_id,ADMIN);
  assert.equal((await one(db,"select code from public.ca_lock($1,$2,array['open'])",[request,ADMIN])).code,'ok');
  assert.equal((await one(db,"select code from public.ca_lock($1,$2,array['open'])",[request,CLEANER])).code,'REQUEST_NOT_FOUND');
  const path = `cleaning/${JOB}/${ADMIN}/${request}/${capture}.jpg`;
  assert.equal((await roleCall(db,'authenticated','select public.ca_upload_allowed($1) as value',[path])).rows[0].value,true,'Native storage must permit a valid own-request actor path.');
  await db.query("insert into storage.objects(bucket_id,name,metadata) values('rs-media',$1,'{\"size\":100,\"mimetype\":\"image/jpeg\"}')",[path]);
  const registered = await value(db,"select public.ca_add_media($1,$2,$3,'photo','jpg',now()) as value",[request,ADMIN,capture]);
  assert.equal(registered.receipt.media[0].capture_id,capture);
  // Analyzer output here is synthetic fixture data, not a real external analysis.
  const begin = await value(db,'select public.ca_analysis_begin($1,$2,null,$3,$4,null) as value',[request,ADMIN,'Kitchen','Observed during real-work fixture']);
  assert.equal(begin.attempt,1);
  const assessment = {component:'Kitchen tap',condition:'Leak',visible_condition:'A drip is visible',urgency:'low'};
  const analyzed = await value(db,'select public.ca_analysis_finish($1,$2,$3,$4::jsonb,$5::jsonb,$6,$7) as value',[request,ADMIN,begin.media_version,JSON.stringify(assessment),JSON.stringify(assessment),'offline-fixture',begin.attempt]);
  assert.equal(analyzed.receipt.state,'analyzed');
  const submitted = await value(db,'select public.ca_submit($1,$2,$3::jsonb,null) as value',[request,ADMIN,JSON.stringify({title:'Tap leak',description:'A slow leak needs checking.',category:'maintenance',urgency:'low'})]);
  assert.equal(submitted.receipt.state,'submitted');
  for (const [table,column] of [['rs_captures','created_by'],['rs_observations','created_by'],['issues','reported_by'],['issue_evidence','added_by']]) assert.equal((await one(db,`select ${column} as actor from public.${table} limit 1`)).actor,ADMIN);
  assert.equal((await value(db,'select public.ca_status($1,$2) as value',[request,ADMIN])).receipt.state,'submitted');
  assert.equal((await value(db,'select public.ca_status($1,$2) as value',[request,CLEANER])).error,'REQUEST_NOT_FOUND');
  assert.equal((await value(db,'select public.ca_receipts($1,$2) as value',[JOB,ADMIN])).receipts.length,1);
  assert.equal((await value(db,'select public.ca_receipts($1,$2) as value',[JOB,CLEANER])).receipts.length,0);
  await value(db,'select public.ca_start($1,$2,$3) as value',[wrongRequest,JOB,ADMIN]);
  assert.equal((await value(db,'select public.ca_discard($1,$2) as value',[wrongRequest,ADMIN])).receipt.state,'discarded');
  await finish(db);
  assert.equal((await value(db,'select public.ca_status($1,$2) as value',[request,ADMIN])).receipt.state,'submitted');
  assert.equal((await one(db,"select code from public.ca_lock($1,$2,array['submitted'])",[request,ADMIN])).code,'JOB_NOT_ACTIVE');
});

dbTest('browser roles cannot call any service-only analyzer RPC with another p_cleaner; narrow storage helper remains auth.uid bound', async db => {
  const serviceFunctions = baseline.functions.filter(row => row.proname.startsWith('ca_') && row.proname !== 'ca_upload_allowed');
  for (const original of serviceFunctions) {
    const privileges = await one(db,'select has_function_privilege($1,$2,$3) as authenticated,has_function_privilege($4,$2,$3) as anon,has_function_privilege($5,$2,$3) as service',[ 'authenticated',`public.${original.signature}`,'execute','anon','service_role']);
    assert.equal(privileges.authenticated,false,original.signature); assert.equal(privileges.anon,false,original.signature); assert.equal(privileges.service,true,original.signature);
  }
  for (const statement of [
    ['select public.ca_start($1,$2,$3)',[id(610),JOB,CLEANER]],
    ['select public.ca_status($1,$2)',[id(610),CLEANER]],
    ['select public.ca_receipts($1,$2)',[JOB,CLEANER]],
    ["select * from public.ca_lock($1,$2,array['open'])",[id(610),CLEANER]],
  ]) await assert.rejects(roleCall(db,'authenticated',...statement),/permission denied/);
  assert.equal(await value(db,'select public.ca_upload_allowed($1) as value',[`cleaning/${JOB}/${CLEANER}/${id(610)}/${id(611)}.jpg`]),false);
});

dbTest('actor projection rejects unauthorized/oversized input, deduplicates up to 200 jobs and never infers an assignee when evidence is absent', async db => {
  assert.deepEqual(await actors(db,null),{jobs:[]}); assert.deepEqual(await actors(db,[]),{jobs:[]});
  const unknown = (await actors(db,[JOB,JOB,id(9999),null])).jobs;
  assert.equal(unknown.length,1); assert.equal(unknown[0].checkin,null); assert.equal(unknown[0].checkout,null); assert.equal(unknown[0].checkin_actor_id,null);
  assert.equal((await actors(db,Array(200).fill(JOB))).jobs.length,1);
  await assert.rejects(actors(db,Array(201).fill(JOB)),/at most 200/);
  await actor(db,CLEANER); await assert.rejects(actors(db),/active authenticated administrator/);
  await actor(db,INACTIVE); await assert.rejects(actors(db),/active authenticated administrator/);
  await actor(db,null,'anon'); await assert.rejects(actors(db),/active authenticated administrator/);
  await actor(db,ADMIN,'service_role'); await assert.rejects(actors(db),/active authenticated administrator/);
  await actor(db);
  await assert.rejects(roleCall(db,'anon','select public.tenouttaten_manager_work_actors($1::uuid[])',[ [JOB] ]),/permission denied/);
  await assert.rejects(roleCall(db,'service_role','select public.tenouttaten_manager_work_actors($1::uuid[])',[ [JOB] ]),/permission denied/);
  assert.equal((await roleCall(db,'authenticated','select public.tenouttaten_manager_work_actors($1::uuid[]) as value',[ [JOB] ])).rows[0].value.jobs.length,1);
});

dbTest('audit projection matches exact clock changes, not later edits, inserted history, timezone-only changes or malformed JSON; null latest actor stays unknown', async db => {
  await checkIn(db);
  await actor(db,OTHER); await db.query("update public.jobs set special_instructions='Unrelated later edit' where id=$1",[JOB]);
  await actor(db,OTHER_ADMIN); await finish(db);
  let row = (await actors(db)).jobs[0]; assert.equal(row.checkin.actor_id,ADMIN); assert.equal(row.checkout.actor_id,OTHER_ADMIN);
  const clock = await one(db,'select checked_in_at from public.jobs where id=$1',[JOB]);
  const current = clock.checked_in_at.toISOString();
  const oldSameInstant = current.replace('Z','+00:00');
  for (const [oldValue,newValue] of [[oldSameInstant,current],[null,'not-a-timestamp'],['garbage',current],[null,'2001-01-01T00:00:00Z']]) {
    await db.query("insert into public.audit_log(actor_id,entity,entity_id,action,old_values,new_values,created_at) values($1,'jobs',$2,'update',$3::jsonb,$4::jsonb,now()+interval '1 minute')",[OTHER,JOB,JSON.stringify({checked_in_at:oldValue}),JSON.stringify({checked_in_at:newValue})]);
  }
  row = (await actors(db)).jobs[0]; assert.equal(row.checkin.actor_id,ADMIN);
  // An insert with pre-existing clocks is not evidence of who performed that work.
  await job(db,id(101));
  await db.query("insert into public.jobs(id,property_id,cleaner_id,status,scheduled_start,scheduled_end,checked_in_at) values($1,$2,$3,'in_progress',now(),now()+interval '1 hour',now())",[id(102),PROP,CLEANER]);
  assert.equal((await actors(db,[id(102)])).jobs[0].checkin,null);
  // A valid newer matching clock-change audit row with no actor must NOT fall
  // back to a previous actor or the assigned cleaner.
  await db.query("insert into public.audit_log(actor_id,entity,entity_id,action,old_values,new_values,created_at) values(null,'jobs',$1,'update',$2::jsonb,$3::jsonb,now()+interval '2 minutes')",[JOB,JSON.stringify({checked_in_at:null}),JSON.stringify({checked_in_at:current})]);
  assert.equal((await actors(db)).jobs[0].checkin,null);
});
