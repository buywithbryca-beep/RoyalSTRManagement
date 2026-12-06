BEGIN READ ONLY;
SELECT coalesce(json_agg(t),'[]'::json) FROM (SELECT c.id,c.property_id,c.walkthrough_id,c.room_id,c.kind,c.storage_path,c.created_by,m.request_id FROM public.rs_captures c JOIN public.cleaner_analyzer_media m ON m.capture_id=c.id WHERE m.request_id IN ('b8d183eb-c1d5-4081-9ed9-2334d87c59f7','96da7786-7037-4708-8d1a-df1d63b59df5') ORDER BY c.created_at LIMIT 20) t LIMIT 1;
SELECT coalesce(json_agg(t),'[]'::json) FROM (SELECT id,job_id,job_section_id,section_label FROM public.issues WHERE id='c9c227bb-858c-402d-8519-fe5d2d2d74ed' LIMIT 1) t LIMIT 1;
COMMIT;
