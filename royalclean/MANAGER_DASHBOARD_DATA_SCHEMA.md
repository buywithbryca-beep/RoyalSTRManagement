# RoyalClean manager dashboard data schema

Draft v0.1 · December 5, 2026 · Author: Manus AI

This is a **proposed logical schema**, not a description of inspected RoyalSTR tables and not an executable migration. Its entity and field names describe what the dashboard needs to read or submit. Map them to existing OPS tables, views, RPCs and storage contracts before implementation. A single existing record may satisfy several concepts below; a new table is not implied.

Use this with `MANAGER_DASHBOARD_REQUIREMENTS.md`. The dashboard must reuse RoyalSTR OPS authentication, authorized properties, cleaner identities, turnover jobs, assignments, attendance, submissions, inventory, maintenance, media and review records. It must not introduce a second property catalog, separate authentication, competing database or Hospitable synchronization engine.

## 1. Identity, types and ownership

`OpsId` means an opaque identifier from the authoritative existing system. Preserve its real type and value; do not assume every identifier is a UUID or replace it with a practice identifier. Relationships below are logical foreign keys and must resolve to records in the same authorized business scope.

Use trusted UTC timestamps for accepted operations and the property's IANA time zone for display. A device reported event time is separate from the server accepted time and must retain its verification status. Unknown time, duration, readiness and counts are `null` or explicitly unknown, never fabricated zeroes or success.

Use nonnegative integer seconds for confirmed elapsed duration. Purchase amounts use integer minor currency units plus an ISO currency code; do not use floating point money. Inventory quantities use a nonnegative exact decimal plus a configured unit. For the current CAD example, `1234` minor units means CAD 12.34. Do not assume all currencies use two decimal places.

All entity fields listed below are required unless marked optional or nullable. Requirement here means required in a future mapped contract; unavailable data is a mapping gap, not permission to manufacture it. Unknown existing statuses must map to an explicit `unknown` value with restricted actions, not silently to a valid state.

Business scope is derived from existing trusted authorization. A client supplied organization, cleaner or property filter never establishes permission. Fields called `scope_ref` express an existing authorization relationship; they do not require a new tenant table.

## 2. Logical relationships

```text
Existing business scope and manager permissions
  ├── Existing cleaner identities
  └── Existing properties and configuration
         └── Turnover job ← existing reservation/turnover engine
                ├── Assignment history → cleaner identity
                ├── Attendance session → attributed assignment
                ├── Submitted clean revisions
                │      ├── Frozen room/checklist/final check evidence
                │      ├── Inventory observations
                │      ├── Issue report references
                │      ├── Purchase/receipt references
                │      └── Review decisions → manager identity
                ├── Media associations → existing storage objects
                └── Existing notification, readiness and audit records
```

One cleaner can have many assignments; a property can have many jobs. A job can have historical assignments and submissions. Each review targets exactly one submission revision. Media can be associated with several evidence references only when existing policy allows it; shared associations must not duplicate the storage object.

Proposed initial UI assumption: one primary cleaner for a job at a time. Confirm existing team cleaning rules. Preserve the identity that actually performed a clean even after reassignment or staff deactivation. If OPS already supports multiple cleaners, show every attributed participant and count distinct jobs; do not force that system into a single cleaner schema.

## 3. Existing identity and configuration references

### CleanerRef

```text
cleaner_id: OpsId
scope_ref: OpsId
user_id: OpsId | null                 Existing auth identity, if linked
name: string
account_status: active | inactive | unknown
```

The manager sees only cleaners within existing permission scope. An inactive cleaner remains available in historical results. If the source identity was removed, show the preserved attributed name and an unavailable identity label, not another cleaner's name. Do not copy payroll, guest or owner details into this model.

### ManagerPermissionRef

```text
user_id: OpsId
scope_ref: OpsId
capabilities: set of permitted dashboard actions
property_scope: existing all-authorized or restricted-property relationship
```

