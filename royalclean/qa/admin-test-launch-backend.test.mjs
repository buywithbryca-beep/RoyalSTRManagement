// Bounded OFFLINE tests. Mock RPCs and SQL source contracts are NOT live database,
// migration-apply, RLS/concurrency, Storage, real identity or Analyzer execution evidence.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac, webcrypto } from 'node:crypto';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = fileURLToPath(new URL('../', import.meta.url));
const temporary = await mkdtemp(join(tmpdir(), 'admin-test-launch-'));
after(() => rm(temporary, { recursive: true, force: true }));
if (!globalThis.crypto) Object.defineProperty(globalThis, 'crypto', { value: webcrypto });
execFileSync(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'),
  '--target', 'ES2022', '--module', 'ES2022', '--moduleResolution', 'Bundler',
  '--lib', 'ES2022,DOM', '--strict', '--skipLibCheck', '--outDir', temporary,
  join(root, 'supabase/functions/tenouttaten-internal/adminLaunch.ts'),
], { cwd: root, stdio: 'pipe' });
await writeFile(join(temporary, 'adminLaunch.mjs'), await readFile(join(temporary, 'adminLaunch.js'), 'utf8'));
const { createAdminTestLaunch } = await import(pathToFileURL(join(temporary, 'adminLaunch.mjs')));
const moduleSource = await readFile(join(root, 'supabase/functions/tenouttaten-internal/adminLaunch.ts'), 'utf8');
const migrationSource = await readFile(join(root, 'supabase/migrations/20261206095000_tenouttaten_any_cleaner_testing.sql'), 'utf8');
const sql = migrationSource.replace(/--[^\n]*/g, '');
const oldSql = (await readFile(join(root, 'supabase/migrations/20261206073000_tenouttaten_internal_testing.sql'), 'utf8')).replace(/--[^\n]*/g, '');
const functionSql = name => sql.match(new RegExp(`create(?: or replace)? function public\\.${name}\\([^]*?\\$\\$;`, 'i'))?.[0];
const rpc = functionSql('tenouttaten_internal_open_calendar_job').split('$$')[1];
const mapped = rpc.slice(rpc.indexOf('if s.id is not null then'), rpc.indexOf('if j.external_source is not null'));
const conversion = rpc.slice(rpc.indexOf('if j.external_source is not null'));
const predicate = functionSql('tenouttaten_internal_mapped_job');
const JOB = 'db00ffa9-9112-40f0-9260-fd3ac1c3222e';
const OTHER = 'd57c7476-06ea-482a-ad68-06ec81a7c452';
const PROPERTY = '21a2b118-e252-4e7d-9ab0-a016c06b8d94';
const CLEANER = 'c043746f-bde8-459b-b8b4-060c7d452a9d';
const HOME = 'f9a60cb1-c419-4955-886b-1579fa21e136';
const SESSION = '994c4e06-5440-4adb-8680-92d805118d3b';
const LINK = 'd3c87868-f1cd-4b07-b534-679c8e32b058';
const SECRET = 'offline-fixture-not-a-real-service-secret-1234567890';
const ADMIN_JWT = 'offline-admin-jwt-never-return-this';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const id = value => typeof value === 'string' && UUID.test(value);
const demand = (ok, message, code = 'INVALID_REQUEST', status = 400) => {
  if (!ok) throw Object.assign(new Error(message), { code, status });
};
const base = () => ({ id: SESSION, link_id: LINK, job_id: JOB, property_id: PROPERTY, cleaner_id: CLEANER,
  home_id: HOME, launch_kind: 'admin_job', launched_by: OTHER, status: 'in_progress',
  checked_in_at: null, checked_out_at: null, updated_at: '2026-12-06T09:50:00Z' });
