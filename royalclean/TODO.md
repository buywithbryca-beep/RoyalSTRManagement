# RoyalClean implementation roadmap

## December 6 compact profile navigation

* [ ] Redesign the long Cleaner sign in, manager dashboard, live OPS, practice management and Analyzer entry buttons as compact responsive navigation cards using the existing White and Electric Cobalt identity. Replace the sparkle/star symbol with recognizable Phosphor icons. Preserve all destinations, existing navigation guards, cleaning progress, original media, independent Practice and production-disabled Analyzer; do not change backend, authentication, storage or unrelated pages. Keep this visual update in Preview and sync its portable source to the authorized isolated GitHub branch/folder.

## December 5 practice finish clarification

* [x] Let the user finish a practice clean without RoyalSTR OPS mapping. Make the local finish action and required remaining tasks/final checks clear; do not show production unavailability as a practice blocker. Preserve original-photo validation, saved notes/progress/timestamps, exact-candidate retry and immutable summary. Verify an isolated incomplete/ready/confirmed practice finish and local summary, without accessing or changing the user’s current clean or claiming production readiness/notification.

## December 5 Seton Social sample and RoyalClean logo update

* [x] Change the sample property name from The Willow Loft to Seton Social and its address to 12345 45 St SE, Calgary. Replace the sample picture with the supplied kitchen image and map all eight supplied photos to appropriate sample references, preserving virtual staging labels and keeping reference photos separate from actual cleaner evidence. Use the supplied RoyalClean branding in the app headers and supplied square icon for install icons, preserving the existing layout and routes. Preserve stable job/room/checklist/storage identities and existing progress; no live OPS records, unrelated landing pages or publication changes.

## December 5 manager implementation outcomes

The user now requests implementation, not only the requirements drafts. MANAGER_IMPLEMENTATION_REQUEST.md preserves the exact request. Keep the cleaner design/workflow. The local implementation and production integration outcomes remain distinct.

* [ ] Home Dashboard: today's scheduled cleans, cleaners who arrived or are late, active sessions/live timers/current progress, upcoming guest arrivals, awaiting review, inventory shortages, maintenance reports, purchase receipts and immediate attendance/completion notifications. Display actual source/delivery/verification and unknown states; no simulated production notification.
* [ ] Calendar: existing Hospitable reservation schedules, assign/reassign through existing RoyalSTR actions, scheduled/active/completed views, manual assignments, reservation changes/cancellations. Consume the existing engine, not another sync. Isolated practice scheduling must remain clearly separate.
* [ ] Cleaners: authorized active/inactive roster, individual profiles/history, clock in/out, total working duration, completed reports and recorded cleaning fees/payment status only when supported by the existing backend. Do not infer paid/approved amounts.
* [ ] Homes: existing RoyalSTR properties/hero photos, room configuration/reference photos, property checklists/inventory/Before You Leave instructions. Reuse existing administration rather than build competing property records/editors.
* [ ] Quality Control: actual vs reference photos, checklists/notes/inventory/issues, Approve/Request corrections, preserved originals and clear attendance/submission/QC/readiness distinctions. No in-place evidence rewriting or pretend correction cycle.
* [ ] Reports: cleaner/property/date filters, completed printable reports, hours/recorded cleaning costs, shortages, damage/maintenance history, purchase receipts and Google Sheets reporting only when configured. No new Google integration/provider without approved existing configuration.
* [ ] Finish manager implementation on desktop/mobile in the existing baby blue identity, preserve unrelated pages, and demonstrate the complete reservation → assignment → arrival → cleaner workflow → clock out → review → shared history against mapped OPS actions. Continue interface work while resolving actual mapping; automated backups remain deferred. Local demonstration is not a live end-to-end demonstration.

### Delivered local manager implementation

* [x] Implement Home, Calendar, Cleaners, Homes, Quality Control and Reports at `/clean/manager` with separate responsive baby blue manager navigation, unchanged cleaner design/workflow and persistent device-practice/source disclosure. Home reads actual saved attendance observations/timers/progress/shortages/issues/receipts; Calendar implements bounded durable manual appointments, assignment/reassignment/reschedule/confirmed cancellation with stable request IDs and serialized stale-record protections. Homes reuses configuration/photo controls, Cleaners retains actual attributable history, QC preserves original evidence and explicit review states/recovery, and Reports filters/prints/exports actual local records without inventing fees/readiness/Sheets availability.

