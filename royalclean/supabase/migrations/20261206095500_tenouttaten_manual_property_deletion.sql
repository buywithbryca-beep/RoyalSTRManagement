-- APPLIED 2026-12-06 09:58:38 UTC to gshyqoxhlzlcscvpecah; actual migration receipt success=true. Do not replay.
-- Definitions only. No live entity, storage object or business history is removed by this migration.
-- Actual OPS catalog inspected 2026-12-06: rs_properties has NO is_manual/source_metadata columns.
-- Manual means no provider identity in the master/configuration, retained mappings or booking history.
-- Existing property/cleaner RPC signatures remain compatible. manual_property IDs are rs_properties IDs.
-- Manual delete additionally requires p_revision from the exact preview (all selected rows + blockers).
begin;

create function public.tenouttaten_manual_property_roots(p_id uuid)
returns table(delete_order integer,relation_oid oid,scope_sql text)
language sql volatile security definer set search_path = '' as $$
  select 5,'public.rs_properties'::regclass::oid,format('select s.* from public.rs_properties s where s.id=%L::uuid',p_id)
  union all select 4,'public.properties'::regclass::oid,format('select s.* from public.properties s where s.rs_property_id=%L::uuid',p_id)
  union all select 3,'public.templates'::regclass::oid,format('select s.* from public.templates s where s.property_id in (select p.id from public.properties p where p.rs_property_id=%L::uuid)',p_id)
  union all select 2,'public.template_sections'::regclass::oid,format('select s.* from public.template_sections s where s.template_id in (select t.id from public.templates t join public.properties p on p.id=t.property_id where p.rs_property_id=%L::uuid)',p_id)
  union all select 1,'public.template_items'::regclass::oid,format('select s.* from public.template_items s where s.section_id in (select ts.id from public.template_sections ts join public.templates t on t.id=ts.template_id join public.properties p on p.id=t.property_id where p.rs_property_id=%L::uuid)',p_id);
$$;

