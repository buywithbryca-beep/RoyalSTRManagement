// Offline only. Source tests always run. Optional real in-memory PostgreSQL execution:
// node qa/native-entity-deletion-manual-sql.test.mjs /absolute/path/to/@electric-sql/pglite/dist/index.js
// No network, production DB, credentials, admin impersonation or app dependency changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
const migration = await readFile(new URL('../supabase/migrations/20261206095500_tenouttaten_manual_property_deletion.sql', import.meta.url), 'utf8');
const oldMigration = await readFile(new URL('../supabase/migrations/20261206082500_tenouttaten_entity_deletion.sql', import.meta.url), 'utf8');
const sql = migration.replace(/--[^\n]*/g, '');
test('manual migration is definition-only and preserves legacy contracts while requiring full-scope CAS', () => {
  assert.match(migration, /No live entity, storage object or business history is removed by this migration/);
  assert.match(sql, /create function public\.tenouttaten_management_delete\(p_kind text,p_id uuid,p_expected timestamptz,p_confirmation text,p_revision text\)/);
  assert.match(sql, /Manual property deletion requires the five-argument exact-scope revision contract/);
  assert.match(sql, /v_preview->>'revision' is distinct from p_revision/);
  assert.match(sql, /md5\(jsonb_build_object\('rows',v_revision_rows,'dependencies',v_dependencies,'history',v_history\)::text\)/);
  assert.match(sql, /v_count is distinct from v_expected_count/);
  assert.doesNotMatch(sql, /delete from (?:only )?(?:public\.(?:jobs|reservations|audit_log|photos|rs_captures)|storage\.)/i);
  assert.doesNotMatch(sql, /disable trigger|alter (?:table|policy)|create (?:table|policy)|set_config\('(?!lock_timeout)/i);
});
test('catalog plan protects unknown inbound references and only excludes exact selected setup rows', () => {
  for (const table of ['rs_properties', 'properties', 'templates', 'template_sections', 'template_items']) assert.match(sql, new RegExp(`'public\\.${table}'::regclass`));
  assert.match(sql, /pg_catalog\.pg_constraint c on c\.confrelid=r\.relation_oid and c\.contype='f'/);
  assert.match(sql, /unnest\(c\.conkey\) with ordinality/);
  assert.match(sql, /cardinality\(c\.conkey\)=1 and j\.target_cols='id'/);
  assert.match(sql, /not exists\(select 1 from \(%s\) chosen where chosen.id=s.id\)/);
  assert.match(sql, /sc\.oid<>'public.audit_log'::regclass/);
  assert.match(sql, /v_total>500/);
});
test('all source layers, cancelled historical mappings and storage paths are protected under deterministic locks', () => {
  for (const marker of ['hospitable', 'airbnb', 'source_metadata', 'is_manual', 'old_values', 'new_values', 'historical_property_id', 'historical_master_mapping', 'storage.objects']) assert.ok(sql.includes(marker));
  assert.match(sql, /public\.reservations b where b.property_id=any\(v_history\)/);
  assert.match(sql, /public\.jobs j where j.property_id=any\(v_history\)/);
  assert.doesNotMatch(sql, /b\.active|j\.status=/);
  assert.match(sql, /transaction_isolation'\)<>'read committed'/);
  assert.match(sql, /cardinality\(v_relations\)>=150/);
  assert.match(sql, /where c\.oid=any\(v_relations\) order by c\.oid/);
  assert.ok(sql.indexOf('lock table only') < sql.indexOf('for update'));
  assert.match(sql, /v_plan is distinct from v_current_plan/);
  assert.match(sql, /from public,anon,authenticated,service_role/);
  assert.match(sql, /grant execute on function public\.tenouttaten_management_delete\(text,uuid,timestamptz,text,text\) to authenticated/);
});

const pglitePath = process.argv[2];
const PGlite = pglitePath ? (await import(pathToFileURL(pglitePath))).PGlite : null;
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const fixtureSql = `
create role anon; create role authenticated; create role service_role;
create schema auth; create schema storage;
create function auth.uid() returns uuid language sql as $$ select '${id(99)}'::uuid $$;
create function auth.jwt() returns jsonb language sql as $$ select '{"role":"authenticated"}'::jsonb $$;
create table auth.users(id uuid primary key,raw_app_meta_data jsonb default '{}');
create table public.profiles(id uuid primary key references auth.users(id) on delete cascade,role text,active boolean,is_test boolean default false,full_name text,updated_at timestamptz default now());
create function public.is_admin() returns boolean language sql as $$ select true $$;
create table public.rs_properties(id uuid primary key,name text,updated_at timestamptz default now(),cover_path text);
create table public.properties(id uuid primary key,name text,updated_at timestamptz default now(),rs_property_id uuid references public.rs_properties(id) on delete set null,hospitable_property_id text,cover_photo_path text,photo_path text);
create table public.templates(id uuid primary key,property_id uuid references public.properties(id) on delete cascade,name text,updated_at timestamptz default now());
create table public.template_sections(id uuid primary key,template_id uuid references public.templates(id) on delete cascade,title text);
create table public.template_items(id uuid primary key,section_id uuid references public.template_sections(id) on delete cascade,label text);
alter table public.properties add column default_template_id uuid references public.templates(id) on delete set null;
create table public.jobs(id uuid primary key,property_id uuid references public.properties(id),external_source text,status text);
create table public.reservations(id uuid primary key,property_id uuid references public.properties(id) on delete cascade,external_source text,platform text,active boolean);
create table public.rs_notes(id uuid primary key,property_id uuid references public.rs_properties(id) on delete cascade,body text);
create table public.reference_photos(id uuid primary key,section_id uuid references public.template_sections(id) on delete cascade,storage_path text);
create table public.job_sections(id uuid primary key,source_section_id uuid references public.template_sections(id) on delete set null);
create table public.audit_log(id bigint generated always as identity primary key,actor_id uuid,entity text,entity_id uuid,action text,old_values jsonb,new_values jsonb);
create table storage.objects(id uuid primary key,name text,owner_id text);
create table storage.buckets(id text primary key,owner_id text);
insert into auth.users(id) values('${id(99)}');
insert into public.profiles(id,role,active,full_name) values('${id(99)}','admin',true,'Offline fixture admin');
insert into public.rs_properties(id,name) values('${id(1)}','Manual Home');
insert into public.properties(id,name,rs_property_id) values('${id(2)}','Manual Home','${id(1)}');
insert into public.templates(id,property_id,name) values('${id(3)}','${id(2)}','Unused checklist');
update public.properties set default_template_id='${id(3)}' where id='${id(2)}';
insert into public.template_sections(id,template_id,title) values('${id(4)}','${id(3)}','Unused room');
insert into public.template_items(id,section_id,label) values('${id(5)}','${id(4)}','Unused definition');
`;
async function fixture() {
  const db = new PGlite(); await db.exec(fixtureSql); await db.exec(oldMigration); await db.exec(migration); return db;
}
async function preview(db) { return (await db.query("select public.tenouttaten_management_delete_preview('manual_property',$1) as value", [id(1)])).rows[0].value; }
async function remove(db, value, extra = {}) {
  return db.query("select public.tenouttaten_management_delete('manual_property',$1,$2::timestamptz,$3,$4) as value", [id(1), value.updated_at, value.name, extra.revision || value.revision]);
}

test('offline PostgreSQL: migration compiles, preview includes default-template setup, and exact delete removes canonical master', { skip: !PGlite }, async () => {
  const db = await fixture();
  try {
    const value = await preview(db); assert.equal(value.can_delete, true, JSON.stringify(value.dependencies));
    assert.deepEqual(value.scope.map(entry => entry.count), [1, 1, 1, 1, 1]);
    const result = (await remove(db, value)).rows[0].value;
    assert.equal(result.deleted, true); assert.equal(result.revision, value.revision);
    for (const table of ['rs_properties','properties','templates','template_sections','template_items']) assert.equal((await db.query(`select count(*)::int as count from public.${table}`)).rows[0].count, 0);
    assert.equal((await db.query('select count(*)::int as count from public.audit_log')).rows[0].count, 1);
  } finally { await db.close(); }
});
test('offline PostgreSQL: canonical master without cleaning activation is removable; old four-argument manual mutation refuses', { skip: !PGlite }, async () => {
  const db = await fixture();
  try {
    await db.exec(`update public.properties set default_template_id=null; delete from public.properties;`);
    const value = await preview(db); assert.equal(value.can_delete, true); assert.deepEqual(value.scope.map(entry => entry.count), [1, 0, 0, 0, 0]);
    await assert.rejects(db.query("select public.tenouttaten_management_delete('manual_property',$1,$2::timestamptz,$3)", [id(1), value.updated_at, value.name]), /five-argument/);
    await remove(db, value); assert.equal((await db.query('select count(*)::int as count from public.rs_properties')).rows[0].count, 0);
  } finally { await db.close(); }
});
test('offline PostgreSQL: changed checklist definitions invalidate full-scope CAS even when master updated_at did not change', { skip: !PGlite }, async () => {
  const db = await fixture();
  try {
    const value = await preview(db); await db.exec("update public.template_items set label='Changed definition'");
    const newer = await preview(db); assert.equal(newer.updated_at, value.updated_at); assert.notEqual(newer.revision, value.revision);
    await assert.rejects(remove(db, value), /scope changed/);
    assert.equal((await db.query('select count(*)::int as count from public.rs_properties')).rows[0].count, 1);
  } finally { await db.close(); }
});
test('offline PostgreSQL: direct, master metadata, historical provider and cancelled reservation sources all block', { skip: !PGlite }, async () => {
  const db = await fixture();
  try {
    for (const setup of [
      "update public.properties set hospitable_property_id='provider-id'",
      `alter table public.rs_properties add column source_metadata jsonb; update public.rs_properties set source_metadata='{"provider":"Airbnb"}'`,
      `insert into public.audit_log(entity,entity_id,old_values,new_values) values('properties','${id(2)}','{"rs_property_id":"${id(1)}","hospitable_property_id":"old-id"}','{"rs_property_id":null,"hospitable_property_id":null}')`,
      `insert into public.reservations(id,property_id,external_source,platform,active) values('${id(8)}','${id(2)}','hospitable','airbnb',false)`,
      `insert into public.audit_log(entity,entity_id,old_values,new_values) values('properties','${id(7)}','{"rs_property_id":"${id(1)}"}','{"rs_property_id":null}'); insert into public.jobs(id,property_id,external_source,status) values('${id(9)}',null,'hospitable','cancelled'); alter table public.jobs drop constraint jobs_property_id_fkey; update public.jobs set property_id='${id(7)}'`,
    ]) {
      await db.exec('begin'); await db.exec(setup);
      const value = await preview(db); assert.equal(value.can_delete, false, setup);
      await assert.rejects(remove(db, value), /dependencies block deletion/);
      await db.exec('rollback');
    }
  } finally { await db.close(); }
});
test('offline PostgreSQL: unknown composite/cascade/set-null FKs, stored media, shared templates and historical evidence are blockers', { skip: !PGlite }, async () => {
  const db = await fixture();
  try {
    for (const setup of [
      `create schema foreign_business; create table foreign_business.history(id uuid primary key,home uuid references public.rs_properties(id) on delete cascade); insert into foreign_business.history values('${id(8)}','${id(1)}')`,
      `insert into public.job_sections(id,source_section_id) values('${id(8)}','${id(4)}')`,
      `insert into public.rs_notes(id,property_id,body) values('${id(8)}','${id(1)}','Keep evidence')`,
      `insert into storage.objects(id,name) values('${id(8)}','${id(1)}/orphan-photo.jpg')`,
      `insert into public.templates(id,name) values('${id(8)}','Shared template'); update public.properties set default_template_id='${id(8)}'`,
      `create table public.unknown_pointer(id uuid primary key,ops_property_id uuid); insert into public.unknown_pointer values('${id(8)}','${id(2)}')`,
      `alter table public.template_items add constraint item_id_label_unique unique(id,label); create table public.unknown_composite(item uuid,label text,foreign key(item,label) references public.template_items(id,label) on delete cascade); insert into public.unknown_composite values('${id(5)}','Unused definition')`,
    ]) {
      await db.exec('begin'); await db.exec(setup); const value = await preview(db); assert.equal(value.can_delete, false, setup); assert.ok(value.dependencies.length);
      await assert.rejects(remove(db, value), /dependencies block deletion/); await db.exec('rollback');
    }
  } finally { await db.close(); }
});
test('offline PostgreSQL: old property kind keeps master and old cleaner kind still removes only unused identity', { skip: !PGlite }, async () => {
  const db = await fixture();
  try {
    await db.exec('update public.properties set default_template_id=null; delete from public.templates;');
    const property = (await db.query("select public.tenouttaten_management_delete_preview('property',$1) as value", [id(2)])).rows[0].value;
    assert.equal(property.can_delete, true);
    await db.query("select public.tenouttaten_management_delete('property',$1,$2::timestamptz,$3)", [id(2), property.updated_at, property.name]);
    assert.equal((await db.query('select count(*)::int as count from public.rs_properties')).rows[0].count, 1);
    await db.exec(`insert into auth.users(id) values('${id(10)}'); insert into public.profiles(id,full_name,role,active) values('${id(10)}','Unused cleaner','cleaner',true);`);
    const cleaner = (await db.query("select public.tenouttaten_management_delete_preview('cleaner',$1) as value", [id(10)])).rows[0].value;
    assert.equal(cleaner.can_delete, true, JSON.stringify(cleaner.dependencies));
    await db.query("select public.tenouttaten_management_delete('cleaner',$1,$2::timestamptz,$3)", [id(10), cleaner.updated_at, cleaner.name]);
    assert.equal((await db.query('select count(*)::int as count from auth.users where id=$1', [id(10)])).rows[0].count, 0);
    assert.equal((await db.query('select count(*)::int as count from public.profiles where id=$1', [id(10)])).rows[0].count, 0);
  } finally { await db.close(); }
});
test('offline PostgreSQL: fresh inactive-admin authority, changed exact name, and shared template users refuse writes', { skip: !PGlite }, async () => {
  const db = await fixture();
  try {
    const value = await preview(db);
    await db.exec('update public.profiles set active=false');
    await assert.rejects(remove(db, value), /active authenticated OPS administrator/);
    await assert.rejects(preview(db), /active authenticated OPS administrator/);
    await db.exec('update public.profiles set active=true');
    await db.exec("update public.rs_properties set name='Changed name'");
    await assert.rejects(remove(db, value), /home changed or its exact name/);
    await db.exec(`insert into public.properties(id,name,default_template_id) values('${id(8)}','Other property','${id(3)}')`);
    const blocked = await preview(db); assert.equal(blocked.can_delete, false);
    assert.ok(blocked.dependencies.some(entry => entry.column === 'default_template_id'));
    assert.equal((await db.query("select has_function_privilege('anon','public.tenouttaten_management_delete(text,uuid,timestamptz,text,text)','execute') as allowed")).rows[0].allowed, false);
    assert.equal((await db.query("select has_function_privilege('authenticated','public.tenouttaten_manual_property_preview(uuid)','execute') as allowed")).rows[0].allowed, false);
  } finally { await db.close(); }
});
