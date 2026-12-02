# Royal STR — portable standalone company page

This source pack is separate from the existing React property website. The company HTML has not replaced a property route or been assigned a live public domain. The existing Currie/Copperfield guest-guide source, data, functions and policies are unchanged.

## Current status

The revised design uses a black perimeter frame, ivory/white/black sections, high-contrast mixed-weight black-and-gold typography **without a period after ROYAL STR**, the softer supplied kitchen hero, three working story tiles, compact services/FAQ and a real owner enquiry form.

The form is connected to the existing owner-controlled **RoyalSTR Supabase project**, reference `xmyipuurzelvuzymimlq`. A real browser submission was saved and verified, retrying did not duplicate it, invalid submissions were rejected, private-access permissions were checked and only the task's labelled synthetic test rows were removed. No notification email or autoresponder is configured; enquiries are stored privately in Supabase.

The designated full-source repository is [buywithbryca-beep/RoyalSTRManagement](https://github.com/buywithbryca-beep/RoyalSTRManagement), branch `main`. It contains the standalone frontend, original used assets, builder, Supabase backend source, migration, environment template and deployment documentation. The repository is public; no private runtime key, guest information or enquiry data belongs in it. Source backup is not a backup of live database records or Supabase runtime secrets.

## Open, edit and rebuild

Open `index.html` directly in a modern browser. All four original photos, two font files, CSS, JavaScript and license notices are embedded. Design, story dialogs, navigation and FAQs work offline. Form submission needs internet access to Supabase. Other property/contact links need internet access to their destinations.

Edit `source/index.template.html`, then run:

```bash
python3 build.py
```

Only Python 3's standard library is required. The builder regenerates identical `index.html` and `dist/index.html` files. `config.public.json` contains only the existing public project URL, publishable key and function name. It contains no service-role secret. Optional process-environment overrides are `ROYAL_STR_SUPABASE_URL` and `ROYAL_STR_SUPABASE_PUBLISHABLE_KEY`; the builder does not automatically read a `.env` file.

Serve only `dist/` on a static host, not the editable source-pack root. On Railway the included container copies only the final HTML into its web root. Backend source, migration and independent deployment instructions are in `supabase/`.

## Vercel — supported

1. Extract this pack into a separate repository/folder. Import it as a new Vercel project or run the Vercel CLI from its root.
2. Choose framework preset **Other**. Leave the build command empty and set **Output Directory** to `dist`, using the included prebuilt `dist/index.html`.
3. No application runtime environment variables are needed on the static host: the public configuration is already embedded. Do not add a service-role key to Vercel for this page.
4. Preview before publishing or attaching a domain. For subsequent edits run `python3 build.py` locally and commit both generated HTML files.

CLI option: install `npm install -g vercel`, run `vercel`, set the settings above, then use `vercel --prod` only when ready to publish. If using a build image with Python, the optional build command can be `python3 build.py` with the same `dist` output.

## Render — supported

1. Use the `buywithbryca-beep/RoyalSTRManagement` repository and its `main` branch, including the prebuilt `dist/index.html`.
2. In Render choose **New > Static Site**, select the repository and branch.
3. Set **Build Command** to `echo "Using prebuilt HTML"` and **Publish Directory** to `dist`.
4. Deploy as a separate site. No runtime server or application environment variables are required. Rebuild locally and commit `dist/index.html` after edits.

## Railway — supported

1. Use the `buywithbryca-beep/RoyalSTRManagement` repository and its `main` branch, including the generated root `index.html`.
2. Create a separate Railway service from that repository. The supplied `Dockerfile` is detected automatically.
3. It uses Python 3.12 Alpine, copies only `index.html` to `/site`, and runs `python -m http.server ${PORT:-8080} --bind 0.0.0.0`.
4. Generate a Railway public domain and preview before changing an existing custom domain. Railway supplies `PORT`; outside Railway the default is 8080.

All three hosting options use the same independently deployed Supabase endpoint. No builder-hosted API, media CDN, font CDN, third-party analytics, maps, booking engine or remote JavaScript library is required by this page.

## Supabase backend and environment variables

See `supabase/README.md` for the private table, permissions, migration, endpoint contract and redeployment steps. Everything critical is included as source; no critical lead logic is hidden in the builder platform.

The Edge Function uses `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, supplied automatically by Supabase, plus `ROYAL_STR_PUBLIC_KEY` and `ROYAL_STR_HASH_SECRET`, configured privately in Supabase for this function. All variables and their roles are documented in `.env.example`. Never copy the service-role key or HMAC secret into HTML, public configuration or GitHub. Keep the HMAC secret stable when redeploying this project.

The browser sends only to `https://xmyipuurzelvuzymimlq.supabase.co/functions/v1/royal-str-lead`. Its public publishable key is not visitor identity and does not grant lead-table reads. The anonymous intake endpoint permits cross-origin, credential-free requests so downloaded HTML and independent hosts can submit. Server validation, honeypot checks, atomic rate limits and idempotent retries apply regardless of host.

## Where the owner sees enquiries

Open [the private enquiries table](https://supabase.com/dashboard/project/xmyipuurzelvuzymimlq/editor/18276?schema=royal_str_private) while signed in to Supabase. It is `royal_str_private.leads`, accessible to project administrators, not to website visitors or ordinary authenticated guest/editor users. A SQL fallback is included in `supabase/README.md`.

Consent text/version and a server timestamp are stored. No newsletter signup, new auth account or email notification is created. Leads remain until an authorized administrator removes them. Confirm an appropriate retention policy and final privacy information before a public marketing launch.

## Updating the GitHub source

This repository was empty before the company-page source was added. The existing production React property's repository and remote configuration were not changed. For subsequent edits, use a fresh clone or your existing working copy:

```bash
git clone https://github.com/buywithbryca-beep/RoyalSTRManagement.git
cd RoyalSTRManagement
# Edit source/index.template.html or the relevant backend source.
python3 build.py
git add .
git commit -m "Update Royal STR company page"
git push origin main
```

Full backend source, public config and licenses belong in the source sync; `.env`, runtime secrets, dependencies and local QA screenshots do not. Source publication does not itself host the company page or redeploy Supabase: this pack adds no GitHub Actions workflow. If you later enable automatic deployments, review their destination and migration behavior first. The live database already has the lead migration applied; do not run its create-table statements again against that existing project. The supplied photos require appropriate usage rights.

## If the workspace or builder account is suspended

A downloaded or independently hosted copy retains its embedded photos, fonts, layout and interactions. The lead form also continues working if the separately owned Supabase project and Edge Function remain active. It does not call a builder API or depend on this task's temporary transfer URLs. Save the ZIP outside the task; the download link itself is not a permanent backup.

If Supabase is paused, its keys/secrets/function are disabled, or its database is unavailable, new lead submission stops. The form preserves entered details and displays an error instead of false success. If your chosen static host/domain is suspended, the public page will stop loading there. Outgoing `premiumstays.vip` and `bnbmanagement.ca` links depend on those separate sites; this work does not make the existing React site independent.

## Public launch checklist

Choose the destination domain/path and canonical URL before changing a live domain. The review HTML still has `noindex, nofollow, noarchive`; this prevents indexing requests, not access. Add route-specific social metadata and update robots when public indexing is desired. Confirm company/service details, any required real-estate brokerage disclosures, property links, final privacy notice and retention terms.

The story titles are editorial hooks, not verified income case studies or client testimonials. No guaranteed revenue/returns, made-up customer result or management fee is introduced. Luna was used only as broad design inspiration; no Showit template code, photographs, license or subscription was integrated.
