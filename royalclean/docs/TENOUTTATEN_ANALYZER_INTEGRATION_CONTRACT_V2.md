# TenOuttaTen Analyzer integration contract, version 2 (authoritative)

RoyalSTR for Manus. Dec 5, 2026. Replaces version 1 of the same day.

Status: architecture approved in principle by Bryan (shared backend). Not built. No live migration and no production submission without Bryan's separate approval.

Objective: one property record, one Analyzer intelligence engine, one maintenance workflow, two purpose built application interfaces. TenOuttaTen keeps its own Electric Cobalt interface; RoyalSTR keeps its management Analyzer. Both use the same engine and write to the same records.

Reconciliation note: this version applies Bryan's 15 required adjustments, written after he reviewed version 1 against Manus's KDABRA Analyzer Integration Requirements. That Manus document was not available on RoyalSTR's side when this was written. Before sign off, Manus confirms every requirement in its document is covered here, or lists what is not (section 13).

## 1. Verified current state (Dec 5, 2026, live database and code)

| Piece | Verified fact |
| --- | --- |
| Analyzer engine | Edge function kdabra-walk, mode repair. Admins only. Up to 6 photos or videos, 4 still frames per video, typed context up to 3,000 characters, optional voice. Diagnosis by Anthropic; Gemini watches the first video with sound and transcribes voice. Keys are server secrets. Output fields: summary, system, component, technical\_name, condition, visible\_condition, observed, probable, alternatives, causes, urgency (low, moderate, high, immediate), urgency\_reason, consequences, safety\_now, considerations, professional\_required, trade, time\_range, next\_step, cost (low, high, labour, materials, basis), unknowns, questions, related\_components, retake. |
| Analyzer records | rs\_captures (original files, private bucket rs-media), rs\_observations kind assessment (data.v 2). Admin read only. |
| Attach to Home | rs\_attach\_assessment sets the assessment's home and room (rs\_properties, rs\_rooms). Admin only. |
| Repair tasks and costs | rs\_save\_task, rs\_tasks. Admin only; tasks go to a team admin. This is management approval. |
| Cleaner authorization | Existing function job\_editable\_by\_me(job): the caller is the job's cleaner, the cleaner's profile is active, the job is not cancelled, and the job status is in\_progress or corrections\_required. is\_assigned(job) is the same without the status condition. |
| Existing Report Issue | Existing function report\_issue(job, section, category, urgency, notes): checks job\_editable\_by\_me, writes issues, notifies admins for critical and before\_next\_guest. Urgency values: low, needs\_attention, before\_next\_guest, critical. |
| Existing cleaner media | Private bucket job-photos. Upload allowed by storage policy only when job\_editable\_by\_me(the job folder) is true, checked by Postgres on every upload. |
| Practice cleans | Made by new\_practice\_clean: the cleaner is the practice account (profiles.is\_test) and the job's external\_source is seed. properties.is\_demo is NOT a safe practice signal: Currie Condo is flagged is\_demo but is a real, active rental with real bookings. |
| Property records | properties (cleaning): Currie Condo, Chic Copperfield Townhouse. rs\_properties (RoyalSTR Homes): 5 test homes only. No link between them. |

## 2. Gates before any build reaches production

1. Identity confirmed by Manus: TenOuttaTen signs cleaners in to RoyalSTR's Supabase project gshyqoxhlzlcscvpecah as the existing cleaner accounts (profiles.role cleaner), using the existing personal sign in link (manage-user make\_link and link-login) or the same Supabase Auth session. No other authentication system, no second user table, no identity asserted by another server.
2. Property mapping verified by management (section 4).
3. Backups confirmed and rollback scripts tested (section 12).
4. Regression tests of the existing RoyalSTR Analyzer pass (section 11).
5. Feature switch app\_settings.cleaner\_analyzer stays off until Bryan approves turning it on.

## 3. Architecture

