# TenOuttaTen Analyzer integration contract, version 2.3 (authoritative, implemented)

RoyalSTR for Manus. Dec 5, 2026. Version 2.1 records what was built and tested (differences from version 2 in section 15). Version 2.2 answers Manus's ANALYZER_V2_RECONCILIATION.md findings on rooms and Report Issue (section 19). Version 2.3 answers its five questions (section 20).

Status: built and tested in isolation (section 15). Not applied, not deployed, feature switch off. Live migration, deployment and activation wait for Bryan's single final approval step (section 18).

Code: GitHub repository royalstr-ops, branch royalstr-intel, commit e1acefd (e1acefd538ff59cfef74c01f7c16962e8e324b02). Sandbox for building the screen now: tools/tenouttaten-sandbox (section 16).

Objective: one property record, one Analyzer intelligence engine, one maintenance workflow, two purpose built application interfaces. TenOuttaTen keeps its own Electric Cobalt interface; RoyalSTR keeps its management Analyzer. Both use the same engine and write to the same records.

Reconciliation note: this version applies Bryan's 15 required adjustments, which he wrote after reviewing version 1 against Manus's "KDABRA Analyzer Integration Requirements". That Manus document was not available to RoyalSTR's side when this was written. Before sign off, Manus confirms every requirement in its document is covered here, or lists what is not (section 13).

## 1. Verified current state (Dec 5, 2026, live database and code)

| Piece | Verified fact |
|---|---|
| Analyzer engine | Edge function kdabra-walk, mode repair. Admins only. Up to 6 photos or videos, 4 still frames per video, typed context up to 3,000 characters, optional voice. Diagnosis by Anthropic; Gemini watches the first video with sound and transcribes voice. Keys are server secrets. Output fields: summary, system, component, technical_name, condition, visible_condition, observed, probable, alternatives, causes, urgency (low, moderate, high, immediate), urgency_reason, consequences, safety_now, considerations, professional_required, trade, time_range, next_step, cost (low, high, labour, materials, basis), unknowns, questions, related_components, retake. |
| Analyzer records | rs_captures (original files, private bucket rs-media), rs_observations kind assessment (data.v 2). Admin read only. |
| Attach to Home | rs_attach_assessment sets the assessment's home and room (rs_properties, rs_rooms). Admin only. |
| Repair tasks and costs | rs_save_task, rs_tasks. Admin only; tasks go to a team admin. This is management approval. |
| Cleaner authorization | Existing function job_editable_by_me(job): the caller is the job's cleaner, the cleaner's profile is active, the job is not cancelled, and the job status is in_progress or corrections_required. is_assigned(job) is the same without the status condition. |
| Existing Report Issue | Existing function report_issue(job, section, category, urgency, notes): checks job_editable_by_me, writes issues, notifies admins for critical and before_next_guest. Urgency values: low, needs_attention, before_next_guest, critical. |
| Existing cleaner media | Private bucket job-photos. Upload allowed by storage policy only when job_editable_by_me(the job folder) is true, checked by Postgres on every upload. |
| Practice cleans | Made by new_practice_clean: cleaner is the practice account (profiles.is_test) and the job's external_source is seed. Note: properties.is_demo is NOT a safe practice signal; Currie Condo is flagged is_demo but is a real, active rental with real bookings. |
| Property records | properties (cleaning): Currie Condo, Chic Copperfield Townhouse. rs_properties (RoyalSTR Homes): 5 test homes only. No link between them. |

## 2. Gates before any build reaches production

1. Identity confirmed by Manus: TenOuttaTen signs cleaners in to RoyalSTR's Supabase project gshyqoxhlzlcscvpecah as the existing cleaner accounts (profiles.role cleaner), using the existing personal sign in link (manage-user make_link and link-login) or the same Supabase Auth session. No other authentication system, no second user table, no identity asserted by another server.
2. Property mapping verified by management (section 4).
3. Backups confirmed and rollback scripts tested (section 12). Backups are a separate project, required before any live database change; they do not block building the screen or sandbox testing.
4. Regression tests of the existing RoyalSTR Analyzer pass (section 11).
5. Feature switch app_settings.cleaner_analyzer stays off until Bryan approves turning it on.

## 3. Architecture

- One new edge function, cleaner-analyzer, is the cleaner door. It signs nothing in itself; it reads the caller's Supabase session.
- The Analyzer diagnosis (prompt, tool schema, Gemini media handling, output cleaning) moves from kdabra-walk into a shared module. kdabra-walk and cleaner-analyzer both import it. One engine.
- The shared module adds one optional output block, cleaner_guidance (safe_steps, do_not, guest_ready), produced in the same single model call only when the request comes from the cleaner door. Management output is unchanged.
- TenOuttaTen builds its own Analyzer screen in its Electric Cobalt interface, inside the active job, and navigates back to that job internally. No redirect to royalstr.ca; no return URL in the API.
- The management Analyzer on royalstr.ca is unchanged and sees cleaner findings with their source.

## 4. One property record: the mapping

