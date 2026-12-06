-- 0087 (intelligence chat, Dec 5, 2026): TenOuttaTen cleaner Analyzer, database layer. Contract:
-- docs/specs/TENOUTTATEN_ANALYZER_CONTRACT.md. NOT APPLIED. Live only with Bryan's separate approval.
-- The feature switch app_settings.cleaner_analyzer is created OFF and stays off until Bryan turns it on.
--
-- One property record: properties.rs_property_id links a cleaning home to its RoyalSTR Home, set only by an admin
--   through rs_link_cleaning_home (who and when recorded). No home is guessed or created here.
-- One engine: the AI runs in the edge function cleaner-analyzer through supabase/functions/_shared/analyzer.ts.
-- One maintenance workflow: a submission writes the normal Analyzer records (rs_captures, an rs_observations
--   assessment on the linked home) and either a new issues row or evidence on an existing open issue.
-- Every ca_* function is callable by the service role only (the gateway), takes the cleaner id the gateway read
--   from the caller's session, and re-checks eligibility inside its own transaction. Cleaners have no table access.
-- Uploads go straight to storage with the cleaner's own session under cleaning/{job}/{cleaner}/{request}/...;
--   the storage policy below re-checks eligibility on every upload. No signed upload URLs.
--
-- Rollback (in this order): update public.app_settings set cleaner_analyzer = false;
--   drop policy if exists ca_cleaner_upload on storage.objects;
--   drop function public.ca_upload_allowed(text), public.ca_eligible(uuid, uuid), public.ca_readable(uuid, uuid),
--     public.ca_practice(uuid), public.ca_receipt(uuid), public.ca_context(uuid, uuid), public.ca_open_issues(uuid, uuid),
--     public.ca_start(uuid, uuid, uuid), public.ca_add_media(uuid, uuid, uuid, text, text, timestamptz),
--     public.ca_remove_media(uuid, uuid, uuid), public.ca_analysis_begin(uuid, uuid, uuid, text, text, uuid),
--     public.ca_analysis_finish(uuid, uuid, int, jsonb, jsonb, text, int), public.ca_analysis_failed(uuid, uuid, int),
--     public.ca_status(uuid, uuid), public.ca_receipts(uuid, uuid), public.ca_submit(uuid, uuid, jsonb, uuid),
--     public.ca_discard(uuid, uuid), public.ca_cleanup_list(), public.ca_cleanup_done(text[]),
--     public.rs_link_cleaning_home(uuid, uuid), public.rs_map_section_room(uuid, uuid, uuid, boolean),
--     public.ca_section_rooms(uuid, uuid), public.ca_resolve_room(uuid, uuid, uuid, text);
--   drop table public.issue_evidence, public.cleaner_analyzer_media, public.cleaner_analyzer_requests, public.cleaning_section_rooms;
--   alter table public.app_settings drop column cleaner_analyzer, drop column ca_max_per_job, drop column ca_max_per_day;
--   alter table public.properties drop column rs_property_id, drop column rs_link_verified_by, drop column rs_link_verified_at;
--   Submitted assessments, captures and issues are normal records and are kept.

-- ---------- settings ----------
alter table public.app_settings
  add column if not exists cleaner_analyzer boolean not null default false,
  add column if not exists ca_max_per_job int not null default 5,
  add column if not exists ca_max_per_day int not null default 15;

-- ---------- one property record ----------
alter table public.properties
  add column if not exists rs_property_id uuid unique references public.rs_properties(id) on delete set null,
  add column if not exists rs_link_verified_by uuid references public.profiles(id),
  add column if not exists rs_link_verified_at timestamptz;

