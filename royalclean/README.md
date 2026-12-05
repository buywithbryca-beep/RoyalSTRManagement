# RoyalClean

Portable React 19 / Vite 7 / TypeScript mobile cleaner utility. The isolated **Practice Mode** supports a complete fictional Willow Loft clean from Clock In through room evidence, inventory, reports, receipts, final checks, Clock Out and a locked device summary. Practice management demonstrates photo controls and local QC. Nothing is sent to a live backend. The approved mobile layouts are retained with baby blue accents.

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

1. Today shows only fictional assignments owned by the practice cleaner. Use the large Clock In action, optionally requesting a one time device location. Actual device time is saved and duplicate starts reuse the original session. Device time/location are not verified attendance; no notification is sent.
2. Continue Cleaning shows the actual room progress and next outstanding action. Open each of eight rooms, complete its short configured checklist, add optional notes and save at least one actual photo. Done verifies the checklist and original photo blob before returning to the room grid. Revisit and correct until Clock Out.
3. Inventory contains only the Willow Loft's seven configured supplies, with expected and actual whole quantities, optional notes/photos and low stock flags. Invalid entries remain visible for correction. This practice catalog is not a management editable production catalog.
4. Report Issue captures location, category, factual note, urgency and required photos. Urgent safety guidance requires explicit acknowledgement; contact outside Practice Mode if a real situation needs attention. No automatic blame or management message.
5. Purchases record a configured supply, quantity, exact CAD cents, receipt photos and observed inventory after replenishment. A repeated commit cannot add the count or purchase twice. Recording a purchase does not approve payment or reimbursement.
6. Before You Leave lists missing evidence and the four relevant final checks. Clock Out reconfirms current clock, rooms, counts, linked originals, saved forms and safety acknowledgement, then atomically saves a local finish timestamp and immutable summary. Cancel or an unverified save does not claim completion.
7. The summary includes times/duration, rooms/notes/photos, supplies, reports and receipts. Finished cleaner evidence is read only. Profile → Open practice management → Review practice cleaning allows a clearly labelled **unauthenticated local role demo**, local review notes and explicit approval/request changes. It does not mark RoyalSTR readiness or reopen finished evidence for a production correction cycle.

## Manager workspace

Profile → **Open manager dashboard** opens `/clean/manager`, with Home, Calendar, Cleaners, Homes, Quality Control and Reports. It is a separate baby blue desktop/mobile workspace; the four cleaner tabs and completed cleaner layouts remain unchanged. The persistent banner identifies device practice and disconnected RoyalSTR OPS.

Home derives clock observations, live elapsed time, saved room progress, shortages, issue records, purchases and review queue from the actual current cleaner stores. Calendar supports durable local manual appointments, assignment/reassignment, rescheduling and confirmed cancellation with stale-record and duplicate-request protection. The three fixed reservation examples are not imported Hospitable reservations. Only the original Willow/Maya assignment is connected to the existing protected cleaner journey; other appointments are explicitly schedule-only.

Cleaner profiles retain honest empty history where none exists. Homes reuses the existing property/room/checklist/inventory/final-check configuration and saved hero/reference media, with the existing photo demo entry rather than a second property admin. QC displays retained original images beside references, notes/checklists/counts/issues/receipts and separate attendance/submission/review/readiness. Local review requires explicit confirmation; originals stay locked. Reports offer cleaner/property/date/QC filters, recorded duration, printable summaries/details and safe local CSV export. Fees/payment/readiness remain unknown and Google Sheets stays disabled until existing configuration is mapped.

No new backend provider, database, auth, API or environment variable is required. These are actual local operations, not production assignment delivery, verified attendance, notifications, remote uploads or shared RoyalSTR/KDABRA history. The live reservation-to-shared-history demonstration remains blocked by the existing OPS source/standards, publishable key and authorized test identities. Run `npm run test:manager` and, after building, `python3 qa/manager_journey.py` for the bounded fictional same-browser workflow demonstration.

## Device photos and recovery

