import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Offline only. No network client, live database, real property or deletion RPC is used.
const root = fileURLToPath(new URL('../', import.meta.url));
const temp = await mkdtemp(join(tmpdir(), 'master-property-controls-'));
after(() => rm(temp, { recursive: true, force: true }));
const { build } = createRequire(join(root, 'package.json'))('esbuild');
await build({ entryPoints: [join(root, 'src/manager/nativeManagement.ts')], outfile: join(temp, 'management.mjs'), bundle: true, platform: 'node', format: 'esm', logLevel: 'silent' });
const api = await import(pathToFileURL(join(temp, 'management.mjs')));
const source = await readFile(join(root, 'src/manager/nativeManagement.ts'), 'utf8');
const ui = await readFile(join(root, 'src/manager/NativeManagementControls.tsx'), 'utf8');
const sql = await readFile(join(root, 'supabase/migrations/20261206104500_tenouttaten_master_property_controls.sql'), 'utf8');
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const home = id(1), otherHome = id(2), property = id(3), admin = id(99);
const timestamp = '2026-12-06T09:00:00+00:00';
const input = { masterHomeId: home, name: '  Manual home  ', address: '  10 Main Street  ' };
function fixture(options = {}) {
  const calls = { rpc: [], auth: 0, saved: [] };
  const controller = new AbortController();
  const details = { id: home, name: 'Manual home', address: '10 Main Street', updated_at: timestamp, editable: true, reason: null, ...options.details };
  const context = {
    signal: controller.signal,
    async beforeWrite() { calls.auth++; if (options.denyAuthAt && calls.auth >= options.denyAuthAt) throw new api.NativeManagementError('Active admin required.'); },
    saved(value) { calls.saved.push(value); },
    async run(work) { return await work; },
  };
  const client = {
    from() { throw Error('No direct browser table reads/writes are allowed in these master helpers.'); },
    rpc(name, args) {
      return {
        abortSignal(signal) { assert.equal(signal, controller.signal); return this; },
        async then(resolve, reject) {
          calls.rpc.push({ name, args, auth: calls.auth });
          if (options.throwRpc) return reject(Error('Synthetic connection loss'));
          if (options.abortRpc) controller.abort();
          if (options.error && (options.errorFor === undefined || options.errorFor === name)) return resolve({ error: { code: options.error }, data: null });
          if (name === 'tenouttaten_master_property_details') return resolve({ data: Object.hasOwn(options, 'detailReceipt') ? options.detailReceipt : details, error: null });
          const data = Object.hasOwn(options, 'receipt') ? options.receipt : { ok: true, id: home, updated_at: timestamp, [name === 'tenouttaten_create_master_property' ? 'created' : 'edited']: true };
          return resolve({ data, error: null });
        },
      };
    },
  };
  return { client, context, calls, controller };
}

test('normalized exact-name/nonempty-address convenience matches include archived-directory entries and never merge', () => {
  const homes = [{ id: home, name: '  MANUAL\t Home ', address: null }, { id: otherHome, name: 'Other', address: ' 10  MAIN\nStreet ' }];
  assert.deepEqual(api.findNativeMasterHomeMatches(homes, 'manual home', '10 main street').map(x => x.id), [home, otherHome]);
  assert.deepEqual(api.findNativeMasterHomeMatches(homes, 'different', ''), []);
  assert.deepEqual(api.findNativeMasterHomeMatches(homes, 'manual home', '', home), []);
  assert.equal(homes[0].name, '  MANUAL\t Home ');
});

test('create calls only the small verified wrapper with the retained canonical UUID and exact three args', async () => {
  const f = fixture();
  const notice = await api.createNativeMasterHome(f.client, input, f.context);
  assert.deepEqual(f.calls.rpc, [{ name: 'tenouttaten_create_master_property', args: { p_id: home, p_name: 'Manual home', p_address: '10 Main Street' }, auth: 1 }]);
  assert.deepEqual(f.calls.saved, [home]);
  assert.match(notice, /shared RoyalSTR directory/);
  assert.match(notice, /Cleaning is not activated/);
  assert.doesNotMatch(notice, /activated successfully/);
});

