# RoyalSTR Deployment Guide

## Architecture

RoyalSTR is a React and Vite application with an Express production server. The Express server serves the built website and injects route-specific metadata for the public Calgary pages before the React application loads. This route-aware server is required if the clean Calgary URLs must present their own social preview cards.

The protected Currie guest guide uses the separately owned Supabase project for server-side PIN and opaque-link-token validation, private storage, and short-lived image URLs. No building-access detail, Wi Fi credential, guide document, or token is part of the public build. The website contains only the Supabase publishable project key needed to call the Edge Function.

## Build and Run Locally

Use Node.js 20 or newer and pnpm 10 or newer.

```bash
pnpm install --frozen-lockfile
pnpm check
pnpm build
pnpm start
```

The build writes the client to `dist/public` and bundles the route-aware Express server to `dist/index.js`. The server listens on the `PORT` environment variable when supplied by the host, otherwise it uses port `3000`.

## Required External Services

| Service          | Purpose                                                                                                                                            | Account ownership            | If unavailable                                                                                                                                                   |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Supabase         | Currie private guide validation, private guide data, signed visual delivery; Copperfield owner sign in, recommendations, and uploaded guide photos | RoyalSTR                     | The public website remains available, but the Currie private guide cannot unlock and the Copperfield owner editor cannot manage recommendations or upload photos |
| GitHub           | Source-code backup and deployment connection                                                                                                       | RoyalSTR                     | Existing deployment continues, but source synchronization and automated host rebuilds stop                                                                       |
| Public image CDN | Current public property photography delivery, including the Arbour Lake and Copperfield galleries                                                  | Manus hosted URLs at present | Public property imagery may not load after a Manus suspension until migrated to an independently owned CDN                                                       |

## Environment Variables

The current production server has one optional hosting variable.

| Variable | Required by                   | Purpose                                        | Example | Default |
| -------- | ----------------------------- | ---------------------------------------------- | ------- | ------- |
| `PORT`   | Railway or Render Web Service | The HTTP port supplied by the host for Express | `3000`  | `3000`  |

The Copperfield owner editor uses two browser-safe Supabase configuration values. The publishable key is safe in browser code only because Supabase Row Level Security policies restrict data changes and image uploads. Supabase service-role credentials are held only inside the Currie Edge Function environment and are never added to the website project, source repository, or browser bundle.

| Variable                        | Required by                                                  | Purpose                                       |
| ------------------------------- | ------------------------------------------------------------ | --------------------------------------------- |
| `VITE_SUPABASE_URL`             | Copperfield owner editor and published-recommendation loader | RoyalSTR Supabase project URL                 |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Copperfield owner editor and published-recommendation loader | Browser-safe Supabase project publishable key |

Set these in Railway, Render, or Vercel before building. Document a placeholder and explanation in `.env.example` through the environment configuration workflow before external deployment.

## Railway Web Service

Railway is the preferred external deployment target for the current source because it runs the existing Express server without architectural changes.

1. Push the current repository to the RoyalSTR GitHub repository.
2. In Railway, choose **New Project**, then **Deploy from GitHub Repo**.
3. Select the repository and branch.
4. Railway uses the committed `railway.toml` file. Its build command is `pnpm install --frozen-lockfile && pnpm build`, and its start command is `pnpm start`.
5. Do not define `PORT` unless Railway requires an override. Railway normally injects it automatically.
6. Wait for the `/` health check to report healthy.
7. Add `premiumstays.vip` in Railway custom domains, then point the DNS record as Railway specifies.
8. Before changing production DNS, run `curl -s https://YOUR-RAILWAY-DOMAIN/calgary-currie` and confirm the response contains the Currie title and Currie Open Graph image. Repeat for `/calgary-currie/neighbourhood` and `/copperfield`.

Once the domain points to Railway, the Express server will supply crawler-visible metadata for both clean Calgary URLs ahead of the React application. The private guide continues to use Supabase unchanged.

## Render Web Service

Render can deploy the same Express server as a **Web Service**.

