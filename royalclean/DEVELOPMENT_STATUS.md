# RoyalClean — Development Status

**Milestone:** C1 design and navigation only  
**Updated:** December 4, 2026  
**Project:** independent `/home/ubuntu/royalclean`

## Authorization and isolation

The user approved independent RoyalClean C1 and synchronization to `buywithbryca-beep/RoyalSTRManagement`, branch `royalclean-c1`, folder `royalclean/`. The original specification body is preserved after a separate latest-authorization note. No existing CasaConnect, PremiumStays, RoyalSTR pages, production routes or databases are changed. GitHub `main` is not the source-sync target.

Approval to build C1 is not acceptance of the design and does not authorize C2–C5.

## Implemented

- Mobile Today: fictional Maya greeting, live device display clock, locally bundled illustrative Willow Loft photo, fictional address, guest checkout, next check-in, cleaning time, Clock In design control and upcoming practice jobs.
- Honest Clock In dialog: no attendance timestamp/location, no notification or success claim. It opens a separately labeled active-job layout.
- Active-job design: compact hero, sample elapsed time/progress, Continue Cleaning sample state, and five Phosphor duotone section tiles.
- Rooms sample grid; Inventory, Report Issue, Purchases and Before You Leave navigation/layout only. No operational form fields or submissions.
- Today / Jobs / Earnings / Profile navigation, active states, mobile safe-area handling and desktop sidebar adaptation.
- Fictional job details, completed-job empty state, estimated CAD 240 clearly distinct from approved/paid amounts, and fictional profile.
- Exact five-color interface, bundled DM Sans/icons, local WebP photos and reusable SVG brand master. Photo sources are documented in `ASSET_SOURCES.md`.
- Read-only local fixture boundary `src/services/practice.ts`. No provider SDK, database, auth, secrets, API, app analytics, uploads or location calls.
- Portable Vite build, independent Node built-in static server, Docker and hosting configurations. Optional listener/toolchain settings are documented in `.env.example`.
- All authoritative docs and the unapproved conceptual backend contract retained; no actual RoyalSTR schema/API signatures invented.

## Actual verification

`npm run check` and `npm run build` passed. `qa/c1_smoke.py` passed 62 C1 checks against the production bundle served by the independent static server, producing 13 screenshots including 375×812, 390×844 and 430×932 Today viewports, active-job/Rooms/Jobs/Earnings/Profile screens and desktop 1440px. No page JavaScript errors or external runtime requests were observed. See `qa/c1-results.json` and `qa/README.md` for exact scope, reproduction and capture conventions.

Nine additional real-server HTTP checks passed: route GET, deep-link HEAD, WebP MIME, two missing-asset 404s, favicon 404, traversal 403, malformed-encoding 400 and unsupported-method 405. See `qa/server-results.json`.

A read-only source review found no C1 scope violations and one primary-button hover contrast issue, which was fixed by retaining Graphite behind White text. This is not a full accessibility audit or real-device acceptance test.

## Release evidence

Foundation source sync was verified at `a88c473f9a8c8c9258c291b638c279128c5d5337`. Full C1 upload and remote-tree verification are the current release step. This pre-upload status does not claim those writes have already occurred; the final handoff must identify the verified remote SHA. Manus checkpoints are separate from GitHub `main`.

The missing publish contract was corrected to `npm ci && npm run build`, output `dist`. Configuration success is not publication success. No independent Netlify, Vercel, Render or Railway deployment has been performed. Report Manus publication only from a successful receipt; Preview is not publication.

## Approval gate and deferred work

Working C1 and screenshots are prepared for presentation after source synchronization. **User design acceptance is pending. Stop before C2.**

C2 operational clocking, room completion/checklists/notes, inventory changes, issues, purchases, final review and submissions are not implemented. C3 media management, durable offline recovery and PWA installation are not implemented. C4 full workflow and real-phone tests have not been performed. C5 requires an approved existing RoyalSTR backend contract, permissions and retention/audit rules; none are assumed.

## Suspension and portability

An independently deployed copy uses bundled code, photos, icons and fonts with no Manus runtime dependency. Manus Preview and any Manus-hosted copy depend on the Manus account/service. GitHub and independent hosting/DNS accounts have separate availability requirements. Backend capabilities are not operational in C1, not services that would merely stop after suspension. See `DEPLOYMENT.md` for exact hosting instructions.