-- Only these exact native setup relationships may reference another selected row.
-- Every unknown inbound FK (including CASCADE/SET NULL and non-public schemas) blocks.
create function public.tenouttaten_manual_property_plan(p_id uuid)
returns table(relation_oid oid,relation_name text,column_name text,scope_sql text,blocks boolean)
language sql volatile security definer set search_path = '' as $$
  with roots as (select * from public.tenouttaten_manual_property_roots(p_id)),
  fk_checks as (
    select c.conrelid as relid,j.cols as col,
      format('select s.* from %I.%I s where exists(select 1 from (%s) t where %s)%s',sn.nspname,sc.relname,r.scope_sql,j.joins,
        case when permit.allowed then format(' and not exists(select 1 from (%s) chosen where chosen.id=s.id)',own.scope_sql) else '' end) as scope
    from roots r join pg_catalog.pg_constraint c on c.confrelid=r.relation_oid and c.contype='f' and c.conparentid=0
    join pg_catalog.pg_class sc on sc.oid=c.conrelid join pg_catalog.pg_namespace sn on sn.oid=sc.relnamespace
    left join roots own on own.relation_oid=c.conrelid
    cross join lateral (
      select string_agg(format('s.%I=t.%I',sa.attname,ta.attname),' and ' order by sk.ord) as joins,
        string_agg(sa.attname,',' order by sk.ord) as cols,
        string_agg(ta.attname,',' order by sk.ord) as target_cols
      from unnest(c.conkey) with ordinality sk(attnum,ord)
      join unnest(c.confkey) with ordinality tk(attnum,ord) on tk.ord=sk.ord
      join pg_catalog.pg_attribute sa on sa.attrelid=c.conrelid and sa.attnum=sk.attnum
      join pg_catalog.pg_attribute ta on ta.attrelid=c.confrelid and ta.attnum=tk.attnum
    ) j
    cross join lateral (select cardinality(c.conkey)=1 and j.target_cols='id' and own.relation_oid is not null and (
      (c.conrelid='public.properties'::regclass and c.confrelid='public.rs_properties'::regclass and c.conname='properties_rs_property_id_fkey' and j.cols='rs_property_id' and c.confdeltype='n') or
      (c.conrelid='public.templates'::regclass and c.confrelid='public.properties'::regclass and c.conname='templates_property_id_fkey' and j.cols='property_id' and c.confdeltype='c') or
      (c.conrelid='public.template_sections'::regclass and c.confrelid='public.templates'::regclass and c.conname='template_sections_template_id_fkey' and j.cols='template_id' and c.confdeltype='c') or
      (c.conrelid='public.template_items'::regclass and c.confrelid='public.template_sections'::regclass and c.conname='template_items_section_id_fkey' and j.cols='section_id' and c.confdeltype='c') or
      (c.conrelid='public.properties'::regclass and c.confrelid='public.templates'::regclass and c.conname='properties_default_template_id_fkey' and j.cols='default_template_id' and c.confdeltype='n')
    ) as allowed) permit
  ), semantic_checks as (
    select sc.oid as relid,a.attname as col,
      format('select s.* from %I.%I s where s.%I in (select t.id from (%s) t)',sn.nspname,sc.relname,a.attname,r.scope_sql) as scope
    from roots r cross join pg_catalog.pg_class sc join pg_catalog.pg_namespace sn on sn.oid=sc.relnamespace
    join pg_catalog.pg_attribute a on a.attrelid=sc.oid and a.attnum>0 and not a.attisdropped
    where sn.nspname='public' and sc.relkind in ('r','p') and a.atttypid='uuid'::regtype
      and a.attname=any(case r.relation_oid
        when 'public.rs_properties'::regclass then array['home_id','rs_property_id','master_property_id']
        when 'public.properties'::regclass then array['property_id','ops_property_id']
        when 'public.templates'::regclass then array['template_id','default_template_id']
        when 'public.template_sections'::regclass then array['section_id','source_section_id','template_section_id']
        else array['item_id','source_item_id','template_item_id'] end)
      and not exists(select 1 from pg_catalog.pg_constraint f where f.contype='f' and f.conrelid=sc.oid
        and a.attnum=any(f.conkey) and f.confrelid=r.relation_oid)
      and sc.oid<>'public.audit_log'::regclass
  ), checks as (select * from fk_checks union all select * from semantic_checks)
  select c.relid,format('%I.%I',n.nspname,sc.relname),c.col,c.scope,true
    from checks c join pg_catalog.pg_class sc on sc.oid=c.relid join pg_catalog.pg_namespace n on n.oid=sc.relnamespace
  union all
  select x.relid,format('%I.%I',n.nspname,sc.relname),null::text,null::text,false
    from (select relation_oid as relid from roots union select 'public.profiles'::regclass::oid
      union select 'public.audit_log'::regclass::oid union select 'public.jobs'::regclass::oid
      union select 'public.reservations'::regclass::oid union select 'storage.objects'::regclass::oid) x
    join pg_catalog.pg_class sc on sc.oid=x.relid join pg_catalog.pg_namespace n on n.oid=sc.relnamespace;
$$;

-- Retained audit mappings are evidence, not rows to erase. Include BOTH old/new values:
-- unlinking a listing, clearing a Hospitable ID, or cancelling a reservation cannot bypass protection.
create function public.tenouttaten_manual_property_history_ids(p_id uuid)
returns table(id uuid) language sql volatile security definer set search_path = '' as $$
  select p.id from public.properties p where p.rs_property_id=p_id
  union select a.entity_id from public.audit_log a where a.entity='properties'
    and (a.old_values->>'rs_property_id'=p_id::text or a.new_values->>'rs_property_id'=p_id::text);
$$;

