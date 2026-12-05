# Hosting and existing OPS preparation

## Portable build

Keep a pinned lockfile, declared Node/npm versions and reproducible installation. Commit the application assets/fonts; do not depend on a builder filesystem or font CDN for critical rendering. Serve the production output rather than Vite development/preview in production. A small Node-built-in file server can honor PORT/HOST, reject traversal/malformed encodings and unsupported methods, return missing asset 404 and use extensionless route fallback.

Document both repository-relative and application-relative paths. For an isolated application in a mixed repo, choose the approved source branch and application root explicitly. Vite base and PWA scope are not necessarily the same: a root-base bundle can serve hashed files at `/assets` while the cleaner worker controls `/clean/`. Do not rebase without reviewing every asset/scope path.

Public Vite values are build inputs, not mutable runtime configuration. Load them using Vite's own mode/precedence behavior. Never put service role/secret/database/Hospitable/notification credentials under VITE_. A public key identifies the application, not the signed-in worker. A local format/target preflight is not key authenticity, authorization or connectivity proof.

For a Docker build, declare only required public ARG values in the build stage. Passing `docker run -e VITE_...` after building cannot change the baked bundle. Private server credentials need a separate verified server/runtime contract, not ARG or public ENV. Exclude environment files from Git and build context. Do not add a backend merely to serve static files.

## Host recipes

Verify current official docs before changing platform fields or claiming support. Vercel uses a project Root Directory and static output/build/install settings; its config file does not select the repository root. Render uses a Static Site with rootDir/branch/staticPublishPath, scoped rewrites and headers. Check implicit installation and disable it if the pinned build explicitly installs dependencies.

Railway can run the optional Node file server from the application-root Dockerfile and honor platform PORT on 0.0.0.0. Choose one build path deliberately; Dockerfile detection can supersede a native builder. Do not recommend deprecated config formats without checking current guidance. Avoid adding project-wide IaC, volumes or a second service for a simple review.

Keep HTML fresh, hashed code/fonts immutable, and unversioned worker/manifest/public assets revalidated. Wildcard static-host SPA rewrites can turn missing `/clean/assets/...` into HTML even when real files take precedence; do not claim the Node extensionless-only 404 behavior automatically applies to every CDN. Test missing code/image/font paths, MIME, worker scope and deep-route refresh on the approved actual host.

Use a new standalone project/site to avoid replacing an existing landing page. Source upload/checkpoints are not publication. Importing a Blueprint or generating a service/domain can deploy or expose resources, so treat those as separately approved host actions.

## Existing backend mapping

Obtain actual standards/source or read-only exports, not guessed table names. Trace ownership from reservation sync to assignments, attendance/notifications, cleaning evidence/inventory/issues, submission/QC and readiness. Read the existing synchronization code rather than invoking its function for introspection. Reuse existing server-held credentials; do not request another token preemptively.

Inspect auth session persistence/refresh and assigned-job/manager policy enforcement. Map storage object ownership, submitted evidence locking and signed retrieval. Preserve unrelated consumers when changing shared property or auth configuration. Supabase Site URL and email template defaults can affect other apps; after the actual callback and hostname are mapped, add the exact cleaner redirect while preserving existing defaults/entries unless a specific change is approved.

Stage safe configuration while the actual adapter is absent, but keep production actions blocked. State the smallest missing input: repository/standards or relevant policy/function export, existing public key through protected input, authorized test cleaner/manager identity and a fictional assignment. Do not require a full new backup architecture for local development when deferred. For a specific production change, identify affected objects/consumers and the simplest proportionate precaution.

## Suspension disclosure

An independently deployed artifact has no runtime dependence on the builder if all logic/assets and external provider contracts are portable. Its availability still depends on its host/DNS/account/billing; future external auth/storage/OPS depend on the selected provider. Builder Preview/hosting depends on the builder. GitHub is independent source control, not database/media backup. Confirmed browser data resides on the device, but eviction/clearing and host changes remain risks. Unimplemented production capabilities were never available; do not say suspension caused their loss.
