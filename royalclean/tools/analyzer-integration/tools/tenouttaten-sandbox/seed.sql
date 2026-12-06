-- TenOuttaTen Analyzer sandbox data (fictional; nothing here is a real home, person or clean).
create function public.check_cron_key(p_key text) returns boolean language sql security definer set search_path = '' as $$ select p_key = 'sandbox-cron' $$;
create table public.sandbox_accounts (email text primary key, password text not null, user_id uuid not null);

insert into auth.users (id) values ('aaaaaaaa-5a4d-0000-0000-000000000001'), ('cccccccc-5a4d-0000-0000-000000000001'), ('cccccccc-5a4d-0000-0000-000000000002'), ('cccccccc-5a4d-0000-0000-000000000003');
insert into public.profiles (id, role, full_name, email, is_test) values
  ('aaaaaaaa-5a4d-0000-0000-000000000001', 'admin', 'Sandbox Manager', 'manager@sandbox.test', false),
  ('cccccccc-5a4d-0000-0000-000000000001', 'cleaner', 'Casey Cleaner', 'casey@sandbox.test', false),
  ('cccccccc-5a4d-0000-0000-000000000002', 'cleaner', 'Dana Other', 'dana@sandbox.test', false),
  ('cccccccc-5a4d-0000-0000-000000000003', 'cleaner', 'Practice Cleaner', 'practice@sandbox.test', true);
insert into public.sandbox_accounts values
  ('casey@sandbox.test', 'sandbox-pass', 'cccccccc-5a4d-0000-0000-000000000001'),
  ('dana@sandbox.test', 'sandbox-pass', 'cccccccc-5a4d-0000-0000-000000000002'),
  ('practice@sandbox.test', 'sandbox-pass', 'cccccccc-5a4d-0000-0000-000000000003');

insert into public.properties (id, name, address) values
  ('10000000-5a4d-0000-0000-000000000001', 'Sandbox Condo', '100 Sandbox Street, Calgary'),
  ('10000000-5a4d-0000-0000-000000000002', 'Sandbox Unlinked Home', '200 Sandbox Street, Calgary');
insert into public.rs_properties (id, name, address, purpose, stage, building_type) values ('20000000-5a4d-0000-0000-000000000001', 'Sandbox Condo', '100 Sandbox Street, Calgary', 'str', 'active', 'condo');
insert into public.rs_rooms (id, property_id, floor, name, sort) values
  ('21000000-5a4d-0000-0000-000000000001', '20000000-5a4d-0000-0000-000000000001', 'Main', 'Kitchen', 1),
  ('21000000-5a4d-0000-0000-000000000002', '20000000-5a4d-0000-0000-000000000001', 'Main', 'Bathroom', 2),
  ('21000000-5a4d-0000-0000-000000000003', '20000000-5a4d-0000-0000-000000000001', 'Main', 'Primary bedroom', 3);
insert into public.rs_rooms (id, property_id, floor, name, sort) values ('21000000-5a4d-0000-0000-000000000004', '20000000-5a4d-0000-0000-000000000001', 'Main', 'Ensuite', 4);
-- The cleaning checklist (template) and which physical rooms each section covers (verified by the sandbox manager).
insert into public.templates (id, name, property_id) values ('70000000-5a4d-0000-0000-000000000001', 'Sandbox Condo turnover', '10000000-5a4d-0000-0000-000000000001');
insert into public.template_sections (id, template_id, position, title) values
  ('71000000-5a4d-0000-0000-000000000001', '70000000-5a4d-0000-0000-000000000001', 1, 'Arrival and initial condition'),
  ('71000000-5a4d-0000-0000-000000000002', '70000000-5a4d-0000-0000-000000000001', 2, 'Kitchen'),
  ('71000000-5a4d-0000-0000-000000000003', '70000000-5a4d-0000-0000-000000000001', 3, 'Bathrooms'),
  ('71000000-5a4d-0000-0000-000000000004', '70000000-5a4d-0000-0000-000000000001', 4, 'Primary bedroom'),
  ('71000000-5a4d-0000-0000-000000000005', '70000000-5a4d-0000-0000-000000000001', 5, 'Final inspection');
