# RoyalClean Manager Dashboard — Proposed MVP Requirements

**Original drafting status (historical):** Draft for review; not implemented and not approval to implement proposed actions or change production.
**Request:** Let a manager see all authorized cleaners and the cleans they have completed across devices.
**Basis:** Current project requirements and inspected local practice source, December 5, 2026.

**Current December 5 status:** The later six-section request authorized actual manager implementation. All six device-practice views are implemented and verified; the shared OPS production mapping, roles and live workflow remain unavailable. MANAGER_IMPLEMENTATION_REQUEST.md and DEVELOPMENT_STATUS.md record current scope/results. Historical proposed MVP exclusions below do not override that later authorization.

Companion: `MANAGER_DASHBOARD_DATA_SCHEMA.md` defines proposed logical entities, relationships, types, constraints and read/review contracts. Neither document claims to describe inspected production table names.

## 1. Purpose, authority, and boundaries

The dashboard is a manager-facing view of the existing RoyalSTR OPS operational records. It must replace the device-local history limitation with authorized shared reads and a trustworthy review workflow. “All” means all records within the manager’s currently authorized organization/property scope, not all users or properties in Supabase.

Existing OPS authentication, properties, jobs, assignments, Hospitable turnover integration, attendance, QC, inventory, maintenance, and storage remain authoritative. Use the user-confirmed Supabase project `gshyqoxhlzlcscvpecah` at `https://gshyqoxhlzlcscvpecah.supabase.co`; its existing `hospitable-sync` and server-held `HOSPITABLE_TOKEN` are not dashboard responsibilities. Do not introduce another database, auth system, property administration system, provider, or synchronization engine.

The actual OPS source, `PROJECT_STANDARDS.md`, schema, action contracts, and access policies are unavailable in the inspected materials. Requirement IDs and labels below describe proposed behavior, not real table/field names, enum values, RPC signatures, callbacks, or policy names. Any missing backend capability requires explicit approval after mapping existing capabilities.

### Current baseline

- `src/App.tsx` has fictional jobs and one device-local completed practice job; its manager flag is a local UI toggle.
- `PracticeManagement.tsx` demonstrates hero/reference photo management for one fictional property.
- `PracticeWorkflow.tsx` shows local summary, approval, and changes-requested demonstrations, not production QC or readiness.
- Practice completion locks the original local evidence; requesting changes does not implement a correction/resubmission cycle.
- Local timestamps, image blobs, notes, and review history neither prove backend acceptance nor become visible on another device.

### MVP scope

Include an authorized cleaner roster, submitted-job history, filters, job drill-down, original evidence, review decisions, and truthful failure/staleness states. Link to or reuse existing OPS management for assignments, property/room/reference-photo configuration, inventory setup, and maintenance handling; do not build competing management modules.

Exclude payroll, reimbursement/payment approval or processing, AI review, analytics rankings or worker monitoring, continuous location tracking, configurable backup infrastructure, new notification providers, and completed cleaner-screen redesigns. Receipt amounts are evidence of a recorded purchase only.

## 2. Proposed terminology and date rules

These are presentation concepts to map onto existing OPS states; do not silently manufacture missing information.

| Dimension | Meaning and required distinction |
| --- | --- |
| Work / attendance | Scheduled, working, clocked out, or other authoritative lifecycle state. Clock-out records attendance; it alone does not establish a submitted or approved clean. |
| Submission | No confirmed submission, accepted submission, or an authoritative correction/resubmission state. A local draft, pending upload, or attempted submission is not accepted evidence. |
| QC review | Awaiting review, approved, changes requested, rejected where supported, or unknown. A rejected/changes-requested submission remains historical evidence, not an approved clean. |
| Property readiness | The separate existing OPS readiness result, including unknown or blocked where applicable. Never infer ready from room checkboxes, clock-out, submission, or approval alone. |
| Notifications | Recorded event, notification request, dispatch, and delivery are different outcomes. Display only acknowledgements actually available from OPS. |

**Proposed initial completion-date basis:** the instant OPS first durably accepts the job’s final cleaning submission. Label the filter **“Completion date (submitted)”** and explain that it is not the clock-out date or approval date. Keep this first accepted instant stable through review and resubmission; show later submission/review timestamps separately. If OPS already defines a different completion event, confirm its mapping before implementation rather than guessing.

