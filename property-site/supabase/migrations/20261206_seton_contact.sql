-- Seton contact intake only. Does not change existing RoyalSTR/company/guide tables.
begin;
create table if not exists public.seton_contact_enquiries (
  request_id uuid primary key,
  created_at timestamptz not null default now(),
  payload jsonb not null,
  payload_hash text not null,
  email_hash text not null,
  ip_hash text not null,
  notification_state text not null default 'sending'
    check (notification_state in ('sending','failed','accepted')),
  claimed_at timestamptz not null default now(),
  attempts integer not null default 1,
  provider_message_id text,
  last_error_code text
);
alter table public.seton_contact_enquiries enable row level security;
revoke all on table public.seton_contact_enquiries from public, anon, authenticated;
grant all on table public.seton_contact_enquiries to service_role;
create index if not exists seton_contact_email_created_idx
  on public.seton_contact_enquiries(email_hash,created_at);
create index if not exists seton_contact_ip_created_idx
  on public.seton_contact_enquiries(ip_hash,created_at);

create or replace function public.seton_contact_claim(
  p_request_id uuid, p_payload jsonb, p_payload_hash text,
  p_email_hash text, p_ip_hash text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare existing public.seton_contact_enquiries%rowtype;
begin
  -- Low-volume contact intake: serialize reservation/rate-limit checks atomically.
  perform pg_advisory_xact_lock(hashtextextended('seton-contact-intake-v1',0));
  select * into existing from public.seton_contact_enquiries where request_id=p_request_id for update;
  if found then
    if existing.payload_hash <> p_payload_hash then
      return jsonb_build_object('ok',false,'code','conflict');
    end if;
    if existing.notification_state='accepted' then
      return jsonb_build_object('ok',true,'state','accepted');
    end if;
    if existing.notification_state='sending' and existing.claimed_at>now()-interval '60 seconds' then
      return jsonb_build_object('ok',false,'code','busy');
    end if;
    -- Never automatically replay an uncertain email after Resend's 24h dedupe window.
    if existing.created_at<now()-interval '23 hours' or existing.attempts>=5 then
      return jsonb_build_object('ok',false,'code','manual_review');
    end if;
    update public.seton_contact_enquiries set notification_state='sending',claimed_at=now(),
      attempts=attempts+1,last_error_code=null where request_id=p_request_id;
    return jsonb_build_object('ok',true,'state','sending','createdAt',existing.created_at);
  end if;
  if (select count(*) from public.seton_contact_enquiries where email_hash=p_email_hash and created_at>now()-interval '15 minutes')>=3
    or (p_ip_hash<>'' and (select count(*) from public.seton_contact_enquiries where ip_hash=p_ip_hash and created_at>now()-interval '15 minutes')>=8)
    or (select count(*) from public.seton_contact_enquiries where created_at>now()-interval '1 hour')>=80 then
    return jsonb_build_object('ok',false,'code','rate_limited');
  end if;
  insert into public.seton_contact_enquiries(request_id,payload,payload_hash,email_hash,ip_hash)
    values(p_request_id,p_payload,p_payload_hash,p_email_hash,p_ip_hash)
    returning * into existing;
  return jsonb_build_object('ok',true,'state','sending','createdAt',existing.created_at);
end;
$$;
revoke all on function public.seton_contact_claim(uuid,jsonb,text,text,text) from public,anon,authenticated;
grant execute on function public.seton_contact_claim(uuid,jsonb,text,text,text) to service_role;

create or replace function public.seton_contact_finish(
  p_request_id uuid,p_state text,p_provider_id text default null,p_error_code text default null
) returns void language plpgsql security definer set search_path='' as $$
begin
  if p_state not in ('accepted','failed') then raise exception 'Invalid notification state'; end if;
  -- A late failure must never overwrite a successful provider acceptance.
  update public.seton_contact_enquiries set notification_state=p_state,
    provider_message_id=coalesce(p_provider_id,provider_message_id),last_error_code=p_error_code
    where request_id=p_request_id and notification_state<>'accepted';
end;
$$;
revoke all on function public.seton_contact_finish(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.seton_contact_finish(uuid,text,text,text) to service_role;
comment on table public.seton_contact_enquiries is 'Private Seton contact enquiries. No anonymous/authenticated reads or writes. Service-only email notification audit; no SMS automation.';
commit;