The seven full operational outcomes above remain open because their existing OPS/Hospitable/auth/notification/shared-history requirements are not connected. Only the original Willow/Maya practice clean is linked to cleaner screens; other local calendar appointments are schedule-only. Actual verification and source delivery evidence are recorded in `DEVELOPMENT_STATUS.md` and `qa/README.md`, not a claim of complete live workflow acceptance. The actual OPS source/standards/public key/test identities remain requested; no competing backend or migration is introduced.

## December 5 review outcomes

* [x] Make the process used here into a reusable skill with skill-creator, including portable source delivery, existing backend reuse, honest persistence and failure recovery, and evidence-led QA. Validated portable-mobile-ops-workflow and tested its deterministic read-only manifest/tree scripts; full skill source is included in the repository.
* [x] Review the deployment instructions for Railway, Render and Vercel and prepare configuration for the existing live OPS integration. Do not publish, migrate data, invoke hospitable-sync or invent unavailable backend contracts. Corrected host/Docker build/cache inputs and added tested offline fail-closed preflight; actual OPS adapter remains unconnected pending source/key/identity inputs.
* [x] Examine the QA test results and device limitation details in the README to verify the 168 service tests and journey checks. Distinguish fresh runs from inspected historical records and physical phone/production requirements. Fresh 168/129/40 passes and 18 screenshots; historical 41/7 records only inspected. See qa/QA_REVIEW_2026-12-05.md and dated machine-readable evidence.

## Current authorization

December 4, 2026 latest: Finish C2, C3 and C4 in sequence and continue independently within scope. Read LATEST_REQUIREMENTS.md for the exact request. Keep future infrastructure items deferred; do not turn backend inspection into another project. RoyalClean replaces Clocked N Loaded and must ultimately reuse RoyalSTR OPS for RoyalSTR/RoyalClean/KDABRA. Existing landing pages and GitHub main stay unchanged. Continue local build and read only integration preparation; actual production endpoint/schema access must be verified, not invented. Latest baby blue accents supersede historical colors without layout redesign. Automatic publication stays off.

## Current completion outcomes

* [ ] Complete the cleaner experience: assigned cleaning jobs only, large obvious check in, verified clock in and immediate management notification, persistent working timer, room checklists, reference photographs, actual cleaning photographs, property specific inventory counts, damage/maintenance reports, purchases/receipts, property specific Before You Leave, clock out, summary and management QC/approval. Always show the next action. Local practice confirmation is not production verification.
* [ ] Inspect and reuse RoyalSTR's existing Hospitable integration: reservation to turnover job, manager assignment, assignment delivery, check in/notification, cleaning, check out/review and readiness records shared with RoyalSTR and KDABRA. Correctly handle reservation changes/cancellations, duplicate jobs and rescheduling through the authoritative existing workflow, not a second sync engine.
* [ ] Follow existing PROJECT_STANDARDS.md and map authentication, properties, assignments, Hospitable, inventory, maintenance and other relevant backend capabilities. No duplicate property tables, competing production database or unnecessary administration system.
* [x] Complete C2 interactive isolated cleaning workflow with room checklists/photos, counts, issue reports, purchases, final checks, clock out and final summary. Keep optional dictation/video honest if unsupported.
* [ ] Complete C3 cleaner/management draft media controls, durable local recovery, actual photo thumbnails/full screen/captions/replace/confirmed deletion/retry, branded scoped installable PWA and dismissible installation help. Restricted production management controls depend on existing role enforcement.
* [ ] Complete C4 entire journey on 375/390/430px, app close/reopen, refresh mid clean, accidental navigation, camera permission failures, interrupted uploads, temporary internet loss, duplicate check in/submission, missing mandatory photos, incorrect counts, unfinished rooms, urgent maintenance, incomplete clock out and recovery. Never silently lose photos, notes, timestamps or checklist progress. Report actual tests vs real phone/production limitations.