History includes every authorized submitted job regardless of QC outcome. **“Approved cleans”** is an explicit QC filter, not a synonym for all submitted jobs. Jobs without a confirmed submission have no completion date; an optional **“Unsubmitted work”** preset shows only backend-known work and clearly uses no completion-date range.

`Rejected`, where supported, means an existing QC outcome on a received submission, not a failed upload or rejected submission request. Cancellation after submission remains visible in historical results with its cancellation label and does not count as ready. Do not add a new Reject action.

Use each property’s authoritative IANA timezone for date grouping and inclusive date-range boundaries: start of the selected first day through, but excluding, start of the day after the selected last day. Store/retrieve instants through the existing backend, not device-local calendar strings. For cross-timezone properties, apply the selected dates in each property’s zone and label row/detail timestamps with that zone. Handle daylight-saving changes correctly. If the property timezone is missing, visibly use UTC as a fallback; never silently use the manager device’s zone.

## 3. Functional requirements and acceptance criteria

Requirement IDs are stable references for design, data mapping, and eventual acceptance. All review/edit behavior below is proposed, subject to verified existing backend support and approval.

### Access and shared records

**MGR-001 — Existing authenticated manager access.** Resolve identity and manager scope through OPS; UI navigation is not authorization.
- **Accept:** An authorized manager opens the dashboard after existing sign-in; a cleaner-only session is denied protected manager reads/actions even through a direct URL or altered local toggle.

**MGR-002 — Complete, scoped cross-device history.** Read shared records rather than aggregate browser storage. Apply organization/property authorization to roster, jobs, details, filters, counts, and media.
- **Accept:** A confirmed submission from cleaner device A is visible after refresh on manager device B within its scope. Another organization’s records are absent from both results and selectable options.
- **Accept:** Clearing date/property/cleaner/status filters exposes all retained, authorized submissions through pagination, including rejected and changes-requested outcomes; unsent local work is not fabricated.

**MGR-003 — Historical attribution survives inactivity.** Include active authorized cleaners and inactive/former cleaners with visible historical jobs, using existing identities and retained job attribution.
- **Accept:** Inactivating a cleaner does not remove their permitted historical submissions. An unavailable profile is shown with retained attribution or “Cleaner unavailable,” not matched by display name.
- **Accept:** Inactivity does not grant new access to a property or expose an otherwise unauthorized account profile.

### Cleaner roster and history

**MGR-004 — Simple roster.** Show cleaner display name, authoritative active/inactive/unknown state, and a link to that cleaner’s authorized history. Use only necessary account information.
- **Accept:** Default roster includes active cleaners and historic inactive participants in scope; search by display name narrows results without conflating people with identical names. A no-submission cleaner remains discoverable when authorized.

**MGR-005 — One identifiable history row per job.** Show property, retained submitting cleaner(s), scheduled clean date when available, completion/submission date, attendance state, current submission/QC state, and separate readiness.
- **Accept:** Resubmission does not create a second completed-job row; versions remain accessible in drill-down. Each row links to the same authoritative job identity on every device.
- **Accept:** Reassignment does not rewrite the historic submitter as the current assignee. Multiple contributors are shown only where recorded; contribution is not inferred from assignment alone.

**MGR-006 — Date, property, cleaner, and status filters.** Combine filters; populate options only from authorized scope. Provide All dates, All properties, All cleaners, All submitted outcomes, and Clear filters.
- **Accept:** Initial history shows the last 30 property-local calendar days including today and all submitted QC outcomes; the active range and filtered nature are obvious, never presented as “all history.”
- **Accept:** Status supports Awaiting review, Approved, Changes requested, Rejected if supported, and Unknown/unmapped; different OPS states are not silently collapsed into Approved.
- **Accept:** Applying two or more filters returns their intersection. Back navigation from a job preserves filters, ordering, and loaded page position.

**MGR-007 — No pagination blind spots.** Default ordering is newest completion/submission instant first, with authoritative job identity as a deterministic tie-breaker. Paginate roster and history without an arbitrary hidden ceiling.
- **Accept:** More records than one page remain reachable with a visible Next/Load more control and end-of-results state; page boundaries do not skip or duplicate jobs under a consistent read.
- **Accept:** Show “loaded” rather than “total” when only a page count is known. New/changed records prompt refresh; refresh reconciles rows without silently shifting the manager’s selection.