- New column properties.rs_property_id (unique, nullable), plus rs_link_verified_by and rs_link_verified_at.
- New admin only function rs_link_cleaning_home(p_property, p_home): management confirms the cleaning home and the RoyalSTR Home are the same place (address match shown), records who and when. Unlink is the same function with null.
- Currie and Copperfield: management first creates their RoyalSTR Homes through the existing Homes flow (a home record, not a walkthrough), then links each one.
- A job whose cleaning home has no verified link gets HOME_NOT_LINKED. Nothing is guessed or created automatically. No artificial walkthrough is ever created; cleaner assessments have no walkthrough.

## 5. Eligibility and authorization

1. Every protected action re-checks, with the caller's own session, at the moment it runs: signed in; profiles.role cleaner; active; job_editable_by_me(job) is true (in_progress or corrections_required); job is not practice; home link exists; feature switch on. There is no access window after checkout.
2. Correction state: when management sets a job to corrections_required, the cleaner may analyze and submit again for that job. Earlier submissions stay as they are.
3. Recovery of earlier requests: action receipts and action status are read only. They need is_assigned(job) only, so a cleaner can see the outcome of their own requests after the job ends. They never allow new analysis, media or submission.
4. Authorization lost during work:
   - Upload: the storage policy is evaluated per upload, so an upload after the job left an eligible state is refused (UPLOAD_REFUSED). Files already uploaded stay in staging (section 8).
   - Analysis: authorization is checked before the engine is called and again before the result is saved. If it was lost in between, the result is discarded, the request becomes revoked, and the response is JOB_NOT_ACTIVE.
   - Submission: checked inside the same database transaction that writes the records. If lost, nothing is written.
5. Cleaners never read rs-media, rs_observations, rs_captures, rs_tasks or any management table directly. All cleaner reads go through cleaner-analyzer and return only the fields in section 7.

## 6. Practice Mode isolation

- Practice is decided by the server: the caller is a test account (profiles.is_test) or the job's external_source is seed. Not by properties.is_demo.
- For practice jobs, cleaner-analyzer answers context and analyze with a fixed sample marked practice: true, makes no engine call, accepts no media registration and writes nothing: no request row, no assessment, no capture, no issue, no notification. submit returns PRACTICE_ONLY.
- The storage policy refuses cleaner uploads for practice jobs, so no production media can be uploaded from practice.
- TenOuttaTen must also keep its own practice screens off the production endpoints. The server rules above are the guarantee.

## 7. What a cleaner may see

Returned to cleaners: condition (one line headline, also the suggested title), summary, component, visible_condition, urgency, urgency_reason, safety_now, questions, retake (how to take a clearer photo, when needed), cleaner_guidance (safe_steps, do_not, guest_ready), suggested_urgency (the engine urgency on the issue scale), the home name (locked), the job date, rooms of the linked home, open issues on the same job (section 9), and their own request receipts.

Never returned to cleaners: cost (any part), trade, professional_required, technical_name, alternatives, causes, considerations, time_range, next_step, related_components, other homes, other jobs, other cleaners' requests, guest names, door codes, Wi Fi, pay, financials, owner reports, KDABRA chat, management actions. Issue notes written by the door never contain cost or trade.

## 8. Media: storage and permissions

- Bucket: rs-media (private). Cleaner staging path: cleaning/{job_id}/{cleaner_id}/{request_id}/{capture_id}.{ext}
- Upload: the app uploads directly with the cleaner's own Supabase session (standard or resumable upload). New storage policy, insert only: bucket rs-media, path starts with cleaning/, folder 2 is a job with job_editable_by_me true and not practice, folder 3 equals auth.uid(), feature switch on. No select, update or delete policy for cleaners.
- Signed upload URLs are not used. A signed URL cannot be revoked once issued; the policy above is re-evaluated by Postgres on every upload, so revoking a cleaner, cancelling the job or ending the clean stops uploads immediately.
- Before the file is accepted, the storage policy also requires: the request was started and is open or analyzed, the file name is {capture_id}.{jpg, jpeg, png, webp, mp4, mov, webm or m4a}, and the request has fewer than 7 files. The bucket itself refuses anything over 50 MB.
- Limits checked when the file is registered (add_media), from the size and type storage recorded (not what the phone says): photo jpeg, png or webp up to 15 MB; video mp4 or quicktime up to 50 MB (the bucket limit); voice webm, mp4 or m4a up to 10 MB; 6 photos or videos and 1 voice per request. A refused file is deleted from storage at once. HEIC is not accepted (the engine cannot read it): convert photos to JPEG on the phone.
- The phone keeps its own copy for previews; cleaners cannot read files back from storage.
- On submit, registered files become rs_captures of the linked home (walkthrough empty, room as chosen, created_by the cleaner, device_time as recorded on the phone, created_at by the server). Files are not moved; the stored path stays as uploaded.
- Orphans (daily cleanup job): files under cleaning/ with no registered request after 24 hours are deleted; staged files of requests that were discarded, revoked, practice or never submitted are deleted 7 days after the request's last change. Submitted evidence is never deleted by cleanup.

## 9. Duplicate protection across Analyzer and Report Issue