### Current local evidence and remaining scope

C2 isolated journey is complete: 168 strict service tests and 129 assembled browser checks at 375/390/430px; 18 current screenshots in `qa/journey-screenshots/`. C3 original device media, local management photo demonstration and scoped branded PWA are implemented and the isolated module suite was rechecked at 41 passes. Focused recovery also passes four cases / 40 assertions, and final hero guard passes seven checks. C4 supported headless local acceptance passes; real camera/phone permissions, installation/OS interruption and production upload/submission/authorization remain open. See `qa/README.md` for exact commands and honest test boundaries. These local outcomes do not mark the broader notification/shared-backend requirements complete.

The seven relevant count forms are implemented; source-free editing of the inventory catalog, rooms and property definitions is still pending existing OPS configuration mapping. The local manager photo/QC toggle is deliberately unauthenticated and must not substitute for restricted production roles. Confirmed originals/drafts use durable device stores, but there is no remote upload queue, and a failed file that cannot enter IndexedDB remains a visibly warned memory draft. Optional video/application dictation are not implemented.

## C1 completed baseline

The original clauses below are retained verbatim as historical C1 acceptance criteria. The latest authorization supersedes the C1 development stop, not production boundaries.

- [x] Establish independent full-source GitHub synchronization before application development. Keep backend services disabled, document every used environment variable in `.env.example`, and provide exact independent hosting instructions and suspension dependency disclosure in `DEPLOYMENT.md`.
- [x] Implement a mobile-first Today screen with a friendly personal greeting, large live clock, today's assigned fictional cleaning job, large illustrative property photograph, property name/address, guest checkout, next check-in when known, cleaning time and large Clock In design control. Clearly identify Practice Mode. Show upcoming assigned jobs beneath; no operational statistics or dashboard charts.
- [x] Provide a clearly labeled active-job design preview with compact property hero, sample elapsed time, Continue Cleaning and visual progress. Show consistent large icon tiles for Rooms, Inventory, Report Issue, Purchases and Before You Leave. No actual clock recording, notification, upload or successful submission claims. Those actions are C2 or later.
- [x] Provide four simple bottom navigation destinations: Today | Jobs | Earnings | Profile, with active states, large thumb-friendly buttons, professional consistent icons, generous spacing, rounded cards and mobile safe-area handling.
- [x] Use exactly Frost #EBF1EE, Sage #B4BFB3, Slate #778280, Graphite #3D4640 and White #FFFFFF. Use the already inspected PremiumStays guest guide's photo-led presentation and icon navigation. No gold, baby blue, beige UI, decorative gradients or emojis. Create reusable vector RoyalClean brand mark: Graphite background, Frost house outline and Sage checkmark.
- [x] Use an isolated fictional data-service layer; never connect to live cleaning records. Document every eventual backend action without inventing existing database fields or API signatures. Save CLEANER_APP_SPEC.md, DESIGN_RULES.md, BACKEND_CONTRACT.md, DEVELOPMENT_STATUS.md and CHANGELOG.md.
- [x] Present working C1 design with screenshots at 375px, 390px and 430px. Report only checks actually performed. Commit and push milestone and verify full remote commit SHA. Stop for C1 design approval; do not build C2 operational flows, C3 media/offline/PWA, C4 entire-workflow tests or C5 production integration.

Evidence: TypeScript/build, 62 checks in `qa/c1-results.json`, nine in `qa/server-results.json`, 13 screenshots in `qa/screenshots/`. Foundation synchronized at `a88c473f9a8c8c9258c291b638c279128c5d5337`; 51 file C1 source verified at `fcfbe0ef6acace827106f41ec1fced030086ddb9`, final branch tip `0d01440c9c9aebb0579d571383a4e144176a22ae`. C1 Manus checkpoint `2b39c183cc514d56f564268f97df703eb180490b` was successfully deployed.

## Completed: C2 practice Clock In