1. In Render, choose **New**, then **Web Service**. Do not choose Static Site if you require route-specific Calgary social previews.
2. Connect the GitHub repository and select the deployment branch.
3. Set the build command to `pnpm install --frozen-lockfile && pnpm build`.
4. Set the start command to `pnpm start`.
5. Keep the service on a Node environment. Render supplies `PORT` automatically.
6. Confirm `/` is healthy, then use the temporary Render URL to verify the Currie and Copperfield metadata responses before assigning the custom domain.
7. Add the custom domain and complete the DNS instructions supplied by Render.

## Vercel

Vercel can deploy the client as a static Vite site, and the protected guest guide remains functional because access validation happens in Supabase. However, the current `server/index.ts` is a long-running Express server and does not run unchanged in Vercel’s serverless model.

For the current source, Vercel can serve all generated property and sample sharing documents, including Currie, before the SPA fallback. Preserve these route files and use filesystem-first routing as shown in the Seton section below. The Copperfield guest guide is an unlisted public route and needs no authentication backend. The protected Currie guest guide remains functional through Supabase. Do not configure Vercel to run `pnpm start`; the client output directory is `dist/public`.

## Static Hosts

Any static host can serve the public React experience and the Supabase-backed guest guide after `pnpm build`. Preserve the generated per-route `index.html` documents and serve existing files before rewriting unknown routes to `/index.html`. These documents provide route-specific crawler metadata without running React. Railway and Render Web Service additionally support the existing Express metadata handler.

## Supabase Guide Operations

The portable database migration and Edge Function source are in the `supabase/` directory. These are required for the Currie private guide. Copperfield’s guest guide remains intentionally unlisted but public; its optional owner editor uses Supabase Auth, the `public.copperfield_guide_places` table, and the public `copperfield-guide-images` Storage bucket.

For a clean Supabase project migration:

```bash
supabase db push
supabase functions deploy currie-guide-access
```

After migration, add an owner email to `public.copperfield_guide_owner_emails` and add the production `/copperfield-owner` address to Supabase Auth Redirect URLs. Full operational steps are in `COPPERFIELD_OWNER_EDITOR.md`. Include `20261103_copperfield_explore_photos.sql` after the owner and Explore editor migrations to enable the optional second image and caption fields on both recommendation tables. It has been applied to the existing RoyalSTR project; it does not change the Row Level Security policies. Transfer the intentionally public recommendation images into your independently owned Supabase Storage bucket and adjust their URLs when migrating projects.

Create the private storage bucket `currie-guest-guide-private`, apply the schema migration, add the private guide content directly in Supabase, and use the Supabase-managed `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` inside the Edge Function runtime. The active guest PIN and opaque guest token must be generated and stored only as bcrypt hashes. See `GUEST_GUIDE_ADMIN.md` for rotation procedures.

## Independence from This Workspace

The source, Express metadata logic, and Supabase Edge Function source are portable. An external Railway or Render Web Service continues working after this workspace is suspended if the following remain active: the GitHub repository, the external deployment, the RoyalSTR Supabase project, the domain DNS, and the image origins.

The present dependency to remove is the public Manus image CDN. Migrate public property images, including the Arbour Lake hero, gallery, community imagery, and the Copperfield public guest-guide visuals, to an independently owned CDN or Supabase Storage, update their URLs in the source, build, and deploy. Currie private guide images are isolated in the private Supabase bucket and are delivered only through short-lived signed URLs after server-side validation.

## Pre-Production Checklist

