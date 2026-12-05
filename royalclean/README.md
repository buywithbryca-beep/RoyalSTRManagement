# TenOuttaTen Clean

Portable React 19 / Vite 7 / TypeScript mobile cleaner utility. The isolated **Practice Mode** supports a complete fictional Seton Social clean from Clock In through room evidence, inventory, reports, receipts, final checks, Clock Out and a locked device summary. Practice management demonstrates photo controls and local QC without contacting OPS. A separate existing-account manager portal reads actual RoyalSTR OPS records. Approved layouts now use the supplied White and Electric Cobalt standards with locally bundled Google Sans Flex, Geist Serif and Geist Mono; no runtime font service is required.

TenOuttaTen is the broader property services brand; Cleaning is its first application module, visibly named **TenOuttaTen Clean**. The user confirms tenouttaten.ca is the official brand domain. Development remains on the existing Manus application URL; no DNS, application/domain migration or final production routing change is included. The supplied icon and technical RoyalClean source/storage/auth/PWA ID/start URL/scope remain unchanged so existing drafts and sessions are retained. A saved development correction updates Preview, not the separately published site; installed home-screen labels may require a supported app update or shortcut recreation without clearing saved app data.

## Run independently

Requires Node **22.12.0 or newer**, npm **10.8.2**. No application key is required for practice.

```sh
git clone --branch royalclean-c1 --single-branch https://github.com/buywithbryca-beep/RoyalSTRManagement.git
cd RoyalSTRManagement/royalclean
npm ci
npm run check
npm run build
npm start
```

Open `http://localhost:3000/clean/`. For development use `npm run dev`. The production server is the dependency free `serve.mjs`; optional listener settings are `PORT=8080 HOST=127.0.0.1 npm start`. Build before serving. PWA installation requires HTTPS, or localhost during testing.

[DEPLOYMENT.md](./DEPLOYMENT.md) provides exact standalone Netlify, Vercel, Render, Railway and Docker instructions. Source lives in `buywithbryca-beep/RoyalSTRManagement`, branch `royalclean-c1`, folder `royalclean/`, separate from the managed checkpoint repository. GitHub main and existing landing pages are unchanged. Source synchronization is not publication; automatic publication remains off.

## Cleaner journey

1. The first practice screen is the focused assigned-property time clock, not a dashboard. Read the location disclosure, Enable Location, then continuously hold **Hold to Check In** for one second, or use its explicit accessible confirmation. A fresh high-accuracy foreground capture is mandatory for a new practice start; denied/revoked/stale/unavailable capture cannot be skipped. Actual device time is saved and duplicate starts reuse the original session. Saved active and legacy practice sessions resume without being reset. Device time/location are not verified attendance; no notification or fake map is shown.
2. Continue Cleaning shows the actual room progress and next outstanding action. Open each of eight rooms, complete its short configured checklist, add optional notes and save at least one actual photo. Done verifies the checklist and original photo blob before returning to the room grid. Revisit and correct until Clock Out.
3. Inventory contains only Seton Social's seven configured supplies, with expected and actual whole quantities, optional notes/photos and low stock flags. Invalid entries remain visible for correction. This practice catalog is not a management editable production catalog.
4. Report Issue captures location, category, factual note, urgency and required photos. Urgent safety guidance requires explicit acknowledgement; contact outside Practice Mode if a real situation needs attention. No automatic blame or management message.
5. Purchases record a configured supply, quantity, exact CAD cents, receipt photos and observed inventory after replenishment. A repeated commit cannot add the count or purchase twice. Recording a purchase does not approve payment or reimbursement.
6. Before You Leave lists missing evidence and the four relevant final checks. Clock Out uses the same one-second hold/accessible confirmation and a separate fresh foreground departure capture. It reconfirms current clock, rooms, counts, linked originals, saved forms and safety acknowledgement, then atomically saves a local finish timestamp and immutable summary. Denial, revocation during capture, cancel or an unverified save leaves the clock/work intact and offers retry/management assistance; an exact failed-save retry retains the original departure candidate.
7. The summary includes times/duration, rooms/notes/photos, supplies, reports and receipts. Finished cleaner evidence is read only. Profile → Open practice management → Review practice cleaning allows a clearly labelled **unauthenticated local role demo**, local review notes and explicit approval/request changes. It does not mark RoyalSTR readiness or reopen finished evidence for a production correction cycle.

