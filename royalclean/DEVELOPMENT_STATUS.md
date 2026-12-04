# RoyalClean development status

**Milestone:** C2 isolated practice room workflow, following practice Clock In

**Updated:** December 4, 2026. **Project:** independent `/home/ubuntu/royalclean`.

## Current authorization and isolation

The user approved the next single local task: property specific practice rooms, checklists, typed notes, Done and correction. Earlier C1 only restrictions are historical, not a block on this authorized local work. Production backup configuration remains postponed and tracked in `RELEASE_GATES.md`. No production connection, migration, live data change, management notification or deployment is authorized or performed. Automatic publication remains off. Existing CasaConnect, PremiumStays and RoyalSTR landing pages and GitHub main are untouched.

## Current local functionality

The fictional Willow job has eight configured practice rooms: Entry, Kitchen, Living Room, Primary Bedroom, Bedroom 2, Bathroom, Laundry and Balcony. Large clickable squares display actual local Not Started, In Progress and Done states. Each room has a short illustrative checklist and optional typed notes limited to 2000 characters. Only Living Room has its existing licensed illustrative stock reference; other rooms honestly show missing reference configuration. References are read only and can open in a larger viewer. No technical inspection fields were added.

A separate injected practice room service validates the fictional job, configured rooms/items, status consistency, notes, timestamps and restored data. It verifies storage writes before reporting success. A practice clock is required by the UI for edits; exploration without one is read only. Checklist/note edits save in the tab; Done requires the configured checks and returns to the squares only on success. Reopening a completed room allows corrections, preserving Done for notes while unchecking a requirement returns it to In Progress. Job progress is derived from actual saved practice room states, never clocking in.

Failed saves keep the latest edit visible with an error, retry and explicit discard. App navigation and browser Back require a discard confirmation, and refresh/close use native beforeunload protection while edits are unconfirmed. A successful write can have a failed verification, so discard must restore and verify the last confirmed affected room state before clearing its guard or navigating. Restore preserves other rooms; it is not an automatic rollback on ordinary save failure. If restoration fails, the edit and navigation protection remain. This does not promise recovery after force closing a browser or overriding its native warning.

Clock and room keys are separate. The clock uses `royalclean.practice.clock.v1`; rooms use `royalclean.practice.rooms.v1.practice-willow`. Clock reset retains room drafts. A separately confirmed room reset clears only the fictional job's room data, not the clock. Both are tab scoped, survive ordinary refresh, can be lost on tab closure/data clearing and may be retained by browser session restoration. They are not durable offline saves, remote backups, production attendance or submitted QC.

The prior clock continues to use actual unverified device time, duplicate protection, ticking elapsed time and Continue Cleaning. Device location is optional, one time, explicit and kept only in tab data; no location is transmitted by the application or continuously tracked. Resetting data does not revoke browser permission. No new provider, runtime dependency, credential or environment variable is needed. Exact palette, local fonts/icons and visible copy without hyphens are retained.

## Verification

Final verification passed 69 room service tests and 30 clock service tests together, 58 focused room browser checks with seven screenshots, TypeScript/build and 41 clock browser regressions. No browser JavaScript errors or external application requests were observed. Read only review independently confirmed the initial 51 tests and identified one discard/verification edge case; it was corrected with explicit verified room restoration and extra service/browser regressions, including navigation and refresh after an unverified write. Results are recorded in `qa/README.md`, `qa/c2-rooms-results.json` and the handoff. Do not interpret these focused tests as full C2/C3/C4 acceptance. Browser location checks use fictional mocks, not actual phone permission or location.

## Source and historical evidence

The first local clock slice was saved at Manus checkpoint `b275e1582f2f428efba4f01190899dc8507a365c` and all 63 files verified on GitHub `31fcd720400421a7b490023e1995e338981fb0b9`. Current source synchronization stays isolated to `royalclean-c1` and folder `royalclean/` in `buywithbryca-beep/RoyalSTRManagement`; the final handoff identifies this room slice's actual verified commit. GitHub main baseline remains `6beadd3f4bd77948292e663a97f6853377e163f6`.

C1 historically passed 62 browser and nine static server checks with 13 screenshots. Its full source was verified at `fcfbe0ef6acace827106f41ec1fced030086ddb9`, final C1 branch tip `0d01440c9c9aebb0579d571383a4e144176a22ae`. Published C1 checkpoint remains `2b39c183cc514d56f564268f97df703eb180490b`. C1 assertions about design only Clock In and zero storage are obsolete for current local C2 behavior; original artifacts remain historical evidence.

## Next task and deferred work

The next single task is isolated property specific inventory observations using the seven supplied example categories. Adding/editing catalog items, rooms and properties/houses without source changes remains a separate restricted management task, not a completed editor. Issues, purchases, Before You Leave, Clock Out and final submissions remain unimplemented. C3 camera/library evidence, uploads, optional video, dictation/provider decision, durable offline queues and PWA installation; C4 real phone/full workflow acceptance; C5 approved existing backend mapping, permissions, audit/retention and notifications remain pending.

No migration was needed or authored for local clock or room work and none was applied to production. Backup verification, landing page dependency review, actual backend mapping and coordinated release approval remain outstanding. No Supabase or Hospitable connection was made. No host/domain was changed or independently deployed.

## Portability and suspension

The static frontend, clock and room logic remain independently hostable on Vercel/Render static hosting or Railway's Node static service with the existing exact recipes. No critical logic is hidden in Manus services. Independently hosted functionality depends on that host and browser storage/permissions, not this workspace. Manus Preview/hosting depends on the Manus account. No production backend capability exists to stop working after suspension. See `DEPLOYMENT.md` for exact instructions and limits.