**MGR-008 — Needs-review entry point.** Provide a preset for authoritative submissions awaiting manager review, covering all dates and authorized properties unless explicitly narrowed.
- **Accept:** Opening Needs review does not inherit a hidden recent-date limit. Changes-requested/rejected records are not described as awaiting approval unless a new accepted version is actually pending review.

### Job drill-down and evidence

**MGR-009 — Traceable job header.** Show property, job reference, assignment/submission attribution, schedule, and separately labeled work, submission, QC, and readiness states.
- **Accept:** A clocked-out-but-unsubmitted job is labeled accordingly, never “Approved” or “Ready.” Unknown values remain unknown; unavailable data is not rendered as zero or a pass.

**MGR-010 — Original submitted photographs.** Show actual submitted evidence grouped by room and other recorded contexts; open the retained original at available full resolution. Distinguish reference photos from evidence.
- **Accept:** A manager can open each authorized original, not just a thumbnail. Reference media never counts toward actual cleaning-photo totals; expired access can be renewed through existing authorization.
- **Accept:** Missing, failed-to-load, unavailable, and access-denied media have clear states. A submitted link alone is not proof its bytes are retrievable; original evidence is not overwritten during review.

**MGR-011 — Rooms, notes, and checks.** Show submitted room names/order, checklist answers, room completion state, typed notes, and property-specific Before You Leave answers.
- **Accept:** Details reflect the submitted evidence/configuration context available in OPS, not today’s edited checklist substituted as historical fact. Distinguish unanswered, not applicable, completed, and unavailable.

**MGR-012 — Inventory observations.** Show the job’s recorded item, unit, expected/actual quantities where available, low-stock indication, notes, and linked evidence.
- **Accept:** A historical observation is not relabeled as current property stock. Missing units/counts stay unknown; opening the existing inventory management surface does not edit submitted observations.

**MGR-013 — Issues and maintenance.** Show submitted category, room/location, note, urgency, timestamp, photos, and existing linked issue/status where available.
- **Accept:** Urgent issues are visually obvious without inventing notifications, assigning blame, or automatically clearing readiness blockers. Existing maintenance handling opens through its authorized management surface.

**MGR-014 — Purchases and receipts.** Show recorded item, quantity, amount/currency, updated-count observation if supplied, notes, and original receipts.
- **Accept:** Receipt media is authorized like other evidence. Purchase information is explicitly not reimbursement approval, payroll, or payment; review never applies another inventory adjustment.

**MGR-015 — Attendance and timeline.** Show recorded clock-in, clock-out, backend-derived duration where available, first/latest accepted submission, and review events with actor/time.
- **Accept:** Device-reported or unverified timestamps/location are labeled as such; duration is not inferred from submission time. Missing clock events or discrepancies are visible rather than silently corrected.
- **Accept:** Only existing authorized one-time clock-in/out observations may be shown when necessary; there is no continuous location view or new location capture.

### Review and correction

**MGR-016 — Proposed Approve action.** Permit authorized managers to approve an eligible, confirmed submission through the existing QC mechanism after reviewing evidence. Allow an optional review note.
- **Accept:** Confirmation identifies the job and submission/version being approved; success appears only after backend confirmation. Approval records reviewer and authoritative review time and does not rewrite cleaner evidence.
- **Accept:** Approval does not imply payroll approval, notification delivery, or property readiness. If OPS separately reports readiness blocked/unknown, keep that result visible.

**MGR-017 — Proposed Request changes action.** Require a clear, nonempty reason and identify affected rooms/items where practical; record it against the reviewed submission.
- **Accept:** Backend-confirmed changes-requested state and reviewer/time are visible to manager and the authorized cleaner through the existing workflow. Failure leaves the note available for retry without claiming success.
- **Accept:** Requesting changes alone does not erase the submission, alter attendance, mark the job approved, or claim the cleaner received a notification.

**MGR-018 — Preserved original and correction history.** Show original submission, review decisions/reasons, and any existing linked corrected submissions in chronological order; clearly identify the version currently awaiting or receiving review.
- **Accept:** A correction creates an attributable later version/amendment through the existing approved workflow; original photos, notes, checks, and original decision remain inspectable under existing retention/access rules.
- **Accept:** Managers do not edit cleaner evidence in place. No new Reject, reopen, approval-reversal, or deletion action is added unless existing OPS support and separate approval establish its semantics.

