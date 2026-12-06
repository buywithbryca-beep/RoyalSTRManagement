# TenOuttaTen Analyzer integration contract, version 2.3 (implemented)

RoyalSTR for Manus. Dec 5, 2026. Version 2.1 records what was built and tested. Section 15 lists where it differs from version 2. Version 2.2 answers Manus's ANALYZER\_V2\_RECONCILIATION.md findings on rooms and Report Issue (section 19). Version 2.3 answers its five questions (section 20).

Status: built and tested in isolation (section 15). Not applied, not deployed, feature switch off. Live migration, deployment and activation wait for Bryan's single final approval step (section 18).

Code: GitHub repository royalstr-ops, branch royalstr-intel, commit 6b6a8d7 (6b6a8d733ad22c0286c663164eb550f182ef6a24). Build the cleaner screen now against the sandbox (section 16), sent with this document as tenouttaten-sandbox.zip and also in the repository at tools/tenouttaten-sandbox.

Objective: one property record, one Analyzer intelligence engine, one maintenance workflow, two purpose built application interfaces. TenOuttaTen keeps its own Electric Cobalt interface; RoyalSTR keeps its management Analyzer. Both use the same engine and write to the same records.

Reconciliation note: this version applies Bryan's 15 required adjustments. Before sign off, Manus confirms every requirement in its "KDABRA Analyzer Integration Requirements" document is covered here, or lists what is not (section 13).

## 1. Verified current state (Dec 5, 2026, live database and code)

| Piece | Verified fact |
| --- | --- |
| Analyzer engine | Edge function kdabra-walk, mode repair. Admins only. Up to 6 photos or videos, 4 still frames per video, typed context up to 3,000 characters, optional voice. Diagnosis by Anthropic; Gemini watches the first video with sound and transcribes voice. Keys are server secrets. |
| Analyzer records | rs\_captures (original files, private bucket rs-media), rs\_observations kind assessment (data.v 2). Admin read only. |
| Attach to Home | rs\_attach\_assessment sets the assessment's home and room (rs\_properties, rs\_rooms). Admin only. |
| Repair tasks and costs | rs\_save\_task, rs\_tasks. Admin only; tasks go to a team admin. This is management approval. |
| Cleaner authorization | job\_editable\_by\_me(job): the caller is the job's cleaner, active, the job is not cancelled, and its status is in\_progress or corrections\_required. is\_assigned(job) is the same without the status condition. |
| Existing Report Issue | report\_issue(job, section, category, urgency, notes): checks job\_editable\_by\_me, writes issues, notifies admins for critical and before\_next\_guest. Urgency values: low, needs\_attention, before\_next\_guest, critical. |
| Practice cleans | new\_practice\_clean: the practice account (profiles.is\_test) and external\_source seed. properties.is\_demo is NOT a practice signal: Currie Condo is flagged is\_demo but is a real rental. |
| Property records | properties (cleaning): Currie Condo, Chic Copperfield Townhouse. rs\_properties (RoyalSTR Homes): test homes only. No link yet (section 17 prepares it). |

## 2. Gates before any build reaches production

1. Identity: confirmed by Manus on Dec 5, 2026. TenOuttaTen signs cleaners in to RoyalSTR's Supabase project gshyqoxhlzlcscvpecah as the existing cleaner accounts. No other authentication system or user table.
2. Property mapping verified by management (section 17).
3. Backups confirmed and rollback scripts tested. Backups are a separate project, required before any live database change; they do not block building the screen or sandbox testing.
4. Regression tests of the existing RoyalSTR Analyzer pass (section 11; passed in isolation).
5. Feature switch app\_settings.cleaner\_analyzer stays off until integration testing is complete and Bryan turns it on.

## 3. Architecture

- One edge function, cleaner-analyzer, is the cleaner door. It signs nothing in itself; it reads the caller's Supabase session.
- The Analyzer diagnosis lives in one shared module, supabase/functions/\_shared/analyzer.ts. kdabra-walk and cleaner-analyzer both import it. One engine.
- For cleaners the same single model call also produces cleaner\_guidance (safe\_steps, do\_not, guest\_ready). Management output is unchanged.
- TenOuttaTen builds its own Analyzer screen in its Electric Cobalt interface, inside the active job, and navigates back to that job internally. No redirect to royalstr.ca.
- Every rule (who, which clean, state, limits, practice, duplicates) is enforced in Postgres by the ca\_\* functions of migration 0087. The gateway never decides authorization by itself.

## 4. One property record: the mapping

- properties.rs\_property\_id (unique, nullable) plus rs\_link\_verified\_by and rs\_link\_verified\_at.
- Admin only function rs\_link\_cleaning\_home(p\_property, p\_home) records who verified the match and when; null unlinks.
- A job whose cleaning home has no verified link gets HOME\_NOT\_LINKED. Nothing is guessed or created automatically. Cleaner assessments never create a walkthrough.

