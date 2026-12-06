-- APPLIED 2026-12-06 09:55:57 UTC to gshyqoxhlzlcscvpecah; actual migration receipt success=true. Do not replay.
-- Additive definitions only; no job, profile, invitation or history is changed at migration time.
-- Explicit active-admin delegation of the SAME manual Calendar job to its currently assigned active cleaner.
-- Uses existing links/sessions/uploads, native checklists/RPCs and the existing Analyzer. No account or job creation.
begin;

alter table public.tenouttaten_internal_links
  add column launch_kind text not null default 'seton_invite',
  add column launched_by uuid references public.profiles(id) on delete set null,
  add constraint tenouttaten_internal_launch_kind_check
    check (launch_kind in ('seton_invite','admin_job'));

-- seton_invite is exclusively the existing private Seton invitation contract. Admin mappings
-- are explicit, scoped to one job/assignment and continuously depend on their issuer.
-- Configuration is NOT an authorization condition: missing rooms/template/home must
-- surface through native configuration/Analyzer responses, never a Seton fallback.
create or replace function public.tenouttaten_internal_mapped_job(p_job uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.tenouttaten_internal_sessions s
    join public.tenouttaten_internal_links l on l.id=s.link_id
    join public.jobs j on j.id=s.job_id
    where j.id=p_job and l.active and l.expires_at>now() and s.expires_at>now()
      and not (l.asset_sources ? '__tenouttaten_reset')
      and j.external_source='seed' and j.external_id=s.id::text
      and j.property_id=l.property_id and j.cleaner_id=l.cleaner_id
      and (
        (l.launch_kind='seton_invite' and public.tenouttaten_internal_property_ok(l.property_id,l.cleaner_id))
        or (l.launch_kind='admin_job'
          and exists(select 1 from public.profiles c join auth.users u on u.id=c.id
            where c.id=l.cleaner_id and c.role='cleaner' and c.active)
          and exists(select 1 from public.profiles a join auth.users u on u.id=a.id
            where a.id=l.launched_by and a.role='admin' and a.active and not a.must_change_password)
          and exists(select 1 from public.properties p where p.id=l.property_id and p.archived_at is null))
      )
  );
$$;

-- Only a positively mapped scope can bypass the Analyzer sample. Legacy Seton
-- property_ok already rejects is_test; the new exception is therefore admin-issued
-- test jobs only. An ordinary is_test profile and all unmapped seeds stay practice.
create or replace function public.ca_practice(p_job uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.jobs j join public.profiles p on p.id=j.cleaner_id
    where j.id=p_job and (p.is_test or j.external_source='seed')
      and not public.tenouttaten_internal_mapped_job(p_job)
  );
$$;

-- Same service-only token assertion and original JSON fields; marker/issuer are
-- server-resolved metadata, never trusted from a browser. No bootstrap/job INSERT.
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
    'status',j.status,'checked_in_at',s.checked_in_at,'checked_out_at',s.checked_out_at,'updated_at',j.updated_at,
    'launch_kind',l.launch_kind,'launched_by',l.launched_by);
end;
$$;

