# RoyalClean development status

**Milestone:** C2 first slice, isolated practice Clock In
**Updated:** December 4, 2026
**Project:** independent `/home/ubuntu/royalclean`

## Authorization and isolation

The latest user instruction authorizes local UI/functionality development, review and isolated tests one task at a time. It supersedes the earlier C1 only gate. Backup configuration remains postponed and tracked in `RELEASE_GATES.md`; production integration remains unapproved. Existing CasaConnect, PremiumStays and RoyalSTR pages, routes, databases and GitHub main are untouched. Automatic publication is disabled and verified. No publish was submitted for this work.

## Current local implementation

The first C2 slice replaces the design only Clock In control with an explicitly local practice clock for the fictional assigned Willow Loft job. The service uses the isolated `royalclean.practice.clock.v1` browser session storage key, accepts only the configured fictional assignment, records actual unverified device time, validates restored data and verifies writes before reporting success. Repeated starts preserve the original timestamp; a conflicting active assignment or blocked/corrupt storage returns an honest error.

Elapsed time is derived from the original local timestamp and updates each second. Continue Cleaning appears only for a real saved practice clock, not merely from exploring the design. Navigation and refresh in the same tab resume the clock. Confirmed reset clears this practice clock only and is explicitly not Clock Out or a completed/submitted job. Room progress is not awarded by Clock In; room screens remain clearly illustrative.

Device location is optional in practice, requested only after an explicit button press and browser permission. Denied, unavailable, timeout, pending and skipped states are handled. If the user chooses it, a single reported coordinate/accuracy observation is kept in this tab’s session data; the application does not transmit it. There is no background or continuous location tracking, geofencing, map provider or management notification. Browser/OS location permission and persistence policies still apply; resetting app data does not revoke browser permission. Real phone testing and authoritative production location/time policy are pending.

Visible UI hyphens/dashes were removed without changing technical paths, class names, dependencies or identifiers. The existing exact palette, locally bundled photography/fonts/icons and responsive design are retained. No new runtime dependency, provider, secret or environment variable is needed.

## Verification for this slice

The focused local service suite passed 30 tests, including an independent review rerun. TypeScript and production build passed. The final focused C2 browser suite passed 41 checks and produced six screenshots; the recorded results include the visible start date punctuation assertion in `qa/c2-clock-results.json`. A read only code review found no confirmed functionality defects. Geolocation browser tests use explicit fictional test coordinates and error adapters, never the user's actual location. The full C2 workflow and C3 offline/media behavior are not being claimed.

## Historical C1 evidence

C1 provided Today greeting/live display clock, illustrative property/job cards, design only Clock In, sample active layout, five section destinations, sample Rooms and Today/Jobs/Earnings/Profile navigation. The original design was checked with 62 browser smoke assertions and nine static server HTTP checks; 13 screenshots remain in `qa/screenshots/`. Those artifacts describe C1, not a fresh C2 acceptance pass. Some C1 assertions about nonoperational Clock In and zero session storage are intentionally obsolete; use the focused C2 suite for current clock behavior.

Complete C1 source was verified byte for byte at `fcfbe0ef6acace827106f41ec1fced030086ddb9`, final C1 source branch tip `0d01440c9c9aebb0579d571383a4e144176a22ae`. GitHub source is isolated to `royalclean-c1` and `royalclean/` in `buywithbryca-beep/RoyalSTRManagement`. Existing GitHub main remains `6beadd3f4bd77948292e663a97f6853377e163f6`. Manus C1 checkpoint `2b39c183cc514d56f564268f97df703eb180490b` was successfully deployed. Current source synchronization is separate from postponed Supabase backup configuration; the handoff records the C2 source commit and full file hash verification rather than relabeling a C1 commit. This local C2 slice is not published.

## Deferred and next task

The next single C2 task is the isolated room checklist/notes/Done and revisit workflow. Configurable inventory items, rooms and properties/houses remain explicit roadmap requirements, not completed controls. Inventory observations, issues, purchases, Before You Leave, Clock Out and final submissions remain unimplemented. C3 media, durable offline recovery and PWA installation; C4 full real phone acceptance; C5 existing backend mapping, permissions, audit/retention, notifications and production integration remain pending.

No migration is needed or authored for local Clock In, and no production migration has been applied. Backup verification, read only landing page dependency review and release prerequisites remain outstanding. No Supabase account/project or Hospitable connection was made.

## Portability and suspension

The static frontend and practice clock work on independent Vercel/Render static hosting or Railway’s Node static service using the included exact recipes. No Manus runtime logic is required. Manus Preview/hosting depend on the Manus account; an independently deployed copy depends on that host and retains local practice functionality subject to browser storage and permission rules. Browser session data is not a server backup and can disappear when the tab closes or browser clears it. No production backend capability exists to stop working after account suspension. See `DEPLOYMENT.md`.