- One new edge function, cleaner-analyzer, is the cleaner door. It reads the caller's own Supabase session.
- The Analyzer diagnosis (prompt, tool schema, Gemini media handling, output cleaning) moves from kdabra-walk into a shared module. kdabra-walk and cleaner-analyzer both import it. One engine.
- The shared module adds one optional output block, cleaner\_guidance (safe\_steps, do\_not, guest\_ready), produced in the same single model call only when the request comes from the cleaner door. Management output is unchanged.
- TenOuttaTen builds its own Analyzer screen in its Electric Cobalt interface, inside the active job, and navigates back to that job internally. No redirect to royalstr.ca and no return URL in the API.
- The management Analyzer on royalstr.ca is unchanged and sees cleaner findings with their source.

## 4. One property record: the mapping

- New column properties.rs\_property\_id (unique, nullable), plus rs\_link\_verified\_by and rs\_link\_verified\_at.
- New admin only function rs\_link\_cleaning\_home(p\_property, p\_home): management confirms the cleaning home and the RoyalSTR Home are the same place (address match shown) and the function records who and when. Unlinking is the same function with null.
- Currie and Copperfield: management first creates their RoyalSTR Homes through the existing Homes flow (a home record, not a walkthrough), then links each one.
- A job whose cleaning home has no verified link gets HOME\_NOT\_LINKED. Nothing is guessed or created automatically. No artificial walkthrough is ever created; cleaner assessments have no walkthrough.

## 5. Eligibility and authorization

1. Every protected action re-checks, with the caller's own session, at the moment it runs: signed in; profiles.role cleaner; active; job\_editable\_by\_me(job) is true (in\_progress or corrections\_required); job is not practice; home link exists; feature switch on. There is no access window after checkout.
2. Correction state: when management sets a job to corrections\_required, the cleaner may analyze and submit again for that job. Earlier submissions stay as they are.
3. Recovery of earlier requests: actions receipts and status are read only. They need only is\_assigned(job), so a cleaner can see the outcome of their own requests after the job ends. They never allow new analysis, media or submission.
4. Authorization lost during work:
   - Upload: the storage policy is evaluated per upload, so an upload after the job left an eligible state is refused (UPLOAD\_REFUSED). Files already uploaded stay in staging (section 8).
   - Analysis: authorization is checked before the engine is called and again before the result is saved. If it was lost in between, the result is discarded, the request becomes revoked, and the response is JOB\_NOT\_ACTIVE.
   - Submission: checked inside the same database transaction that writes the records. If lost, nothing is written.
5. Cleaners never read rs-media, rs\_observations, rs\_captures, rs\_tasks or any management table directly. All cleaner reads go through cleaner-analyzer and return only the fields in section 7.

## 6. Practice Mode isolation

- Practice is decided by the server: the caller is a test account (profiles.is\_test) or the job's external\_source is seed. Not by properties.is\_demo.
- For practice jobs, cleaner-analyzer answers context and analyze with a fixed sample marked practice: true, makes no engine call, accepts no media registration and writes nothing: no request row, assessment, capture, issue or notification. submit returns PRACTICE\_ONLY.
- The storage policy refuses cleaner uploads for practice jobs, so no production media can be uploaded from practice.
- TenOuttaTen keeps its own practice screens off the production endpoints. The server rules above are the guarantee.

## 7. What a cleaner may see

Returned to cleaners: summary, component, visible\_condition, urgency, urgency\_reason, safety\_now, questions, cleaner\_guidance (safe\_steps, do\_not, guest\_ready), the home name (locked), the job date, rooms of the linked home, open issues on the same job (section 9) and their own request receipts.

Never returned to cleaners: cost (any part), trade, professional\_required, technical\_name, alternatives, causes, considerations, time\_range, next\_step, related\_components, other homes, other jobs, other cleaners' requests, guest names, door codes, Wi Fi, pay, financials, owner reports, KDABRA chat or management actions. Issue notes written by the door never contain cost or trade.

## 8. Media: storage and permissions

