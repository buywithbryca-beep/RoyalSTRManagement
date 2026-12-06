// Source-only checks: no SDK, database, environment credentials, or network calls.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../supabase/migrations/20261206082500_tenouttaten_entity_deletion.sql', import.meta.url), 'utf8');
const sql = source.replace(/--[^\n]*/g, '');
const body = (name) => {
  const match = sql.match(new RegExp(`create function public\\.${name}\\([^]*?as \\$\\$([^]*?)\\$\\$;`, 'i'));
  assert.ok(match, `${name} exists`);
  return match[1];
};
const admin = body('tenouttaten_management_delete_assert_admin');
const plan = body('tenouttaten_management_delete_plan');
const preview = body('tenouttaten_management_delete_preview');
const remove = body('tenouttaten_management_delete');

test('every privileged function has an empty search path and fresh native admin authority', () => {
  assert.equal((sql.match(/security definer set search_path = ''/gi) || []).length, 4);
  for (const pattern of [/auth\.uid\(\)/, /auth\.jwt\(\)->>'role'/, /<> 'authenticated'/, /public\.profiles where id=v_actor and role='admin' and active/, /public\.is_admin\(\)/]) assert.match(admin, pattern);
  assert.match(preview, /v_actor:=public\.tenouttaten_management_delete_assert_admin\(\)/);
  assert.equal((remove.match(/v_actor:=public\.tenouttaten_management_delete_assert_admin\(\)/g) || []).length, 2);
  assert.doesNotMatch(sql, /security invoker|current_user\s*=|request\.jwt\.claims.*set_config/i);
});

test('RPC execution is authenticated-only and helpers have no client or service grant', () => {
  assert.match(sql, /revoke all on function[^]*from public,anon,authenticated,service_role;/);
  const grant = sql.match(/grant execute[^]*?;/gi);
  assert.equal(grant?.length, 1);
  assert.match(grant[0], /delete_preview\(text,uuid\)/);
  assert.match(grant[0], /delete\(text,uuid,timestamptz,text\) to authenticated/);
  assert.doesNotMatch(grant[0], /assert_admin|delete_plan|service_role|anon/);
});

test('preview rejects invalid, absent, self, admin, test and system identities without exposing records', () => {
  assert.match(preview, /p_kind not in \('property','cleaner'\)/);
  assert.match(preview, /p_id=v_actor/);
  assert.match(preview, /c043746f-bde8-459b-b8b4-060c7d452a9d/);
  assert.match(preview, /v_role is distinct from 'cleaner'/);
  assert.match(preview, /coalesce\(v_test,true\).*coalesce\(v_service,true\)/);
  assert.match(preview, /raw_app_meta_data->>'tenouttaten_internal_service'/);
  assert.match(preview, /errcode='P0002'/);
  assert.doesNotMatch(preview, /select \*|to_jsonb\([pu]\)|password|email|phone/i);
  for (const key of ['kind', 'id', 'name', 'updated_at', 'can_delete', 'dependencies', 'warnings']) assert.ok(preview.includes(`'${key}'`));
});

test('all inbound FKs including composite, non-public and cascade/set-null business references are discovered', () => {
  assert.match(plan, /with recursive roots/);
  for (const table of ['public.properties', 'public.profiles', 'auth.users']) assert.ok(plan.includes(`'${table}'::regclass`));
  assert.match(plan, /pg_catalog\.pg_constraint c on c\.confrelid=w\.relid and c\.contype='f'/);
  assert.match(plan, /unnest\(c\.conkey\) with ordinality/);
  assert.match(plan, /unnest\(c\.confkey\) with ordinality/);
  assert.match(plan, /not permit\.allowed/);
  assert.match(plan, /c\.confdeltype='c'/);
  assert.match(plan, /sn\.nspname='auth' and tn\.nspname='auth'/);
  assert.match(plan, /c\.conname='profiles_id_fkey' and j\.cols='id'/);
  assert.match(preview, /f\.conname='profiles_id_fkey' and f\.confdeltype='c'/);
  assert.match(preview, /execute 'select count\(\*\) from \('/);
  assert.match(preview, /if v_count>0 then/);
});

