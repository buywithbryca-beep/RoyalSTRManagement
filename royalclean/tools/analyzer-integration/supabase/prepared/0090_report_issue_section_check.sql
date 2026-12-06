-- 0090 PREPARED, NOT APPLIED (intelligence chat, Dec 5, 2026). Final approval step only.
-- Fix found by Manus's source review (ANALYZER_V2_RECONCILIATION.md question 4), confirmed on the live definition:
-- report_issue accepted a checklist section from a different clean. It then filed the issue against that foreign
-- section (with no label) and marked the other clean's section needs_attention. register_photo already refuses this.
-- The only change below: a section that is not on this clean is refused with register_photo's wording, and the status
-- update is limited to this clean. Everything else is the live function as of Dec 5, 2026, unchanged.
-- Rollback: re-create the previous definition (supabase/tests/cleaner_analyzer/00_base.sql holds a copy).
CREATE OR REPLACE FUNCTION public.report_issue(p_job_id uuid, p_section_id uuid, p_category issue_category, p_urgency issue_urgency, p_notes text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_job public.jobs;
  v_prop public.properties;
  v_label text;
  v_id uuid;
  v_name text;
begin
  select * into v_job from public.jobs where id = p_job_id;
  if v_job.id is null or not (public.job_editable_by_me(p_job_id) or public.is_admin()) then
    raise exception 'You cannot report an issue on this job right now.';
  end if;
  if p_section_id is not null then
    select title into v_label from public.job_sections where id = p_section_id and job_id = p_job_id;
    if not found then
      raise exception 'Section does not belong to this job.';
    end if;
    update public.job_sections set status = 'needs_attention' where id = p_section_id and job_id = p_job_id and status <> 'completed';
  end if;
  insert into public.issues (property_id, job_id, job_section_id, section_label, category, urgency, notes, reported_by)
  values (v_job.property_id, p_job_id, p_section_id, v_label, p_category, p_urgency, nullif(trim(p_notes), ''), auth.uid())
  returning id into v_id;

  if p_urgency in ('critical', 'before_next_guest') then
    select * into v_prop from public.properties where id = v_job.property_id;
    select coalesce(nullif(full_name, ''), email) into v_name from public.profiles where id = auth.uid();
    perform public.notify_admins(
      case when p_urgency = 'critical' then 'critical_issue' else 'issue' end,
      case when p_urgency = 'critical' then 'Critical issue at ' else 'Issue to fix before next guest at ' end || v_prop.name,
      v_name || ' reported ' || replace(p_category::text, '_', ' ')
        || coalesce(' in ' || v_label, '') || coalesce(': ' || nullif(trim(p_notes), ''), '.'),
      p_job_id);
  end if;
  return v_id;
end;
$function$;
