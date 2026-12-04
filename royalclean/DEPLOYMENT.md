# RoyalClean independent deployment

## Scope and approval boundary

RoyalClean's current build is an **isolated fictional practice app**, not connected production operations. It implements a device-only end-to-end cleaner journey: actual unverified clock/time/location, room checklists and original photos, relevant supplies, issue reports, purchases/receipts, final checks, Clock Out/immutable summary and a local QC/photo-management role demonstration. No attendance, notification, upload, approval or readiness is sent to RoyalSTR.

Practice clock/rooms/turnover persist with verified localStorage; actual photos use atomic IndexedDB metadata/original blobs. Confirmed work survives normal reload and reopening on the same origin/profile/device. Site-data clearing, browser eviction/private mode or changing host/device can remove or separate local work. Files which cannot enter device storage remain in memory with explicit warning and retry/discard/unload protection; overriding the warning with forced close can lose never-saved changes. There is no remote upload/backup promise.

The app-owned branded PWA starts/scopes at `/clean/`. Production builds include a safe empty offline shell, immutable bundled assets and explicit public fixture/icon whitelist; no API/auth/confidential property response is cached. Updates require explicit action and protect unsaved work. Custom manifest/vector/Apple/PNG/maskable assets are bundled. Real phone installation/camera/OS recovery still needs physical device acceptance.

**Release state:** automatic publication is off and this development version has not been published. Latest instructions authorize C2/C3/C4 and safe integration preparation; automated infrastructure remains future work, not a blanket development hold. The actual OPS source/PROJECT_STANDARDS/action-policy mapping is missing, as documented in INTEGRATION_FINDINGS.md. Production changes are listed individually in RELEASE_GATES.md with proportionate prerequisites. No production migration/live write was authored or applied. Source synchronization/checkpointing does not publish.

**No Netlify, Vercel, Render, or Railway deployment has been performed.** Obtain user approval before creating a hosting service, connecting a production domain, or attaching this app to any production system. In particular, use a **NEW standalone Netlify site only**: do not edit, relink, replace, or deploy to an existing Netlify/CasaConnect site. No live CasaConnect route has been changed.

## Source and toolchain

- Repository: `https://github.com/buywithbryca-beep/RoyalSTRManagement`
- Isolated source branch: `royalclean-c1`
- Application/source root within the repository: `royalclean`
- Verified foundation commit: `a88c473f9a8c8c9258c291b638c279128c5d5337`. This identifies the verified foundation, **not** a claimed final C1 release commit.
- Complete C1 source commit: `fcfbe0ef6acace827106f41ec1fced030086ddb9`. All 51 files were verified byte-for-byte against local source, assets, lockfile and screenshot evidence. A subsequent documentation-only commit records this verification; use the current `royalclean-c1` tip for the latest notes.
- The managed `main`/Manus checkpoint is separate; do not substitute it for this isolated source branch or merge it as part of deployment.
- Node.js **22.12.0 or newer**; npm **10.8.2**. Use Node 22 on hosts for consistency. `package-lock.json` must be committed; do not replace `npm ci` with an unpinned install during deployment.
- React 19, Vite 7, TypeScript; Vite base is `/`, build output is `dist`.

No application environment variables or secrets are required for local practice. The optional `PORT` and `HOST` variables configure only the Node static server. Host build settings such as `NODE_VERSION` are infrastructure settings, not application credentials. `.env.example` documents all listener/toolchain variables and optional future `VITE_SUPABASE_URL`/`VITE_SUPABASE_PUBLISHABLE_KEY` for the existing OPS project. These placeholders are not used by practice and do not activate a connection. No `.env` is required. VITE values are public bundle values; privileged keys must never be placed there.

## Clone, build, and run

Run this exact command from the directory where you want the repository cloned:

```sh
git clone --branch royalclean-c1 --single-branch https://github.com/buywithbryca-beep/RoyalSTRManagement.git && cd RoyalSTRManagement/royalclean && npm ci && npm run build && npm start
```

Use an account with repository access if GitHub requests authentication; never paste tokens into source files or deployment settings intended for public frontend code. If necessary, select npm 10.8.2 first with `npm install --global npm@10.8.2` in your Node environment.

Open `http://localhost:3000/clean/`. `npm start` runs `node serve.mjs`, **not** Vite's development server. From the application directory:

```sh
npm ci            # Reproducible dependency installation
npm run check     # TypeScript validation
npm run dev       # Development only, port 3000
npm run build     # TypeScript + production Vite build + content-versioned offline cache
npm start         # Serve the existing production dist directory
```

To change the production static-server listener:

```sh
PORT=8080 HOST=127.0.0.1 npm start
```