* [x] Replace the nonoperational Clock In control with an explicitly local practice action for the fictional assigned job. Record actual device timestamp in a dedicated practice session store, show real local success or failure, prevent duplicate starts, display ticking elapsed time and Continue Cleaning, and preserve the session across refresh within the same tab. Never imply an authoritative production attendance event.
* [x] Offer device location only through a separate explicit optional action and browser permission. Handle denied, unavailable, timeout and skipped states honestly. Never continuously track; store no production location record and send no notification. Real device/location backend verification remains pending.
* [x] Keep sample layout exploration separate from a real local practice timer. Show no completed room progress merely because Clock In was pressed. Allow resetting only the practice clock with confirmation; do not label reset as Clock Out or completed work.
* [x] Add isolated service tests and focused browser checks where available, review the implementation and record actual results. Do not claim a full C2 workflow, C3 offline/PWA support or production testing. Evidence: 30 service tests, 41 focused browser checks and six screenshots; TypeScript/build and read only review passed.
* [x] Remove hyphens and dash punctuation from visible UI wording while preserving technical URLs, identifiers and class names.

## Completed: C2 practice rooms

* [x] Display the fictional assigned property's eight rooms as large clickable squares with actual local Not Started, In Progress or Done states. Each room has a simple name, read only configured reference photos when available, a short configured checklist, optional typed notes and Done. No technical property inspection fields. The Living Room can reuse its existing licensed illustrative reference; other rooms must honestly say when no reference is configured, not show an unrelated image.
* [x] Save checklist edits and notes honestly in a dedicated tab scoped practice store with verified writes, timestamps, validation and explicit errors. Preserve edits across app navigation and refresh in this tab. If a save fails, keep the unsaved edit visible and block silent navigation loss; allow retry or explicit discard. Do not claim durable offline recovery, upload or backend save. Request only fictional notes, not guest/access data.
* [x] Done validates the configured short checklist, saves the room and returns to the room squares only after verified success. Revisit and correct completed rooms; unchecking a completed requirement returns the room to In Progress, while a saved note correction can retain Done. Derive job room progress from these actual local states, never from clocking in.
* [x] Require a running local practice clock for room edits, while allowing read only exploration without one. Clock reset must not delete room drafts. A separately confirmed room reset may recover only this job's practice room data without touching the clock or any production record.
* [x] Camera capture, multiple evidence photos, library upload, video and dictation remain explicitly deferred to C3/provider approval. Reference photos remain read only to cleaners. Management editing of rooms and reference photos remains a separate roadmap task. No misleading successful upload or completed production QC claim.

Evidence: 69 room service tests and 30 clock service tests passed together; 58 focused room browser checks, seven room screenshots and the 41 clock browser checks passed. TypeScript/build passed. Read only review identified one failed verification/discard edge, fixed with explicit verified affected room restoration shared by discard and navigation, with extra service/browser regressions. Native beforeunload is present; forced termination and real phone persistence remain unverified C4 work.

## Remaining outcome details

* [ ] C2 inventory: use coffee pods, toilet paper, paper towels, dishwasher tablets, laundry detergent, toiletries and garbage bags as editable initial examples, not a fixed catalog. Expected/actual quantities, units, photos, notes and low stock flags must be property relevant.
* [ ] Restricted configuration: add and edit inventory catalog items, rooms and properties/houses without source edits. Prototype with isolated local records first; later map to existing RoyalSTR capabilities, enforce management permissions and avoid a competing production administration system. Include property hero and room reference photo controls in C3.
* [x] C2 issues, purchases/receipts, property relevant Before You Leave, Clock Out, summary and recoverable submission using isolated practice records. Never confuse recorded purchases with payment/reimbursement approval.
* [ ] C3 media management, durable offline draft/upload queue and recovery, scoped PWA/icons and installation instructions.
* [ ] C4 full workflow acceptance and real phone camera/library/permission/interruption tests at 375px, 390px and 430px.

## Outstanding backup and production gates

