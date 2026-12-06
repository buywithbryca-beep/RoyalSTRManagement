// OFFLINE native-source compatibility checks only. Actual native edge handle() is
// transpiled into a VM with an injected SDK; all network, engine and writes denied.
// SQL checks parse definitions without applying any migration or contacting a DB.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import ts from 'typescript';

const root = fileURLToPath(new URL('../', import.meta.url));
const ops = process.env.NATIVE_OPS_SOURCE ?? '/home/ubuntu/ops-source-inspection/royalstr-ops-main';
const edgePath = process.env.NATIVE_ANALYZER_SOURCE ?? '/home/ubuntu/tenouttaten-internal-backend-reference/cleaner-analyzer/index.ts';
const edgeAvailable = existsSync(edgePath);
const nativeAvailable = existsSync(join(ops, 'supabase/migrations/20261202050000_0002_people.sql'));
const source = edgeAvailable ? await readFile(edgePath, 'utf8') : '';
const edgeDigest = createHash('sha256').update(source).digest('hex');
const migration = join(root, 'supabase/migrations/20261206095000_tenouttaten_any_cleaner_testing.sql');
const id = n => `a7000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const JOB = id(1), CLEANER = id(2), REQUEST = id(3);

function harness({ user = { id: CLEANER, email: 'new-cleaner@offline.invalid', must_change_password: true, is_test: true }, result = {} } = {}) {
  const calls = [], identities = [];
  let handle;
  const createClient = (_url, key, options) => {
    if (key === 'offline-service-role') return {
      async rpc(name, args) { calls.push({ name, args }); return { data: structuredClone(result), error: null }; },
      get from() { throw new Error('Unexpected direct native table access in bounded action.'); },
      get storage() { throw new Error('No real Storage operations permitted.'); },
    };
    assert.equal(key, 'offline-anon');
    assert.match(options.global.headers.Authorization, /^Bearer /);
    return { auth: { async getUser() { identities.push('getUser'); return { data: { user }, error: null }; } } };
  };
  const stripped = source.replace(/^import .*\n/gm, '').replace(/^export /gm, '');
  const code = ts.transpileModule(stripped, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
  const forbidden = () => { throw new Error('OFFLINE: no real network, Analyzer provider or engine execution allowed.'); };
  const context = vm.createContext({
    Request, Response, Headers, URL, Uint8Array, TextEncoder, TextDecoder, AbortSignal,
    createClient, clip: (value, max = 10000) => String(value ?? '').slice(0, max),
    diagnose: forbidden, assessmentData: forbidden, encodeBase64: forbidden, fetch: forbidden,
    console: { error: forbidden, log: forbidden },
    Deno: { env: { get(key) { return ({ SUPABASE_URL: 'https://offline.invalid', SUPABASE_SERVICE_ROLE_KEY: 'offline-service-role', SUPABASE_ANON_KEY: 'offline-anon' })[key]; } }, serve(fn) { handle = fn; } },
  });
  vm.runInContext(code, context, { timeout: 1000, filename: edgePath });
  assert.equal(typeof handle, 'function');
  return { calls, identities, async call(body) {
    const response = await handle(new Request('https://offline.invalid/functions/v1/cleaner-analyzer', {
      method: 'POST', headers: { Authorization: 'Bearer offline-existing-cleaner-session', 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    }));
    return { status: response.status, body: await response.json() };
  } };
}

test('offline native handle: context/start use actual existing cleaner Auth ID, not body impersonation flags', { skip: !edgeAvailable && 'Native edge reference unavailable; NOT verified' }, async t => {
  t.diagnostic(`Native Analyzer source SHA256 ${edgeDigest}; mocked SDK only, no live requests.`);
  for (const [action, expected] of [['context', 'ca_context'], ['start', 'ca_start']]) {
    const h = harness({ result: { ok: true } });
    const response = await h.call({ action, job_id: JOB, request_id: REQUEST, cleaner_id: id(99), home_id: id(98), is_test: false, must_change_password: false, role: 'admin' });
    assert.equal(response.status, 200);
    assert.deepEqual(response.body, { ok: true });
    assert.equal(h.identities.length, 1);
    assert.equal(h.calls.length, 1);
    assert.equal(h.calls[0].name, expected);
    assert.equal(h.calls[0].args.p_cleaner, CLEANER);
    assert.equal(h.calls[0].args.p_job, JOB);
    assert.equal(Object.hasOwn(h.calls[0].args, 'is_test'), false);
    assert.equal(Object.hasOwn(h.calls[0].args, 'must_change_password'), false);
  }
});

test('offline native handle: absent authenticated identity rejects before all RPCs', { skip: !edgeAvailable && 'Native edge reference unavailable; NOT verified' }, async () => {
  const h = harness({ user: null });
  const response = await h.call({ action: 'start', job_id: JOB, request_id: REQUEST, cleaner_id: CLEANER, launch_kind: 'admin_job' });
  assert.equal(response.status, 401);
  assert.equal(response.body.error.code, 'SIGN_IN');
  assert.equal(h.calls.length, 0);
});

test('offline native handle: native HOME_NOT_LINKED remains a real configuration error, never Seton fallback', { skip: !edgeAvailable && 'Native edge reference unavailable; NOT verified' }, async () => {
  const h = harness({ result: { error: 'HOME_NOT_LINKED' } });
  const response = await h.call({ action: 'start', job_id: JOB, request_id: REQUEST });
  assert.equal(response.status, 409);
  assert.equal(response.body.error.code, 'HOME_NOT_LINKED');
  assert.match(response.body.error.message, /not set up for this home/);
  assert.equal(h.calls.length, 1);
});

test('offline native source: active/assignment/editable guards have no forced-password or test-account denial', { skip: !nativeAvailable && 'Native OPS source unavailable; NOT verified' }, async () => {
  const people = await readFile(join(ops, 'supabase/migrations/20261202050000_0002_people.sql'), 'utf8');
  const foundation = await readFile(join(ops, 'supabase/migrations/20261202041459_0001_foundation.sql'), 'utf8');
  const qc = await readFile(join(ops, 'supabase/migrations/20261202080000_0005_cleaning_qc.sql'), 'utf8');
  const active = people.match(/create or replace function public\.is_active_user\(\)[^]*?\$\$;/)[0];
  const assigned = foundation.match(/create or replace function public\.is_assigned\(p_job_id uuid\)[^]*?\$\$;/)[0];
  const editable = qc.match(/create or replace function public\.job_editable_by_me\(p_job_id uuid\)[^]*?\$\$;/)[0];
  assert.match(active, /id = auth\.uid\(\) and active/);
  assert.match(assigned, /j\.cleaner_id = auth\.uid\(\)/);
  assert.match(assigned, /p\.active/);
  assert.match(editable, /public\.is_assigned\(p_job_id\)/);
  assert.match(editable, /status in \('in_progress', 'corrections_required'\)/);
  for (const fn of [active, assigned, editable]) assert.doesNotMatch(fn, /must_change_password|is_test/);
});

test('offline native source: checklist derives actual property template and team reminders, preserving existing sections', { skip: !nativeAvailable && 'Native OPS source unavailable; NOT verified' }, async () => {
  const sql = await readFile(join(ops, 'supabase/migrations/20261204110000_0052_every_clean_before_you_leave.sql'), 'utf8');
  const ensure = sql.match(/create or replace function public\.ensure_job_sections\(p_job_id uuid\)[^]*?\$\$;/)[0];
  assert.match(ensure, /if exists \(select 1 from public\.job_sections where job_id = p_job_id\) then\s+return/);
  assert.match(ensure, /select p\.default_template_id into v_template/);
  assert.match(ensure, /public\.jobs j join public\.properties p on p\.id = j\.property_id/);
  assert.match(ensure, /template_id = v_template/);
  assert.match(ensure, /Every clean: before you leave/);
  assert.doesNotMatch(ensure, /21a2b118|0f57e0a1|f9a60cb1|delete from|update public\.job_/);
});

test('offline native source: Analyzer keeps normal active-role/assignment/home gates; only practice predicate needs scope exception', async () => {
  const sql = await readFile(join(root, 'tools/analyzer-integration/supabase/migrations/20261205180000_0087_cleaner_analyzer.sql'), 'utf8');
  const eligibility = sql.match(/create or replace function public\.ca_eligible\(p_job uuid, p_cleaner uuid\)[^]*?\$\$;/)[0];
  for (const guard of ["return 'NOT_A_CLEANER'", "return 'NOT_YOUR_JOB'", "return 'JOB_NOT_ACTIVE'", "return 'HOME_NOT_LINKED'", 'public.ca_practice(p_job)']) assert.ok(eligibility.includes(guard));
  assert.doesNotMatch(eligibility, /must_change_password|is_test|current_date|require_arrival_photo|checked_in_at/);
  const expansion = await readFile(migration, 'utf8');
  assert.doesNotMatch(expansion, /create or replace function public\.(?:ca_eligible|is_assigned|is_active_user|job_editable_by_me)/);
});

test('offline PostgreSQL parser: additive DDL and all procedural bodies parse without executing/applying SQL', t => {
  let available = true;
  try { execFileSync('python3', ['-c', 'import pglast'], { stdio: 'ignore' }); } catch { available = false; }
  if (!available) { t.skip('pglast unavailable: syntax parsing NOT verified; no database substitute used'); return; }
  const output = execFileSync('python3', ['-c', String.raw`
from pglast import parse_sql, parse_plpgsql
import re,sys
s=open(sys.argv[1]).read()
print('OFFLINE parse_sql statements:',len(parse_sql(s)))
count=0
for m in re.finditer(r'create(?: or replace)? function\s+public\.([^(]+)\(.*?\$\$;',s,re.I|re.S):
  if 'language plpgsql' in m.group(0):
    parse_plpgsql(m.group(0));count+=1
print('OFFLINE procedural definitions parsed:',count)
assert count==4
`, migration], { encoding: 'utf8' });
  assert.match(output, /parse_sql statements: 15/);
  assert.match(output, /procedural definitions parsed: 4/);
  t.diagnostic(output.trim());
});