Defaults: `PORT=3000`, `HOST=0.0.0.0`. The listener binds all interfaces by default; terminate TLS at the hosting platform or a separately configured reverse proxy. The server contains no TLS or backend/API functionality.

## Routes and assets

The client owns `/clean/`, `/clean/jobs`, `/clean/earnings`, `/clean/profile`, `/clean/job`, `/clean/job/rooms`, `/clean/job/rooms/:roomId`, inventory/issues/purchases/final checks/summary, and `/clean/management`. Direct navigation and refresh require an HTML fallback for these client routes. The build base remains `/`, **not** `/clean/`: Vite-generated files are served at `/assets/...`, while illustrative photos from `public/clean/assets` are served at `/clean/assets/...`. DM Sans comes from the installed `@fontsource-variable/dm-sans` package and is bundled locally. Do not strip `public`, exclude font files, introduce a CDN font dependency, or rebase the build to `/clean/`.

`serve.mjs` uses only Node built-ins and serves only `dist`, resolved relative to the script rather than the shell working directory. It supports GET and HEAD, rejects malformed URL encodings and traversal attempts, checks symlinks remain within `dist`, and uses the index fallback **only for extensionless paths**. Missing asset URLs such as `.js`, `.webp`, `.woff2`, `.svg`, and `/favicon.ico` receive 404, never the app HTML. A built favicon is served normally with its MIME type; the server does not invent a favicon or use the SPA as one. Unsupported methods receive 405. Startup fails clearly if the build is missing or the port cannot be bound; request errors are handled without exposing filesystem details.

Index HTML and HTML route fallbacks have `Cache-Control: no-store`. Vite hash-named files under `dist/assets` have `public, max-age=31536000, immutable`; ordinary unversioned assets require revalidation. Deploy the complete build atomically where supported to avoid an old index referencing removed chunks.

## Hosting recipes — configurations only, not deployed

Always select `royalclean-c1`, confirm the source root is `royalclean`, and obtain user approval first. Do not attach production domains during a preview review. No host requires application credentials or backend environment variables.

### Netlify — NEW standalone site only

1. Create a **new** standalone site from the repository and select branch `royalclean-c1`. Do not select an existing site.
2. Base/root directory: `royalclean`.
3. Build command: `npm ci && npm run build`.
4. Publish directory: `dist` (relative to the base directory; repository-relative result is `royalclean/dist`).
5. Node: 22; npm: 10.8.2. Use `royalclean/netlify.toml` as the configuration file when needed. Its `base` is relative to the repository root; do not accidentally nest the base as `royalclean/royalclean`.
6. Review on the new platform preview hostname only after approval.

The supplied file rewrites `/clean` and `/clean/*` to `/index.html` with status 200, allowing existing static files to take precedence (`force = false`). It does not add a global catch-all or touch any existing CasaConnect route/site.

### Vercel — new project

- Source branch: `royalclean-c1`; Root Directory: `royalclean`.
- Framework: Vite; Node: 22.x (at least 22.12.0).
- Install Command: `npm ci`.
- Build Command: `npm run build`.
- Output Directory: `dist`.
- `royalclean/vercel.json` contains only the two SPA rewrite patterns `/clean` and `/clean/:path*`, both targeting `/index.html`.

Configure the project root in Vercel's project settings; `vercel.json` does not select a monorepo root. Do not add a site-wide rewrite that could capture unrelated routes.

### Render — static site

- Create a new **Static Site**, not a backend web service.
- Source branch: `royalclean-c1`; Root Directory: `royalclean`.
- Build Command: `npm ci && npm run build`.
- Publish Directory: `dist` (relative to that root).
- Node: 22.12.0 or newer.
- Rewrite `/clean` → `/index.html` and `/clean/*` → `/index.html`, action **Rewrite** (not Redirect).

`render.yaml` provides an optional static-site blueprint with these settings. Automatic deploys are disabled in the blueprint; importing it or manually deploying still requires user approval. Existing static files should be served before route rewrites.

### Railway — Node static service

- Create a new service from branch `royalclean-c1`; set service Root Directory to `royalclean`.
- Use Node 22+ (at least 22.12.0) and npm 10.8.2.
- Build Command: `npm ci && npm run build`.
- Start Command: `npm start`.
- Railway supplies `PORT`; leave `HOST` unset to use `0.0.0.0`. Do not hardcode the service port to 3000 when the platform provides one.

The Node server provides the SPA fallback; no separate Railway rewrite file or backend service is needed. If Railway detects `Dockerfile`, either intentionally select Docker deployment or intentionally choose its Node builder. Do not assume both build paths run.