## 5. Eligibility and authorization

1. Every protected action re-checks at the moment it runs: signed in; profiles.role cleaner; active; the job is the caller's and in\_progress or corrections\_required; the job is not practice; the home link exists; the feature switch is on. There is no access window after checkout.
2. Correction state: when management sets a job to corrections\_required, the cleaner may analyze and submit again for that job. Earlier submissions stay as they are.
3. Recovery: actions receipts and status are read only and need only that the job is the caller's (not cancelled), so a cleaner sees the outcome of their own requests after the clean ends. They never allow new analysis, media or submission.
4. Authorization lost during work:
   - Upload: the storage policy is evaluated on every upload, so an upload after the clean ended is refused.
   - Analysis: checked before the engine runs and again before the result is saved. If lost in between, the result is discarded, the request becomes revoked, and the response is JOB\_NOT\_ACTIVE.
   - Submission: checked inside the same database transaction that writes the records. If lost, nothing is written.
5. Cleaners never read rs-media, rs\_observations, rs\_captures, rs\_tasks or any management table directly. All cleaner reads go through cleaner-analyzer and return only the fields in section 7.

## 6. Practice Mode isolation

- The server decides practice: the caller is the practice account (profiles.is\_test) or the job's external\_source is seed. Never properties.is\_demo.
- For practice jobs, context returns {practice: true} and analyze (with job\_id) returns a fixed sample marked practice: true. No engine call, no upload, and nothing is written. start and submit return PRACTICE\_ONLY.
- The storage policy refuses cleaner uploads for practice jobs.

## 7. What a cleaner may see

Returned to cleaners: condition (one line headline, also the suggested title), summary, component, visible\_condition, urgency, urgency\_reason, safety\_now, questions, retake (how to take a clearer photo, when needed), cleaner\_guidance (safe\_steps, do\_not, guest\_ready), suggested\_urgency (the engine urgency on the issue scale), the home name (locked), the job date, rooms of the linked home, open issues on the same job, and their own request receipts.

Never returned to cleaners: cost (any part), trade, professional\_required, technical\_name, alternatives, causes, considerations, time\_range, next\_step, related\_components, other homes, other jobs, other cleaners' requests, guest names, door codes, Wi Fi, pay, financials, owner reports, KDABRA chat, management actions. Alerts and issue notes written by this door never contain cost or trade.

## 8. Media: storage, limits and formats