## Manager workspace

Profile → **Open manager dashboard** opens `/clean/manager`, with Home, Calendar, Cleaners, Homes, Quality Control and Reports. This is the separate device practice workspace in the White and Electric Cobalt identity; the four cleaner tabs and completed cleaner layouts remain unchanged. Its persistent banner identifies local practice, not production OPS.

Home derives clock observations, live elapsed time, saved room progress, shortages, issue records, purchases and review queue from the actual current cleaner stores. Calendar supports durable local manual appointments, assignment/reassignment, rescheduling and confirmed cancellation with stale-record and duplicate-request protection. The three fixed reservation examples are not imported Hospitable reservations. Only the original Willow/Maya assignment is connected to the existing protected cleaner journey; other appointments are explicitly schedule-only.

Cleaner profiles retain honest empty history where none exists. Homes reuses the existing property/room/checklist/inventory/final-check configuration and saved hero/reference media, with the existing photo demo entry rather than a second property admin. QC displays retained original images beside references, notes/checklists/counts/issues/receipts and separate attendance/submission/review/readiness. Local review requires explicit confirmation; originals stay locked. Reports offer cleaner/property/date/QC filters, recorded duration, printable summaries/details and safe local CSV export. Fees/payment/readiness remain unknown and Google Sheets stays disabled until existing configuration is mapped.

Profile → **Open live OPS manager** opens the separate `/clean/ops` existing-account portal. Active native admin authentication authorizes real read-only Home, Calendar, Cleaners, Homes, Quality Control and Reports. Its Calendar reads reservations imported by the existing Hospitable engine, including exact native turnover pairing. Selected real reads and session renewal were verified; one historical associated file download still fails explicitly. See `qa/ops-integration/live-read-verification.md`. Assignment, schedule and QC writes remain disabled; actual live cleaner writes and the complete reservation-to-shared-history demonstration remain unfinished. Run `npm run test:manager` for manager logic or, after building, `python3 qa/ops_manager_browser.py` for fully intercepted synthetic OPS tests—not production acceptance.

## Device photos and recovery

Original image blobs and metadata are committed together in IndexedDB. Camera and library file inputs, multiple thumbnails, full photo viewing, captions, atomic replacement, confirmed deletion and retry are available. Cleaner references are read only; only the local management demo exposes hero/reference controls and reference ordering. Property hero changes retain existing layout. JPEG, PNG, WebP and GIF must have a valid signature and be decodable by this browser. Maximum 15 MiB per image and 40 images per fictional job. HEIC conversion, video and application dictation are not implemented.

Confirmed photos, notes, timestamps, checklists and forms survive normal reloads and reopening the **same origin/browser profile/device**. Clock/rooms/turnover use separate verified localStorage keys. Legacy tab drafts migrate only after verified durable storage. IndexedDB is a durable **local** store, not a remote upload queue or backup. Clearing site data, browser eviction, private browsing or moving to another hostname/device can remove or hide local work.

Failures keep visible drafts with retry/discard and block accidental SPA navigation. Verification in progress also blocks leaving. Unverified turnover writes are frozen until explicit retry; conflict recovery never overwrites a concurrently changed record. Unsaved File/caption changes which cannot enter IndexedDB remain in memory, with an explicit warning and refresh/close protection. A forced close that overrides the warning can lose those **never saved** changes; this is not represented as guaranteed recovery. Discarded form photos remain local but are excluded from submitted practice evidence. Replacements preserve stable IDs; Add/Delete corrections reconcile inventory/report/receipt linkage before finish.

## PWA

