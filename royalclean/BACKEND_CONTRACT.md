> **December 6, 08:32 UTC authoritative property architecture:** RoyalSTR Homes is the master property directory. Airbnb-connected flow is Airbnb → Hospitable → RoyalSTR → TenOuttaTen. Non-Airbnb properties are created manually in RoyalSTR or by converting a completed walkthrough into a permanent RoyalSTR property profile. TenOuttaTen primarily selects and links existing RoyalSTR master properties when activating cleaning services. Any optional creation convenience must create/link that master through the existing shared backend, never establish an independent property identity. Prevent duplicate master/cleaning profiles and preserve existing mappings. Hospitable is optional: manual/non-Airbnb properties must support cleaning, actual attendance, QC, KDABRA Analyzer and reporting. Reuse the existing canonical UUID through the cleaning configuration and job/room mappings. Coordinate the shared contract with Claude; a prepared handoff is not a sent/acknowledged message.

> **December 6, 08:39 UTC applied production implementation:** Existing `rs_properties` is the canonical master; existing `properties.rs_property_id` links cleaning configuration to that master. The primary manager action selects an existing master and invokes authenticated-admin `tenouttaten_activate_cleaning_home(p_home uuid,p_request_id uuid,p_timezone text,p_existing_property uuid DEFAULT NULL)`. It derives name/address on the server, reuses the exact mapping (explicit activation can reactivate it), or links an explicitly selected unlinked configuration through existing `rs_link_cleaning_home` in the same transaction. New configuration is inserted with its canonical pointer in the initial write. There is no master-creation or unlinked-INSERT fallback, automatic relink, fuzzy identity match or Hospitable prerequisite. The partial unique index across every non-null `properties.rs_property_id` prevents duplicate cleaning mappings from all writers. This migration applied **08:36:42 UTC**, `success=true`, with no data backfill/remap or actual activation.
>
> Actual permanent-deletion definitions applied **08:34:40 UTC**, `success=true`: admin `tenouttaten_management_delete_preview(p_kind,p_id)` reports exact dependencies/warnings/revision; `tenouttaten_management_delete(p_kind,p_id,p_expected,p_confirmation)` rechecks current active authority, locks, revision, exact name and dependencies transactionally. `property` means only the existing operational cleaning configuration; the RoyalSTR master is never deleted. Linked history/configuration/bookings/storage references block deletion. Cleaner deletion applies only to an unused native cleaner/Auth identity, never the caller/admin/protected service identity. Archive/deactivation remain distinct alternatives. Anonymous activation/preview/delete actually returned **401 / 42501**. No property/cleaner was created, linked, deleted or reset for these checks. Portable source and the exact Claude review packet are in the versioned migrations and `docs/ROYALSTR_MASTER_PROPERTY_CONTRACT.md`; no direct send/acknowledgement is asserted. The dated disabled/uninspected conceptual stages below are historical, not current production restrictions.

> **Current December 5, 2026 Analyzer V2.3 boundary:** Claude's supplied final wire contract and section 20 answers now supersede the historical unspecified Analyzer questions. The genuinely updated 12-file package passed its unchanged 34 smoke checks on an isolated local PostgreSQL16 gateway. Native `job_sections` and verified section-to-`rs_rooms` mappings are authoritative; analyze/final send `job_section_id` first, with a physical `room_id` only for an explicit mapped multi-room choice. `open_issues` returns `{issues}`, frames are keyed by video capture UUID, guest readiness is `yes|no|unsure`, and analysis requires a photo/video. Status returns draft and authoritative media for recovery. Existing production auth remains OPS email/password/session; sandbox auth/storage/AI are fixture stand-ins, not real OPS acceptance.
>
> Existing `report_issue` and `register_photo` were exercised in the supplied sandbox, including prepared0090 cross-clean section refusal. Report Issue has no native idempotency token; recent own-job/own-cleaner/exact-notes lookup is a recovery heuristic, not unconditional duplicate prevention. Existing-issue attachment means photo plus caption, not note-only attachment. Current production writes, migration/deployment and Analyzer launch remain disabled. No second production database, auth system or intelligence provider was introduced.
>
> **Observed correction constraint:** supplied `ca_submit` preserves the analyzed section when final section is null/omitted. Review therefore prevents misleading section clearing and defensively refuses an already-saved unsupported correction. The supported route is Capture, change location, then successful same-request reanalysis while another attempt is available; the analysis join actually clears its server draft section. Other final answers and correction notes stay intact. This is an explicit existing-backend constraint, not a new invented RPC or silent fallback.

