// Source-only contract checks: no database, credentials, SDK, network or migration execution.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../supabase/migrations/20261206083500_tenouttaten_master_activation.sql', import.meta.url), 'utf8');
const sql = source.replace(/--[^\n]*/g, '');
const declaration = sql.match(/create function public\.tenouttaten_activate_cleaning_home\([^]*?\$\$;/i)?.[0];
assert.ok(declaration, 'exact activation RPC exists');
const body = declaration.split('$$')[1];
const adminSource = await readFile(new URL('../supabase/migrations/20261206080000_tenouttaten_manager_actions.sql', import.meta.url), 'utf8');
const admin = adminSource.match(/create function public\.tenouttaten_manager_assert_admin\(\)[^]*?\$\$;/i)?.[0];
const mapped = body.slice(body.indexOf('if v_count=1 then'), body.indexOf('elsif p_existing_property is not null then'));
const selected = body.slice(body.indexOf('elsif p_existing_property is not null then'), body.indexOf('v_property := p_request_id;'));

test('exact authenticated-only RPC delegates fresh authority to the applied native admin helper', () => {
  assert.match(declaration, /p_home uuid, p_request_id uuid, p_timezone text, p_existing_property uuid default null/);
  assert.match(declaration, /returns jsonb language plpgsql security definer set search_path = ''/);
  assert.equal((body.match(/v_actor := public\.tenouttaten_manager_assert_admin\(\)/g) || []).length, 2);
  for (const pattern of [/auth\.uid\(\)/, /auth\.jwt\(\)->>'role'/, /<> 'authenticated'/, /public\.profiles where id=v_actor and role='admin' and active/, /public\.is_admin\(\)/]) assert.match(admin, pattern);
  assert.match(sql, /revoke all on function public\.tenouttaten_activate_cleaning_home\(uuid,uuid,text,uuid\) from public,anon,authenticated,service_role;/);
  assert.match(sql, /grant execute on function public\.tenouttaten_activate_cleaning_home\(uuid,uuid,text,uuid\) to authenticated;/);
  assert.equal((sql.match(/grant execute/gi) || []).length, 1);
});

test('required UUIDs and actual PostgreSQL time zones are validated, with no provider eligibility gate', () => {
  assert.match(body, /p_home is null or p_request_id is null/);
  assert.match(body, /not exists\(select 1 from pg_catalog\.pg_timezone_names where name=p_timezone\)/);
  assert.match(body, /from public\.rs_properties where id=p_home for update/);
  assert.match(body, /if not found then[^]*?selected RoyalSTR master Home no longer exists/);
  assert.match(body, /if v_normal_name='' then/);
  assert.doesNotMatch(sql, /hospitable|provider|external_source|purpose|stage|not null.*rs_properties/i);
});

test('bounded deterministic locks and fresh snapshots precede all mapping decisions and writes', () => {
  assert.match(body, /current_setting\('transaction_isolation'\) <> 'read committed'/);
  assert.match(body, /pg_catalog\.set_config\('lock_timeout','3s',true\)/);
  const order = ['lock table public.properties in share row exclusive mode', 'from public.rs_properties where id=p_home for update', 'select count(*)', 'if v_count=1 then', 'insert into public.properties'];
  for (let i = 1; i < order.length; i++) assert.ok(body.indexOf(order[i - 1]) < body.indexOf(order[i]), order[i]);
  assert.ok(body.lastIndexOf('tenouttaten_manager_assert_admin()') > body.indexOf('for update'));
});

test('all mappings including archived ones are counted; ambiguity and request UUID collisions refuse writes', () => {
  assert.match(body, /select count\(\*\) into v_count from public\.properties where rs_property_id=p_home;/);
  assert.match(body, /if v_count>1 then[^]*?raise exception[^]*?all existing mappings were preserved/);
  assert.match(body, /where id=p_request_id and rs_property_id is distinct from p_home/);
  assert.match(body, /p_existing_property is null or id is distinct from p_existing_property/);
  assert.ok(body.indexOf('if v_count>1') < body.indexOf('if v_count=1'));
  assert.ok(body.indexOf('id=p_request_id') < body.indexOf('if v_count=1'));
});

test('one mapping always reuses the exact locked row and rejects a conflicting explicit selection', () => {
  assert.match(mapped, /select id,archived_at is not null into v_property,v_archived[^]*?where rs_property_id=p_home for update/);
  assert.match(mapped, /p_existing_property is not null and p_existing_property<>v_property/);
  assert.doesNotMatch(mapped, /insert into|update public|rs_link_cleaning_home|delete from/i);
  assert.match(body, /v_reused boolean := true/);
});

test('explicit existing configuration must exist and be unlinked; native linking is atomic and verified', () => {
  assert.match(selected, /where id=p_existing_property for update/);
  assert.match(selected, /if not found then[^]*?existing cleaning configuration no longer exists/);
  assert.match(selected, /if v_linked_home is not null then[^]*?Its mapping was preserved/);
  assert.match(selected, /perform public\.rs_link_cleaning_home\(v_property,p_home\)/);
  assert.match(selected, /where id=v_property and rs_property_id=p_home/);
  assert.doesNotMatch(selected, /update public|insert into|exception when/i);
});

test('creation refuses normalized exact name or nonempty address matches across every configuration', () => {
  assert.match(body, /if exists\(select 1 from public\.properties p where/);
  for (const field of ['v_name', 'v_address', 'p.name', 'p.address']) assert.ok(body.includes(`lower(btrim(regexp_replace(coalesce(${field},''),'[[:space:]]+',' ','g')))`));
  assert.match(body, /v_normal_address<>'' and/);
  assert.match(body, /Select that existing configuration instead of creating another/);
  assert.doesNotMatch(body, /\bilike\b|similarity\(|where[^;]*hospitable|where[^;]*archived_at is null/i);
});

test('only a native operational configuration is inserted; mapped settings and audit triggers survive', () => {
  assert.match(body, /insert into public\.properties\(id,name,address,timezone,checkin_radius_m,rs_property_id,rs_link_verified_by,rs_link_verified_at\)\s+values\(v_property,v_name,v_address,p_timezone,100,p_home,v_actor,now\(\)\)/);
  assert.match(body, /v_property := p_request_id;\s+v_reused := false/);
  assert.deepEqual(body.match(/update public\.[^;]+;/gi), ['update public.properties set archived_at=null,updated_at=now() where id=v_property and archived_at is not null;']);
  assert.match(body, /if v_archived then/);
  assert.match(body, /return jsonb_build_object\('ok',true,'property_id',v_property,'home_id',p_home,'reused',v_reused,'reactivated',v_reactivated\)/);
});

test('migration enforces shared mapping uniqueness without data rewrites, master mutation or native RPC redefinition', () => {
  assert.doesNotMatch(sql.replace(declaration, ''), /\b(insert|update|delete|truncate|perform|select|do)\b/i);
  assert.equal((sql.match(/create function/gi) || []).length, 1);
  assert.doesNotMatch(sql, /(?:insert into|update|delete from) public\.rs_properties|\bdelete\b|\btruncate\b|create (?:table|trigger)|alter (?:table|function)|disable trigger/i);
  assert.match(sql, /create unique index tenouttaten_one_cleaning_configuration_per_home\s+on public\.properties \(rs_property_id\) where rs_property_id is not null/);
  assert.match(source, /Coordinate the enforced shared mapping contract[^]*?with Claude/);
  assert.ok(source.trimEnd().split('\n').length < 200);
});
