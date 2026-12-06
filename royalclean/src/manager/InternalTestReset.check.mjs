import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const ui = readFileSync(new URL('./InternalTestReset.tsx', import.meta.url), 'utf8');
const sql = readFileSync(new URL('../../supabase/migrations/20261206080000_tenouttaten_manager_actions.sql', import.meta.url), 'utf8');

test('native QC is actual admin JWT, submitted awaiting-QC, CAS and native audit mutation only', () => {
  assert.match(sql, /create function public\.tenouttaten_manager_review\(p_job_id uuid,p_expected timestamptz,p_decision text,p_note text\)/);
  assert.match(sql, /auth\.uid\(\)/);
  assert.match(sql, /auth\.jwt\(\)->>'role'/);
  assert.match(sql, /role='admin' and active/);
  assert.match(sql, /public\.is_admin\(\)/);
  assert.match(sql, /j\.status<>'awaiting_qc' or j\.submitted_at is null/);
  assert.match(sql, /updated_at is distinct from p_expected/);
  assert.match(sql, /length\(coalesce\(p_note,''\)\)>3000/);
  assert.match(sql, /update public\.job_sections set status='needs_attention',reopened_at=now\(\) where job_id=j\.id and mandatory/);
  assert.doesNotMatch(sql, /\bcreate table\b|\balter table\b|\bdrop table\b|\btruncate\b|\bdisable trigger\b/i);
});

test('reset derives positive provenance and inventories FKs including cascade and unknown RS dependencies', () => {
  assert.match(sql, /j\.external_source='seed' and j\.external_id=s\.id::text/);
  assert.match(sql, /p\.is_demo and not p\.make_cleans and p\.hospitable_property_id is null/);
  assert.match(sql, /raw_app_meta_data->>'tenouttaten_internal_service'='true'/);
  assert.match(sql, /UNLISTED_FK_DEPENDENCY/);
  assert.match(sql, /UNMAPPED_NATIVE_RECORD/);
  assert.match(sql, /SHARED_STORAGE_REFERENCE/);
  assert.doesNotMatch(sql, /LOCKED_NATIVE_JOB/);
  assert.match(sql, /MONETARY_HISTORY/);
  assert.match(sql, /c\.relname='audit_log' and not exists\(select 1 from pg_constraint af/);
  assert.match(sql, /af\.contype='f' and af\.conrelid=c\.oid/);
  assert.match(sql, /cleaning_section_rooms','property_id,template_section_id,rs_room_id'/);
  assert.match(sql, /extensions\.digest/);
  assert.match(sql, /interval '10 minutes'/);
  assert.doesNotMatch(sql, /delete\s+from\s+(storage\.objects|auth\.users|public\.profiles|public\.reservations|public\.audit_log)/i);
});

test('freeze retains exact manifest, commit requires storage absent and rejects changed scope', () => {
  assert.match(sql, /reset_freeze\(p_manifest jsonb,p_confirmation text\)/);
  assert.match(sql, /p_confirmation is distinct from 'RESET INTERNAL TESTS'/);
  assert.match(sql, /update public\.tenouttaten_internal_links set active=false/);
  assert.match(sql, /'__tenouttaten_reset',v_marker/);
  assert.match(sql, /v_marker->'manifest' is distinct from p_manifest/);
  assert.match(sql, /v_current->'objects' is distinct from '\[\]'::jsonb/);
  assert.match(sql, /\(v_current-'objects'\) is distinct from/);
  assert.match(sql, /if v_count<>v_expected/);
  const helper = sql.split('create function public.tenouttaten_internal_reset_job_delete_allowed')[1].split('create or replace function public.block_locked_job_delete')[0];
  assert.match(helper, /security definer set search_path = ''/);
  assert.match(helper, /pg_trigger_depth\(\)<>1/);
  assert.match(helper, /auth\.jwt\(\)->>'role'/);
  assert.match(helper, /role='admin' and active/);
  assert.match(helper, /raw_app_meta_data->>'tenouttaten_internal_service'='true'/);
  assert.match(helper, /v_marker->>'operation' is distinct from 'exact_reset_commit'/);
  assert.match(helper, /v_marker->>'phase' is distinct from 'db_finalizing'/);
  assert.match(helper, /v_marker->>'transaction_id' is distinct from txid_current\(\)::text/);
  assert.match(helper, /v_marker->>'actor_id' is distinct from v_actor::text/);
  assert.match(helper, /perform public\.tenouttaten_internal_reset_validate\(v_manifest\)/);
  assert.match(helper, /expires_at'\)::timestamptz<=clock_timestamp\(\)/);
  assert.match(helper, /database_inventory_hash/);
  assert.match(helper, /x->>'row_hash'=encode\(extensions\.digest\(v_original_link::text,'sha256'\),'hex'\)/);
  assert.match(helper, /x->'key'->>'id'=p_job\.external_id/);
  assert.match(helper, /x->>'row_hash'=encode\(extensions\.digest\(to_jsonb\(p_job\)::text,'sha256'\),'hex'\)/);
  const guard = sql.split('create or replace function public.block_locked_job_delete()')[1].split('$$;')[0];
  assert.match(guard, /security invoker/);
  assert.match(guard, /old\.status in \('awaiting_qc','corrections_required','approved','not_guest_ready'\) or old\.checked_in_at is not null/);
  assert.match(guard, /Jobs with recorded work cannot be deleted\. Cancel or correct them instead\./);
  assert.doesNotMatch(guard, /select|from public\.tenouttaten_internal_links/i);
  assert.match(sql, /revoke all on public\.tenouttaten_internal_links from public,anon,authenticated/);
  const commit = sql.split('create function public.tenouttaten_internal_reset_commit(')[1];
  assert.ok(commit.indexOf("v_current->'objects' is distinct") < commit.indexOf("'phase','db_finalizing'"));
  assert.ok(commit.indexOf("(v_current-'objects') is distinct") < commit.indexOf("'phase','db_finalizing'"));
  assert.match(commit, /'transaction_id',txid_current\(\)::text/);
  assert.match(commit, /'tenouttaten_internal_sessions','jobs','tenouttaten_internal_links'/);
  assert.doesNotMatch(sql, /set_config|current_setting|session_replication_role|disable trigger/i);
  assert.match(sql, /from public,anon,authenticated/);
});

test('UI is manually invoked through real OPS SDK and requires every category and exact typed approval', () => {
  assert.match(ui, /client\.auth\.getUser\(\)/);
  assert.match(ui, /client\.rpc\('is_admin'\)/);
  assert.match(ui, /client\.functions\.invoke\('tenouttaten-internal'/);
  assert.match(ui, /action: 'admin_reset_preview'/);
  assert.match(ui, /action: 'admin_reset_confirm', manifest: preview, confirmation: typed/);
  assert.match(ui, /typed === CONFIRMATION/);
  assert.match(ui, /categories\.every\(c => reviewed\[c\]\)/);
  assert.match(ui, /blockers\.length === 0/);
  assert.match(ui, /actual\.ok && actual\.partial !== true/);
  assert.match(ui, /Reset internal tests/);
  // Navigation/dirty-state effects are allowed; they must not invoke reset actions.
  for (const effect of ui.matchAll(/useEffect\(\(\) => \{([\s\S]*?)\}, \[/g)) {
    assert.doesNotMatch(effect[1], /loadPreview\(|confirmReset\(|admin_reset_/);
  }
  assert.doesNotMatch(ui, /snapshot\.mode|console\.(log|error)|setInterval|setTimeout/);
});
