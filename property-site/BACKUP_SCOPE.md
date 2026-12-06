# Production source baseline — backup scope

## Baseline and purpose

This directory is the complete approved **production build-source snapshot before the new Seton contact form**, prepared on December 6, 2026, from `/home/ubuntu/555w7th-listing` at production Git HEAD:

```text
cfbdf8007ef988dc70214519b01132e8764c3222
```

The production working tree was clean when copied. The owner authorized a public source backup in `buywithbryca-beep/RoyalSTRManagement`. This local preparation does not itself constitute a GitHub commit, push, deployment, or live-site change. The existing repository-root applications remain separate and were not overwritten.

The snapshot contains **175 production-tracked files** plus this scope document: **174 copied files are byte-for-byte identical to the baseline**, and exactly one required source module has the two authorized placeholder substitutions described below. All application code and imports are retained. This is a source backup, not a database backup or a fully independent archive of all website media.

## Included build and public-delivery inputs

- Complete `client/src/`, including every page, component, style, hook, context, utility, data module and the configuration test; `client/index.html`; `server/index.ts`; and `shared/`.
- `package.json` together with `pnpm-lock.yaml`, the referenced `patches/wouter@3.7.1.patch`, the complete current `vite.config.ts`, both TypeScript configs, `components.json`, formatting/ignore files, and `railway.toml`.
- All tracked production Supabase Edge Function and migration source plus `supabase/README.md`, isolated under this directory's `supabase/` rather than the unrelated repository-root backend.
- The six assessed `page-hub/` source/setup files, including its directly consumed `index.html`; and `portfolio-investment/index.html` plus its deployment guide. The Vite metadata, hub and portfolio plugins remain unchanged.
- `client/public/robots.txt`, the public FIFA owner report HTML, and all nine owner-approved public delivery documents in `client/public/owner-docs/`: six PDFs and three XLSX workbooks. They remain unchanged. No unrelated originals, private appendices or outside-project assets were introduced.
- `DEPLOYMENT.md`, `ENV_REFERENCE.md`, the two Copperfield administration/setup guides, `GUEST_GUIDE_ADMIN.md`, `GUEST_LINK_ACCESS_MODEL.md`, `CALCARY_CANONICAL_URLS.md`, and `CALGARY_SHARING_PREVIEW.md`.

All other existing owner-approved deliberately public guest content is preserved unchanged. An unlisted or nonindexed route is not access control.

## Authorized copy-only Wi-Fi placeholders

The required `client/src/lib/copperfieldGuestGuideData.ts` module is included, not omitted. Only its actual Wi-Fi SSID and password string values were replaced in this backup:

| Existing source field | Backup placeholder |
| --- | --- |
| `wifi.network` (the existing SSID field name) | `DEPLOY_REPLACE_WITH_COPPERFIELD_WIFI_SSID` |
| `wifi.password` | `DEPLOY_REPLACE_WITH_COPPERFIELD_WIFI_PASSWORD` |

These are obvious **deploy placeholders**, not functioning connection details. The existing `network` property name, types, exports and all other source content are preserved. No actual Wi-Fi value is reproduced in this document. No value was changed in production, the live guest guide, a database or any environment file. Any later deployment must deliberately resolve these placeholders through an owner-approved workflow; deploying this snapshot unchanged will display the placeholders in that guide.

## Excluded material

The copy used the assessed tracked-file allowlist. It excludes nested Git history/metadata, dependencies and dependency symlinks, caches, build outputs, logs, screenshots/previews/test-run artifacts, private originals, archives, runtime databases, real environment files, secret files, `.npmrc`, unnecessary `.gitkeep` files, `template.json`, and `client/public/__manus__/` debug delivery artifacts. No `.env.example` was created, copied or edited; the parent environment-configuration workflow owns that separate requirement.

Nineteen baseline-tracked files were deliberately excluded: the two unnecessary `.gitkeep` files; the debug collector delivery script; `template.json`; the old template `README.md`; `todo.md`; both `ideas*.md` files; the SEO strategy/design document; and the historical diagnosis, deployment, verification, asset-upload and QA notes. Useful production setup documentation listed above was retained. Internal audit helpers and complete changed-file listings are not part of this source snapshot.

The development config is preserved rather than redesigned: it still injects a request for the omitted debug collector outside production mode. That development-only request can be missing until a later authorized tooling change; the collector is not required for production delivery.

## Build root and toolchain

Configure an external host's **repository/application root as `property-site`**. This is the build directory, not a `/property-site/` website URL prefix. Do not use the repository-root standalone Python Dockerfile or root-company application config for this React/Express application. On Railway select this directory's `railway.toml` as the config context.

Use **Node.js 22.12 or newer** and the package-manager pin **pnpm 10.4.1** recorded with integrity in `package.json`. Install build devDependencies and preserve the lockfile, package patch and override settings. Do not substitute a newer arbitrary pnpm merely because it is installed globally.

