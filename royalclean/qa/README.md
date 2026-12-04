# RoyalClean verification, December 4, 2026

## Current C2 practice room slice

The final room service passed 69 tests, including 18 added after review found the unverified write/discard edge. The combined room and clock service run passed 99 tests. The final room browser suite passed 58 checks and generated seven screenshots in `room-screenshots/`; see `c2-rooms-results.json`. TypeScript/build and all 41 clock browser regressions passed on the final corrected bundle. No page JavaScript errors or external application requests were observed.

The room suite covers 375px/390px/430px room grids, actual statuses, large touch targets, read only exploration without a clock, no save merely from browsing, incomplete Done validation, local checklist/note persistence, Done returning to squares, actual job progress, correction/reopening, navigation/refresh restoration, relevant reference viewing, absent reference/media/dictation disclosure, write failures with retained edits, app navigation/browser Back confirmation, explicit discard, retry, clock/room reset isolation and errors, unknown room routes, corrupt storage recovery and route manifest. All test notes are fictional; no real location, evidence or backend is used. The extra regressions exercise a write that succeeds while verification fails, blocked restoration, verified explicit discard and the shared verified navigation restore.

Run from the application root:

```sh
npm ci
npm run check
node --test qa/practice-rooms.test.mjs qa/practice-clock.test.mjs
npm run build
python3 qa/c2_rooms_smoke.py
python3 qa/c2_clock_smoke.py
```

Python Playwright/Chromium installation is shown below. The room suite starts/stops a temporary independent Node static server on `127.0.0.1:3102`. It must be free. Confirm/discard dialogs are handled in isolated browser contexts. The native beforeunload refresh/close hook is present, but forced browser termination, OS/tab restoration and real phone behavior are not asserted. The suite does not imply durable offline recovery or a full accessibility audit.

## Current C2 practice Clock In slice

`npm run check` and `npm run build` passed. The injected storage service suite passed 30 tests; a separate read only review independently reran that suite and found no confirmed functionality defect. The focused browser suite passed 41 checks and generated six screenshots in `c2-screenshots/`; see `c2-clock-results.json`. No JavaScript page errors or external application requests were observed in the normal test context. Browser location is mocked with explicitly fictional coordinates; no actual location was collected.

Service checks cover device timestamp, validated persistence, idempotent duplicate start, unknown/live/conflicting jobs, corrupt or unsupported stored data, coordinate validity, unavailable/read/write/readback/remove failures, elapsed clamping and formatting. Browser checks cover 375px/390px/430px dialogs (844px height), visible practice limits, no horizontal overflow, no implicit location request, cancellation without a clock, layout exploration without a clock, repeated button activation, genuine ticking elapsed display, no invented room completion/notifications, navigation/refresh resume, reset confirmation/recovery, skipped/denied/timeout/unavailable/pending/captured mock location, no reacquisition on resume, profile privacy wording, blocked writes and corrupt storage.

The first browser run exposed a test scheduling assumption: waiting exactly 2.2 seconds does not guarantee two displayed whole seconds when the UI interval is out of phase. The test now waits up to six seconds for the actual displayed timer condition. No timer code change was needed; the rerun passed all 41 checks.

Reproduce from the application root with Node 22.12+:

```sh
npm ci
npm run check
node --test qa/practice-clock.test.mjs
npm run build
python3 -m pip install playwright
python3 -m playwright install chromium
python3 qa/c2_clock_smoke.py
```

The browser script starts/stops the independent production static server at `127.0.0.1:3101`, which must be available. Python Playwright/Chromium are optional QA tools, not application or deployment dependencies. Linux hosts may require Chromium OS dependencies. All browser data belongs to isolated test contexts; no production backend or browser account is used. No real management notification, Supabase write, file upload, purchase/payment or real phone permission is exercised.

Screenshots use only a capture specific repositioning of fixed navigation on full page captures, placing it at the document bottom so it does not overlay the middle of long screenshots. No application styling is altered by the screenshots. Modal screens remain constrained by their actual viewport. Existing C1 viewport captures are unmodified fixed navigation evidence.

## Historical C1 baseline

C1 originally passed 62 browser checks and nine static server HTTP checks and produced 13 screenshots at the documented 375×812, 390×844, 430×932 and desktop 1440px sizes. Keep `c1-results.json`, `server-results.json` and `screenshots/` as historical evidence. The primary hover contrast issue found then was fixed using Graphite behind White text. That review was not a full accessibility audit.

`c1_smoke.py` intentionally preserves the C1 baseline assertions, including nonoperational Clock In, sample Continue Cleaning and zero browser storage. Those assertions are obsolete for the current C2 clock. Do not run it against current C2 and report its result as current acceptance. For baseline reproduction, check out the verified C1 source separately at `0d01440c9c9aebb0579d571383a4e144176a22ae` on the isolated GitHub branch, then follow that version’s QA instructions. Use the current focused C2 suite for current clock behavior.

## Not performed and not implied

No full C2 inventory/issues/purchases/Clock Out/submission workflow, C3 camera/library/upload/media deletion or durable offline/PWA recovery, C4 actual phone/browser permission or OS interruption testing, production security acceptance, real backend/notification test or independent hosting provider deployment acceptance. Only the scoped local room and clock workflows above are verified. Browser/OS permission and tab restoration behavior still need actual device checks. Browser session storage is not a durable work record or remote backup. No production database migration or live data change was made.