* [ ] Configure and verify RoyalSTR Supabase database backups, restoration procedure, storage/media backup coverage and required configuration/secrets recovery. Decide schedules, ownership, retention and recovery objectives later with the user. GitHub source backup is not a live database/media backup.
* [ ] Inventory existing landing page dependencies through read only schema/code inspection before any live connection. Shared property/name/photo changes can affect the landing page even if its code is unchanged; document ownership and isolate writes.
* [ ] Approve actual existing backend schema/API mapping, authentication, worker/management authorization, row level policies, storage access, audit/retention rules and notification acknowledgement semantics. No invented migration or schema contract.
* [ ] Maintain the pending migration register in `RELEASE_GATES.md`. No production migration has been authored or applied. If a real gap requires a change, list exact affected objects/landing page consumers, purpose and the simplest safe reversal/precaution before seeking approval.
* [ ] Reconcile required environment variables and secrets, approved host/root/branch, route/domain isolation and deployment checks. Automatic publication must remain off during this local development phase. Do not publish without user release approval. For a specific production change requiring a safety precaution, identify that exact change and the simplest proportionate solution; do not restart broad infrastructure work.
* [ ] Keep full source synchronized to the authorized isolated GitHub branch and verify all file hashes at each completed milestone. This is source control, not production database backup configuration. Do not change GitHub main. Managed development checkpoints must not trigger publication.

## December 5 actual OPS mapping continuation

The logical manager design is approved subject to actual OPS mapping. The user supplied `buywithbryca-beep/royalstr-ops`; main source is pinned at `e5bc5b0cd7910464caae1c4c768f5e974ac2aa62`, separately inspected without changing it. Existing OPS URL and publishable key are configured through protected inputs. Source and key are no longer missing. `PROJECT_STANDARDS.md` was not present in the supplied repository; repository notes were read and the latest user scope continues to control this independent frontend.

* [x] Implement explicit existing-account manager entry and native read adapter for the six existing sections, preserving practice isolation, attendance/offer/QC/readiness/payment semantics, stored evidence, reservations and caller journal. Correct assembled auth lifetime/recovery, additional evidence, private Blob/no-store configuration, incomplete-departure notes and final-instruction mapping. Intercepted fixture and StrictMode checks pass; this is implemented source, not verified live business access.
* [x] Verify actual read only manager access using the existing active administrator sign in, without business writes. The six native views, selected table/count contracts, current configuration/private references, one report's stored evidence/viewer/print gate and session reload worked. This is selected admin read verification, not full schema/policy parity. A second historical media read fails explicitly and remains outstanding; no failed read became successful empty data. See `qa/ops-integration/live-read-verification.md`.
* [ ] Resolve the observed associated stored file read failure on one historical test report through read only diagnosis. Retry retained the failure and printing stays blocked. Do not replace/delete media or modify records to force acceptance. Actual receipt binary reads remain unverified because none appeared in inspected submitted jobs.
* [ ] Complete the authorized live cleaner and manager turnover demonstration after obtaining actual permitted test identities/job and resolving native assignment retry/concurrency and immutable correction-history gaps. No source-only or mocked result counts as deployed acceptance. No production writes, migration or sync invocation was performed during source inspection.

## December 5 supplied TenOuttaTen visual reference

* [x] Save the supplied TENOUTTATEN_DESIGN_RULES.md byte exactly and reconcile its latest approved White/Electric Cobalt direction with DESIGN_RULES.md. Inspect current font imports: DM Sans remains the current implementation, not a claimed Google Sans Flex/Geist match.
* [x] Apply the supplied visual rules to existing screens after verifying requested font assets/imports/licensing; document unavailable-font fallback and seek approval if needed. Preserve behavior/layout/backend/four cleaner tabs, verify AA contrast and 375/390/430px before/after and affected capture/submission regressions. Parent logo/tagline and new Cleaning artwork remain subject to approval; keep existing icon/name/domain/PWA scope until applicable changes are approved. No new modules, tenants, DNS or deployment are included in the read milestone.

Visual outcome: exact locally bundled Google Sans Flex/Geist Serif/Geist Mono verified and implemented with complete licenses; no fallback needed. Final before screenshots use a clean build of the prior checkpoint at the actual routes. Final after checks pass 310 synthetic visual assertions at 375/390/430/1440px with 3,395 sampled rendered text nodes, decoded fonts and no overflow/runtime/provider errors. The unchanged capture/recovery/local-finish journey passes 129 checks/18 screenshots; actual-service-worker fonts decode after offline profile reopen. See `qa/electric-cobalt/`. This does not complete physical phone installation/capture, live cleaner writes or the full reservation-to-shared-history outcomes above. Historical DM Sans statements describe the preceding read milestone only.