1. Retries never duplicate: request_id (made on the phone) is unique; every action on it is idempotent.
2. One assessment belongs to one issue: new table issue_evidence (issue_id, observation_id unique, added_by, added_at).
3. Before submitting, analyze returns open_issues: open issues on the same job (both Analyzer and Report Issue ones), newest first, each with its room. The cleaner chooses Add to this issue (attach_to_issue_id) or This is a new problem. Adding evidence attaches the assessment and its files to the existing issue and creates no new issue.
4. TenOuttaTen's Report Issue screen reads the open issues on the job directly (section 19) before calling report_issue, and offers to add photos to an existing issue instead (register_photo). report_issue and register_photo are unchanged.
5. Duplicates between different people's free text reports cannot be fully prevented by software; the open issue list is the safeguard and management can close a duplicate.

## 10. API

Endpoint: POST https://gshyqoxhlzlcscvpecah.supabase.co/functions/v1/cleaner-analyzer
Headers: Authorization: Bearer {cleaner session access token}; apikey: {publishable key}; Content-Type: application/json.
CORS: https://www.tenouttaten.ca and https://tenouttaten.ca only.
Every body has "action". Ids are UUIDs made by the phone where stated.

### 10.1 Request states (durable receipt)
open (media can be added) → analyzing → analyzed (cleaner reviews and corrects) → submitted. Also: discarded (cleaner cancelled), revoked (authorization lost), failed (engine failed twice; can be submitted for management review without analysis).

Receipt object, returned by start, status, analyze, submit, discard and receipts:
```json
{ "request_id": "uuid", "job_id": "uuid", "state": "analyzed", "media": [{ "capture_id": "uuid", "kind": "photo" }],
  "analysis_current": true, "analysis_attempts": 1, "assessment_id": null, "issue_id": null, "attached_to_existing": false,
  "created_at": "ISO", "updated_at": "ISO", "submitted_at": null }
```

### 10.2 Actions

| Action | Body | Returns | Authorization |
|---|---|---|---|
| context | job_id | home {name, locked: true}, job {id, date, status}, rooms [{id, name, floor}], sections [{job_section_id, title, rooms}], limits, practice | eligible job |
| open_issues | job_id | [{issue_id, job_section_id, room, category, urgency, title, created_at, from: analyzer or report}] | eligible job |
| start | job_id, request_id | receipt (same receipt on repeat) | eligible job, not practice |
| add_media | request_id, capture_id, kind (photo, video, voice), content_type, device_time | receipt. content_type picks the file extension the server expects (image/jpeg jpg, image/png png, image/webp webp, video/mp4 mp4, video/quicktime mov, audio/webm or video/webm webm, audio/mp4 or audio/m4a m4a); upload the file under that name first. Size and type are read from storage. Adding or removing a file after an analysis makes that analysis out of date: analyze again before submit. Repeat is safe. | eligible job, state open or analyzed |
| remove_media | request_id, capture_id | receipt. Deletes the staged file. | eligible job, state open or analyzed |
| analyze | request_id, job_id (needed for practice), job_section_id (the checklist section the cleaner is in) and/or room_id, or room_label, note (up to 3,000), frames {capture_id: [up to 4 base64 jpeg]} for every registered video (the registered voice file is used automatically) | receipt, analysis (section 7 fields), open_issues. Practice job: {practice: true, analysis: fixed sample} | eligible job, state open or analyzed, at most 2 analyses per request; an analysis thrown away because the files changed does not count |
| status | request_id | receipt, plus analysis when analyzed | is_assigned (read only) |
| receipts | job_id | [receipt] for the caller's own requests on that job | is_assigned (read only) |
| submit | request_id, final {job_section_id and/or room_id, or room_label (optional correction, same rules as analyze), title (up to 120), description (up to 3,000; required when the state is failed), category (maintenance, appliance, safety, broken_damaged), urgency (low, needs_attention, before_next_guest, critical; default from the engine)}, attach_to_issue_id or null, cleaner_disagrees (bool), cleaner_note (up to 1,000) | receipt with assessment_id (null when failed) and issue_id | eligible job, state analyzed (current analysis) or failed |
| discard | request_id | receipt (state discarded); staged files deleted | is_assigned, state not submitted |
| cleanup | (header x-cron-key) | {deleted_files, released} | RoyalSTR's daily cron only |

Urgency suggestion from the engine to the issue scale: low to low; moderate to needs_attention; high to before_next_guest; immediate to critical. The cleaner may change it; both values are kept.

### 10.3 What submit writes (one database transaction, idempotent on request_id)
1. rs_captures for each registered file: home = linked RoyalSTR Home, room, created_by cleaner, device_time.
2. One rs_observations assessment on the linked home and room, exactly as Attach to Home records it, with data.source = {app: tenouttaten, job_id, cleaner_id, request_id, room_label, note, analyzed_at, submitted_at, model}. The engine's original output is kept unedited. The cleaner's final title, description, category, urgency, disagreement and note are kept beside it in data.cleaner_report, never over the engine output. (The observation's correction column stays for management's own verification.) A failed request (engine down twice) writes no assessment: the issue and the files carry the cleaner's own words, and the alert says it was not analysed.
   Analyses that were made out of date by a file change are kept on the request (previous_analyses) for the record.
