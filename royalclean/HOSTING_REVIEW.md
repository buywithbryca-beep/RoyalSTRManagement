# Hosting configuration review

Reviewed December 5, 2026. RoyalClean can be independently deployed to Railway, Render or Vercel. The reviewed source is a static Vite application with an optional dependency-free Node file server. No hosting service was created or deployed during this review. Existing landing pages, shared backend records and DNS are unchanged.

Vercel documents Vite builds and explicit SPA rewrites for deep links. The project must use the isolated branch `royalclean-c1` and application root `royalclean`; a `vercel.json` inside that root cannot select the root itself. Public Vite environment values must be available when the bundle is built. The existing scoped `/clean` rewrites are preferable to copying Vercel's site-wide catch-all example into a shared application. [1]

Render Static Sites support branch-specific builds, atomic deploys, redirects/rewrites and custom response headers. Render can automatically install dependencies before the supplied build command; setting `SKIP_INSTALL_DEPS=true` allows the project to explicitly run its pinned installation. Use a new Static Site, with the existing `rootDir`, `branch` and relative `dist` output in `render.yaml`. [2] Header rules can match route paths and wildcards; explicit worker and manifest revalidation rules are appropriate for unversioned PWA files. [3]

## Public OPS inputs and Railway build path

Railway detects a root Dockerfile and requires `ARG` declarations in the stage that consumes injected build variables. The reviewed Dockerfile previously had no such declarations; optional public OPS values therefore needed explicit build-stage arguments. The runtime remains only `dist` plus `serve.mjs`, with no application backend. Railway's isolated-monorepo root selects which files are built. Use service root `/royalclean`, Dockerfile `Dockerfile` within that root and the image's existing Node start command. [4] [5]

No new `railway.json` or `railway.toml` is supplied. Railway now documents Config as Code as deprecated and recommends Infrastructure as Code for new configuration. Its older reference and replacement guide give inconsistent legacy cutoff dates; this does not affect the recommended new-service dashboard/Dockerfile recipe, which uses neither legacy file. Adding project-wide infrastructure authoring is unnecessary for this requested review. [6] [7]

Vite replaces public environment values at build time and loads mode-specific environment files; existing process variables take precedence. Changing a host's runtime variable after an image/static bundle was built does not change that bundle. The preflight uses Vite's own `loadEnv` rather than an incompatible homemade parser. [8]

Supabase distinguishes application identity from authenticated user identity. A publishable key is browser-safe but does not prove a cleaner is assigned to a job; the existing authenticated session, grants and row/storage policies must enforce access. Secret/service role keys bypass row-level restrictions and must remain server-held. The new preparation slot accepts the existing `sb_publishable_` format only; it does not rotate or disable legacy keys in other apps. [9]

Supabase's Site URL is a shared default for confirmations/reset redirects. Do not overwrite it for this cleaner frontend without examining existing consumers. After the real auth callback is mapped and a hostname approved, add the exact cleaner redirect to the existing allowlist and preserve prior entries/defaults. Production should use exact redirect paths rather than broad preview wildcards. No callback route, auth setting or live source contract is invented or changed here. [10]

The settings have been reviewed against official documentation and local source. Live provider dashboards, CDN response behavior, container builds and Supabase authorization are not certified by this review. DEPLOYMENT.md specifies the checks required on any separately approved host.

## References

[1]: https://vercel.com/docs/frameworks/frontend/vite "Vite on Vercel"
[2]: https://render.com/docs/static-sites "Render Static Sites"
[3]: https://render.com/docs/static-site-headers "Render Static Site HTTP Headers"
[4]: https://docs.railway.com/builds/dockerfiles "Railway Dockerfiles and Build Variables"
[5]: https://docs.railway.com/deployments/monorepo "Railway Isolated Monorepo Deployment"
[6]: https://docs.railway.com/reference/config-as-code "Railway Deprecated Config as Code"
[7]: https://docs.railway.com/infrastructure-as-code "Railway Infrastructure as Code"
[8]: https://vite.dev/guide/env-and-mode "Vite Environment Variables and Modes"
[9]: https://supabase.com/docs/guides/getting-started/api-keys "Supabase API Key Security"
[10]: https://supabase.com/docs/guides/auth/redirect-urls "Supabase Auth Redirect URLs"
