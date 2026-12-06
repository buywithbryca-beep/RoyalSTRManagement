-- Isolated test base for migration 0087 (Dec 5, 2026). Table definitions copied from the live database
-- (gshyqoxhlzlcscvpecah) for the tables 0087 touches; auth and storage are minimal stand ins.
-- Used only on a throwaway local Postgres by run.sh. Never run against a real project.
create extension if not exists pgcrypto;
do $$ begin
  create role anon nologin; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
do $$ begin create role service_role nologin bypassrls; exception when duplicate_object then null; end $$;

create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;

create schema storage;
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid, metadata jsonb, created_at timestamptz not null default now());
alter table storage.objects enable row level security;
grant usage on schema storage to anon, authenticated, service_role;
grant select, insert on storage.objects to authenticated;
grant all on storage.objects to service_role;

grant usage on schema public to anon, authenticated, service_role;

create type public.user_role as enum ('admin', 'cleaner');
create type public.pay_type as enum ('flat', 'hourly', 'hourly_minimum');
create type public.job_status as enum ('unassigned', 'scheduled', 'in_progress', 'awaiting_qc', 'corrections_required', 'approved', 'not_guest_ready', 'cancelled');
create type public.verification_status as enum ('not_checked', 'verified', 'failed', 'manual_pending', 'manual_approved', 'manual_rejected');
create type public.readiness as enum ('guest_ready', 'guest_ready_minor', 'not_guest_ready');
create type public.payment_status as enum ('unpaid', 'paid');
create type public.section_status as enum ('not_started', 'in_progress', 'completed', 'needs_attention');
create type public.issue_category as enum ('broken_damaged', 'missing_item', 'running_low', 'maintenance', 'excessive_mess', 'stained_linens', 'guest_belongings', 'appliance', 'safety', 'other', 'pests');
create type public.issue_urgency as enum ('low', 'needs_attention', 'before_next_guest', 'critical');
create type public.issue_status as enum ('open', 'in_progress', 'resolved');

