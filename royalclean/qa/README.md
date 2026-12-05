# RoyalClean verification — December 5, 2026

## Fresh December 5 reverification

The requested claims were freshly verified: **168/168 service tests** (30 clock, 69 rooms, 69 turnover), **129/129 assembled checks** and **18 fresh screenshots**, plus **four recovery cases / 40 passed assertions**. TypeScript/build passed; both browser runs recorded zero runtime/console errors and external request attempts. The stored **41 media/PWA** and **seven hero guard** records matched the README but were inspected, not rerun. See `QA_REVIEW_2026-12-05.md` and `reverification-2026-12-05/report.json` for commands, timestamps, toolchain, prior evidence hashes and limits. Separate new OPS preflight tests pass 16 checks; they are not included in the 168 service count or a live connection claim.

After an install warning, the exact Vite pin was updated to 7.3.8 within the same major. The final recheck with npm 10.8.2 again passed **168/129/40**, **16 OPS tests** and **eight CLI configuration cases**, with 18 current screenshots and zero browser errors/external attempts. npm audit reports zero known vulnerabilities after the update. `reverification-2026-12-05/postpatch/report.json` is the final patched-source evidence; the earlier independent report is preserved rather than relabeled.

## Current assembled local acceptance

The production bundle passed **129 Chromium checks** at **375, 390 and 430px**, with **18 screenshots**, **zero JavaScript runtime errors** and **zero external application requests**. Evidence: `full-journey-results.json`, `full_journey.py` and `journey-screenshots/`. All records, notes, assignments and uploaded fixture images are fictional. This is an actual device-only cleaner workflow, not successful production attendance, notification, upload or submission.

The suite exercises Clock In and duplicate protection, the saved current timestamp and elapsed display, incomplete finish prevention, all eight rooms with required original images, missing-photo Done rejection, thumbnail/full viewing, caption navigation protection, Done returning to squares, saved note/checklist correction, and unchecking/reopening a completed room. It does not explicitly measure second-to-second timer ticking. It closes/reopens a persistent Chromium profile during the clean, reloads saved work and original photos, then reopens a scoped deep route offline after an online worker installation and edits a draft offline.

It then verifies seven property-relevant inventory counts, invalid raw count persistence/recovery, low-stock/photo linkage, urgent issue acknowledgement and committed report Add/Delete linkage, required purchase receipts, exact CAD cents and absolute inventory count updated once. The 390px run injects local write and image replacement failures, guards navigation and explicitly retries without inventing a successful remote upload. Four final checks prevent premature Clock Out. Cancel leaves the clock running; actual local finish stores timestamps/duration/full records/11 linked original photos, locks cleaner evidence, and preserves the immutable finish on repeated reload. Local QC note drafting stays pending until an explicit local approval action, which preserves cleaner evidence. Main routes have no horizontal overflow at the three tested widths.

The production media/PWA modules were separately rechecked after the parent role/icon changes: **41 isolated Chromium checks**, zero runtime errors/external provider requests, in `media/results.json`. These cover original bytes and reload, atomic replace failure/retry, captions and pending guards, JPEG/PNG/WebP/GIF signature/decode validation, honest unsupported HEIC handling, 15 MiB and 40-image limits, blocked IndexedDB timeout/retry, reference role boundary/order, submitted read-only controls, confirmed delete, safe offline shell, explicit public assets, no confidential/raw HTML caching, `/clean/` scope and unrelated landing exclusion, and waiting updates blocked by unsaved work. This suite uses a synthetic isolated harness, not the assembled app.

A focused final hero guard harness passed **7 checks** in `media/hero-guard-results.json`: cleaners cannot insert/edit/delete hero images, the local manager can save original bytes, and a submitted lock overrides manager write permission. This proves the local service guard, not authenticated production security.

The strict combined service suite passes **168 tests**: 30 clock, 69 rooms and 69 turnover. It covers corrupt/read/write/readback states, verified recovery/discard, pending exact-candidate retries/conflicts, idempotence, absolute purchase counts/exact cents, readiness, immutable finish, photo-linkage reconciliation and QC notes that do not create outcome history entries.