The branded manifest, 180px Apple icon, 192/512px PNG icons, maskable Android icon and reusable vector master are under `public/clean/`. Start URL and worker scope are `/clean/`; unrelated landing routes are not controlled. The production build hashes the offline cache version. Only an empty app shell, bundled immutable code/fonts and an explicit public fixture/icon whitelist are cached, never API/auth/guest/access responses. Development does not register a worker. Updates wait for explicit action and refuse to reload over unsaved work. Profile has dismissible iPhone and Android Add to Home Screen instructions.

## Existing backend reuse, not a competing system

The existing OPS URL is **https://gshyqoxhlzlcscvpecah.supabase.co**. Actual `royalstr-ops` source is inspected separately at e5bc5b0cd7910464caae1c4c768f5e974ac2aa62; the existing URL and publishable key are configured through protected inputs. The existing **hospitable-sync** Edge Function and server-held **HOSPITABLE_TOKEN** remain authoritative; do not request/expose the token or build another synchronization engine. [INTEGRATION_FINDINGS.md](./INTEGRATION_FINDINGS.md) and `docs/ops-source-maps/` record actual native contracts and gaps. The separate landing/lead Supabase project must not be substituted.

The existing manager sign in and selected read access are verified. Remaining live acceptance needs an explicitly permitted test cleaner/job and confirmation of deployed cleaner permissions/actions, plus resolution of specific retry, evidence and correction-history gaps. PROJECT_STANDARDS.md was absent from the supplied OPS source and is not invented. A publishable key is not authenticated identity or privileged schema access. Do not add a service role key or notification/Hospitable credentials to the frontend. No separate database, auth provider, properties table, synchronization engine or Manus locked backend has been created.

**Cleaner sign in** on the focused entry or Profile opens `/clean/worker`, using the same existing OPS email/password and active cleaner profile. It reads only that cleaner's bounded assigned jobs, prefers an existing active job, blocks no-job/unauthorized/multiple-active states, and downloads the private property photograph. Active native records expose a private opt-in recorded map. **Live check-in and Continue Cleaning remain disabled**: the supplied native attendance functions permit manual/test arrival bypass and missing/failed departure GPS, with no complete freshness/consent/policy/authorized-exception/request receipt/current-server-time contract. These are actual server gaps, not missing URL/key or frontend styling. [Attendance source map](docs/ops-source-maps/attendance-check-in-map.md) identifies the smallest scoped changes; no migration was applied.

The same private recorded map is available in native manager job detail. It plots only actual saved arrival/departure coordinates and distinct current configured property coordinates with metric circles, labeling missing metadata and test/manual results honestly. Current settings are not historical event policy. Leaflet 1.9.4/OpenStreetMap reuses existing OPS technology; tiles load only after explicit view, can reveal the viewed area to that host, and carry no cleaner/job IDs. GPS details are excluded from printing/CSV/offline caches. Opening a map never captures current device location.

Production cleaner attendance, notification delivery, remote uploads, assignment/Hospitable mutations and QC correction writes remain unfinished; existing manager read history is connected, not a complete live turnover. Management editing of properties/rooms/inventory reuses the existing OPS system rather than a second admin. Future backup/retention infrastructure remains deferred in [RELEASE_GATES.md](./RELEASE_GATES.md), not a blanket development stop.

## Verification and permanent instructions

See [qa/README.md](./qa/README.md) for current commands, actual test results and real phone/backend limitations. Earlier C1/clock/room screenshots and tests remain historical evidence, not current whole journey assertions. The exact original specification remains in [CLEANER_APP_SPEC.md](./CLEANER_APP_SPEC.md), with separately labelled latest precedence notes; [LATEST_REQUIREMENTS.md](./LATEST_REQUIREMENTS.md) preserves the authorized completion request. [BACKEND_CONTRACT.md](./BACKEND_CONTRACT.md) is a conceptual requirements map, not invented API signatures.

An independently hosted build contains all critical practice logic and bundled assets and makes no Manus runtime calls. Suspension of the builder workspace/account affects Manus Preview/hosting, not a separately deployed copy or GitHub source. Independent availability still depends on that host, DNS, account/billing and browser storage. Local practice is not a production backend substitute.