create table public.profiles (id uuid not null, role user_role default 'cleaner'::user_role not null, full_name text default ''::text not null, email text, phone text, pay_type pay_type default 'flat'::pay_type not null, hourly_rate numeric(10,2), minimum_hours numeric(4,2), active boolean default true not null, created_at timestamp with time zone default now() not null, updated_at timestamp with time zone default now() not null, must_change_password boolean default false not null, is_test boolean default false not null, PRIMARY KEY (id));
create table public.properties (id uuid default gen_random_uuid() not null, name text not null, address text, lat double precision, lng double precision, checkin_radius_m integer default 100 not null, timezone text default 'America/Edmonton'::text not null, cover_photo_path text, bedrooms smallint, bathrooms numeric(3,1), parking_instructions text, garbage_instructions text, laundry_instructions text, supply_closet_location text, standard_duration_min integer, standard_fee numeric(10,2), notes text, is_demo boolean default false not null, archived_at timestamp with time zone, created_at timestamp with time zone default now() not null, updated_at timestamp with time zone default now() not null, default_template_id uuid, default_cleaner_id uuid, backup_cleaner_id uuid, hospitable_property_id text, checkout_time time without time zone default '11:00:00'::time without time zone not null, checkin_time time without time zone default '16:00:00'::time without time zone not null, clean_window_min integer default 240 not null, assign_mode text default 'regular'::text not null, photo_path text, guest_guide_url text, make_cleans boolean default true not null, CHECK ((assign_mode = ANY (ARRAY['regular'::text, 'rotate'::text, 'manual'::text]))), UNIQUE (hospitable_property_id), PRIMARY KEY (id));
create table public.jobs (id uuid default gen_random_uuid() not null, property_id uuid not null, cleaner_id uuid, status job_status default 'unassigned'::job_status not null, scheduled_start timestamp with time zone not null, scheduled_end timestamp with time zone not null, guest_checkout_at timestamp with time zone, next_guest_checkin_at timestamp with time zone, est_duration_min integer, fee numeric(10,2), pay_type pay_type default 'flat'::pay_type not null, additional_charges numeric(10,2) default 0 not null, special_instructions text, require_arrival_photo boolean default false not null, access_released_at timestamp with time zone, checked_in_at timestamp with time zone, checkin_lat double precision, checkin_lng double precision, checkin_accuracy_m double precision, checkin_distance_m double precision, checkin_verification verification_status default 'not_checked'::verification_status not null, checked_out_at timestamp with time zone, checkout_lat double precision, checkout_lng double precision, checkout_accuracy_m double precision, checkout_distance_m double precision, checkout_verification verification_status default 'not_checked'::verification_status not null, late_flagged_at timestamp with time zone, readiness readiness, readiness_note text, submitted_at timestamp with time zone, payment_status payment_status default 'unpaid'::payment_status not null, paid_at timestamp with time zone, payment_reference text, external_source text, external_id text, created_by uuid, created_at timestamp with time zone default now() not null, updated_at timestamp with time zone default now() not null, checkin_manual_reason text, checkin_reviewed_by uuid, checkin_reviewed_at timestamp with time zone, final_checklist jsonb, offer_status text default 'accepted'::text not null, offered_at timestamp with time zone, offer_deadline timestamp with time zone, offer_reminded_at timestamp with time zone, accepted_at timestamp with time zone, declined_at timestamp with time zone, decline_reason text, incomplete_checkout boolean default false not null, incomplete_reason text, incomplete_open_rooms text[], incomplete_consent_at timestamp with time zone, arrival_confirmed_at timestamp with time zone, CHECK (((status = ANY (ARRAY['unassigned'::job_status, 'cancelled'::job_status])) OR (cleaner_id IS NOT NULL))), CHECK ((scheduled_end > scheduled_start)), CHECK ((offer_status = ANY (ARRAY['offered'::text, 'accepted'::text, 'declined'::text, 'expired'::text]))), PRIMARY KEY (id), foreign key (property_id) references public.properties(id), foreign key (cleaner_id) references public.profiles(id));
create table public.job_sections (id uuid default gen_random_uuid() not null, job_id uuid not null references public.jobs(id) on delete cascade, source_section_id uuid, position integer default 0 not null, title text not null, instructions text, mandatory boolean default true not null, allow_na boolean default false not null, status section_status default 'not_started'::section_status not null, not_applicable boolean default false not null, notes text, completed_at timestamp with time zone, reopened_at timestamp with time zone, PRIMARY KEY (id));
create table public.rs_properties (id uuid not null, name text not null, address text, purpose text default 'str'::text not null, stage text default 'prospect'::text not null, contact text, cover_path text, created_by uuid, created_at timestamp with time zone default now() not null, updated_at timestamp with time zone default now() not null, report_notes text, building_type text, orientation jsonb default '{}'::jsonb not null, condo_board boolean, PRIMARY KEY (id), CHECK ((purpose = ANY (ARRAY['str'::text, 'ltr'::text, 'listing'::text]))), CHECK ((stage = ANY (ARRAY['prospect'::text, 'onboarding'::text, 'active'::text, 'passed'::text]))));
create table public.rs_rooms (id uuid not null, property_id uuid not null references public.rs_properties(id) on delete cascade, floor text default 'Main'::text not null, name text not null, sort integer default 0 not null, created_at timestamp with time zone default now() not null, PRIMARY KEY (id));
create table public.rs_walkthroughs (id uuid not null, property_id uuid not null, kind text default 'str_setup'::text not null, started_by uuid, started_at timestamp with time zone default now() not null, finished_at timestamp with time zone, done_rooms uuid[] default '{}'::uuid[] not null, PRIMARY KEY (id));
create table public.rs_evidence (id uuid not null primary key);
create table public.rs_findings (id uuid not null primary key);
create table public.rs_captures (id uuid not null, property_id uuid references public.rs_properties(id) on delete cascade, walkthrough_id uuid references public.rs_walkthroughs(id) on delete set null, room_id uuid references public.rs_rooms(id) on delete set null, kind text not null, storage_path text not null, content_type text, lat double precision, lng double precision, accuracy double precision, device_time timestamp with time zone, created_by uuid references auth.users(id), created_at timestamp with time zone default now() not null, evidence_id uuid references public.rs_evidence(id) on delete set null, removed_at timestamp with time zone, removed_by uuid references auth.users(id), CHECK ((kind = ANY (ARRAY['photo'::text, 'video'::text, 'voice'::text]))), PRIMARY KEY (id));
create table public.rs_observations (id uuid default gen_random_uuid() not null, property_id uuid references public.rs_properties(id) on delete cascade, capture_id uuid references public.rs_captures(id) on delete set null, room_id uuid references public.rs_rooms(id) on delete set null, text text not null, data jsonb, status text default 'unverified'::text not null, correction text, verified_by uuid references auth.users(id), verified_at timestamp with time zone, model text, created_at timestamp with time zone default now() not null, kind text default 'observation'::text not null, check_key text, created_by uuid references auth.users(id), subject text, presence text, verified_presence text, finding_id uuid references public.rs_findings(id) on delete set null, CHECK ((length(check_key) <= 60)), CHECK ((length(correction) <= 2000)), CHECK ((kind = ANY (ARRAY['observation'::text, 'assessment'::text, 'question'::text]))), PRIMARY KEY (id), CHECK ((presence = ANY (ARRAY['present'::text, 'not_visible'::text, 'unclear'::text]))), CHECK ((status = ANY (ARRAY['unverified'::text, 'confirmed'::text, 'corrected'::text, 'rejected'::text]))), CHECK ((length(subject) <= 80)), CHECK (((length(text) >= 1) AND (length(text) <= 2000))), CHECK ((verified_presence = ANY (ARRAY['present'::text, 'missing'::text]))));
create table public.issues (id uuid default gen_random_uuid() not null, property_id uuid not null references public.properties(id), job_id uuid references public.jobs(id) on delete set null, job_section_id uuid references public.job_sections(id) on delete set null, section_label text, category issue_category not null, urgency issue_urgency default 'needs_attention'::issue_urgency not null, notes text, status issue_status default 'open'::issue_status not null, reported_by uuid references public.profiles(id), created_at timestamp with time zone default now() not null, resolved_at timestamp with time zone, resolved_by uuid references public.profiles(id), PRIMARY KEY (id));
create table public.notifications (id uuid default gen_random_uuid() not null, recipient_id uuid not null references public.profiles(id) on delete cascade, type text not null, title text not null, body text, job_id uuid references public.jobs(id) on delete set null, read_at timestamp with time zone, created_at timestamp with time zone default now() not null, PRIMARY KEY (id));
create table public.app_settings (id smallint default 1 not null, late_grace_min integer default 15 not null, overdue_buffer_min integer default 30 not null, default_radius_m integer default 100 not null, max_gps_accuracy_m integer default 150 not null, access_opens_min_before integer default 60 not null, access_closes_min_after integer default 120 not null, updated_at timestamp with time zone default now() not null, test_mode_until timestamp with time zone, vapid_public_key text, test_mode_email text, cleaner_texts boolean default true not null, CHECK ((id = 1)), PRIMARY KEY (id));
insert into public.app_settings (id) values (1);
-- As on live: every table has RLS, and authenticated users get table privileges through policies.
do $$ declare t text; begin
  foreach t in array array['profiles','properties','jobs','job_sections','rs_properties','rs_rooms','rs_walkthroughs','rs_captures','rs_observations','issues','notifications','app_settings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

CREATE OR REPLACE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $function$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and active);
$function$;
CREATE OR REPLACE FUNCTION public.is_assigned(p_job_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $function$
  select exists (select 1 from public.jobs j join public.profiles p on p.id = j.cleaner_id
    where j.id = p_job_id and j.cleaner_id = auth.uid() and j.status <> 'cancelled' and p.active);
$function$;
CREATE OR REPLACE FUNCTION public.job_editable_by_me(p_job_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $function$
  select public.is_assigned(p_job_id) and exists (select 1 from public.jobs where id = p_job_id and status in ('in_progress', 'corrections_required'));
$function$;
CREATE OR REPLACE FUNCTION public.notify_admins(p_type text, p_title text, p_body text, p_job_id uuid) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $function$
  insert into public.notifications (recipient_id, type, title, body, job_id)
  select id, p_type, p_title, p_body, p_job_id from public.profiles where role = 'admin' and active;
$function$;

-- Checklists, photos and Report Issue, as on live (Dec 5, 2026), for the room mapping and Report Issue tests.
create type public.template_kind as enum ('cleaning', 'inspection');
create type public.item_kind as enum ('check', 'photo');
create type public.photo_type as enum ('reference', 'arrival', 'completed', 'damage', 'inventory', 'inspection');
create table public.templates (id uuid primary key default gen_random_uuid(), kind template_kind not null default 'cleaning', name text not null, property_id uuid references public.properties(id), archived_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.template_sections (id uuid primary key default gen_random_uuid(), template_id uuid not null references public.templates(id) on delete cascade, position int not null default 0, title text not null, instructions text, mandatory boolean not null default true, allow_na boolean not null default false);
alter table public.properties add foreign key (default_template_id) references public.templates(id);
alter table public.job_sections add foreign key (source_section_id) references public.template_sections(id) on delete set null;
create table public.job_items (id uuid primary key default gen_random_uuid(), job_id uuid not null references public.jobs(id) on delete cascade, job_section_id uuid not null references public.job_sections(id) on delete cascade, position int not null default 0, kind item_kind not null, label text not null, required boolean not null default false, allow_gallery boolean not null default false, checked boolean not null default false, checked_at timestamptz);
create table public.photos (id uuid primary key default gen_random_uuid(), property_id uuid references public.properties(id), job_id uuid references public.jobs(id), job_section_id uuid references public.job_sections(id), job_item_id uuid references public.job_items(id), issue_id uuid references public.issues(id), photo_type photo_type not null, storage_path text not null, caption text, uploaded_by uuid references public.profiles(id), uploaded_at timestamptz not null default now());
do $$ declare t text; begin
  foreach t in array array['templates','template_sections','job_items','photos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;
-- Live cleaner read policies
create policy issues_admin_all on public.issues for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy issues_cleaner_read on public.issues for select to authenticated using ((reported_by = (select auth.uid())) or ((job_id is not null) and public.is_assigned(job_id)));
create policy job_sections_cleaner_read on public.job_sections for select to authenticated using (public.is_assigned(job_id));
create policy photos_cleaner_read on public.photos for select to authenticated using ((job_id is not null) and public.is_assigned(job_id));
create policy jobs_cleaner_read on public.jobs for select to authenticated using (cleaner_id = auth.uid() and status <> 'cancelled');

create function public.try_uuid(p text) returns uuid language plpgsql immutable as $$ begin return p::uuid; exception when others then return null; end $$;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
grant execute on function storage.foldername(text) to authenticated, service_role;
create policy job_photos_upload on storage.objects for insert to authenticated
  with check ((bucket_id = 'job-photos') and ((select public.is_admin()) or public.job_editable_by_me(public.try_uuid((storage.foldername(name))[1]))));

CREATE OR REPLACE FUNCTION public.report_issue(p_job_id uuid, p_section_id uuid, p_category issue_category, p_urgency issue_urgency, p_notes text)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $function$
declare v_job public.jobs; v_prop public.properties; v_label text; v_id uuid; v_name text;
begin
  select * into v_job from public.jobs where id = p_job_id;
  if v_job.id is null or not (public.job_editable_by_me(p_job_id) or public.is_admin()) then
    raise exception 'You cannot report an issue on this job right now.';
  end if;
  if p_section_id is not null then
    select title into v_label from public.job_sections where id = p_section_id and job_id = p_job_id;
    update public.job_sections set status = 'needs_attention' where id = p_section_id and status <> 'completed';
  end if;
  insert into public.issues (property_id, job_id, job_section_id, section_label, category, urgency, notes, reported_by)
  values (v_job.property_id, p_job_id, p_section_id, v_label, p_category, p_urgency, nullif(trim(p_notes), ''), auth.uid())
  returning id into v_id;
  if p_urgency in ('critical', 'before_next_guest') then
    select * into v_prop from public.properties where id = v_job.property_id;
    select coalesce(nullif(full_name, ''), email) into v_name from public.profiles where id = auth.uid();
    perform public.notify_admins(
      case when p_urgency = 'critical' then 'critical_issue' else 'issue' end,
      case when p_urgency = 'critical' then 'Critical issue at ' else 'Issue to fix before next guest at ' end || v_prop.name,
      v_name || ' reported ' || replace(p_category::text, '_', ' ') || coalesce(' in ' || v_label, '') || coalesce(': ' || nullif(trim(p_notes), ''), '.'),
      p_job_id);
  end if;
  return v_id;
end; $function$;

CREATE OR REPLACE FUNCTION public.register_photo(p_job_id uuid, p_section_id uuid, p_item_id uuid, p_issue_id uuid, p_type photo_type, p_path text, p_caption text)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $function$
declare v_prop uuid; v_id uuid;
begin
  if not (public.job_editable_by_me(p_job_id) or public.is_admin()) then raise exception 'You cannot add photos to this job right now.'; end if;
  if split_part(p_path, '/', 1) <> p_job_id::text then raise exception 'Photo path does not match this job.'; end if;
  if p_section_id is not null and not exists (select 1 from public.job_sections where id = p_section_id and job_id = p_job_id) then raise exception 'Section does not belong to this job.'; end if;
  if p_item_id is not null and not exists (select 1 from public.job_items where id = p_item_id and job_id = p_job_id and kind = 'photo') then raise exception 'Photo item does not belong to this job.'; end if;
  if p_issue_id is not null and not exists (select 1 from public.issues where id = p_issue_id and job_id = p_job_id) then raise exception 'Issue does not belong to this job.'; end if;
  select property_id into v_prop from public.jobs where id = p_job_id;
  insert into public.photos (property_id, job_id, job_section_id, job_item_id, issue_id, photo_type, storage_path, caption, uploaded_by)
  values (v_prop, p_job_id, p_section_id, p_item_id, p_issue_id, p_type, p_path, nullif(trim(p_caption), ''), auth.uid())
  returning id into v_id;
  if p_section_id is not null then update public.job_sections set status = 'in_progress' where id = p_section_id and status = 'not_started'; end if;
  return v_id;
end; $function$;

-- As on Supabase: anything created later in public is granted to anon, authenticated and service_role by default,
-- so the migration's own revokes are what keep cleaners out.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