Capability names are conceptual: read cleaner directory, read assigned clean history, inspect evidence and decide QC. They are not new role or JWT claim names. Read and review capabilities may differ. Account editing and property configuration remain owned by existing management.

### PropertyRef and PropertyConfigurationRef

```text
property_id: OpsId
scope_ref: OpsId
name: string
time_zone: string                     IANA time zone
configuration_revision_ref: OpsId | string | null
rooms: existing room references and configured ordering
room_checks: existing check definitions and evidence requirements
reference_media: existing read-only media references
inventory_items: existing item IDs, labels, units and expected quantities
final_checks: applicable existing departure check definitions
```

This is a projection of existing configuration, not a new property table. Show historical room/item labels, units, requirements and expected counts as they were used for the submitted clean. An immutable configuration snapshot or existing effective version history must resolve that need; current configuration must not retroactively rewrite evidence.

Property inventory examples already supplied are coffee pods 24, toilet paper 8, paper towels 2, dishwasher tablets 12, laundry detergent 1 bottle, toiletries 4 and garbage bags 10. These are property configuration examples, not mandatory universal defaults or authorization to seed production data.

## 4. Core turnover and evidence records

### TurnoverJobRef

```text
job_id: OpsId
scope_ref: OpsId
property_id: OpsId
source_reservation_ref: OpsId | null
scheduled_start_at: timestamp | null
scheduled_end_at: timestamp | null
next_arrival_at: timestamp | null
work_status: unassigned | assigned | in_progress | clocked_out | cancelled | unknown
source_revision: opaque concurrency/version token
updated_at: timestamp
cancellation_reason: string | null
```

The existing Hospitable flow owns job creation, cancellation, deduplication and rescheduling. The manager dashboard consumes those records. It must not infer a unique job merely from property and date, since multiple legitimate turns may occur on one date. Do not expose guest names, contact details or access codes to support this dashboard.

### AssignmentRef

```text
assignment_id: OpsId
job_id: OpsId
cleaner_id: OpsId
assigned_by_user_id: OpsId | null
assigned_at: timestamp
ended_at: timestamp | null
assignment_status: current | ended | cancelled | unknown
response_status: accepted | declined | awaiting_response | not_applicable | unknown
```

Assignment status and cleaner response are independent. Accept/decline is displayed only if the existing contract supports it. Historical assignments are preserved; replacing a cleaner must not reattribute an earlier submission. A submitted clean references its actual assignment or established participants, not simply the job's current assignee.

### AttendanceSessionRef

```text
session_id: OpsId
job_id: OpsId
assignment_id: OpsId
cleaner_id: OpsId
clock_in_event_ref: OpsId
clock_out_event_ref: OpsId | null
clock_in_at: timestamp | null
clock_out_at: timestamp | null
clock_in_accepted_at: timestamp
clock_out_accepted_at: timestamp | null
time_verification: verified | unverified | unknown
duration_seconds: integer | null
location_verification: verified | unavailable | denied | unverified | unknown
source_revision: opaque concurrency/version token
```

Location outcome is distinct from time verification. Raw coordinates are not needed in the list and are visible in detail only if existing permission and purpose require them. Capture remains limited to clock in/out; no continuous tracking is proposed. Denied location does not automatically mean rejected attendance; existing policy decides that outcome.

Use existing attendance calculation and correction policy. If multiple legitimate work segments already exist, calculate a unique segment aggregate according to that policy. Do not introduce pause tracking, wage rules or paid duration calculations. A clock out without a received submission is shown as **Clocked out, submission pending**, not a completed clean.

### CleanSubmissionRef

```text
submission_id: OpsId
job_id: OpsId
assignment_refs: nonempty list of OpsId
cleaner_refs: nonempty list of OpsId
session_refs: nonempty list of OpsId
revision_number: positive integer
supersedes_submission_id: OpsId | null
submitted_by_user_id: OpsId
received_at: trusted timestamp
configuration_snapshot_ref: existing version/snapshot reference
room_evidence_refs: list of OpsId
inventory_observation_refs: list of OpsId
issue_refs: list of OpsId
purchase_refs: list of OpsId
final_check_evidence_refs: list of OpsId
media_refs: list of OpsId
duration_seconds: integer | null
time_verification: verified | unverified | unknown
source_revision: opaque concurrency/version token
```