From the configured application root, the intended commands are:

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm build
pnpm start
```

The production build writes the client and generated route HTML into `dist/public` and the Express bundle into `dist/index.js`. Express externalizes packages and still needs its runtime dependencies installed. Railway/Render Node services can use `pnpm start`; Vercel/static hosting publishes `dist/public` and must preserve generated route files before the SPA fallback, rather than running the long-lived Express start command unchanged.

This copy task verified required source/build inputs and **178 local source import resolutions**, with none missing. It did **not** run an install, type check, build, clean-room deployment or live-site test. The earlier assessment's successful type check is not a new verification of this copy. The pre-existing missing `/favicon.svg` is not supplied here. The unused `@assets` alias still points at absent `attached_assets`; no checked source import uses it.

## External media: explicit portability limitation

**This source snapshot is not fully media-independent.** Existing `/manus-storage/` images, PDFs and video remain external dependencies; their URLs are preserved and the files were not downloaded or migrated. The assessment counted 166 distinct literal storage paths, not a complete downloaded media inventory. Absolute URLs on `premiumstays.vip` additionally depend on that domain and its existing storage delivery route.

The current Vite storage proxy is development-only and uses managed Manus runtime configuration. The copied Express production server has no equivalent storage proxy, and there is no bundled `client/public/manus-storage/` tree. On a separate Express host, missing same-origin media paths can fall through to SPA HTML instead of returning media; a successful build does not resolve this. Do not copy Manus runtime secrets or claim working independent public imagery/documents based on this source backup. Media migration and URL rewiring require separate authorized work. Existing standalone sanitized media elsewhere in this repository is not wired into every production path and does not prove full-application coverage.

Google Fonts, optional analytics, maps, booking/outbound links, existing canonicals and domain-specific return links also remain external dependencies or configuration considerations. The unchanged HTML includes optional analytics placeholders; leaving them unset can produce a broken analytics request. Platform-specific Vite/runtime tooling is retained as baseline source; a fresh registry install and independent build remain to be demonstrated, not assumed blocked by authentication solely from package names.

## Database, backend and configuration scope

This backup includes Supabase schema/migration and function **source only**. It does not back up live database rows, private guide content, private Storage buckets, Auth users, redirect URLs, owner allowlists, deployed-function state or runtime secrets. The owner-controlled Supabase project and its separately deployed functions remain service dependencies. Public Supabase project URLs and publishable keys are intentionally browser-readable configuration, not private credentials. No service-role key should ever be added to this directory or browser code.

Production has no tracked Supabase `config.toml`; a fresh CLI deployment requires separate initialized/linked configuration or the documented SQL/editor procedure. The repository-root company's backend settings are not an automatic replacement. The new Seton contact form, its future provider configuration and any later environment template are not implemented in this baseline.

## Signature review and documentation caveats

The local signature scan covered all copied text source/configuration/documentation, extracted text from the six approved owner PDFs, and XML/relationship contents of the three approved owner workbooks. It looked for credential-bearing literal assignments, private-key headers, common secret-token patterns, credential-bearing connection URLs and nonpublic/service-role JWTs. Deliberately public Supabase keys, SQL role keywords, variable names, example/sample credentials and the two clear placeholders were not reported as real credentials. **No additional real potential credential was identified by that signature scan.** The original Wi-Fi strings were also checked for absence in copied file bytes. This is not a comprehensive binary/embedded-object forensic review, remote secret audit or Git-history audit; no history was copied.

The copied `DEPLOYMENT.md` and `ENV_REFERENCE.md` are historical baseline documentation, not a current release certification. Read actual code and this scope first. In particular:

- Their generic Node 20+/pnpm 10+ guidance is superseded here by Node 22.12+/pnpm 10.4.1.
- Older deferred-GitHub/authentication and deployment-status statements are historical and do not prove current sync or release status.
- Claims that all photos work without configuration or that changing a few media paths makes the entire site independent are too broad; the media and service limitations above remain.
- No actual `vercel.json`, production root Dockerfile or Render config is provided by this snapshot; a documentation example is not an installed host configuration.
- A source copy does not establish a database backup, successful frozen install, production build, independently functioning media, or a completed deployment.

No production files, existing repository-root files, Git index, commit, remote or live deployment were modified by this preparation.

## December 6 contact email release addendum

The sections above describe the pre-form baseline preparation, not the current release. This directory now includes the Seton contact component/styles and scoped page integration, both email-enabled Supabase functions, shared helper/tests, initial company schema, two additive notification migrations, and `supabase/config.toml` for the two contact endpoints only. Existing guest functions/source remain unchanged. The current environment template is `.env.example`; current setup and notification operations are in `DEPLOYMENT.md`. Root and property-site email handler/helper sources are aligned.

The two new migrations/functions were deployed to the existing approved project. Real labelled Seton and company tests returned provider acceptance; the owner confirmed both arrived. Same-ID retries did not resend. TypeScript, 33 backend tests, production build and scoped mocked mobile/desktop UI checks passed. These do not establish an independent clean-room frozen install or full media migration. Wi-Fi placeholders remain backup-only; the 166-path media limitation remains. No credentials, live database records or account backup are included.