3. Either a new issues row (property = cleaning home, job, category, urgency, notes = title, reported_by cleaner) or, with attach_to_issue_id, no new issue. Then one issue_evidence row linking the issue and the assessment.
4. notify_admins once per submission (type cleaner_finding), for every urgency.
5. The request becomes submitted with assessment_id and issue_id.
Never written: walkthroughs, rs_tasks, costs, assignments, emails.

### 10.4 Concurrency and timeouts
- Two analyze calls on one request: the second gets IN_PROGRESS (409, retry_after_seconds). An analyzing state older than 3 minutes is treated as stalled and may be retried; it counts as an attempt.
- Two submit calls: a row lock makes one win; the other gets the same receipt.
- After a timeout or lost connection, the app calls status with the same request_id before doing anything else, then continues from the returned state. Never make a new request_id to retry.
- Engine unavailable: analyze returns AI_UNAVAILABLE and the request stays open (retry later); after 2 failed attempts the state is failed and the cleaner may still submit with their own description for management review.

### 10.5 Errors
Body: { "error": { "code": "CODE", "message": "plain words for the cleaner", "retry_after_seconds": null, "receipt": null } }

| HTTP | Code | Meaning | App behaviour |
|---|---|---|---|
| 400 | INVALID_REQUEST | Missing or malformed field | Fix and resend |
| 401 | SIGN_IN | No or expired session | Refresh the session, then repeat with the same request_id |
| 403 | NOT_A_CLEANER | Caller is not an active cleaner | Hide the Analyzer |
| 403 | NOT_YOUR_JOB | Job not assigned to the caller | Back to the job list |
| 403 | JOB_NOT_ACTIVE | Job is not in_progress or corrections_required, or authorization was lost | Explain; back to the job |
| 403 | UPLOAD_REFUSED | Storage refused the upload (authorization lost, wrong path, file type, or 7 files already). Comes back from the storage upload itself, as a storage error, not from this endpoint | Stop uploading; call status |
| 403 | PRACTICE_ONLY | Practice job: nothing is saved | Show the practice result only |
| 404 | REQUEST_NOT_FOUND | Unknown request_id for this cleaner | Call receipts |
| 409 | HOME_NOT_LINKED | Cleaning home not linked to a verified RoyalSTR Home | Use Report Issue instead |
| 409 | IN_PROGRESS | Analysis already running | Wait retry_after_seconds, then status |
| 409 | WRONG_STATE | Action not allowed in the current state (receipt included) | Follow the receipt |
| 409 | ISSUE_NOT_OPEN | attach_to_issue_id is closed or on another job | Refresh open_issues |
| 413 | MEDIA_TOO_LARGE | File or count over the limits | Retake or remove |
| 415 | MEDIA_TYPE | File type not accepted | Retake |
| 422 | MEDIA_NOT_READY | A registered file is missing in storage | Upload again, then add_media |
| 429 | LIMIT_REACHED | Over the limits in section 10.6 | Use Report Issue instead |
| 502 | AI_UNAVAILABLE | Engine did not answer | Retry later (same request_id) |
| 503 | ANALYZER_OFF | Feature switch off | Hide the Analyzer |
| 500 | SERVER | Unexpected server error | Retry with the same request_id after retry_after_seconds |

### 10.5a Exact types (as implemented, TypeScript notation)
```ts
type UUID = string
type Receipt = { request_id: UUID; job_id: UUID; state: 'open' | 'analyzing' | 'analyzed' | 'submitted' | 'discarded' | 'revoked' | 'failed'
  media: { capture_id: UUID; kind: 'photo' | 'video' | 'voice' }[]; analysis_current: boolean; analysis_attempts: number
  assessment_id: UUID | null; issue_id: UUID | null; attached_to_existing: boolean; created_at: string; updated_at: string; submitted_at: string | null }
type CleanerAnalysis = { condition: string; summary: string; component: string; visible_condition: string
  urgency: 'low' | 'moderate' | 'high' | 'immediate'; urgency_reason: string; safety_now: string; questions: string[]; retake: string
  cleaner_guidance: { safe_steps: string[]; do_not: string[]; guest_ready: 'yes' | 'no' | 'unsure' }
  suggested_urgency: 'low' | 'needs_attention' | 'before_next_guest' | 'critical' }
type OpenIssue = { issue_id: UUID; job_section_id: UUID | null; room: string | null; category: string; urgency: string; title: string; created_at: string; from: 'analyzer' | 'report' }
type ApiError = { error: { code: string; message: string; retry_after_seconds: number | null; receipt: Receipt | null } }

// Requests (POST body) and successful responses
context      { action, job_id }                    -> { practice: true } | { practice: false, home: { name, locked: true }, job: { id, date, status },
                                                        rooms: { id, name, floor }[], sections: { job_section_id, title, rooms: { id, name, floor }[] }[], limits: { max_media: 6, max_voice: 1, max_mb: { photo: 15, video: 50, voice: 10 }, left_this_job, left_today } }
open_issues  { action, job_id }                    -> { issues: OpenIssue[] }
start        { action, job_id, request_id }        -> { receipt: Receipt }
add_media    { action, request_id, capture_id, kind, content_type, device_time? } -> { receipt: Receipt }
remove_media { action, request_id, capture_id }    -> { receipt: Receipt }
analyze      { action, request_id, job_id?, job_section_id?, room_id? | room_label?, note?, frames?: { [video_capture_id]: string[] } }
                                                   -> { receipt: Receipt, analysis: CleanerAnalysis, open_issues: OpenIssue[] }   (practice: { practice: true, analysis })
status       { action, request_id }                -> { receipt: Receipt, analysis: CleanerAnalysis | null, final: object | null }
receipts     { action, job_id }                    -> { receipts: Receipt[] }
submit       { action, request_id, final: { title, description?, category?, urgency?, job_section_id?, room_id? | room_label? }, attach_to_issue_id?, cleaner_disagrees?, cleaner_note? }
                                                   -> { receipt: Receipt }
discard      { action, request_id }                -> { receipt: Receipt }
```
Upload path: `cleaning/{job_id}/{the signed in user's id}/{request_id}/{capture_id}.{ext}` in bucket `rs-media`, with the cleaner's own session, `contentType` set, standard upload (no upsert).