**MGR-019 — Concurrent/repeated actions.** Validate eligible current state/version on the backend; respect existing duplicate-prevention behavior and re-read uncertain results before retrying.
- **Accept:** Two managers reviewing the same submission cannot silently overwrite one another. A stale review is blocked with “This record changed; refresh and review again,” preserving the unsent note.
- **Accept:** Double-click, timeout, refresh, or retry does not create duplicate decisions or falsely approve a newer submission that the manager did not review.

### Reliability and security

**MGR-020 — Honest loading, errors, and freshness.** Distinguish initial loading, confirmed empty results, no filter matches, access denied, expired session, backend failure, and partial detail/media failure. Show last successful refresh time and a Refresh control.
- **Accept:** A failed roster/history request never displays “No cleaners/jobs.” Previous authorized results may remain visibly stale while retrying, but no fresh success or complete total is claimed.
- **Accept:** One failed evidence section does not silently disappear or make the rest look complete; review is blocked when required decision evidence or current eligibility cannot be verified.

**MGR-021 — Offline and local-draft limits.** Manager MVP has no offline review writes. If safely cached authorized information is available, it is read-only and prominently marked offline/stale; otherwise show an offline retry screen.
- **Accept:** Approve/Request changes are unavailable offline or with an unverifiable current session. Reconnection revalidates identity/scope and reloads records before enabling actions.
- **Accept:** Explain: “Only records saved to RoyalSTR OPS appear here. Work saved only on a cleaner’s device is not visible yet.” Missing server evidence is not called missing cleaner work with certainty.

**MGR-022 — Backend-enforced least privilege.** Existing backend authorization must protect each roster/list/detail read, review write, issue/receipt access, and storage operation, not just screen visibility.
- **Accept:** Direct requests for another organization/property/job or its original media fail despite guessed identifiers. Filter options and counts do not leak unauthorized records.
- **Accept:** Cleaners see only their authorized assignments/submissions and permitted review feedback; they cannot browse manager history, another cleaner’s evidence, or manager-only information.

**MGR-023 — Media and session permissions.** Use existing approved storage access mechanisms; originals/receipts are not publicly exposed just to make a preview work. Keep server secrets out of client code and URLs.
- **Accept:** Permission expiry/removal is checked before new reads/actions/media access; sign-out/account change clears sensitive in-memory views and invalidates their use. Existing media access lifetime rules must be verified, not promised away.
- **Accept:** Cleaner reference photos remain read-only; cleaner draft replacement/deletion cannot delete submitted originals or another worker’s media. Managers have only existing explicitly authorized media privileges.

## 4. Simple navigation proposal

Keep the approved baby blue aesthetic, friendly copy, large touch targets, and existing cleaner screens. Add an authorized **Manager** entry using the established app navigation; a view switch is offered only if the authenticated account genuinely has both roles. Do not reuse the practice toggle as a security boundary.

Use two simple views: **History** and **Cleaners**, with a **Needs review** preset in History. Put compact date/property/cleaner/status filters above readable job cards or a desktop table. A cleaner opens prefiltered history; a job opens Summary, Rooms & photos, Supplies & receipts, Issues, Time, and Review as sections of one detail page. Preserve back-navigation state. These labels are navigation suggestions, not new route/API signatures or permission to redesign completed screens.

## 5. Source mapping and exact remaining decisions

### Inspected source mapping

- `LATEST_REQUIREMENTS.md`: assigned-only cleaner workflow, management QC, shared OPS/Hospitable reuse, baby blue design, no extra infrastructure or completed-screen redesign.
- `BACKEND_CONTRACT.md`: conceptual access/evidence/attendance/submission/QC boundaries and acknowledgment semantics; not an inspected production schema.
- `INTEGRATION_FINDINGS.md`: confirmed OPS project/function identifiers, absent OPS source/standards/policies, and fail-closed practice integration. The inspected RoyalSTRManagement lead backend is a different project and must not be substituted.
- `src/App.tsx`, `PracticeManagement.tsx`, `PracticeWorkflow.tsx`, `practiceTurnover.ts`: fictional device-local history/configuration/QC and preserved local submission evidence; not cross-device operations.