| Check                                    | Expected result                                                                                                          |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `pnpm check`                             | TypeScript reports zero errors                                                                                           |
| `pnpm build`                             | Client and Express bundle complete successfully                                                                          |
| `/calgary-currie` response               | Contains Currie title, canonical URL, and Currie Open Graph image on the route-aware host                                |
| `/calgary-currie/neighbourhood` response | Contains neighbourhood title, canonical URL, and Currie Open Graph image on the route-aware host                         |
| `/copperfield` response                  | Contains Copperfield title, canonical URL, and Copperfield Open Graph image on the route-aware host                      |
| Plain `/currie-guest-guide`              | Displays the manual Guest Sign In screen                                                                                 |
| `/copperfield-guest-guide`               | Opens the complete unlisted public guest guide, including guest operational details, with `noindex, nofollow, noarchive` |
| `/copperfield-owner` signed out          | Shows the passwordless owner sign in screen and `noindex, nofollow, noarchive`                                           |
| `/copperfield-owner` approved owner      | Can create, update, reorder, publish, hide, delete, and upload an image for a guest recommendation                       |
| `/currie-guest-guide`                    | Displays the manual Guest Sign In screen without an access link                                                          |
| Currie opaque `#guest=` guide link       | Opens the protected Currie guide                                                                                         |
| Private guide images                     | Are signed only after successful server-side validation                                                                  |

## Static Sample Guest Guide

`/sample-guest-guide` is a separate, presentation-only clone for **19826 45 St SE, Calgary**. It uses bundled static sample content, including sample-only WiFi and arrival details—not live guest credentials or access instructions. It performs no authentication or database reads or writes and adds no environment variables. Its photo uses the existing Manus media upload, not a new storage provider; typography uses system Georgia and Trebuchet MS with no new remote font dependency.

Railway and Render run this sample with the existing build and start commands above. Vercel can serve it as a static route from `dist/public`: preserve the generated `/sample-guest-guide/index.html` and serve existing files before the SPA fallback so its `noindex, nofollow, noarchive` metadata is retained. The Express server applies the same nonindexing treatment. Nonindexing is not access control; keep all sample content safe for public viewing.

Suspending this workspace stops the Manus preview, not an already running external deployment. External hosting remains subject to its existing service dependencies; in particular, existing Manus-hosted media may stop loading after suspension. Full GitHub synchronization remains blocked by the repository-not-found error. Login was explicitly deferred, so these local changes must not be treated as synced or externally deployed.

## The Seton Social Sample Experience

The separate sample comprises `/seton-social` (editorial landing page), `/sample-guest-guide` (interactive guest guide), and `/seton-investment-overview` (investor edition). The root and existing property routes are unchanged. All three sample routes use `noindex, nofollow, noarchive`; this discourages indexing, but is not authentication or confidentiality protection. The guest guide contains illustrative connection and arrival information only. Staged and proposed imagery is labelled.

The landing and investor page are ordinary React components with scoped CSS. Their source, financial calculations, and route metadata are included in the repository. No new API, database, form submission, remote font, or platform-managed backend logic is required by this sample. New images use the existing approved project media delivery; originals are preserved outside the build directory. The shared image and PDF URL manifest is `client/src/lib/setonSampleData.ts`.

**Railway:** use `pnpm install --frozen-lockfile && pnpm build` as the build command and `pnpm start` as the start command. **Render:** use the same commands in a Node Web Service. **Vercel:** use the same build command, set the output directory to `dist/public`, and preserve generated route files before the SPA fallback. A suitable filesystem-first rewrite is:

```json
{
  "buildCommand": "pnpm install --frozen-lockfile && pnpm build",
  "outputDirectory": "dist/public",
  "routes": [
    { "handle": "filesystem" },
    { "src": "/(.*)", "dest": "/index.html" }
  ]
}
```

Verify `/seton-social/index.html` and `/seton-investment-overview/index.html` remain in the deployed output. For clean URLs on a host that does not resolve directory indexes automatically, explicitly rewrite each of these paths to its own generated file before the general fallback. Confirm `curl -s https://YOUR-HOST/seton-social` returns its Seton title and hero image rather than another property's metadata. Supabase configuration is needed only for the existing production guide/editor features, not these static sample pages.

The sample introduces **no new environment variables**. Full account independence still requires migrating existing `/manus-storage/` image and report URLs to the owner's approved Supabase Storage or another explicitly approved origin. Replace URLs in the manifest and any page-local image collections, including investor comparable/example imagery. Without that migration, externally hosted HTML and interactions survive a workspace suspension, but Manus-hosted photos and documents may become unavailable. GitHub sync is still deferred and must be completed before claiming a GitHub-connected external deployment.