- Bucket: rs-media (private). Cleaner staging path: cleaning/{job\_id}/{cleaner\_id}/{request\_id}/{capture\_id}.{ext}
- Upload: the app uploads directly with the cleaner's own Supabase session (standard or resumable upload). New storage policy, insert only: bucket rs-media, path starts with cleaning/, folder 2 is a job with job\_editable\_by\_me true and not practice, folder 3 equals auth.uid(), feature switch on. No select, update or delete policy for cleaners.
- Signed upload URLs are not used. A signed URL cannot be revoked once issued; the policy above is re-evaluated by Postgres on every upload, so deactivating a cleaner, cancelling the job or ending the clean stops uploads immediately. This is the same pattern the existing job-photos bucket already uses.
- Limits checked when the file is registered (add\_media): photo jpeg, png, heic or webp up to 15 MB; video mp4 or quicktime up to 60 MB; voice webm, mp4 or m4a up to 10 MB; 6 photos or videos and 1 voice per request.
- The phone keeps its own copy for previews; cleaners cannot read files back from storage.
- On submit, registered files become rs\_captures of the linked home (walkthrough empty, room as chosen, created\_by the cleaner, device\_time as recorded on the phone, created\_at by the server). Files are not moved; the stored path stays as uploaded.
- Orphans (daily cleanup job): files under cleaning/ with no registered request after 24 hours are deleted; staged files of requests that were discarded, revoked or never submitted are deleted 7 days after the request's last change. Submitted evidence is never deleted by cleanup.

## 9. Duplicate protection across Analyzer and Report Issue

1. Retries never duplicate: request\_id (made on the phone) is unique and every action on it is idempotent.
2. One assessment belongs to one issue: new table issue\_evidence (issue\_id, observation\_id unique, added\_by, added\_at).
3. Before submitting, analyze returns open\_issues: open issues on the same job from both Analyzer and Report Issue, same room first. The cleaner chooses Add to this issue (attach\_to\_issue\_id) or This is a new problem. Adding evidence attaches the assessment and its files to the existing issue and creates no new issue.
4. TenOuttaTen's Report Issue screen shows the same open issues (action open\_issues) before calling report\_issue, and offers to add to an existing issue instead. report\_issue itself is unchanged.
5. Two different people's free text reports of the same problem cannot be fully prevented by software; the open issue list is the safeguard and management can close a duplicate.

## 10. API

Endpoint: POST https://gshyqoxhlzlcscvpecah.supabase.co/functions/v1/cleaner-analyzer

Headers: Authorization: Bearer (cleaner session access token); apikey: (publishable key); Content-Type: application/json. CORS: https://www.tenouttaten.ca and https://tenouttaten.ca only. Every body has action. Ids marked as made by the phone are UUIDs.

### 10.1 Request states and the durable receipt

open (media can be added), then analyzing, then analyzed (cleaner reviews and corrects), then submitted. Also: discarded (cleaner cancelled), revoked (authorization lost), failed (engine failed twice; can still be submitted for management review without analysis).

Receipt, returned by start, status, analyze, submit, discard and receipts:

```json
{ "request_id": "uuid", "job_id": "uuid", "state": "analyzed",
  "media": [{ "capture_id": "uuid", "kind": "photo" }],
  "analysis_attempts": 1, "assessment_id": null, "issue_id": null,
  "attached_to_existing": false, "created_at": "ISO", "updated_at": "ISO", "submitted_at": null }
```

### 10.2 Actions

| Action | Body | Returns | Authorization |
| --- | --- | --- | --- |
| context | job\_id | home (name, locked true), job (id, date, status), rooms (id, name, floor), limits, practice | eligible job |
| open\_issues | job\_id | list of issue\_id, room, category, urgency, title, created\_at, from (analyzer or report) | eligible job |
| start | job\_id, request\_id | receipt (same receipt on repeat) | eligible job, not practice |
| add\_media | request\_id, capture\_id, kind, content\_type, size\_bytes, device\_time | receipt; verifies the object exists at the expected path with that size and type; repeat is safe | eligible job, state open or analyzed |
| remove\_media | request\_id, capture\_id | receipt; deletes the staged file | eligible job, state open or analyzed |
| analyze | request\_id, room\_id or room\_label, note (up to 3,000), frames per video capture (up to 4 base64 jpeg), voice\_capture\_id | receipt, analysis (section 7 fields), open\_issues | eligible job, state open or analyzed, at most 2 analyses per request |
| status | request\_id | receipt, plus analysis when analyzed | is\_assigned (read only) |
| receipts | job\_id | the caller's own receipts on that job | is\_assigned (read only) |
| submit | request\_id, final (room\_id or room\_label, title up to 120, description up to 3,000, category maintenance, appliance, safety or broken\_damaged, urgency low, needs\_attention, before\_next\_guest or critical), attach\_to\_issue\_id or null, cleaner\_disagrees, cleaner\_note | receipt with assessment\_id and issue\_id | eligible job, state analyzed or failed |
| discard | request\_id | receipt (state discarded) | is\_assigned, state not submitted |