December 5, 12:57 UTC: The user explicitly requests implementation of Electric Cobalt design standards. Apply the White first palette, centralized tokens, accessible Cobalt actions/navigation and existing Phosphor module icons now. Verify exact font assets and licenses in parallel; do not silently substitute an unavailable requested font. This is a visual update only: preserve existing behavior, app icon/name, authentication, backend, routes and domain; automatic publication remains off.

December 5 official-domain instruction: tenouttaten.ca is now live and is the official broader TenOuttaTen property services brand domain. Cleaning is the first application module, not the entire brand. Continue development on the existing Manus application URL. Do not change DNS or migrate the application; final production routing will be determined after the cleaning workflow and manager dashboard are fully functional and connected to RoyalSTR OPS. This adds no new development scope.

* [ ] Final parent logo/tagline and proposed new Cleaning artwork approval, real iOS/Android installation verification and later approved production routing. Keep existing supplied RoyalClean icon/name/identity, PWA start URL/scope and development domain until those applicable decisions; no DNS or application migration is part of this visual milestone.

## December 5 visible-name correction

The user reports “it still says royalclean on my side.” This supersedes the previous visible-name-preserve assumption, not the no-DNS/migration/backend boundaries.

* [x] Replace the visible RoyalClean wordmark with TenOuttaTen parent name and Clean module label, and update cleaner/manager/About/print/browser/home-screen display names to TenOuttaTen Clean. Keep the supplied icon and technical application identity, storage/event/auth keys, `/clean/` routes/PWA ID/start URL/scope, existing development domain and backend behavior unchanged. No new parent artwork/tagline or domain migration. Verify the longer name at 375/390/430px and affected metadata; distinguish development Preview from the separately published version.

Evidence: 145 naming/metadata checks at 375/390/430/1440px, zero runtime/unexpected-provider errors, 168/122/80/eight unit passes and TypeScript/build. Non-name manifest identity/icon/routing fields and original artwork are unchanged. `qa/brand-name/` records the final naming-only evidence; earlier complete journeys and physical-phone/live-turnover limits remain separate.

## December 5 mandatory cleaner check-in and location

Latest requirements in `CLEANER_CHECK_IN_REQUIREMENTS.md` supersede historical optional location/menu-led entry only.

* [ ] Dedicated cleaner entry immediately after authentication: assigned property/photo/window, large clock, permission status and Hold to Check In; active session resumes, missing assignment cannot check in. White/Cobalt/Ice Blue, Geist Mono, Phosphor, native mobile/large touch targets/minimal text. Preserve current cleaning workflow and manager separation.
* [ ] Mandatory disclosure/Enable Location, denied/restricted/revoked/unavailable fail closed, simple instructions/Contact Management; no continuously tracked location or false verified state. Separate authorized audited management exception preserves actual hours, not an unaudited bypass.
* [ ] Continuous one-second hold for arrival and departure, animated progress/haptics/cancel-on-release/loading/accessibility confirmation/duplicate prevention. Obtain fresh high-accuracy coordinates only in explicit actions; validate assignment/start window/accuracy/geofence against existing configured property coordinates on backend, save authoritative server timestamp/consent/private event metadata, start timer/unlock only after saved attendance.
* [ ] Real recorded map with distinct property/cleaner markers, fence/accuracy/distance/status/time, visible to relevant cleaner and authorized management. No fabricated coordinates or centered pin pretending to be GPS. Reuse mapped existing technology; ask before selecting a new provider.
* [ ] Immediate actual management notification with job/map link; distinguish created/delivered/acknowledged, never false Management notified. Accurate server-based timer survives refresh/reopen/PWA; no repeated location prompts in workflow. Departure saved separately with fresh verification, retry/audited exceptions without lost hours.
* [ ] Private cleaner/manager-only coordinates, no public/owner/analytics leaks; appropriate existing retention/deletion, no tamper-proof claims. Test granted/denied/revoked/outside/poor/stale/no-job/unauthorized/short-full-hold/duplicate/map/notification/persistence/offline/clock-out; separate real phone from simulated. Reuse RoyalSTR OPS attendance/auth/properties without a parallel database or unrelated scope.