const client = () => Object.freeze({ rpc() { throw new Error('Only injected call adapter may execute RPCs.'); },
  get auth() { throw new Error('No account login, session replacement or provisioning is allowed.'); },
  get from() { throw new Error('No direct table writes or reads are allowed.'); },
});
function fixture({ receipt = base(), failure } = {}) {
  const calls = [], nativeAdminClient = client();
  const open = createAdminTestLaunch({ id, demand, call: async (name, args, passedClient) => {
    calls.push({ name, args, passedClient });
    if (failure) throw failure;
    return structuredClone(receipt);
  } });
  return { calls, nativeAdminClient, open, run: (body = {}, secret = SECRET) => open({ action: 'admin_open_job', job_id: JOB, ...body }, nativeAdminClient, secret) };
}
const sha = text => createHash('sha256').update(text).digest('hex');
const hmac = (domain, job = JOB, secret = SECRET) => createHmac('sha256', secret).update(`${domain}\0${job}`).digest();

test('offline mock: positive launch returns only exact selected native assignment and clocks', async () => {
  const f = fixture({ receipt: { ...base(), token_hash: 'hidden', access_token: ADMIN_JWT, key_hash: 'hidden', secret: SECRET } });
  const result = await f.run();
  assert.deepEqual(result, { session: { id: SESSION, token: hmac('tenouttaten.admin-calendar-session.v1').toString('base64url'), job_id: JOB, cleaner_id: CLEANER, property_id: PROPERTY }, clock: { checked_in_at: null, checked_out_at: null } });
  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0].name, 'tenouttaten_internal_open_calendar_job');
  assert.equal(f.calls[0].passedClient, f.nativeAdminClient);
  assert.deepEqual(Object.keys(f.calls[0].args).sort(), ['p_job', 'p_link', 'p_link_hash', 'p_session', 'p_token_hash']);
  assert.equal(f.calls[0].args.p_job, JOB);
  assert.ok(id(f.calls[0].args.p_session) && id(f.calls[0].args.p_link));
});

test('offline mock: any valid server-confirmed cleaner/property/home, including newly added cleaners, is accepted', async () => {
  for (const home_id of [OTHER, null]) {
    const f = fixture({ receipt: { ...base(), property_id: OTHER, cleaner_id: LINK, home_id } });
    const result = await f.run({ cleaner_id: CLEANER, property_id: PROPERTY, launch_kind: 'seton_invite', launched_by: CLEANER });
    assert.equal(result.session.cleaner_id, LINK);
    assert.equal(result.session.property_id, OTHER);
    assert.equal(result.session.job_id, JOB);
    assert.deepEqual(Object.keys(f.calls[0].args).sort(), ['p_job', 'p_link', 'p_link_hash', 'p_session', 'p_token_hash']);
  }
});

test('offline mock: old private invitation sessions retain their legacy marker and receipt', async () => {
  const result = await fixture({ receipt: { ...base(), launch_kind: 'seton_invite', launched_by: null } }).run();
  assert.equal(result.session.id, SESSION);
  assert.equal(result.session.cleaner_id, CLEANER);
});

