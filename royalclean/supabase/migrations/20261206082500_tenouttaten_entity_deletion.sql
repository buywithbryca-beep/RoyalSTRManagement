-- APPLIED 2026-12-06 08:34:40 UTC (success=true). Definitions only; no entity deletion executed.
-- RPCs require the caller's authenticated admin JWT; never invoke with service credentials.
-- Preview: {kind,id,name,updated_at,can_delete,dependencies:[{table,column,count}],warnings:[]}.
-- Delete: (kind,id,preview.updated_at,exact preview.name) -> {ok:true,kind,id,deleted:true}.
begin;

create function public.tenouttaten_management_delete_assert_admin()
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid();
begin
  if v_actor is null or coalesce(auth.jwt()->>'role','') <> 'authenticated'
    or not exists(select 1 from public.profiles where id=v_actor and role='admin' and active)
    or not coalesce(public.is_admin(),false) then
    raise exception using errcode='42501',message='An active authenticated OPS administrator is required.';
  end if;
  return v_actor;
end;
$$;

-- Internal catalog-derived plan: SQL predicates contain only quoted identifiers and a
-- typed target UUID. No row contents, credentials, or client-provided SQL are returned.
-- Follow only provider-owned auth CASCADE chains and the exact native profile cascade.
-- Every other inbound FK, regardless of its delete action/schema, is a blocker.
create function public.tenouttaten_management_delete_plan(p_kind text,p_id uuid)
returns table(relation_oid oid,relation_name text,column_name text,scope_sql text,blocks boolean)
language plpgsql security definer set search_path = '' as $$
begin
  if p_kind is null or p_kind not in ('property','cleaner') or p_id is null then
    raise exception using errcode='22023',message='Choose property or cleaner and a target UUID.';
  end if;
  return query
  with recursive roots(relid) as (
    select 'public.properties'::regclass::oid where p_kind='property'
    union all select 'public.profiles'::regclass::oid where p_kind='cleaner'
    union all select 'auth.users'::regclass::oid where p_kind='cleaner'
  ), walk(relid,col,predicate,scope,blocked,expand,path) as (
    select r.relid,null::text,format('s.id=%L::uuid',p_id),
      format('select s.* from %s s where s.id=%L::uuid',r.relid::regclass,p_id),
      false,true,array[r.relid] from roots r
    union all
    select c.conrelid,j.cols,q.predicate,
      format('select s.* from %I.%I s where %s',sn.nspname,sc.relname,q.predicate),
      not permit.allowed,
      permit.allowed and not c.conrelid=any(w.path) and c.conrelid<>'public.profiles'::regclass,
      w.path||c.conrelid
    from walk w join pg_catalog.pg_constraint c on c.confrelid=w.relid and c.contype='f' and c.conparentid=0
    join pg_catalog.pg_class sc on sc.oid=c.conrelid
    join pg_catalog.pg_namespace sn on sn.oid=sc.relnamespace
    join pg_catalog.pg_class tc on tc.oid=c.confrelid
    join pg_catalog.pg_namespace tn on tn.oid=tc.relnamespace
    cross join lateral (
      select string_agg(format('s.%I=t.%I',sa.attname,ta.attname),' and ' order by sk.ord) as joins,
        string_agg(sa.attname,',' order by sk.ord) as cols
      from unnest(c.conkey) with ordinality sk(attnum,ord)
      join unnest(c.confkey) with ordinality tk(attnum,ord) on tk.ord=sk.ord
      join pg_catalog.pg_attribute sa on sa.attrelid=c.conrelid and sa.attnum=sk.attnum
      join pg_catalog.pg_attribute ta on ta.attrelid=c.confrelid and ta.attnum=tk.attnum
    ) j
    cross join lateral (select c.confdeltype='c' and (
      (sn.nspname='auth' and tn.nspname='auth') or
      (c.conrelid='public.profiles'::regclass and c.confrelid='auth.users'::regclass
        and c.conname='profiles_id_fkey' and j.cols='id' and cardinality(c.confkey)=1
        and c.confkey=array[(select a.attnum from pg_catalog.pg_attribute a
          where a.attrelid='auth.users'::regclass and a.attname='id')]::smallint[])
    ) as allowed) permit
    cross join lateral (select format('exists(select 1 from (%s) t where %s)',w.scope,j.joins) as predicate) q
    where w.expand
  ), checks(relid,col,predicate,blocked) as (
    select w.relid,w.col,w.predicate,w.blocked from walk w where w.col is not null
    union all
    -- Non-FK semantic UUID references use ONLY the OPS target UUID. Never expand it
    -- to an rs_properties UUID or mistake rs_property_id for an OPS property pointer.
    select sc.oid,a.attname,format('s.%I=%L::uuid',a.attname,p_id),true
    from pg_catalog.pg_class sc join pg_catalog.pg_namespace sn on sn.oid=sc.relnamespace
    join pg_catalog.pg_attribute a on a.attrelid=sc.oid and a.attnum>0 and not a.attisdropped
    where sn.nspname='public' and sc.relkind in ('r','p') and a.atttypid='uuid'::regtype
      and a.attname=any(case when p_kind='property' then array['property_id','ops_property_id']
        else array['cleaner_id','user_id','auth_user_id','assigned_to','recipient_id','owner_id'] end)
      and not exists(select 1 from pg_catalog.pg_constraint f where f.contype='f'
        and f.conrelid=sc.oid and a.attnum=any(f.conkey)
        and f.confrelid in (select w.relid from walk w where not w.blocked))
      -- Historical audit entity pointers are retained, not deletion dependencies.
      -- This exception NEVER removes an actual FK from the preceding FK walk.
      and not (sc.oid='public.audit_log'::regclass and not exists(
        select 1 from pg_catalog.pg_constraint f where f.contype='f' and f.conrelid=sc.oid
          and f.confrelid in (select r.relid from roots r)))
    union all
    -- Storage ownership must not be orphaned; SQL never deletes storage or binaries.
    select sc.oid,k.col,format('(to_jsonb(s)->>%L)=%L',k.col,p_id::text),true
    from pg_catalog.pg_class sc join pg_catalog.pg_namespace sn on sn.oid=sc.relnamespace
    cross join (values ('owner'),('owner_id')) k(col)
    where p_kind='cleaner' and sn.nspname='storage' and sc.relname in ('objects','buckets')
      and sc.relkind in ('r','p')
  ), grouped as (
    select c.relid,c.col,bool_or(c.blocked) as blocked,
      string_agg(distinct '('||c.predicate||')',' or ' order by '('||c.predicate||')') as predicate
    from checks c group by c.relid,c.col
  ), lock_roots(relid) as (
    select r.relid from roots r
    union select 'public.profiles'::regclass::oid -- keep administrator authority stable
    union select 'storage.objects'::regclass::oid where p_kind='cleaner'
    union select 'storage.buckets'::regclass::oid where p_kind='cleaner'
  )
  select g.relid,format('%I.%I',n.nspname,c.relname),g.col,
    format('select s.* from %I.%I s where %s',n.nspname,c.relname,g.predicate),g.blocked
  from grouped g join pg_catalog.pg_class c on c.oid=g.relid join pg_catalog.pg_namespace n on n.oid=c.relnamespace
  union all
  select r.relid,format('%I.%I',n.nspname,c.relname),null::text,null::text,false
  from lock_roots r join pg_catalog.pg_class c on c.oid=r.relid join pg_catalog.pg_namespace n on n.oid=c.relnamespace;