### Docker — optional, app-root build context

From `RoyalSTRManagement/royalclean`:

```sh
docker build -t royalclean-c1 .
docker run --rm -p 3000:3000 royalclean-c1
```

The build context must be `royalclean`, not the repository root. The two-stage `node:22-alpine` image pins npm 10.8.2 for `npm ci` and `npm run build`; the runtime copies only `dist` and `serve.mjs`, runs as the non-root `node` user, exposes 3000, and defaults to `PORT=3000` / `HOST=0.0.0.0`. There are no runtime npm dependencies. `.dockerignore` excludes local environment files, credentials, dependency trees, and source-control metadata. Rebuild the image for source changes.

## Verification before sharing any host

After building the current practice version, run `npm start` and, in another terminal:

```sh
curl -I http://localhost:3000/clean/
curl -I http://localhost:3000/clean/job/rooms
curl -I http://localhost:3000/clean/assets/willow-loft.webp
curl -I http://localhost:3000/assets/definitely-missing.js
curl -I http://localhost:3000/favicon.ico
curl --path-as-is -i http://localhost:3000/%2e%2e/package.json
curl -i http://localhost:3000/%ZZ
curl -X POST -i http://localhost:3000/clean/
```

Expected for the Node server: route HTML 200 with `no-store`; an existing photo 200 with `image/webp`; missing `.js` 404; favicon 200 only if present in `dist`, otherwise 404; traversal 403; malformed encoding 400; POST 405. HEAD must return the same headers/status as GET without a response body. Check one actual generated `/assets/...` filename for immutable cache headers and test bundled font loading. Check the server from a non-project working directory as well if your process manager changes directories.

For each separately approved host, verify `/clean/`, refresh at `/clean/job/rooms`, inspect local image/font requests, and check route rewrites do not intercept unrelated paths. The requested static-host `/clean/*` rewrite patterns are broader than the Node server's extensionless-only fallback: confirm platform behavior for missing files (especially `/clean/assets/...`) rather than assuming it matches `serve.mjs`. The Node server's missing-asset 404 guarantee is not a claim about every provider's wildcard rule.

Before syncing or deploying, inspect the final repository/build for secrets, unintended `.env` files, production URLs, and unexpected network calls. No secret or production connection is included in these deployment files. Do not put secrets into frontend `VITE_*` values: those would be public build output.

## PWA hosting checks

Use HTTPS on any non-localhost host. Serve `/clean/manifest.webmanifest` with JSON/webmanifest MIME and `/clean/sw.js` as JavaScript, with revalidation/no-cache (not immutable long-lived worker cache). Existing host rules serve these real files before SPA fallback. Do not mount the worker at `/sw.js`, broaden its scope or replace another site's manifest/icon. The explicit cleaner manifest link wins over platform-generated metadata; no live platform PWA setting was changed for this local work.

`npm run build` calls `scripts/finalize-pwa.mjs` to derive a unique cache version from the built shell/assets/worker. Deploy the complete `dist`, including `/assets` code/fonts and `/clean` worker/manifest/icons/photos. Users need one successful online installation before offline shell navigation works; disconnected source files alone are not a first-run offline installation. The update UI waits for explicit reload and refuses unsaved work. Test normal install, offline deep routes/local evidence and an update on the actual host; proxy/security-header/caching behavior may differ from localhost.

Device work is bound to the website origin. Moving a deployment to a new hostname does not migrate existing localStorage/IndexedDB work. Finish or retain access to existing local practice records before a hostname change. No app data export/cloud synchronization is implemented.

## If the Manus account is suspended or unavailable

An **independently deployed** build continues to serve bundled code, photos, icons, fonts, local cleaner workflow and its scoped PWA from the selected host. There are no Manus runtime backend calls or hidden critical practice logic. Availability still depends on that host, DNS, deployed artifacts, host account/billing and browser storage/permissions.

The **Manus Preview and any Manus-hosted copy** depend on the Manus account/service. **GitHub source** is independent, subject to GitHub access/availability/billing. Local practice storage lives in the browser, not this cloud workspace. Workspace suspension does not erase an independently hosted browser's confirmed local data, but browser eviction or site-data clearing can.

Production auth/assignments, verified attendance/notifications, remote photo uploads/submission, Hospitable synchronization/review/readiness and earnings/payments are **not connected now**. They do not become unavailable because of suspension; they are already unavailable in this practice build. Real integration must reuse gshyqoxhlzlcscvpecah's existing OPS actions/roles/storage and server-held credentials. An authorized test identity and actual source/policy mapping are required beyond URL/publishable key. No second backend or operations engine was introduced.