A submission exists in the manager read model only after the existing backend durably accepts it. Local saved drafts, uploading files and queued requests are not submissions. Frozen evidence may be represented by existing immutable snapshots or immutable evidence rows; do not require both or duplicate an existing submission store.

A corrective submission must preserve its predecessor and receive a new review. If OPS does not support corrections, document that missing action and disable the real action rather than opening locked evidence locally and claiming completion. Whether a corrective submission needs another attendance session is an existing business rule, not a requirement to create one automatically.

### RoomEvidenceRef and FinalCheckEvidenceRef

```text
room_evidence_id / final_check_evidence_id: OpsId
submission_id: OpsId
room_id or check_id: OpsId
label_at_submission: string
check_answers: configured definition ID, answer and optional note
applicability: applicable | not_applicable
completion_status: complete | incomplete | exception_accepted | unknown
photo_refs: list of OpsId
notes: string | null
completed_at: timestamp | null
exception_ref: existing authorized exception reference | null
```

These are two related evidence concepts, not a requirement to combine them into one physical table. Room evidence must also preserve the check definitions and evidence requirements used at submission. A `complete` display requires backend validation against those requirements. An exception must reference an existing authorized exception; a cleaner cannot mark mandatory evidence irrelevant to bypass it.

### InventoryObservationRef

```text
observation_id: OpsId
submission_id: OpsId
job_id: OpsId
property_id: OpsId
item_id: OpsId
item_label_at_submission: string
unit_at_submission: string
expected_quantity_at_submission: exact decimal | null
actual_quantity: nonnegative exact decimal
low_stock: boolean | null
photo_refs: list of OpsId
note: string | null
observed_at: timestamp | null
```

These are job specific observations, not a new stock ledger. Low stock is derived using the existing configured rule; it is unknown where no threshold is configured. An observation does not automatically debit inventory. Purchase stock reconciliation must reuse the existing action and occur at most once.

### IssueReportRef

```text
issue_id: OpsId
job_id: OpsId
property_id: OpsId
reported_by_cleaner_id: OpsId
room_id: OpsId | null
location_label: string
category: existing configured category
urgency: routine | urgent | unknown
note: string
photo_refs: list of OpsId
accepted_at: timestamp
maintenance_record_ref: OpsId | null
resolution_status: existing mapped status | unknown
safety_acknowledgement_ref: existing acknowledgement | null
```

Support configured equivalents of maintenance, damage, broken item, missing item, low supplies, lost and found and other. Show observations without assigning blame. A cleaner acknowledgement is not manager notification, issue resolution or authorization to mark the property ready. Link to existing maintenance handling rather than create another issue assignment workflow.

### PurchaseRef

```text
purchase_id: OpsId
job_id: OpsId
property_id: OpsId
cleaner_id: OpsId
item_id: OpsId | null
item_description: string
quantity: nonnegative exact decimal
unit: string
amount_minor: nonnegative integer
currency: ISO currency code
receipt_media_refs: list of OpsId
resulting_inventory_observation_ref: OpsId | null
note: string | null
accepted_at: timestamp
existing_reimbursement_status: existing mapped status | unknown
```

A purchase record is not payment or reimbursement approval. Enforce any existing requirement for a positive purchased quantity and a saved receipt. Do not total different currencies together or label a claim paid without the existing payment record. Receipt access uses the same authorized clean scope as the purchase.

### MediaAssetRef and MediaAssociationRef

```text
media_id: OpsId
storage_object_ref: existing nonpublic object reference
uploader_user_id: OpsId
content_type: validated MIME type
size_bytes: positive integer
width / height: positive integer | null
server_saved_at: timestamp
integrity_ref: existing checksum/version reference | null

association_id: OpsId
media_id: OpsId
job_id: OpsId | null
property_id: OpsId
submission_id: OpsId | null
evidence_type: room | inventory | issue | receipt | reference | property_hero
evidence_record_ref: OpsId
caption: string | null
sort_order: nonnegative integer
```

