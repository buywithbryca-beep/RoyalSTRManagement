# Royal STR — client edition

A separate, portable four-page Royal STR company site. The existing production property pages, guest guides, Seton pages, original company page and earlier editorial opening are not changed by this edition.

## Pages

- `index.html`: a compact Luna-inspired magazine opening with the owner's original black-and-gold magazine-stack image and an integrated condensed ROYAL / gold italic STR title at its lower edge. The repeated left-side headline and separate oversized nameplate are removed. The image remains embedded byte-for-byte in its original aspect ratio, with no destructive crop; the hero is capped at 480px on desktop and 270px on mobile. Barlow Condensed, Newsreader italic and Manrope retain the mixed-font character. Alternating black/white editorial spreads, bespoke horizontal arrows and the existing connected enquiry form remain. No Showit template code, photographs, proprietary fonts or hosting are used.
- `services.html`: the approved eleven-step “What we do for you” content and original example media, adapted to Royal STR branding.
- `investor.html`: the approved **Seton investment example**, with the original two analysis reports, nine comparable listing links, video, disclosures, default-open Seton plan and unchanged 0/5/7% five-year gross-revenue calculations. Report 1's CAD 45,606 projection remains its sole baseline. These are not forecasts for Currie, Radium or another client's property.
- `portfolio.html`: Currie and Radium property introductions and enquiry links. The new original portfolio PDFs are **not public downloads**. Both contain private payout/account material; Radium also contains guest records and requires revenue reconciliation. Client-shareable derivative PDFs await the owner's explicit decision. No portfolio financial headline has been invented or copied into the site.

Future property and lead-funnel links have deliberately not been added. `source/site-content.json` leaves `futureFunnelLinks` empty.

This is a review edition, not a new production publication. Every page has `noindex,nofollow,noarchive`; these directives discourage indexing but do **not** provide access control. Do not put private information in a static page or public repository.

## Source and build

Editable templates, page fragments, shared CSS/JS and the content/media manifests are under `source/`. Homepage-only styles are in `source/luna.css`; the builder keeps them out of secondary pages. The previous opening template is archived at `source/reference-source/Client-opening-before-luna.template.html` and its full built version remains in Git history at `6adf607`. Original approved React/CSS/asset-manifest references and source snapshots are retained for traceability, not used as an additional hidden runtime. Font files, the original supplied magazine stack and the approved kitchen image are under `assets/`; font licences are under `licenses/` and embedded in generated HTML. `asset-sources.json` records provenance and checksums.

Run from `client-edition/`:

```sh
python3 build.py
python3 -m http.server 8080 --directory dist
```

Open `http://localhost:8080/`. The build uses Python's standard library only; no npm install, network request or builder account is needed. It writes the four HTML files at this folder's root and in `dist/`. Root copies refer to `dist/media/`; deployed copies refer to `media/`. Fonts and the homepage hero are embedded, but secondary pages/documents require the accompanying complete tree. A lone downloaded homepage HTML is not a replacement for the full site ZIP.

**Never delete `dist/media/` as a clean step.** It is the canonical store of 41 original approved media files, not disposable generated output. `build.py` checks their SHA256 values before building. Runtime images, fonts, video and approved Seton PDFs are local; they do not depend on a builder media CDN.

The optional browser checks and one-off migration helpers are documented in `qa/README.md`. The normal build does not require their development dependencies.

## Enquiries and backend

The existing approved Supabase project `xmyipuurzelvuzymimlq` and `royal-str-lead` Edge Function are reused without a new backend or provider. The public configuration is in `config.public.json`; the existing enquiry markup and submission handler are preserved. This edition does not introduce payments, automatic email, a newsletter, booking software or live pricing automation.

The full repository includes the existing backend function, migration and setup instructions under `../supabase/`. Critical form logic is not hidden in the builder platform. Keep that parent backend source when moving the site. If taking only this edition's folder, also retain the parent `supabase/`, `.env.example` and backend deployment documentation as a separate backend backup.

This folder's `.env.example` documents optional public build overrides and `PORT`. The builder reads process environment variables and does not automatically load `.env`. Private Supabase runtime variables are documented in the parent `../.env.example`; never embed a service-role key or hash secret in HTML or source control.

## Verification and release boundary

The four pages were checked at 320, 390, 768 and 1440 px for overflow, headings, hash targets, local fonts/images, menus and runtime errors. The services retain all eleven steps, the investor page retains nine comparables, and the Seton plan opens by default. Five-year arithmetic, original Seton PDF download hashes, download failure feedback and mocked enquiry error/retry/success paths passed. No live enquiries were created by QA. Generated screenshots, results and local dependencies are excluded from Git.

The repository backup is separate from publication. Review links are temporary; no production company domain has been changed. See `DEPLOYMENT.md` for exact separate-project Railway, Render and Vercel instructions, backend portability and suspension consequences. Portfolio document sharing and Radium revenue reconciliation remain open before a client release of those documents.
