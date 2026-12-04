# RoyalClean — Changelog

## 2026-12-04 — C2 local practice rooms

* Added fictional property specific room configuration, eight clickable room squares, short checklists, optional typed notes, actual local statuses, Done and revisiting/correction. Notes have a 2000 character limit. The relevant licensed Living Room image is a read only reference with a larger viewer; missing references elsewhere are disclosed honestly.
* Added a separate injected room session storage service with validation, actual unverified timestamps, readback verified saves and scoped confirmed reset. The UI permits edits only with a practice clock. Clock reset retains rooms and room reset retains the clock. Job progress derives from actual local room state.
* Save failures retain visible unconfirmed edits with retry, explicit discard and navigation protection. Review identified that an unverified write could already exist; explicit discard now restores the last confirmed affected room with verified storage before navigating, without automatic rollback on ordinary save errors or changes to other rooms.
* Final verification: 69 room service tests plus 30 clock service tests passed together; 58 focused room browser checks, seven room screenshots, TypeScript/build and 41 clock browser regressions passed. The read only review finding was corrected and covered by new restore/discard regressions. Preserve prior C1 evidence as historical.
* No production connection, migration, notification, live record write, new API/provider/environment variable/runtime dependency or deployment. Automatic publication remains off. Camera/library evidence, upload, video, dictation and management editors remain deferred. Backup configuration and release requirements stay outstanding in `RELEASE_GATES.md`.

## 2026-12-04 — C2 first local practice clock slice

* Latest user authorization permits continued local development one task at a time while postponing backup configuration. Updated the roadmap, retained original C1 clauses, and created `RELEASE_GATES.md` for backup/restoration, pending schema mapping and deployment prerequisites. No migration needed, authored or applied for this slice.
* Disabled and verified automatic publication before local changes. No production publish, Supabase connection, live record change, new service provider or notification. Existing landing pages and GitHub main remain out of scope.
* Added a modular injected practice clock service with actual unverified device start time, strict fictional job/session/location validation, verified session storage saves/removals, idempotent duplicate starts and honest errors. Clock resumes across navigation and refresh in the same tab; it is not durable offline storage or attendance.
* Added explicit optional one time native device location permission and skip/denied/unavailable/timeout/pending/captured handling. Coordinates remain in tab scoped practice data and are not sent by the application. Added confirmed practice reset, not Clock Out or job submission. Browser session restoration can retain practice data after closing.
* Connected ticking elapsed time and Continue Cleaning only to a saved practice clock. Layout exploration creates no clock and pressing Clock In completes no rooms. Preserved responsive design, exact palette and bundled assets; removed visible hyphens/dashes including the displayed start date while retaining technical identifiers.
* TypeScript and production build passed. Thirty service tests and 41 final focused browser checks passed with six screenshots and no observed browser errors or external application requests in the normal context. Read only review found no confirmed defects. Browser location tests use fictional mocks, not actual device permission or location. C1 artifacts remain historical, not a current full workflow acceptance claim.
* Next single task: isolated room checklist/notes/Done and revisit workflow. Configurable inventory, rooms and properties remain on the roadmap. Production backups, dependency audit, existing backend mapping and release approval remain outstanding.

## 2026-12-04 — C1 implementation and design-review candidate

- Added mobile Today, live display clock, local property photography, guest timing card, non-operational Clock In dialog and upcoming fictional jobs.
- Added sample active-job layout, five icon-tile section routes, Rooms sample grid, Continue Cleaning design state, and Today/Jobs/Earnings/Profile navigation.
- Added local-only fixture service, exact five-color CSS, bundled DM Sans and Phosphor duotone icons, reusable SVG brand mark and photo provenance.
- Added pinned npm lockfile, strict TypeScript/Vite build, independent Node static server, Docker, `.env.example` and exact Netlify/Vercel/Render/Railway instructions.
- Passed TypeScript/build, 62 C1 browser smoke checks and nine real static-server HTTP checks; generated 13 screenshots. Fixed a confirmed primary-hover contrast issue. See `qa/README.md` for limitations.
- Corrected the missing Manus publish contract; successful configuration is not a live-deployment claim.
- Synchronized complete C1 source at `fcfbe0ef6acace827106f41ec1fced030086ddb9`; all 51 files verified byte-for-byte. This documentation-only follow-up records that evidence. Existing GitHub `main`, CasaConnect routes and production databases remain unchanged. User design acceptance is pending; C2–C5 remain deferred.

## 2026-12-04 — Standalone C1 documentation baseline

### Added

- `CLEANER_APP_SPEC.md`: full original supplied specification preserved verbatim after a short, separate latest-authorization precedence note.
- `DESIGN_RULES.md`: approved standalone mobile C1 visual/navigation rules; exact Frost, Sage, Slate, Graphite, and White palette; Phosphor duotone icons; friendly Today screen; explicitly non-operational Clock In and active-job preview; five section tiles; four bottom destinations; fictional, illustrative practice content.
- `BACKEND_CONTRACT.md`: **unapproved conceptual requirements only** for all eventual product actions, including sessions/permissions, attendance, room QC, media, restricted management photo controls, issues, inventory, purchases, final review, submissions, earnings, offline recovery, retention/audit, and notification acknowledgements. No actual field/table/API names invented.
- `DEVELOPMENT_STATUS.md`: honest separation of completed documentation from pending implementation, screenshots, acceptance, tests, GitHub verification, and production work.

### Scope clarified

- Latest authorization is an independent RoyalClean build in `/home/ubuntu/royalclean`, C1 only; existing CasaConnect is out of bounds.
- C1 navigation is a design preview, not an operational cleaning session. No actual timekeeping, geolocation, job mutation, notification, or production action is authorized.
- C2 operational workflows, C3 media/offline/PWA/install work, C4 full acceptance testing, and C5 approved production integration remain deferred.
- Use fictional local records and locally bundled illustrative stock imagery; no backend provider, remote calls, competing production database, Supabase changes, Hospitable synchronization, or Twilio calls.

### Not performed by this documentation task

No application-code changes, browser inspection, searching, implementation screenshots, application tests, real-phone checks, Git actions, GitHub sync/remote-SHA verification, deployment, or backend integration. Main-agent implementation and screenshot review remain pending and are not represented as complete by this entry.
