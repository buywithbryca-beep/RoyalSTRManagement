-- Applied December 6, 2026 to approved project gshyqoxhlzlcscvpecah. Do not replay on that project.
-- No accounts, property fixtures or raw invitation keys are provisioned by this migration.
-- Seed is intentional: existing business SMS/report exclusion remains intact. Only the mapped internal
-- jobs below escape the Analyzer's practice sample. Native roles, assignment, auth and RLS are unchanged.
begin;

create table public.tenouttaten_internal_links (
  id uuid primary key default gen_random_uuid(),
  key_hash text not null unique check (key_hash ~ '^[0-9a-f]{64}$'),
  property_id uuid not null references public.properties(id),
  cleaner_id uuid references public.profiles(id),
  active boolean not null default true,
  expires_at timestamptz not null,
  session_hours integer not null default 168 check (session_hours between 1 and 720),
  max_sessions integer not null default 100 check (max_sessions between 1 and 500),
  asset_sources jsonb not null default '{}'::jsonb check (jsonb_typeof(asset_sources)='object'),
  created_at timestamptz not null default now()
);
create table public.tenouttaten_internal_sessions (
  id uuid primary key,
  link_id uuid not null references public.tenouttaten_internal_links(id),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  job_id uuid not null unique references public.jobs(id),
  expires_at timestamptz not null,
  checked_in_at timestamptz,
  checked_out_at timestamptz,
  ai_attempts jsonb not null default '[]'::jsonb check (jsonb_typeof(ai_attempts) = 'array'),
  sms_attempts jsonb not null default '[]'::jsonb check (jsonb_typeof(sms_attempts) = 'array'),
  review_notes jsonb not null default '[]'::jsonb check (jsonb_typeof(review_notes) = 'array'),
  created_at timestamptz not null default now(),
  check (checked_out_at is null or checked_in_at is null or checked_out_at >= checked_in_at)
);
create table public.tenouttaten_internal_uploads (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.tenouttaten_internal_sessions(id),
  bucket text not null check (bucket in ('job-photos','receipts','rs-media')),
  path text not null check (length(path) between 1 and 512),
  size_bytes bigint not null check (size_bytes between 1 and 104857600),
  content_type text not null,
  request_id uuid references public.cleaner_analyzer_requests(id),
  created_at timestamptz not null default now(),
  unique(bucket,path)
);
create index tenouttaten_internal_sessions_link_idx on public.tenouttaten_internal_sessions(link_id);
create index tenouttaten_internal_uploads_session_idx on public.tenouttaten_internal_uploads(session_id);
alter table public.tenouttaten_internal_links enable row level security;
alter table public.tenouttaten_internal_sessions enable row level security;
alter table public.tenouttaten_internal_uploads enable row level security;
revoke all on public.tenouttaten_internal_links, public.tenouttaten_internal_sessions, public.tenouttaten_internal_uploads from public, anon, authenticated;
grant all on public.tenouttaten_internal_links, public.tenouttaten_internal_sessions, public.tenouttaten_internal_uploads to service_role;
-- Deliberately zero anon/authenticated policies.

create function public.tenouttaten_internal_property_ok(p_property uuid, p_cleaner uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.properties p join public.rs_properties rp on rp.id=p.rs_property_id
    join public.profiles c on c.id=p_cleaner
    join public.templates t on t.id=p.default_template_id
    where p.id=p_property and p.is_demo and not p.make_cleans and p.hospitable_property_id is null
      and p.id='21a2b118-e252-4e7d-9ab0-a016c06b8d94'::uuid
      and rp.id='f9a60cb1-c419-4955-886b-1579fa21e136'::uuid
      and t.id='0f57e0a1-2899-42d8-b16e-ff7e360dd3ac'::uuid
      and p.archived_at is null and lower(trim(p.name))='the seton social'
      and lower(trim(rp.name))='the seton social'
      and p.rs_link_verified_at is not null
      and position('[TenOuttaTen internal testing]' in coalesce(p.notes,''))>0
      and c.role='cleaner' and c.active and not c.is_test and not c.must_change_password
      and c.email='tenouttaten-internal@royalstr-ops.app' and c.full_name='TenOuttaTen Internal Testing'
      and c.phone is null and exists (select 1 from auth.users u where u.id=c.id
        and u.email=c.email and u.raw_app_meta_data->>'tenouttaten_internal_service'='true')
      and t.property_id=p.id and t.archived_at is null
      and exists (select 1 from public.rs_rooms r where r.property_id=rp.id)
      and exists (select 1 from public.template_sections ts where ts.template_id=t.id)
  );
