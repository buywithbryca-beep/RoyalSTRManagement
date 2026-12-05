# White and Electric Cobalt verification

December 5, 2026. This is an existing-screen visual/font milestone, not production cleaner write acceptance. `TENOUTTATEN_DESIGN_RULES.md` remains byte exact. No owner browser, private records/images, production test assignments, backend mutations, DNS or publication were used for these checks.

## Delivered design

White primary canvas, Frost secondary surfaces, Silver separators and Graphite text are centralized in `src/theme.css`. Electric Cobalt is used for module icons/progress; Dark Cobalt is used for normal white-text actions, links and active navigation. Success/warning/alert colors remain functional and are accompanied by existing text/icons. Existing screen geometry, cleaner tabs, Phosphor icons, supplied app icon, native read-only permissions, print behavior and recoverable cleaner journey are retained.

Exact locally served Google Sans Flex 5.3.2, Analyzer Geist Serif Regular v1.003 and Geist Mono Regular/Medium v1.900 were verified against actual source and official licenses. There is no unavailable-font fallback and no new runtime font provider. See `public/clean/assets/fonts/README.md` and full bundled OFL notices. Serif uses its actual Regular weight, not synthesized bold.

## Evidence and boundaries

`services.tap`, `manager.tap`, `integration.tap` and `sample.tap` record respectively 168, 122, 80 and eight passes. TypeScript and production build pass. The original cleaner journey was rerun unchanged except its project/output destinations: `journey-results.json` records 129 passes, 18 screenshots, no runtime errors/external requests and actual selected local PNG Files at 375/390/430px. Its final app JS/CSS is unchanged by the subsequent public-font-only worker adjustment; affected worker/font paths are checked separately in `offline-font-results.json`.

`browser-results.json` records 310 final synthetic visual checks over 56 screen/width snapshots at 375/390/430/1440px. All exact local fonts decode, sampled rendered normal/large text meets AA, White primary surfaces and no horizontal page overflow are confirmed, and native QC remains disabled. There are 3,395 sampled rendered text nodes, zero runtime errors/unexpected-provider requests and 13 screenshots retained outside source. These are sampled computed text checks, not a blanket audited accessibility certification, keyboard/device/camera approval or real OPS read/write verification.

`before-results.json` uses a clean isolated build of the exact prior checkpoint `7d8114742df219f9c4caa97aa958e6b22e59eee1` with the same supplied public build inputs. Before and after use the actual `/clean/job` and `/clean/job/rooms` routes. Original incorrectly addressed active-route snapshots, first Chrome color(srgb) parser diagnostic and blocked-worker registration fixture diagnostics are retained outside source and excluded from final acceptance. Final visual fixtures use a complete inert worker registration while every OPS request is intercepted. The separate offline-font check uses the actual service worker with no mocks.

`offline-font-results.json` records the final real production worker/font pass in a fresh temporary persistent Chromium profile. It checks only explicit public fonts/immutable assets/empty shell caching, White launch metadata and safe-area viewport, actual /clean/ control and exact decoded font weights after offline close/reopen on a deep route. No private/auth/API response is cached. Initial activation-expression diagnostics remain outside source; no skipWaiting/clients.claim or cache-safety policy was relaxed.

Real iPhone/Android camera/library permission dialogs, GPS, home-screen installation, OS eviction/forced termination and live upload/attendance/notification/submission/QC-correction/shared-history acceptance remain unfinished. Actual manager-read observations and the retained historical storage HTTP 400 are separately documented in `qa/ops-integration/live-read-verification.md`; these new synthetic checks do not resolve or replace them.

## Reproduce independently

After normal `npm ci`, use `npm run check`, `npm run test:services`, `npm run test:manager`, `npm run test:integration`, `node --test qa/seton-sample.test.mjs` and `npm run build`. Optional Python Playwright/Chromium are development QA tools only. Run `python3 qa/electric-cobalt/visual-check.py after` and `python3 qa/electric-cobalt/offline-fonts.py` after the build. The finite scripts own and stop loopback 3125 and 3129 respectively; they do not reuse the user's browser/profile. Visual outputs default to `/tmp/royalclean-electric-cobalt-evidence`, outside source. `ROYALCLEAN_QA_ROOT`/`ROYALCLEAN_QA_OUT` are optional QA-only paths, not application environment variables. Existing `python3 qa/full_journey.py` reproduces the cleaner journey using its original evidence destination.

## Domain, deployment and source

The official broader brand domain is tenouttaten.ca; Cleaning is its first module. The existing Manus development URL, supplied RoyalClean app identity/icon and PWA scope/start URL remain. No DNS or app migration, new parent logo/tagline/cleaning artwork or new modules were implemented. Final production routing is deferred until full OPS functionality. Automatic publication was found enabled in a fresh config read, then explicitly disabled and read back before the checkpoint. This milestone is not published.

The portable frontend and documented existing Supabase build inputs still support Railway, Render or Vercel as described in `DEPLOYMENT.md`. Source synchronization remains only `buywithbryca-beep/RoyalSTRManagement`, branch `royalclean-c1`, folder `royalclean/`; protected GitHub main and outside paths must be verified unchanged. The final handoff supplies the actually recorded checkpoint and byte-verified source SHA/count, rather than predicting them here.