This separation allows existing assets and their associations to be reused; it is not an instruction to create both tables. Submitted cleaning evidence and receipts must not be available through public object URLs. Request authorized private access or limited lifetime signed access under existing storage policy. Do not persist signed URLs as identifiers or place credentials in records.

The dashboard shows only remotely saved evidence. It cannot see photos that remain exclusively on another phone. If OPS reports a pending evidence association, display it separately and do not count it as a saved photo. File decoding, allowed formats and limits must be enforced through the approved existing upload contract, not solely filename or client MIME checks.

Protect submitted originals and associations. Do not expose manager deletion as a draft action. Existing property hero/reference edits belong in the existing restricted management surface, and historical evidence must not change when a reference photo is replaced.

## 5. Review, notification and shared readiness

### ReviewDecisionRef

```text
review_id: OpsId
submission_id: OpsId
reviewer_user_id: OpsId
decision: approved | changes_requested | rejected | unknown
note: string | null
change_targets: list of room/check/media/issue evidence references
reason_text: string | null
accepted_at: trusted timestamp
supersedes_review_id: OpsId | null
source_revision: opaque concurrency/version token
```

Awaiting review means no applicable accepted decision; it does not require a synthetic decision record. Request changes requires a clear reason and, where applicable, specific evidence targets belonging to that submission. An approval or replacement decision is accepted only with backend authorization, validation and concurrency checks. Replacement/reversal permissions must follow OPS policy and preserve prior decisions.

Only Approve and Request changes are proposed dashboard write actions. `rejected` is a read mapping only when an existing QC rejection outcome exists; it is not a rejected transport request or authorization to add a Reject action. Unknown decisions require explicit mapping and cannot enable review actions.

### ExistingNotificationRef

```text
notification_ref: OpsId
event_ref: existing attendance/submission/issue event
recipient_scope_ref: existing manager recipient relationship
status: accepted | dispatched | delivered | failed | unknown
accepted_at / dispatched_at / delivered_at: timestamp | null
failure_code: sanitized string | null
```

Show only the acknowledgement level supported by the existing notification system. `accepted` is not `delivered`. Clock in acceptance must remain visible even if notification fails. No new channel, notification provider or token is proposed.

### ExistingReadinessRef and AuditEventRef

```text
property_id: OpsId
job_id: OpsId
readiness_status: ready | not_ready | blocked | unknown
readiness_reason: existing safe summary | null
readiness_updated_at: timestamp | null
source_revision: opaque concurrency/version token

audit_event_id: OpsId
actor_user_id: OpsId | null
entity_ref: existing record identifier
action: existing material operation
accepted_at: timestamp
prior_revision_ref / resulting_revision_ref: existing references | null
```

These are read projections of existing shared RoyalSTR/KDABRA readiness and audit information. Approval must not automatically mean readiness: unresolved blockers, stale schedules or existing workflow requirements can prevent it. Use the existing authoritative transition if it couples QC and readiness. Do not create another readiness record or audit system just for this dashboard. Retention and backup redesign remain deferred.

## 6. Independent state dimensions and counts

Keep these states separate in the list and detail models:

```text
Work:        scheduled/assigned → in progress → clocked out
Submission:  not received → received
Review:      awaiting review → approved OR changes requested; existing rejected/unknown outcomes remain distinct
Readiness:   unknown OR not ready OR blocked OR ready, from existing OPS
```

Cancellation and correction follow existing policy and can interrupt that path. `Changes requested` does not erase attendance or the original submission. A new accepted correction revision returns its own review status to awaiting review; approval of an earlier revision does not approve the new one. Notification status and media save status are independent of all four dimensions.