test('blank optional address is sent explicitly without invented contact, purpose or stage browser fields', async () => {
  const f = fixture();
  await api.createNativeMasterHome(f.client, { ...input, address: '   ' }, f.context);
  assert.deepEqual(f.calls.rpc[0].args, { p_id: home, p_name: 'Manual home', p_address: '' });
});

test('invalid create IDs, names and addresses fail before any RPC', async () => {
  for (const patch of [{ masterHomeId: 'invalid' }, { name: '' }, { name: 'x'.repeat(201) }, { address: 'x'.repeat(1001) }, { address: null }]) {
    const f = fixture();
    await assert.rejects(api.createNativeMasterHome(f.client, { ...input, ...patch }, f.context), /valid|name|address/i);
    assert.equal(f.calls.rpc.length, 0);
    assert.deepEqual(f.calls.saved, []);
  }
});

test('create fails closed on missing facade authority and aborted auth context', async () => {
  const denied = fixture({ denyAuthAt: 1 });
  await assert.rejects(api.createNativeMasterHome(denied.client, input, denied.context), /admin/i);
  assert.equal(denied.calls.rpc.length, 0);
  const aborted = fixture(); aborted.controller.abort();
  await assert.rejects(api.createNativeMasterHome(aborted.client, input, aborted.context), e => e.code === 'auth');
  assert.equal(aborted.calls.rpc.length, 0);
});

test('master detail decoding requires exact identity, source decision, reason and current timestamp', async () => {
  const good = fixture();
  assert.deepEqual(await api.readNativeMasterHomeDetails(good.client, home, good.context), { id: home, name: 'Manual home', address: '10 Main Street', updatedAt: timestamp, editable: true, reason: null });
  assert.deepEqual(good.calls.rpc[0].args, { p_id: home });
  for (const patch of [{ id: otherHome }, { updated_at: null }, { editable: undefined }, { editable: false, reason: null }, { reason: 42 }, { address: undefined }]) {
    const f = fixture({ details: patch });
    await assert.rejects(api.readNativeMasterHomeDetails(f.client, home, f.context), /verified/);
  }
  for (const detailReceipt of [null, [], 'not a record']) {
    const f = fixture({ detailReceipt });
    await assert.rejects(api.readNativeMasterHomeDetails(f.client, home, f.context), /verified/);
  }
});

test('edit re-reads source/revision and rechecks fresh admin authority immediately before exact partial RPC', async () => {
  const f = fixture();
  const notice = await api.editNativeMasterHome(f.client, { ...input, expectedUpdatedAt: timestamp }, f.context);
  assert.deepEqual(f.calls.rpc, [
    { name: 'tenouttaten_master_property_details', args: { p_id: home }, auth: 1 },
    { name: 'tenouttaten_edit_master_property', args: { p_id: home, p_name: 'Manual home', p_address: '10 Main Street', p_expected: timestamp }, auth: 2 },
  ]);
  assert.deepEqual(f.calls.saved, [home]);
  assert.match(notice, /name and address only/);
  assert.match(notice, /same UUID/);
});

test('edit cannot write when source is connected, current revision is stale, or authority changes', async () => {
  for (const options of [{ details: { editable: false, reason: 'Connected source protected.' } }, { details: { updated_at: '2026-12-06T10:00:00Z' } }, { denyAuthAt: 2 }]) {
    const f = fixture(options);
    await assert.rejects(api.editNativeMasterHome(f.client, { ...input, expectedUpdatedAt: timestamp }, f.context), /protected|changed|admin/i);
    assert.deepEqual(f.calls.rpc.map(c => c.name), ['tenouttaten_master_property_details']);
    assert.deepEqual(f.calls.saved, []);
  }
  const f = fixture();
  await assert.rejects(api.editNativeMasterHome(f.client, { ...input, expectedUpdatedAt: 'not a revision' }, f.context), /revision/);
  assert.equal(f.calls.rpc.length, 0);
});

test('server CAS/source conflicts and duplicate checks are truthful conflicts, not success or fallback writes', async () => {
  for (const code of ['40001', 'P0002', '55000', '23505']) {
    const f = fixture({ error: code, errorFor: 'tenouttaten_edit_master_property' });
    await assert.rejects(api.editNativeMasterHome(f.client, { ...input, expectedUpdatedAt: timestamp }, f.context), e => e.code === 'conflict');
    assert.equal(f.calls.rpc.length, 2);
    assert.deepEqual(f.calls.saved, []);
  }
});

