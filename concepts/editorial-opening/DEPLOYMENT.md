# Royal STR editorial opening — separate deployment

This document applies only to the separate concept project at:

```text
concepts/editorial-opening
```

It does not change, replace, route, or deploy the existing standalone root page or backend. This is a cover concept and first-screen opening, not a full-page rebuild. The approach dialog is an overview only.

## Status and prerequisites

The concept source uses a Python standard-library `build.py`, a self-contained `source/index.template.html`, the approved enquiry form and submission script extracted unchanged, the approved public Supabase configuration, the existing kitchen photo, and locally embedded OFL Newsreader upright/Manrope fonts. The builder produces identical `index.html` and `dist/index.html`; `dist/` contains only the finished self-contained `index.html`.

The source, assets, builder and generated outputs are included. Offline responsive/dialog tests and mocked form retry/success checks passed at 320, 390, 768, 1024 and 1440 px without creating live enquiries. See `qa/README.md` to rerun them. Source backup is separate from publication: no live domain has been assigned and the existing company/property pages are unchanged.

Build locally from the concept root:

```bash
cd concepts/editorial-opening
python3 build.py
cmp --silent index.html dist/index.html && echo 'generated files are identical'
```

The builder uses Python's standard library only and does not auto-read `.env`. Optional public build overrides are documented in `.env.example`. Never supply private Supabase secrets to the build or browser.

## Vercel — Framework Other

Create a **separate Vercel project** for this concept. Do not point an existing root project at this folder.

- Repository: `https://github.com/buywithbryca-beep/RoyalSTRManagement`
- Branch: `main`
- **Root Directory:** `concepts/editorial-opening`
- **Framework Preset:** `Other`
- **Build Command:** none / leave empty
- **Output Directory:** `dist`
- Install command: none required

This uses the prebuilt `dist/index.html`; Vercel must not be configured to run a new build or to install a runtime dependency. Do not add service-role keys, hash secrets, or other private values to Vercel environment variables. Preview separately before any approved publication or domain attachment.

## Render — Static Site

Create a **separate Render Static Site** from the repository and `main` branch.

- **Root Directory:** `concepts/editorial-opening`
- **Build Command:** `echo 'Using prebuilt HTML'`
- **Publish Directory:** `dist`

Render serves the prebuilt self-contained page. No application server, runtime API, CDN, or private environment variable is required. Rebuild locally with `python3 build.py` after approved source changes and replace the generated files before deploying a new revision.

## Railway — separate static service

Create a **separate Railway service** rooted at `concepts/editorial-opening`. The included Dockerfile is intentionally minimal:

```dockerfile
FROM python:3.12-alpine
WORKDIR /site
COPY dist/index.html /site/index.html
CMD ["sh", "-c", "python -m http.server ${PORT:-8080} --bind 0.0.0.0"]
```

Railway supplies `PORT`; outside Railway, the documented fallback is `8080`. The service copies only `dist/index.html` into `/site` and runs Python's built-in static server. It does not build the concept, run Supabase, or add a new backend. Generate and preview a Railway domain separately; do not attach an existing production domain without explicit approval.

## Supabase and form boundary

The enquiry dialog/form uses the real previously approved Royal STR form and existing backend only. The browser may contain the approved public Supabase URL and publishable key, and it posts to the existing project `xmyipuurzelvuzymimlq` / `royal-str-lead` Edge Function. It must not contain `SUPABASE_SERVICE_ROLE_KEY`, `ROYAL_STR_HASH_SECRET`, or any other private runtime value. Those values are already documented in the existing `../../.env.example` and configured privately in Supabase; do not duplicate them here.

The static host is independent of the backend. Independently hosted or downloaded page assets continue to work while the owner-controlled Supabase project and Edge Function remain active. If Supabase is paused or unavailable, form submission cannot complete. If the chosen host or domain is suspended, the page cannot load there. Outgoing links to other sites remain independent and are not made self-hosting by this concept.

## Review, indexing, and backup caveats

Keep `noindex, nofollow, noarchive` pending approved launch. A live domain/publication is not part of this concept documentation. A ZIP download is not a permanent backup; preserve the repository/source pack and separately back up Supabase data and private runtime configuration using appropriate owner-controlled procedures.
