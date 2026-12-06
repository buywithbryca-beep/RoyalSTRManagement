-- APPLIED 2026-12-06 08:09:39 UTC (success=true). Functions only; no reset executed or approved. Never execute reset without the user's exact preview approval.
-- EDGE CONTRACT (existing tenouttaten-internal endpoint, admin JWT required):
-- admin_reset_preview -> RPC tenouttaten_internal_reset_preview() using caller JWT.
-- Returns {version,actor_id,generated_at,expires_at,inventory,counts,blockers,warnings,hash}.
-- admin_reset_confirm body {manifest, confirmation:'RESET INTERNAL TESTS'}:
-- 1. RPC tenouttaten_internal_reset_freeze(p_manifest, p_confirmation) using caller JWT.
--    Returns {ok,freeze_id,manifest,storage_objects}. No storage deletion if blockers/stale.
-- 2. Service storage SDK remove ONLY returned storage_objects {bucket,path,id,row_hash}.
--    Never DELETE storage.objects via SQL; SQL does not delete stored binaries.
-- 3. RPC tenouttaten_internal_reset_commit(p_manifest,p_freeze_id) using caller JWT.
--    Independently re-derives scope, checks frozen metadata/CAS, requires every planned
--    storage object absent, then deletes only the exact native rows in one transaction.
-- 4. On any storage/finalize uncertainty return {ok:false,partial:true,freeze_id,
--    message,deleted_objects,failed_objects,manifest}; NO AUTO RETRY or unfreeze.
--    Frozen link.asset_sources['__tenouttaten_reset'] retains preview/phase for inspection.
-- Component consumes {data:<above>,error:null} or direct <above> through functions.invoke.
-- Native recorded-work protection remains the default. Its only exception is the exact
-- frozen internal manifest during this commit's own transaction, after inventory CAS
-- and storage absence checks. No role, client flag or GUC grants deletion authority.

begin;

create function public.tenouttaten_manager_assert_admin()
returns uuid language plpgsql stable security definer set search_path = '' as $$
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

