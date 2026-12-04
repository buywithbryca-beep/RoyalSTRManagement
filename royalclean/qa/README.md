# RoyalClean verification, December 4, 2026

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

No full C2 room/inventory/issues/purchases/Clock Out/submission workflow, C3 camera/library/upload/media deletion or durable offline/PWA recovery, C4 actual phone/browser permission or interruption testing, production security acceptance, real backend/notification test or independent hosting provider deployment acceptance. Browser/OS permission and tab restoration behavior still need actual device checks. Browser session storage is not a durable work record or remote backup. No production database migration or live data change was made.
