-- APPLIED successfully to the existing approved OPS backend 2026-12-06 at07:58:38UTC.
-- Keep as portable migration history; do not replay on the current project.
-- Extends the existing internal sessions; creates no database, provider, location table or tracking.
-- A foreground device fix is saved only on an explicit optional clock action. Browser GPS is
-- not proof of presence at the property. No geofence or verified-attendance claim is made.
-- Existing technical clock timestamps keep NULL GPS: deliberately no UPDATE/backfill here.
begin;

alter table public.tenouttaten_internal_sessions
  add column checkin_lat double precision,
  add column checkin_lng double precision,
  add column checkin_accuracy_m double precision,
  add column checkin_gps_captured_at timestamptz,
  add column checkout_lat double precision,
  add column checkout_lng double precision,
  add column checkout_accuracy_m double precision,
  add column checkout_gps_captured_at timestamptz,
  add constraint tenouttaten_internal_checkin_gps_complete check (
    (checkin_lat is null and checkin_lng is null and checkin_accuracy_m is null and checkin_gps_captured_at is null)
    or (checked_in_at is not null and checkin_lat is not null and checkin_lng is not null
      and checkin_accuracy_m is not null and checkin_gps_captured_at is not null
      and checkin_lat between -90 and 90 and checkin_lng between -180 and 180
      and checkin_accuracy_m >= 0 and checkin_accuracy_m < 'Infinity'::double precision
      and isfinite(checkin_gps_captured_at))
  ),
  add constraint tenouttaten_internal_checkout_gps_complete check (
    (checkout_lat is null and checkout_lng is null and checkout_accuracy_m is null and checkout_gps_captured_at is null)
    or (checked_out_at is not null and checkout_lat is not null and checkout_lng is not null
      and checkout_accuracy_m is not null and checkout_gps_captured_at is not null
      and checkout_lat between -90 and 90 and checkout_lng between -180 and 180
      and checkout_accuracy_m >= 0 and checkout_accuracy_m < 'Infinity'::double precision
      and isfinite(checkout_gps_captured_at))
  );