Engine urgency to issue urgency: low to low, moderate to needs\_attention, high to before\_next\_guest, immediate to critical. The cleaner may change it; both values are kept.

### 10.3 What submit writes (one database transaction, idempotent on request\_id)

1. rs\_captures for each registered file: home = linked RoyalSTR Home, room, created\_by cleaner, device\_time.
2. One rs\_observations assessment on the linked home and room, exactly as Attach to Home records it, with data.source = app tenouttaten, job\_id, cleaner\_id, request\_id, room\_label, analyzed\_at, submitted\_at and engine models. The engine's original output is kept unedited. The cleaner's final title, description, urgency and disagreement go in the observation's correction field, never over the engine output.
3. Either a new issues row (property = cleaning home, job, category, urgency, notes = title, reported\_by cleaner) or, with attach\_to\_issue\_id, no new issue. Then one issue\_evidence row linking the issue and the assessment.
4. notify\_admins once per submission (type cleaner\_finding), for every urgency.
5. The request becomes submitted with assessment\_id and issue\_id.

Never written: walkthroughs, rs\_tasks, costs, assignments or emails.

### 10.4 Concurrency and timeouts

- Two analyze calls on one request: the second gets IN\_PROGRESS (409, retry\_after\_seconds). An analyzing state older than 3 minutes is treated as stalled and may be retried; it counts as an attempt.
- Two submit calls: a row lock makes one win; the other gets the same receipt.
- After a timeout or lost connection, the app calls status with the same request\_id before anything else, then continues from the returned state. Never make a new request\_id to retry.
- Engine unavailable: analyze returns AI\_UNAVAILABLE and the request stays open. After 2 failed attempts the state is failed and the cleaner may still submit with their own description for management review.

### 10.5 Errors

Every error body: { "error": { "code": "CODE", "message": "plain words for the cleaner", "retry\_after\_seconds": null, "receipt": null } }

| HTTP | Code | Meaning | App behaviour |
| --- | --- | --- | --- |
| 400 | INVALID\_REQUEST | Missing or malformed field | Fix and resend |
| 401 | SIGN\_IN | No or expired session | Refresh the session, then repeat with the same request\_id |
| 403 | NOT\_A\_CLEANER | Caller is not an active cleaner | Hide the Analyzer |
| 403 | NOT\_YOUR\_JOB | Job not assigned to the caller | Back to the job list |
| 403 | JOB\_NOT\_ACTIVE | Job is not in\_progress or corrections\_required, or authorization was lost | Explain, back to the job |
| 403 | UPLOAD\_REFUSED | Storage refused the upload (authorization lost or wrong path) | Stop uploading, call status |
| 403 | PRACTICE\_ONLY | Practice job: nothing is saved | Show the practice result only |
| 404 | REQUEST\_NOT\_FOUND | Unknown request\_id for this cleaner | Call receipts |
| 409 | HOME\_NOT\_LINKED | Cleaning home not linked to a verified RoyalSTR Home | Use Report Issue instead |
| 409 | IN\_PROGRESS | Analysis already running | Wait retry\_after\_seconds, then status |
| 409 | WRONG\_STATE | Action not allowed in the current state (receipt included) | Follow the receipt |
| 409 | ISSUE\_NOT\_OPEN | attach\_to\_issue\_id is closed or on another job | Refresh open\_issues |
| 413 | MEDIA\_TOO\_LARGE | File or count over the limits | Retake or remove |
| 415 | MEDIA\_TYPE | File type not accepted | Retake |
| 422 | MEDIA\_NOT\_READY | A registered file is missing in storage | Upload again, then add\_media |
| 429 | LIMIT\_REACHED | Over the limits in 10.6 | Use Report Issue instead |
| 502 | AI\_UNAVAILABLE | Engine did not answer | Retry later with the same request\_id |
| 503 | ANALYZER\_OFF | Feature switch off | Hide the Analyzer |