Proposed dashboard meaning of **Completed cleans**: distinct jobs with at least one backend received submission. Within that history, show awaiting review, approved and changes requested separately. Keep cancelled jobs with prior submissions in history and label their cancellation; exclude them from any ready count. Clocked out without a received submission belongs in the attention list, not completed history. Confirm this terminology before UI implementation.

For a selected date range, use the first received submission timestamp as the completion date so a correction does not shift one clean between reporting periods. Show the latest received revision for review and retain earlier revisions in detail. Default to newest first with job ID as a stable tie breaker.

Per cleaner history follows actual submission attribution. If a team clean has several participants, it can appear in each participant's history but the overall clean total remains one distinct job. Do not sum per cleaner totals to produce the overall total. Do not infer quality rankings or payroll from durations or approval counts.

## 7. Proposed dashboard read models

These are named client contracts, **not verified RPC names, URLs or instructions to deploy endpoints**.

`CleanerDirectory` returns the authorized cleaner roster with name/status and separately labelled counts of active assigned jobs, received completed jobs and submissions awaiting review. Counts cover the selected filters and authorized scope, not merely the loaded page. Include inactive identities when they have matching history. Unavailable counts remain unavailable.

`CleanHistoryPage` accepts optional cleaner and property filters, an explicit time range/basis, review and work status filters, and a bounded page size. Return one row per job with property, attributed cleaner(s), scheduled time, first completion time, latest submission ID/revision, clock times/duration verification, separate statuses, confirmed photo count and urgent issue indicator. Use a stable opaque cursor based on completion timestamp and job ID; never load the full business dataset into the browser just to filter it.

`CleanDetail` returns the selected job, historical assignment attribution, trusted attendance, immutable submission revisions, applicable room/final checks, saved media associations, inventory observations, issues, purchases and review history. Limit confidential fields to authorized need. Configuration links open existing management; they do not create parallel editors.

Every response includes an authorized scope reference, `fetched_at`, the active filter basis/time zone and relevant source revision. Counts and rows must describe the same filter snapshot where the backend supports it. Otherwise expose that live data can change between pages and refresh rather than promising an exact snapshot.

Proposed default history date basis is first submission received time. Interpret calendar boundaries in each property's authoritative time zone and convert them to an inclusive UTC start and exclusive UTC end. Across properties with different time zones, resolve a separate UTC interval for each property and label row/detail times with that property's zone. Use a visibly labelled UTC fallback only if a property's zone is unavailable; do not infer it from the manager device or fictional practice fixture. The default recent preset covers the last 30 property local calendar days including today; All dates removes this filter. Needs review defaults to All dates. These are presentation defaults to confirm against OPS.

## 8. Proposed review write contract

A future accepted review action needs the authenticated manager, job/submission reference, expected current submission and review revision, decision, required reason for changes and a stable idempotency key. Derive actor and permissions on the backend rather than trusting client user IDs. Return the actual persisted decision, accepted timestamp, current revision and any distinct readiness/notification outcome.

Within existing transaction capabilities, authorize the action, check that the submission is still current/reviewable, verify required media and exceptions, check existing urgent blocker policy, persist the decision and audit attribution, and run only the existing authorized readiness action. If these outcomes are separate operations, report partial acceptance honestly and offer safe recovery. Never claim an atomic transaction that the existing backend does not provide.

A second manager reviewing a stale revision receives a conflict requiring refresh. A retry using the same idempotency key and identical payload returns the original outcome; the same key with a different payload is rejected. Retries must not create repeated decisions or notifications. Missing correction, review or readiness capabilities become explicit mapping gaps.

## 9. Logical constraints, authorization and query access

Each job, assignment, attendance session, submission, evidence association and review must resolve to the same authorized scope and property/job relationship. An attendance session's cleaner must match the attributed assignment, and all submitted media/evidence must belong to the relevant job. For the proposed single primary cleaner assumption, only one current primary assignment is permitted per job unless OPS explicitly supports teams. An accepted clock out cannot precede accepted clock in; invalid or unverified device times must remain flagged.

