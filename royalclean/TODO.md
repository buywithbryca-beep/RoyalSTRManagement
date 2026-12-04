# RoyalClean implementation roadmap

## Current authorization

December 4, 2026: continue local development, UI improvements, functionality, code review and isolated testing one task at a time. Backup configuration is postponed, not cancelled. Do not connect production Supabase, apply production migrations, modify live data or publish changes dependent on an unverified backup. Existing landing pages and GitHub main remain untouched. Latest instructions supersede the earlier C1 only development gate; they do not approve production integration.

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

## Following tasks, one at a time

* [ ] C2 inventory: use coffee pods, toilet paper, paper towels, dishwasher tablets, laundry detergent, toiletries and garbage bags as editable initial examples, not a fixed catalog. Expected/actual quantities, units, photos, notes and low stock flags must be property relevant.
* [ ] Restricted configuration: add and edit inventory catalog items, rooms and properties/houses without source edits. Prototype with isolated local records first; later map to existing RoyalSTR capabilities, enforce management permissions and avoid a competing production administration system. Include property hero and room reference photo controls in C3.
* [ ] C2 issues, purchases/receipts, property relevant Before You Leave, Clock Out, summary and recoverable submission using isolated practice records. Never confuse recorded purchases with payment/reimbursement approval.
* [ ] C3 media management, durable offline draft/upload queue and recovery, scoped PWA/icons and installation instructions.
* [ ] C4 full workflow acceptance and real phone camera/library/permission/interruption tests at 375px, 390px and 430px.

## Outstanding backup and production gates

* [ ] Configure and verify RoyalSTR Supabase database backups, restoration procedure, storage/media backup coverage and required configuration/secrets recovery. Decide schedules, ownership, retention and recovery objectives later with the user. GitHub source backup is not a live database/media backup.
* [ ] Inventory existing landing page dependencies through read only schema/code inspection before any live connection. Shared property/name/photo changes can affect the landing page even if its code is unchanged; document ownership and isolate writes.
* [ ] Approve actual existing backend schema/API mapping, authentication, worker/management authorization, row level policies, storage access, audit/retention rules and notification acknowledgement semantics. No invented migration or schema contract.
* [ ] Maintain the pending migration register in `RELEASE_GATES.md`. No migration has been authored or applied for local Clock In; future proposed migrations must list purpose, affected objects, landing page dependencies, rollback, backup verification and approval.
* [ ] Reconcile required environment variables and secrets, approved host/root/branch, route/domain isolation and deployment checks. Automatic publication must remain off during this local development phase. Do not publish without verified applicable backups and user approval.
* [ ] Keep full source synchronized to the authorized isolated GitHub branch and verify all file hashes at each completed milestone. This is source control, not production database backup configuration. Do not change GitHub main. Managed development checkpoints must not trigger publication.