> **Latest December 4 authorization:** Complete isolated C2/C3/C4 and inspect/reuse the existing RoyalSTR OPS backend. Target Supabase project: gshyqoxhlzlcscvpecah. URL and publishable key are supplied only through environment configuration. No separate auth/database/property source or competing Hospitable engine. The conceptual action list below is not evidence of actual existing table/RPC names. INTEGRATION_FINDINGS.md records inspected source and precise access gaps. Automated infrastructure work is deferred; specific production changes need only proportionate precautions. Historical C1/local slice stops below no longer limit current authorized development.

# RoyalClean — Conceptual Backend Contract

> **UNAPPROVED — requirements inventory only.** No production contract has been inspected, agreed, or authorized. This document uses plain-language concepts, not actual database tables, field names, payloads, API signatures, URLs, storage paths, event names, or provider configuration. Nothing below authorizes C2–C5 implementation.

> **December 4, 2026 local development exception:** The user's later instruction, not this conceptual contract, authorizes focused isolated C2 development. Practice Clock In uses a separate browser session storage key, fictional allowlisted job identifiers and unverified device timestamps. Optional location requires a separate explicit user action and browser permission, is stored only with this tab’s practice clock and is never transmitted by the application. No live adapter, production notification, schema, migration or service provider has been introduced. Backup and production gates remain outstanding in `RELEASE_GATES.md`. The C1 only wording below describes the historical baseline, not a continuing prohibition on authorized local work.

> **Next local task approved:** Practice room checklists, typed notes and Done use a separate fictional job scoped session storage key. Local completion means only the configured practice checklist and notes were verified in this tab, not production QC or media verification. All room reference data are explicit fixtures, not inferred RoyalSTR fields. Camera, upload, video, dictation and management configuration remain deferred. The UI requires a practice clock for editing; it does not provide production authentication or authorization. Clock reset does not delete room drafts; a separately confirmed room reset touches only its practice key. No migration is required or authorized.

## 1. Boundary and integration authority

Current authorization is a standalone C1 visual/navigation preview in `/home/ubuntu/royalclean`, using fictional, locally bundled practice records and no remote calls or backend provider. The original source specification is preserved in `CLEANER_APP_SPEC.md`; its infrastructure directions are subordinate to the latest separate precedence note.

The eventual cleaner interface must integrate with the **existing RoyalSTR backend** through an approved contract and an isolated frontend data-service boundary. Existing Supabase, Hospitable, cleaning assignments, attendance, QC, inventory, media, payments, GitHub, Netlify, and Twilio are pre-existing systems, not permission to connect to or modify them.

Do not create competing production tables or a second property administration system. Do not modify the RoyalSTR database, add another Hospitable synchronization engine, make Twilio calls, expose credentials in the browser, or infer an existing schema from this conceptual list. Backend owners must identify the authoritative existing records and capabilities before C5. Any new backend capability requires separate explicit approval.

## 2. Shared concepts and trustworthy outcomes

The eventual contract must establish authoritative relationships among the authenticated cleaner, their authorized assignments, the property, a cleaning session, configured rooms and checklists, reference media, cleaner evidence, issue reports, supply observations, purchases, final checks, and job submission. It must distinguish property configuration from job-specific observations and immutable submitted evidence from editable drafts.

For every authorized read, write, media action, and notification-related action, agree on:

- What the cleaner may see or change, which assignment it concerns, and what prerequisites apply.
- Required versus optional information and which values come from authoritative existing systems.
- Validation, permission denial, expired authentication, connectivity problems, and actionable error messages.
- When a request is merely pending, when it is durably accepted, and when the frontend may truthfully show success.
- Retry, duplicate prevention, concurrent edits, stale assignments/configuration, and recovery without silent data loss.
- Time-zone/display rules, authoritative timestamps where needed, and protection against treating untrusted device input as verified fact.
- Audit and retention treatment proportionate to the action, without inventing additional operational scope.