### 10.6 Usage limits (settings, server side)
2 analyses per request; 5 submitted assessments per job; 15 analyses per cleaner per day; 6 photos or videos and 1 voice per request. Counted from the request table, so retries of the same request_id do not count twice. The existing management limit (150 a day per admin) is unchanged.

## 11. Preserving the existing Analyzer (regression)
Before cleaner-analyzer is deployed, the shared module ships inside kdabra-walk alone and must pass:
1. Repair assessment with photos only, with a video (frames plus Gemini), with voice, with typed context only, with a home and room, without a home.
2. Follow up questions, What's here, media analysis and walkthrough review (other modes of the same function).
3. Saved assessment shape (data.v 2) identical in keys to before; Attach to Home, Repair task, Maintenance reminder, Analyzer PDF and Email me work on a new assessment.
4. The admin daily limit and admin only checks unchanged.
Then cleaner-analyzer is tested with SQL tests that roll back (every rule in sections 5, 6, 8, 9 and 10) and an end to end run with a test cleaner on a test job. kdabra-walk is redeployed only on Bryan's push, with the previous version kept for rollback.

## 12. Backup and rollback
- Before the first migration: confirm in the Supabase dashboard that daily backups exist for the project (the status file of Dec 5 lists the daily backup as still unconfirmed) and note the latest backup time in the changelog.
- Every migration is first run on the live schema inside a transaction that is rolled back, and ships with its rollback lines in its header.
- Order: tables and functions (switch off) → shared module in kdabra-walk (regression) → cleaner-analyzer → storage policy → mapping of Currie and Copperfield → test job → Bryan turns the switch on.
- Rollback: switch off first (instant), then drop the storage policy, then remove the function, then the migrations in reverse. Submitted assessments, issues and evidence are kept.

## 13. Acceptance criteria (each must pass before the switch is turned on)
1. A cleaner signed in through the existing sign in can open the Analyzer only for their own job in in_progress or corrections_required; every other job state and every other cleaner's job is refused.
2. After clock out (job leaves in_progress), analyze, add_media, upload and submit are refused; status and receipts still work.
3. A practice job makes no engine call, no upload, no request, assessment, capture, issue or notification (checked by counting rows before and after).
4. A job whose home is not linked gets HOME_NOT_LINKED; no RoyalSTR Home or walkthrough is created.
5. The home cannot be chosen or changed by the app; a forged home id in any body is ignored.
6. Analyze returns only the section 7 fields; a response scan finds no cost, trade or technical fields.
7. Submit creates exactly one assessment on the linked home and room, captures with created_by the cleaner, one issue or one evidence link, and one notification; repeating submit with the same request_id changes nothing.
8. Attaching to an existing open issue creates no new issue.
9. Removing the cleaner (inactive), cancelling the job or ending the clean during an upload makes the next upload fail; during an analysis, the result is not saved.
10. Concurrent analyze and submit calls behave as in 10.4.
11. Orphaned staged files are deleted by the cleanup job; submitted evidence is never deleted.
12. The management Analyzer passes section 11, shows the cleaner finding on the right home with its source, original files and the cleaner's corrections, and can turn it into a Repair task with the existing approval steps.
13. Manus confirms every requirement in its "KDABRA Analyzer Integration Requirements" document is covered by this contract, or lists the gaps.

## 14. Open questions for Manus
1. Answered Dec 5, 2026: TenOuttaTen uses the same Supabase project and the same cleaner accounts.
2. Answered Dec 5, 2026: TenOuttaTen uses job_sections. Resolved in section 19.
3. Answered Dec 5, 2026: Report Issue used local practice storage. Resolved in section 19.
4. Any requirement in Manus's document not covered here.