### Remaining inputs/decisions — resolve only these for this MVP

1. Obtain the actual OPS source plus `PROJECT_STANDARDS.md`, or relevant read-only schema/policy/function exports; map existing identities, scoped roster, jobs/assignments, submission versions, attendance, QC/readiness, observations/issues/purchases, and storage without inventing names.
2. Confirm existing manager/cleaner organization/property scopes, historical inactive-cleaner attribution, media permissions, and retained-original/review-history rules.
3. Confirm the first accepted final-submission date basis, property timezone source/UTC fallback, multi-cleaner attribution, actual status labels, and eligibility for approval/correction/resubmission.
4. Identify existing authorized read/review mechanisms, pagination/consistency, audit attribution, conflict/duplicate handling, and any readiness/notification acknowledgements; no assumed callbacks or new sync.
5. For eventual integration acceptance, provide the public key through environment configuration and approved manager/cleaner test identities with fictional test jobs, including inactive-history and changes-requested cases. A public key alone is not a manager session; no frontend service-role key or database password is needed.

No live backend inspection, schema migration, new integration, production write, tests, or dashboard implementation is performed by this requirements draft.

## 6. Proposed acceptance walkthrough — not executed

Use only approved fictional records in the existing OPS test context; this is a future verification plan, not authorization to create production data. Include two manager sessions, two cleaner sessions, separate devices, a second unauthorized property scope, and enough retained jobs to span multiple pages.

**AT-01 — Cross-device visibility (MGR-001–003, MGR-021–023).**
- Cleaner saves work locally on device A: manager device B sees no invented submission.
- OPS confirms the final submission: manager refresh sees the job and its authorized original media.
- Cleaner-only and out-of-scope sessions cannot retrieve that manager view or protected evidence directly.

**AT-02 — All means reachable, not the first page (MGR-003–008).**
- With default recent dates, the screen clearly names its active date limit.
- Select All dates and clear other filters; reach old records, inactive-cleaner history, and every page.
- Apply property plus cleaner plus QC filters, drill into a job, then go back without losing context.

**AT-03 — Trustworthy states and dates (MGR-005–006, MGR-009, MGR-015).**
- Clock-out without confirmed submission remains unsubmitted; its duration is not its submission delay.
- Accepted, approved, changes-requested, rejected, and readiness-blocked examples remain distinguishable.
- Verify property-local midnight and daylight-saving boundaries, missing-timezone fallback, and stable first-submission dating after a later correction.

**AT-04 — Review without rewriting evidence (MGR-010–019).**
- Inspect originals, room notes/checks, counts, urgent issue evidence, receipts, and time before deciding.
- Request changes with a reason; the original stays inspectable, and a later correction is separately attributable.
- Review the corrected version; confirm that approval does not falsely clear readiness or approve payment.
- Have a second manager act on stale data; the stale decision fails clearly without losing the unsent reason.

**AT-05 — Failure and permission recovery (MGR-019–023).**
- Interrupt a read, expire a media link/session, and disconnect: distinguish failure from empty results.
- No offline or unconfirmed review appears successful; retry reconciles an uncertain result without duplicate decisions.
- Remove scope or change accounts: revalidation denies protected reads/actions and clears sensitive views.
- An unavailable original is explicitly flagged, not silently omitted or replaced with a reference image.

## December 5 implementation instruction supersedes the smaller draft MVP

The user now authorizes implementation of Home Dashboard, Calendar, Cleaners, Homes, Quality Control and Reports, preserved exactly in MANAGER_IMPLEMENTATION_REQUEST.md. This supersedes the draft-only and two-view scope above. Home adds schedule/arrival/provisional lateness/live timers/progress/guest arrivals/attention records and actual notification status. Calendar adds existing OPS assignment/reassignment/manual scheduling while the existing Hospitable engine retains ownership of reservation changes and cancellations. Cleaners/Reports may read existing recorded fees/payment status/hours/costs; payment processing and reimbursement approval remain excluded. Reports adds printing and Google Sheets reporting only when existing configuration supports it. Homes uses existing administration, not new property records. Keep the cleaner interface unchanged and build in parallel with actual OPS mapping. Local practice outcomes never stand in for verified attendance, live QC/readiness or shared history.