On December 1, 2026, the owner approved **unlocked investor access, like the existing investment overview**. The investor page and original BNBCalc/AirROI PDFs are therefore publicly readable by anyone opening their links, with no login required. This is not confidential access. The landing page prominently links the separate investor edition; search indexing is disabled on the sample pages. The PDFs are unmodified and have working original-view and fetch/blob download controls. BNBCalc remains the sole projection basis; AirROI is secondary context and is not blended into the calculations.

### Remaining environment-template item

No new configuration was added for Seton. A `.env.example` file was not present in the recovered project. Existing production variables are documented in this guide, but a managed configuration-generated `.env.example` is still required before treating the complete project as ready for a fresh external deployment. Do not copy live credentials into a source backup. This is a remaining portability item, alongside deferred GitHub synchronization and migration of Manus-hosted media.

### Seton service-value section and replacement Report 1

The owner service narrative is a static React component in `client/src/components/SetonServicesSection.tsx` with scoped CSS and an ordinary asset manifest at `client/src/lib/setonServiceAssets.ts`. It introduces no backend, API, booking automation or environment variables. Custom websites, apps, guest communication, pricing and cleaning coordination describe the offered service scope, not newly activated integrations in this sample.

Report 1 now points to the owner-supplied `Seton-Report.pdf` through `setonSampleData.ts`; its browser download remains named `Seton_Report_1.pdf`. The unchanged headline CAD 45,606 annual gross projection remains the calculator basis. The original file is served without edits. The supplied licence, fire plan, garbage map and design/unique-feature photographs are separately labelled examples from other properties, not Seton approvals or guest directions. For independent hosting, migrate these new media URLs as well as the existing manifests. Railway, Render and Vercel instructions above are unchanged. Deferred GitHub synchronization and the missing managed `.env.example` remain unresolved; this revision does not claim those are complete.

### Seton opportunity video and furniture example revision

The investor hero now reads **The Opportunity** and uses the owner-supplied `HeroVid.mp4` through the static `OpportunityVideo.tsx` component and `setonServiceAssets.ts` manifest. The published MP4 is a lossless stream-copy remux for fast-start playback, preserving the original 1280×720 video, 4.032-second duration and audio track. It plays muted and inline with native controls; reduced-motion viewers receive manual playback without looping, and a load failure shows the extracted poster with a direct video link. No video generation, streaming API or new provider is involved.

Service step 03 includes the supplied furniture-estimator screenshot as an uncropped, full-size-linked **other-project example**, not a live estimator or Seton quote. The indoor Before image is replaced by the supplied photograph with no obsolete blank-band mask. The owner cash-flow calculator and step 06 checkout-document example have been removed; the original report links, nine comparables and 0/5/7% five-year gross-revenue scenarios remain. The actual sample guest-guide checkout screen is unchanged.

For an independent deployment, migrate these video, poster and image URLs alongside the existing Manus-hosted assets. Original sources and delivery copies are retained outside the build in `/home/ubuntu/webdev-static-assets/seton-hero-update/`; export them before losing workspace access. Railway, Render and Vercel remain supported as documented above. This revision adds no environment variables or backend logic and does not resolve the previously deferred GitHub synchronization or managed `.env.example` item.

The “Think long term” image, now in Step 11, uses the unmodified owner-supplied `Marlu-Sold.webp` through `setonServiceAssets.realtor`. It is a static illustrative image, not evidence that the Seton property has sold. Its original is preserved outside the build in `/home/ubuntu/webdev-static-assets/seton-services/marlu-sold.webp`; migrate the new manifest URL along with the existing media for independent hosting. No backend, provider, dependency or environment variable was added.

### Creativity and pricing strategy