-- Remove the timestamp-only entry point rather than leaving an ambiguous/bypass overload.
-- The gateway must pass kind, lat, lng, accuracy_m and captured_at using these RPC names.
drop function public.tenouttaten_internal_clock(text,text);
create function public.tenouttaten_internal_clock(
  p_token_hash text,
  p_kind text,
  p_lat double precision,
  p_lng double precision,
  p_accuracy_m double precision,
  p_captured_at timestamptz
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c jsonb;
  s public.tenouttaten_internal_sessions;
  j public.jobs;
  v_now timestamptz := now();
  v_max_accuracy double precision;
  v_save boolean := false;
begin
  c:=public.tenouttaten_internal_assert(p_token_hash);
  -- Match finish/review lock order (job, then session), serializing cross-device actions.
  select * into j from public.jobs where id=(c->>'job_id')::uuid for update;
  select * into s from public.tenouttaten_internal_sessions where id=(c->>'id')::uuid for update;
  perform public.tenouttaten_internal_assert(p_token_hash);
  if p_kind is null or p_kind not in ('in','out') then
    raise exception using errcode='22023', message='Choose in or out.';
  end if;

  if p_kind='in' then
    if s.checked_out_at is not null then raise exception 'This optional clock has already been stopped.'; end if;
    if s.checked_in_at is null then
      if j.status not in ('in_progress','corrections_required') or j.checked_out_at is not null or j.checked_in_at is not null then
        raise exception 'A new clock-in requires an active job without a previous submission or check-in. Existing records were not changed.';
      end if;
      v_save:=true;
    end if;
  else
    if s.checked_in_at is null then
      raise exception 'Record an actual clock-in before clocking out. No clock time or GPS was saved.';
    end if;
    if s.checked_out_at is null then
      if v_now < s.checked_in_at then raise exception 'The saved clock-in is later than server time. Refresh before retrying.'; end if;
      -- Clock-out remains possible after submission; it does not resubmit or alter job status.
      v_save:=true;
    end if;
  end if;

  -- A retry returns the original record unchanged, including any legacy NULL GPS. It never
  -- attaches a new device fix to an earlier timestamp or replays native job updates.
  if v_save then
    if p_lat is null or p_lng is null or p_accuracy_m is null or p_captured_at is null then
      raise exception using errcode='22023', message='Fresh device GPS is required to save this clock action. Allow location and retry; the applications remain usable without clocking.';
    end if;
    -- PostgreSQL orders NaN above finite numbers: these bounded comparisons reject NaN
    -- as well as +/-Infinity, without substituting property coordinates or defaults.
    if not (p_lat between -90 and 90) or not (p_lng between -180 and 180)
      or not (p_accuracy_m >= 0 and p_accuracy_m < 'Infinity'::double precision) then
      raise exception using errcode='22023', message='Device GPS coordinates and accuracy must be finite, valid numbers. No clock action was saved.';
    end if;
    -- Same existing source setting used by native check_in, not an invented geofence.
    select max_gps_accuracy_m into v_max_accuracy from public.app_settings where id=1 limit 1;
    if v_max_accuracy is null or v_max_accuracy <= 0 or not (v_max_accuracy < 'Infinity'::double precision) then
      raise exception using errcode='22023', message='The existing GPS accuracy setting is unavailable. No clock action was saved.';
    end if;
    if p_accuracy_m > v_max_accuracy then
      raise exception using errcode='22023', message='Device GPS accuracy exceeds the existing maximum. Obtain a more accurate location and retry.';
    end if;
    -- Align with attendanceLocation.ts: 30-second maximum age and 5-second future skew.
    -- The supplied capture time describes the fix only; now() is the clock authority.
    if not isfinite(p_captured_at) or p_captured_at < v_now-interval '30 seconds'
      or p_captured_at > v_now+interval '5 seconds' then
      raise exception using errcode='22023', message='Device GPS is stale or its capture time is invalid. Capture a fresh location and retry.';
    end if;

    if p_kind='in' then
      update public.tenouttaten_internal_sessions set checked_in_at=v_now,
        checkin_lat=p_lat,checkin_lng=p_lng,checkin_accuracy_m=p_accuracy_m,checkin_gps_captured_at=p_captured_at
        where id=s.id;
      -- Do not change in_progress/corrections_required, checklist progress or verification.
      update public.jobs set checked_in_at=v_now,checkin_lat=p_lat,checkin_lng=p_lng,
        checkin_accuracy_m=p_accuracy_m,checkin_distance_m=null,checkin_verification='not_checked'
        where id=j.id;
    else
      update public.tenouttaten_internal_sessions set checked_out_at=v_now,
        checkout_lat=p_lat,checkout_lng=p_lng,checkout_accuracy_m=p_accuracy_m,checkout_gps_captured_at=p_captured_at
        where id=s.id;
      -- An old technical session may have a clock-in but no native check-in. Do not
      -- manufacture one: leave jobs.checked_in_at and its NULL GPS untouched.
      update public.jobs set checked_out_at=v_now,checkout_lat=p_lat,checkout_lng=p_lng,
        checkout_accuracy_m=p_accuracy_m,checkout_distance_m=null,checkout_verification='not_checked'
        where id=j.id;
    end if;
  end if;

  return (select jsonb_build_object(
    'checked_in_at',checked_in_at,'checked_out_at',checked_out_at,
    'checkin_lat',checkin_lat,'checkin_lng',checkin_lng,'checkin_accuracy_m',checkin_accuracy_m,
    'checkin_gps_captured_at',checkin_gps_captured_at,
    'checkout_lat',checkout_lat,'checkout_lng',checkout_lng,'checkout_accuracy_m',checkout_accuracy_m,
    'checkout_gps_captured_at',checkout_gps_captured_at)
    from public.tenouttaten_internal_sessions where id=s.id limit 1);
end;
$$;

-- Preserve every existing readiness/evidence/consent validation and the existing job lock.
-- Only the checkout projection changes: optional clock-out survives submission, while
-- submitted_at always records the actual finish. Without an optional clock-out, native
-- checked_out_at remains a submission timestamp (not recorded device departure/attendance).
create or replace function public.tenouttaten_internal_finish(p_token_hash text,p_incomplete boolean,p_readiness text,p_note text,p_reason text,p_consent boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c jsonb; j public.jobs; v_session public.tenouttaten_internal_sessions; v_open text[]; v_checklist jsonb; v_ready public.readiness; v_note text; n integer;
begin
  c:=public.tenouttaten_internal_assert(p_token_hash);
  select * into j from public.jobs where id=(c->>'job_id')::uuid for update;
  select * into v_session from public.tenouttaten_internal_sessions where id=(c->>'id')::uuid for update;
  perform public.tenouttaten_internal_assert(p_token_hash);
  if j.status not in ('in_progress','corrections_required') then raise exception 'This job is not in progress. Read its saved submission before retrying.'; end if;
  select coalesce(array_agg(title order by position),'{}') into v_open from public.job_sections where job_id=j.id and mandatory and status<>'completed';
  if p_incomplete then
    if not coalesce(p_consent,false) or length(trim(coalesce(p_reason,'')))<10 then raise exception 'Explicit consent and a reason of at least ten characters are required.'; end if;
    v_ready:='not_guest_ready'; v_note:='[Internal test] Clocked out before finishing. '||left(trim(p_reason),2000);
  else
    if p_readiness is null or p_readiness not in ('guest_ready','guest_ready_minor','not_guest_ready') then raise exception 'Choose the actual readiness.'; end if;
    v_ready:=p_readiness::public.readiness;
    if not exists(select 1 from public.job_sections where job_id=j.id) or cardinality(v_open)>0 then raise exception 'Complete every configured mandatory section first.'; end if;
    if exists (select 1 from public.job_sections s where s.job_id=j.id and s.mandatory and not s.not_applicable and cardinality(public.section_missing(s.id))>0) then raise exception 'Required checklist checks or evidence are still missing.'; end if;
    if j.require_arrival_photo and not exists(select 1 from public.photos where job_id=j.id and photo_type='arrival') then raise exception 'Required arrival evidence is missing.'; end if;
    if v_ready='guest_ready' and exists(select 1 from public.issues where job_id=j.id and urgency='critical' and status<>'resolved') then raise exception 'A critical issue is still open.'; end if;
    if v_ready<>'guest_ready' and nullif(trim(coalesce(p_note,'')),'') is null then raise exception 'Explain what is not ready.'; end if;
    if length(coalesce(p_note,''))>6000 then raise exception 'Readiness note exceeds the maximum length (6000).'; end if;
    v_note:=trim(coalesce(p_note,''));
  end if;
  -- Capture the database checklist, not a client-invented or stale success snapshot.
  select jsonb_build_object('source','tenouttaten_internal_test','session_id',c->>'id',
    'sections',coalesce((select jsonb_agg(to_jsonb(s) order by s.position,s.id) from public.job_sections s where s.job_id=j.id),'[]'::jsonb),
    'items',coalesce((select jsonb_agg(to_jsonb(i) order by i.position,i.id) from public.job_items i where i.job_id=j.id),'[]'::jsonb)) into v_checklist;
  update public.jobs set status='awaiting_qc',checked_out_at=coalesce(v_session.checked_out_at,now()),submitted_at=now(),
    checkout_lat=v_session.checkout_lat,checkout_lng=v_session.checkout_lng,checkout_accuracy_m=v_session.checkout_accuracy_m,
    checkout_distance_m=null,checkout_verification='not_checked',
    readiness=v_ready,readiness_note=v_note,final_checklist=v_checklist,
    incomplete_checkout=p_incomplete,incomplete_reason=case when p_incomplete then left(trim(p_reason),2000) end,
    incomplete_open_rooms=case when p_incomplete then v_open end,incomplete_consent_at=case when p_incomplete then now() end
    where id=j.id;
  -- Session attendance remains optional and separate; a submission is not an automatic optional clock-out.
  return jsonb_build_object('ok',true,'verified',false,'distance_m',null,'minutes',null,'open_rooms',v_open,
    'photos',(select count(*) from public.photos where job_id=j.id),
    'issues',(select count(*) from public.issues where job_id=j.id),
    'sections',(select count(*) from public.job_sections where job_id=j.id and status='completed'));
end;
$$;

revoke all on function public.tenouttaten_internal_clock(text,text,double precision,double precision,double precision,timestamptz),
  public.tenouttaten_internal_finish(text,boolean,text,text,text,boolean)
  from public,anon,authenticated;
grant execute on function public.tenouttaten_internal_clock(text,text,double precision,double precision,double precision,timestamptz),
  public.tenouttaten_internal_finish(text,boolean,text,text,text,boolean)
  to service_role;
commit;