create or replace function public.tenouttaten_internal_open_calendar_job(
  p_job uuid, p_session uuid, p_link uuid, p_link_hash text, p_token_hash text
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  j public.jobs; s public.tenouttaten_internal_sessions; l public.tenouttaten_internal_links;
  v_expiry timestamptz := now()+interval '7 days';
begin
  -- Service role alone cannot mint: require the real current administrator JWT.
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
  -- Preserve reset serialization, without broadening reset's property/account scope.
  perform pg_advisory_xact_lock(hashtextextended('tenouttaten_internal_reset',0));
  select * into j from public.jobs where id=p_job for update;
  if j.id is null then raise exception using errcode='P0002',message='The selected Calendar job was not found.'; end if;
  perform 1 from public.properties where id=j.property_id for share;
  perform 1 from public.profiles where id in (v_actor,j.cleaner_id) order by id for share;
  if not exists(select 1 from public.profiles where id=auth.uid() and id=v_actor
      and role='admin' and active and not must_change_password)
    or not coalesce(public.is_admin(),false) then
    raise exception using errcode='42501',message='Administrator authority changed. Nothing was opened.';
  end if;
  -- A new cleaner may still require their first password change or be is_test.
  -- Delegation does not alter either flag, credentials, phone, email or ordinary auth.
  if not exists(select 1 from public.profiles c join auth.users u on u.id=c.id
      where c.id=j.cleaner_id and c.role='cleaner' and c.active)
    or not exists(select 1 from public.properties p where p.id=j.property_id and p.archived_at is null) then
    raise exception using errcode='42501',message='Assign this job to an active existing cleaner at an unarchived property.';
  end if;
  select * into s from public.tenouttaten_internal_sessions where job_id=j.id for update;
  if exists(select 1 from public.tenouttaten_internal_sessions x
    where x.id is distinct from s.id and (x.token_hash=p_token_hash or x.admin_token_hash=p_token_hash)) then
    raise exception using errcode='42501',message='The private launch capability conflicts with another session.';
  end if;
  if s.id is not null then
    select * into l from public.tenouttaten_internal_links where id=s.link_id for update;
    if l.id is null or not l.active or l.expires_at<=now() or s.expires_at<=now()
      or l.asset_sources ? '__tenouttaten_reset'
      or not public.tenouttaten_internal_mapped_job(j.id) or j.status='cancelled'
      or l.property_id is distinct from j.property_id or l.cleaner_id is distinct from j.cleaner_id then
      raise exception using errcode='42501',message='The existing internal session is invalid, expired, inactive or frozen. It was not revived.';
    end if;
    if s.admin_token_hash is not null and s.admin_token_hash<>p_token_hash then
      raise exception using errcode='42501',message='The existing admin capability differs. No session capability was rotated.';
    end if;
    -- Submitted/approved history stays read-only. Do not reopen, extend, reassign,
    -- reset evidence/quotas/clocks or transfer the original delegated issuer.
    update public.tenouttaten_internal_sessions set admin_token_hash=p_token_hash
      where id=s.id and admin_token_hash is null;
    return public.tenouttaten_internal_assert(p_token_hash);
  end if;

  -- Adopt only explicit manual work. Connected properties ARE allowed; imported
  -- reservation jobs identify themselves by external_source/external_id. Merely
  -- sharing a property/date with a reservation is not a booking link.
  -- Default/manual nonzero fees and pay configuration are intentionally allowed.
  if j.external_source is not null or j.external_id is not null
    or j.status not in ('scheduled','in_progress')
    or j.payment_status::text is distinct from 'unpaid' or j.paid_at is not null or j.payment_reference is not null
    or j.submitted_at is not null or j.checked_out_at is not null or j.final_checklist is not null
    or j.readiness is not null or j.readiness_note is not null or j.incomplete_checkout
    or j.incomplete_reason is not null or j.incomplete_consent_at is not null
    or exists(select 1 from public.supply_runs where job_id=j.id)
    or exists(select 1 from public.tenouttaten_internal_links
      where property_id=j.property_id and asset_sources ? '__tenouttaten_reset') then
    raise exception using errcode='42501',message='This is not an active manual Calendar job, or it has protected submitted/payment/frozen history. Nothing was converted.';
  end if;
  -- Prevent a restored current row from concealing earlier paid, submitted, cancelled
  -- or imported business history. Assignment, schedule and nonzero fee history are
  -- NOT conversion blockers, and every audit row remains untouched.
  if exists(select 1 from public.audit_log a
    cross join lateral (values(a.old_values),(a.new_values)) h(value)
    where a.entity='jobs' and a.entity_id=j.id and (
      h.value->>'status' in ('awaiting_qc','corrections_required','approved','not_guest_ready','cancelled')
      or h.value->>'submitted_at' is not null or h.value->>'paid_at' is not null
      or h.value->>'payment_reference' is not null or h.value->>'final_checklist' is not null
      or h.value->>'external_source' is not null or h.value->>'external_id' is not null
      or (h.value->>'payment_status' is not null and h.value->>'payment_status'<>'unpaid'))) then
    raise exception using errcode='42501',message='This Calendar job has protected business history. No history was rewritten.';
  end if;

  insert into public.tenouttaten_internal_links(id,key_hash,property_id,cleaner_id,expires_at,session_hours,max_sessions,launch_kind,launched_by)
    values(p_link,p_link_hash,j.property_id,j.cleaner_id,v_expiry,168,1,'admin_job',v_actor);
  insert into public.tenouttaten_internal_sessions(id,link_id,token_hash,admin_token_hash,job_id,expires_at)
    values(p_session,p_link,p_token_hash,p_token_hash,j.id,v_expiry);
  -- No replacement job, pay reset, schedule rewrite or invented attendance. Seed
  -- provenance + accepted excludes existing automatic business notifications.
  -- Existing native notification/purchase guards also recognize this exact mapping.
  update public.jobs set external_source='seed',external_id=p_session::text,status='in_progress',offer_status='accepted',require_arrival_photo=false
    where id=j.id;
  -- Native initializer derives the actual property's default template and the team
  -- Before-you-leave section; existing sections/evidence are never rewritten.
  perform public.ensure_job_sections(j.id);
  return public.tenouttaten_internal_assert(p_token_hash);
end;
$$;

-- Reassignment/property changes permanently revoke this delegated capability, even
-- if someone later restores the old assignment. Other links/invites are untouched.
create function public.tenouttaten_internal_revoke_admin_job_scope()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.property_id is distinct from new.property_id or old.cleaner_id is distinct from new.cleaner_id then
    update public.tenouttaten_internal_links l set active=false
      where l.launch_kind='admin_job' and l.active
        and exists(select 1 from public.tenouttaten_internal_sessions s where s.link_id=l.id and s.job_id=old.id);
  end if;
  return new;
end;
$$;
create trigger tenouttaten_internal_revoke_admin_job_scope
  after update of property_id,cleaner_id on public.jobs
  for each row execute function public.tenouttaten_internal_revoke_admin_job_scope();

-- Re-enabling an issuer/cleaner does not silently revive a shared capability.
create function public.tenouttaten_internal_revoke_admin_profile_scope()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (old.active and not new.active) or old.role is distinct from new.role
    or (not old.must_change_password and new.must_change_password and old.role='admin') then
    update public.tenouttaten_internal_links l set active=false
      where l.launch_kind='admin_job' and l.active and (l.cleaner_id=old.id or l.launched_by=old.id);
  end if;
  return new;
end;
$$;
create trigger tenouttaten_internal_revoke_admin_profile_scope
  after update of active,role,must_change_password on public.profiles
  for each row execute function public.tenouttaten_internal_revoke_admin_profile_scope();

-- Replacement functions retain their ACLs; pin service-only assertions explicitly.
-- No authenticated/anonymous direct access to internal metadata is introduced.
revoke all on function public.tenouttaten_internal_mapped_job(uuid),public.tenouttaten_internal_assert(text),
  public.tenouttaten_internal_revoke_admin_job_scope(),public.tenouttaten_internal_revoke_admin_profile_scope()
  from public,anon,authenticated;
grant execute on function public.tenouttaten_internal_mapped_job(uuid),public.tenouttaten_internal_assert(text) to service_role;
revoke all on function public.tenouttaten_internal_open_calendar_job(uuid,uuid,uuid,text,text)
  from public,anon,authenticated,service_role;
grant execute on function public.tenouttaten_internal_open_calendar_job(uuid,uuid,uuid,text,text) to authenticated;
commit;