These are contract decisions to resolve, not claims that implementation exists.

## 3. Eventual action and data inventory

### Secure session, Profile, and access

Provide persistent authenticated worker sessions so cleaners are not repeatedly asked to log in, with an approved identity/session lifecycle, expiry, renewal, and sign-out behavior. The eventual Profile view needs only the cleaner/account information and session controls the approved product and existing backend support; do not invent account-editing features.

Every operation must validate the actor, worker permission, assignment, and property authorization on the trusted backend, not merely hide UI. Cleaners must not see other cleaners' jobs, guest access codes, private owner information, or unrelated property information. Restricted management configuration needs a separate authorized role. Practice Mode must stay isolated from live records regardless of authentication state.

### Today and upcoming-job reads

Provide the authorized cleaner identity for the greeting and assigned-job information: authorized property name/address, hero photograph, scheduled cleaning time, guest departure, next guest arrival when known, assignment confirmation state, and any current active session. Provide upcoming authorized assignments without leaking unrelated booking or guest details. The live display clock is local UI, not a backend write.

Unknown next-arrival information must remain unknown. The owner-approved contract must define scheduling time zones and update/staleness behavior. Do not invent a backend request method or route.

### Accept or Decline an assignment

Expose these actions **only if supported by the approved existing backend**. Agree which assignment states permit a response, what response information is required, how reassignment or concurrent changes are handled, and what confirmed result should be displayed. Do not invent cancellation, penalty, or reassignment policy.

### Clock In

Conceptually require the authenticated cleaner, authorized assignment, actual event time, and a one-time device-location observation subject to permission. Agree how unavailable/denied location, accuracy, permitted-location requirements, duplicate requests, an already-active job, and stale assignments are handled. Backend validation must determine whether attendance was recorded.

Show explicit success or failure only from the actual result. Location capture occurs at clock-in and clock-out only, never continuously. The successful attendance event must trigger or request the approved management notification, with separate notification acknowledgement as described below. A recorded attendance event is not proof that any notification was sent or delivered.

### Active-job read and resume

Provide the authorized in-progress cleaning session, its actual start state/time, configured job sections, saved room state, and required completion/evidence status. Elapsed time and visual progress need an agreed derivation from authoritative session and task state. Re-entering the active job must preserve existing work, reconcile recoverable drafts, and never create a second session merely from navigation.

### Room configuration, checklist, notes, and completion

Read property-specific room names, their ordering, read-only reference photographs, short configured checklists, setup instructions, and evidence requirements. Rooms can be Not Started, In Progress, or Done; define transition rules without adding technical inspection fields.

Save the authorized cleaner's room checklist responses, typed or dictated note text, optional video reference, and links to their multiple evidence photos. Agree on how dictation is provided and consented to before introducing any speech service. Done must save the room before returning to room squares. Cleaners must be able to revisit and correct completed rooms while the record remains editable; submitted-record amendment rules require approval. Return real saved state and clear validation errors, not assumed completion.

### Cleaner evidence capture, upload, view, replace, and delete

Camera capture and library selection produce local draft media first, not proof of a server save. Support multiple photos per room, actual thumbnails, full-screen viewing, optional captions, and optional video where configured. Agree allowed formats/limits and authorization to create, view, and associate media with the correct job and room before implementation.

Keep the user-visible states semantically distinct: **Saved on this phone**, **Uploading**, **Saved successfully**, and **Upload failed**. A remote save label needs durable backend/storage confirmation and correct association with the job; transport initiation or a local thumbnail is insufficient. Failed uploads must remain recoverable and visible, with explicit retry and duplicate protection.

Allow cleaners to replace or delete their own incorrect draft uploads before submission. Confirm before permanent deletion. Clarify replacement history, orphaned uploads, retained originals, and recovery behavior under the approved retention policy. Cleaners cannot delete management reference photos or another cleaner's evidence. Submitted evidence is protected; any later authorized removal or amendment must follow retention and audit rules, not a draft-delete shortcut.

