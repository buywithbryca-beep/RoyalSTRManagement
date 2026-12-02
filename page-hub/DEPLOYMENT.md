# Royal STR Page Hub — deployment

The hub is one self-contained `index.html` with inline CSS/JavaScript and system fonts. It uses no backend, database, auth API, image service, analytics or runtime provider. Its direct links open existing `premiumstays.vip` pages in new tabs. No new service or environment variable is needed.

## Existing property site

The canonical source is `page-hub/index.html`. The additive `royal-str-page-hub` Vite plugin serves `/page-hub` and `/page-hub/` in development and copies the document to `dist/public/page-hub/index.html` after a build. The Express handler serves that same document for the clean route. Existing React routes, homepage, property files, guest access and backend are unchanged. The hub is not added to public navigation.

Run the existing application with Node 20+ and pnpm 10+: `pnpm install --frozen-lockfile`, `pnpm check`, `pnpm build`, then `pnpm start`. Publish the saved project checkpoint to make the new route available on `https://premiumstays.vip/page-hub`. A workspace preview is not a production publication.

## Independently host just the hub

The GitHub backup is `buywithbryca-beep/RoyalSTRManagement`, folder `page-hub`. The complete hub HTML works when downloaded and opened locally; links intentionally go to the existing production domain.

### Vercel

Import the repository into a separate project. Set Root Directory to `page-hub`, Framework Preset to Other, Install Command and Build Command to empty, and Output Directory to `.`. Deploy the prebuilt HTML. If hosting at the root of another domain, update the canonical, Open Graph URL and title metadata as appropriate; property-link destinations can remain unchanged.

### Render

Create a separate Static Site from the repository. Root Directory: `page-hub`. Build Command: `echo 'Using the self-contained hub'`. Publish Directory: `.`. No backend or package install is required.

### Railway

Create a separate service from the repository with root `/page-hub` and the included Dockerfile. Railway supplies `PORT`; the server defaults to 8080. Generate a domain and verify the document at `/`. Do not repoint the existing property service or production domain to this standalone hub deployment.

## Environment variables

The existing repository-root `../.env.example` already documents the optional container-serving variable, `PORT`. No new variable or secret is introduced by this hub. Static hosting needs no variables. The hub does not read browser or application Supabase credentials. Existing property-site variables and private Supabase configuration remain covered by the original application deployment guide; no values are changed here. The downloadable hub source pack includes the existing environment example for reference.

## Privacy and availability

The hub contains thirteen ordinary page URLs and no guest access token, PIN, Wi-Fi credential, private PDF or reservation detail. Currie and owner-entry links do not bypass their existing access checks. Copperfield's guest guide is currently unlisted but public, so anyone who can view this hub can find that URL. The hub is intentionally unlisted and has `noindex,nofollow,noarchive`, but those directives are not access control. Do not broadly distribute the hub if the guide URL should remain limited to guests and your team.

An independently deployed hub or downloaded HTML continues to load if this builder/workspace is suspended. A workspace preview stops. Links only remain useful while `premiumstays.vip` and its linked services remain available. This hub does not migrate the original property pages or their existing image/auth/storage dependencies.

## Backup and integration

The GitHub `page-hub` folder contains the full standalone hub source, deployment instructions, Dockerfile and regression test; the existing repository-root `.env.example` remains unchanged. `integration/` preserves the updated original Vite and Express files for exact route-integration reference. Those integration files are not a standalone copy of the entire pre-existing property application; do not replace another application with them without its original dependencies and source.