update public.properties set default_template_id = '70000000-5a4d-0000-0000-000000000001' where id = '10000000-5a4d-0000-0000-000000000001';
update public.properties set rs_property_id = '20000000-5a4d-0000-0000-000000000001', rs_link_verified_by = 'aaaaaaaa-5a4d-0000-0000-000000000001', rs_link_verified_at = now()
 where id = '10000000-5a4d-0000-0000-000000000001';

insert into public.jobs (id, property_id, cleaner_id, status, scheduled_start, scheduled_end, external_source) values
  ('30000000-5a4d-0000-0000-000000000001', '10000000-5a4d-0000-0000-000000000001', 'cccccccc-5a4d-0000-0000-000000000001', 'in_progress', now() - interval '1 hour', now() + interval '3 hours', 'hospitable'),
  ('30000000-5a4d-0000-0000-000000000002', '10000000-5a4d-0000-0000-000000000001', 'cccccccc-5a4d-0000-0000-000000000001', 'corrections_required', now() - interval '1 day', now() - interval '1 day' + interval '3 hours', 'hospitable'),
  ('30000000-5a4d-0000-0000-000000000003', '10000000-5a4d-0000-0000-000000000001', 'cccccccc-5a4d-0000-0000-000000000001', 'approved', now() - interval '3 days', now() - interval '3 days' + interval '3 hours', 'hospitable'),
  ('30000000-5a4d-0000-0000-000000000004', '10000000-5a4d-0000-0000-000000000001', 'cccccccc-5a4d-0000-0000-000000000003', 'in_progress', now() - interval '1 hour', now() + interval '3 hours', 'seed'),
  ('30000000-5a4d-0000-0000-000000000005', '10000000-5a4d-0000-0000-000000000002', 'cccccccc-5a4d-0000-0000-000000000001', 'in_progress', now() - interval '1 hour', now() + interval '3 hours', 'hospitable'),
  ('30000000-5a4d-0000-0000-000000000006', '10000000-5a4d-0000-0000-000000000001', 'cccccccc-5a4d-0000-0000-000000000002', 'in_progress', now() - interval '1 hour', now() + interval '3 hours', 'hospitable');
-- Checklist sections on Casey's two Analyzer jobs (ids: 72000000-5a4d-00<job>-0000-00000000000<section>).
insert into public.job_sections (id, job_id, source_section_id, position, title)
select ('72000000-5a4d-000' || j || '-0000-00000000000' || ts.position)::uuid, ('30000000-5a4d-0000-0000-00000000000' || j)::uuid, ts.id, ts.position, ts.title
from public.template_sections ts cross join (values (1), (2)) v(j) where ts.template_id = '70000000-5a4d-0000-0000-000000000001';
insert into public.cleaning_section_rooms (property_id, template_section_id, rs_room_id, verified_by) values
  ('10000000-5a4d-0000-0000-000000000001', '71000000-5a4d-0000-0000-000000000002', '21000000-5a4d-0000-0000-000000000001', 'aaaaaaaa-5a4d-0000-0000-000000000001'),
  ('10000000-5a4d-0000-0000-000000000001', '71000000-5a4d-0000-0000-000000000003', '21000000-5a4d-0000-0000-000000000002', 'aaaaaaaa-5a4d-0000-0000-000000000001'),
  ('10000000-5a4d-0000-0000-000000000001', '71000000-5a4d-0000-0000-000000000003', '21000000-5a4d-0000-0000-000000000004', 'aaaaaaaa-5a4d-0000-0000-000000000001'),
  ('10000000-5a4d-0000-0000-000000000001', '71000000-5a4d-0000-0000-000000000004', '21000000-5a4d-0000-0000-000000000003', 'aaaaaaaa-5a4d-0000-0000-000000000001');
-- An open Report Issue item on Casey's active clean, to test "add to this issue".
insert into public.issues (id, property_id, job_id, job_section_id, section_label, category, urgency, notes, reported_by) values
  ('60000000-5a4d-0000-0000-000000000001', '10000000-5a4d-0000-0000-000000000001', '30000000-5a4d-0000-0000-000000000001', '72000000-5a4d-0001-0000-000000000003', 'Bathrooms', 'maintenance', 'needs_attention', 'Bathroom fan is loud', 'cccccccc-5a4d-0000-0000-000000000001');
update public.app_settings set cleaner_analyzer = true;   -- sandbox only; production stays off