### Restricted management photo configuration

Use a small restricted configuration surface or documented existing RoyalSTR integration, not a second property administration system. Authorized management must be able to upload, replace, and delete property hero photographs; upload multiple room reference photographs; reorder, replace, and delete references; add captions/setup instructions; and preview the cleaner presentation.

Agree how authorized management selects the property/room, validates media, saves configuration ordering, previews draft/current configuration, and receives actual success/failure. Determine how changes affect active jobs and retained evidence. Reference media is read-only to cleaners. Production configuration must use the existing RoyalSTR backend after approval.

### Report Issue

Create an authorized job/property-related report with room or location, category, photograph, short note, and urgency. Categories must support the configured equivalents of Broken item, Maintenance, Damage, Missing item, Low supplies, Lost and found, and Other without implying fault. Preserve objective observations; never automatically assign blame to a guest or cleaner.

Agree required inputs, photo-upload prerequisites, draft versus submitted behavior, confirmed creation, retry/duplicate handling, and how the report becomes visible within RoyalSTR. Do not invent a maintenance workflow, assignment engine, or additional notification channel.

### Inventory

Read the property's configured relevant supply items and expected quantities. Record an authorized observation containing actual quantity, photograph, optional note, and low-stock flag, with the relevant job/property context. Do not force irrelevant counts. Agree units, valid quantities, configurable stock rules, update authority, conflict handling, and what confirmed save means. Do not infer a stock ledger schema or purchasing system.

### Purchases and receipts

Record item purchased, quantity purchased, amount paid, receipt photograph, updated inventory count, and optional notes against the authorized job/property and cleaner. The contract must resolve units, currency representation, receipt requirements, validation, inventory reconciliation, and whether a recorded purchase is only a claim awaiting management review. Avoid double-applying a quantity or purchase on retry.

A purchase record is not reimbursement approval or payment. Do not implement payment processing. Any actual reimbursement lifecycle is owned by the existing approved backend.

### Before You Leave

Read the short property-specific final checks and current outstanding required evidence. Applicable checks may cover required room photos, all assigned rooms complete, remotes, smart-lock battery, vents, kitchen hood, keys, lockbox, WiFi information, replenishment, lost and found, and secured doors. Irrelevant checks must be omitted.

Save authorized answers/notes only as agreed. The backend must establish completion prerequisites, missing-evidence feedback, and any permitted exceptions. Do not introduce a massive checklist, technical property inspection, or intrusive AI prompts. A checked UI box must not override missing mandatory evidence.

### Clock Out, final summary, and job submission

Require the authorized active job, actual clock-out time, and one-time device location subject to permission. Agree total-duration computation, invalid/duplicate clock-out handling, location-denial requirements, completion validation, and reconciliation with the recorded clock-in. No continuous tracking is permitted.

Provide a summary of completed rooms, actually saved photographs, reported issues, inventory updates, and supply purchases. Counts must distinguish unsent local drafts from confirmed backend records. Submit the cleaning record via the approved backend only after agreed prerequisites are satisfied.

The contract must explicitly resolve whether clock-out and job submission are one confirmed operation or separate recoverable operations; do not assume atomic behavior or lose a time record after a failed submission. Completion may be shown only after authoritative confirmation. When connectivity prevents submission, show pending status, preserve work, and provide recovery; do not claim the job completed or notifications were sent.

### Earnings and reimbursements

Read only the authenticated cleaner's upcoming estimated earnings, completed jobs awaiting approval, approved payments, paid history, and supply reimbursements. Agree the authoritative source, applicable currency, approval/payment status meaning, relevant dates, and visibility permissions. Estimates, approved amounts, and paid amounts must remain visibly distinct. RoyalClean does not calculate payroll policy, approve payment, or process money merely by displaying this information.

### Local drafts, offline recovery, and synchronization

