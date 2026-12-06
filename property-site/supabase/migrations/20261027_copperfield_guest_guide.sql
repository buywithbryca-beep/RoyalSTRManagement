-- Copperfield private guest-guide access: reservation-scoped opaque links.
-- Sensitive guide text lives in a private signed manifest object, not this database.
-- This migration assumes the existing guest_private schema exists.

begin;

create extension if not exists pgcrypto;
create schema if not exists guest_private;

create table if not exists guest_private.copperfield_guest_links (
  link_id uuid primary key default gen_random_uuid(),
  token_hash text not null,
  is_active boolean not null default true,
  not_before timestamptz not null default now(),
  expires_at timestamptz,
  asset_version text not null default 'v1',
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

alter table guest_private.copperfield_guest_links enable row level security;
revoke all on guest_private.copperfield_guest_links from public, anon, authenticated;
grant select, insert, update, delete on guest_private.copperfield_guest_links to service_role;

create or replace function public.validate_copperfield_guest_link(guest_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, guest_private, extensions
as $$
declare
  active_version text;
begin
  select asset_version
  into active_version
  from guest_private.copperfield_guest_links
  where is_active = true
    and revoked_at is null
    and not_before <= now()
    and (expires_at is null or expires_at > now())
    and token_hash = crypt(guest_token, token_hash)
  limit 1;

  if active_version is null then
    return jsonb_build_object('authorized', false);
  end if;

  return jsonb_build_object('authorized', true, 'assetVersion', active_version);
end;
$$;

create or replace function public.revoke_copperfield_guest_link(target_link_id uuid)
returns void
language plpgsql
security definer
set search_path = public, guest_private
as $$
begin
  update guest_private.copperfield_guest_links
  set is_active = false, revoked_at = now()
  where link_id = target_link_id;
end;
$$;

revoke all on function public.validate_copperfield_guest_link(text) from public, anon, authenticated;
revoke all on function public.revoke_copperfield_guest_link(uuid) from public, anon, authenticated;
grant execute on function public.validate_copperfield_guest_link(text) to service_role;
grant execute on function public.revoke_copperfield_guest_link(uuid) to service_role;

commit;