Step 07 emphasizes creativity in making the property unique. A dedicated Step 09, “Pricing strategy. Not just discounting.”, describes technology-supported pricing decisions in concise copy. Its image now uses the unchanged owner-supplied `Screenshot2026-12-01at5.24.08AM.webp`, replacing the earlier `Pricing-strategy.webp`. The service sequence has eleven steps: Grow is Step 10 and Think long term is Step 11. The pricing dashboard is an illustration, not a live dashboard, newly connected pricing service or verified Seton performance report. No pricing API/provider, automation or account integration was selected or activated. Migrate `setonServiceAssets.pricingStrategy` alongside the other media for independent hosting; its current source is preserved at `/home/ubuntu/webdev-static-assets/seton-services/pricing-strategy-replacement.webp`. Hosting commands and environment requirements remain unchanged.

Step 10 now contains the supplied listing-recognition collage and guest-rating/review screenshot, moved together from Step 09. Both are unchanged, full-size linked examples from another property, not Seton ratings or evidence of a pricing outcome. Their originals are preserved outside the build as `listing-recognition-example.png` and `guest-feedback-example.png` under `/home/ubuntu/webdev-static-assets/seton-services/`; migrate `setonServiceAssets.listingRecognition` and `setonServiceAssets.guestFeedback` with the other media. The original group heading, disclosure, links, dimensions and differing recognition/rating badges are retained and not combined into a new claim.

Step 01 now includes the supplied `FP-planning.jpg` as a full-content, full-size-linked planning example, explicitly not the Seton layout. The original is retained at `/home/ubuntu/webdev-static-assets/seton-services/floor-plan-planning-example.jpg`. Migrate `setonServiceAssets.planning` with the existing media before independent hosting. This adds no generated architectural drawing, backend, API or environment variable.

### Comparable photo correction

The King Bed near South Health comparable uses the owner-supplied `KingBed,5minSouthHealth,LocalCoffee,Patio.avif`, unchanged, with its original preserved at `/home/ubuntu/webdev-static-assets/seton-services/king-bed-south-health-comparable.avif`. Its former photo is reassigned to the neighbouring The Zen Den comparable at the owner's direction. Both image references are in `SetonInvestmentOverview.tsx`; include the new AVIF URL when migrating existing project media for independent hosting. All nine listing identities, URLs and metrics are unchanged. No new provider, backend or environment variable is added.

Step 02's native “See licence + fire plan examples” disclosure starts expanded on fresh visits and reloads. Readers can still collapse/reopen it with pointer or keyboard. Existing example images, document links and other-property/not-Seton-approval disclaimers are unchanged; this is a frontend default-state change only.

### Service copy and closer-look gallery cleanup

Visible service headings, chapter labels, paragraphs and captions no longer use hyphens or dash breaks. Sentence structure and punctuation preserve the service meaning and disclaimers; technical CSS classes, IDs, links and asset URLs are unchanged.

The landing-page Take a closer look spread now displays only the welcome tray and styling detail, removing the repeated living, kitchen and bedroom previews. All six original images remain in the lightbox, including the original room-photo entry points. An Open full gallery button provides direct access. The visible pair stacks on mobile and sits side by side on desktop; images and staging/inspiration disclosures are unchanged. No new media, provider, backend or environment variable is introduced.

### Monochrome sample guest guide

The `/sample-guest-guide` now matches the Seton magazine palette: white and neutral surfaces, black typography and inverse black panels, with black/white Lucide icons. Blue is limited to section accents, focus and return-link hover; burnt orange highlights the Maps action and concept notice. All utility colour slots use local CSS variables in `SampleGuestGuide.css`; source shadows are neutral. The active bottom tab and guide-menu tile have explicit monochrome states.
This changes only the sample frontend styling and selected-state accessibility attributes. Existing sample content, images, disclosures, address, Maps destinations, copy logic, hash navigation and all production guides are unchanged. No new service, provider, backend, dependency or environment variable is needed. Railway, Render and Vercel deployment instructions remain applicable. Existing deferred GitHub synchronization, missing managed environment-template and Manus-media migration/suspension caveats remain unchanged; this update does not make those dependencies independent.