A read-only integrated review found six actual edges before acceptance. The app now reconciles committed media links, freezes failed retry forms and starts fresh IDs only after confirmed commit, disables busy inputs/guards navigation, checks current clock/room snapshots before synchronous finish, rechecks room state after async photo verification and persists QC draft notes separately from decisions. Recovered local finish also navigates to its saved summary.

The focused synthetic-fixture regression suite in `edge_recovery.py` passed **four cases / 40 assertions** at 390px, with no browser/console errors or external requests. It verifies failed issue/purchase **commit** (not just draft save), exact serialized pending-candidate retry, no duplicate record, a fresh child draft ID after confirmation, and correct absolute count/cents. Failed Clock Out retry preserves the original attempted end timestamp/full snapshot and goes straight to the immutable summary. Held real readonly IndexedDB completion verifies disabled busy form inputs and blocked navigation. A real second tab unchecks a room while finish verification is held; stale finish is explicitly rejected and no finished record is created. Fixtures use strict-compiled real factories/config plus actual bundled icon PNG blobs, disclosed as synthetic, not cleaning evidence. Service workers are blocked for this focused regression isolation. Friendly Started/Finished text is checked for no default ISO-date hyphens.

## Reproduce

From the application root, with Node 22.12+ and npm 10.8.2:

```sh
npm ci
npm run check
node --test qa/practice-clock.test.mjs qa/practice-rooms.test.mjs qa/practice-turnover.test.mjs
npm run test:ops    # 16 additional offline config tests, not live OPS acceptance
npm run build
python3 -m pip install playwright
python3 -m playwright install chromium
python3 qa/full_journey.py
python3 qa/edge_recovery.py
python3 qa/media/checks.py
python3 qa/media/hero_guard.py
```

Python Playwright/Chromium are optional QA tooling, not application dependencies. Linux may require Chromium's OS dependencies. The assembled script owns and stops a temporary production static server at `127.0.0.1:3103`; the media harness uses `3113`; focused recovery uses `3105` and hero guards use `3115`. Keep those ports free. Browser profiles are isolated from owner login/browser state. The media script regenerates ignored `qa/media/build/`; this is not portable source and must not be committed. Full-page journey screenshots retain the real fixed bottom navigation at the viewport position; they are browser captures, not real-phone installation/camera evidence.

## Real phone and production acceptance still needed

Native camera capture/camera permission denial and photo-library behavior on real iPhone/Android are **not tested**. Headless QA selects actual valid Files through library/capture inputs and can cancel selection; it is not a camera or OS permission test. One-time **location denial is mocked**, not actual camera denial. Native iOS/Android installation, standalone launch, safe areas under browser chrome/keyboard, forced OS termination, private mode/quota/eviction and host-specific worker/cache behavior require physical devices/approved hosting.

Interrupted **local** image saves/replacements and verified local record failures were exercised, not remote network uploads/submission queues. Confirmed originals/drafts resume on the same origin/profile/device, but a File which cannot enter IndexedDB remains a visibly warned memory draft; forced close can lose never-saved changes. Browser data clearing/eviction/host changes are not guaranteed recovery. No remote upload/backup is implemented.

Authenticated assignment isolation, actual management notification/acknowledgement, real OPS clock/submission/QC correction, storage policies/audit, Hospitable cancellation/reschedule/deduplication and shared RoyalSTR/KDABRA readiness remain unverified until the existing OPS source/PROJECT_STANDARDS/action contract and authorized test identities are available. No production database migration, live write, remote file transfer or provider deployment was performed. This is not a full accessibility/security audit.

## Historical evidence

Keep C1 `c1-results.json`, `server-results.json`, `screenshots/`, and earlier clock/room results/screenshots as historical milestone evidence. The focused `c1_smoke.py`, `c2_clock_smoke.py` and `c2_rooms_smoke.py` preserve previous nonoperational-clock/tab-only/no-photo assumptions and are **not current assembled acceptance**. Do not run an old script against this version and represent the result as current. The three service suites remain current. Historical C1 source is separately reproducible at `0d01440c9c9aebb0579d571383a4e144176a22ae` on the isolated GitHub branch.