* [x] Deliver the frontend/read portion: focused practice entry and active-session resume, one-second hold/accessibility and mandatory fresh arrival/departure capture, fail-closed permission recovery, original-work/exact-finish retry preservation, active-cleaner native assigned-job read entry, and private recorded maps for cleaner/manager. This covers frontend/read behavior only, not the open native server/notification/exception/timer/retention or physical-phone clauses above. Native check-in/Continue remain disabled rather than falsely verified. Exact evidence is indexed in `qa/time-clock/README.md`.

## December 5 matching room icons

* [x] Replace the repeated house icon on room tiles with recognizable room-specific Phosphor duotone icons. Keep room names, size/color/layout, completion indicators, navigation, saved work and existing backend unchanged. Apply consistently to actual practice room tiles and the illustrative room preview.

## December 5 additional reference pictures

* [x] Add both user supplied linencloset.jpeg and laundry.jpeg as read only Laundry setup references for the existing Seton Social sample. Retain the other eight references, exact original image bytes, room/checklist identities and saved cleaning progress. Include the new public sample assets in the existing offline allowlist. Reference pictures must not count as cleaner evidence or introduce inventory/checklist requirements. No live OPS property/configuration change or publication is included.

## December 5 KDABRA Analyzer application tile

* [x] Add KDABRA Analyzer as the sixth active-job application tile with subtitle Scan & assess concerns. Convert Before You Leave to a standard tile. All six use the same two-column grid in exact order: Rooms | Inventory, Report Issue | Purchases, Before You Leave | KDABRA Analyzer. Preserve TenOuttaTen Electric Cobalt, consistent icons/typography/spacing, existing navigation and saved work.
* [x] Prepare integration requirements for the existing Claude Code RoyalSTR Analyzer at royalstr.ca; exact route/contract remains to be supplied by Claude. No competing Analyzer, AI backend or unrestricted production connection. Keep Analyzer disabled now. Document secure authenticated cleaner/active job/property handoff, backend and UI authorization, direct safe return with checklist/photos/unfinished work preserved, and strict Practice Mode isolation with no production reports. Backend enforcement must be implemented and verified before future enablement, not claimed delivered by this tile.
* [ ] After Claude supplies the actual existing Analyzer contract, implement and verify the approved integration and server-side active-job enforcement before enabling launch. This future connection is not part of the current tile-and-requirements delivery.

## December 5 Analyzer V2 shared API and local simulation

Latest instruction: implement the cleaner-facing Analyzer against the supplied authoritative V2 contract using a local simulated API only. Shared API and an internal Electric Cobalt screen supersede redirect-to-royalstr.ca assumptions. Production remains disabled until Claude's backend implementation, integration tests and the user's separate approval. No private AI provider or service-role key is needed or requested.

* [x] Reconcile the supplied V2 contract against the original integration requirements. Confirm actual existing Supabase email/password/session authentication, current cleaning-room source and current Report Issue integration; identify exact discrepancies and questions for Claude before any live connection.
* [x] Deliver an isolated local simulated API and cleaner interface: open demo → confirm automatically selected locked home → choose linked-home room or typed label → capture/select original photo, video, voice or typed notes → analyze → review/correct the assessment → choose existing open issue or new problem → submit → show a durable explicitly simulated receipt → return internally to cleaning. Preserve Electric Cobalt, existing six tiles and saved cleaning data; keep the production Analyzer tile disabled and provide a separate clearly labeled local-demo entry.
* [x] Preserve Analyzer drafts and original local media through ordinary refresh/reopen; protect unsaved changes, pending media and busy operations; retain exact request IDs and pending candidates for retry/status reconciliation, handle duplicate submissions, all specified error codes and engine failure/manual review honestly. Simulated engine output must be labeled sample, not real AI. No auth client, network, live uploads, production rows/notifications or competing AI backend in the local simulator.
* [x] Verify the simulated workflow, receipt/idempotency/recovery/authorization/error boundaries, typecheck/build and existing regression suites. Record exact evidence and physical-phone/live/backend limitations. Update permanent documentation and synchronize the complete source to the authorized isolated GitHub folder without changing protected main or publishing.
* [ ] Future live integration only after Claude resolves contract questions and supplies the implemented approved backend, allowed origins and authorized test environment; verify deployed enforcement, private field filtering, practice isolation, storage policies, duplicate protection and management Analyzer regression before requesting enablement approval. No live integration is delivered by this local milestone.

