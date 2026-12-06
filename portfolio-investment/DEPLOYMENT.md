# Royal STR portfolio investment page

The new standalone page is served at `https://premiumstays.vip/portfolio-investment`. The **Currie + Radium portfolios** entry appears in `/seton-social` desktop navigation, mobile menu, footer and the retained owner-edition section. No inbound links were added to other pages. The hub, Seton investment overview, Arbour investment overview, existing reports, guest guides and paused company edition are unchanged.

## Source and document copies

`index.html` is the complete production page: self-contained CSS, system fonts and native PDF links. There are no scripts, APIs, forms, authentication checks, packages or platform-hosted backend logic. Public file URLs point to the owner's existing RoyalSTR Supabase project, bucket `investor-portfolios`. This additive bucket permits public reads, caps each file at 30 MB, accepts only PDF and WebP, and has no anonymous upload or delete policy. Existing buckets and their policies were not changed.

The portable GitHub source folder also contains `source/index.template.html`, `site/media/`, `build.py`, `serve.py`, `Dockerfile`, and integration snapshots. `site/media/` is the canonical local asset folder and contains only the investor copies and cover previews, not either original private PDF. `build.py` verifies those four files and generates a complete `site/index.html` with local relative document/image URLs. The complete `site/` can run without Supabase or Manus. Original PDFs with private financial/guest appendices remain outside both the managed application and public GitHub.

Currie retains the supplied first six pages, excluding its private statement appendix. The Radium investor copy is freshly prepared from the owner's Complete PDF and retains supplied pages 1–5, including revenue momentum, while excluding private 2024 and 2025 guest booking/payout appendices (pages 6–7) and both embedded transaction-report attachments. Retained investor-page text and rendered pixels are identical to the previous published five-page investor copy. Profile details in the retained listing/review screenshots are removed. Financial figures and retained property content are otherwise preserved. These are client-shareable investor copies, not audited statements. Currie's July to November 2026 gross earnings are not annualized or combined with its separate annual projection; Radium's supplied 2025 gross revenue is labelled owner reported, not verified. Estimated values are not appraisals, and none of the figures is a guarantee or net-profit calculation.

The live Radium links use `Radium-Investor-Portfolio-Complete.pdf` to avoid reusing cached PDF bytes. Its native download filename remains `Radium-Investor-Portfolio.pdf`. The portable builder maps the versioned public object to the same existing local filename in `site/media/`; the updated five-page PDF is included locally and needs no Supabase service. The first page is unchanged, so the existing Radium cover is retained.

## Existing managed application

The additive Vite plugin `vitePluginRoyalStrPortfolio` serves the clean/slash/index.html routes during development and copies the standalone HTML byte-exact into `dist/public/portfolio-investment/index.html` during builds. Express serves the clean and slash route before the existing property fallback, adding `X-Robots-Tag: noindex, nofollow, noarchive`. Direct static `index.html` requests also have the noindex meta directive in the page.

The original application's existing commands remain `pnpm check`, `pnpm build`, and `pnpm start`. No dependency, environment value, Supabase credential or existing route metadata changes are required. Integration snapshots are provided for reference, not as a standalone backup of the entire older property application.

## Deploy independently on Vercel

1. Import `buywithbryca-beep/RoyalSTRManagement` into a **separate** Vercel project.
2. Root Directory: `portfolio-investment/site`.
3. Framework Preset: **Other**. Leave Install Command and Build Command empty. Output Directory: `.`.
4. Deploy the prebuilt static page. The two PDF files and cover previews are served from the same independent deployment.
5. If hosting on another domain, update canonical/OG URLs in `source/index.template.html`, run `python3 build.py` from `portfolio-investment`, and commit the regenerated `site/`. The return link deliberately goes to the existing Seton page; change it if migrating that page as well.

## Deploy independently on Render

Create a **Static Site** using the same repository. Root Directory: `portfolio-investment/site`. Build Command: `echo 'Serving the prebuilt investor library'`. Publish Directory: `.`. No install, secret or database is needed. Deploy and verify both PDF view/download links.

## Deploy independently on Railway

Create a separate service using the repository. Root Directory: `/portfolio-investment`. Use the included Dockerfile, which copies the prebuilt `site/` and runs the Python standard-library static server. Railway injects `PORT`; it defaults to 8080. Generate a domain, verify `/`, and test both PDFs. Do not repoint the production property domain to this separate library unless intentionally replacing its hosting.

For a local check, run `python3 build.py`, then `python3 serve.py` inside the source folder and open `http://localhost:8080/`. No network service is needed for the page's local photos and PDFs. The return-to-Seton link still requires that existing site to be online.

## Environment variables

No new environment variable or secret is introduced. The optional `PORT` used by the independent Python container server is already documented in the repository-root `.env.example`; static hosting needs none. No publishable or service-role key is embedded or required by this page. Supabase file URLs are ordinary public configuration in the HTML, not credentials. Existing application and company-form variables remain documented in their existing templates and deployment instructions and are not used by this page.

## Privacy and suspension consequences

The page is unlisted and marked `noindex,nofollow,noarchive`, but is **not password protected**. Anyone who receives the page or PDF URL can view and forward it. Search directives are not access control. Only the sanitized investor copies should be shared; do not upload the private originals to this bucket or repository.

If this cloud workspace or the Manus builder account is suspended, its development preview and managed hosting may stop. The original Seton page and its link depend on that original hosting, as do its existing platform-delivered assets; this addition does not migrate those older features. The new PDF files on the owner's Supabase account are not tied to the Manus account, so their direct links depend on Supabase remaining available. A separately deployed `site/` includes local copies of all four files and runs without Manus **or** Supabase; only its intentionally external Back to Seton link would fail if the old site stopped. No critical backend logic for this page is hidden in Manus. The paused company edition and its enquiry backend are not changed by this work.
