-- Currie private guest guide: portable database schema and server-side validation.
-- This migration deliberately excludes the access code and guest content because
-- those are private operational data and must be entered directly in Supabase.

begin;

create extension if not exists pgcrypto;
create schema if not exists guest_private;

create table if not exists guest_private.guest_access_codes (
  property_slug text primary key,
  code_hash text not null,
  is_active boolean not null default true,
  rotated_at timestamptz not null default now()
);

create table if not exists guest_private.guest_guides (
  property_slug text primary key,
  content jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists guest_private.guest_link_tokens (
  property_slug text primary key references guest_private.guest_guides(property_slug) on delete cascade,
  token_hash text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  rotated_at timestamptz not null default now()
);


alter table guest_private.guest_access_codes enable row level security;
alter table guest_private.guest_guides enable row level security;
alter table guest_private.guest_link_tokens enable row level security;

revoke all on schema guest_private from public, anon, authenticated;
revoke all on all tables in schema guest_private from public, anon, authenticated;
grant usage on schema guest_private to service_role;
grant select, insert, update, delete on all tables in schema guest_private to service_role;

create or replace function public.validate_currie_guest_guide(access_code text)
returns jsonb
language plpgsql
security definer
set search_path = public, guest_private, extensions
as $$
declare
  private_guide jsonb;
begin
  select content
  into private_guide
  from guest_private.guest_access_codes as codes
  join guest_private.guest_guides as guides using (property_slug)
  where codes.property_slug = 'currie-guest-guide'
    and codes.is_active = true
    and codes.code_hash = crypt(access_code, codes.code_hash);

  if private_guide is null then
    return jsonb_build_object('authorized', false);
  end if;

  return jsonb_build_object('authorized', true, 'guide', private_guide);
end;
$$;

revoke all on function public.validate_currie_guest_guide(text) from public, anon, authenticated;
grant execute on function public.validate_currie_guest_guide(text) to service_role;

create or replace function public.validate_currie_guest_link(guest_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, guest_private, extensions
as $$
declare
  private_guide jsonb;
begin
  select guides.content
  into private_guide
  from guest_private.guest_link_tokens as links
  join guest_private.guest_guides as guides using (property_slug)
  where links.property_slug = 'currie-guest-guide'
    and links.is_active = true
    and links.token_hash = crypt(guest_token, links.token_hash);

  if private_guide is null then
    return jsonb_build_object('authorized', false);
  end if;

  return jsonb_build_object('authorized', true, 'guide', private_guide);
end;
$$;

revoke all on function public.validate_currie_guest_link(text) from public, anon, authenticated;
grant execute on function public.validate_currie_guest_link(text) to service_role;

commit;