## 15. Implementation status (Dec 5, 2026, branch royalstr-intel)

Built, tested in isolation, not live:

| Piece | Where | Tests |
|---|---|---|
| Shared engine | supabase/functions/_shared/analyzer.ts (kdabra-walk now imports it) | supabase/functions/tests/analyzer_regression_test.ts: the frozen pre change kdabra-walk and the new one get identical AI requests, saved rows and responses in 5 scenarios (repair with photo, video plus voice, both, What's here, follow up); 6 pass. A one word prompt change makes 4 fail, so the test is sensitive. |
| Database layer | supabase/migrations/20261205180000_0087_cleaner_analyzer.sql (rollback lines in its header) | supabase/tests/cleaner_analyzer/run.sh on a throwaway Postgres 16 with the live table definitions: 94 checks pass. Removing the clean must be active rule makes it fail at once. |
| Gateway | supabase/functions/cleaner-analyzer/index.ts | supabase/tests/cleaner_analyzer/run_e2e.sh: the real gateway code against the real SQL, uploads through the real storage policy as the cleaner; 11 pass. Letting the trade through to the cleaner makes it fail. |

Differences from version 2: video limit 50 MB (bucket limit), HEIC not accepted, cleaner corrections in data.cleaner_report instead of the correction column, a failed request writes no assessment, an analysis discarded because files changed does not count toward the 2, analyze takes job_id for practice, condition, retake and suggested_urgency added to the cleaner fields, SERVER error and cleanup action added.

Not checked in isolation (checked at go live): Supabase's own storage service applying the policy (the tests insert into storage.objects the way storage does), the real Anthropic and Gemini answers, deployed CORS, and whether the postgres role on the live project reads storage.objects in the definer functions (it does on Supabase projects; verified by the rolled back live run in section 12).

## 16. Test instructions for Manus

Now: build and test against the sandbox in tools/tenouttaten-sandbox (README there): the real gateway and the real database rules on a local throwaway database, sign in accounts, test jobs for every case, and controls to play the manager. Its smoke test (34 checks) shows the expected calls end to end. Later, the same steps are repeated in the staged test on the real project after Bryan's final approval (section 18). Every call is POST {action, ...} with the cleaner's session.

1. context with a job of the test cleaner in progress: home name locked, rooms, limits. With the practice account: {practice: true} only.
2. start with a new request_id. Call it again: same receipt.
3. Upload a JPEG to rs-media at cleaning/{job_id}/{your user id}/{request_id}/{capture_id}.jpg with the cleaner's session, then add_media with content_type image/jpeg. Repeat add_media: same receipt.
4. Try uploading under another cleaner's id, a .heic file, an 8th file, or after the request is submitted: storage must refuse.
5. analyze with a note and a room. Check the response has only section 7 fields; scan it for cost, trade, technical_name, next_step: none may appear. Check open_issues.
6. Add a second photo, then call submit: WRONG_STATE (analysis out of date). analyze again, then submit with your corrections. Call submit again: same receipt.
7. Report Issue screen: call open_issues first; submit a second finding with attach_to_issue_id: no new issue.
8. Kill the connection during analyze, then call status with the same request_id and continue from the state it returns. Never make a new request_id to retry.
9. Ask management to move the job to awaiting QC: start, add_media, analyze and submit must refuse with JOB_NOT_ACTIVE; status and receipts still work.
10. Error handling: show the message from error.message, act on error.code as in 10.5, and use error.receipt when present.
11. Practice: run the Analyzer tile in Practice Mode against a practice clean: sample result, no upload, nothing saved.

## 17. Currie and Copperfield mapping for management verification (prepared, not applied)

File: supabase/prepared/0088_link_currie_copperfield.sql (outside the migrations folder). It creates one RoyalSTR Home per rental (no walkthrough) and links it, recording Bryan as verifier. It refuses to run unless every value below still matches, and refuses a second run. Tested on a throwaway copy: both linked, no other column changed, second run refused.

| Cleaning home (properties) | Address on record | Hospitable property | New RoyalSTR Home | Kind of home | Rooms the cleaner can pick |
|---|---|---|---|---|---|
| Currie Condo, bc2a400f-2282-4cbe-b844-3b36f11f00df | 408, 370 Dieppe Drive SW, Calgary, AB T3E 0E6 | 24e6255c-1860-4436-a30c-6ea8b7ba2391 | Currie Condo, 128be54e-5688-48fa-a5c1-5b47e5784696, STR, active | Apartment or condo (condo board: yes) | 5 physical rooms, each linked to its checklist section: Kitchen, Living room, Primary bedroom, Laundry, Balcony. Arrival, Bathrooms and Final inspection link to no room for now. |
| Chic Copperfield Townhouse, 4ced1abc-38a7-4e25-aaaf-d15343230fc9 | 216 Copperleaf Way SE, Calgary | 60641c2c-8f39-4a24-96d8-1a018c59b2bf | Chic Copperfield Townhouse, 40220394-b53f-4df4-9cea-dc9511bfce12, STR, active | Townhouse (condo board: to be answered) | None yet (no cleaning checklist); cleaners type the room |

Management checks: the two addresses are right (Copperfield has no postal code on record), the kinds of home, Currie's 5 rooms and their checklist links, and that Copperfield's condo board answer is left for the Home screen. Later, management names Currie's 2 bathrooms (and its second bedroom, if the checklist should cover it) as rooms of the Home and links the Bathrooms section to them with rs_map_section_room. The file also checks Currie's checklist sections still match before running. Note: Currie is flagged is_demo in properties although it is a real rental; the cleaner Analyzer ignores is_demo, and this file does not change it.

## 18. Final approval step (one decision by Bryan, run in this order)

Nothing below has been done. Each line is reversible as noted.
1. Backups: confirm Supabase daily backups exist and note the latest time (separate backup project). Gate for everything below.
2. Rolled back run of 0087 on the live schema (begin, apply, check, rollback). Changes nothing.
3. Apply 0087 (switch created off). Rollback: header of the file.
4. Redeploy kdabra-walk with the shared engine (regression already identical). Rollback: redeploy v14.
5. Deploy cleaner-analyzer. Off by the switch. Rollback: delete the function.
6. Apply prepared 0088 (Currie and Copperfield, after section 17 is checked). Rollback: header of the file.
7. Apply prepared 0089 (daily cleanup at 3:17 AM Calgary). Rollback: cron.unschedule.
7a. Apply prepared 0090 (report_issue refuses a section of another clean). Rollback: previous definition.
8. Staged test on the real project: a real admin turns the switch on during a test window; Manus runs section 16 with a test clean assigned to a real (not practice) cleaner account; the switch goes off again after the window.
9. Turn the switch on for good.

## 19. Reconciliation with Manus's ANALYZER_V2_RECONCILIATION.md (version 2.2, Dec 5, 2026)

Written from the two findings as relayed by Bryan; the reconciliation document itself was not available here. Manus confirms the rest of his document item by item.

### Finding 1: TenOuttaTen uses job_sections, the Analyzer uses rs_rooms

- A job section is a checklist step copied from the home's cleaning checklist (template_sections) on every clean. It is not a physical room: some cover no room (Arrival, Final inspection), some cover several (Bathrooms).
- Physical rooms exist once, in rs_rooms of the linked RoyalSTR Home. Table cleaning_section_rooms (admin verified through rs_map_section_room, who and when recorded) says which rooms each checklist section covers, per cleaning home. Nothing is copied or created from sections; job sections of past and future cleans resolve through their checklist section.
- context returns sections [{job_section_id, title, rooms}]. The app sends the job_section_id it already has to analyze and submit, and a room_id only when the section covers more than one room and the cleaner picks one.
- Rules: one room → that room; several → one of them, or none yet (the section title is the label); none → the section title is the label; a room outside the section → INVALID_REQUEST. Without a section, a room_id of the home or a typed room_label still work.
- The issue is filed exactly as report_issue files it: issues.job_section_id and section_label = the section title (a chosen room is added to the notes), and the section is marked needs_attention. The assessment and its files sit on the physical room.

### Finding 2: Report Issue used local practice storage

No new backend. For real jobs TenOuttaTen calls the existing functions with the cleaner's own session; Practice Mode keeps local storage for practice only. Report Issue works whether or not the Analyzer switch is on or the home is linked.

1. Duplicate check: read issues where job_id = the job and status in (open, in_progress), newest first. Cleaners can read their own job's issues, the Analyzer's included.
2. New issue: rpc report_issue(p_job_id, p_section_id, p_category, p_urgency, p_notes) → issue id.
3. Photos on a new or existing issue (Analyzer issues included): upload to bucket job-photos at {job_id}/{file name}, then rpc register_photo(p_job_id, p_section_id, null, p_issue_id, 'damage', p_path, p_caption).
4. Analyzer evidence on a Report Issue item: Analyzer submit with attach_to_issue_id.

### Tests
Database rules 115 checks (21 new: mapping is admin only, rooms must belong to the linked Home, sections to the home's checklist, every resolution rule, the issue filed like report_issue, and both directions of evidence between Report Issue and the Analyzer). Gateway 11. Sandbox 34 checks with the official Supabase client, including report_issue, register_photo, reading issues and sections, and job-photos uploads. Prepared Currie mapping: 6 checks.

## 20. Answers to ANALYZER_V2_RECONCILIATION.md (version 2.3, Dec 5, 2026)

Manus's five questions, answered against the implemented backend. Section 10.3 is the final wire definition for this milestone.

| # | Question | Answer |
|---|---|---|
| 1 | Wire schema | Section 10.3 types are final. Differences from the local simulator's labelled assumptions: frames is an object map {video capture_id: [base64 JPEG]}, not an array; open_issues returns {issues: [...]}; analyze returns the key open_issues; limits are max_mb in MiB (a file passes when its size is at most n × 1,048,576 bytes); guest_ready is 'yes', 'no' or 'unsure' (the app chooses the display words). |
| 1 | Room precedence | job_section_id first, then a room_id that must be within that section, then room_label only when no room resolved. Submit's final fields replace the analyze values by the same rules. |
| 1 | File extension | From content_type (section 10.2 add_media). Upload the file under that extension before add_media. |
| 1 | Text or voice only | Not analyzed: at least one photo or video is required, as in the management Analyzer. Notes or voice alone return MEDIA_NOT_READY and count no attempt. Words alone belong in Report Issue. |
| 1 | Both attempts fail | State failed. Submit needs the cleaner's own description; no assessment is written; the issue carries the description and files; the alert says it was not analysed. |
| 1 | What invalidates an analysis | Adding or removing a file. Room and note are not stored evidence: a new analyze uses the new values, and submit can correct the room. The out of date analysis is kept on the request for the record. |
| 1 | After two attempts | No third analysis (LIMIT_REACHED). If the draft has no current analysis, it becomes failed, so the cleaner can still send their own description with the files. |
| 2 | Eligibility | Exactly the existing rule: active cleaner, assigned, job not cancelled, status in_progress or corrections_required. Checkout is not checked: clock out moves a clean to awaiting_qc, and corrections_required reopens it, as for job photos today. Check in is not checked separately (clock in is what makes a clean in_progress). Show the Analyzer for exactly those two statuses; a checkout must be empty condition in the app would block corrections. |
| 2 | Storage predicates | Policy ca_cleaner_upload: insert, TO authenticated, bucket rs-media, name under cleaning/, and ca_upload_allowed(name): path cleaning/{job}/{auth.uid()}/{request}/{capture}.{jpg, jpeg, png, webp, mp4, mov, webm, m4a}; ca_eligible = switch on, role cleaner and active, the caller's job, not cancelled, not practice, in_progress or corrections_required, home linked; the request is the caller's, on that job, open or analyzed; fewer than 7 files. The only other insert policy on rs-media is the existing admins only rs_media_upload; policies combine with OR, so a cleaner can upload only through ca_cleaner_upload. No cleaner select, update or delete policy. |
| 2 | Staged bytes bound | At most 7 files of up to 50 MB per draft, at most 3 unfinished drafts per cleaner per clean, cleanup after 24 hours (never registered) or 7 days (unsubmitted). |
| 3 | Repeat analyze | Every analyze call is a new attempt; there is no replay by payload. After a lost analyze response, call status first: analyzing → wait (IN_PROGRESS); analyzed → use the returned analysis. A changed note or room is not a conflict: the latest analyze wins. |
| 3 | Stalled attempt fencing | Each attempt has a number. A result or failure from an attempt that was restarted as stalled is never saved over the newer attempt (WRONG_STATE). |
| 3 | Interrupted upload | Upload again to the same path. If storage answers that the file already exists, it arrived: call add_media. If add_media answers MEDIA_NOT_READY, upload again. |
| 3 | Quotas and bounds | Per draft limits are atomic (row lock). The per clean and daily counts are checked inside each action's transaction; two simultaneous calls on different drafts can pass the edge by one. Frames: up to 4 per video, 2,000,000 base64 characters each, 12,000,000 in total per call (MEDIA_TOO_LARGE). |
| 3 | Draft recovery | status returns receipt, analysis, final and draft {job_section_id, room_id, room_label, note}. receipt.media is the authoritative file list: a local original missing from it is uploaded again under a new capture_id while the draft is open or analyzed. Files never move to another account or clean: the path carries both and storage refuses anything else. The engine's original result (assessment data) and the cleaner's corrections (data.cleaner_report) stay separate. |
| 4 | Report Issue adding to an existing issue | register_photo(p_job_id, p_section_id, null, p_issue_id, 'damage', p_path, p_caption): a photo with a caption on any open issue of the same clean, Analyzer issues included. There is no existing note only attachment action, and none is being added in this milestone; a note without a photo is a new report_issue, and management closes duplicates. |
| 4 | Open issue DTO for Report Issue | Read issues where job_id = the clean and status in (open, in_progress), newest first; columns id, job_section_id, section_label, category, urgency, status, notes, created_at. |
| 4 | report_issue retries | report_issue has no idempotency token. After a lost response, read the clean's issues reported by the cleaner in the last 10 minutes with the same notes before sending again. |
| 4 | Cross clean section gap | Confirmed on the live definition: report_issue accepted a section of another clean and marked it needs_attention. Prepared fix supabase/prepared/0090_report_issue_section_check.sql (refuses it with register_photo's wording; nothing else changes), tested, applied only in the final approval step. The sandbox already runs the fixed version. |
| 5 | Origin and environment | Production CORS: https://tenouttaten.ca and https://www.tenouttaten.ca. A test origin is added as one exact value in the function's CLEANER_ANALYZER_ORIGINS setting (no code change, no wildcard) once Manus sends the exact preview origin and Bryan approves. Until then, test in the sandbox (localhost origins). The live integration test is section 18 step 8: a real, not practice, test cleaner account on a test clean, the switch on for that window only. |

Tests for these answers: database rules 129 checks (14 new), gateway 12, sandbox 34.