Submission revisions are unique per job, and correction predecessors must belong to that job with no revision cycles. Review targets cannot belong to another submission. Preserve original evidence/history under existing policy; prohibit cleaner mutation of accepted review, reference media and other cleaners' submissions. Do not make owner deletion cascade into silent destruction of submitted evidence.

The existing backend must enforce manager read scope and review capability for both rows and media. UI visibility or a local manager toggle is not authorization. Supabase RLS restricts accessible rows; user editable metadata is not a trustworthy manager role source. Exposed views also need a safe permissions design: Supabase documents `security_invoker` views for Postgres 15 and later, or restricted view access on older versions. Reuse actual policies and verify the deployed version rather than copying generic examples. [1]

Storage permission must be checked for object access and signed URL creation. Supabase's public bucket download URLs bypass the object policy check, so private cleaning evidence must not be treated as protected merely because its metadata is restricted. Signed access is a bearer capability until expiry; use the existing limited lifetime policy and do not claim instantaneous revocation of an already issued URL. No service role/secret key may be placed in the frontend. [2]

Potential query support to inspect, not new index migrations: scope and cleaner history by completion time, scope and property history by completion time, current assignment lookup, job submission revision lookup, submission review lookup, job issue urgency and evidence association lookup. Use stable identifiers/time ordering and aggregate distinct jobs before joining one-to-many media, issues and reviews. Otherwise joins can inflate counts. Set page size and query performance targets after checking the existing dataset and infrastructure; do not promise unmeasured latency.

## 10. Required mapping before implementation

Obtain the existing OPS repository and `PROJECT_STANDARDS.md`, or a read only export of relevant schema, policies, RPCs, Edge Functions and storage definitions. The known OPS project is `gshyqoxhlzlcscvpecah`; the accessible landing page source uses another project and cannot supply this mapping. URL/public key alone does not provide definitions or authenticated manager identity. See `INTEGRATION_FINDINGS.md`.

For each concept above, record the actual source record/field, authorized read/action, type/status mapping, permission rule and gap. Confirm cleaner/team attribution, manager property scope, completion date meaning, attendance verification, correction/reversal support, urgent readiness blockers and media access. Prefer an existing action or safe read projection. Propose any genuinely missing capability separately with its smallest necessary change; no migration is authorized by this draft.

Eventual acceptance requires existing authorized manager/cleaner test identities and a fictional test assignment. Test that manager A can read/review within scope, an out of scope manager cannot, a cleaner cannot enumerate another cleaner's records or media, anonymous requests are denied, and expired sessions fail safely. Test independent clock out/submission outcomes, duplicate review retries, stale concurrent reviews, correction history and unchanged historical configuration. These are planned tests, not claims of passing production tests.

## References

[1]: https://supabase.com/docs/guides/database/postgres/row-level-security "Supabase Row Level Security"
[2]: https://supabase.com/docs/guides/storage/security/access-control "Supabase Storage access control"

## December 5 implementation scope additions

MANAGER_IMPLEMENTATION_REQUEST.md authorizes six operational views. Existing mapped job/assignment/attendance/progress/submission/readiness projections power Home and Calendar. Provisional late state means an assigned schedule has passed without a known accepted check in; label the source and apply existing grace/exception rules only after verified mapping. Never infer misconduct or use an untrusted device timer as attendance verification.

Existing fee/payment references may add recorded amount in currency minor units and an authoritative payment status/read timestamp to cleaner/job report projections. These are reads of existing records, not payroll calculation, payment processing or authorization to create a ledger. Missing records remain unknown. Manual creation, assignment/reassignment and rescheduling must map to existing authorized OPS actions with expected revisions and duplicate suppression; local practice action names are not real signatures. Calendar cancellations/reservation changes stay owned by the existing turnover engine.

Printable reports are generated from visible authorized records with explicit filter/time/source context. Google Sheets requires an existing configured authorized reporting action; no browser credentials, new spreadsheet integration or invented export acknowledgement is proposed. Property/room/inventory/reference configuration reuses existing administration. No production DDL is contained in this document or authorized merely by defining these projections.