create or replace function public.rs_link_cleaning_home(p_property uuid, p_home uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  if not exists (select 1 from public.properties where id = p_property) then raise exception 'Cleaning home not found.'; end if;
  if p_home is not null and not exists (select 1 from public.rs_properties where id = p_home) then raise exception 'RoyalSTR Home not found.'; end if;
  update public.properties
     set rs_property_id = p_home,
         rs_link_verified_by = case when p_home is null then null else auth.uid() end,
         rs_link_verified_at = case when p_home is null then null else now() end
   where id = p_property;
end $$;
revoke all on function public.rs_link_cleaning_home(uuid, uuid) from public, anon;
grant execute on function public.rs_link_cleaning_home(uuid, uuid) to authenticated;

-- ---------- one set of physical rooms: checklist sections point at them ----------
-- A cleaning checklist section (template_sections, copied into job_sections on every clean) is a step, not a room:
-- some cover no room (Arrival, Final inspection), some cover several (Bathrooms). Physical rooms live only in rs_rooms
-- of the linked RoyalSTR Home. Management verifies which rooms each section covers; nothing is copied or guessed.
create table if not exists public.cleaning_section_rooms (
  property_id uuid not null references public.properties(id) on delete cascade,
  template_section_id uuid not null references public.template_sections(id) on delete cascade,
  rs_room_id uuid not null references public.rs_rooms(id) on delete cascade,
  verified_by uuid references public.profiles(id),
  verified_at timestamptz not null default now(),
  primary key (property_id, template_section_id, rs_room_id)
);
alter table public.cleaning_section_rooms enable row level security;
revoke all on public.cleaning_section_rooms from anon, authenticated;
grant select on public.cleaning_section_rooms to authenticated;
create policy cleaning_section_rooms_admin_read on public.cleaning_section_rooms for select to authenticated using (public.is_admin());

-- Admin only: say that a checklist section of this cleaning home covers a room of its linked RoyalSTR Home (p_on true),
-- or no longer does (false).
create or replace function public.rs_map_section_room(p_property uuid, p_section uuid, p_room uuid, p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  if not p_on then
    delete from public.cleaning_section_rooms where property_id = p_property and template_section_id = p_section and rs_room_id = p_room;
    return;
  end if;
  if not exists (select 1 from public.properties p join public.rs_rooms r on r.property_id = p.rs_property_id where p.id = p_property and r.id = p_room) then
    raise exception 'That room is not in the RoyalSTR Home linked to this cleaning home.';
  end if;
  if not exists (select 1 from public.template_sections ts join public.templates t on t.id = ts.template_id
                 where ts.id = p_section and (t.property_id = p_property or t.id = (select default_template_id from public.properties where id = p_property))) then
    raise exception 'That checklist section is not used by this cleaning home.';
  end if;
  insert into public.cleaning_section_rooms (property_id, template_section_id, rs_room_id, verified_by)
  values (p_property, p_section, p_room, auth.uid()) on conflict do nothing;
end $$;
revoke all on function public.rs_map_section_room(uuid, uuid, uuid, boolean) from public, anon;
grant execute on function public.rs_map_section_room(uuid, uuid, uuid, boolean) to authenticated;

-- ---------- requests (durable drafts and receipts) ----------
create table if not exists public.cleaner_analyzer_requests (
  id uuid primary key,                          -- request_id, made on the phone
  job_id uuid not null references public.jobs(id) on delete cascade,
  cleaner_id uuid not null references public.profiles(id),
  property_id uuid not null references public.properties(id),
  home_id uuid not null references public.rs_properties(id),
  state text not null default 'open' check (state in ('open', 'analyzing', 'analyzed', 'submitted', 'discarded', 'revoked', 'failed')),
  job_section_id uuid references public.job_sections(id) on delete set null,   -- the checklist section the cleaner was in
  room_id uuid references public.rs_rooms(id) on delete set null,
  room_label text check (length(room_label) <= 80),
  note text check (length(note) <= 3000),
  media_version int not null default 0,         -- bumps on every evidence change
  analyzed_version int,                         -- media_version the current analysis was made from
  analysis jsonb,                               -- full engine output (management fields), never returned to cleaners
  cleaner_view jsonb,                           -- the cleaner safe part, returned to cleaners
  analysis_model text,
  previous_analyses jsonb not null default '[]', -- analyses invalidated by an evidence change, kept for the record
  analysis_attempts int not null default 0,
  analyzing_started_at timestamptz,
  analyzed_at timestamptz,
  observation_id uuid references public.rs_observations(id) on delete set null,
  issue_id uuid references public.issues(id) on delete set null,
  attached_to_existing boolean not null default false,
  final jsonb,                                  -- the cleaner's reviewed title, description, category, urgency, room
  revoked_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  submitted_at timestamptz
);
create index if not exists cleaner_analyzer_requests_job_idx on public.cleaner_analyzer_requests (job_id, cleaner_id);
create index if not exists cleaner_analyzer_requests_day_idx on public.cleaner_analyzer_requests (cleaner_id, analyzed_at);
alter table public.cleaner_analyzer_requests enable row level security;
revoke all on public.cleaner_analyzer_requests from anon, authenticated;
grant select on public.cleaner_analyzer_requests to authenticated;  -- rows only through the admin policy below
create policy cleaner_analyzer_requests_admin_read on public.cleaner_analyzer_requests for select to authenticated using (public.is_admin());

create table if not exists public.cleaner_analyzer_media (
  capture_id uuid primary key,                  -- made on the phone; becomes the rs_captures id on submit
  request_id uuid not null references public.cleaner_analyzer_requests(id) on delete cascade,
  kind text not null check (kind in ('photo', 'video', 'voice')),
  storage_path text not null unique,
  content_type text not null,
  size_bytes bigint not null,
  device_time timestamptz,
  created_at timestamptz not null default now()
);
alter table public.cleaner_analyzer_media enable row level security;
revoke all on public.cleaner_analyzer_media from anon, authenticated;
grant select on public.cleaner_analyzer_media to authenticated;  -- rows only through the admin policy below
create policy cleaner_analyzer_media_admin_read on public.cleaner_analyzer_media for select to authenticated using (public.is_admin());

-- One assessment belongs to one issue; an issue can collect several assessments (more evidence later).
create table if not exists public.issue_evidence (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references public.issues(id) on delete cascade,
  observation_id uuid not null unique references public.rs_observations(id) on delete cascade,
  added_by uuid references public.profiles(id),
  added_at timestamptz not null default now()
);
alter table public.issue_evidence enable row level security;
revoke all on public.issue_evidence from anon, authenticated;
grant select on public.issue_evidence to authenticated;  -- rows only through the admin policy below
create policy issue_evidence_admin_read on public.issue_evidence for select to authenticated using (public.is_admin());

-- ---------- rules ----------
-- Practice: the practice account (is_test) or a seeded practice job. Never properties.is_demo (Currie is flagged
-- is_demo but is a real rental).
create or replace function public.ca_practice(p_job uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.jobs j join public.profiles p on p.id = j.cleaner_id
                 where j.id = p_job and (p.is_test or j.external_source = 'seed'));
$$;

-- The rooms a job section covers (verified mapping), or null when the section is not on this job.
create or replace function public.ca_section_rooms(p_job uuid, p_section uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when js.id is null then null else coalesce((
    select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'floor', r.floor) order by r.sort, r.name)
    from public.cleaning_section_rooms m join public.rs_rooms r on r.id = m.rs_room_id
    join public.jobs j on j.id = js.job_id join public.properties p on p.id = j.property_id
    where m.property_id = j.property_id and m.template_section_id = js.source_section_id and r.property_id = p.rs_property_id), '[]'::jsonb) end
  from (select 1) x left join public.job_sections js on js.id = p_section and js.job_id = p_job;
$$;

-- Works out the room from what the cleaner gave. Returns {room_id, room_label, section_title} or {error}.
-- Section with one room: that room. Section with several: room_id must be one of them, or none yet (label = section).
-- Section with no room (Arrival, Final inspection): no room, label = section title. No section: room_id of the home,
-- or typed words.
create or replace function public.ca_resolve_room(p_request uuid, p_section uuid, p_room uuid, p_label text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r public.cleaner_analyzer_requests; v_rooms jsonb; v_title text;
begin
  select * into r from public.cleaner_analyzer_requests where id = p_request;
  if p_section is not null then
    v_rooms := public.ca_section_rooms(r.job_id, p_section);
    if v_rooms is null then return jsonb_build_object('error', 'INVALID_REQUEST'); end if;
    select title into v_title from public.job_sections where id = p_section;
    if p_room is not null then
      if not exists (select 1 from jsonb_array_elements(v_rooms) e where (e->>'id')::uuid = p_room) then return jsonb_build_object('error', 'INVALID_REQUEST'); end if;
      return jsonb_build_object('room_id', p_room, 'room_label', null, 'section_title', v_title);
    end if;
    if jsonb_array_length(v_rooms) = 1 then return jsonb_build_object('room_id', v_rooms->0->>'id', 'room_label', null, 'section_title', v_title); end if;
    return jsonb_build_object('room_id', null, 'room_label', left(v_title, 80), 'section_title', v_title);
  end if;
  if p_room is not null then
    if not exists (select 1 from public.rs_rooms where id = p_room and property_id = r.home_id) then return jsonb_build_object('error', 'INVALID_REQUEST'); end if;
    return jsonb_build_object('room_id', p_room, 'room_label', null, 'section_title', null);
  end if;
  return jsonb_build_object('room_id', null, 'room_label', nullif(left(trim(coalesce(p_label, '')), 80), ''), 'section_title', null);
end $$;

-- Read only access to one's own requests (same rule as is_assigned, for a given cleaner).
create or replace function public.ca_readable(p_job uuid, p_cleaner uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.jobs j join public.profiles p on p.id = j.cleaner_id
                 where j.id = p_job and j.cleaner_id = p_cleaner and j.status <> 'cancelled' and p.active);
$$;

-- Write access: 'ok' or an error code. Same rule as job_editable_by_me (in_progress or corrections_required),
-- evaluated for the given cleaner, plus practice, the verified home link and the feature switch.
create or replace function public.ca_eligible(p_job uuid, p_cleaner uuid)
returns text language plpgsql stable security definer set search_path = '' as $$
declare v_role public.user_role; v_active boolean; j public.jobs; v_home uuid;
begin
  if not coalesce((select cleaner_analyzer from public.app_settings limit 1), false) then return 'ANALYZER_OFF'; end if;
  select role, active into v_role, v_active from public.profiles where id = p_cleaner;
  if v_role is distinct from 'cleaner' or not coalesce(v_active, false) then return 'NOT_A_CLEANER'; end if;
  select * into j from public.jobs where id = p_job;
  if j.id is null or j.cleaner_id is distinct from p_cleaner or j.status = 'cancelled' then return 'NOT_YOUR_JOB'; end if;
  if public.ca_practice(p_job) then return 'PRACTICE_ONLY'; end if;
  if j.status not in ('in_progress', 'corrections_required') then return 'JOB_NOT_ACTIVE'; end if;
  select rs_property_id into v_home from public.properties where id = j.property_id;
  if v_home is null then return 'HOME_NOT_LINKED'; end if;
  return 'ok';
end $$;

-- Storage: may the signed in cleaner upload this object? Path: cleaning/{job}/{cleaner}/{request}/{capture}.{ext}
create or replace function public.ca_upload_allowed(p_name text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare parts text[] := string_to_array(p_name, '/'); v_job uuid; v_req uuid; n int;
begin
  if array_length(parts, 1) <> 5 or parts[1] <> 'cleaning' then return false; end if;
  if parts[3] is distinct from auth.uid()::text then return false; end if;
  if parts[5] !~* '^[0-9a-f-]{36}\.(jpg|jpeg|png|webp|mp4|mov|webm|m4a)$' then return false; end if;
  begin v_job := parts[2]::uuid; v_req := parts[4]::uuid; exception when others then return false; end;
  if public.ca_eligible(v_job, auth.uid()) <> 'ok' then return false; end if;
  if not exists (select 1 from public.cleaner_analyzer_requests r where r.id = v_req and r.job_id = v_job
                 and r.cleaner_id = auth.uid() and r.state in ('open', 'analyzed')) then return false; end if;
  -- Count limit before the file is accepted: 6 photos or videos and 1 voice, so at most 7 files per request.
  select count(*) into n from storage.objects where bucket_id = 'rs-media' and name like 'cleaning/' || parts[2] || '/' || parts[3] || '/' || parts[4] || '/%';
  return n < 7;
end $$;

drop policy if exists ca_cleaner_upload on storage.objects;
create policy ca_cleaner_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'rs-media' and name like 'cleaning/%' and public.ca_upload_allowed(name));

-- ---------- receipts ----------
create or replace function public.ca_receipt(p_request uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'request_id', r.id, 'job_id', r.job_id, 'state', r.state,
    'media', coalesce((select jsonb_agg(jsonb_build_object('capture_id', m.capture_id, 'kind', m.kind) order by m.created_at) from public.cleaner_analyzer_media m where m.request_id = r.id), '[]'::jsonb),
    'analysis_current', r.state = 'analyzed' and r.analyzed_version = r.media_version,
    'analysis_attempts', r.analysis_attempts, 'assessment_id', r.observation_id, 'issue_id', r.issue_id,
    'attached_to_existing', r.attached_to_existing, 'created_at', r.created_at, 'updated_at', r.updated_at, 'submitted_at', r.submitted_at)
  from public.cleaner_analyzer_requests r where r.id = p_request;
$$;

-- ---------- actions (service role only) ----------
create or replace function public.ca_context(p_job uuid, p_cleaner uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v text := public.ca_eligible(p_job, p_cleaner); j public.jobs; h public.rs_properties; s public.app_settings;
begin
  if v = 'PRACTICE_ONLY' then return jsonb_build_object('practice', true); end if;
  if v <> 'ok' then return jsonb_build_object('error', v); end if;
  select * into j from public.jobs where id = p_job;
  select rp.* into h from public.properties p join public.rs_properties rp on rp.id = p.rs_property_id where p.id = j.property_id;
  select * into s from public.app_settings limit 1;
  return jsonb_build_object(
    'practice', false,
    'home', jsonb_build_object('name', h.name, 'locked', true),
    'job', jsonb_build_object('id', j.id, 'date', (j.scheduled_start at time zone 'America/Edmonton')::date, 'status', j.status),
    'rooms', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'floor', r.floor) order by r.sort, r.name) from public.rs_rooms r where r.property_id = h.id), '[]'::jsonb),
    'sections', coalesce((select jsonb_agg(jsonb_build_object('job_section_id', js.id, 'title', js.title, 'rooms', public.ca_section_rooms(p_job, js.id)) order by js.position) from public.job_sections js where js.job_id = p_job), '[]'::jsonb),
    'limits', jsonb_build_object('max_media', 6, 'max_voice', 1, 'max_mb', jsonb_build_object('photo', 15, 'video', 50, 'voice', 10),
      'left_this_job', greatest(0, s.ca_max_per_job - (select count(*) from public.cleaner_analyzer_requests where job_id = p_job and cleaner_id = p_cleaner and state = 'submitted')),
      'left_today', greatest(0, s.ca_max_per_day - (select coalesce(sum(analysis_attempts), 0) from public.cleaner_analyzer_requests where cleaner_id = p_cleaner and created_at > now() - interval '24 hours'))));