## Historical December 5 Analyzer V2.1 actual sandbox integration

Actual 25 smoke, 26 HTTP, 539 offline and 48 passing remote browser checks are preserved; its original browser Practice selector timeout and separate 7-pass production-Practice result remain truthful. Current wire/full-screen delivery is superseded by V2.3 below.

* [x] Run Claude's unchanged 25 sandbox smoke checks against the supplied real gateway and SQL rules on throwaway local Postgres; preserve receipts and distinguish sandbox auth/storage/fixed AI from production.
* [x] Adapt the existing Analyzer preview to the actual V2.1 API without rebuilding/redesigning the interface: 50 MB video, JPEG conversion, original media preservation, exact envelopes/frames/current-analysis rules, review/corrections/submission and real sandbox receipts. Keep production disabled and no live fallback or private-key request.
* [x] Verify actual browser/mobile viewport workflow, request/status recovery and duplicate prevention, correct home/room attachment and cleaning progress through navigation. Preserve failed originals/notes/pending candidates and stable request IDs. Keep fictional Practice Mode independent and fully functional, with no sandbox/production calls from its local adapter.
* **Superseded by the downloadable V2.3 handoff and received section 20 answers:** Provide Claude with ANALYZER_V2_RECONCILIATION.md and coordinate `job_sections` versus `rs_rooms` and the current local-only Report Issue path using the existing RoyalSTR backend. No extra database, authentication system, intelligence engine, feature or redesign.
* [x] Report actual sandbox results separately from simulated/offline checks; document only genuine blockers and physical-device/real-AI/deployed-service limits. Update portability/environment/deployment documentation and verify full isolated GitHub source without touching protected main or publishing.

## Historical Analyzer V2.2 replacement (superseded by V2.3)

- **Superseded by the actual V2.3 acceptance below:** Run Claude's unchanged replacement 34 smoke checks and preserve real gateway/SQL evidence separately from earlier V2.1 and simulated tests.
- **Superseded by the actual V2.3 acceptance below:** Adapt existing preview to authoritative job_sections/job_section_id and verified zero/one/multiple physical-room mapping, corrections and native issue filing; preserve layout and cleaning progress.
- **Superseded by the actual V2.3 acceptance below:** Verify native Report Issue/new-or-existing issue/photo calls through supplied sandbox, while keeping production mutations disabled and Practice Mode local.
- **Superseded by the actual V2.3 acceptance below:** Complete actual browser/mobile/media/conversion/recovery/duplicate/home-room checks with V2.2, retain independent Practice flow and clearly report real limitations.
- **Superseded by the actual V2.3 acceptance below:** Deliver downloadable ANALYZER_V2_RECONCILIATION.md with section19 coverage and only genuine uncovered items; update portable source/env/hosting docs and byte-verified isolated GitHub delivery.

## Latest Analyzer V2.3 implemented contract

- [x] Verify the genuinely updated 12-file archive and unchanged 34 smoke on a fresh isolated runtime; preserve V2.1 receipts and distinguish actual gateway/SQL from fixed auth/storage/AI.
- [x] Align shared simulator and actual transport with final section10.3: frame object map, issues response, guest_ready enum, section-first room selection, visual-only analysis, exact eligibility and authoritative status draft/media recovery. Preserve design and pending originals.
- [x] Test supplied native Report Issue/issue photo/cross-clean rejection, real HTTP/media/recovery/duplicates/home-section-room and browser/mobile flow with independent local Practice. Production writes stay disabled.
- [x] Update complete downloadable reconciliation against section 20, portability/env/hosting/status docs and byte-verified isolated GitHub source; report only real remaining blockers and exact live-test origin when ready.