create function public.tenouttaten_manager_review(p_job_id uuid,p_expected timestamptz,p_decision text,p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_actor uuid; j public.jobs; v_status public.job_status; v_note text := btrim(coalesce(p_note,''));
begin
  v_actor := public.tenouttaten_manager_assert_admin();
  if p_decision is null or p_decision not in ('approve','corrections') then
    raise exception using errcode='22023',message='Choose approve or corrections.';
  end if;
  if length(coalesce(p_note,''))>3000 then
    raise exception using errcode='22023',message='QC notes must not exceed 3000 characters.';
  end if;
  if p_decision='corrections' and v_note='' then
    raise exception using errcode='22023',message='Describe the corrections required before returning this clean.';
  end if;
  select * into j from public.jobs where id=p_job_id for update;
  if j.id is null then raise exception using errcode='P0002',message='The cleaning job was not found.'; end if;
  if p_expected is null or j.updated_at is distinct from p_expected then
    raise exception using errcode='40001',message='The job changed. Refresh its saved report before reviewing.';
  end if;
  if j.status<>'awaiting_qc' or j.submitted_at is null then
    raise exception using errcode='22023',message='Only an actual submitted awaiting-QC cleaning job can be reviewed.';
  end if;
  -- Session-capability QC stays separate. Normal manager QC does not reclassify internal tests.
  if exists(select 1 from public.tenouttaten_internal_sessions where job_id=j.id) then
    raise exception using errcode='42501',message='Use the scoped internal-session review for this test job.';
  end if;
  v_status := case when p_decision='approve' then 'approved'::public.job_status else 'corrections_required'::public.job_status end;
  -- Native jobs_audit records auth.uid() under the original authenticated admin JWT.
  -- No readiness, attendance, payment, booking, submitted evidence or checklist values are invented.
  update public.jobs set status=v_status,
    special_instructions=coalesce(special_instructions,'')||E'\n[Manager QC '||p_decision||' · '||v_actor::text||' · '||now()::text||'] '||v_note
    where id=j.id and updated_at=p_expected;
  if not found then raise exception using errcode='40001',message='The job changed. Refresh before reviewing.'; end if;
  if p_decision='corrections' then
    update public.job_sections set status='needs_attention',reopened_at=now() where job_id=j.id and mandatory;
  end if;
  return (select jsonb_build_object('ok',true,'job_id',id,'status',status,'updated_at',updated_at) from public.jobs where id=j.id);
end;
$$;

-- Never expose row contents such as door codes, capability hashes, SMS destinations or JWTs.
-- Fingerprints cover full actual records; keys and safe display labels identify the approved deletion.
create function public.tenouttaten_internal_reset_row(p_table text,p_row jsonb,p_keys text[])
returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('schema','public','table',p_table,
    'key',(select jsonb_object_agg(k,p_row->k order by k) from unnest(p_keys) k),
    'name',coalesce(p_row->>'name',p_row->>'title',p_row->>'room_label',p_table),
    'row_hash',encode(extensions.digest(p_row::text,'sha256'),'hex'));
$$;

-- A single exact identity projection, including native composite primary keys.
create function public.tenouttaten_internal_reset_key(p_relation oid,p_alias text)
returns text language plpgsql stable set search_path = '' as $$
declare v_expression text;
begin
  select 'jsonb_build_object('||string_agg(format('%L,%I.%I',a.attname,p_alias,a.attname),',' order by u.ord)||')'
    into v_expression from pg_index i cross join lateral unnest(i.indkey) with ordinality u(attnum,ord)
    join pg_attribute a on a.attrelid=i.indrelid and a.attnum=u.attnum
    where i.indrelid=p_relation and i.indisprimary;
  if v_expression is null then
    -- No deletion authority is derived from this fallback: it is for visible FK blocker identities only.
    return format('jsonb_build_object(''row_hash'',encode(extensions.digest(to_jsonb(%I)::text,''sha256''),''hex''))',p_alias);
  end if;
  return v_expression;
end;
$$;

create function public.tenouttaten_internal_reset_inventory()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid; p public.properties; h public.rs_properties; t public.templates;
  v_property uuid := '21a2b118-e252-4e7d-9ab0-a016c06b8d94';
  v_home uuid := 'f9a60cb1-c419-4955-886b-1579fa21e136';
  v_template uuid := '0f57e0a1-2899-42d8-b16e-ff7e360dd3ac';
  v_cleaners uuid[] := '{}'; v_links uuid[] := '{}'; v_sessions uuid[] := '{}'; v_jobs uuid[] := '{}';
  v_requests uuid[] := '{}'; v_observations uuid[] := '{}'; v_captures uuid[] := '{}';
  v_rows jsonb := '[]'; v_objects jsonb := '[]'; v_blockers jsonb := '[]'; v_text_logs jsonb := '[]';
  v_batch jsonb; v_predicate text; v_key text; v_table text; r record; f record;
  v_join text; v_count bigint; v_frozen jsonb; v_link_row jsonb; v_storage_paths jsonb := '[]';
begin
  v_actor := public.tenouttaten_manager_assert_admin();
  select * into p from public.properties where id=v_property;
  select * into h from public.rs_properties where id=v_home;
  select * into t from public.templates where id=v_template;
  if p.id is null then
    -- Never silently claim an empty reset while orphaned metadata exists.
    if exists(select 1 from public.tenouttaten_internal_links where property_id=v_property) or h.id is not null or t.id is not null then
      v_blockers := v_blockers||jsonb_build_array(jsonb_build_object('code','MISSING_TEST_PROPERTY','table','properties','key',jsonb_build_object('id',v_property),'message','Pinned test property is missing but linked home, template or invitations remain. Explicit setup/repair is required.'));
    end if;
  elsif not coalesce((p.is_demo and not p.make_cleans and p.hospitable_property_id is null
    and p.rs_property_id=v_home and p.default_template_id=v_template
    and p.name is not null and lower(btrim(p.name))='the seton social'
    and position('[TenOuttaTen internal testing]' in coalesce(p.notes,''))>0
    and h.id=v_home and lower(btrim(h.name))='the seton social'
    and t.id=v_template and t.property_id=p.id),false) then
    v_blockers := v_blockers||jsonb_build_array(jsonb_build_object('code','FIXTURE_IDENTITY_MISMATCH','table','properties','key',jsonb_build_object('id',v_property),'message','Pinned Seton property/home/template no longer match the designated non-Hospitable internal fixture. Nothing can be reset.'));
    return jsonb_build_object('rows',v_rows,'objects',v_objects,'text_test_logs',v_text_logs,'blockers',v_blockers);
  end if;

  select coalesce(array_agg(c.id order by c.id),'{}') into v_cleaners from public.profiles c join auth.users u on u.id=c.id
    where c.email='tenouttaten-internal@royalstr-ops.app' and c.full_name='TenOuttaTen Internal Testing'
      and c.role='cleaner' and c.active and not c.is_test and not c.must_change_password and c.phone is null
      and u.email=c.email and u.raw_app_meta_data->>'tenouttaten_internal_service'='true';
  select coalesce(array_agg(id order by id),'{}') into v_links from public.tenouttaten_internal_links
    where property_id=v_property and cleaner_id=any(v_cleaners);
  select coalesce(array_agg(s.id order by s.id),'{}'),coalesce(array_agg(j.id order by j.id),'{}')
    into v_sessions,v_jobs from public.tenouttaten_internal_sessions s
    join public.tenouttaten_internal_links l on l.id=s.link_id join public.jobs j on j.id=s.job_id
    where l.id=any(v_links) and j.external_source='seed' and j.external_id=s.id::text
      and j.property_id=v_property and j.cleaner_id=l.cleaner_id;
  select coalesce(array_agg(q.id order by q.id),'{}'),coalesce(array_agg(q.observation_id order by q.observation_id) filter(where q.observation_id is not null),'{}')
    into v_requests,v_observations from public.cleaner_analyzer_requests q
    where q.job_id=any(v_jobs) and q.cleaner_id=any(v_cleaners) and q.property_id=v_property and q.home_id=v_home;
  select coalesce(array_agg(c.id order by c.id),'{}') into v_captures from public.rs_captures c
    where c.property_id=v_home and c.created_by=any(v_cleaners)
      and exists(select 1 from public.cleaner_analyzer_media m where m.capture_id=c.id and m.request_id=any(v_requests));
  -- Submitted/GPS-clocked mapped tests use only the exact frozen-manifest guard below.
  -- Refuse positive-scope submissions that have crossed into actual monetary settlement.
  select coalesce(jsonb_agg(jsonb_build_object('code','MONETARY_HISTORY','table','jobs','key',jsonb_build_object('id',id),
    'message','This mapped job has monetary values or a paid marker; business history is protected.') order by id),'[]')
    into v_batch from public.jobs where id=any(v_jobs) and (paid_at is not null or payment_status::text<>'unpaid' or coalesce(fee,0)<>0 or additional_charges<>0);
  v_blockers := v_blockers||v_batch;

  -- Only this allowlist can become deletion authority. Shared/global templates are never selected.
  for r in select * from (values
    ('properties','id',format('id=%L::uuid',v_property)),
    ('rs_properties','id',format('id=%L::uuid',v_home)),
    ('templates','id',format('id=%L::uuid and property_id=%L::uuid',v_template,v_property)),
    ('template_sections','id',format('template_id=%L::uuid',v_template)),
    ('template_items','id',format('section_id in (select id from public.template_sections where template_id=%L::uuid)',v_template)),
    ('reference_photos','id',format('property_id=%L::uuid and section_id in (select id from public.template_sections where template_id=%L::uuid)',v_property,v_template)),
    ('rs_rooms','id',format('property_id=%L::uuid',v_home)),
    ('supply_items','id',format('property_id=%L::uuid',v_property)),
    ('property_access','property_id',format('property_id=%L::uuid',v_property)),
    ('property_guides','id',format('property_id=%L::uuid',v_property)),
    ('property_notes','id',format('property_id=%L::uuid',v_property)),
    ('property_team','property_id,cleaner_id',format('property_id=%L::uuid',v_property)),
    ('cleaning_section_rooms','property_id,template_section_id,rs_room_id',format('property_id=%L::uuid and rs_room_id in (select id from public.rs_rooms where property_id=%L::uuid) and template_section_id in (select id from public.template_sections where template_id=%L::uuid)',v_property,v_home,v_template)),
    ('tenouttaten_internal_links','id',format('id=any(%L::uuid[])',v_links)),
    ('tenouttaten_internal_sessions','id',format('id=any(%L::uuid[])',v_sessions)),
    ('tenouttaten_internal_uploads','id',format('session_id=any(%L::uuid[])',v_sessions)),
    ('jobs','id',format('id=any(%L::uuid[])',v_jobs)),
    ('job_sections','id',format('job_id=any(%L::uuid[])',v_jobs)),
    ('job_items','id',format('job_id=any(%L::uuid[])',v_jobs)),
    ('photos','id',format('job_id=any(%L::uuid[]) and property_id=%L::uuid',v_jobs,v_property)),
    ('issues','id',format('job_id=any(%L::uuid[]) and property_id=%L::uuid',v_jobs,v_property)),
    ('supply_counts','id',format('job_id=any(%L::uuid[])',v_jobs)),
    ('supply_runs','id',format('job_id=any(%L::uuid[]) and property_id=%L::uuid and cleaner_id=any(%L::uuid[]) and status::text=''rejected'' and paid_at is null and message_id is null',v_jobs,v_property,v_cleaners)),
    ('notifications','id',format('job_id=any(%L::uuid[])',v_jobs)),
    ('kdabra_checks','id',format('job_id=any(%L::uuid[]) and property_id=%L::uuid and reported_by=any(%L::uuid[])',v_jobs,v_property,v_cleaners)),
    ('cleaner_analyzer_requests','id',format('id=any(%L::uuid[])',v_requests)),
    ('cleaner_analyzer_media','capture_id',format('request_id=any(%L::uuid[]) and capture_id=any(%L::uuid[])',v_requests,v_captures)),
    ('rs_captures','id',format('id=any(%L::uuid[])',v_captures)),
    ('rs_observations','id',format('id=any(%L::uuid[]) and property_id=%L::uuid and created_by=any(%L::uuid[])',v_observations,v_home,v_cleaners)),
    ('issue_evidence','id',format('observation_id=any(%L::uuid[]) and issue_id in (select id from public.issues where job_id=any(%L::uuid[]) and property_id=%L::uuid)',v_observations,v_jobs,v_property))
  ) x(table_name,key_names,predicate)
  loop
    if p.id is null then continue; end if;
    execute format('select count(*) from public.%I where %s',r.table_name,r.predicate) into v_count;
    if v_count>20000 then raise exception using errcode='54000',message='Reset inventory exceeds its safe 20000-row per-category bound. No truncated preview was returned.'; end if;
    -- Freeze metadata is not deletion data; normalize it to the exact original link snapshot.
    if r.table_name='tenouttaten_internal_links' then
      for f in select to_jsonb(l) as value from public.tenouttaten_internal_links l where id=any(v_links) order by id loop
        v_link_row:=f.value; v_frozen:=v_link_row->'asset_sources'->'__tenouttaten_reset';
        if v_frozen is not null then
          v_link_row:=jsonb_set(v_link_row,'{active}',v_frozen->'previous_active');
          v_link_row:=jsonb_set(v_link_row,'{asset_sources}',(v_link_row->'asset_sources')-'__tenouttaten_reset');
        end if;
        v_rows:=v_rows||jsonb_build_array(public.tenouttaten_internal_reset_row(r.table_name,v_link_row,array['id']));
      end loop;
    else
      execute format('select coalesce(jsonb_agg(public.tenouttaten_internal_reset_row(%L,to_jsonb(x),%L::text[]) order by to_jsonb(x)::text),''[]'') from public.%I x where %s',r.table_name,string_to_array(r.key_names,','),r.table_name,r.predicate) into v_batch;
      v_rows:=v_rows||v_batch;
    end if;
  end loop;

  select coalesce(jsonb_agg(jsonb_build_object('session_id',s.id,'attempt_id',e.value->>'id','ordinal',e.ord,'at',e.value->>'at','state',e.value->>'state',
    'row_hash',encode(extensions.digest(e.value::text,'sha256'),'hex')) order by s.id,e.ord),'[]') into v_text_logs
    from public.tenouttaten_internal_sessions s cross join lateral jsonb_array_elements(s.sms_attempts) with ordinality e(value,ord) where s.id=any(v_sessions);

  -- Exact native paths and reservation-ledger objects; no owner-folder wildcard deletion.
  select coalesce(jsonb_agg(distinct jsonb_build_object('bucket',x.bucket,'path',x.path)),'[]') into v_storage_paths from (
    select u.bucket,u.path from public.tenouttaten_internal_uploads u where u.session_id=any(v_sessions)
    union select 'job-photos',storage_path from public.photos where job_id=any(v_jobs) and property_id=v_property
    union select 'receipts',item_photo_path from public.supply_runs where job_id=any(v_jobs) and property_id=v_property
    union select 'receipts',receipt_photo_path from public.supply_runs where job_id=any(v_jobs) and property_id=v_property
    union select 'rs-media',storage_path from public.rs_captures where id=any(v_captures)
    union select 'reference-photos',storage_path from public.reference_photos where property_id=v_property and section_id in(select id from public.template_sections where template_id=v_template)
    union select 'reference-photos',photo_path from public.properties where id=v_property
    union select 'reference-photos',photo_path from public.property_notes where property_id=v_property
    union select 'rs-media',cover_path from public.rs_properties where id=v_home
    union select 'job-photos',photo_path from public.kdabra_checks where job_id=any(v_jobs) and property_id=v_property
    union select 'job-photos',video_path from public.kdabra_checks where job_id=any(v_jobs) and property_id=v_property
  ) x where x.path is not null and x.path<>'';
  select coalesce(jsonb_agg(jsonb_build_object('bucket',o.bucket_id,'path',o.name,'id',o.id,
    'row_hash',encode(extensions.digest((to_jsonb(o)-'last_accessed_at')::text,'sha256'),'hex'),
    'size_bytes',o.metadata->'size') order by o.bucket_id,o.name,o.id),'[]') into v_objects from storage.objects o
    where exists(select 1 from jsonb_array_elements(v_storage_paths) a where a->>'bucket'=o.bucket_id and a->>'path'=o.name);
  -- Private Seton property/job namespaces with unregistered objects are not silently skipped.
  select coalesce(jsonb_agg(jsonb_build_object('code','UNMAPPED_STORAGE','table','storage.objects','key',jsonb_build_object('id',o.id),
    'bucket',o.bucket_id,'path',o.name,'message','Object is inside a test namespace but lacks an exact native/ledger association. It is NOT approved for deletion.') order by o.bucket_id,o.name),'[]') into v_batch
    from storage.objects o where ((o.bucket_id='reference-photos' and split_part(o.name,'/',1)=v_property::text)
      or (o.bucket_id='job-photos' and split_part(o.name,'/',1)=any(v_jobs::text[]))
      or (o.bucket_id='rs-media' and split_part(o.name,'/',1)='cleaning' and split_part(o.name,'/',2)=any(v_jobs::text[])))
      and not exists(select 1 from jsonb_array_elements(v_objects) a where a->>'id'=o.id::text);
  v_blockers:=v_blockers||v_batch;
  if p.cover_photo_path is not null then
    v_blockers:=v_blockers||jsonb_build_array(jsonb_build_object('code','UNVERIFIED_COVER_BUCKET','table','properties','key',jsonb_build_object('id',p.id),'path',p.cover_photo_path,'message','Legacy cover-photo bucket ownership is not proven; manual verification required.'));
  end if;

  -- Every inbound FK is inspected, including ON DELETE CASCADE / SET NULL. Unlisted rows
  -- become blockers; native cascades must never silently erase or unlink business records.
  for r in select c.oid,c.conname,c.conkey,c.confkey,c.conrelid,c.confrelid,sn.nspname as source_schema,sc.relname as source_table,
      tn.nspname as target_schema,tc.relname as target_table
    from pg_constraint c join pg_class sc on sc.oid=c.conrelid join pg_namespace sn on sn.oid=sc.relnamespace
    join pg_class tc on tc.oid=c.confrelid join pg_namespace tn on tn.oid=tc.relnamespace
    where c.contype='f' and tn.nspname='public' and exists(select 1 from jsonb_array_elements(v_rows) x where x->>'table'=tc.relname)
    order by sn.nspname,sc.relname,c.conname
  loop
    select string_agg(format('s.%I=t.%I',sa.attname,ta.attname),' and ' order by sk.ord) into v_join
      from unnest(r.conkey) with ordinality sk(attnum,ord) join unnest(r.confkey) with ordinality tk(attnum,ord) on tk.ord=sk.ord
      join pg_attribute sa on sa.attrelid=r.conrelid and sa.attnum=sk.attnum
      join pg_attribute ta on ta.attrelid=r.confrelid and ta.attnum=tk.attnum;
    execute format('select coalesce(jsonb_agg(distinct jsonb_build_object(''code'',''UNLISTED_FK_DEPENDENCY'',''constraint'',%L,''table'',%L,''key'',%s,''target_table'',%L,''message'',''Unlisted dependent record would be deleted, unlinked or prevent deletion. Reset is blocked.'')),''[]'') from %I.%I s join %I.%I t on %s where exists(select 1 from jsonb_array_elements($1) x where x->>''table''=%L and x->''key''=%s) and not exists(select 1 from jsonb_array_elements($1) x where x->>''schema''=%L and x->>''table''=%L and x->''key''=%s)',
      r.conname,r.source_schema||'.'||r.source_table,public.tenouttaten_internal_reset_key(r.conrelid,'s'),r.target_table,
      r.source_schema,r.source_table,r.target_schema,r.target_table,v_join,r.target_table,public.tenouttaten_internal_reset_key(r.confrelid,'t'),r.source_schema,r.source_table,public.tenouttaten_internal_reset_key(r.conrelid,'s')) using v_rows into v_batch;
    v_blockers:=v_blockers||v_batch;
  end loop;

  -- RS and other native systems also use semantic pointers without declared FKs.
  -- Scan every public base table with a recognized pointer; any unlisted touching record blocks.
  for r in select c.oid,c.relname,string_agg(case a.attname
      when 'property_id' then format('(to_jsonb(s)->>''property_id'') in (%L,%L)',v_property::text,v_home::text)
      when 'home_id' then format('(to_jsonb(s)->>''home_id'')=%L',v_home::text)
      when 'job_id' then format('(to_jsonb(s)->>''job_id'')=any(%L::text[])',v_jobs::text[])
      when 'capture_id' then format('(to_jsonb(s)->>''capture_id'')=any(%L::text[])',v_captures::text[])
      when 'observation_id' then format('(to_jsonb(s)->>''observation_id'')=any(%L::text[])',v_observations::text[])
      when 'request_id' then format('(to_jsonb(s)->>''request_id'')=any(%L::text[])',v_requests::text[])
      end,' or ' order by a.attname) as predicate
    from pg_class c join pg_namespace n on n.oid=c.relnamespace join pg_attribute a on a.attrelid=c.oid and a.attnum>0 and not a.attisdropped
    where n.nspname='public' and c.relkind='r' and a.attname in ('property_id','home_id','job_id','capture_id','observation_id','request_id')
      -- Existing audit_log is retained, never deleted. Exclude its semantic pointers
      -- only if it has NO FK to any deletion target; the preceding FK scan is unchanged.
      and not (c.relname='audit_log' and not exists(select 1 from pg_constraint af
        join pg_class at on at.oid=af.confrelid join pg_namespace an on an.oid=at.relnamespace
        where af.contype='f' and af.conrelid=c.oid and an.nspname='public'
          and exists(select 1 from jsonb_array_elements(v_rows) ar where ar->>'table'=at.relname)))
    group by c.oid,c.relname order by c.relname
  loop
    execute format('select coalesce(jsonb_agg(jsonb_build_object(''code'',''UNMAPPED_NATIVE_RECORD'',''table'',%L,''key'',%s,''message'',''Native property/job/RS record is outside positively mapped internal provenance. It is preserved and blocks reset.'') order by %s::text),''[]'') from public.%I s where (%s) and not exists(select 1 from jsonb_array_elements($1) x where x->>''table''=%L and x->''key''=%s)',
      r.relname,public.tenouttaten_internal_reset_key(r.oid,'s'),public.tenouttaten_internal_reset_key(r.oid,'s'),r.relname,r.predicate,r.relname,public.tenouttaten_internal_reset_key(r.oid,'s')) using v_rows into v_batch;
    v_blockers:=v_blockers||v_batch;
  end loop;

  -- Detect shared object references even without FKs to storage.objects. No shared binary deletion.
  for r in select c.oid,c.relname,a.attname from pg_class c join pg_namespace n on n.oid=c.relnamespace
    join pg_attribute a on a.attrelid=c.oid and a.attnum>0 and not a.attisdropped
    where n.nspname='public' and c.relkind='r' and a.attname in ('storage_path','photo_path','cover_path','cover_photo_path','item_photo_path','receipt_photo_path','video_path')
    order by c.relname,a.attname
  loop
    execute format('select coalesce(jsonb_agg(jsonb_build_object(''code'',''SHARED_STORAGE_REFERENCE'',''table'',%L,''key'',%s,''path'',s.%I,''message'',''An unlisted native record references a planned storage path. Shared objects cannot be deleted.'')),''[]'') from public.%I s where exists(select 1 from jsonb_array_elements($2) o where o->>''path''=s.%I) and not exists(select 1 from jsonb_array_elements($1) x where x->>''table''=%L and x->''key''=%s)',
      r.relname,public.tenouttaten_internal_reset_key(r.oid,'s'),r.attname,r.relname,r.attname,r.relname,public.tenouttaten_internal_reset_key(r.oid,'s')) using v_rows,v_objects into v_batch;
    v_blockers:=v_blockers||v_batch;
  end loop;
  select coalesce(jsonb_agg(x order by x->>'table',(x->'key')::text),'[]') into v_rows from jsonb_array_elements(v_rows) x;
  select coalesce(jsonb_agg(x order by x::text),'[]') into v_blockers from (select distinct value as x from jsonb_array_elements(v_blockers)) d;
  if jsonb_array_length(v_rows)+jsonb_array_length(v_objects)+jsonb_array_length(v_blockers)>50000 then
    raise exception using errcode='54000',message='Complete reset inventory is too large for safe review. No truncated manifest was issued.';
  end if;
  return jsonb_build_object('rows',v_rows,'objects',v_objects,'text_test_logs',v_text_logs,'blockers',v_blockers);
end;
$$;

create function public.tenouttaten_internal_reset_preview()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_actor uuid; v_inventory jsonb; v_manifest jsonb; v_counts jsonb; v_partial jsonb;
begin
  v_actor:=public.tenouttaten_manager_assert_admin();
  v_inventory:=public.tenouttaten_internal_reset_inventory();
  select coalesce(jsonb_object_agg(table_name,n order by table_name),'{}') into v_counts
    from (select x->>'table' as table_name,count(*) as n from jsonb_array_elements(v_inventory->'rows') x group by x->>'table') c;
  if jsonb_array_length(v_inventory->'rows')>0 and not exists(select 1 from jsonb_array_elements(v_inventory->'rows') x where x->>'table'='tenouttaten_internal_links') then
    v_inventory:=jsonb_set(v_inventory,'{blockers}',(v_inventory->'blockers')||jsonb_build_array(jsonb_build_object('code','NO_FREEZE_ANCHOR','table','tenouttaten_internal_links','key','{}'::jsonb,'message','No positively identified internal invitation exists to retain a durable freeze receipt. Explicit fixture repair is required.')));
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('code','RESET_ALREADY_FROZEN','table','tenouttaten_internal_links','key',jsonb_build_object('id',id),
    'message','A prior reset is frozen or partial. Inspect its retained manifest and actual storage outcomes. Do not retry or unfreeze automatically.',
    'freeze_id',asset_sources->'__tenouttaten_reset'->>'freeze_id','phase',asset_sources->'__tenouttaten_reset'->>'phase',
    'manifest_hash',asset_sources->'__tenouttaten_reset'->'manifest'->>'hash') order by id),'[]') into v_partial
    from public.tenouttaten_internal_links where property_id='21a2b118-e252-4e7d-9ab0-a016c06b8d94' and asset_sources ? '__tenouttaten_reset';
  v_inventory:=jsonb_set(v_inventory,'{blockers}',(v_inventory->'blockers')||v_partial);
  v_manifest:=jsonb_build_object('version',1,'actor_id',v_actor,'generated_at',now(),'expires_at',now()+interval '10 minutes',
    'inventory',v_inventory,'counts',v_counts||jsonb_build_object('storage_objects',jsonb_array_length(v_inventory->'objects'),'text_test_logs',jsonb_array_length(v_inventory->'text_test_logs')),
    'blockers',v_inventory->'blockers','warnings',jsonb_build_array(
      'Deletes only the exact listed native records and private storage objects. Hospitable bookings, business history, global/shared templates and the marked service Auth/profile identity remain untouched.',
      'All listed internal invitation links and sessions will be invalidated. The Seton test property, linked home and property-specific checklist will be permanently removed. A new internal session requires explicit setup; old links will not be silently restored.',
      'Storage and database deletion cannot be one atomic transaction. A failed or uncertain storage/finalize phase leaves links frozen with the exact manifest retained. No automatic retry or automatic unfreeze is allowed.',
      'Already issued signed upload links and in-flight native requests cannot be revoked atomically here. Any changed record or added object forces a new preview. Partial failures must remain visible; external provider SMS logs and existing native audit history are retained.',
      'The native recorded-work deletion guard is preserved except for exact manifest-listed internal test jobs during the validated reset commit transaction. Monetary history remains protected.'));
  return v_manifest||jsonb_build_object('hash',encode(extensions.digest(v_manifest::text,'sha256'),'hex'));
