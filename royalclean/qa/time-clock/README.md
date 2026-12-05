# Dedicated cleaner time clock verification

Final verification: December 5, 2026. Exact user requirements are preserved in `../../CLEANER_CHECK_IN_REQUIREMENTS.md`. This is supported frontend/read regression, **not completed verified production attendance**.

## Final evidence

The final build passes TypeScript and Vite/PWA generation, with cache version `c1b90b1566ada473`. Current units pass **168 cleaner service**, **122 manager**, **85 integration** and **45 entry/location/sample** tests. The last group contains 31 location/hold, six native cleaner entry and eight sample checks. The separate 91-test affected suite repeats location/entry/gateway tests and is not an additional independent count. Exact evidence and source/build SHA-256 hashes are in `report.json` and the adjacent TAP/JSON files.

The assembled practice suite passes **84/84 checks at 375/390/430/1440px**, with eight screenshots, no runtime errors and no external/provider requests. It tests focused assigned-property/photo/clock entry, bundled Geist Mono/Cobalt, exact disclosure, no automatic GPS, short/full continuous hold, accessible confirmation, denial/revocation/stale/timeout/unavailable capture, duplicate/loading guards, refresh/close/reopen, retained room navigation, separate departure capture, denial, exact failed-finish retry and permission revocation while departure GPS is pending. Original ready-clock/evidence remain preserved. Mock foreground GPS and compiled service factories populate synthetic local records; decoded bundled icon PNG Blobs are test evidence, not cleaning photographs.

The native cleaner/manager map suite passes **59/59 checks**, with no runtime errors/unexpected providers and **no attendance-write RPC**. All Supabase and 54 OSM tile requests are intercepted. It exercises existing-account SDK login and saved-session resume at four widths, bounded own-job/no-job/unauthorized/admin/inactive/multiple-active behavior, private property photos, retry after transient GPS failure, existing active server-start display, separately labeled actual saved arrival/departure/current-property markers, absent-position honesty, no automatic GPS, opt-in tiles, private print exclusion, close/sign-out cleanup and no horizontal overflow. Projection tests verify numerical coordinates/circle radii. This is fictional UI/data projection/role gating, not deployed RLS, real GPS or real tile/notification acceptance.

## Corrections from review

A read-only review found two confirmed defects: late departure GPS could finish after permission revocation, and transient native GPS failure disabled its own retry. Both are fixed and covered above. The assembled map check then found Leaflet circle bounds/marker elements were accessed before the map had an initial view. The map now initializes from an actual projected point before adding/measuring layers; no cleaner point is invented. The fixture also needed combined PostgREST status predicates, not just the first query value. Initial diagnostics are retained outside source; application security guards were not weakened to satisfy tests.

## Reproduce

From the application root after `npm ci`:

```sh
npm run test:services
npm run test:manager
npm run test:integration
node --test qa/attendance-location.test.mjs qa/ops-cleaner-entry.test.mjs qa/seton-sample.test.mjs
npm run build
python3 qa/time-clock/browser-check.py
python3 qa/time-clock/native-browser-check.py
```

Optional Python Playwright/Chromium is QA tooling, not an application dependency. The finite runners own/stop loopback ports 3127/3128, block service workers, and use fresh isolated contexts, never the owner's signed-in browser or actual clean. No live data, migration, notification, DNS or publication occurred.

## Still open

`/clean/worker` is an existing-account read entry; **live check-in/Continue remain disabled**. Native arrival manual/test bypass, departure missing/failed GPS acceptance, freshness/consent/event-policy metadata, separately authorized audited exceptions, request/notification receipts and authoritative current-time recovery require actual OPS changes. See `../../docs/ops-source-maps/attendance-check-in-map.md` and `../../RELEASE_GATES.md`. Do not label device practice GPS as verified attendance or notification creation/delivery/acknowledgement as successful.

Physical iOS/Android permission/GPS accuracy/haptics, OS interruption, installed PWA behavior, real camera/remote upload and deployed native attendance/notification/exception/retention acceptance remain open. Earlier brand-name, visual, full-journey and optional-location results are historical; their old menu-led/confirmation selectors are superseded, not a new whole-journey pass on this version. Core persistence/service regression remains applicable to saved legacy practice data.