test('permission failures, missing migration and unknown backend errors expose no backend details and never retry', async () => {
  for (const code of ['42501', 'PGRST202', 'network']) {
    const f = fixture({ error: code });
    await assert.rejects(api.createNativeMasterHome(f.client, input, f.context), e => code === '42501' ? e.code === 'auth' : /could not be confirmed/.test(e.message));
    assert.equal(f.calls.rpc.length, 1);
    assert.deepEqual(f.calls.saved, []);
  }
  const f = fixture({ throwRpc: true });
  await assert.rejects(api.createNativeMasterHome(f.client, input, f.context), /No automatic retry/);
  assert.equal(f.calls.rpc.length, 1);
});

test('auth invalidation after an RPC prevents a success return', async () => {
  const f = fixture({ abortRpc: true });
  await assert.rejects(api.createNativeMasterHome(f.client, input, f.context), e => e.code === 'auth');
  assert.deepEqual(f.calls.saved, []);
});

test('missing/malformed/wrong-identity receipts cannot claim a successful save', async () => {
  for (const receipt of [null, [], {}, { ok: true, id: otherHome, created: true, updated_at: timestamp }, { ok: true, id: home, edited: true, updated_at: timestamp }]) {
    const f = fixture({ receipt });
    await assert.rejects(api.createNativeMasterHome(f.client, input, f.context), /not confirmed/);
    assert.deepEqual(f.calls.saved, []);
  }
  const f = fixture({ receipt: { ok: true, id: home, created: true, updated_at: 'bad revision' } });
  await assert.rejects(api.createNativeMasterHome(f.client, input, f.context), /acknowledged/);
  assert.deepEqual(f.calls.saved, [home], 'known acknowledged save remains available to existing partial-save handling');
});