end;
$$;

create function public.tenouttaten_internal_reset_validate(p_manifest jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid; v_generated timestamptz; v_expiry timestamptz;
begin
  v_actor:=public.tenouttaten_manager_assert_admin();
  if p_manifest is null or jsonb_typeof(p_manifest)<>'object' or p_manifest->>'version'<>'1'
    or p_manifest->>'actor_id' is distinct from v_actor::text
    or p_manifest->>'hash' is distinct from encode(extensions.digest((p_manifest-'hash')::text,'sha256'),'hex') then
    raise exception using errcode='22023',message='Reset manifest is invalid. Request a fresh actual preview.';
  end if;
  v_generated:=(p_manifest->>'generated_at')::timestamptz;
  v_expiry:=(p_manifest->>'expires_at')::timestamptz;
  if v_generated is null or v_expiry is null or v_generated>now() or v_expiry<=now()
    or v_expiry>v_generated+interval '10 minutes' or v_generated<now()-interval '10 minutes' then
    raise exception using errcode='40001',message='Reset preview has expired. Request a new preview and review its exact objects.';
  end if;
  if p_manifest->'blockers' is distinct from '[]'::jsonb or p_manifest->'inventory'->'blockers' is distinct from '[]'::jsonb then
    raise exception using errcode='23503',message='Reset preview has blockers. Nothing may be deleted.';
  end if;
end;
$$;

-- This is the only privileged reader used by the otherwise SECURITY INVOKER native
-- trigger. Direct invocation cannot mark/freeze anything or authorize another transaction.
create function public.tenouttaten_internal_reset_job_delete_allowed(p_job public.jobs)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_actor uuid:=auth.uid(); l public.tenouttaten_internal_links; v_marker jsonb;
  v_manifest jsonb; v_original_link jsonb;
begin
  if pg_trigger_depth()<>1 or v_actor is null
    or coalesce(auth.jwt()->>'role','')<>'authenticated'
    or not exists(select 1 from public.profiles where id=v_actor and role='admin' and active)
    or not coalesce(public.is_admin(),false)
    or p_job.property_id is distinct from '21a2b118-e252-4e7d-9ab0-a016c06b8d94'::uuid
    or p_job.external_source is distinct from 'seed' or p_job.external_id is null
    or p_job.paid_at is not null or p_job.payment_status::text is distinct from 'unpaid'
    or coalesce(p_job.fee,0)<>0 or coalesce(p_job.additional_charges,0)<>0 then
    return false;
  end if;
  -- Actual hidden service identity, not a profile label or client-supplied metadata.
  if not exists(select 1 from public.profiles c join auth.users u on u.id=c.id
    where c.id=p_job.cleaner_id and c.email='tenouttaten-internal@royalstr-ops.app'
      and c.full_name='TenOuttaTen Internal Testing' and c.role='cleaner' and c.active
      and not c.is_test and not c.must_change_password and c.phone is null
      and u.email=c.email and u.raw_app_meta_data->>'tenouttaten_internal_service'='true') then
    return false;
  end if;
  for l in select * from public.tenouttaten_internal_links
    where property_id=p_job.property_id and cleaner_id=p_job.cleaner_id and not active
      and asset_sources ? '__tenouttaten_reset'
  loop
    v_marker:=l.asset_sources->'__tenouttaten_reset';
    if v_marker->>'operation' is distinct from 'exact_reset_commit'
      or v_marker->>'phase' is distinct from 'db_finalizing'
      or v_marker->>'transaction_id' is distinct from txid_current()::text
      or v_marker->>'actor_id' is distinct from v_actor::text
      or v_marker->>'freeze_id' is null then continue; end if;
    v_manifest:=v_marker->'manifest';
    perform public.tenouttaten_internal_reset_validate(v_manifest);
    if (v_manifest->>'expires_at')::timestamptz<=clock_timestamp()
      or v_marker->>'database_inventory_hash' is distinct from
        encode(extensions.digest(((v_manifest->'inventory')-'objects')::text,'sha256'),'hex') then
      continue;
    end if;
    v_original_link:=jsonb_set(to_jsonb(l),'{active}',v_marker->'previous_active');
    v_original_link:=jsonb_set(v_original_link,'{asset_sources}',l.asset_sources-'__tenouttaten_reset');
    if exists(select 1 from jsonb_array_elements(v_manifest->'inventory'->'rows') x
        where x->>'schema'='public' and x->>'table'='tenouttaten_internal_links'
          and x->'key'=jsonb_build_object('id',l.id)
          and x->>'row_hash'=encode(extensions.digest(v_original_link::text,'sha256'),'hex'))
      -- Sessions must be deleted before jobs for their native FK. The exact retained
      -- session key was mapped and CAS-checked before deletion in this transaction.
      and exists(select 1 from jsonb_array_elements(v_manifest->'inventory'->'rows') x
        where x->>'schema'='public' and x->>'table'='tenouttaten_internal_sessions'
          and x->'key'->>'id'=p_job.external_id)
      and exists(select 1 from jsonb_array_elements(v_manifest->'inventory'->'rows') x
        where x->>'schema'='public' and x->>'table'='jobs'
          and x->'key'=jsonb_build_object('id',p_job.id)
          and x->>'row_hash'=encode(extensions.digest(to_jsonb(p_job)::text,'sha256'),'hex')) then
      return true;
    end if;
  end loop;
  return false;
end;
$$;

create or replace function public.block_locked_job_delete()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if old.status in ('awaiting_qc','corrections_required','approved','not_guest_ready') or old.checked_in_at is not null then
    if old.property_id='21a2b118-e252-4e7d-9ab0-a016c06b8d94'::uuid and old.external_source='seed' then
      if public.tenouttaten_internal_reset_job_delete_allowed(old) then return old; end if;
    end if;
    raise exception 'Jobs with recorded work cannot be deleted. Cancel or correct them instead.';
  end if;
  return old;
end;
$$;

-- Defense in depth: keep the existing zero-client-policy boundary. An OPS admin JWT
-- must never directly forge a db_finalizing marker, even with a guessed transaction ID.
revoke all on public.tenouttaten_internal_links from public,anon,authenticated;

create function public.tenouttaten_internal_reset_freeze(p_manifest jsonb,p_confirmation text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_actor uuid; v_current jsonb; v_freeze uuid:=gen_random_uuid(); v_link uuid; v_marker jsonb; v_count integer:=0;
begin
  v_actor:=public.tenouttaten_manager_assert_admin();
  if p_confirmation is distinct from 'RESET INTERNAL TESTS' then
    raise exception using errcode='22023',message='Type RESET INTERNAL TESTS after reviewing every actual manifest category.';
  end if;
  perform public.tenouttaten_internal_reset_validate(p_manifest);
  perform pg_advisory_xact_lock(hashtextextended('tenouttaten_internal_reset',0));
  -- Lock actual invitation rows first, matching bootstrap's native serialization point.
  perform 1 from public.tenouttaten_internal_links
    where property_id='21a2b118-e252-4e7d-9ab0-a016c06b8d94' order by id for update;
  v_current:=public.tenouttaten_internal_reset_inventory();
  if v_current is distinct from p_manifest->'inventory' then
    raise exception using errcode='40001',message='Internal records or storage scope changed. Nothing was frozen or deleted. Request a fresh preview.';
  end if;
  if v_current->'blockers' is distinct from '[]'::jsonb then
    raise exception using errcode='23503',message='Current reset scope has blockers; no storage deletion is permitted.';
  end if;
  for v_link in select (x->'key'->>'id')::uuid from jsonb_array_elements(v_current->'rows') x where x->>'table'='tenouttaten_internal_links' order by x->'key'->>'id' loop
    if exists(select 1 from public.tenouttaten_internal_links where id=v_link and asset_sources ? '__tenouttaten_reset') then
      raise exception using errcode='40001',message='A prior reset remains frozen or partial. Inspect its retained receipt; do not retry automatically.';
    end if;
    select jsonb_build_object('freeze_id',v_freeze,'actor_id',v_actor,'frozen_at',now(),'phase','frozen_pending_storage',
      'previous_active',active,'manifest',p_manifest) into v_marker from public.tenouttaten_internal_links where id=v_link;
    update public.tenouttaten_internal_links set active=false,
      asset_sources=asset_sources||jsonb_build_object('__tenouttaten_reset',v_marker) where id=v_link;
    v_count:=v_count+1;
  end loop;
  if v_count=0 then raise exception using errcode='40001',message='No scoped internal invitation can retain a durable freeze receipt. No deletion was authorized.'; end if;
  return jsonb_build_object('ok',true,'freeze_id',v_freeze,'manifest',p_manifest,'storage_objects',v_current->'objects',
    'message','Internal invitation links are frozen. Delete only these exact storage objects through the Storage API, then finalize. Never retry automatically.');
end;
$$;

create function public.tenouttaten_internal_reset_commit(p_manifest jsonb,p_freeze_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_actor uuid; v_current jsonb; v_marker jsonb; v_link uuid; v_table text; v_key text; v_predicate text;
  v_rows jsonb; v_receipt jsonb:='[]'; v_count bigint; v_expected bigint; v_anchor_count integer:=0;
begin
  v_actor:=public.tenouttaten_manager_assert_admin();
  perform public.tenouttaten_internal_reset_validate(p_manifest);
  if p_freeze_id is null then raise exception using errcode='22023',message='An exact frozen reset receipt is required.'; end if;
  perform pg_advisory_xact_lock(hashtextextended('tenouttaten_internal_reset',0));
  -- Serialize native mutations and FK inserts for the brief database-finalize transaction.
  -- These are locks only, never schema changes. Storage remains independently non-atomic.
  for v_table in select distinct x->>'table' from jsonb_array_elements(p_manifest->'inventory'->'rows') x order by 1 loop
    if v_table not in ('properties','rs_properties','templates','template_sections','template_items','reference_photos','rs_rooms',
      'supply_items','property_access','property_guides','property_notes','property_team','cleaning_section_rooms',
      'tenouttaten_internal_links','tenouttaten_internal_sessions','tenouttaten_internal_uploads','jobs','job_sections','job_items',
      'photos','issues','supply_counts','supply_runs','notifications','kdabra_checks','cleaner_analyzer_requests','cleaner_analyzer_media',
      'rs_captures','rs_observations','issue_evidence') then
      raise exception using errcode='42501',message='Manifest contains an unauthorized native table.';
    end if;
    execute format('lock table public.%I in share row exclusive mode',v_table);
  end loop;
  for v_link in select (x->'key'->>'id')::uuid from jsonb_array_elements(p_manifest->'inventory'->'rows') x where x->>'table'='tenouttaten_internal_links' order by x->'key'->>'id' loop
    select asset_sources->'__tenouttaten_reset' into v_marker from public.tenouttaten_internal_links where id=v_link and not active for update;
    if v_marker is null or v_marker->>'freeze_id' is distinct from p_freeze_id::text
      or v_marker->>'actor_id' is distinct from v_actor::text or v_marker->'manifest' is distinct from p_manifest
      or v_marker->>'phase' is distinct from 'frozen_pending_storage' then
      raise exception using errcode='40001',message='Frozen reset receipt does not match. Preserve the partial state for inspection; do not retry automatically.';
    end if;
    v_anchor_count:=v_anchor_count+1;
  end loop;
  if v_anchor_count=0 then raise exception using errcode='40001',message='Frozen invitation receipt is missing.'; end if;
  v_current:=public.tenouttaten_internal_reset_inventory();
  -- Object absence must be established from actual storage metadata after API deletion.
  if v_current->'objects' is distinct from '[]'::jsonb then
    raise exception using errcode='40001',message='Some planned storage objects remain or changed. Database cleanup was not performed; links stay frozen.';
  end if;
  if (v_current-'objects') is distinct from ((p_manifest->'inventory')-'objects') then
    raise exception using errcode='40001',message='Native records or scope changed after freeze. Database cleanup was not performed; partial state remains visible.';
  end if;
  if v_current->'blockers' is distinct from '[]'::jsonb then
    raise exception using errcode='23503',message='A native dependency now blocks cleanup; no database rows were deleted.';
  end if;
  -- Only this trusted commit can set the native guard's authorization phase, and only
  -- after actual inventory CAS/storage absence under the table locks above. Links are
  -- retained until AFTER jobs, so the trigger can inspect this exact durable manifest.
  update public.tenouttaten_internal_links l set asset_sources=jsonb_set(l.asset_sources,
    '{__tenouttaten_reset}',(l.asset_sources->'__tenouttaten_reset')||jsonb_build_object(
      'operation','exact_reset_commit','phase','db_finalizing','transaction_id',txid_current()::text,
      'database_inventory_hash',encode(extensions.digest((v_current-'objects')::text,'sha256'),'hex')))
    where exists(select 1 from jsonb_array_elements(v_current->'rows') x
      where x->>'table'='tenouttaten_internal_links' and x->'key'=jsonb_build_object('id',l.id));
  get diagnostics v_count=row_count;
  if v_count<>v_anchor_count then raise exception using errcode='40001',message='Frozen authorization anchors changed.'; end if;
  v_rows:=v_current->'rows';
  -- Break only the listed fixture's own nullable default-template cycle. Original row was CAS-checked.
  update public.properties set default_template_id=null where id='21a2b118-e252-4e7d-9ab0-a016c06b8d94'
    and exists(select 1 from jsonb_array_elements(v_rows) x where x->>'table'='properties' and x->'key'->>'id'=properties.id::text);
  -- Explicit child-before-parent deletion. No CASCADE statement and no foreign business mutation.
  foreach v_table in array array['tenouttaten_internal_uploads','cleaner_analyzer_media','issue_evidence','cleaner_analyzer_requests',
    'rs_observations','rs_captures','notifications','kdabra_checks','supply_counts','supply_runs','photos','issues','job_items','job_sections',
    'tenouttaten_internal_sessions','jobs','tenouttaten_internal_links','reference_photos','template_items','cleaning_section_rooms',
    'property_team','property_access','property_guides','property_notes','supply_items','template_sections','templates','properties','rs_rooms','rs_properties']
  loop
    select count(*) into v_expected from jsonb_array_elements(v_rows) x where x->>'table'=v_table;
    if v_expected=0 then continue; end if;
    v_key:=public.tenouttaten_internal_reset_key(format('public.%I',v_table)::regclass,'d');
    execute format('delete from public.%I d where exists(select 1 from jsonb_array_elements($1) x where x->>''table''=%L and x->''key''=%s)',v_table,v_table,v_key) using v_rows;
    get diagnostics v_count=row_count;
    if v_count<>v_expected then
      raise exception using errcode='40001',message='Exact native deletion count changed. All database deletions rolled back; storage outcome remains separate.';
    end if;
    v_receipt:=v_receipt||jsonb_build_array(jsonb_build_object('table',v_table,'deleted',v_count));
  end loop;
  return jsonb_build_object('ok',true,'partial',false,'freeze_id',p_freeze_id,'manifest_hash',p_manifest->>'hash',
    'deleted_rows',v_receipt,'storage_objects_confirmed_absent',p_manifest->'inventory'->'objects',
    'completed_at',now(),'message','Exact approved native cleanup committed. Listed storage objects were absent at finalization. Service Auth/profile identity and native audit history remain. Internal links are invalid; explicit setup is required before future tests.');
end;
$$;

revoke all on function public.tenouttaten_manager_assert_admin(),public.tenouttaten_manager_review(uuid,timestamptz,text,text),
  public.tenouttaten_internal_reset_row(text,jsonb,text[]),public.tenouttaten_internal_reset_key(oid,text),
  public.tenouttaten_internal_reset_inventory(),public.tenouttaten_internal_reset_validate(jsonb),
  public.tenouttaten_internal_reset_job_delete_allowed(public.jobs),
  public.tenouttaten_internal_reset_preview(),public.tenouttaten_internal_reset_freeze(jsonb,text),public.tenouttaten_internal_reset_commit(jsonb,uuid)
  from public,anon,authenticated;
-- The native invoker trigger needs this read-only predicate; it independently checks
-- original JWT/admin/provenance/phase/transaction before inspecting any frozen scope.
grant execute on function public.tenouttaten_internal_reset_job_delete_allowed(public.jobs) to authenticated,service_role;
grant execute on function public.tenouttaten_manager_review(uuid,timestamptz,text,text),
  public.tenouttaten_internal_reset_preview(),public.tenouttaten_internal_reset_freeze(jsonb,text),public.tenouttaten_internal_reset_commit(jsonb,uuid)
  to authenticated;

commit;