test('offline mock: stable 43-character per-job HMAC ignores device, nonce and caller-proposed capability', async () => {
  const f = fixture();
  const first = await f.run({ nonce: 'first', session_token: 'attacker-proposed', p_session: OTHER });
  const second = await f.run({ nonce: 'second', device: 'second-device' });
  assert.match(first.session.token, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(first.session.token, second.session.token);
  assert.equal(first.session.id, second.session.id);
  assert.equal(f.calls[0].args.p_token_hash, sha(first.session.token));
  assert.equal(f.calls[0].args.p_link_hash, hmac('tenouttaten.admin-calendar-link.v1').toString('hex'));
  assert.notEqual(f.calls[0].args.p_session, f.calls[1].args.p_session);
  assert.notEqual(f.calls[0].args.p_link, f.calls[1].args.p_link);
  assert.notEqual(f.calls[0].args.p_token_hash, f.calls[0].args.p_link_hash);
});

test('offline mock: canonical UUID spelling is stable; another job or server key changes capability', async () => {
  const f = fixture(), first = await f.run();
  assert.equal((await f.run({ job_id: JOB.toUpperCase() })).session.token, first.session.token);
  assert.equal(f.calls[1].args.p_job, JOB);
  const other = fixture({ receipt: { ...base(), job_id: OTHER } });
  assert.notEqual((await other.run({ job_id: OTHER })).session.token, first.session.token);
  assert.notEqual((await f.run({}, SECRET + '-different')).session.token, first.session.token);
});

test('offline mock: invalid action/job/native client/server secret fail before RPC', async () => {
  for (const patch of [{ action: 'bootstrap' }, { action: '' }, ...[null, '', 'practice-job', {}, [], 7].map(job_id => ({ job_id }))]) {
    const f = fixture();
    await assert.rejects(f.run(patch), { code: 'INVALID_REQUEST' });
    assert.equal(f.calls.length, 0);
  }
  const f = fixture();
  await assert.rejects(f.open({ action: 'admin_open_job', job_id: JOB }, null, SECRET), { code: 'NOT_ALLOWED' });
  for (const secret of ['', 'short', null]) await assert.rejects(f.run({}, secret), { code: 'SERVER_AUTH' });
  assert.equal(f.calls.length, 0);
});

test('offline mock: mismatched job, malformed identities or forged/missing delegation marker fail closed', async () => {
  for (const patch of [{ job_id: OTHER }, { job_id: JOB.toUpperCase() }, { cleaner_id: 'invalid' }, { property_id: null },
    { home_id: undefined }, { home_id: 'invalid' }, { id: 'invalid' }, { id: null }, { link_id: null },
    { launch_kind: undefined }, { launch_kind: 'caller-admin' }, { launched_by: null },
    { launched_by: 'invalid' }, { launch_kind: 'seton_invite', launched_by: OTHER }]) {
    await assert.rejects(fixture({ receipt: { ...base(), ...patch } }).run(), { code: 'ADMIN_OPEN_UNCERTAIN' });
  }
  for (const receipt of [null, [], {}]) await assert.rejects(fixture({ receipt }).run(), { code: 'ADMIN_OPEN_UNCERTAIN' });
});

test('offline mock: optional real clocks and approved/submitted history survive reopen without clock fabrication', async () => {
  for (const status of ['in_progress', 'awaiting_qc', 'approved', 'corrections_required']) {
    const receipt = { ...base(), status, checked_in_at: '2026-12-06T09:01:02+00:00', checked_out_at: '2026-12-06T09:02:03Z' };
    assert.deepEqual((await fixture({ receipt }).run()).clock, { checked_in_at: receipt.checked_in_at, checked_out_at: receipt.checked_out_at });
  }
  for (const checked_in_at of [undefined, false, 3, 'not-a-time']) await assert.rejects(fixture({ receipt: { ...base(), checked_in_at } }).run(), { code: 'ADMIN_OPEN_UNCERTAIN' });
});

test('offline mock: rejected authority is sanitized; no service-role fallback or retry', async () => {
  for (const code of ['42501', 'NOT_ALLOWED', 'SIGN_IN', '40001']) {
    const f = fixture({ failure: Object.assign(new Error(`${SECRET} ${ADMIN_JWT} raw-provider-error`), { code, details: SECRET }) });
    await assert.rejects(f.run(), error => {
      assert.equal(error.code, code === '40001' ? 'ADMIN_OPEN_UNCERTAIN' : 'NOT_ALLOWED');
      assert.equal(error.status, code === '40001' ? 409 : 403);
      assert.ok(!String(error).includes(SECRET) && !String(error).includes(ADMIN_JWT) && !String(error).includes('raw-provider-error'));
      return true;
    });
    assert.equal(f.calls.length, 1);
    assert.equal(f.calls[0].passedClient, f.nativeAdminClient);
    const serialized = JSON.stringify(f.calls[0].args);
    assert.ok(!serialized.includes(SECRET) && !serialized.includes(ADMIN_JWT));
    assert.ok(!serialized.includes(hmac('tenouttaten.admin-calendar-session.v1').toString('base64url')));
  }
});

test('offline source: launch never provisions/logs in a cleaner, changes ordinary auth or uses browser identity claims', () => {
  assert.doesNotMatch(moduleSource, /\b(?:nativeAdminClient|client|svc)\.(?:auth|from)\b|signIn|signOut|setSession|createUser|generateLink|verifyOtp|fetch\(|Deno\.env|console\./);
  assert.match(moduleSource, /managerAdmin\(req\) before AND after/);
  assert.doesNotMatch(moduleSource, /body\.(?:password|email|cleaner_id|property_id|launch_kind|launched_by|confirmation|lat|lng)/);
  assert.doesNotMatch(sql, /(?:insert into|update|delete from) (?:public\.(?:profiles|properties|rs_properties)|auth\.)/i);
});

test('offline SQL contract: additive metadata only, no migration-time DML, table replacement or job INSERT', () => {
  assert.match(sql, /add column launch_kind text not null default 'seton_invite'/);
  assert.match(sql, /add column launched_by uuid references public\.profiles\(id\) on delete set null/);
  assert.match(sql, /check \(launch_kind in \('seton_invite','admin_job'\)\)/);
  assert.doesNotMatch(sql, /create table|disable trigger|drop |truncate |insert into public\.jobs/i);
  const outsideFunctions = sql.replace(/create(?: or replace)? function[^]*?\$\$;/gi, '');
  assert.doesNotMatch(outsideFunctions, /\b(?:insert into|update public\.|delete from|perform|do\s+\$)/i);
  assert.doesNotMatch(sql, /create or replace function public\.(?:is_admin|is_active_user|is_assigned|ca_eligible|job_editable_by_me|ensure_job_sections|tenouttaten_internal_bootstrap|tenouttaten_internal_property_ok|tenouttaten_internal_reset)/);
});

test('offline SQL contract: legacy property predicate is preserved; delegated mapping is explicit and currently scoped', () => {
  for (const text of ["l.launch_kind='seton_invite' and public.tenouttaten_internal_property_ok", "l.launch_kind='admin_job'", "c.role='cleaner' and c.active", "a.id=l.launched_by and a.role='admin' and a.active", 'j.property_id=l.property_id and j.cleaner_id=l.cleaner_id', "j.external_source='seed' and j.external_id=s.id::text", 'l.active and l.expires_at>now() and s.expires_at>now()']) assert.ok(predicate.includes(text), text);
  assert.doesNotMatch(predicate, /not c\.(?:is_test|must_change_password)|c\.phone|hospitable_property_id|rs_rooms|default_template_id|[0-9a-f]{8}-[0-9a-f]{4}-/);
  assert.match(predicate, /join auth\.users u on u\.id=c\.id/);
  const practice = functionSql('ca_practice');
  assert.match(practice, /\(p\.is_test or j\.external_source='seed'\)\s+and not public\.tenouttaten_internal_mapped_job\(p_job\)/);
  assert.match(oldSql, /c\.role='cleaner' and c\.active and not c\.is_test and not c\.must_change_password/);
});

test('offline SQL contract: assertion supports both old and admin capability hashes and server-derived marker', () => {
  const assertion = functionSql('tenouttaten_internal_assert');
  assert.match(assertion, /where token_hash=p_token_hash or admin_token_hash=p_token_hash limit 1/);
  assert.match(assertion, /not public\.tenouttaten_internal_mapped_job\(s\.job_id\)/);
  assert.match(assertion, /'launch_kind',l\.launch_kind,'launched_by',l\.launched_by/);
  for (const field of ['id','link_id','job_id','cleaner_id','property_id','home_id','status','checked_in_at','checked_out_at','updated_at']) assert.ok(assertion.includes(`'${field}'`));
  assert.doesNotMatch(assertion, /insert into|update public|auth\.uid|p_password|bootstrap/);
  assert.match(sql, /revoke all on function public\.tenouttaten_internal_mapped_job\(uuid\),public\.tenouttaten_internal_assert\(text\),[^]*?from public,anon,authenticated;/);
});

test('offline SQL contract: mint needs fresh real authenticated administrator; service role cannot mint', () => {
  assert.match(rpc, /v_actor uuid := auth\.uid\(\)/);
  assert.match(rpc, /coalesce\(auth\.jwt\(\)->>'role',''\)<>'authenticated'/);
  assert.equal((rpc.match(/role='admin' and active and not must_change_password/g) || []).length, 2);
  assert.equal((rpc.match(/not coalesce\(public\.is_admin\(\),false\)/g) || []).length, 2);
  assert.match(rpc, /from public\.profiles where id in \(v_actor,j\.cleaner_id\) order by id for share/);
  assert.ok(rpc.indexOf('auth.uid()') < rpc.indexOf('insert into'));
  assert.match(sql, /revoke all on function public\.tenouttaten_internal_open_calendar_job\(uuid,uuid,uuid,text,text\)\s+from public,anon,authenticated,service_role;/);
  assert.match(sql, /grant execute on function public\.tenouttaten_internal_open_calendar_job\(uuid,uuid,uuid,text,text\) to authenticated;/);
});

test('offline SQL contract: double opens serialize same exact job; no arbitrary job/session replacement', () => {
  assert.match(rpc, /pg_catalog\.set_config\('lock_timeout','3s',true\)/);
  assert.match(rpc, /pg_advisory_xact_lock\(hashtextextended\('tenouttaten_internal_reset',0\)\)/);
  const order = ['pg_advisory_xact_lock', 'from public.jobs where id=p_job for update', 'from public.tenouttaten_internal_sessions where job_id=j.id for update', 'if s.id is not null then', 'insert into public.tenouttaten_internal_links'];
  for (let i = 1; i < order.length; i++) assert.ok(rpc.indexOf(order[i - 1]) < rpc.indexOf(order[i]));
  assert.match(rpc, /x\.id is distinct from s\.id and \(x\.token_hash=p_token_hash or x\.admin_token_hash=p_token_hash\)/);
});

test('offline SQL contract: reopen is metadata-alias-only, preserving expired/revoked and approved history', () => {
  assert.match(mapped, /s\.admin_token_hash is not null and s\.admin_token_hash<>p_token_hash/);
  assert.deepEqual(mapped.match(/update public\.[^;]+;/g), ['update public.tenouttaten_internal_sessions set admin_token_hash=p_token_hash\n      where id=s.id and admin_token_hash is null;']);
  for (const required of ['not l.active', 'l.expires_at<=now()', 's.expires_at<=now()', "l.asset_sources ? '__tenouttaten_reset'", 'not public.tenouttaten_internal_mapped_job(j.id)', "j.status='cancelled'", 'l.property_id is distinct from j.property_id', 'l.cleaner_id is distinct from j.cleaner_id']) assert.ok(mapped.includes(required));
  assert.doesNotMatch(mapped, /insert into|delete from|ensure_job_sections|set (?:token_hash|expires_at|status|checked_|launched_by)|status not in|status='in_progress'/i);
});

test('offline SQL contract: manual paid/default-fee work is distinguished from imported/submitted/payment history', () => {
  for (const required of ['j.external_source is not null', 'j.external_id is not null', "j.status not in ('scheduled','in_progress')", "j.payment_status::text is distinct from 'unpaid'", 'j.paid_at is not null', 'j.payment_reference is not null', 'j.submitted_at is not null', 'j.checked_out_at is not null', 'j.final_checklist is not null', 'public.supply_runs']) assert.ok(conversion.includes(required), required);
  assert.match(conversion, /from public\.audit_log a\s+cross join lateral \(values\(a\.old_values\),\(a\.new_values\)\)/);
  assert.match(conversion, /h\.value->>'status' in \('awaiting_qc','corrections_required','approved','not_guest_ready','cancelled'\)/);
  assert.doesNotMatch(conversion, /coalesce\(j\.fee|j\.additional_charges|h\.value->>'fee'|h\.value->>'cleaner_id'|h\.value->>'property_id'|public\.reservations|hospitable_property_id|guest_checkout_at|next_guest_checkin_at/);
});

test('offline SQL contract: no job-count quota, one explicit admin-issued link/session per exact native job', () => {
  assert.match(conversion, /values\(p_link,p_link_hash,j\.property_id,j\.cleaner_id,v_expiry,168,1,'admin_job',v_actor\)/);
  assert.match(conversion, /values\(p_session,p_link,p_token_hash,p_token_hash,j\.id,v_expiry\)/);
  assert.match(rpc, /v_expiry timestamptz := now\(\)\+interval '7 days'/);
  assert.doesNotMatch(rpc, /count\(\*\)|limit reached|quota|max_sessions\s*[<>=]/);
  const bootstrap = oldSql.match(/create function public\.tenouttaten_internal_bootstrap\([^]*?\$\$;/)[0];
  assert.match(bootstrap, /count\(\*\)[^]*?>=l\.max_sessions/); // New links already contain their sole session: cannot bootstrap a second job.
});

test('offline SQL contract: exact same job changes only explicit launch state/provenance, never fee/evidence/history', () => {
  assert.equal((sql.match(/update public\.jobs/g) || []).length, 1);
  const jobUpdate = conversion.match(/update public\.jobs[^]*?where id=j\.id;/)[0];
  assert.match(jobUpdate, /external_source='seed',external_id=p_session::text,status='in_progress',offer_status='accepted',require_arrival_photo=false/);
  assert.doesNotMatch(jobUpdate, /\b(?:property_id|cleaner_id|scheduled_start|scheduled_end|fee|additional_charges|payment_status|paid_at|payment_reference|special_instructions|checked_in_at|checked_out_at|checkin_lat|checkout_lat|submitted_at|final_checklist)\s*=/i);
  assert.doesNotMatch(sql, /(?:update|delete from|insert into) public\.(?:job_sections|job_items|photos|issues|audit_log|cleaner_analyzer_requests|rs_captures|rs_observations)|storage\./i);
  assert.match(conversion, /perform public\.ensure_job_sections\(j\.id\)/);
  assert.match(conversion, /return public\.tenouttaten_internal_assert\(p_token_hash\)/);
  assert.doesNotMatch(sql, /0f57e0a1|21a2b118|c043746f|f9a60cb1/);
});

test('offline SQL contract: reassignment and deactivation permanently revoke delegated scopes only', () => {
  const job = functionSql('tenouttaten_internal_revoke_admin_job_scope');
  assert.match(job, /old\.property_id is distinct from new\.property_id or old\.cleaner_id is distinct from new\.cleaner_id/);
  assert.match(job, /l\.launch_kind='admin_job' and l\.active/);
  assert.match(job, /s\.link_id=l\.id and s\.job_id=old\.id/);
  const profile = functionSql('tenouttaten_internal_revoke_admin_profile_scope');
  assert.match(profile, /old\.active and not new\.active/);
  assert.match(profile, /old\.role is distinct from new\.role/);
  assert.match(profile, /l\.cleaner_id=old\.id or l\.launched_by=old\.id/);
  assert.doesNotMatch(sql, /set active=true|set active = true|delete from/);
});

test('offline SQL/module contract: no date, arrival, offer, clock, phone, extra password or notification prerequisite', () => {
  assert.doesNotMatch(sql, /perform public\.(?:notify|check_in|check_out|tenouttaten_internal_clock)|send_sms|clock_in|p_confirmation|current_date|scheduled_start\s*[<>]|offer_status is distinct from|c\.phone|not c\.is_test|not c\.must_change_password/i);
  assert.doesNotMatch(moduleSource, /body\.(?:password|email|consent|confirmation|lat|lng)|cleanerJWT|signInWith/);
});