Original image blobs and metadata are committed together in IndexedDB. Camera and library file inputs, multiple thumbnails, full photo viewing, captions, atomic replacement, confirmed deletion and retry are available. Cleaner references are read only; only the local management demo exposes hero/reference controls and reference ordering. Property hero changes retain existing layout. JPEG, PNG, WebP and GIF must have a valid signature and be decodable by this browser. Maximum 15 MiB per image and 40 images per fictional job. HEIC conversion, video and application dictation are not implemented.

Confirmed photos, notes, timestamps, checklists and forms survive normal reloads and reopening the **same origin/browser profile/device**. Clock/rooms/turnover use separate verified localStorage keys. Legacy tab drafts migrate only after verified durable storage. IndexedDB is a durable **local** store, not a remote upload queue or backup. Clearing site data, browser eviction, private browsing or moving to another hostname/device can remove or hide local work.

Failures keep visible drafts with retry/discard and block accidental SPA navigation. Verification in progress also blocks leaving. Unverified turnover writes are frozen until explicit retry; conflict recovery never overwrites a concurrently changed record. Unsaved File/caption changes which cannot enter IndexedDB remain in memory, with an explicit warning and refresh/close protection. A forced close that overrides the warning can lose those **never saved** changes; this is not represented as guaranteed recovery. Discarded form photos remain local but are excluded from submitted practice evidence. Replacements preserve stable IDs; Add/Delete corrections reconcile inventory/report/receipt linkage before finish.

## PWA

The branded manifest, 180px Apple icon, 192/512px PNG icons, maskable Android icon and reusable vector master are under `public/clean/`. Start URL and worker scope are `/clean/`; unrelated landing routes are not controlled. The production build hashes the offline cache version. Only an empty app shell, bundled immutable code/fonts and an explicit public fixture/icon whitelist are cached, never API/auth/guest/access responses. Development does not register a worker. Updates wait for explicit action and refuse to reload over unsaved work. Profile has dismissible iPhone and Android Add to Home Screen instructions.

## Existing backend reuse, not a competing system

The existing OPS URL is **https://gshyqoxhlzlcscvpecah.supabase.co**. The user identified the existing **hospitable-sync** Edge Function and its server-held **HOSPITABLE_TOKEN**; reuse them without requesting or exposing the token. [INTEGRATION_FINDINGS.md](./INTEGRATION_FINDINGS.md) records the read only inspection: accessible repository main contains a landing/lead integration pointing to a different project, not the actual operations schema/Hospitable code or PROJECT_STANDARDS.md. Those must not be substituted.

The remaining integration inputs are the actual operations repository and PROJECT_STANDARDS (or read only definitions/source export), the existing URL/publishable key through protected environment configuration, and authorized test cleaner/manager identities. A publishable key is not authenticated identity or privileged schema access. Do not add a service role key or notification/Hospitable credentials to the frontend. No separate database, auth provider, properties table, synchronization engine or Manus locked backend has been created.

Production attendance, notification delivery, remote uploads, shared assignments/Hospitable changes, QC correction/readiness and payments remain disconnected. Management editing of properties/rooms/inventory must map to the existing OPS system rather than a second admin. Future backup/retention infrastructure remains deferred in [RELEASE_GATES.md](./RELEASE_GATES.md), not a blanket development stop.

## Verification and permanent instructions

See [qa/README.md](./qa/README.md) for current commands, actual test results and real phone/backend limitations. Earlier C1/clock/room screenshots and tests remain historical evidence, not current whole journey assertions. The exact original specification remains in [CLEANER_APP_SPEC.md](./CLEANER_APP_SPEC.md), with separately labelled latest precedence notes; [LATEST_REQUIREMENTS.md](./LATEST_REQUIREMENTS.md) preserves the authorized completion request. [BACKEND_CONTRACT.md](./BACKEND_CONTRACT.md) is a conceptual requirements map, not invented API signatures.

An independently hosted build contains all critical practice logic and bundled assets and makes no Manus runtime calls. Suspension of the builder workspace/account affects Manus Preview/hosting, not a separately deployed copy or GitHub source. Independent availability still depends on that host, DNS, account/billing and browser storage. Local practice is not a production backend substitute.