Later offline support must persist drafts and recoverable media durably, including after the app closes or connectivity is lost; an in-memory queue is insufficient. Agree ownership of local data, account isolation, safe recovery after re-authentication, queued-action ordering, duplicate suppression, stale-assignment handling, conflicts, retry/backoff, and what happens to unsent work at sign-out or device/storage loss.

Local save and successful server save must remain distinguishable. Do not silently discard failed uploads or submissions. Minimize cached confidential information, especially property access data. Retention, cleanup, and recovery controls need approval before implementation.

### App installation and delivery configuration

PWA/install support is C3, not a production data action. The source spec requires a vector icon master and exported Apple/Android/favicons, a scoped manifest, matching launch background, standalone display, route-specific metadata, and dismissible iPhone/Android installation guidance. The original icon concept is Graphite with a Frost house and Sage checkmark.

The original unique app identity and `/clean/` scope/start URL must be reconciled with the independently authorized deployment before any installation configuration. Never replace or interfere with CasaConnect manifests, touch icons, service workers, or routes. Offline caching and media behavior require a separate reviewed design; do not introduce remote infrastructure under the label of PWA support.

## 4. Production authorization, privacy, retention, and audit

These are mandatory approval topics for C5, not assumed settings:

- **Authentication:** Establish the existing identity provider/session mechanism and persistent-session policy. Store no production credentials in browser code. Define renewal, expiry, logout, compromised-session handling, and server-side checks for every protected operation.
- **Permissions:** Limit cleaners to assigned jobs and authorized property information. Separate own editable drafts from read-only management references, other workers' evidence, and submitted evidence. Restrict management configuration to explicitly authorized staff; enforce at the data/media layer as well as the UI.
- **Location and privacy:** Capture location only at clock-in/out with device permission and clear purpose. Resolve denied/unavailable location in backend policy. No continuous location tracking or unnecessary confidential-property caching.
- **Retention:** Backend owners must specify how long attendance/location, draft media, originals, submitted evidence, issue records, purchase receipts, and audit history are retained; what deletion/amendment is allowed; and how local/cache cleanup aligns. Do not invent retention periods or promise immediate irreversible deletion where records must be retained.
- **Audit:** Approve durable attribution of material changes and relevant time/context, especially clock-in/out, submissions, media replacement/removal, reference-photo/configuration changes, and authorized post-submission amendments. Preserve necessary original evidence and amendment history under the existing policy. No cleaner-side deletion of audit history.
- **Notification acknowledgements:** Clock-in recording and management notification are distinct outcomes. Agree who receives the notification, the approved channel/provider owner, request acceptance versus dispatch versus delivery acknowledgement semantics, failure/retry behavior, and how partial failure is surfaced without undoing an accepted attendance event or sending duplicates. Do not claim a manager was notified without the appropriate backend acknowledgement; a delivery claim requires delivery evidence. No Twilio calls are currently authorized.

## 5. Approval checklist before production integration

Backend owners and the user must approve the actual existing schema/action mapping, authoritative sources, identity/session flow, permissions, storage/media authorization, retention/audit rules, notification acknowledgements, offline/retry/conflict behavior, deployment isolation, and tested confirmation/error semantics. Unknown rules remain open rather than being filled with invented fields or endpoints.

C1 does not exercise or validate any of this contract. C2 sample workflows, C3 media/offline/install work, and C4 acceptance tests require their own milestone authorization. C5 cannot begin until the RoyalSTR backend contract is explicitly approved. No database, backend, synchronization, notification, or production integration work has been performed by this documentation task.

## December 5 actual OPS mapping, superseding historical missing-source notices

The approved manager schema remains a logical frontend direction, not permission to create matching tables. Actual main source at `e5bc5b0cd7910464caae1c4c768f5e974ac2aa62` has now been inspected. See `docs/ops-source-maps/` for exact native fields, RPC signatures, latest migration definitions, ownership and limitations. Source provenance is not deployed parity.

The implemented manager read boundary reuses existing Supabase Auth/active `profiles.role=admin`/`is_admin()` and existing OPS tables/private storage. Practice uses its unchanged separate local services and never initializes the live client. Live access is explicitly entered at `/clean/ops`; a local manager toggle, cached role or publishable key never authorizes records. No signup, reset, auto test login, service-role client or auth redirect modification is introduced.

