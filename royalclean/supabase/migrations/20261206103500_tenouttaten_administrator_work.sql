-- DRAFT ONLY: review/apply separately; no live DDL/DML has been performed.
-- Native ADMIN-AS-SELF: the existing authenticated profiles.id remains the actor.
-- No assignment, account, role, test marker, JWT or job-history backfill is changed.
-- Exact read-only baseline + SHA-256 per definition/ACL: qa/administrator-work/native-baseline.json.
-- Source: royalstr-ops gshyqoxhlzlcscvpecah, 2026-12-06 10:34 UTC.
-- CREATE OR REPLACE keeps every existing signature, owner and EXECUTE ACL.
-- ca_* RPCs remain service_role-only; ca_upload_allowed(text) keeps its existing
-- auth.uid()-bound storage policy. Edge supplies the verified bearer actor UUID.
-- ca_lock/status/receipts keep request.cleaner_id=p_cleaner ownership; ca_readable
-- must also admit an active admin actor, otherwise their own receipts are hidden.
-- Native corrections_required remains the explicit correction workflow. Nothing
-- here reopens awaiting_qc/approved/cancelled/paid work or alters prior audit rows.
begin;

-- Baseline job_editable_by_me SHA-256: c88690a9a3504294ffd0e9d9641151f1043092b3c18738e4e646c5d42d5d401b
-- Existing ACL: {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}
CREATE OR REPLACE FUNCTION public.job_editable_by_me(p_job_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select (public.is_admin() or public.is_assigned(p_job_id)) and exists (
    select 1 from public.jobs where id = p_job_id and status in ('in_progress', 'corrections_required')
      and (not public.is_admin() or (payment_status <> 'paid' and paid_at is null
        and (status = 'corrections_required' or (submitted_at is null and checked_out_at is null))))
  );
$function$
;

-- Baseline check_in SHA-256: 11eb7d340f485908ae3f71db12602ff8c68fe4496734335a98663bfe2ace9115
-- Existing ACL: {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}
CREATE OR REPLACE FUNCTION public.check_in(p_job_id uuid, p_lat double precision, p_lng double precision, p_accuracy double precision, p_manual_reason text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_job public.jobs;
  v_prop public.properties;
  v_s public.app_settings;
  v_name text;
  v_distance double precision;
  v_verified boolean;
  v_now timestamptz := now();
  v_time text;
  v_practice boolean;
  v_admin boolean := public.is_admin();
begin
  select * into v_job from public.jobs where id = p_job_id for update;
  if v_job.id is null or not (public.is_admin() or public.is_assigned(p_job_id)) then
    raise exception 'This job is not assigned to you.';
  end if;
  if v_job.status <> 'scheduled' then
    raise exception 'This job has already been started or is not available.';
  end if;

  if v_admin and (v_job.checked_in_at is not null or v_job.checked_out_at is not null
      or v_job.submitted_at is not null or v_job.payment_status = 'paid' or v_job.paid_at is not null) then
    raise exception 'Previously worked or paid jobs cannot be started again.';
  end if;

  -- An admin always performs real work, even if the assigned cleaner is a test profile.
  v_practice := not v_admin and (coalesce(v_job.external_source = 'seed', false)
    or exists (select 1 from public.profiles where id = v_job.cleaner_id and is_test));
  select * into v_s from public.app_settings where id = 1;
  if not v_admin and not v_practice and v_now < v_job.scheduled_start - make_interval(mins => v_s.access_opens_min_before) then
    raise exception 'Check in opens % minutes before the scheduled start.', v_s.access_opens_min_before;
  end if;
  if not v_admin and not v_practice and v_now > v_job.scheduled_end then
    raise exception 'The scheduled time for this job has passed. Please contact your manager.';
  end if;

  select * into v_prop from public.properties where id = v_job.property_id;
  if v_prop.lat is not null and v_prop.lng is not null and p_lat is not null and p_lng is not null then
    v_distance := public.distance_m(p_lat, p_lng, v_prop.lat, v_prop.lng);
  end if;
  v_verified := v_distance is not null
    and v_distance <= v_prop.checkin_radius_m
    and coalesce(p_accuracy, 99999) <= v_s.max_gps_accuracy_m;
  if v_practice then v_verified := true; end if;

  if not v_verified and nullif(trim(coalesce(p_manual_reason, '')), '') is null then
    return jsonb_build_object('ok', false, 'verified', false, 'distance_m', round(v_distance::numeric),
      'accuracy_m', round(p_accuracy::numeric), 'radius_m', v_prop.checkin_radius_m);
  end if;

  update public.jobs set
    status = 'in_progress',
    checked_in_at = v_now,
    checkin_lat = p_lat,
    checkin_lng = p_lng,
    checkin_accuracy_m = p_accuracy,
    checkin_distance_m = v_distance,
    checkin_verification = case when v_verified then 'verified' else 'manual_pending' end::public.verification_status,
    checkin_manual_reason = case when v_verified then null else trim(p_manual_reason) end
  where id = p_job_id;

  select coalesce(nullif(full_name, ''), email) into v_name from public.profiles where id = auth.uid();
  v_time := to_char(v_now at time zone v_prop.timezone, 'FMHH12:MI AM');

  if v_verified then
    perform public.notify_admins('checked_in', v_name || ' checked in',
      v_name || ' has checked in at ' || v_prop.name || ' at ' || v_time || case when v_practice then '. Practice clean.' else '. Location verified.' end, p_job_id);
  else
    perform public.notify_admins('manual_checkin', v_name || ' needs a manual check in',
      v_name || ' checked in at ' || v_prop.name || ' at ' || v_time || ' but location could not be verified. Reason: ' || trim(p_manual_reason), p_job_id);
  end if;

  return jsonb_build_object('ok', true, 'verified', v_verified, 'checked_in_at', v_now);
end;
$function$
;

-- Baseline finish_clean SHA-256: b0d20f49a6016b95fe5cea31a2112adbf335323bdb17398d5a7312e23df5a60a
-- Existing ACL: {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}
CREATE OR REPLACE FUNCTION public.finish_clean(p_job_id uuid, p_lat double precision, p_lng double precision, p_accuracy double precision, p_readiness readiness, p_note text, p_checklist jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_job public.jobs;
  v_prop public.properties;
  v_s public.app_settings;
  v_name text;
  v_distance double precision;
  v_verified boolean;
  v_now timestamptz := now();
  v_minutes integer;
  v_open text[];
  v_photos integer;
  v_issues integer;
  v_sections integer;
begin
  select * into v_job from public.jobs where id = p_job_id for update;
  if v_job.id is null or not (public.is_admin() or public.is_assigned(p_job_id)) then
    raise exception 'This job is not assigned to you.';
  end if;
  if v_job.status not in ('in_progress', 'corrections_required') then
    raise exception 'This job is not in progress.';
  end if;
  if public.is_admin() and (v_job.payment_status = 'paid' or v_job.paid_at is not null
      or (v_job.status <> 'corrections_required' and (v_job.submitted_at is not null or v_job.checked_out_at is not null))) then
    raise exception 'Previously submitted or paid jobs cannot be finished again.';
  end if;

  select coalesce(array_agg(title order by position), '{}') into v_open
  from public.job_sections where job_id = p_job_id and mandatory and status <> 'completed';
  if array_length(v_open, 1) > 0 then
    raise exception 'Please finish these sections first: %', array_to_string(v_open, ', ');
  end if;

  if p_readiness = 'guest_ready' and exists (
    select 1 from public.issues where job_id = p_job_id and urgency = 'critical' and status <> 'resolved'
  ) then
    raise exception 'A critical issue is still open, so the property cannot be marked guest ready.';
  end if;
  if p_readiness <> 'guest_ready' and nullif(trim(coalesce(p_note, '')), '') is null then
    raise exception 'Please explain what is still not ready.';
  end if;

  select * into v_s from public.app_settings where id = 1;
  select * into v_prop from public.properties where id = v_job.property_id;
  if v_prop.lat is not null and p_lat is not null then
    v_distance := public.distance_m(p_lat, p_lng, v_prop.lat, v_prop.lng);
  end if;
  v_verified := v_distance is not null
    and v_distance <= v_prop.checkin_radius_m
    and coalesce(p_accuracy, 99999) <= v_s.max_gps_accuracy_m;

  update public.jobs set
    status = 'awaiting_qc',
    checked_out_at = v_now,
    submitted_at = v_now,
    checkout_lat = p_lat,
    checkout_lng = p_lng,
    checkout_accuracy_m = p_accuracy,
    checkout_distance_m = v_distance,
    checkout_verification = case when v_verified then 'verified' else 'failed' end::public.verification_status,
    readiness = p_readiness,
    readiness_note = nullif(trim(coalesce(p_note, '')), ''),
    final_checklist = p_checklist
  where id = p_job_id;

  v_minutes := round(extract(epoch from (v_now - v_job.checked_in_at)) / 60);
  select count(*) into v_photos from public.photos where job_id = p_job_id;
  select count(*) into v_issues from public.issues where job_id = p_job_id;
  select count(*) into v_sections from public.job_sections where job_id = p_job_id and status = 'completed';
  select coalesce(nullif(full_name, ''), email) into v_name from public.profiles where id = auth.uid();

  perform public.notify_admins(
    case when p_readiness = 'not_guest_ready' then 'not_guest_ready' else 'checked_out' end,
    case when p_readiness = 'not_guest_ready' then v_prop.name || ' is NOT guest ready' else v_name || ' finished ' || v_prop.name end,
    v_name || ' checked out at ' || to_char(v_now at time zone v_prop.timezone, 'FMHH12:MI AM')
      || ' after ' || (v_minutes / 60) || ' h ' || (v_minutes % 60) || ' min. '
      || case p_readiness when 'guest_ready' then 'Guest ready.' when 'guest_ready_minor' then 'Guest ready with minor issues.' else 'Not guest ready.' end
      || coalesce(' Note: ' || nullif(trim(coalesce(p_note, '')), ''), '')
      || case when v_verified then '' else ' Check out location could not be verified.' end,
    p_job_id);

  return jsonb_build_object('ok', true, 'minutes', v_minutes, 'photos', v_photos, 'issues', v_issues, 'sections', v_sections, 'verified', v_verified);
end;
$function$
;

-- Baseline clock_out_incomplete SHA-256: 5e1e4f353dc72115cfca77051337800c30c4ba8c0b4ce62b46a1e652de3f8f33
-- Existing ACL: {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}
CREATE OR REPLACE FUNCTION public.clock_out_incomplete(p_job_id uuid, p_lat double precision, p_lng double precision, p_accuracy double precision, p_reason text, p_consent boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_job public.jobs;
  v_prop public.properties;
  v_s public.app_settings;
  v_name text;
  v_distance double precision;
  v_verified boolean;
  v_now timestamptz := now();
  v_minutes integer;
  v_open text[];
  v_reason text := trim(coalesce(p_reason, ''));
  v_where text;
begin
  select * into v_job from public.jobs where id = p_job_id for update;
  if v_job.id is null or not (public.is_admin() or public.is_assigned(p_job_id)) then
    raise exception 'This job is not assigned to you.';
  end if;
  if v_job.status not in ('in_progress', 'corrections_required') then
    raise exception 'This job is not in progress.';
  end if;
  if public.is_admin() and (v_job.payment_status = 'paid' or v_job.paid_at is not null
      or (v_job.status <> 'corrections_required' and (v_job.submitted_at is not null or v_job.checked_out_at is not null))) then
    raise exception 'Previously submitted or paid jobs cannot be finished again.';
  end if;
  if coalesce(p_consent, false) is not true then
    raise exception 'Please tick the box to agree before clocking out.';
  end if;
  if length(v_reason) < 10 then
    raise exception 'Please write a few words about why the clean is not finished.';
  end if;

  select coalesce(array_agg(title order by position), '{}') into v_open
  from public.job_sections where job_id = p_job_id and mandatory and status <> 'completed';

  select * into v_s from public.app_settings where id = 1;
  select * into v_prop from public.properties where id = v_job.property_id;
  if v_prop.lat is not null and p_lat is not null then
    v_distance := public.distance_m(p_lat, p_lng, v_prop.lat, v_prop.lng);
  end if;
  v_verified := v_distance is not null
    and v_distance <= v_prop.checkin_radius_m
    and coalesce(p_accuracy, 99999) <= v_s.max_gps_accuracy_m;

  update public.jobs set
    status = 'awaiting_qc',
    checked_out_at = v_now,
    submitted_at = v_now,
    checkout_lat = p_lat,
    checkout_lng = p_lng,
    checkout_accuracy_m = p_accuracy,
    checkout_distance_m = v_distance,
    checkout_verification = case when v_verified then 'verified' else 'failed' end::public.verification_status,
    readiness = 'not_guest_ready',
    readiness_note = 'Clocked out before finishing. ' || v_reason,
    incomplete_checkout = true,
    incomplete_reason = left(v_reason, 2000),
    incomplete_open_rooms = v_open,
    incomplete_consent_at = v_now
  where id = p_job_id;

  v_minutes := round(extract(epoch from (v_now - v_job.checked_in_at)) / 60);
  select coalesce(nullif(full_name, ''), email) into v_name from public.profiles where id = auth.uid();
  v_where := case
    when p_lat is null then ' Location was not available.'
    when v_verified then ' Location: at the property.'
    when v_distance is not null then ' Location: about ' || case when v_distance < 1000 then round(v_distance)::text || ' m' else round((v_distance / 1000)::numeric, 1)::text || ' km' end || ' from the property.'
    else '' end;

  perform public.notify_admins('not_guest_ready',
    v_name || ' clocked out before finishing ' || v_prop.name,
    v_name || ' clocked out at ' || to_char(v_now at time zone v_prop.timezone, 'FMHH12:MI AM')
      || ' after ' || (v_minutes / 60) || ' h ' || (v_minutes % 60) || ' min without finishing.'
      || case when array_length(v_open, 1) > 0 then ' Not done: ' || array_to_string(v_open, ', ') || '.' else '' end
      || ' Reason: ' || left(v_reason, 500) || v_where,
    p_job_id);

  return jsonb_build_object('ok', true, 'minutes', v_minutes, 'open_rooms', v_open, 'verified', v_verified,
    'distance_m', round(v_distance::numeric));
end;
$function$
;

-- Baseline submit_supply_run SHA-256: 908b552723bf504e227c9f4621c5eedb012f77baa2f517d5c87e811e27eed74d
-- Existing ACL: {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}
CREATE OR REPLACE FUNCTION public.submit_supply_run(p_amount numeric, p_store text, p_note text, p_item_path text, p_receipt_path text, p_job_id uuid, p_message_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id uuid;
  v_prop uuid;
  v_name text;
begin
  if not public.is_active_user() then raise exception 'Your account is not active.'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Please enter the receipt total.'; end if;
  if split_part(p_item_path, '/', 1) <> auth.uid()::text or split_part(p_receipt_path, '/', 1) <> auth.uid()::text then
    raise exception 'Photo path does not match your account.';
  end if;
  if p_job_id is not null then
    if not (public.is_admin() or public.is_assigned(p_job_id)) then raise exception 'This job is not yours.'; end if;
    if public.is_admin() and not exists (select 1 from public.jobs where id = p_job_id
        and status <> 'cancelled' and payment_status <> 'paid' and paid_at is null) then
      raise exception 'This job is not available for a supply run.';
    end if;
    select property_id into v_prop from public.jobs where id = p_job_id;
  end if;
  if p_message_id is not null then
    if not exists (select 1 from public.host_messages where id = p_message_id and cleaner_id = auth.uid()) then
      raise exception 'Message not found.';
    end if;
    select coalesce(v_prop, property_id) into v_prop from public.host_messages where id = p_message_id;
    update public.host_messages set read_at = coalesce(read_at, now()) where id = p_message_id;
  end if;
  insert into public.supply_runs (cleaner_id, property_id, job_id, message_id, amount, store, note, item_photo_path, receipt_photo_path)
  values (auth.uid(), v_prop, p_job_id, p_message_id, round(p_amount, 2), nullif(trim(p_store), ''), nullif(trim(p_note), ''), p_item_path, p_receipt_path)
  returning id into v_id;
  select coalesce(nullif(full_name, ''), email) into v_name from public.profiles where id = auth.uid();
  perform public.notify_admins('supply_run', 'Supply run: $' || to_char(round(p_amount, 2), 'FM9999990.00') || ' from ' || v_name,
    coalesce(nullif(trim(p_store), '') || '. ', '') || 'Item photo and receipt saved. Approve to add it to their pay.', p_job_id);
  return v_id;
end;
$function$
;

-- Baseline ca_eligible SHA-256: 21b014b72d1637cdb6a5b3ef5d0c8e7b854bc3460dc00fdb8eae5a8af7058fff
-- Existing ACL: {postgres=X/postgres,service_role=X/postgres}
CREATE OR REPLACE FUNCTION public.ca_eligible(p_job uuid, p_cleaner uuid)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_role public.user_role; v_active boolean; j public.jobs; v_home uuid;
begin
  if not coalesce((select cleaner_analyzer from public.app_settings limit 1), false) then return 'ANALYZER_OFF'; end if;
  select role, active into v_role, v_active from public.profiles where id = p_cleaner;
  if (v_role is distinct from 'cleaner' and v_role is distinct from 'admin') or not coalesce(v_active, false) then return 'NOT_A_CLEANER'; end if;
  select * into j from public.jobs where id = p_job;
  if j.id is null or (v_role <> 'admin' and j.cleaner_id is distinct from p_cleaner) or j.status = 'cancelled' then return 'NOT_YOUR_JOB'; end if;
  if v_role <> 'admin' and public.ca_practice(p_job) then return 'PRACTICE_ONLY'; end if;
  if j.status not in ('in_progress', 'corrections_required') then return 'JOB_NOT_ACTIVE'; end if;
  if v_role = 'admin' and (j.payment_status = 'paid' or j.paid_at is not null) then return 'JOB_NOT_ACTIVE'; end if;
  select rs_property_id into v_home from public.properties where id = j.property_id;
  if v_home is null then return 'HOME_NOT_LINKED'; end if;
  return 'ok';
end $function$
;

-- Baseline ca_readable SHA-256: ad84c1ac118e61b6d1d804df748da0132d9af2faaba5d8ffc3388df6226f889b
-- Existing ACL: {postgres=X/postgres,service_role=X/postgres}
CREATE OR REPLACE FUNCTION public.ca_readable(p_job uuid, p_cleaner uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (select 1 from public.jobs j join public.profiles p on p.id = p_cleaner
                 where j.id = p_job and (p.role = 'admin' or j.cleaner_id = p_cleaner) and j.status <> 'cancelled' and p.active);
$function$
;

-- NEW RPC contract (not an existing native function):
-- {jobs:[{job_id,checkin_actor_id,checkout_actor_id,checkin,checkout}]}
-- checkin/checkout is null or {actor_id,full_name,role,at}. Actor names and roles
-- describe the current profile, not a claim about its historical role. Unknown
-- audit actor IDs stay null; no assignee fallback is ever used.
-- Match the CURRENT clock exactly, require an actual old/new clock change, and
-- prefer the latest matching audit row (including a null actor). A later unrelated
-- job edit cannot become its clock actor. Timestamptz parsing handles timezone
-- representation differences without trusting arbitrary audit JSON text.
create function public.tenouttaten_manager_work_actors(p_jobs uuid[])
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare v_result jsonb;
begin
  if auth.uid() is null or (auth.jwt()->>'role') is distinct from 'authenticated'
      or not public.is_admin() then
    raise exception 'An active authenticated administrator is required.' using errcode = '42501';
  end if;
  if coalesce(cardinality(p_jobs), 0) > 200 then
    raise exception 'Select at most 200 jobs.' using errcode = '22023';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'job_id', j.id,
    'checkin_actor_id', ai.actor_id,
    'checkout_actor_id', ao.actor_id,
    'checkin', case when ai.actor_id is not null then jsonb_build_object(
      'actor_id', ai.actor_id, 'full_name', nullif(pi.full_name, ''), 'role', pi.role, 'at', j.checked_in_at) end,
    'checkout', case when ao.actor_id is not null then jsonb_build_object(
      'actor_id', ao.actor_id, 'full_name', nullif(po.full_name, ''), 'role', po.role, 'at', j.checked_out_at) end
  ) order by j.id), '[]'::jsonb) into v_result
  from (
    select id, checked_in_at, checked_out_at from public.jobs
    where id = any(p_jobs) order by id limit 200
  ) j
  left join lateral (
    select a.id, a.actor_id, a.created_at, a.old_values, a.new_values
    from public.audit_log a
    where a.entity = 'jobs' and a.entity_id = j.id and a.action = 'update'
      and j.checked_in_at is not null
      and a.old_values ? 'checked_in_at' and a.new_values ? 'checked_in_at'
      and a.old_values->'checked_in_at' is distinct from a.new_values->'checked_in_at'
      and (a.old_values->'checked_in_at' = 'null'::jsonb or (
        pg_catalog.pg_input_is_valid(a.old_values->>'checked_in_at', 'timestamptz')
        and case when pg_catalog.pg_input_is_valid(a.old_values->>'checked_in_at', 'timestamptz')
          then (a.old_values->>'checked_in_at')::timestamptz end is distinct from j.checked_in_at))
      and case when pg_catalog.pg_input_is_valid(a.new_values->>'checked_in_at', 'timestamptz')
        then (a.new_values->>'checked_in_at')::timestamptz end = j.checked_in_at
    order by a.created_at desc, a.id desc limit 1
  ) ai on true
  left join lateral (
    select a.id, a.actor_id, a.created_at, a.old_values, a.new_values
    from public.audit_log a
    where a.entity = 'jobs' and a.entity_id = j.id and a.action = 'update'
      and j.checked_out_at is not null
      and a.old_values ? 'checked_out_at' and a.new_values ? 'checked_out_at'
      and a.old_values->'checked_out_at' is distinct from a.new_values->'checked_out_at'
      and (a.old_values->'checked_out_at' = 'null'::jsonb or (
        pg_catalog.pg_input_is_valid(a.old_values->>'checked_out_at', 'timestamptz')
        and case when pg_catalog.pg_input_is_valid(a.old_values->>'checked_out_at', 'timestamptz')
          then (a.old_values->>'checked_out_at')::timestamptz end is distinct from j.checked_out_at))
      and case when pg_catalog.pg_input_is_valid(a.new_values->>'checked_out_at', 'timestamptz')
        then (a.new_values->>'checked_out_at')::timestamptz end = j.checked_out_at
    order by a.created_at desc, a.id desc limit 1
  ) ao on true
  left join public.profiles pi on pi.id = ai.actor_id
  left join public.profiles po on po.id = ao.actor_id;
  return jsonb_build_object('jobs', v_result);
end;
$function$;

revoke all on function public.tenouttaten_manager_work_actors(uuid[]) from public, anon, authenticated, service_role;
grant execute on function public.tenouttaten_manager_work_actors(uuid[]) to authenticated;

commit;
