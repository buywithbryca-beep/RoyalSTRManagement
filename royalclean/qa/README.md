# C1 design verification — December 4, 2026

`npm run check` and `npm run build` passed. `python3 qa/c1_smoke.py` ran against the built bundle using the independent Node static server, not a live backend. Chromium desktop emulation is not a real phone.

## Performed

62 recorded C1 checks passed; see `c1-results.json`. Today was captured at 375×812, 390×844 and 430×932 browser viewports. Checks cover no horizontal overflow, loaded photos, visible Practice Mode, four-tab navigation/selected states, Clock In’s honest design-only dialog, Escape dismissal, active-job navigation, all five section routes, sample Continue Cleaning treatment, three fictional jobs, Completed’s empty state, distinct estimated earnings, fictional profile, deep-link refreshes, state reset on reload, no browser storage or service worker, route-manifest JSON, desktop 1440px layout, no JavaScript page errors and zero external runtime requests.

Full-page screenshots are also provided for all three mobile widths and selected section/tab screens. For full-page captures only, fixed bottom navigation is positioned at the document bottom so that it does not obscure the middle of the long screenshot. The `*-viewport.png` captures use the actual unmodified fixed navigation and original device viewport. No product CSS or functionality is changed by this capture-only setting. The live device clock in screenshots is the test machine’s time, not an attendance record.

The primary-button hover contrast issue found in a separate read-only review was corrected by retaining Graphite behind White text. CSS interface colors were reviewed against the exact five-color palette. This is not a full accessibility audit.

## Not performed / not implemented

No C2 cleaning workflow, camera, photo-library upload, media replacement/deletion, interrupted upload, failure submission, offline recovery, PWA installation, real-device permission, production security, backend integration, or deployment-provider acceptance test. These are deferred C2–C5 work, not implied by the C1 checks.

## Reproduce

With Node 22.12+ and npm installed:

```sh
npm ci
npm run build
python3 -m pip install playwright
python3 -m playwright install chromium
python3 qa/c1_smoke.py
```

The smoke script starts and stops a temporary production server on `127.0.0.1:3100`. Port 3100 must be available. Chromium’s OS dependencies may need installation on a clean Linux host. Python/Playwright is optional QA tooling, not an application dependency or hosting requirement.
