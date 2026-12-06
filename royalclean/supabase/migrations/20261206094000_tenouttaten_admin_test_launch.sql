-- APPLIED 2026-12-06 09:43:58 UTC (success=true). Definitions only; no selected job was opened.
-- Open the exact marked internal cleaner's manual Seton job; never create a replacement job.
-- The edge passes hashes only, using the caller's native administrator JWT. No new account/provider.
begin;

alter table public.tenouttaten_internal_sessions
  add column admin_token_hash text,
  add constraint tenouttaten_internal_admin_token_hash_format
    check (admin_token_hash is null or admin_token_hash ~ '^[0-9a-f]{64}$');
create unique index tenouttaten_internal_admin_token_hash_unique
  on public.tenouttaten_internal_sessions(admin_token_hash) where admin_token_hash is not null;

-- Preserve the applied assertion's scope checks, JSON contract and service-only ACL.
-- Every other capability RPC resolves through this assertion and then uses session ID;
-- bootstrap resume also calls it. No other existing direct token-hash lookup needs replacing.
create or replace function public.tenouttaten_internal_assert(p_token_hash text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s public.tenouttaten_internal_sessions; l public.tenouttaten_internal_links; j public.jobs;
begin
  select * into s from public.tenouttaten_internal_sessions
    where token_hash=p_token_hash or admin_token_hash=p_token_hash limit 1;
  if s.id is null or not public.tenouttaten_internal_mapped_job(s.job_id) then
    raise exception using errcode='42501', message='The internal invitation or session is invalid, expired or revoked.';
  end if;
  select * into l from public.tenouttaten_internal_links where id=s.link_id limit 1;
  select * into j from public.jobs where id=s.job_id limit 1;
  if j.status='cancelled' then raise exception using errcode='42501', message='This internal job is cancelled.'; end if;
  return jsonb_build_object('id',s.id,'link_id',l.id,'job_id',j.id,'cleaner_id',l.cleaner_id,'property_id',l.property_id,
    'home_id',(select rs_property_id from public.properties where id=l.property_id limit 1),
    'status',j.status,'checked_in_at',s.checked_in_at,'checked_out_at',s.checked_out_at,'updated_at',j.updated_at);
end;
$$;

create function public.tenouttaten_internal_open_calendar_job(
  p_job uuid, p_session uuid, p_link uuid, p_link_hash text, p_token_hash text
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_property constant uuid := '21a2b118-e252-4e7d-9ab0-a016c06b8d94';
  v_cleaner constant uuid := 'c043746f-bde8-459b-b8b4-060c7d452a9d';
  j public.jobs; s public.tenouttaten_internal_sessions; l public.tenouttaten_internal_links;
  v_expiry timestamptz := now()+interval '7 days';
begin
  -- A service-role caller, anonymous visitor, cleaner, inactive admin or forced-password
  -- account is NOT launch authority. SECURITY DEFINER never substitutes auth.uid().
  if v_actor is null or coalesce(auth.jwt()->>'role','')<>'authenticated'
    or not exists(select 1 from public.profiles where id=v_actor and role='admin' and active and not must_change_password)
    or not coalesce(public.is_admin(),false) then
    raise exception using errcode='42501',message='An active authenticated OPS administrator without a required password change is required.';
  end if;
  if p_job is null or p_session is null or p_link is null
    or p_link_hash is null or p_link_hash !~ '^[0-9a-f]{64}$'
    or p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$'
    or p_link_hash=p_token_hash then
    raise exception using errcode='22023',message='An exact Calendar job and valid private launch metadata are required.';
  end if;
  perform pg_catalog.set_config('lock_timeout','3s',true);
  -- Share reset's serialization point: no new launch can bypass an in-flight freeze.
  perform pg_advisory_xact_lock(hashtextextended('tenouttaten_internal_reset',0));
  select * into j from public.jobs where id=p_job for update;
  if j.id is null then raise exception using errcode='P0002',message='The selected Calendar job was not found.'; end if;
  -- Protect both identity/configuration and caller authority until transaction end.
  perform 1 from public.properties where id=j.property_id for share;
  perform 1 from public.profiles where id in (v_actor,j.cleaner_id) order by id for share;
  if not exists(select 1 from public.profiles where id=auth.uid() and id=v_actor
      and role='admin' and active and not must_change_password)
    or not coalesce(public.is_admin(),false) then
    raise exception using errcode='42501',message='Administrator authority changed. Nothing was opened.';
  end if;
  if j.property_id is distinct from v_property or j.cleaner_id is distinct from v_cleaner
    or not public.tenouttaten_internal_property_ok(j.property_id,j.cleaner_id) then
    raise exception using errcode='42501',message='Only the marked internal service cleaner at the isolated Seton testing property can be opened.';
  end if;
  select * into s from public.tenouttaten_internal_sessions where job_id=j.id for update;
  -- Hash namespaces must never ambiguously resolve to a different session.
  if exists(select 1 from public.tenouttaten_internal_sessions x
    where x.id is distinct from s.id and (x.token_hash=p_token_hash or x.admin_token_hash=p_token_hash)) then
    raise exception using errcode='42501',message='The private launch capability conflicts with another session.';
  end if;
  if s.id is not null then
    select * into l from public.tenouttaten_internal_links where id=s.link_id for update;
    if l.id is null or not l.active or l.expires_at<=now() or s.expires_at<=now()
      or l.asset_sources ? '__tenouttaten_reset'
      or not public.tenouttaten_internal_mapped_job(j.id) or j.status='cancelled'
      or l.property_id is distinct from v_property or l.cleaner_id is distinct from v_cleaner then
      raise exception using errcode='42501',message='The existing internal session is invalid, expired, inactive or frozen. It was not revived.';
    end if;
    if s.admin_token_hash is not null and s.admin_token_hash<>p_token_hash then
      raise exception using errcode='42501',message='The existing admin capability differs. No session capability was rotated.';
    end if;
    -- Existing submitted/approved sessions remain native read-only history. Only a
    -- nullable alias may be added: original invite token, ID, clocks, expiry, quota,
    -- evidence, notes, submitted state and all history are untouched.
    update public.tenouttaten_internal_sessions set admin_token_hash=p_token_hash
      where id=s.id and admin_token_hash is null;
    return public.tenouttaten_internal_assert(p_token_hash);
  end if;

  -- New mapping is permitted only for an unused manual internal assignment, never
  -- an unmapped seed/Hospitable job or payable/booked/submitted/cancelled business work.
  if j.external_source is not null or j.external_id is not null
    or j.status not in ('scheduled','in_progress')
    or j.payment_status::text is distinct from 'unpaid' or j.paid_at is not null or j.payment_reference is not null
    or coalesce(j.fee,0)<>0 or coalesce(j.additional_charges,0)<>0
    or j.submitted_at is not null or j.checked_out_at is not null or j.final_checklist is not null
    or j.readiness is not null or j.readiness_note is not null or j.incomplete_checkout
    or j.incomplete_reason is not null or j.incomplete_consent_at is not null
    or j.guest_checkout_at is not null or j.next_guest_checkin_at is not null
    or exists(select 1 from public.reservations r join public.properties p on p.id=r.property_id
      where r.property_id=j.property_id and r.active
        and (j.scheduled_start at time zone p.timezone)::date between r.check_in and r.check_out)
    or exists(select 1 from public.supply_runs where job_id=j.id)
    or exists(select 1 from public.tenouttaten_internal_links
      where property_id=v_property and asset_sources ? '__tenouttaten_reset') then
    raise exception using errcode='42501',message='This is not an unused, unpaid manual internal Calendar job. Existing business and frozen history were preserved.';
  end if;
  -- A manually restored current row must not conceal earlier paid/submitted/cancelled,
  -- external, differently assigned or payable business history. Audit rows are read only.
  if exists(select 1 from public.audit_log a
    cross join lateral (values(a.old_values),(a.new_values)) h(value)
    where a.entity='jobs' and a.entity_id=j.id and (
      h.value->>'status' in ('awaiting_qc','corrections_required','approved','not_guest_ready','cancelled')
      or h.value->>'submitted_at' is not null or h.value->>'paid_at' is not null
      or h.value->>'payment_reference' is not null or h.value->>'final_checklist' is not null
      or h.value->>'external_source' is not null or h.value->>'external_id' is not null
      or (h.value->>'payment_status' is not null and h.value->>'payment_status'<>'unpaid')
      or coalesce((h.value->>'fee')::numeric,0)<>0 or coalesce((h.value->>'additional_charges')::numeric,0)<>0
      or (h.value->>'cleaner_id' is not null and h.value->>'cleaner_id'<>v_cleaner::text)
      or (h.value->>'property_id' is not null and h.value->>'property_id'<>v_property::text)
      or h.value->>'guest_checkout_at' is not null or h.value->>'next_guest_checkin_at' is not null)) then
    raise exception using errcode='42501',message='This Calendar job has protected business history. No history was rewritten.';
  end if;

  insert into public.tenouttaten_internal_links(id,key_hash,property_id,cleaner_id,expires_at,session_hours,max_sessions)
    values(p_link,p_link_hash,v_property,v_cleaner,v_expiry,168,1);
  insert into public.tenouttaten_internal_sessions(id,link_id,token_hash,admin_token_hash,job_id,expires_at)
    values(p_session,p_link,p_token_hash,p_token_hash,j.id,v_expiry);
  -- Keep the SAME UUID, property, cleaner, schedule, NULL fee, pay fields and attendance.
  -- Seed + accepted excludes booking/SMS/payroll automation; no notification RPC is called.
  -- Native jobs_snapshot_on_start and audit triggers remain enabled and unmodified.
  update public.jobs set external_source='seed',external_id=p_session::text,status='in_progress',offer_status='accepted',require_arrival_photo=false,
    special_instructions=coalesce(special_instructions,'')||E'\n[TENOUTTATEN INTERNAL TEST] Real shared evidence / Analyzer. Not a business assignment, payable clean or verified attendance. Clocking is optional.'
    where id=j.id;
  perform public.ensure_job_sections(j.id);
  -- The native initializer is intentionally a no-op when sections already exist;
  -- refuse a partial/unrelated checklist rather than rewriting saved section evidence.
  if not exists(select 1 from public.job_sections where job_id=j.id)
    or exists(select 1 from public.template_sections ts
      where ts.template_id='0f57e0a1-2899-42d8-b16e-ff7e360dd3ac'::uuid
        and not exists(select 1 from public.job_sections js where js.job_id=j.id and js.source_section_id=ts.id)) then
    raise exception using errcode='22023',message='The native Seton checklist was not confirmed. Existing sections were not rewritten.';
  end if;
  return public.tenouttaten_internal_assert(p_token_hash);
end;
$$;

-- Do not broaden assertion/table permissions. Authenticated callers still need all
-- native admin checks above; service role alone deliberately grants no launch authority.
revoke all on function public.tenouttaten_internal_open_calendar_job(uuid,uuid,uuid,text,text)
  from public,anon,authenticated,service_role;
grant execute on function public.tenouttaten_internal_open_calendar_job(uuid,uuid,uuid,text,text) to authenticated;
commit;