-- No invented physical columns: JSON inspection covers future provenance additions too.
-- Unknown non-manual sources/foreign IDs fail closed rather than being called manual.
create function public.tenouttaten_manual_property_provider_marker(p_row jsonb)
returns boolean language sql immutable security definer set search_path = '' as $$
  select exists(select 1 from jsonb_each(coalesce(p_row,'{}'::jsonb)) e where
    (e.key ~* '(hospitable|airbnb)' and e.value not in ('null'::jsonb,'""'::jsonb,'false'::jsonb))
    or (e.key in ('source','external_source','provider','platform') and nullif(btrim(e.value #>> '{}'),'') is not null
      and lower(e.value #>> '{}') not in ('manual','native','royalstr','tenouttaten'))
    or (e.key='is_manual' and e.value is distinct from 'true'::jsonb)
    or (e.key in ('source_metadata','provider_metadata','metadata') and e.value not in ('null'::jsonb,'{}'::jsonb)
      and (e.value::text ~* '(airbnb|hospitable)' or e.key<>'metadata')));
$$;

create function public.tenouttaten_manual_property_preview(p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid; v_name text; v_updated timestamptz; v_master jsonb; v_dependencies jsonb:='[]';
  v_scope jsonb:='[]'; v_revision_rows jsonb:='[]'; v_rows jsonb; v_count bigint; v_total bigint:=0;
  v_history uuid[]; r record;
begin
  v_actor:=public.tenouttaten_management_delete_assert_admin();
  select p.name,p.updated_at,to_jsonb(p) into v_name,v_updated,v_master from public.rs_properties p where p.id=p_id;
  if not found then raise exception using errcode='P0002',message='The RoyalSTR master home was not found.'; end if;
  select array_agg(h.id order by h.id) into v_history from public.tenouttaten_manual_property_history_ids(p_id) h;
  if public.tenouttaten_manual_property_provider_marker(v_master) then
    v_dependencies:=v_dependencies||jsonb_build_array(jsonb_build_object('table','public.rs_properties','column','provider_source','count',1));
  end if;
  select count(*) into v_count from public.properties p where p.id=any(v_history)
    and public.tenouttaten_manual_property_provider_marker(to_jsonb(p));
  if v_count>0 then v_dependencies:=v_dependencies||jsonb_build_array(jsonb_build_object('table','public.properties','column','provider_source','count',v_count)); end if;
  -- Historical snapshots also protect a previously connected master/configuration.
  select count(*) into v_count from public.audit_log a where
    ((a.entity='properties' and a.entity_id=any(v_history)) or (a.entity='rs_properties' and a.entity_id=p_id))
    and (public.tenouttaten_manual_property_provider_marker(a.old_values) or public.tenouttaten_manual_property_provider_marker(a.new_values));
  if v_count>0 then v_dependencies:=v_dependencies||jsonb_build_array(jsonb_build_object('table','public.audit_log','column','provider_history','count',v_count)); end if;
  -- All history, including inactive/cancelled and formerly mapped configurations, blocks.
  select count(*) into v_count from public.reservations b where b.property_id=any(v_history);
  if v_count>0 then v_dependencies:=v_dependencies||jsonb_build_array(jsonb_build_object('table','public.reservations','column','historical_property_id','count',v_count)); end if;
  select count(*) into v_count from public.jobs j where j.property_id=any(v_history);
  if v_count>0 then v_dependencies:=v_dependencies||jsonb_build_array(jsonb_build_object('table','public.jobs','column','historical_property_id','count',v_count)); end if;
  -- Historical external configuration must not silently survive destruction of its master.
  select count(*) into v_count from public.properties p where p.id=any(v_history) and p.rs_property_id is distinct from p_id;
  if v_count>0 then v_dependencies:=v_dependencies||jsonb_build_array(jsonb_build_object('table','public.properties','column','historical_master_mapping','count',v_count)); end if;
  if nullif(btrim(v_master->>'cover_path'),'') is not null then
    v_dependencies:=v_dependencies||jsonb_build_array(jsonb_build_object('table','public.rs_properties','column','cover_path','count',1));
  end if;
  for r in select p.id,p.hospitable_property_id,p.default_template_id,p.cover_photo_path,p.photo_path
    from public.properties p where p.rs_property_id=p_id order by p.id loop
    if nullif(btrim(r.cover_photo_path),'') is not null or nullif(btrim(r.photo_path),'') is not null then
      v_dependencies:=v_dependencies||jsonb_build_array(jsonb_build_object('table','public.properties','column','stored_media','count',1));
    end if;
    if r.default_template_id is not null and not exists(select 1 from public.templates t where t.id=r.default_template_id and t.property_id=r.id) then
      v_dependencies:=v_dependencies||jsonb_build_array(jsonb_build_object('table','public.properties','column','shared_default_template_id','count',1));
    end if;
  end loop;
  select count(*) into v_count from storage.objects o where split_part(o.name,'/',1)=p_id::text or split_part(o.name,'/',1)=any(v_history::text[]);
  if v_count>0 then v_dependencies:=v_dependencies||jsonb_build_array(jsonb_build_object('table','storage.objects','column','property_path','count',v_count)); end if;
  -- No implicit property mapping repair or multi-configuration deletion.
  select count(*) into v_count from public.properties p where p.rs_property_id=p_id;
  if v_count>1 then v_dependencies:=v_dependencies||jsonb_build_array(jsonb_build_object('table','public.properties','column','ambiguous_master_mapping','count',v_count)); end if;
  for r in select d.relation_name,d.column_name,string_agg('('||d.scope_sql||')',' union ' order by d.scope_sql) as scope_sql
    from public.tenouttaten_manual_property_plan(p_id) d where d.blocks group by d.relation_name,d.column_name order by d.relation_name,d.column_name loop
    execute 'select count(*) from ('||r.scope_sql||') dependent' into v_count;
    if v_count>0 then v_dependencies:=v_dependencies||jsonb_build_array(jsonb_build_object('table',r.relation_name,'column',r.column_name,'count',v_count)); end if;
  end loop;
  for r in select roots.*,format('%I.%I',n.nspname,c.relname) as relation_name
    from public.tenouttaten_manual_property_roots(p_id) roots join pg_catalog.pg_class c on c.oid=roots.relation_oid
    join pg_catalog.pg_namespace n on n.oid=c.relnamespace order by roots.delete_order desc loop
    execute 'select count(*) from ('||r.scope_sql||') chosen' into v_count;
    v_total:=v_total+v_count;
    if v_total>500 then raise exception using errcode='54000',message='Deletion scope exceeds 500 setup rows; nothing can be deleted here.'; end if;
    execute 'select coalesce(jsonb_agg(to_jsonb(chosen) order by chosen.id),''[]''::jsonb) from ('||r.scope_sql||') chosen' into v_rows;
    v_revision_rows:=v_revision_rows||jsonb_build_array(jsonb_build_object('table',r.relation_name,'rows',v_rows));
    v_scope:=v_scope||jsonb_build_array(jsonb_build_object('table',r.relation_name,'count',v_count,'ids',
      (select coalesce(jsonb_agg(e->>'id' order by e->>'id'),'[]'::jsonb) from jsonb_array_elements(v_rows) e)));
  end loop;
  select coalesce(jsonb_agg(jsonb_build_object('table',d->>'table','column',d->>'column','count',(d->>'count')::bigint) order by d->>'table',d->>'column'),'[]'::jsonb)
    into v_dependencies from (select e->>'table' as tbl,e->>'column' as col,jsonb_build_object('table',e->>'table','column',e->>'column','count',sum((e->>'count')::bigint)) as d
      from jsonb_array_elements(v_dependencies) e group by e->>'table',e->>'column') grouped;
  return jsonb_build_object('kind','manual_property','id',p_id,'name',v_name,'updated_at',v_updated,
    'revision',md5(jsonb_build_object('rows',v_revision_rows,'dependencies',v_dependencies,'history',v_history)::text),
    'can_delete',jsonb_array_length(v_dependencies)=0,'dependencies',v_dependencies,'scope',v_scope,
    'warnings',jsonb_build_array('Irreversibly removes the selected manual RoyalSTR master home, its linked unused cleaning configuration and ONLY the checklist definitions listed in Exact deletion scope.',
      'Airbnb/Hospitable identities and retained provider/mapping history are protected. Reservations, jobs, walkthroughs, notes, evidence, access settings, other business references and stored media block deletion; none is deleted or unlinked.',
      'Audit history is retained. This is real deletion, not archival. Other RoyalSTR clients share this master directory.'));
end;
$$;

-- Extend the existing preview/plan dispatch without copying or weakening cleaner behavior.
-- The original four-argument mutation intentionally continues rejecting manual_property:
-- it cannot carry the mandatory full-scope revision. The five-argument overload is explicit.
do $migration$
declare v_definition text;
begin
  select pg_get_functiondef('public.tenouttaten_management_delete_preview(text,uuid)'::regprocedure) into v_definition;
  v_definition:=replace(v_definition,'begin'||chr(10),'begin'||chr(10)||'  if p_kind=''manual_property'' then return public.tenouttaten_manual_property_preview(p_id); end if;'||chr(10));
  execute v_definition;
  select pg_get_functiondef('public.tenouttaten_management_delete_plan(text,uuid)'::regprocedure) into v_definition;
  v_definition:=replace(v_definition,'begin'||chr(10),'begin'||chr(10)||'  if p_kind=''manual_property'' then return query select * from public.tenouttaten_manual_property_plan(p_id); return; end if;'||chr(10));
  -- Recursive catalog identifiers use C collation, unlike a bare NULL text seed.
  v_definition:=replace(v_definition,'select r.relid,null::text,format','select r.relid,null::text collate "C",format');
  v_definition:=replace(v_definition,'format(''s.id=%L::uuid'',p_id),','format(''s.id=%L::uuid'',p_id) collate "C",');
  v_definition:=replace(v_definition,'r.relid::regclass,p_id),','r.relid::regclass,p_id) collate "C",');
  execute v_definition;
  select pg_get_functiondef('public.tenouttaten_management_delete(text,uuid,timestamptz,text)'::regprocedure) into v_definition;
  v_definition:=replace(v_definition,'begin'||chr(10),'begin'||chr(10)||'  if p_kind=''manual_property'' then raise exception using errcode=''22023'',message=''Manual property deletion requires the five-argument exact-scope revision contract.''; end if;'||chr(10));
  -- Avoid collision with the original PL/pgSQL loop record r in the recursive CTE.
  v_definition:=replace(v_definition,'join relations r on r.relid=i.inhparent','join relations ancestor on ancestor.relid=i.inhparent');
  execute v_definition;
end;
$migration$;

create function public.tenouttaten_management_delete(p_kind text,p_id uuid,p_expected timestamptz,p_confirmation text,p_revision text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid; v_preview jsonb; v_plan jsonb; v_current_plan jsonb; v_relations oid[];
  v_name text; v_updated timestamptz; v_count bigint; v_expected_count bigint; v_deleted jsonb:='[]'; r record;
begin
  v_actor:=public.tenouttaten_management_delete_assert_admin();
  if p_kind is distinct from 'manual_property' then
    raise exception using errcode='22023',message='Use the existing four-argument deletion contract for property or cleaner.';
  end if;
  if p_revision is null or p_revision !~ '^[a-f0-9]{32}$' then
    raise exception using errcode='22023',message='A current exact-scope deletion revision is required.';
  end if;
  if current_setting('transaction_isolation')<>'read committed' then
    raise exception using errcode='25001',message='Deletion requires a fresh read-committed request.';
  end if;
  perform set_config('lock_timeout','3s',true);
  select jsonb_agg(to_jsonb(d) order by d.relation_oid,d.column_name nulls first,d.scope_sql) into v_plan
    from public.tenouttaten_management_delete_plan(p_kind,p_id) d;
  with recursive relations(relid) as (
    select distinct (d->>'relation_oid')::oid from jsonb_array_elements(v_plan) d
    union select i.inhrelid from pg_catalog.pg_inherits i join relations ancestor on ancestor.relid=i.inhparent
  ) select array_agg(relid order by relid) into v_relations from relations;
  if coalesce(cardinality(v_relations),0)=0 or cardinality(v_relations)>=150 then
    raise exception using errcode='54000',message='Dependency lock inventory exceeds its safe bound; nothing was deleted.';
  end if;
  for r in select c.oid,n.nspname,c.relname from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
    where c.oid=any(v_relations) order by c.oid loop
    execute format('lock table only %I.%I in share row exclusive mode',r.nspname,r.relname);
  end loop;
  select jsonb_agg(to_jsonb(d) order by d.relation_oid,d.column_name nulls first,d.scope_sql) into v_current_plan
    from public.tenouttaten_management_delete_plan(p_kind,p_id) d;
  if v_plan is distinct from v_current_plan then raise exception using errcode='40001',message='Dependency schema changed. Request a new preview.'; end if;
  -- SQL never silently skips partitions or executes unreviewed inherited delete behavior.
  if exists(select 1 from pg_catalog.pg_inherits i where i.inhparent in (select relation_oid from public.tenouttaten_manual_property_roots(p_id))) then
    raise exception using errcode='55000',message='Inherited setup tables require review; nothing was deleted.';
  end if;
  v_actor:=public.tenouttaten_management_delete_assert_admin();
  select p.name,p.updated_at into v_name,v_updated from public.rs_properties p where p.id=p_id for update;
  if not found then raise exception using errcode='P0002',message='The master home was not found; nothing was deleted.'; end if;
  if p_expected is null or v_updated is distinct from p_expected or p_confirmation is distinct from v_name then
    raise exception using errcode='40001',message='The home changed or its exact name was not confirmed. Request a new preview.';
  end if;
  v_preview:=public.tenouttaten_manual_property_preview(p_id);
  if v_preview->>'revision' is distinct from p_revision then raise exception using errcode='40001',message='Deletion scope changed. Request a new preview and confirm it again.'; end if;
  if (v_preview->>'can_delete')::boolean is distinct from true then raise exception using errcode='23503',message='Protected source or dependencies block deletion. Nothing was deleted.'; end if;
  -- Break only the private default-template cycle, AFTER exact-scope CAS and protection checks.
  -- No business pointer is cleared. Shared/default templates owned elsewhere already block.
  update public.properties set default_template_id=null where rs_property_id=p_id and default_template_id is not null;
  for r in select roots.*,format('%I.%I',n.nspname,c.relname) as relation_name
    from public.tenouttaten_manual_property_roots(p_id) roots join pg_catalog.pg_class c on c.oid=roots.relation_oid
    join pg_catalog.pg_namespace n on n.oid=c.relnamespace order by roots.delete_order loop
    select (e->>'count')::bigint into v_expected_count from jsonb_array_elements(v_preview->'scope') e where e->>'table'=r.relation_name;
    execute format('delete from only %s victim where victim.id in (select chosen.id from (%s) chosen)',r.relation_oid::regclass,r.scope_sql);
    get diagnostics v_count = row_count;
    if v_count is distinct from v_expected_count then raise exception using errcode='40001',message='Exact deletion count changed; the entire transaction was rolled back.'; end if;
    v_deleted:=v_deleted||jsonb_build_array(jsonb_build_object('table',r.relation_name,'count',v_count));
  end loop;
  if exists(select 1 from public.rs_properties where id=p_id) or exists(select 1 from public.properties where rs_property_id=p_id) then
    raise exception using errcode='40001',message='Canonical master deletion was not completed; transaction rolled back.';
  end if;
  insert into public.audit_log(actor_id,entity,entity_id,action,old_values,new_values)
    values(v_actor,'rs_properties',p_id,'delete',jsonb_build_object('kind',p_kind,'id',p_id,'name',v_name,'scope',v_preview->'scope'),jsonb_build_object('deleted',true,'revision',p_revision));
  return jsonb_build_object('ok',true,'kind',p_kind,'id',p_id,'deleted',true,'revision',p_revision,'scope',v_preview->'scope','deleted_counts',v_deleted);
end;
$$;

revoke all on function public.tenouttaten_manual_property_roots(uuid),public.tenouttaten_manual_property_plan(uuid),
  public.tenouttaten_manual_property_history_ids(uuid),public.tenouttaten_manual_property_provider_marker(jsonb),
  public.tenouttaten_manual_property_preview(uuid),public.tenouttaten_management_delete(text,uuid,timestamptz,text,text)
  from public,anon,authenticated,service_role;
grant execute on function public.tenouttaten_management_delete(text,uuid,timestamptz,text,text) to authenticated;
commit;