### 10.6 Usage limits (settings, server side)

2 analyses per request; 5 submitted assessments per job; 15 analyses per cleaner per day; 6 photos or videos and 1 voice per request. Counted from the request table, so retries of the same request\_id do not count twice. The existing management limit (150 a day per admin) is unchanged.

## 11. Preserving the existing Analyzer (regression)

Before cleaner-analyzer is deployed, the shared module ships inside kdabra-walk alone and must pass:

1. Repair assessment with photos only, with a video (frames plus Gemini), with voice, with typed context only, with a home and room, and without a home.
2. Follow up questions, What's here, media analysis and walkthrough review (the function's other modes).
3. Saved assessment shape (data.v 2) with the same keys as before; Attach to Home, Repair task, Maintenance reminder, Analyzer PDF and Email me work on a new assessment.
4. The admin daily limit and admin only checks unchanged.

Then cleaner-analyzer is tested with SQL tests that roll back (every rule in sections 5, 6, 8, 9 and 10) and an end to end run with a test cleaner on a test job. kdabra-walk is redeployed only on Bryan's push, with the previous version kept for rollback.

## 12. Backup and rollback

- Before the first migration: confirm in the Supabase dashboard that daily backups exist for the project (the status file of Dec 5 lists the daily backup as still unconfirmed) and record the latest backup time in the changelog.
- Every migration is first run on the live schema inside a transaction that is rolled back, and ships with its rollback lines in its header.
- Order: tables and functions with the switch off, then the shared module in kdabra-walk (regression), then cleaner-analyzer, then the storage policy, then the Currie and Copperfield mapping, then a test job, then Bryan turns the switch on.
- Rollback: switch off first (instant), then drop the storage policy, remove the function, and roll the migrations back in reverse. Submitted assessments, issues and evidence are kept.

## 13. Acceptance criteria (all must pass before the switch is turned on)

1. A cleaner signed in through the existing sign in can open the Analyzer only for their own job in in\_progress or corrections\_required; every other job state and every other cleaner's job is refused.
2. After clock out (the job leaves in\_progress), analyze, add\_media, upload and submit are refused; status and receipts still work.
3. A practice job makes no engine call and no upload, and creates no request, assessment, capture, issue or notification (rows counted before and after).
4. A job whose home is not linked gets HOME\_NOT\_LINKED; no RoyalSTR Home or walkthrough is created.
5. The home cannot be chosen or changed by the app; a forged home id in any body is ignored.
6. Analyze returns only the section 7 fields; a scan of the response finds no cost, trade or technical fields.
7. Submit creates exactly one assessment on the linked home and room, captures with created\_by the cleaner, one issue or one evidence link, and one notification. Repeating submit with the same request\_id changes nothing.
8. Attaching to an existing open issue creates no new issue.
9. Deactivating the cleaner, cancelling the job or ending the clean during an upload makes the next upload fail; during an analysis, the result is not saved.
10. Concurrent analyze and submit calls behave as in 10.4.
11. Orphaned staged files are deleted by the cleanup job; submitted evidence is never deleted.
12. The management Analyzer passes section 11, shows the cleaner finding on the right home with its source, original files and the cleaner's corrections, and can turn it into a Repair task through the existing approval steps.
13. Manus confirms every requirement in its KDABRA Analyzer Integration Requirements document is covered by this contract, or lists the gaps.

## 14. Open questions for Manus

1. Confirm gate 2.1: same Supabase project, same cleaner accounts, and which sign in method.
2. Does TenOuttaTen show rooms from the RoyalSTR Home or its own job sections? This contract uses the home's rooms plus a typed label.
3. Does TenOuttaTen's Report Issue call report\_issue today? Section 9.4 assumes it does.
4. Any requirement in Manus's document not covered here.