end $$;

create or replace function public.ca_open_issues(p_job uuid, p_cleaner uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v text := public.ca_eligible(p_job, p_cleaner);
begin
  if v <> 'ok' then return jsonb_build_object('error', v); end if;
  return jsonb_build_object('issues', coalesce((
    select jsonb_agg(jsonb_build_object('issue_id', i.id, 'job_section_id', i.job_section_id, 'room', coalesce(i.section_label, rr.room_label), 'category', i.category, 'urgency', i.urgency,
      'title', left(coalesce(i.notes, replace(i.category::text, '_', ' ')), 120), 'created_at', i.created_at,
      'from', case when rr.id is not null then 'analyzer' else 'report' end) order by i.created_at desc)
    from public.issues i
    left join public.cleaner_analyzer_requests rr on rr.issue_id = i.id and not rr.attached_to_existing
    where i.job_id = p_job and i.status in ('open', 'in_progress')), '[]'::jsonb));
end $$;

create or replace function public.ca_start(p_request uuid, p_job uuid, p_cleaner uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v text; r public.cleaner_analyzer_requests; j public.jobs; v_home uuid;
begin
  select * into r from public.cleaner_analyzer_requests where id = p_request;
  if r.id is not null then
    if r.cleaner_id <> p_cleaner or r.job_id <> p_job then return jsonb_build_object('error', 'REQUEST_NOT_FOUND'); end if;
    return jsonb_build_object('receipt', public.ca_receipt(p_request));
  end if;
  v := public.ca_eligible(p_job, p_cleaner);
  if v <> 'ok' then return jsonb_build_object('error', v); end if;
  -- At most 3 unfinished drafts per cleaner per clean, so abandoned drafts cannot pile up staged files.
  if (select count(*) from public.cleaner_analyzer_requests where job_id = p_job and cleaner_id = p_cleaner
      and state in ('open', 'analyzing', 'analyzed', 'failed')) >= 3 then
    return jsonb_build_object('error', 'LIMIT_REACHED');
  end if;
  select * into j from public.jobs where id = p_job;
  select rs_property_id into v_home from public.properties where id = j.property_id;
  insert into public.cleaner_analyzer_requests (id, job_id, cleaner_id, property_id, home_id)
  values (p_request, p_job, p_cleaner, j.property_id, v_home) on conflict (id) do nothing;
  return jsonb_build_object('receipt', public.ca_receipt(p_request));
end $$;

-- Internal: the request for a cleaner, locked, with eligibility re-checked. Returns an error code or 'ok'.
create or replace function public.ca_lock(p_request uuid, p_cleaner uuid, p_states text[], out r public.cleaner_analyzer_requests, out code text)
language plpgsql security definer set search_path = '' as $$
begin
  select * into r from public.cleaner_analyzer_requests where id = p_request for update;
  if r.id is null or r.cleaner_id <> p_cleaner then code := 'REQUEST_NOT_FOUND'; return; end if;
  code := public.ca_eligible(r.job_id, p_cleaner);
  if code <> 'ok' then return; end if;
  if not (r.state = any (p_states)) then code := 'WRONG_STATE'; end if;
end $$;

-- An evidence change invalidates the current analysis: it is kept in previous_analyses and the request reopens.
create or replace function public.ca_invalidate(p_request uuid)
returns void language sql security definer set search_path = '' as $$
  update public.cleaner_analyzer_requests
     set previous_analyses = case when analysis is null then previous_analyses
                                  else previous_analyses || jsonb_build_array(jsonb_build_object('analysis', analysis, 'model', analysis_model, 'analyzed_at', analyzed_at, 'media_version', analyzed_version)) end,
         analysis = null, cleaner_view = null, analyzed_version = null, analyzed_at = null,
         state = case when state = 'analyzed' then 'open' else state end,
         media_version = media_version + 1, updated_at = now()
   where id = p_request;
$$;

-- Registers an uploaded file after checking it really is in storage at the expected path, with an accepted type and size.
create or replace function public.ca_add_media(p_request uuid, p_cleaner uuid, p_capture uuid, p_kind text, p_ext text, p_device_time timestamptz)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare l record; o storage.objects; v_path text; v_size bigint; v_type text; n_vis int; n_voice int;
begin
  select * into l from public.ca_lock(p_request, p_cleaner, array['open', 'analyzed']);
  if l.code <> 'ok' then return jsonb_build_object('error', l.code, 'receipt', public.ca_receipt(p_request)); end if;
  if exists (select 1 from public.cleaner_analyzer_media where capture_id = p_capture) then
    if exists (select 1 from public.cleaner_analyzer_media where capture_id = p_capture and request_id = p_request) then
      return jsonb_build_object('receipt', public.ca_receipt(p_request));
    end if;
    return jsonb_build_object('error', 'INVALID_REQUEST');
  end if;
  if p_kind not in ('photo', 'video', 'voice') or lower(p_ext) !~ '^(jpg|jpeg|png|webp|mp4|mov|webm|m4a)$' then return jsonb_build_object('error', 'MEDIA_TYPE'); end if;
  v_path := 'cleaning/' || (l.r).job_id || '/' || p_cleaner || '/' || p_request || '/' || p_capture || '.' || lower(p_ext);
  select * into o from storage.objects where bucket_id = 'rs-media' and name = v_path;
  if o.id is null then return jsonb_build_object('error', 'MEDIA_NOT_READY'); end if;
  v_size := coalesce((o.metadata->>'size')::bigint, 0);
  v_type := lower(coalesce(o.metadata->>'mimetype', ''));
  if not ((p_kind = 'photo' and v_type in ('image/jpeg', 'image/png', 'image/webp'))
       or (p_kind = 'video' and v_type in ('video/mp4', 'video/quicktime'))
       or (p_kind = 'voice' and v_type in ('audio/webm', 'audio/mp4', 'audio/m4a', 'audio/x-m4a', 'video/webm'))) then
    return jsonb_build_object('error', 'MEDIA_TYPE', 'delete', v_path);
  end if;
  if v_size <= 0 or v_size > (case p_kind when 'photo' then 15 when 'video' then 50 else 10 end) * 1048576 then
    return jsonb_build_object('error', 'MEDIA_TOO_LARGE', 'delete', v_path);
  end if;
  select count(*) filter (where kind in ('photo', 'video')), count(*) filter (where kind = 'voice') into n_vis, n_voice
    from public.cleaner_analyzer_media where request_id = p_request;
  if (p_kind = 'voice' and n_voice >= 1) or (p_kind <> 'voice' and n_vis >= 6) then return jsonb_build_object('error', 'MEDIA_TOO_LARGE', 'delete', v_path); end if;
  insert into public.cleaner_analyzer_media (capture_id, request_id, kind, storage_path, content_type, size_bytes, device_time)
  values (p_capture, p_request, p_kind, v_path, v_type, v_size, least(p_device_time, now()));
  perform public.ca_invalidate(p_request);
  return jsonb_build_object('receipt', public.ca_receipt(p_request));
end $$;

-- Unregisters a file. Returns the path so the gateway deletes it from storage.
create or replace function public.ca_remove_media(p_request uuid, p_cleaner uuid, p_capture uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare l record; v_path text;
begin
  select * into l from public.ca_lock(p_request, p_cleaner, array['open', 'analyzed']);
  if l.code <> 'ok' then return jsonb_build_object('error', l.code, 'receipt', public.ca_receipt(p_request)); end if;
  delete from public.cleaner_analyzer_media where capture_id = p_capture and request_id = p_request returning storage_path into v_path;
  if v_path is not null then perform public.ca_invalidate(p_request); end if;
  return jsonb_build_object('receipt', public.ca_receipt(p_request), 'delete', v_path);
end $$;

-- Starts an analysis. Returns what the engine needs (file paths, home and room), or an error.
create or replace function public.ca_analysis_begin(p_request uuid, p_cleaner uuid, p_room uuid, p_room_label text, p_note text, p_section uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare l record; r public.cleaner_analyzer_requests; s public.app_settings; n_day int; v_home public.rs_properties; v_room public.rs_rooms; v_res jsonb;
begin
  select * into l from public.ca_lock(p_request, p_cleaner, array['open', 'analyzed', 'analyzing']);
  if l.code <> 'ok' then return jsonb_build_object('error', l.code, 'receipt', public.ca_receipt(p_request)); end if;
  r := l.r;
  if r.state = 'analyzing' and r.analyzing_started_at > now() - interval '3 minutes' then
    return jsonb_build_object('error', 'IN_PROGRESS', 'retry_after_seconds', greatest(5, 180 - extract(epoch from now() - r.analyzing_started_at)::int), 'receipt', public.ca_receipt(p_request));
  end if;
  select * into s from public.app_settings limit 1;
  select coalesce(sum(analysis_attempts), 0) into n_day from public.cleaner_analyzer_requests where cleaner_id = p_cleaner and created_at > now() - interval '24 hours';
  if r.analysis_attempts >= 2 then
    -- No third analysis. A draft whose last analysis went out of date (files changed) would otherwise be stuck:
    -- it becomes failed, so the cleaner can still send their own description with the files.
    if r.state = 'open' then
      update public.cleaner_analyzer_requests set state = 'failed', updated_at = now() where id = p_request;
    end if;
    return jsonb_build_object('error', 'LIMIT_REACHED', 'receipt', public.ca_receipt(p_request));
  end if;
  if n_day >= s.ca_max_per_day then return jsonb_build_object('error', 'LIMIT_REACHED', 'receipt', public.ca_receipt(p_request)); end if;
  if not exists (select 1 from public.cleaner_analyzer_media where request_id = p_request and kind in ('photo', 'video')) then
    return jsonb_build_object('error', 'MEDIA_NOT_READY', 'receipt', public.ca_receipt(p_request));
  end if;
  v_res := public.ca_resolve_room(p_request, p_section, p_room, p_room_label);
  if v_res ? 'error' then return jsonb_build_object('error', v_res->>'error'); end if;
  select * into v_home from public.rs_properties where id = r.home_id;
  select * into v_room from public.rs_rooms where id = (v_res->>'room_id')::uuid;
  update public.cleaner_analyzer_requests
     set state = 'analyzing', analyzing_started_at = now(), analysis_attempts = analysis_attempts + 1,
         job_section_id = p_section, room_id = (v_res->>'room_id')::uuid, room_label = v_res->>'room_label',
         note = nullif(left(trim(p_note), 3000), ''), updated_at = now()
   where id = p_request;
  return jsonb_build_object(
    'media_version', r.media_version, 'attempt', r.analysis_attempts + 1,
    'home', jsonb_build_object('name', v_home.name, 'purpose', v_home.purpose),
    'room', case when v_room.id is not null then jsonb_build_object('name', v_room.name, 'floor', v_room.floor)
                 when v_res->>'room_label' is not null then jsonb_build_object('name', v_res->>'room_label', 'floor', 'unknown') end,
    'note', nullif(left(trim(p_note), 3000), ''),
    'media', (select jsonb_agg(jsonb_build_object('capture_id', capture_id, 'kind', kind, 'path', storage_path, 'content_type', content_type, 'size', size_bytes) order by created_at) from public.cleaner_analyzer_media where request_id = p_request));
end $$;

-- Saves an analysis only if the cleaner is still authorized and the evidence did not change while it ran.
create or replace function public.ca_analysis_finish(p_request uuid, p_cleaner uuid, p_media_version int, p_analysis jsonb, p_view jsonb, p_model text, p_attempt int default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.cleaner_analyzer_requests; v text;
begin
  select * into r from public.cleaner_analyzer_requests where id = p_request for update;
  if r.id is null or r.cleaner_id <> p_cleaner then return jsonb_build_object('error', 'REQUEST_NOT_FOUND'); end if;
  -- A result from an earlier attempt that was treated as stalled is never saved over the newer attempt.
  if p_attempt is not null and p_attempt <> r.analysis_attempts then
    return jsonb_build_object('error', 'STALE', 'receipt', public.ca_receipt(p_request));
  end if;
  v := public.ca_eligible(r.job_id, p_cleaner);
  if v <> 'ok' then
    update public.cleaner_analyzer_requests set state = 'revoked', revoked_reason = v, updated_at = now() where id = p_request and state <> 'submitted';
    return jsonb_build_object('error', case when v in ('NOT_YOUR_JOB', 'NOT_A_CLEANER') then v else 'JOB_NOT_ACTIVE' end, 'receipt', public.ca_receipt(p_request));
  end if;
  if r.state <> 'analyzing' or r.media_version <> p_media_version then
    update public.cleaner_analyzer_requests
       set state = case when state = 'analyzing' then 'open' else state end,
           analysis_attempts = case when state = 'analyzing' then greatest(0, analysis_attempts - 1) else analysis_attempts end,
           analyzing_started_at = null, updated_at = now()
     where id = p_request;
    return jsonb_build_object('error', 'MEDIA_CHANGED', 'receipt', public.ca_receipt(p_request));
  end if;
  update public.cleaner_analyzer_requests
     set state = 'analyzed', analysis = p_analysis, cleaner_view = p_view, analysis_model = p_model,
         analyzed_version = p_media_version, analyzed_at = now(), analyzing_started_at = null, updated_at = now()
   where id = p_request;
  return jsonb_build_object('receipt', public.ca_receipt(p_request));
end $$;

create or replace function public.ca_analysis_failed(p_request uuid, p_cleaner uuid, p_attempt int default null)
returns jsonb language sql security definer set search_path = '' as $$
  update public.cleaner_analyzer_requests
     set state = case when analysis_attempts >= 2 then 'failed' else 'open' end, analyzing_started_at = null, updated_at = now()
   where id = p_request and cleaner_id = p_cleaner and state = 'analyzing' and (p_attempt is null or p_attempt = analysis_attempts);
  select jsonb_build_object('receipt', public.ca_receipt(p_request));
$$;

create or replace function public.ca_status(p_request uuid, p_cleaner uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.cleaner_analyzer_requests;
begin
  select * into r from public.cleaner_analyzer_requests where id = p_request;
  if r.id is null or r.cleaner_id <> p_cleaner or not public.ca_readable(r.job_id, p_cleaner) then return jsonb_build_object('error', 'REQUEST_NOT_FOUND'); end if;
  return jsonb_build_object('receipt', public.ca_receipt(p_request), 'analysis', case when r.state in ('analyzed', 'submitted') then r.cleaner_view end, 'final', r.final,
    'draft', jsonb_build_object('job_section_id', r.job_section_id, 'room_id', r.room_id, 'room_label', r.room_label, 'note', r.note));
end $$;

create or replace function public.ca_receipts(p_job uuid, p_cleaner uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.ca_readable(p_job, p_cleaner) then return jsonb_build_object('error', 'NOT_YOUR_JOB'); end if;
  return jsonb_build_object('receipts', coalesce((select jsonb_agg(public.ca_receipt(id) order by created_at) from public.cleaner_analyzer_requests where job_id = p_job and cleaner_id = p_cleaner), '[]'::jsonb));
end $$;

-- Submits the reviewed finding to management. One transaction, idempotent on the request id.
-- p_final: {title, description, category, urgency, cleaner_disagrees, cleaner_note}
create or replace function public.ca_submit(p_request uuid, p_cleaner uuid, p_final jsonb, p_attach_issue uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare l record; r public.cleaner_analyzer_requests; s public.app_settings; n_job int; v_obs uuid; v_issue uuid; m record; i public.issues; v_res jsonb; v_section_title text;
  v_title text; v_desc text; v_cat public.issue_category; v_urg public.issue_urgency; v_first uuid; v_home_name text; v_name text; v_room text;
begin
  select * into r from public.cleaner_analyzer_requests where id = p_request for update;
  if r.id is not null and r.cleaner_id = p_cleaner and r.state = 'submitted' then
    return jsonb_build_object('receipt', public.ca_receipt(p_request));   -- repeat: same receipt, nothing new
  end if;
  select * into l from public.ca_lock(p_request, p_cleaner, array['analyzed', 'failed']);
  if l.code <> 'ok' then return jsonb_build_object('error', l.code, 'receipt', public.ca_receipt(p_request)); end if;
  r := l.r;
  if r.state = 'analyzed' and (r.analyzed_version is distinct from r.media_version or r.analysis is null) then return jsonb_build_object('error', 'WRONG_STATE', 'receipt', public.ca_receipt(p_request)); end if;
  select * into s from public.app_settings limit 1;
  select count(*) into n_job from public.cleaner_analyzer_requests where job_id = r.job_id and cleaner_id = p_cleaner and state = 'submitted';
  if n_job >= s.ca_max_per_job then return jsonb_build_object('error', 'LIMIT_REACHED', 'receipt', public.ca_receipt(p_request)); end if;

  v_title := nullif(left(trim(coalesce(p_final->>'title', r.analysis->>'condition', '')), 120), '');
  v_desc := nullif(left(trim(coalesce(p_final->>'description', '')), 3000), '');
  if r.state = 'failed' and v_desc is null then return jsonb_build_object('error', 'INVALID_REQUEST'); end if;  -- no analysis: the cleaner's own words are required
  -- Section or room corrected on the review screen (same rules as analyze).
  if coalesce(nullif(p_final->>'job_section_id', ''), nullif(p_final->>'room_id', ''), nullif(trim(p_final->>'room_label'), '')) is not null then
    begin
      v_res := public.ca_resolve_room(p_request, coalesce(nullif(p_final->>'job_section_id', '')::uuid, r.job_section_id),
                                      nullif(p_final->>'room_id', '')::uuid, p_final->>'room_label');
    exception when invalid_text_representation then return jsonb_build_object('error', 'INVALID_REQUEST');
    end;
    if v_res ? 'error' then return jsonb_build_object('error', v_res->>'error'); end if;
    r.job_section_id := coalesce(nullif(p_final->>'job_section_id', '')::uuid, r.job_section_id);
    r.room_id := (v_res->>'room_id')::uuid; r.room_label := v_res->>'room_label';
  end if;
  if v_title is null then return jsonb_build_object('error', 'INVALID_REQUEST'); end if;
  begin
    v_cat := coalesce(p_final->>'category', 'maintenance')::public.issue_category;
    v_urg := coalesce(p_final->>'urgency', case r.analysis->>'urgency' when 'low' then 'low' when 'high' then 'before_next_guest' when 'immediate' then 'critical' else 'needs_attention' end)::public.issue_urgency;
  exception when others then return jsonb_build_object('error', 'INVALID_REQUEST');
  end;
  if v_cat not in ('maintenance', 'appliance', 'safety', 'broken_damaged') then return jsonb_build_object('error', 'INVALID_REQUEST'); end if;
  if p_attach_issue is not null then
    select * into i from public.issues where id = p_attach_issue;
    if i.id is null or i.job_id is distinct from r.job_id or i.status not in ('open', 'in_progress') then return jsonb_build_object('error', 'ISSUE_NOT_OPEN'); end if;
  end if;

  -- 1. Original evidence becomes Analyzer captures of the linked RoyalSTR Home (no walkthrough).
  for m in select * from public.cleaner_analyzer_media where request_id = p_request order by created_at loop
    insert into public.rs_captures (id, property_id, walkthrough_id, room_id, kind, storage_path, content_type, device_time, created_by)
    values (m.capture_id, r.home_id, null, r.room_id, m.kind, m.storage_path, m.content_type, m.device_time, p_cleaner)
    on conflict (id) do nothing;
    if v_first is null and m.kind in ('photo', 'video') then v_first := m.capture_id; end if;
  end loop;

  -- 2. The Analyzer assessment on that home and room (only when the engine produced one; a failed request goes to
  --    management as the cleaner's own report with its files). The engine output is kept as it was; the cleaner's review is
  --    stored beside it in data.cleaner_report and never overwrites an engine field.
  if r.analysis is not null then
  insert into public.rs_observations (property_id, capture_id, room_id, kind, subject, text, data, model, created_by)
  values (r.home_id, v_first, r.room_id, 'assessment', left(coalesce(r.analysis->>'component', ''), 80),
          left(coalesce(r.analysis->>'condition', v_title) || ': ' || coalesce(r.analysis->>'visible_condition', ''), 2000),
          r.analysis || jsonb_build_object(
            'source', jsonb_build_object('app', 'tenouttaten', 'job_id', r.job_id, 'cleaner_id', p_cleaner, 'request_id', r.id,
              'room_label', r.room_label, 'note', r.note, 'analyzed_at', r.analyzed_at, 'submitted_at', now(), 'model', r.analysis_model),
            'cleaner_report', jsonb_build_object('title', v_title, 'description', v_desc, 'category', v_cat, 'urgency', v_urg,
              'disagrees', coalesce((p_final->>'cleaner_disagrees')::boolean, false), 'note', nullif(left(trim(coalesce(p_final->>'cleaner_note', '')), 1000), ''))),
          r.analysis_model, p_cleaner)
  returning id into v_obs;
  end if;

  -- 3. One maintenance workflow: a new issue filed the way report_issue files it (job section and its title), or
  --    evidence on the chosen open issue.
  select coalesce(rr.name, r.room_label) into v_room from (select 1) x left join public.rs_rooms rr on rr.id = r.room_id;
  select title into v_section_title from public.job_sections where id = r.job_section_id and job_id = r.job_id;
  if p_attach_issue is null then
    insert into public.issues (property_id, job_id, job_section_id, section_label, category, urgency, notes, reported_by)
    values (r.property_id, r.job_id, r.job_section_id, coalesce(v_section_title, v_room), v_cat, v_urg,
            left(v_title || coalesce(' (' || case when v_section_title is not null and v_room is distinct from v_section_title then v_room end || ')', '') || coalesce(': ' || v_desc, ''), 2000), p_cleaner)
    returning id into v_issue;
    -- Same as report_issue: the section shows it needs attention.
    update public.job_sections set status = 'needs_attention' where id = r.job_section_id and job_id = r.job_id and status <> 'completed';
  else
    v_issue := p_attach_issue;
  end if;
  if v_obs is not null then
    insert into public.issue_evidence (issue_id, observation_id, added_by) values (v_issue, v_obs, p_cleaner);
  end if;

  update public.cleaner_analyzer_requests
     set state = 'submitted', observation_id = v_obs, job_section_id = r.job_section_id, room_id = r.room_id, room_label = r.room_label, issue_id = v_issue, attached_to_existing = p_attach_issue is not null,
         final = jsonb_build_object('title', v_title, 'description', v_desc, 'category', v_cat, 'urgency', v_urg,
           'disagrees', coalesce((p_final->>'cleaner_disagrees')::boolean, false)),
         submitted_at = now(), updated_at = now()
   where id = p_request;

  -- 4. Management is told about every finding. No cost or trade in the alert.
  select name into v_home_name from public.properties where id = r.property_id;
  select coalesce(nullif(full_name, ''), email) into v_name from public.profiles where id = p_cleaner;
  perform public.notify_admins('cleaner_finding',
    case when p_attach_issue is not null then 'More evidence on an issue at ' when v_obs is null then 'Cleaner report (not analysed) at ' else 'Cleaner finding at ' end || coalesce(v_home_name, 'a home'),
    coalesce(v_name, 'A cleaner') || case when v_obs is null then ' sent photos and a description' else ' sent an Analyzer finding' end || coalesce(' in ' || v_room, '') || ': ' || v_title || '.', r.job_id);

  return jsonb_build_object('receipt', public.ca_receipt(p_request));
end $$;

create or replace function public.ca_discard(p_request uuid, p_cleaner uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.cleaner_analyzer_requests; v_paths text[];
begin
  select * into r from public.cleaner_analyzer_requests where id = p_request for update;
  if r.id is null or r.cleaner_id <> p_cleaner or not public.ca_readable(r.job_id, p_cleaner) then return jsonb_build_object('error', 'REQUEST_NOT_FOUND'); end if;
  if r.state = 'submitted' then return jsonb_build_object('error', 'WRONG_STATE', 'receipt', public.ca_receipt(p_request)); end if;
  select array_agg(storage_path) into v_paths from public.cleaner_analyzer_media where request_id = p_request;
  delete from public.cleaner_analyzer_media where request_id = p_request;
  update public.cleaner_analyzer_requests set state = 'discarded', updated_at = now() where id = p_request;
  return jsonb_build_object('receipt', public.ca_receipt(p_request), 'delete', coalesce(to_jsonb(v_paths), '[]'::jsonb));
end $$;

-- Cleanup (daily, through the gateway with the cron key): staged files nobody will submit.
-- Never returns a file that belongs to a submitted request or is an rs_captures row.
create or replace function public.ca_cleanup_list()
returns text[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(o.name), '{}') from storage.objects o
  where o.bucket_id = 'rs-media' and o.name like 'cleaning/%'
    and not exists (select 1 from public.rs_captures c where c.storage_path = o.name)
    and (
      -- uploaded but never registered to a live request, older than 24 hours
      (o.created_at < now() - interval '24 hours'
        and not exists (select 1 from public.cleaner_analyzer_media m join public.cleaner_analyzer_requests r on r.id = m.request_id
                        where m.storage_path = o.name and r.state in ('open', 'analyzing', 'analyzed', 'submitted')))
      or
      -- registered to a request that was discarded, revoked or failed, or left unsubmitted, 7 days after its last change
      exists (select 1 from public.cleaner_analyzer_media m join public.cleaner_analyzer_requests r on r.id = m.request_id
              where m.storage_path = o.name and r.state <> 'submitted' and r.updated_at < now() - interval '7 days')
    );
$$;

create or replace function public.ca_cleanup_done(p_paths text[])
returns int language sql security definer set search_path = '' as $$
  with d as (delete from public.cleaner_analyzer_media m using public.cleaner_analyzer_requests r
             where r.id = m.request_id and r.state <> 'submitted' and m.storage_path = any (p_paths) returning 1)
  select count(*)::int from d;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'ca_practice(uuid)', 'ca_readable(uuid, uuid)', 'ca_eligible(uuid, uuid)', 'ca_receipt(uuid)', 'ca_context(uuid, uuid)',
    'ca_open_issues(uuid, uuid)', 'ca_start(uuid, uuid, uuid)', 'ca_lock(uuid, uuid, text[])', 'ca_invalidate(uuid)',
    'ca_add_media(uuid, uuid, uuid, text, text, timestamptz)', 'ca_remove_media(uuid, uuid, uuid)',
    'ca_analysis_begin(uuid, uuid, uuid, text, text, uuid)', 'ca_section_rooms(uuid, uuid)', 'ca_resolve_room(uuid, uuid, uuid, text)', 'ca_analysis_finish(uuid, uuid, int, jsonb, jsonb, text, int)',
    'ca_analysis_failed(uuid, uuid, int)', 'ca_status(uuid, uuid)', 'ca_receipts(uuid, uuid)', 'ca_submit(uuid, uuid, jsonb, uuid)',
    'ca_discard(uuid, uuid)', 'ca_cleanup_list()', 'ca_cleanup_done(text[])']
  loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
-- The storage policy calls this as the signed in cleaner.
revoke all on function public.ca_upload_allowed(text) from public, anon;
grant execute on function public.ca_upload_allowed(text) to authenticated;