- Bucket rs-media (private). Path: cleaning/{job\_id}/{the signed in cleaner's user id}/{request\_id}/{capture\_id}.{ext}
- The app uploads directly with the cleaner's own Supabase session, contentType set, no upsert. Signed upload URLs are not used, because they cannot be revoked once issued; the storage policy is evaluated by Postgres on every upload instead.
- Before a file is accepted, storage requires: the job is eligible and not practice, the cleaner folder is the caller's, the request was started and is open or analyzed, the file name is {capture\_id}.{jpg, jpeg, png, webp, mp4, mov, webm or m4a}, and the request holds fewer than 7 files. The bucket refuses anything over 50 MB.
- Then add\_media checks the size and type storage recorded (not what the phone says): photo JPEG, PNG or WebP up to 15 MB; video MP4 or QuickTime up to 50 MB; voice WebM, MP4 or M4A up to 10 MB; at most 6 photos or videos and 1 voice per request. A refused file is deleted from storage at once.
- **Video limit: 50 MB**, the bucket limit. Keep clips short or record at a lower resolution; send 1 to 4 still frames per video (JPEG, base64) with analyze.
- **HEIC is not accepted.** The engine cannot read it. Convert every photo to JPEG on the phone before upload (for example draw it to a canvas and export image/jpeg at about 0.85 quality, longest side 2,000 to 2,400 px). This also keeps photos well under 15 MB.
- The phone keeps its own copy for previews; cleaners cannot read files back from storage.
- On submit, registered files become rs\_captures of the linked home (no walkthrough, room as chosen, created\_by the cleaner, device\_time as recorded on the phone, capped at the server time). Files are not moved.
- Daily cleanup: files under cleaning/ never registered to a live request are deleted after 24 hours; files of requests discarded, revoked, failed or left unsubmitted are deleted 7 days after the request's last change. Submitted evidence is never deleted.

## 9. Duplicate protection across Analyzer and Report Issue

1. Retries never duplicate: request\_id (made on the phone) is unique; every action on it is safe to repeat.
2. One assessment belongs to one issue (table issue\_evidence, one row per assessment).
3. analyze returns open\_issues: open issues on the same job (Analyzer and Report Issue ones), newest first, each with its room and where it came from. The cleaner chooses Add to this issue (attach\_to\_issue\_id) or This is a new problem. Adding evidence creates no new issue.
4. TenOuttaTen's Report Issue screen reads the open issues on the job directly before calling report\_issue, and offers to add photos to an existing issue instead with register\_photo (section 19). report\_issue and register\_photo are unchanged.
5. Free text duplicates between different people cannot be fully prevented; the open issue list is the safeguard and management can close a duplicate.

## 10. API (as implemented)

Endpoint: POST https://gshyqoxhlzlcscvpecah.supabase.co/functions/v1/cleaner-analyzer (not deployed yet; use the sandbox, section 16). Headers: Authorization: Bearer {cleaner session access token}; apikey: {publishable key}; Content-Type: application/json. With the Supabase client: functions.invoke('cleaner-analyzer', { body }). CORS: https://tenouttaten.ca and https://www.tenouttaten.ca. Every body has "action". Ids marked as made by the phone are UUIDs the app generates.

### 10.1 Request states

open (files can be added) → analyzing → analyzed (cleaner reviews and corrects) → submitted. Also: discarded (cleaner cancelled), revoked (authorization lost during an analysis), failed (engine failed twice; the cleaner can still submit their own description).

### 10.2 Actions

| Action | Body | Returns | Allowed when |
| --- | --- | --- | --- |
| context | job\_id | home {name, locked: true}, job {id, date, status}, rooms, sections (job\_section\_id, title, the rooms each covers), limits; or {practice: true} | eligible job |
| open\_issues | job\_id | issues: open issues on the job, newest first, each with its job\_section\_id | eligible job |
| start | job\_id, request\_id (made by the phone) | receipt; the same receipt on repeat | eligible job, not practice |
| add\_media | request\_id, capture\_id (made by the phone), kind (photo, video, voice), content\_type, device\_time | receipt. content\_type sets the file extension the server expects: image/jpeg jpg, image/png png, image/webp webp, video/mp4 mp4, video/quicktime mov, audio/webm or video/webm webm, audio/mp4 or audio/m4a m4a. Upload the file under that name first. Adding or removing a file after an analysis makes it out of date. | eligible job, state open or analyzed |
| remove\_media | request\_id, capture\_id | receipt; the staged file is deleted | eligible job, state open or analyzed |
| analyze | request\_id, job\_id (needed for practice), job\_section\_id (the checklist section the cleaner is in) and/or room\_id, or room\_label, note (up to 3,000 characters), frames {video capture\_id: up to 4 base64 JPEG stills} for every registered video; the registered voice note is used automatically | receipt, analysis (section 7), open\_issues; practice: {practice: true, analysis} | eligible job, state open or analyzed, at most 2 analyses per request (an analysis thrown away because files changed does not count) |
| status | request\_id | receipt, analysis when analyzed, final after submit | the caller's own request (read only) |
| receipts | job\_id | receipts of the caller's own requests on that job | the caller's own job (read only) |
| submit | request\_id, final {title up to 120, description up to 3,000 (required when failed), category (maintenance, appliance, safety, broken\_damaged), urgency (low, needs\_attention, before\_next\_guest, critical; default from the engine), job\_section\_id and/or room\_id, or room\_label (optional correction, same rules as analyze)}, attach\_to\_issue\_id or null, cleaner\_disagrees, cleaner\_note up to 1,000 | receipt with assessment\_id (null when failed) and issue\_id; the same receipt on repeat | eligible job, state analyzed with a current analysis, or failed |
| discard | request\_id | receipt (discarded); staged files deleted | the caller's own request, not submitted |

Urgency from the engine to the issue scale: low to low; moderate to needs\_attention; high to before\_next\_guest; immediate to critical. The cleaner may change it; both values are kept.

### 10.3 Exact types

```ts
type UUID = string
type Receipt = { request_id: UUID; job_id: UUID
  state: 'open' | 'analyzing' | 'analyzed' | 'submitted' | 'discarded' | 'revoked' | 'failed'
  media: { capture_id: UUID; kind: 'photo' | 'video' | 'voice' }[]
  analysis_current: boolean; analysis_attempts: number
  assessment_id: UUID | null; issue_id: UUID | null; attached_to_existing: boolean
  created_at: string; updated_at: string; submitted_at: string | null }
type CleanerAnalysis = { condition: string; summary: string; component: string; visible_condition: string
  urgency: 'low' | 'moderate' | 'high' | 'immediate'; urgency_reason: string; safety_now: string
  questions: string[]; retake: string
  cleaner_guidance: { safe_steps: string[]; do_not: string[]; guest_ready: 'yes' | 'no' | 'unsure' }
  suggested_urgency: 'low' | 'needs_attention' | 'before_next_guest' | 'critical' }
type OpenIssue = { issue_id: UUID; job_section_id: UUID | null; room: string | null; category: string; urgency: string
  title: string; created_at: string; from: 'analyzer' | 'report' }
type ApiError = { error: { code: string; message: string; retry_after_seconds: number | null; receipt: Receipt | null } }

// POST body -> success response
context      { action, job_id } -> { practice: true }
             | { practice: false, home: { name, locked: true }, job: { id, date, status },
                 rooms: { id, name, floor }[], sections: { job_section_id, title, rooms: { id, name, floor }[] }[],
                 limits: { max_media: 6, max_voice: 1, max_mb: { photo: 15, video: 50, voice: 10 }, left_this_job, left_today } }
open_issues  { action, job_id } -> { issues: OpenIssue[] }
start        { action, job_id, request_id } -> { receipt: Receipt }
add_media    { action, request_id, capture_id, kind, content_type, device_time? } -> { receipt: Receipt }
remove_media { action, request_id, capture_id } -> { receipt: Receipt }
analyze      { action, request_id, job_id?, job_section_id?, room_id? | room_label?, note?, frames?: { [video_capture_id]: string[] } }
             -> { receipt: Receipt, analysis: CleanerAnalysis, open_issues: OpenIssue[] }
             (practice -> { practice: true, analysis: CleanerAnalysis })
status       { action, request_id } -> { receipt: Receipt, analysis: CleanerAnalysis | null, final: object | null }
receipts     { action, job_id } -> { receipts: Receipt[] }
submit       { action, request_id, final: { title, description?, category?, urgency?, job_section_id?, room_id? | room_label? },
               attach_to_issue_id?, cleaner_disagrees?, cleaner_note? } -> { receipt: Receipt }
discard      { action, request_id } -> { receipt: Receipt }
```

### 10.4 What submit writes (one database transaction, safe to repeat)

1. rs\_captures for each registered file, on the linked RoyalSTR Home, created\_by the cleaner.
2. One rs\_observations assessment on the linked home and room, as Attach to Home records it, with data.source (app tenouttaten, job, cleaner, request, room label, note, analyzed and submitted times, model). The engine's original output is kept unedited. The cleaner's title, description, category, urgency, disagreement and note are kept beside it in data.cleaner\_report. A failed request writes no assessment: the issue and files carry the cleaner's own words. Analyses made out of date by a file change are kept on the request for the record.
3. A new issue (cleaning home, job, category, urgency, notes = title and description, reported\_by the cleaner), or with attach\_to\_issue\_id no new issue; then the issue\_evidence link.
4. One admin alert (type cleaner\_finding), for every urgency, with no cost or trade.

Never written: walkthroughs, repair tasks, costs, assignments, emails.

### 10.5 Concurrency, timeouts and recovery

- A second analyze while one runs gets IN\_PROGRESS (409, retry\_after\_seconds). An analysis running longer than 3 minutes is treated as stalled and may be retried; it counts as an attempt.
- Two submit calls: one wins; the other gets the same receipt.
- After a timeout or lost connection, call status with the same request\_id first, then continue from the state it returns. Never make a new request\_id to retry.
- Engine unavailable: AI\_UNAVAILABLE and the request stays open; after the second failure the state is failed and the cleaner can submit their own description.

### 10.6 Errors

Body: { "error": { "code", "message" (plain words to show the cleaner), "retry\_after\_seconds", "receipt" } }

| HTTP | Code | Meaning | App behaviour |
| --- | --- | --- | --- |
| 400 | INVALID\_REQUEST | Missing or malformed field, or a video without frames | Fix and resend |
| 401 | SIGN\_IN | No or expired session | Refresh the session, repeat with the same request\_id |
| 403 | NOT\_A\_CLEANER | Caller is not an active cleaner | Hide the Analyzer |
| 403 | NOT\_YOUR\_JOB | Job not assigned to the caller | Back to the job list |
| 403 | JOB\_NOT\_ACTIVE | Clean not in progress or corrections required, or authorization lost | Explain; back to the job |
| 403 | UPLOAD\_REFUSED | Comes from the storage upload itself, as a storage error: authorization lost, wrong path, file type, or 7 files already | Stop uploading; call status |
| 403 | PRACTICE\_ONLY | Practice job: nothing is saved | Show the practice result only |
| 404 | REQUEST\_NOT\_FOUND | Unknown request\_id for this cleaner | Call receipts |
| 409 | HOME\_NOT\_LINKED | Home not linked to a verified RoyalSTR Home | Use Report Issue instead |
| 409 | IN\_PROGRESS | Analysis already running | Wait retry\_after\_seconds, then status |
| 409 | WRONG\_STATE | Not allowed in the current state, including an out of date analysis (receipt included) | Follow the receipt |
| 409 | ISSUE\_NOT\_OPEN | attach\_to\_issue\_id is closed or on another job | Refresh open\_issues |
| 413 | MEDIA\_TOO\_LARGE | File or count over the limits | Retake or remove |
| 415 | MEDIA\_TYPE | File type not accepted (HEIC included) | Convert to JPEG, retake |
| 422 | MEDIA\_NOT\_READY | File not in storage yet | Upload again, then add\_media |
| 429 | LIMIT\_REACHED | Over the limits in 10.7 | Use Report Issue instead |
| 500 | SERVER | Unexpected server error | Retry with the same request\_id |
| 502 | AI\_UNAVAILABLE | Engine did not answer | Retry later with the same request\_id |
| 503 | ANALYZER\_OFF | Feature switch off | Hide the Analyzer |

### 10.7 Usage limits

2 analyses per request; 5 submitted findings per job; 15 analyses per cleaner per day; 6 photos or videos and 1 voice per request. Retries of the same request\_id do not count twice.

## 11. Preserving the existing Analyzer (regression)

The frozen pre change kdabra-walk and the new one, run side by side against the same mocked Supabase, Anthropic and Gemini, produce identical AI requests, saved rows and responses for: repair with photos, home and room; video frames plus voice with no home; photos and video together; What's here; a follow up question. kdabra-walk is redeployed only in the final approval step, with the previous version kept for rollback.

## 12. Backup and rollback

- Backups (separate project) are confirmed before any live database change.
- Every live migration is first run on the live schema inside a transaction that is rolled back, and carries its rollback lines in its header.
- Rollback order: switch off (instant), drop the storage policy, remove the function, then the migrations in reverse. Submitted findings, issues and evidence are kept.

## 13. Acceptance criteria (before the switch is turned on)

| # | Criterion | Isolated tests |
| --- | --- | --- |
| 1 | Analyzer only for the caller's own job in progress or corrections required; every other state and other cleaners' jobs refused | Passed |
| 2 | After the clean ends, start, upload, add\_media, analyze and submit refused; status and receipts still work | Passed |
| 3 | Practice: no engine call, no upload, nothing written (rows counted) | Passed |
| 4 | Unlinked home gets HOME\_NOT\_LINKED; no Home or walkthrough created | Passed |
| 5 | The app cannot choose or change the home; a home id in a body is ignored | Passed (the home comes only from the job) |
| 6 | Analyze returns only section 7 fields; no cost, trade or technical fields | Passed |
| 7 | Submit writes one assessment, captures by the cleaner, one issue or evidence link, one alert; a repeat changes nothing | Passed |
| 8 | Adding to an open issue creates no new issue | Passed |
| 9 | Cleaner turned off, job cancelled or clean ended: next upload refused; a running analysis is not saved | Passed |
| 10 | Concurrent analyze and submit behave as in 10.5 | Passed call after call; truly simultaneous calls in the staged test |
| 11 | Cleanup deletes orphaned files, never submitted evidence | Passed |
| 12 | Management sees the finding on the right home with source, files and the cleaner's corrections, and can make a Repair task | Staged test |
| 13 | Manus confirms its requirements document is covered, or lists gaps | Manus |

## 14. Open questions for Manus

1. Answered Dec 5, 2026: TenOuttaTen uses the same Supabase project and the same cleaner accounts.
2. Answered Dec 5, 2026: TenOuttaTen uses job\_sections. Resolved in section 19.
3. Answered Dec 5, 2026: Report Issue used local practice storage. Resolved in section 19.
4. Any requirement in Manus's document not covered here.

## 15. Implementation status (Dec 5, 2026)

| Piece | Where | Tests |
| --- | --- | --- |
| Shared engine | supabase/functions/\_shared/analyzer.ts; kdabra-walk imports it | Regression old vs new: 6 pass |
| Database layer | supabase/migrations/20261205180000\_0087\_cleaner\_analyzer.sql (not applied) | 94 checks pass on a throwaway Postgres 16 with the live table definitions |
| Gateway | supabase/functions/cleaner-analyzer/index.ts (not deployed) | 11 end to end tests: real gateway code with the real database rules |
| Sandbox | tools/tenouttaten-sandbox | 34 checks with the official Supabase client, Report Issue included |

Each suite was checked by breaking one rule on purpose (a prompt word, the clean must be active rule, the hidden trade): it failed.

Differences from version 2: video limit 50 MB (bucket limit); HEIC not accepted; cleaner corrections in data.cleaner\_report beside the unedited engine result; a failed request writes no assessment; an analysis discarded because files changed does not count toward the 2; analyze takes job\_id for practice; condition, retake and suggested\_urgency added to the cleaner fields; SERVER error and the daily cleanup added.

Not yet checked (staged test): Supabase's own storage service applying the policy, real AI answers, deployed CORS, resumable uploads.

## 16. Sandbox and test instructions for Manus

Build and test the cleaner screen now against the sandbox: a local stand in for RoyalSTR's Supabase that runs the real cleaner-analyzer code and the real database rules on a throwaway local Postgres, with a fixed AI answer. Nothing in it reaches RoyalSTR's real project, homes or cleaners.

**Start it.** Needs PostgreSQL 16 server binaries (Ubuntu: sudo apt install postgresql-16) and Deno 2. Run bash tools/tenouttaten-sandbox/start.sh; it prints the address http://localhost:54329. Ctrl+C stops it and deletes its data. In a second terminal, deno run -A tools/tenouttaten-sandbox/smoke.ts must end with 34 smoke checks passed.

**Point the app at it.** Supabase URL http://localhost:54329, anon key sandbox-anon. Use the normal Supabase client: auth.signInWithPassword, storage.from('rs-media').upload(path, file, { contentType }), functions.invoke('cleaner-analyzer', { body }). Allowed web origins: localhost ports 5173, 3000 and 8080 (more with SANDBOX\_ORIGINS). Standard uploads only.

| Sign in (password sandbox-pass) | Who |
| --- | --- |
| casey@sandbox.test | Cleaner with the test jobs |
| dana@sandbox.test | Another cleaner |
| practice@sandbox.test | Practice account |

| Job id | Cleaner | State | Tests |
| --- | --- | --- | --- |
| 30000000-5a4d-0000-0000-000000000001 | Casey | in progress, linked home, one open Report Issue item | The normal flow, add to an existing issue |
| 30000000-5a4d-0000-0000-000000000002 | Casey | corrections required | Analyzer allowed again |
| 30000000-5a4d-0000-0000-000000000003 | Casey | approved | JOB\_NOT\_ACTIVE; receipts still work |
| 30000000-5a4d-0000-0000-000000000004 | Practice | practice clean | Sample answer, nothing saved |
| 30000000-5a4d-0000-0000-000000000005 | Casey | in progress, home not linked | HOME\_NOT\_LINKED, send to Report Issue |
| 30000000-5a4d-0000-0000-000000000006 | Dana | in progress | NOT\_YOUR\_JOB for Casey |

**Play the manager.** GET /sandbox/state shows what management would see (requests, issues, assessments, captures, alerts, staged files). POST /sandbox/job {job\_id, status} ends or reopens a clean. POST /sandbox/switch {on} flips the feature switch. POST /sandbox/cleanup runs the daily cleanup. Type #ai-down in the analyze note to make the engine fail, or #slow to make it take 20 seconds.

**Test steps** (the same steps are repeated on the real project in the staged test):

1. context for Casey's in progress job: locked home name, rooms, limits. With the practice account: {practice: true} only.
2. start with a new request\_id; call it again: same receipt.
3. Convert a photo to JPEG, upload it to cleaning/{job\_id}/{your user id}/{request\_id}/{capture\_id}.jpg, then add\_media with content\_type image/jpeg. Repeat add\_media: same receipt.
4. Try uploading under another cleaner's id, a .heic file, an 8th file, or after submit: storage must refuse.
5. analyze with a note and a room. Scan the response for cost, trade, technical\_name and next\_step: none may appear. Show open\_issues.
6. Add a second photo, then submit: WRONG\_STATE (analysis out of date). Analyze again, submit with corrections, submit again: same receipt.
7. Report Issue screen: call open\_issues first; submit a finding with attach\_to\_issue\_id: no new issue.
8. Use #slow, drop the connection during analyze, then call status with the same request\_id and continue from its state. Never make a new request\_id to retry.
9. End the clean with /sandbox/job: start, upload, add\_media, analyze and submit refuse with JOB\_NOT\_ACTIVE; status and receipts still work.
10. Use #ai-down twice: AI\_UNAVAILABLE, then failed; submit the cleaner's own description.
11. Show error.message to the cleaner, act on error.code as in 10.6, and use error.receipt when present.
12. Practice Mode against the practice clean: sample result, no upload, nothing saved.

## 17. Currie and Copperfield mapping (prepared for management verification, not applied)

The prepared file creates one RoyalSTR Home per rental (a home record, no walkthrough) and links it, recording Bryan as verifier. It refuses to run unless every value below still matches, refuses a second run, and runs all or nothing. Tested on a throwaway copy: both linked, no other column changed, second run refused.

| Cleaning home | Address on record | New RoyalSTR Home | Kind of home | Rooms the cleaner can pick |
| --- | --- | --- | --- | --- |
| Currie Condo | 408, 370 Dieppe Drive SW, Calgary, AB T3E 0E6 | Currie Condo, STR, active | Apartment or condo, condo board yes | 5 physical rooms, each linked to its checklist section: Kitchen, Living room, Primary bedroom, Laundry, Balcony. Arrival, Bathrooms and Final inspection link to no room for now. |
| Chic Copperfield Townhouse | 216 Copperleaf Way SE, Calgary | Chic Copperfield Townhouse, STR, active | Townhouse, condo board to be answered | None yet; cleaners type the room |

Management checks: both addresses (Copperfield has no postal code on record), the kinds of home, and Currie's 5 rooms with their checklist links. Later, management names Currie's 2 bathrooms as rooms of the Home and links the Bathrooms section to them. Currie stays flagged is\_demo in properties; the cleaner Analyzer ignores that flag.

## 18. Final approval step (one decision by Bryan, in this order)

Nothing below has been done. Each step is reversible.

1. Backups confirmed (separate project). Gate for everything below.
2. Rolled back run of 0087 on the live schema. Changes nothing.
3. Apply 0087 (feature switch created off).
4. Redeploy kdabra-walk with the shared engine.
5. Deploy cleaner-analyzer (off by the switch).
6. Apply the Currie and Copperfield mapping (after section 17 is checked).
7. Schedule the daily cleanup (3:17 AM Calgary), and apply the report\_issue section check (prepared 0090, section 20).
8. Staged test on the real project: the switch on for a test window only, Manus runs section 16 with a test clean assigned to a real (not practice) cleaner account, then the switch off again.
9. Bryan turns the switch on for good.

## 19. Reconciliation with Manus's findings (version 2.2, Dec 5, 2026)

Written from Manus's two findings as relayed by Bryan; ANALYZER\_V2\_RECONCILIATION.md itself was not available on RoyalSTR's side. Manus confirms the rest of that document item by item.

### Finding 1: TenOuttaTen uses job\_sections, the Analyzer uses rs\_rooms

- A job section is a checklist step copied from the home's cleaning checklist (template\_sections) on every clean. It is not a physical room: some cover no room (Arrival, Final inspection), some cover several (Bathrooms).
- Physical rooms exist once, in rs\_rooms of the linked RoyalSTR Home. Table cleaning\_section\_rooms (verified by management through rs\_map\_section\_room, who and when recorded) says which rooms each checklist section covers, per cleaning home. Nothing is copied or created from sections; past and future job sections resolve through their checklist section.
- context returns sections. The app sends the job\_section\_id it already has to analyze and submit, and a room\_id only when the section covers more than one room and the cleaner picks one.

| The section covers | Room recorded | Label |
| --- | --- | --- |
| One room | That room |  |
| Several rooms, one picked | The picked room (must be one of them) |  |
| Several rooms, none picked | None yet | The section title |
| No room (Arrival, Final inspection) | None | The section title |
| A room\_id outside the section | Refused: INVALID\_REQUEST |  |
| No section sent | room\_id of the Home, or none | Typed room\_label |

- The issue is filed exactly as report\_issue files it: issues.job\_section\_id, section\_label = the section title (a chosen room is added to the notes), and the section is marked needs\_attention. The assessment and its files sit on the physical room.

### Finding 2: Report Issue used local practice storage

No new backend. For real jobs TenOuttaTen calls the existing functions with the cleaner's own session; Practice Mode keeps local storage for practice cleans only. Report Issue works whether or not the Analyzer switch is on or the home is linked.

1. Duplicate check: read issues where job\_id = the job and status in (open, in\_progress), newest first. Cleaners can read their own job's issues, the Analyzer's included.
2. New issue: rpc report\_issue(p\_job\_id, p\_section\_id, p\_category, p\_urgency, p\_notes) returns the issue id.
3. Photos on a new or existing issue, Analyzer issues included: upload to bucket job-photos at {job\_id}/{file name}, then rpc register\_photo(p\_job\_id, p\_section\_id, null, p\_issue\_id, 'damage', p\_path, p\_caption).
4. Analyzer evidence on a Report Issue item: Analyzer submit with attach\_to\_issue\_id.

The sandbox serves all four (report\_issue, register\_photo, reads of issues, job\_sections and photos with eq, neq and in filters, job-photos uploads). Casey's sandbox jobs have checklist sections: Arrival (no room), Kitchen (Kitchen), Bathrooms (Bathroom and Ensuite), Primary bedroom (Primary bedroom), Final inspection (no room).

### Tests

Database rules: 115 checks, 21 of them new (mapping admin only, rooms must belong to the linked Home, sections to the home's checklist, every rule in the table above, the issue filed like report\_issue, evidence in both directions between Report Issue and the Analyzer). Gateway: 11. Sandbox: 34 checks with the official Supabase client. Prepared Currie mapping: 6 checks.

## 20. Answers to ANALYZER\_V2\_RECONCILIATION.md (version 2.3, Dec 5, 2026)

Manus's five questions, answered against the implemented backend. Section 10.3 is the final wire definition for this milestone.

| # | Question | Answer |
| --- | --- | --- |
| 1 | Wire schema | Section 10.3 types are final. Differences from the local simulator's labelled assumptions: frames is an object map {video capture\_id: \[base64 JPEG\]}, not an array; open\_issues returns {issues: \[...\]}; analyze returns the key open\_issues; limits are max\_mb in MiB (a file passes when its size is at most n × 1,048,576 bytes); guest\_ready is 'yes', 'no' or 'unsure' (the app chooses the display words). |
| 1 | Room precedence | job\_section\_id first, then a room\_id that must be within that section, then room\_label only when no room resolved. Submit's final fields replace the analyze values by the same rules. |
| 1 | File extension | From content\_type (section 10.2, add\_media). Upload the file under that extension before add\_media. |
| 1 | Text or voice only | Not analyzed: at least one photo or video is required, as in the management Analyzer. Notes or voice alone return MEDIA\_NOT\_READY and count no attempt. Words alone belong in Report Issue. |
| 1 | Both attempts fail | State failed. Submit needs the cleaner's own description; no assessment is written; the issue carries the description and files; the alert says it was not analysed. |
| 1 | What invalidates an analysis | Adding or removing a file. Room and note are not stored evidence: a new analyze uses the new values, and submit can correct the room. The out of date analysis is kept on the request for the record. |
| 1 | After two attempts | No third analysis (LIMIT\_REACHED). If the draft has no current analysis, it becomes failed, so the cleaner can still send their own description with the files. |
| 2 | Eligibility | Exactly the existing rule: active cleaner, assigned, job not cancelled, status in\_progress or corrections\_required. Checkout is not checked: clock out moves a clean to awaiting\_qc, and corrections\_required reopens it, as for job photos today. Check in is not checked separately (clock in is what makes a clean in\_progress). Show the Analyzer for exactly those two statuses; an app condition that checkout must be empty would block corrections. |
| 2 | Storage predicates | Policy ca\_cleaner\_upload: insert, TO authenticated, bucket rs-media, name under cleaning/, and ca\_upload\_allowed(name): path cleaning/{job}/{auth.uid()}/{request}/{capture}.{jpg, jpeg, png, webp, mp4, mov, webm, m4a}; switch on, role cleaner and active, the caller's job, not cancelled, not practice, in\_progress or corrections\_required, home linked; the request is the caller's, on that job, open or analyzed; fewer than 7 files. The only other insert policy on rs-media is the existing admins only rs\_media\_upload; policies combine with OR, so a cleaner can upload only through ca\_cleaner\_upload. No cleaner select, update or delete policy. |
| 2 | Staged bytes bound | At most 7 files of up to 50 MB per draft, at most 3 unfinished drafts per cleaner per clean, cleanup after 24 hours (never registered) or 7 days (unsubmitted). |
| 3 | Repeat analyze | Every analyze call is a new attempt; there is no replay by payload. After a lost analyze response, call status first: analyzing means wait (IN\_PROGRESS); analyzed means use the returned analysis. A changed note or room is not a conflict: the latest analyze wins. |
| 3 | Stalled attempt fencing | Each attempt has a number. A result or failure from an attempt that was restarted as stalled is never saved over the newer attempt (WRONG\_STATE). |
| 3 | Interrupted upload | Upload again to the same path. If storage answers that the file already exists, it arrived: call add\_media. If add\_media answers MEDIA\_NOT\_READY, upload again. |
| 3 | Quotas and bounds | Per draft limits are atomic (row lock). The per clean and daily counts are checked inside each action's transaction; two simultaneous calls on different drafts can pass the edge by one. Frames: up to 4 per video, 2,000,000 base64 characters each, 12,000,000 in total per call (MEDIA\_TOO\_LARGE). |
| 3 | Draft recovery | status returns receipt, analysis, final and draft {job\_section\_id, room\_id, room\_label, note}. receipt.media is the authoritative file list: a local original missing from it is uploaded again under a new capture\_id while the draft is open or analyzed. Files never move to another account or clean: the path carries both and storage refuses anything else. The engine's original result and the cleaner's corrections (data.cleaner\_report) stay separate. |
| 4 | Report Issue adding to an existing issue | register\_photo(p\_job\_id, p\_section\_id, null, p\_issue\_id, 'damage', p\_path, p\_caption): a photo with a caption on any open issue of the same clean, Analyzer issues included. There is no existing note only attachment action, and none is being added in this milestone; a note without a photo is a new report\_issue, and management closes duplicates. |
| 4 | Open issue DTO for Report Issue | Read issues where job\_id = the clean and status in (open, in\_progress), newest first; columns id, job\_section\_id, section\_label, category, urgency, status, notes, created\_at. |
| 4 | report\_issue retries | report\_issue has no idempotency token. After a lost response, read the clean's issues reported by the cleaner in the last 10 minutes with the same notes before sending again. |
| 4 | Cross clean section gap | Confirmed on the live definition: report\_issue accepted a section of another clean and marked it needs\_attention. Prepared fix 0090 refuses it with register\_photo's wording and changes nothing else; tested; applied only in the final approval step. The sandbox already runs the fixed version. |
| 5 | Origin and environment | Production CORS: https://tenouttaten.ca and https://www.tenouttaten.ca. A test origin is added as one exact value in the function's CLEANER\_ANALYZER\_ORIGINS setting (no code change, no wildcard) once Manus sends the exact preview origin and Bryan approves. Until then, test in the sandbox (localhost origins). The live integration test is section 18 step 8: a real, not practice, test cleaner account on a test clean, the switch on for that window only. |

Tests for these answers: database rules 129 checks (14 new), gateway 12, sandbox 34.
