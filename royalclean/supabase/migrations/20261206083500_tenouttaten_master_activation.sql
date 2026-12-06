-- APPLIED 2026-12-06 08:36:42 UTC, success=true. No activation/data rewrite/backfill executed.
-- RoyalSTR Homes is the MASTER directory: Airbnb -> Hospitable -> RoyalSTR -> TenOuttaTen.
-- Manual RoyalSTR and walkthrough-promoted permanent profiles are equally valid.
-- Hospitable is optional for cleaning, attendance, QC, Analyzer and reporting.
-- This creates operational cleaning configuration for an existing master, never a new Home.
-- Actual 08:33:46 UTC read found zero duplicate master-mapping groups. The partial
-- unique index preserves all mappings and blocks duplicate links from every writer.
-- If duplicates appeared concurrently, index creation fails without deleting/merging rows.
-- Coordinate the enforced shared mapping contract and native linking callers with Claude.
begin;

lock table public.properties in share row exclusive mode;
create unique index tenouttaten_one_cleaning_configuration_per_home
  on public.properties (rs_property_id) where rs_property_id is not null;

create function public.tenouttaten_activate_cleaning_home(
  p_home uuid, p_request_id uuid, p_timezone text, p_existing_property uuid default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid; v_name text; v_address text; v_normal_name text; v_normal_address text;
  v_count bigint; v_property uuid; v_linked_home uuid; v_archived boolean := false;
  v_reused boolean := true; v_reactivated boolean := false;
begin
  v_actor := public.tenouttaten_manager_assert_admin();
  if p_home is null or p_request_id is null then
    raise exception using errcode='22023',message='A RoyalSTR master Home UUID and retained request UUID are required.';
  end if;
  if not exists(select 1 from pg_catalog.pg_timezone_names where name=p_timezone) then
    raise exception using errcode='22023',message='Choose a valid PostgreSQL cleaning time zone.';
  end if;
  -- Fresh post-lock snapshots are required; reject stale repeatable-read transactions.
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception using errcode='25001',message='Activate cleaning in a fresh read-committed transaction.';
  end if;
  perform pg_catalog.set_config('lock_timeout','3s',true);
  -- Fixed lock order for every activation: cleaning table, selected master, cleaning row.
  lock table public.properties in share row exclusive mode;
  select name,address into v_name,v_address from public.rs_properties where id=p_home for update;
  if not found then
    raise exception using errcode='P0002',message='The selected RoyalSTR master Home no longer exists.';
  end if;
  v_normal_name := lower(btrim(regexp_replace(coalesce(v_name,''),'[[:space:]]+',' ','g')));
  v_normal_address := lower(btrim(regexp_replace(coalesce(v_address,''),'[[:space:]]+',' ','g')));
  if v_normal_name='' then
    raise exception using errcode='22023',message='The selected RoyalSTR master Home must have a nonempty name.';
  end if;
  v_actor := public.tenouttaten_manager_assert_admin();
  select count(*) into v_count from public.properties where rs_property_id=p_home;
  if v_count>1 then
    raise exception using errcode='23505',message='Multiple cleaning configurations already map to this master Home. Coordinate a mapping review; all existing mappings were preserved.';
  end if;
  -- The request UUID is the native configuration ID on creation, not a new identity table.
  if exists(select 1 from public.properties where id=p_request_id and rs_property_id is distinct from p_home
    and (p_existing_property is null or id is distinct from p_existing_property)) then
    raise exception using errcode='23505',message='This request UUID already belongs to a different or unlinked configuration. Refresh and retain the correct request UUID.';
  end if;
  if v_count=1 then
    select id,archived_at is not null into v_property,v_archived
      from public.properties where rs_property_id=p_home for update;
    if p_existing_property is not null and p_existing_property<>v_property then
      raise exception using errcode='23505',message='This master Home already has a different cleaning configuration. Select its existing configuration; no duplicate or relink is allowed.';
    end if;
    -- Exact mapped row wins, including archived rows. Never rewrite its configuration/link.
  elsif p_existing_property is not null then
    select id,rs_property_id,archived_at is not null into v_property,v_linked_home,v_archived
      from public.properties where id=p_existing_property for update;
    if not found then
      raise exception using errcode='P0002',message='The selected existing cleaning configuration no longer exists.';
    end if;
    if v_linked_home is not null then
      raise exception using errcode='23505',message='The selected cleaning configuration is already linked to another master Home. Its mapping was preserved.';
    end if;
    -- Use the actual native link function in this same transaction; never redefine it.
    perform public.rs_link_cleaning_home(v_property,p_home);
    if not exists(select 1 from public.properties where id=v_property and rs_property_id=p_home) then
      raise exception using errcode='40001',message='The native Home link could not be verified. Activation was rolled back.';
    end if;
  else
    -- Equality only, not fuzzy guessing. Include archived, unlinked and provider-backed rows.
    if exists(select 1 from public.properties p where
      lower(btrim(regexp_replace(coalesce(p.name,''),'[[:space:]]+',' ','g')))=v_normal_name
      or (v_normal_address<>'' and
        lower(btrim(regexp_replace(coalesce(p.address,''),'[[:space:]]+',' ','g')))=v_normal_address)) then
      raise exception using errcode='23505',message='An existing cleaning configuration matches this master Home name or address. Select that existing configuration instead of creating another.';
    end if;
    v_property := p_request_id;
    v_reused := false;
    -- Native defaults supply other operational fields; no provider prerequisite or overwrite.
    insert into public.properties(id,name,address,timezone,checkin_radius_m,rs_property_id,rs_link_verified_by,rs_link_verified_at)
      values(v_property,v_name,v_address,p_timezone,100,p_home,v_actor,now());
  end if;
  -- Explicit Activate may reactivate, but never rewrites name/address/timezone/other settings.
  -- Existing native property audit triggers remain enabled and retain the caller JWT actor.
  if v_archived then
    update public.properties set archived_at=null,updated_at=now() where id=v_property and archived_at is not null;
    v_reactivated := found;
  end if;
  return jsonb_build_object('ok',true,'property_id',v_property,'home_id',p_home,'reused',v_reused,'reactivated',v_reactivated);
end;
$$;

revoke all on function public.tenouttaten_activate_cleaning_home(uuid,uuid,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.tenouttaten_activate_cleaning_home(uuid,uuid,text,uuid) to authenticated;
commit;
