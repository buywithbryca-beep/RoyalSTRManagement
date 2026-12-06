-- Add email notifications to the existing company form. No design or old lead-schema change.
begin;
create table if not exists royal_str_private.lead_email_notifications (
 request_id uuid primary key references royal_str_private.leads(request_id),
 created_at timestamptz not null default now(),
 payload_hash text not null,
 notification_state text not null default 'sending' check(notification_state in('sending','failed','accepted')),
 claimed_at timestamptz not null default now(),
 attempts integer not null default 1,
 provider_message_id text,
 last_error_code text
);
alter table royal_str_private.lead_email_notifications enable row level security;
revoke all on table royal_str_private.lead_email_notifications from public,anon,authenticated;
grant all on table royal_str_private.lead_email_notifications to service_role;
create or replace function public.royal_str_claim_lead_email(p_request_id uuid,p_payload_hash text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare existing royal_str_private.lead_email_notifications%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('royalstr-email:'||p_request_id::text,0));
 if not exists(select 1 from royal_str_private.leads where request_id=p_request_id) then
  return jsonb_build_object('ok',false,'code','invalid');
 end if;
 select * into existing from royal_str_private.lead_email_notifications where request_id=p_request_id for update;
 if found then
  if existing.payload_hash<>p_payload_hash then return jsonb_build_object('ok',false,'code','conflict');end if;
  if existing.notification_state='accepted' then return jsonb_build_object('ok',true,'state','accepted');end if;
  if existing.notification_state='sending' and existing.claimed_at>now()-interval '60 seconds' then return jsonb_build_object('ok',false,'code','busy');end if;
  if existing.created_at<now()-interval '23 hours' or existing.attempts>=5 then return jsonb_build_object('ok',false,'code','manual_review');end if;
  update royal_str_private.lead_email_notifications set notification_state='sending',claimed_at=now(),attempts=attempts+1,last_error_code=null where request_id=p_request_id;
 else
  insert into royal_str_private.lead_email_notifications(request_id,payload_hash) values(p_request_id,p_payload_hash) returning * into existing;
 end if;
 return jsonb_build_object('ok',true,'state','sending','createdAt',existing.created_at);
end;
$$;
revoke all on function public.royal_str_claim_lead_email(uuid,text) from public,anon,authenticated;
grant execute on function public.royal_str_claim_lead_email(uuid,text) to service_role;
create or replace function public.royal_str_finish_lead_email(p_request_id uuid,p_state text,p_provider_id text default null,p_error_code text default null)
returns void language plpgsql security definer set search_path='' as $$
begin
 if p_state not in ('accepted','failed') then raise exception 'Invalid state';end if;
 update royal_str_private.lead_email_notifications set notification_state=p_state,provider_message_id=coalesce(p_provider_id,provider_message_id),last_error_code=p_error_code where request_id=p_request_id and notification_state<>'accepted';
end;
$$;
revoke all on function public.royal_str_finish_lead_email(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.royal_str_finish_lead_email(uuid,text,text,text) to service_role;
commit;