$$;

create function public.tenouttaten_internal_mapped_job(p_job uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.tenouttaten_internal_sessions s
    join public.tenouttaten_internal_links l on l.id=s.link_id
    join public.jobs j on j.id=s.job_id
    where j.id=p_job and l.active and l.expires_at>now() and s.expires_at>now()
      and j.external_source='seed' and j.external_id=s.id::text
      and j.property_id=l.property_id and j.cleaner_id=l.cleaner_id
      and public.tenouttaten_internal_property_ok(l.property_id,l.cleaner_id)
  );
$$;

-- The sole authorized production predicate adjustment: original is_test behavior is never exempted;
-- all seed jobs remain practice unless positively mapped to this new active internal capability metadata.
create or replace function public.ca_practice(p_job uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.jobs j join public.profiles p on p.id=j.cleaner_id
    where j.id=p_job and (p.is_test or (j.external_source='seed' and not public.tenouttaten_internal_mapped_job(p_job)))
  );
$$;

create function public.tenouttaten_internal_assert(p_token_hash text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s public.tenouttaten_internal_sessions; l public.tenouttaten_internal_links; j public.jobs;
begin
  select * into s from public.tenouttaten_internal_sessions where token_hash=p_token_hash limit 1;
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

create function public.tenouttaten_internal_bootstrap(p_link_hash text, p_session uuid, p_token_hash text, p_resume_hash text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare l public.tenouttaten_internal_links; v_job uuid; v_context jsonb; v_expiry timestamptz;
begin
  select * into l from public.tenouttaten_internal_links where key_hash=p_link_hash for update;
  if l.id is null or not l.active or l.expires_at<=now() or not public.tenouttaten_internal_property_ok(l.property_id,l.cleaner_id) then
    raise exception using errcode='42501', message='The internal invitation is invalid or not provisioned correctly.';
  end if;
  if p_resume_hash is not null then
    v_context := public.tenouttaten_internal_assert(p_resume_hash);
    if (v_context->>'link_id')::uuid<>l.id then raise exception using errcode='42501', message='Session belongs to a different invitation.'; end if;
    return v_context;
  end if;
  if (select count(*) from public.tenouttaten_internal_sessions where link_id=l.id)>=l.max_sessions then
    raise exception using errcode='54000', message='This invitation has reached its visitor limit.';
  end if;
  v_expiry := least(l.expires_at,now()+make_interval(hours=>l.session_hours));
  insert into public.jobs (property_id,cleaner_id,status,scheduled_start,scheduled_end,checked_in_at,
    require_arrival_photo,external_source,external_id,special_instructions,fee,additional_charges,offer_status)
  values (l.property_id,l.cleaner_id,'in_progress',now(),now()+interval '1 day',null,false,'seed',p_session::text,
    'TENOUTTATEN INTERNAL TEST — The Seton Social. Real saved evidence / real KDABRA. Not a business assignment, attendance record or payable clean.',0,0,'accepted')
  returning id into v_job;
  insert into public.tenouttaten_internal_sessions(id,link_id,token_hash,job_id,expires_at)
  values(p_session,l.id,p_token_hash,v_job,v_expiry);
  perform public.ensure_job_sections(v_job);
  if not exists (select 1 from public.job_sections where job_id=v_job) then
    raise exception 'The Seton Social checklist has not been configured.';
  end if;
  return public.tenouttaten_internal_assert(p_token_hash);
end;
$$;

create function public.tenouttaten_internal_clock(p_token_hash text,p_kind text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c jsonb; s public.tenouttaten_internal_sessions;
begin
  c:=public.tenouttaten_internal_assert(p_token_hash);
  select * into s from public.tenouttaten_internal_sessions where id=(c->>'id')::uuid for update;
  if p_kind='in' then
    if s.checked_out_at is not null then raise exception 'This optional clock has already been stopped.'; end if;
    update public.tenouttaten_internal_sessions set checked_in_at=coalesce(checked_in_at,now()) where id=s.id;
  elsif p_kind='out' then
    update public.tenouttaten_internal_sessions set checked_out_at=coalesce(checked_out_at,now()) where id=s.id;
  else raise exception 'Choose in or out.'; end if;
  return (select jsonb_build_object('checked_in_at',checked_in_at,'checked_out_at',checked_out_at)
    from public.tenouttaten_internal_sessions where id=s.id limit 1);
end;
$$;

-- Claim before invoking AI or SMS. Failed/uncertain attempts are never refunded or automatically retried.
-- Global advisory lock closes cross-session races; all timestamps are actual server times.
create function public.tenouttaten_internal_claim(p_token_hash text,p_kind text,p_to text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare c jsonb; s public.tenouttaten_internal_sessions; n bigint; v_id uuid:=gen_random_uuid(); v_max integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('tenouttaten_internal_quota',0));
  c:=public.tenouttaten_internal_assert(p_token_hash);
  select * into s from public.tenouttaten_internal_sessions where id=(c->>'id')::uuid for update;
  if p_kind='ai' then
    if c->>'status' not in ('in_progress','corrections_required') then raise exception 'The internal job is not active.'; end if;
    if jsonb_array_length(s.ai_attempts)>=5 then raise exception using errcode='54000', message='Internal session AI limit reached (5).'; end if;
    select count(*) into n from public.tenouttaten_internal_sessions x cross join lateral jsonb_array_elements(x.ai_attempts) e
      where (e->>'at')::timestamptz>now()-interval '24 hours';
    select least(15,ca_max_per_day) into v_max from public.app_settings order by id limit 1;
    if n>=coalesce(v_max,15) then raise exception using errcode='54000', message='Internal global AI limit reached for 24 hours.'; end if;
    update public.tenouttaten_internal_sessions set ai_attempts=ai_attempts||jsonb_build_array(jsonb_build_object('id',v_id,'at',now())) where id=s.id;
  elsif p_kind='sms' then
    if p_to is null or p_to!~'^\+[1-9][0-9]{7,14}$' then raise exception 'Use an E.164 phone number.'; end if;
    if exists (select 1 from jsonb_array_elements(s.sms_attempts) e where (e->>'at')::timestamptz>now()-interval '1 hour') then
      raise exception using errcode='54000', message='One SMS attempt per session per hour is allowed.';
    end if;
    select count(*) into n from public.tenouttaten_internal_sessions x cross join lateral jsonb_array_elements(x.sms_attempts) e
      where (e->>'at')::timestamptz>now()-interval '24 hours';
    if n>=5 then raise exception using errcode='54000', message='Internal global SMS limit reached (5 per 24 hours).'; end if;
    update public.tenouttaten_internal_sessions set sms_attempts=sms_attempts||jsonb_build_array(jsonb_build_object('id',v_id,'at',now(),'to',p_to,'state','claimed')) where id=s.id;
  else raise exception 'Invalid quota kind.'; end if;
  return v_id;
end;
$$;

create function public.tenouttaten_internal_reserve_upload(p_token_hash text,p_bucket text,p_path text,p_size bigint,p_type text,p_request uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare c jsonb; s public.tenouttaten_internal_sessions; u public.tenouttaten_internal_uploads; max_bytes bigint; v_prefix text;
begin
  c:=public.tenouttaten_internal_assert(p_token_hash);
  select * into s from public.tenouttaten_internal_sessions where id=(c->>'id')::uuid for update;
  if c->>'status' not in ('in_progress','corrections_required') then raise exception 'The job is not accepting uploads.'; end if;
  if p_bucket='rs-media' then
    if p_request is null or not exists(select 1 from public.cleaner_analyzer_requests where id=p_request
      and job_id=s.job_id and cleaner_id=(c->>'cleaner_id')::uuid and property_id=(c->>'property_id')::uuid
      and home_id=(c->>'home_id')::uuid and state in ('open','analyzed')) then
      raise exception using errcode='42501',message='Analyzer upload request does not belong to this session.';
    end if;
    v_prefix:='cleaning/'||s.job_id||'/'||(c->>'cleaner_id')||'/'||p_request||'/';
    max_bytes:=case when p_type in ('image/jpeg','image/png','image/webp') then 15
      when p_type in ('video/mp4','video/quicktime') then 50
      when p_type in ('audio/webm','audio/mp4','audio/m4a','audio/x-m4a','video/webm') then 10 else 0 end*1048576;
  elsif p_bucket in ('job-photos','receipts') and p_request is null then
    v_prefix:=case when p_bucket='job-photos' then s.job_id::text else c->>'cleaner_id' end||'/';
    max_bytes:=case when p_bucket='receipts' and p_type='image/jpeg' then 10
      when p_bucket='job-photos' and p_type in ('image/jpeg','video/mp4','video/quicktime','video/webm') then 100 else 0 end*1048576;
  else raise exception 'Invalid upload bucket or request.'; end if;
  if p_path is null or left(p_path,length(v_prefix))<>v_prefix
    or substring(p_path from length(v_prefix)+1)!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp|mp4|mov|webm|m4a)$'
    or p_size is null or p_size<=0 or p_size>max_bytes then raise exception 'Invalid path, MIME type or file size.'; end if;
  if not ((p_type='image/jpeg' and p_path~'\.jpe?g$') or (p_type='image/png' and p_path~'\.png$')
    or (p_type='image/webp' and p_path~'\.webp$') or (p_type='video/mp4' and p_path~'\.mp4$')
    or (p_type='video/quicktime' and p_path~'\.mov$') or (p_type in ('audio/webm','video/webm') and p_path~'\.webm$')
    or (p_type in ('audio/mp4','audio/m4a','audio/x-m4a') and p_path~'\.m4a$')) then raise exception 'MIME type and extension differ.'; end if;
  select * into u from public.tenouttaten_internal_uploads where bucket=p_bucket and path=p_path limit 1;
  if u.id is not null then
    if u.session_id<>s.id or u.size_bytes<>p_size or u.content_type<>p_type or u.request_id is distinct from p_request then
      raise exception using errcode='42501',message='That object is already reserved for different evidence.';
    end if;
    return u.id;
  end if;
  if (select count(*) from public.tenouttaten_internal_uploads where session_id=s.id)>=200 then
    raise exception using errcode='54000',message='Session upload limit reached (200).';
  end if;
  insert into public.tenouttaten_internal_uploads(session_id,bucket,path,size_bytes,content_type,request_id)
  values(s.id,p_bucket,p_path,p_size,p_type,p_request) returning id into u.id;
  return u.id;
end;
$$;

create function public.tenouttaten_internal_verify_upload(p_token_hash text,p_bucket text,p_path text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare c jsonb; u public.tenouttaten_internal_uploads; meta jsonb;
begin
  c:=public.tenouttaten_internal_assert(p_token_hash);
  select * into u from public.tenouttaten_internal_uploads where session_id=(c->>'id')::uuid and bucket=p_bucket and path=p_path limit 1;
  if u.id is null then raise exception using errcode='42501',message='That upload belongs to another session or was never reserved.'; end if;
  select metadata into meta from storage.objects where bucket_id=u.bucket and name=u.path limit 1;
  if meta is null or (meta->>'size')::bigint is distinct from u.size_bytes or lower(meta->>'mimetype') is distinct from u.content_type then
    raise exception using errcode='22023',message='Stored object is missing or does not match the reserved MIME type and size. Evidence was not registered.';
  end if;
  return true;
end;
$$;

create function public.tenouttaten_internal_sms_result(p_token_hash text,p_attempt uuid,p_state text)
returns void language plpgsql security definer set search_path = '' as $$
declare c jsonb;
begin
  c:=public.tenouttaten_internal_assert(p_token_hash);
  if p_state not in ('sent','refused','uncertain') then raise exception 'Invalid SMS outcome.'; end if;
  update public.tenouttaten_internal_sessions set sms_attempts=(
    select coalesce(jsonb_agg(case when e->>'id'=p_attempt::text then e||jsonb_build_object('state',p_state,'completed_at',now()) else e end order by ord),'[]'::jsonb)
    from jsonb_array_elements(sms_attempts) with ordinality a(e,ord)) where id=(c->>'id')::uuid;
end;
$$;

-- Internal-only checkout adapter. Never calls production geofence/attendance RPCs and never invents GPS.
create function public.tenouttaten_internal_finish(p_token_hash text,p_incomplete boolean,p_readiness text,p_note text,p_reason text,p_consent boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c jsonb; j public.jobs; v_open text[]; v_checklist jsonb; v_ready public.readiness; v_note text; n integer;
begin
  c:=public.tenouttaten_internal_assert(p_token_hash);
  select * into j from public.jobs where id=(c->>'job_id')::uuid for update;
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
  update public.jobs set status='awaiting_qc',checked_out_at=now(),submitted_at=now(),
    checkout_lat=null,checkout_lng=null,checkout_accuracy_m=null,checkout_distance_m=null,checkout_verification='not_checked',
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

create function public.tenouttaten_internal_review(p_token_hash text,p_job uuid,p_expected timestamptz,p_decision text,p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c jsonb; j public.jobs; v_status public.job_status;
begin
  c:=public.tenouttaten_internal_assert(p_token_hash);
  if p_job is distinct from (c->>'job_id')::uuid then raise exception using errcode='42501',message='Only this session test job can be reviewed.'; end if;
  select * into j from public.jobs where id=p_job for update;
  if p_expected is null or j.updated_at is distinct from p_expected then raise exception using errcode='40001',message='The job changed. Refresh before reviewing.'; end if;
  if j.status<>'awaiting_qc' then raise exception 'Only an awaiting-QC submission can be reviewed.'; end if;
  if p_decision='approve' then v_status:='approved';
  elsif p_decision='corrections' then
    if nullif(trim(coalesce(p_note,'')),'') is null then raise exception 'Describe the internal test corrections.'; end if;
    v_status:='corrections_required';
  else raise exception 'Choose approve or corrections.'; end if;
  update public.tenouttaten_internal_sessions set review_notes=review_notes||jsonb_build_array(jsonb_build_object(
    'at',now(),'decision',p_decision,'note',left(trim(coalesce(p_note,'')),3000),'expected_updated_at',p_expected)) where id=(c->>'id')::uuid;
  update public.jobs set status=v_status, special_instructions=coalesce(special_instructions,'')||E'\n[Internal test review '||p_decision||'] '||left(trim(coalesce(p_note,'')),3000) where id=p_job;
  if v_status='corrections_required' then
    update public.job_sections set status='needs_attention',reopened_at=now() where job_id=p_job and mandatory;
  end if;
  return jsonb_build_object('ok',true,'job_id',p_job,'status',v_status,'updated_at',(select updated_at from public.jobs where id=p_job limit 1));
end;
$$;

-- Existing native RPCs and Analyzer submit call notify_admins. Discard only notifications belonging
-- to a positively mapped internal session job, including after revocation/expiry (no late fan-out).
-- No notification policy or production notification function is altered.
create function public.tenouttaten_internal_notification_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.tenouttaten_internal_sessions s join public.tenouttaten_internal_links l on l.id=s.link_id
    join public.jobs j on j.id=s.job_id where j.id=new.job_id and j.external_source='seed' and j.external_id=s.id::text
      and j.property_id=l.property_id and j.cleaner_id=l.cleaner_id) then return null; end if;
  return new;
end;
$$;
create trigger tenouttaten_internal_notification_guard before insert on public.notifications
for each row execute function public.tenouttaten_internal_notification_guard();

-- Native supply-run evidence is real, but it must not become a payable submitted purchase.
-- This narrowly scoped insert guard leaves every business supply run untouched.
create function public.tenouttaten_internal_purchase_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.tenouttaten_internal_sessions s join public.tenouttaten_internal_links l on l.id=s.link_id
    join public.jobs j on j.id=s.job_id where j.id=new.job_id and j.external_source='seed' and j.external_id=s.id::text
      and j.property_id=l.property_id and j.cleaner_id=l.cleaner_id and new.cleaner_id=l.cleaner_id) then
    new.status:='rejected';
  end if;
  return new;
end;
$$;
create trigger tenouttaten_internal_purchase_guard before insert on public.supply_runs
for each row execute function public.tenouttaten_internal_purchase_guard();

-- Helpers are service-only; preserve the existing ca_practice ACL rather than replacing it.
revoke all on function public.tenouttaten_internal_property_ok(uuid,uuid),
  public.tenouttaten_internal_mapped_job(uuid), public.tenouttaten_internal_assert(text),
  public.tenouttaten_internal_bootstrap(text,uuid,text,text), public.tenouttaten_internal_clock(text,text),
  public.tenouttaten_internal_claim(text,text,text), public.tenouttaten_internal_sms_result(text,uuid,text),
  public.tenouttaten_internal_reserve_upload(text,text,text,bigint,text,uuid),
  public.tenouttaten_internal_verify_upload(text,text,text),
  public.tenouttaten_internal_finish(text,boolean,text,text,text,boolean),
  public.tenouttaten_internal_review(text,uuid,timestamptz,text,text), public.tenouttaten_internal_notification_guard(),
  public.tenouttaten_internal_purchase_guard()
  from public,anon,authenticated;
grant execute on function public.tenouttaten_internal_property_ok(uuid,uuid),
  public.tenouttaten_internal_mapped_job(uuid), public.tenouttaten_internal_assert(text),
  public.tenouttaten_internal_bootstrap(text,uuid,text,text), public.tenouttaten_internal_clock(text,text),
  public.tenouttaten_internal_claim(text,text,text), public.tenouttaten_internal_sms_result(text,uuid,text),
  public.tenouttaten_internal_reserve_upload(text,text,text,bigint,text,uuid),
  public.tenouttaten_internal_verify_upload(text,text,text),
  public.tenouttaten_internal_finish(text,boolean,text,text,text,boolean),
  public.tenouttaten_internal_review(text,uuid,timestamptz,text,text) to service_role;
commit;
