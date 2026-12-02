# Royal STR client edition — independent deployment

This vanilla HTML/CSS/JS edition can deploy independently to **Vercel, Render or Railway**. Create a separate hosting project/service; do not point the existing property-site service or domain at this directory. The source backup is not a claim that a new production company site has been published.

The four-page review is tested. The two newly supplied portfolio original PDFs remain private and are not in this source tree; do not add them unchanged. Obtain approval for client-shareable sanitized derivatives and reconcile Radium's revenue before using financial headlines from it. Existing approved Seton reports are already in the local media tree and remain explicitly Seton-only examples.

The new magazine-stack homepage uses the owner's supplied original image embedded locally and an original Luna-inspired HTML/CSS layout. It does not require Showit, Gamma or another image service at runtime. No new backend, environment variable or hosting dependency was added. Existing services, investor and portfolio page files remain byte-identical to the previous approved edition.

## Deploy from GitHub

Use `buywithbryca-beep/RoyalSTRManagement`, branch `main`, with **Root Directory `client-edition`**. The prebuilt output is `dist/`. If using the standalone client-edition ZIP instead, extract it and use its `client-edition/` folder as the project root. No package install is required for hosting.

Do not run a clean command that removes `dist/` or `dist/media/`. The media directory is canonical checked-in source material, not disposable generated output. Copy the entire `dist/` tree; a single `index.html` does not include the secondary-page media and documents.

## Vercel

1. Add a new Vercel project and import the repository.
2. Set **Root Directory** to `client-edition`.
3. Set **Framework Preset** to `Other`.
4. Override **Build Command** to empty, **Install Command** to empty and **Output Directory** to `dist`.
5. Deploy the checked-in prebuilt files, then test `/`, `/services.html`, `/investor.html`, `/portfolio.html`, the two Seton report downloads and the enquiry dialog on the resulting HTTPS URL.

No Vercel-specific API, function or database is required. Keep this as a separate project until you choose a permanent company domain.

## Render Static Site

1. Create a new **Static Site** and connect the repository/branch.
2. Set **Root Directory** to `client-edition`.
3. Set **Build Command** to `echo 'Using prebuilt files'`.
4. Set **Publish Directory** to `dist`.
5. Deploy, then check the same four pages, downloads and form.

The build command is intentionally a no-op. Render supplies HTTPS and static-file delivery; no Render database or backend service is required.

## Railway

1. Add a new service from the repository; do not modify the existing property-site service.
2. Set the service root to `/client-edition` and use its checked-in `Dockerfile`.
3. Set **Healthcheck Path** to `/` if a health check is requested.
4. Generate a public domain. Railway normally injects `PORT`; the container defaults to `8080` otherwise.
5. Deploy and check the same four pages, downloads and form on the HTTPS URL.

The included Dockerfile is:

```dockerfile
FROM python:3.12-alpine
WORKDIR /site
COPY dist/ /site/
CMD ["sh", "-c", "python -m http.server ${PORT:-8080} --bind 0.0.0.0"]
```

`.dockerignore` allows all of `dist/**`, including media. Python's standard-library server is a minimal portable serving option; a dedicated static host such as Vercel or Render is preferable for larger public traffic. No platform backend is involved.

## Build locally after editing

From `client-edition/`:

```sh
python3 build.py
python3 -m http.server 8080 --directory dist
```

Visit `http://localhost:8080/`. `build.py` uses Python's standard library only, validates canonical media hashes, embeds the local fonts/hero and writes root and `dist/` page copies with the correct relative paths. It does not fetch external assets or erase media. Commit the refreshed HTML files along with source changes before using the prebuilt deployment settings above.

Optional browser-test setup is in `qa/README.md`. Test dependencies are not part of the runtime or hosting build.

## Environment variables

Defaults are in `config.public.json`; no frontend hosting variable is required for the existing approved configuration. Optional public build overrides are documented in this edition's `.env.example`:

- `ROYAL_STR_SUPABASE_URL`: approved Supabase project URL.
- `ROYAL_STR_SUPABASE_PUBLISHABLE_KEY`: approved browser publishable key, never a service-role key.
- `PORT`: container HTTP port; normally injected by Railway and irrelevant to static hosts.

The builder reads process environment variables, not an automatically loaded `.env`. To use a changed value, export it in your shell before `python3 build.py`, then commit/deploy the resulting static files. Public values are embedded in HTML and must never be treated as secrets.

Existing private Supabase runtime variables are documented in the repository-root `../.env.example`: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ROYAL_STR_PUBLIC_KEY` and `ROYAL_STR_HASH_SECRET`. They belong only to the Supabase Edge Function environment, not Vercel/Render static variables, HTML, GitHub or public build configuration. Supabase normally supplies the first two automatically.

## Backend backup and recovery

The existing approved form posts to `https://xmyipuurzelvuzymimlq.supabase.co/functions/v1/royal-str-lead`. The repository includes the full function, migration and recovery guidance under `../supabase/`, and the root `../DEPLOYMENT.md` covers backend setup. Keep the **full repository/source ZIP**, not only `client-edition/dist`, for a complete frontend-and-form-code backup.

For a replacement Supabase project, follow `../supabase/README.md`: apply its migration, configure the documented private runtime settings, deploy `royal-str-lead` with the documented function configuration, then update this edition's public URL/key and rebuild. Do not casually rotate the hash secret, as this changes duplicate/rate-limit fingerprints. Database contents, enquiry records and deployed private secret values are not part of a public Git backup; export/back them up privately from the owner's Supabase account. No new Supabase project or secret rotation is performed by this edition.

## If the workspace or builder account is suspended

An independently deployed copy of this edition continues serving its local HTML, fonts, photos, video and Seton PDF reports. It does not call a builder API or builder media CDN at runtime. Its source and deployment files remain in GitHub and the downloaded source ZIP.

The temporary workspace review URL would stop, and further builder-assisted editing would be unavailable. The website can still be edited and rebuilt with Python on another computer. If this is never independently deployed, a preview link alone will not keep it online.

Enquiries continue only while the owner's Supabase project/function and destination host remain available. If Supabase is paused/suspended or its function fails, the static pages still load and the form shows retryable failure feedback, but new enquiries are not saved. The edition does not provide automated email delivery.

Outgoing “sample guest app” and “custom website sample” links intentionally use the existing `premiumstays.vip` production site; the process link uses `bnbmanagement.ca`. Those external destinations have their own hosting dependencies. They could fail if those services are unavailable even while this company site remains online. This source pack does not migrate or alter the production property pages or their private guest guides.

## Before public client release

Keep review `noindex,nofollow,noarchive` directives until you intentionally approve public indexing. They are not security controls; anyone with a review URL can load its public files. Never upload private payout/guest records under the assumption that a noindex tag protects them.

Confirm portfolio document-sharing approval, Radium reconciliation, Seton-only labels, local media delivery and the chosen company domain. Future property/funnel links remain intentionally unconfigured. After independent deployment, make one owner-authorized real enquiry on the chosen HTTPS origin and verify its saved row in Supabase; automated QA used mocked requests and created no live leads.