Native `check_in` and `finish_clean` signatures and guards are mapped in the cleaner source map, but RoyalClean does not invoke them in this read-only milestone. Existing `finish_clean` couples checkout/submission and can overwrite a correction's previous submission timestamp. Native verification/manual/test states remain distinguishable. Existing `admin_offer_job` is not idempotent or revision-checked; current direct manual save plus offer is not atomic. The frontend does not invent safe write acknowledgements or a retry contract.

Native corrections permit in-place child edits and current storage permissions do not guarantee universally immutable original evidence. No full note-bearing, revision-bound QC/submission history exists. RoyalClean live review controls therefore remain disabled; the existing practice immutable originals and exact retry are preserved. Any proposed strengthening must target the existing jobs/actions/audit/media permissions, not duplicate production tables, and requires specific approval before application.

Private job/receipt/reference files are read under the existing caller's permissions and displayed as **OPS stored media**; references are current configuration and may change. They are not represented as byte-exact camera originals or frozen submission references. Private URLs expire and business/media data are not persisted into a public cache.

Reservations remain owned by existing `hospitable-sync`, paired by external source/ID plus property. The existing caller `my_journal` can expose scoped RoyalSTR/KDABRA events; local KDABRA chat and separate `rs_*` property records are not falsely merged into global cleaning history. Notification rows confirm recording only. Recorded fees/paid flags are not money transfers; unknown purchase quantities/counts/currency and historical wages are not fabricated.

## December 5 existing KDABRA Analyzer integration preparation

The user authorizes a sixth active-job application tile and integration requirements only. Reuse the existing Claude Code RoyalSTR Analyzer at royalstr.ca; Claude must supply its exact route and actual integration contract. The UI has no Analyzer endpoint, launch handler, upload, report submission or AI backend and remains disabled. No new provider, database, auth system, API key or environment variable is selected.

`docs/KDABRA_ANALYZER_INTEGRATION_REQUIREMENTS.md` is the handoff for secure authenticated cleaner, authoritative active job and associated property context, server and UI authorization, private report/media linkage, safe return with unfinished work preserved, and complete Practice Mode isolation. These are future integration requirements, not invented existing signatures or a claim that backend enforcement is implemented. Do not enable production launch until the existing Analyzer owner supplies and verifies those contracts.

## December 5 authoritative Analyzer V2 and approved local simulation

The later shared-API approval supersedes the prior redirect/route assumptions. Claude's supplied authoritative contract is preserved byte exactly in `docs/TENOUTTATEN_ANALYZER_INTEGRATION_CONTRACT_V2.md`; `docs/ANALYZER_V2_RECONCILIATION.md` records coverage and the questions that must be answered before live wiring. The intended production door is the proposed `cleaner-analyzer` Edge Function using the existing cleaner's Supabase bearer session plus publishable key. Its implementation is Claude's work, not delivered or invoked by this milestone. TenOuttaTen currently signs cleaners in with `signInWithPassword` and persists/refreshes that existing session, not personal sign in links. No second auth system, private provider key or service-role browser key is introduced.

Current cleaning-room reads use OPS `job_sections`; V2 Analyzer context instead proposes linked RoyalSTR Home `rs_rooms` plus a typed room label. These identifiers must not be interchanged or matched by guessed names. Current Report Issue commits local practice records, not native `report_issue`; V2 section 9.4 is a future integration assumption, not an existing call. The local Analyzer duplicate list is simulated and is not represented as synchronized with production or the existing practice Report Issue records.

The new `/clean/analyzer-preview` is a separately labeled local demo, with a device-only API/store, fictional UUIDs, sample analysis, drafts/original local media, error scenarios and explicitly simulated submission receipts. The production tile remains natively disabled. No production endpoint, upload, engine call, database migration, feature switch, notification or deployment is performed. Local response envelopes, limits field names and video-frame structure not defined exactly by V2 are provisional assumptions documented for Claude, not invented final production schemas. No new environment variable is required; existing Railway/Render/Vercel static hosting remains unchanged.