test('semantic UUID, storage ownership and linked-property guards retain historical audit pointers', () => {
  for (const col of ['property_id', 'ops_property_id', 'cleaner_id', 'user_id', 'auth_user_id', 'assigned_to', 'recipient_id', 'owner_id']) assert.ok(plan.includes(`'${col}'`));
  assert.match(plan, /a\.atttypid='uuid'::regtype/);
  assert.match(plan, /not exists\(select 1 from pg_catalog\.pg_constraint f/);
  assert.match(plan, /sc\.oid='public.audit_log'::regclass and not exists/);
  assert.match(plan, /sn\.nspname='storage' and sc\.relname in \('objects','buckets'\)/);
  assert.match(plan, /values \('owner'\),\('owner_id'\)/);
  assert.match(plan, /to_jsonb\(s\)->>%L/);
  for (const field of ['hospitable_property_id', 'default_template_id', 'cover_photo_path', 'photo_path']) assert.ok(preview.includes(`'${field}'`));
  assert.doesNotMatch(preview, /'rs_property_id'/);
  assert.match(preview, /RoyalSTR master property profile and audit history are retained/);
  assert.doesNotMatch(sql, /21a2b118-e252-4e7d-9ab0-a016c06b8d94|the seton social/i);
});

test('bounded deterministic write-conflicting locks precede row locks and fresh dependency revalidation', () => {
  assert.match(remove, /transaction_isolation'\)<>'read committed'/);
  assert.match(remove, /set_config\('lock_timeout','3s',true\)/);
  assert.match(remove, /pg_catalog\.pg_inherits/);
  assert.match(remove, /cardinality\(v_relations\)>=150/);
  assert.match(remove, /where c\.oid=any\(v_relations\) order by c\.oid/);
  assert.match(remove, /lock table only %I\.%I in share row exclusive mode/);
  assert.ok(remove.indexOf('lock table only') < remove.indexOf('for update'));
  assert.ok(remove.indexOf('for update') < remove.indexOf('v_preview:='));
  assert.ok(remove.indexOf('v_preview:=') < remove.indexOf('delete from only'));
  assert.match(remove, /v_plan is distinct from v_current_plan/);
  assert.match(plan, /union select 'public.profiles'::regclass/);
  for (const table of ['storage.objects', 'storage.buckets']) assert.ok(plan.includes(`union select '${table}'::regclass`));
});

test('exact-name and updated-at CAS protect the two and only two narrow native deletes', () => {
  assert.match(remove, /p_expected is null or v_updated is distinct from p_expected/);
  assert.match(remove, /v_name is null or p_confirmation is distinct from v_name/);
  assert.match(remove, /can_delete'\)::boolean is distinct from true/);
  assert.deepEqual(sql.match(/delete from[^;]+;/gi), [
    'delete from only public.properties where id=p_id and updated_at=p_expected and name=p_confirmation;',
    'delete from only auth.users where id=p_id;',
  ]);
  assert.match(remove, /get diagnostics v_count = row_count/);
  assert.match(remove, /v_count<>1/);
  assert.match(remove, /insert into public\.audit_log\(actor_id,entity,entity_id,action,old_values,new_values\)/);
  assert.match(remove, /jsonb_build_object\('kind',p_kind,'id',p_id,'name',v_name\)/);
  assert.match(remove, /return jsonb_build_object\('ok',true,'kind',p_kind,'id',p_id,'deleted',true\)/);
  assert.doesNotMatch(sql, /delete from (?:only )?(?:storage\.|public\.profiles|public\.audit_log)|truncate|create (?:table|trigger|policy)|alter (?:table|policy)|set_config\('(?!lock_timeout)/i);
});