end;
$$;

create function public.tenouttaten_management_delete_preview(p_kind text,p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid; v_name text; v_updated timestamptz; v_links jsonb; v_role text;
  v_test boolean; v_service boolean; v_dependencies jsonb := '[]'; v_count bigint; r record;
begin
  v_actor:=public.tenouttaten_management_delete_assert_admin();
  if p_kind is null or p_kind not in ('property','cleaner') or p_id is null then
    raise exception using errcode='22023',message='Choose property or cleaner and a target UUID.';
  end if;
  if p_kind='property' then
    select p.name,p.updated_at,jsonb_build_object(
      'hospitable_property_id',p.hospitable_property_id,'default_template_id',p.default_template_id,
      'cover_photo_path',p.cover_photo_path,'photo_path',p.photo_path)
      into v_name,v_updated,v_links from public.properties p where p.id=p_id;
    if not found then raise exception using errcode='P0002',message='The property was not found.'; end if;
    -- RoyalSTR Homes remains the master: only the unused operational cleaning
    -- configuration may be deleted, never its rs_properties master row. Other
    -- outbound booking, template and media links remain explicit blockers.
    for r in select e.key from jsonb_each_text(v_links) e where nullif(btrim(e.value),'') is not null order by e.key loop
      v_dependencies:=v_dependencies||jsonb_build_array(jsonb_build_object('table','public.properties','column',r.key,'count',1));
    end loop;
  else
    select p.full_name,p.updated_at,p.role::text,p.is_test,
      coalesce(u.raw_app_meta_data->>'tenouttaten_internal_service','false')='true'
      into v_name,v_updated,v_role,v_test,v_service
      from public.profiles p join auth.users u on u.id=p.id where p.id=p_id;
    if not found then raise exception using errcode='P0002',message='The cleaner and Auth identity were not found.'; end if;
    if p_id=v_actor or p_id='c043746f-bde8-459b-b8b4-060c7d452a9d'::uuid
      or v_role is distinct from 'cleaner' or coalesce(v_test,true) or coalesce(v_service,true) then
      raise exception using errcode='42501',message='Own, administrator, test and system service identities cannot be deleted here.';
    end if;
    -- Fail closed if the native one-profile cascade has been changed or removed.
    if not exists(select 1 from pg_catalog.pg_constraint f
      where f.contype='f' and f.conname='profiles_id_fkey' and f.confdeltype='c'
        and f.conrelid='public.profiles'::regclass and f.confrelid='auth.users'::regclass
        and f.conkey=array[(select a.attnum from pg_catalog.pg_attribute a where a.attrelid=f.conrelid and a.attname='id')]::smallint[]
        and f.confkey=array[(select a.attnum from pg_catalog.pg_attribute a where a.attrelid=f.confrelid and a.attname='id')]::smallint[]) then
      raise exception using errcode='55000',message='The native Auth/profile cascade requires review; no deletion is permitted.';
    end if;
  end if;
  for r in select d.* from public.tenouttaten_management_delete_plan(p_kind,p_id) d
    where d.blocks order by d.relation_name,d.column_name loop
    execute 'select count(*) from ('||r.scope_sql||') dependent' into v_count;
    if v_count>0 then
      v_dependencies:=v_dependencies||jsonb_build_array(jsonb_build_object('table',r.relation_name,'column',r.column_name,'count',v_count));
    end if;
  end loop;
  return jsonb_build_object('kind',p_kind,'id',p_id,'name',v_name,'updated_at',v_updated,
    'can_delete',jsonb_array_length(v_dependencies)=0,'dependencies',v_dependencies,
    'warnings',case when p_kind='property' then jsonb_build_array(
      'Permanent deletion removes only unused cleaning configuration. Archive configuration with linked business history instead.',
      'The RoyalSTR master property profile and audit history are retained. No master home, booking, checklist or stored media is deleted.')
    else jsonb_build_array(
      'Permanent deletion removes the unused cleaner Auth identity, native profile and provider-owned Auth identity/session cascades.',
      'Business references and storage ownership block deletion. Deactivate historical cleaners instead; audit history is retained.') end);
end;
$$;

create function public.tenouttaten_management_delete(p_kind text,p_id uuid,p_expected timestamptz,p_confirmation text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid; v_preview jsonb; v_plan jsonb; v_current_plan jsonb; v_relations oid[];
  v_updated timestamptz; v_name text; v_count bigint; r record;
begin
  v_actor:=public.tenouttaten_management_delete_assert_admin();
  -- This endpoint needs a new READ COMMITTED snapshot after waiting for writers.
  if current_setting('transaction_isolation')<>'read committed' then
    raise exception using errcode='25001',message='Deletion requires a fresh read-committed request.';
  end if;
  perform set_config('lock_timeout','3s',true);
  select jsonb_agg(to_jsonb(d) order by d.relation_oid,d.column_name nulls first)
    into v_plan from public.tenouttaten_management_delete_plan(p_kind,p_id) d;
  -- Include inherited/partition descendants explicitly so the deterministic lock list
  -- has a real <150-relation bound. ONLY avoids implicit, unordered descendant locks.
  with recursive relations(relid) as (
    select distinct (d->>'relation_oid')::oid from jsonb_array_elements(v_plan) d
    union select i.inhrelid from pg_catalog.pg_inherits i join relations r on r.relid=i.inhparent
  ) select array_agg(relid order by relid) into v_relations from relations;
  if coalesce(cardinality(v_relations),0)=0 or cardinality(v_relations)>=150 then
    raise exception using errcode='54000',message='Dependency lock inventory exceeds its safe bound; nothing was deleted.';
  end if;
  -- Table locks BEFORE any row lock prevent FK, CASCADE/SET NULL, semantic-pointer,
  -- storage-owner inserts/updates and concurrent authority changes during revalidation.
  for r in select c.oid,n.nspname,c.relname from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid=c.relnamespace
    where c.oid=any(v_relations) order by c.oid loop
    execute format('lock table only %I.%I in share row exclusive mode',r.nspname,r.relname);
  end loop;
  select jsonb_agg(to_jsonb(d) order by d.relation_oid,d.column_name nulls first)
    into v_current_plan from public.tenouttaten_management_delete_plan(p_kind,p_id) d;
  if v_plan is distinct from v_current_plan then
    raise exception using errcode='40001',message='Dependency schema changed. Request a new deletion preview.';
  end if;
  v_actor:=public.tenouttaten_management_delete_assert_admin();
  if p_kind='property' then
    select p.name,p.updated_at into v_name,v_updated from public.properties p where p.id=p_id for update;
  else
    -- Lock Auth metadata as well as the profile before the protected-identity recheck.
    perform 1 from auth.users u where u.id=p_id for update;
    select p.full_name,p.updated_at into v_name,v_updated from public.profiles p where p.id=p_id for update;
  end if;
  if not found then raise exception using errcode='P0002',message='The target was not found; nothing was deleted.'; end if;
  if p_expected is null or v_updated is distinct from p_expected then
    raise exception using errcode='40001',message='The target changed. Request a new deletion preview.';
  end if;
  if v_name is null or p_confirmation is distinct from v_name then
    raise exception using errcode='22023',message='Type the exact current name from the deletion preview.';
  end if;
  v_preview:=public.tenouttaten_management_delete_preview(p_kind,p_id);
  if (v_preview->>'can_delete')::boolean is distinct from true then
    raise exception using errcode='23503',message='This entity has dependencies. Nothing was deleted; archive or deactivate it instead.';
  end if;
  if p_kind='property' then
    delete from only public.properties where id=p_id and updated_at=p_expected and name=p_confirmation;
  else
    -- The sole cleaner DELETE is the exact Auth UUID. Native profiles_id_fkey does
    -- the one profile cascade; the catalog guard forbids all business side effects.
    delete from only auth.users where id=p_id;
  end if;
  get diagnostics v_count = row_count;
  if v_count<>1 or (p_kind='cleaner' and exists(select 1 from public.profiles where id=p_id)) then
    raise exception using errcode='40001',message='Exact deletion was not completed; the transaction was rolled back.';
  end if;
  -- Existing history is never erased. Store only safe deletion identity, not a row dump.
  insert into public.audit_log(actor_id,entity,entity_id,action,old_values,new_values)
    values(v_actor,case when p_kind='property' then 'properties' else 'profiles' end,p_id,'delete',
      jsonb_build_object('kind',p_kind,'id',p_id,'name',v_name),jsonb_build_object('deleted',true));
  return jsonb_build_object('ok',true,'kind',p_kind,'id',p_id,'deleted',true);
end;
$$;

revoke all on function public.tenouttaten_management_delete_assert_admin(),
  public.tenouttaten_management_delete_plan(text,uuid),
  public.tenouttaten_management_delete_preview(text,uuid),
  public.tenouttaten_management_delete(text,uuid,timestamptz,text)
  from public,anon,authenticated,service_role;
grant execute on function public.tenouttaten_management_delete_preview(text,uuid),
  public.tenouttaten_management_delete(text,uuid,timestamptz,text) to authenticated;
commit;
