-- Administrator guarded shared-master controls. No business-data backfill.
-- Native catalog verified read-only 2026-12-06: rs_save_property(uuid,text,text,text,text,text)
-- is a FULL upsert. Use it ONLY after proving the new UUID absent under the create lock.
-- Master identity remains rs_properties.id; properties.rs_property_id is never rewritten.
begin;

create function public.tenouttaten_master_property_details(p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid; v_master jsonb; v_history uuid[]; v_editable boolean;
begin
  v_actor := public.tenouttaten_manager_assert_admin();
  if p_id is null then raise exception using errcode='22023',message='Choose a RoyalSTR master home.'; end if;
  select to_jsonb(p) into v_master from public.rs_properties p where p.id=p_id;
  if not found then raise exception using errcode='P0002',message='The selected RoyalSTR master home no longer exists.'; end if;
  -- Bound the history inventory. Unknown/future provenance is handled by the existing native marker.
  select array_agg(h.id order by h.id) into v_history from
    (select x.id from public.tenouttaten_manual_property_history_ids(p_id) x order by x.id limit 501) h;
  if coalesce(cardinality(v_history),0)>500 then
    raise exception using errcode='54000',message='The master mapping history exceeds the management bound. Nothing was edited.';
  end if;
  v_editable := v_master->>'archived_at' is null
    and not public.tenouttaten_manual_property_provider_marker(v_master)
    and not exists(select 1 from public.properties p where p.rs_property_id=p_id and p.id='21a2b118-e252-4e7d-9ab0-a016c06b8d94'::uuid)
    and not exists(select 1 from public.properties p where p.id=any(v_history)
      and (p.rs_property_id is distinct from p_id or public.tenouttaten_manual_property_provider_marker(to_jsonb(p))))
    and not exists(select 1 from public.audit_log a where
      ((a.entity='rs_properties' and a.entity_id=p_id) or (a.entity='properties' and a.entity_id=any(v_history))
        or (a.entity in ('reservations','jobs') and
          (a.old_values->>'property_id'=any(v_history::text[]) or a.new_values->>'property_id'=any(v_history::text[]))))
      and (public.tenouttaten_manual_property_provider_marker(a.old_values) or public.tenouttaten_manual_property_provider_marker(a.new_values)))
    and not exists(select 1 from public.reservations r where r.property_id=any(v_history)
      and public.tenouttaten_manual_property_provider_marker(to_jsonb(r)))
    and not exists(select 1 from public.jobs j where j.property_id=any(v_history)
      and public.tenouttaten_manual_property_provider_marker(to_jsonb(j)));
  -- Return no contacts, access data, provider identifiers, or other private profile fields.
  return jsonb_build_object('id',p_id,'name',v_master->>'name','address',v_master->>'address',
    'updated_at',v_master->>'updated_at','editable',v_editable,
    'reason',case when v_editable then null else 'This master is archived, connected, has retained provider history or has an unresolved historical mapping. Manage its source in RoyalSTR; name/address editing is protected here.' end);
end;
$$;

create function public.tenouttaten_create_master_property(p_id uuid,p_name text,p_address text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid; v_name text:=btrim(p_name); v_address text:=nullif(btrim(p_address),'');
  v_normal_name text; v_normal_address text; v_count integer; v_saved uuid; v_updated timestamptz;
begin
  v_actor := public.tenouttaten_manager_assert_admin();
  if p_id is null or v_name is null or v_name='' or length(v_name)>200 or p_address is null or length(p_address)>1000 then
    raise exception using errcode='22023',message='Enter a name up to 200 characters and an optional address up to 1000 characters.';
  end if;
  if current_setting('transaction_isolation')<>'read committed' then
    raise exception using errcode='25001',message='Master creation requires a fresh read-committed request.';
  end if;
  perform pg_catalog.set_config('lock_timeout','3s',true);
  -- Serialize just these optional wrapper operations (not a global identity rule).
  perform pg_catalog.pg_advisory_xact_lock(180045,104500);
  -- Small create-only serialization: native rs_save_property is an upsert and does not
  -- honor advisory locks. This short table lock prevents its conflict UPDATE branch,
  -- concurrent native/manual inserts, and a duplicate check/insert race. No new index.
  lock table public.rs_properties in share row exclusive mode;
  v_actor := public.tenouttaten_manager_assert_admin();
  if exists(select 1 from public.rs_properties p where p.id=p_id) then
    raise exception using errcode='40001',message='That master UUID already exists. Refresh the directory and select it; no existing profile was overwritten.';
  end if;
  select count(*) into v_count from (select p.id from public.rs_properties p limit 10001) bounded;
  if v_count>10000 then raise exception using errcode='54000',message='The master directory exceeds the safe management bound.'; end if;
  v_normal_name := lower(btrim(regexp_replace(v_name,'[[:space:]]+',' ','g')));
  v_normal_address := lower(btrim(regexp_replace(coalesce(v_address,''),'[[:space:]]+',' ','g')));
  if v_normal_name='' then raise exception using errcode='22023',message='Enter a nonblank master property name.'; end if;
  if exists(select 1 from public.rs_properties p where
    lower(btrim(regexp_replace(coalesce(p.name,''),'[[:space:]]+',' ','g')))=v_normal_name
    or (v_normal_address<>'' and lower(btrim(regexp_replace(coalesce(p.address,''),'[[:space:]]+',' ','g')))=v_normal_address)) then
    raise exception using errcode='23505',message='A RoyalSTR master with this normalized name or address already exists, including archived homes. Refresh and explicitly select the existing home; nothing was merged or created.';
  end if;
  -- The six verified native arguments; native defaults create a STR prospect. No
  -- provider connection, cleaning activation, stage promotion, or contact is invented.
  v_saved := public.rs_save_property(p_id:=p_id,p_name:=v_name,p_address:=v_address,
    p_purpose:=null,p_stage:=null,p_contact:=null);
  if v_saved is distinct from p_id then raise exception using errcode='55000',message='Native master creation did not confirm the requested UUID.'; end if;
  select p.updated_at into v_updated from public.rs_properties p where p.id=p_id;
  if not found then raise exception using errcode='55000',message='Native master creation could not be verified.'; end if;
  return jsonb_build_object('ok',true,'id',p_id,'updated_at',v_updated,'created',true);
end;
$$;

create function public.tenouttaten_edit_master_property(p_id uuid,p_expected timestamptz,p_name text,p_address text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid; v_name text:=btrim(p_name); v_address text:=nullif(btrim(p_address),'');
  v_updated timestamptz; v_history uuid[]; v_details jsonb; v_count integer;
  v_normal_name text; v_normal_address text;
begin
  v_actor := public.tenouttaten_manager_assert_admin();
  if p_id is null or p_expected is null or not isfinite(p_expected) or v_name is null or v_name='' or length(v_name)>200 or p_address is null or length(p_address)>1000 then
    raise exception using errcode='22023',message='A current master revision, name up to 200 characters and optional address up to 1000 characters are required.';
  end if;
  if current_setting('transaction_isolation')<>'read committed' then
    raise exception using errcode='25001',message='Master editing requires a fresh read-committed request.';
  end if;
  perform pg_catalog.set_config('lock_timeout','3s',true);
  perform pg_catalog.pg_advisory_xact_lock(180045,104500);
  -- FOR UPDATE also conflicts with new FK references to this master while checked.
  select p.updated_at into v_updated from public.rs_properties p where p.id=p_id for update;
  if not found then raise exception using errcode='P0002',message='The selected RoyalSTR master no longer exists.'; end if;
  if v_updated is distinct from p_expected then raise exception using errcode='40001',message='The master changed. Refresh current details before editing.'; end if;
  select array_agg(h.id order by h.id) into v_history from
    (select x.id from public.tenouttaten_manual_property_history_ids(p_id) x order by x.id limit 501) h;
  if coalesce(cardinality(v_history),0)>500 then raise exception using errcode='54000',message='The mapping history exceeds the safe editing bound.'; end if;
  -- Freeze configuration sources first, also blocking new reservation/job FK inserts
  -- while their bounded inventories are checked below.
  perform p.id from public.properties p where p.id=any(v_history) order by p.id for update;
  select count(*) into v_count from (select r.id from public.reservations r where r.property_id=any(v_history) limit 2001) bounded;
  if v_count>2000 then raise exception using errcode='54000',message='Reservation source history exceeds the safe editing bound.'; end if;
  select count(*) into v_count from (select j.id from public.jobs j where j.property_id=any(v_history) limit 2001) bounded;
  if v_count>2000 then raise exception using errcode='54000',message='Job source history exceeds the safe editing bound.'; end if;
  -- Lock existing/current and historical source rows before the fresh source check.
  -- FK inserts wait on these locks; existing source changes cannot race the check.
  perform r.id from public.reservations r where r.property_id=any(v_history) order by r.id for share;
  perform j.id from public.jobs j where j.property_id=any(v_history) order by j.id for share;
  v_actor := public.tenouttaten_manager_assert_admin();
  v_details := public.tenouttaten_master_property_details(p_id);
  if (v_details->>'editable')::boolean is distinct from true then
    raise exception using errcode='55000',message='Connected or archived master source details are protected. No name or address was changed.';
  end if;
  select count(*) into v_count from (select p.id from public.rs_properties p limit 10001) bounded;
  if v_count>10000 then raise exception using errcode='54000',message='The master directory exceeds the safe management bound.'; end if;
  v_normal_name := lower(btrim(regexp_replace(v_name,'[[:space:]]+',' ','g')));
  v_normal_address := lower(btrim(regexp_replace(coalesce(v_address,''),'[[:space:]]+',' ','g')));
  if v_normal_name='' then raise exception using errcode='22023',message='Enter a nonblank master property name.'; end if;
  if exists(select 1 from public.rs_properties p where p.id<>p_id and
    (lower(btrim(regexp_replace(coalesce(p.name,''),'[[:space:]]+',' ','g')))=v_normal_name
    or (v_normal_address<>'' and lower(btrim(regexp_replace(coalesce(p.address,''),'[[:space:]]+',' ','g')))=v_normal_address))) then
    raise exception using errcode='23505',message='Another master has this normalized name or address. Review the existing home; nothing was merged or edited.';
  end if;
  -- Partial native-table update ONLY: never pass unknown fields through the full upsert.
  -- IDs, stage/profile state, contact, cover, room data, mappings and every unknown field survive.
  update public.rs_properties set name=v_name,address=v_address,updated_at=clock_timestamp()
    where id=p_id and updated_at=p_expected returning updated_at into v_updated;
  if not found then raise exception using errcode='40001',message='The master changed before saving. Refresh its current details.'; end if;
  -- Existing configuration rows are already locked and source-checked above. Keep
  -- native cleaning labels current without changing their IDs, mappings or settings.
  update public.properties set name=v_name,address=v_address where rs_property_id=p_id;
  return jsonb_build_object('ok',true,'id',p_id,'updated_at',v_updated,'edited',true);
end;
$$;

revoke all on function public.tenouttaten_master_property_details(uuid) from public,anon,authenticated,service_role;
revoke all on function public.tenouttaten_create_master_property(uuid,text,text) from public,anon,authenticated,service_role;
revoke all on function public.tenouttaten_edit_master_property(uuid,timestamptz,text,text) from public,anon,authenticated,service_role;
grant execute on function public.tenouttaten_master_property_details(uuid) to authenticated;
grant execute on function public.tenouttaten_create_master_property(uuid,text,text) to authenticated;
grant execute on function public.tenouttaten_edit_master_property(uuid,timestamptz,text,text) to authenticated;

commit;
