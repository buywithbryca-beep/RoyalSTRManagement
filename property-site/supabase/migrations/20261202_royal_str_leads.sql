-- Royal STR company form only. Does not change existing property or guest-guide objects.
begin;
create schema if not exists royal_str_private;
revoke all on schema royal_str_private from public, anon, authenticated;

create table royal_str_private.leads (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique,
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 100),
  email text not null check (char_length(email) between 3 and 254),
  phone text not null default '' check (char_length(phone) <= 40),
  city text not null check (char_length(city) between 1 and 120),
  stage text not null check (stage in ('exploring','preparing','hosting','buying')),
  message text not null default '' check (char_length(message) <= 3000),
  consent boolean not null check (consent = true),
  consent_version text not null default '2026-12-02-v1',
  consent_text text not null default 'I agree that Royal STR may use these details to respond to my property enquiry. No newsletter signup.',
  source text not null default 'royal-str-company-html',
  status text not null default 'new' check (status in ('new','contacted','closed','spam')),
  email_hash text not null check (email_hash ~ '^[a-f0-9]{64}$'),
  payload_hash text not null check (payload_hash ~ '^[a-f0-9]{64}$')
);
alter table royal_str_private.leads enable row level security;
revoke all on table royal_str_private.leads from public, anon, authenticated;
create index royal_str_leads_created_idx on royal_str_private.leads (created_at desc);
create index royal_str_leads_email_time_idx on royal_str_private.leads (email_hash, created_at desc);
comment on table royal_str_private.leads is 'Private Royal STR owner enquiries. Dashboard admins only; no anonymous/authenticated API table grants. No guest credentials.';

-- The exposed RPC can be executed ONLY by the deployed Edge Function service role.
-- search_path is pinned, names are qualified, and nothing accepts dynamic SQL.
create function public.royal_str_submit_lead(
  p_request_id uuid,
  p_payload jsonb,
  p_email_hash text,
  p_payload_hash text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  existing_hash text;
  accepted_at timestamptz := pg_catalog.now();
  new_id uuid;
begin
  if p_request_id is null or p_payload is null or pg_catalog.jsonb_typeof(p_payload) <> 'object'
    or p_email_hash is null or p_email_hash !~ '^[a-f0-9]{64}$'
    or p_payload_hash is null or p_payload_hash !~ '^[a-f0-9]{64}$' then
    return pg_catalog.jsonb_build_object('ok', false, 'code', 'invalid');
  end if;
  if pg_catalog.jsonb_typeof(p_payload->'consent') is distinct from 'boolean'
    or p_payload->'consent' <> 'true'::jsonb
    or pg_catalog.jsonb_typeof(p_payload->'name') is distinct from 'string'
    or pg_catalog.jsonb_typeof(p_payload->'email') is distinct from 'string'
    or pg_catalog.jsonb_typeof(p_payload->'city') is distinct from 'string'
    or pg_catalog.jsonb_typeof(p_payload->'stage') is distinct from 'string'
    or pg_catalog.jsonb_typeof(p_payload->'phone') is distinct from 'string'
    or pg_catalog.jsonb_typeof(p_payload->'message') is distinct from 'string' then
    return pg_catalog.jsonb_build_object('ok', false, 'code', 'invalid');
  end if;
  if pg_catalog.char_length(pg_catalog.btrim(p_payload->>'name')) not between 1 and 100
    or pg_catalog.char_length(p_payload->>'email') not between 3 and 254
    or (p_payload->>'email') !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    or pg_catalog.char_length(pg_catalog.btrim(p_payload->>'city')) not between 1 and 120
    or pg_catalog.char_length(p_payload->>'phone') > 40
    or pg_catalog.char_length(p_payload->>'message') > 3000
    or (p_payload->>'stage') not in ('exploring','preparing','hosting','buying') then
    return pg_catalog.jsonb_build_object('ok', false, 'code', 'invalid');
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('royal-str-request:' || p_request_id::text, 0));
  select l.payload_hash into existing_hash from royal_str_private.leads l where l.request_id = p_request_id;
  if found then
    if existing_hash = p_payload_hash then
      return pg_catalog.jsonb_build_object('ok', true);
    end if;
    return pg_catalog.jsonb_build_object('ok', false, 'code', 'conflict');
  end if;

  -- Accepted-submission limits, atomically checked across all function instances.
  -- No IP addresses or third-party CAPTCHA/Redis service are used.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('royal-str-global-intake', 0));
  if (select pg_catalog.count(*) from royal_str_private.leads l where l.created_at > accepted_at - interval '15 minutes') >= 60
    or (select pg_catalog.count(*) from royal_str_private.leads l where l.email_hash = p_email_hash and l.created_at > accepted_at - interval '24 hours') >= 3 then
    return pg_catalog.jsonb_build_object('ok', false, 'code', 'rate_limited');
  end if;

  insert into royal_str_private.leads(request_id, name, email, phone, city, stage, message, consent, email_hash, payload_hash)
  values(p_request_id, pg_catalog.btrim(p_payload->>'name'), pg_catalog.lower(pg_catalog.btrim(p_payload->>'email')),
    pg_catalog.btrim(p_payload->>'phone'), pg_catalog.btrim(p_payload->>'city'), p_payload->>'stage',
    pg_catalog.btrim(p_payload->>'message'), true, p_email_hash, p_payload_hash)
  returning id into new_id;
  -- Never return a stored record, email address or existing-lead status.
  return pg_catalog.jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.royal_str_submit_lead(uuid,jsonb,text,text) from public, anon, authenticated;
grant execute on function public.royal_str_submit_lead(uuid,jsonb,text,text) to service_role;
commit;