const functions = [...sql.matchAll(/create function public\.(\w+)\([^]*?\$\$;/gi)].map(m => m[0]);
const createSql = functions.find(s => s.includes('tenouttaten_create_master_property('));
const editSql = functions.find(s => s.includes('tenouttaten_edit_master_property('));
const detailSql = functions.find(s => s.includes('tenouttaten_master_property_details('));

test('draft SQL has exactly three fixed-search-path endpoints and each uses the existing real admin assertion', () => {
  assert.equal(functions.length, 3);
  for (const fn of functions) {
    assert.match(fn, /security definer set search_path = ''/);
    assert.match(fn, /v_actor := public\.tenouttaten_manager_assert_admin\(\)/);
  }
  assert.equal((sql.match(/revoke all on function[^;]+from public,anon,authenticated,service_role;/g) || []).length, 3);
  assert.equal((sql.match(/grant execute on function[^;]+to authenticated;/g) || []).length, 3);
  assert.doesNotMatch(sql, /create (?:table|(?:unique )?index|trigger)|alter table|disable trigger|delete from|truncate/i);
  assert.doesNotMatch(sql.replaceAll(/--[^\n]*/g, ''), /create or replace/);
});

test('new master creation serializes native writes and refuses an existing ID before the verified full native upsert', () => {
  assert.match(createSql, /current_setting\('transaction_isolation'\)<>'read committed'/);
  assert.match(createSql, /lock_timeout','3s'/);
  assert.match(createSql, /lock table public\.rs_properties in share row exclusive mode/);
  const order = ['lock table public.rs_properties', 'where p.id=p_id', 'v_normal_name :=', 'v_saved := public.rs_save_property('];
  for (let i = 1; i < order.length; i++) assert.ok(createSql.indexOf(order[i - 1]) < createSql.indexOf(order[i]));
  assert.match(createSql, /rs_save_property\(p_id:=p_id,p_name:=v_name,p_address:=v_address,\s*p_purpose:=null,p_stage:=null,p_contact:=null\)/);
  assert.doesNotMatch(createSql, /insert into public\.|update public\./);
});

test('bounded duplicate checks apply to all masters, including archived ones, with no invented global uniqueness', () => {
  for (const fn of [createSql, editSql]) {
    assert.match(fn, /limit 10001/);
    assert.match(fn, /pg_advisory_xact_lock\(180045,104500\)/);
    assert.match(fn, /regexp_replace\(coalesce\(p\.name,''\),'\[\[:space:\]\]\+',' ','g'\)/);
    assert.match(fn, /v_normal_address<>''/);
    assert.match(fn, /errcode='23505'/);
  }
  assert.doesNotMatch(createSql, /where[^;]*archived_at is null/);
  assert.match(editSql, /p\.id<>p_id/);
});

test('edit changes only master name/address/timestamp and linked cleaning labels under locks and CAS; no full rewrite or link mutation', () => {
  assert.match(editSql, /where p\.id=p_id for update/);
  assert.match(editSql, /v_updated is distinct from p_expected/);
  assert.match(editSql, /limit 501/);
  assert.match(editSql, /limit 2001/);
  assert.match(editSql, /public\.properties p[^;]+for update/);
  assert.match(editSql, /public\.reservations r[^;]+for share/);
  assert.match(editSql, /public\.jobs j[^;]+for share/);
  assert.ok(editSql.indexOf('for update') < editSql.indexOf('v_details := public.tenouttaten_master_property_details(p_id)'));
  assert.match(editSql, /update public\.rs_properties set name=v_name,address=v_address,updated_at=clock_timestamp\(\)\s+where id=p_id and updated_at=p_expected returning updated_at into v_updated/);
  assert.match(editSql, /update public\.properties set name=v_name,address=v_address where rs_property_id=p_id;/);
  const labelUpdate = editSql.indexOf('update public.properties set');
  assert.ok(editSql.indexOf('v_details := public.tenouttaten_master_property_details(p_id)') < labelUpdate);
  assert.ok(editSql.indexOf("errcode='23505'") < labelUpdate);
  assert.ok(editSql.indexOf("if not found then raise exception using errcode='40001',message='The master changed before saving.") < labelUpdate);
  assert.equal((sql.match(/\bupdate public\./gi) || []).length, 2);
  assert.doesNotMatch(editSql, /rs_save_property\(|rs_link_cleaning_home\(|set rs_property_id|set stage|set contact/);
});

test('current and historical provider sources and pinned internal configuration are protected without private data in the response', () => {
  for (const token of ['tenouttaten_manual_property_provider_marker', 'tenouttaten_manual_property_history_ids', 'a.old_values', 'a.new_values', "a.entity in ('reservations','jobs')", 'public.reservations', 'public.jobs', "v_master->>'archived_at' is null", api.PINNED_SETON_PROPERTY]) assert.ok(detailSql.includes(token), token);
  const receipt = detailSql.slice(detailSql.indexOf('return jsonb_build_object'));
  assert.doesNotMatch(receipt, /contact|cover_path|purpose|orientation|provider_id/);
  assert.match(receipt, /'editable',v_editable/);
});

test('Homes UI keeps existing mechanisms and offers explicit separate manual create/edit with fail-closed facade wiring', () => {
  for (const token of ['Add manual property', 'Edit manual master name/address', 'Activate cleaning service', 'Delete manual property', 'Delete cleaning configuration', 'Edit property details']) assert.ok(ui.includes(token), token);
  assert.match(ui, /disabled=\{locked \|\| !management\.createMasterHome\}/);
  assert.match(ui, /!management\.getMasterHomeDetails \|\| !management\.editMasterHome/);
  assert.match(source, /getMasterHomeDetails\?/);
  assert.match(source, /createMasterHome\?/);
  assert.match(source, /editMasterHome\?/);
  assert.match(ui, /uncertain \|\| !supported/);
  assert.match(ui, /creating && matches\.length > 0/);
  assert.match(ui, /Master UUID stays/);
  assert.match(ui, /No creation, activation or linking runs until you explicitly confirm/);
  assert.match(ui, /creation stays disabled in this form/);
  assert.doesNotMatch(ui, /localStorage|sessionStorage|createClient\(/);
  assert.match(source, /client\.rpc\('tenouttaten_activate_cleaning_home'/);
});

// Optional actual PostgreSQL/PLpgSQL execution, entirely in memory with synthetic fixtures.
// Install @electric-sql/pglite OUTSIDE the repo and set MASTER_PROPERTY_PGLITE_MODULE to
// its absolute dist/index.js path. Default tests need no new project dependency.
const localRuntime = process.env.MASTER_PROPERTY_PGLITE_MODULE;
test('draft SQL executes against synthetic local PostgreSQL fixtures (never live)', { skip: !localRuntime }, async t => {
  const { PGlite } = await import(pathToFileURL(localRuntime).href);
  const db = new PGlite();
  try {
    const managerMigration = await readFile(join(root, 'supabase/migrations/20261206080000_tenouttaten_manager_actions.sql'), 'utf8');
    const deletionMigration = await readFile(join(root, 'supabase/migrations/20261206095500_tenouttaten_manual_property_deletion.sql'), 'utf8');
    const extracted = (text, name) => text.match(new RegExp(`create function public\\.${name}\\([^]*?\\$\\$;`, 'i'))?.[0];
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth;
      create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      create function auth.jwt() returns jsonb language sql as $$ select jsonb_build_object('role',current_setting('request.jwt.claim.role',true)) $$;
      create table public.profiles(id uuid primary key,role text,active boolean);
      create function public.is_admin() returns boolean language sql security definer set search_path='' as $$ select exists(select 1 from public.profiles where id=auth.uid() and role='admin' and active) $$;
      create table public.rs_properties(id uuid primary key,name text not null,address text,purpose text not null default 'str',stage text not null default 'prospect',contact text,created_by uuid,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),archived_at timestamptz,cover_path text,is_profile boolean not null default true,orientation jsonb not null default '{}',future_field jsonb);
      create table public.properties(id uuid primary key,rs_property_id uuid references public.rs_properties(id),name text,address text,hospitable_property_id text,extra_settings jsonb);
      create table public.reservations(id uuid primary key,property_id uuid references public.properties(id),external_source text,external_id text);
      create table public.jobs(id uuid primary key,property_id uuid references public.properties(id),external_source text);
      create table public.audit_log(entity text,entity_id uuid,old_values jsonb,new_values jsonb);
      create function public.rs_save_property(p_id uuid,p_name text,p_address text,p_purpose text,p_stage text,p_contact text) returns uuid language plpgsql security definer set search_path='' as $$
      begin
        if not public.is_admin() then raise exception 'Admins only.'; end if;
        insert into public.rs_properties(id,name,address,purpose,stage,contact,created_by)
        values(p_id,trim(p_name),nullif(trim(p_address),''),coalesce(p_purpose,'str'),coalesce(p_stage,'prospect'),nullif(trim(p_contact),''),auth.uid())
        on conflict(id) do update set name=excluded.name,address=excluded.address,purpose=excluded.purpose,stage=excluded.stage,contact=excluded.contact,updated_at=now();
        return p_id;
      end; $$;
      ${extracted(managerMigration, 'tenouttaten_manager_assert_admin')}
      ${extracted(deletionMigration, 'tenouttaten_manual_property_history_ids')}
      ${extracted(deletionMigration, 'tenouttaten_manual_property_provider_marker')}
      insert into public.profiles values('${admin}','admin',true);
      select set_config('request.jwt.claim.sub','${admin}',false),set_config('request.jwt.claim.role','authenticated',false);
    `);
    await db.exec(sql);
    async function isolated(body) {
      await db.exec('begin');
      try { await body(); } finally { await db.exec('rollback'); }
    }
    async function seed() {
      await db.query(`insert into public.rs_properties(id,name,address,stage,contact,updated_at,cover_path,is_profile,orientation,future_field) values($1,'Manual home','10 Main Street','active','Retain private contact',$2,'retain.webp',false,'{"floor":"second"}','{"unknown":"retain"}')`, [home, timestamp]);
      await db.query(`insert into public.properties(id,rs_property_id,name,address,extra_settings) values($1,$2,'Old cleaning label','Old cleaning address','{"pay":88}')`, [property, home]);
    }
    const details = async () => (await db.query('select public.tenouttaten_master_property_details($1) as value', [home])).rows[0].value;
    const edit = (name = 'Renamed manual') => db.query('select public.tenouttaten_edit_master_property($1,$2,$3,$4) as value', [home, timestamp, name, '11 Main Street']);
    const snapshot = async () => Object.fromEntries(await Promise.all(
      ['rs_properties', 'properties', 'reservations', 'jobs', 'audit_log'].map(async table => [table,
        (await db.query(`select to_jsonb(p) as value from public.${table} p order by to_jsonb(p)->>'id',to_jsonb(p)::text`)).rows.map(row => row.value),
      ]),
    ));
    async function rejectsUnchanged(work, code) {
      const before = await snapshot();
      await db.exec('savepoint protected_edit');
      await assert.rejects(work, error => error.code === code);
      await db.exec('rollback to savepoint protected_edit; release savepoint protected_edit');
      assert.deepEqual(await snapshot(), before, 'rejected edit preserves masters, configurations, reservations, jobs and audit history atomically');
    }
    await t.test('native creation returns one canonical master with real native defaults, no cleaning configuration', () => isolated(async () => {
      const result = (await db.query('select public.tenouttaten_create_master_property($1,$2,$3) as value', [home, ' New home ', ' '])).rows[0].value;
      assert.equal(result.id, home); assert.equal(result.created, true);
      const row = (await db.query('select id,name,address,purpose,stage,contact,created_by from public.rs_properties where id=$1', [home])).rows[0];
      assert.deepEqual(row, { id: home, name: 'New home', address: null, purpose: 'str', stage: 'prospect', contact: null, created_by: admin });
      assert.equal((await db.query('select count(*)::integer as count from public.properties')).rows[0].count, 0);
    }));
    await t.test('UUID collision never reaches the native upsert overwrite branch', () => isolated(async () => {
      await seed();
      await assert.rejects(db.query('select public.tenouttaten_create_master_property($1,$2,$3)', [home, 'Overwrite', 'Other address']), e => e.code === '40001');
    }));
    await t.test('normalized name duplicate on an archived master is rejected', () => isolated(async () => {
      await seed(); await db.query('update public.rs_properties set archived_at=now() where id=$1', [home]);
      await assert.rejects(db.query('select public.tenouttaten_create_master_property($1,$2,$3)', [otherHome, 'MANUAL  HOME', '']), e => e.code === '23505');
    }));
    await t.test('normalized nonempty address duplicate is rejected', () => isolated(async () => {
      await seed();
      await assert.rejects(db.query('select public.tenouttaten_create_master_property($1,$2,$3)', [otherHome, 'Different', ' 10   MAIN STREET ']), e => e.code === '23505');
    }));
    await t.test('manual edit changes all linked cleaning labels only, preserving unrelated configs, IDs, mappings, settings, jobs and history exactly', () => isolated(async () => {
      await seed();
      await db.query("insert into public.rs_properties(id,name,address) values($1,'Unrelated master','Other address')", [otherHome]);
      await db.query(`insert into public.properties(id,rs_property_id,name,address,extra_settings) values
        ($1,$2,'Second linked label','Second linked address','{"pay":99,"unknown":[1,2]}'),
        ($3,$4,'Unrelated cleaning label','Unrelated cleaning address','{"retain":true}')`, [id(4), home, id(6), otherHome]);
      await db.query('insert into public.reservations(id,property_id) values($1,$2)', [id(7), property]);
      await db.query('insert into public.jobs(id,property_id) values($1,$2)', [id(8), id(4)]);
      await db.query("insert into public.audit_log values('properties',$1,$2,$3)", [property, { name: 'Prior manual label' }, { name: 'Old cleaning label' }]);
      assert.equal((await details()).editable, true);
      const beforeState = await snapshot();
      const before = beforeState.rs_properties.find(row => row.id === home);
      const receipt = (await edit()).rows[0].value;
      const afterState = await snapshot();
      const after = afterState.rs_properties.find(row => row.id === home);
      assert.equal(receipt.edited, true); assert.equal(receipt.id, home); assert.equal(after.id, home); assert.equal(after.name, 'Renamed manual'); assert.equal(after.address, '11 Main Street');
      for (const key of Object.keys(before)) if (!['name','address','updated_at'].includes(key)) assert.deepEqual(after[key], before[key], key);
      assert.notEqual(after.updated_at, before.updated_at);
      assert.equal(afterState.rs_properties.length, beforeState.rs_properties.length);
      assert.deepEqual(afterState.rs_properties.find(row => row.id === otherHome), beforeState.rs_properties.find(row => row.id === otherHome));
      assert.deepEqual(afterState.properties, beforeState.properties.map(config => config.rs_property_id === home
        ? { ...config, name: 'Renamed manual', address: '11 Main Street' }
        : config));
      for (const table of ['reservations', 'jobs', 'audit_log']) assert.deepEqual(afterState[table], beforeState[table], table);
    }));
    await t.test('linked-label write failure rolls the preceding master CAS update back atomically', () => isolated(async () => {
      await seed();
      await db.exec("alter table public.properties add constraint synthetic_label_protection check (name <> 'Renamed manual')");
      await rejectsUnchanged(() => edit(), '23514');
    }));
    await t.test('stale CAS rejects without edit', () => isolated(async () => {
      await seed(); await db.query('update public.rs_properties set updated_at=now() where id=$1', [home]);
      await rejectsUnchanged(() => edit(), '40001');
    }));
    await t.test('current Hospitable source blocks master name/address editing', () => isolated(async () => {
      await seed(); await db.query("update public.properties set hospitable_property_id='connected-source' where id=$1", [property]);
      assert.equal((await details()).editable, false);
      await rejectsUnchanged(() => edit(), '55000');
    }));
    await t.test('retained historical source snapshot blocks editing after the current provider ID is cleared', () => isolated(async () => {
      await seed();
      await db.query("insert into public.audit_log values('properties',$1,$2,null)", [property, { rs_property_id: home, hospitable_property_id: 'historical-source' }]);
      assert.equal((await details()).editable, false);
      await rejectsUnchanged(() => edit(), '55000');
    }));
    await t.test('retained reservation provider snapshot protects source even after source fields were cleared', () => isolated(async () => {
      await seed();
      await db.query("insert into public.audit_log values('reservations',$1,$2,null)", [id(5), { property_id: property, external_source: 'hospitable', external_id: 'old-booking' }]);
      assert.equal((await details()).editable, false);
      await rejectsUnchanged(() => edit(), '55000');
    }));
    await t.test('historically linked configuration now mapped elsewhere blocks all master and label changes', () => isolated(async () => {
      await seed();
      await db.query("insert into public.rs_properties(id,name) values($1,'Other master')", [otherHome]);
      await db.query("insert into public.properties(id,rs_property_id,name,address,extra_settings) values($1,$2,'Retain historical config','Retain address','{\"unknown\":true}')", [id(4), otherHome]);
      await db.query("insert into public.audit_log values('properties',$1,$2,$3)", [id(4), { rs_property_id: home }, { rs_property_id: otherHome }]);
      assert.equal((await details()).editable, false);
      await rejectsUnchanged(() => edit(), '55000');
    }));
    await t.test('archived master cannot be edited', () => isolated(async () => {
      await seed(); await db.query('update public.rs_properties set archived_at=now() where id=$1', [home]);
      assert.equal((await details()).editable, false);
      await rejectsUnchanged(() => edit(), '55000');
    }));
    await t.test('another master normalized name blocks an edit rather than merging or relinking', () => isolated(async () => {
      await seed(); await db.query("insert into public.rs_properties(id,name) values($1,'Renamed  MANUAL')", [otherHome]);
      await rejectsUnchanged(() => edit(), '23505');
    }));
    await t.test('another archived master normalized address blocks master and linked-label edits', () => isolated(async () => {
      await seed();
      await db.query("insert into public.rs_properties(id,name,address,archived_at) values($1,'Different master',' 11  MAIN STREET ',now())", [otherHome]);
      await rejectsUnchanged(() => edit(), '23505');
    }));
    await t.test('inactive administrator does not gain authority through security definer', () => isolated(async () => {
      await seed(); await db.query('update public.profiles set active=false where id=$1', [admin]);
      await assert.rejects(details(), e => e.code === '42501');
    }));
    await t.test('anonymous role has no execute privilege', () => isolated(async () => {
      await seed(); await db.exec('set local role anon');
      await assert.rejects(details(), e => e.code === '42501');
    }));
  } finally { await db.close(); }
});
