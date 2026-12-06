# RoyalSTR Deployment Guide

## Scope and release status

RoyalSTR is a React/Vite website with an Express production server. The build also generates dedicated route HTML for crawler-visible metadata on static hosts. The scoped `/seton-social` contact form calls the separately deployed `seton-contact` Supabase Edge Function; the existing company form uses `royal-str-lead`, now with email notifications. Both use the approved RoyalSTR Supabase project **`xmyipuurzelvuzymimlq`** and Resend, not a Manus-hosted form backend.

The full production build-source baseline is backed up in the public GitHub repository [buywithbryca-beep/RoyalSTRManagement](https://github.com/buywithbryca-beep/RoyalSTRManagement), under **`property-site/`**. This release includes the Seton form, both notification handlers, shared mailer, migration source, environment reference and deployment settings. On December 6, 2026, the two additive email migrations and both contact functions were deployed to the existing Supabase project. One clearly labelled test per form returned `ok:true` after Resend acceptance; identical-ID retries also passed without resending. The owner separately confirmed that **both test emails arrived** at the recipient inbox. Acceptance alone is not inbox-delivery proof. GitHub synchronization and website publication are checked separately, not inferred from this guide.

The backup substitutes only the approved Copperfield WiFi values with `DEPLOY_REPLACE_WITH_COPPERFIELD_WIFI_SSID` and `DEPLOY_REPLACE_WITH_COPPERFIELD_WIFI_PASSWORD`. Production guest credentials are not changed by that copy. Resolve these backup-only placeholders through the owner's approved workflow before deploying the guide; do not commit real credentials to the public repository.

### Existing access model stays intact

Currie retains its protected guide: plain `/currie-guest-guide` shows Guest Sign In; a PIN or opaque `#guest=` token is validated server-side before private data and short-lived signed visuals are returned. The older Copperfield protected-guide function/migrations are retained as history, not deleted or repurposed. The current **Copperfield Welcome Guide** is intentionally unlisted but public; its owner editor uses Supabase Auth, an owner allowlist, RLS and Storage. Preserve all existing guest functions, grants, buckets and migrations.

The Seton landing page, `/sample-guest-guide` and `/seton-investment-overview` retain `noindex, nofollow, noarchive`. Nonindexing is not access control. Investor access was explicitly unlocked on December 1, 2026; linked public reports and sample/example content must remain safe for public viewing. The sample guest guide uses illustrative details, not live stay credentials. Static service descriptions, calculations and media examples are not newly activated pricing, booking or messaging integrations.

## Build root and toolchain

Set the external host's repository/application root to **`property-site`**, not the repository root or its standalone Python applications. This is a build directory, not a URL prefix. For the managed working copy, run these commands from its project directory instead.

Use **Node.js 22.12+ (or 20.19+)** and **pnpm 10.4.1**, matching `package.json`. Preserve the lockfile, `patches/` and overrides. Install **devDependencies for the build**: Vite, TypeScript and esbuild are required. Do not use a production-only install before building; on hosts that omit devDependencies, use `pnpm install --frozen-lockfile --prod=false`.

```bash
corepack enable
corepack prepare pnpm@10.4.1 --activate
pnpm install --frozen-lockfile --prod=false
pnpm check
pnpm build
pnpm start
```

Output is `dist/public` (client and generated route documents) and `dist/index.js` (Express). Express externalizes packages, so its runtime dependencies must remain installed. `pnpm start` sets production mode and listens on host-provided `PORT`, otherwise `3000`.

## Environment configuration

The safe backup template is **`property-site/.env.example`**. It is documentation, not a file to upload wholesale as Supabase secrets. Do not edit the managed project's `.env` or `.env.example` for this release, copy live secrets into source, or add secret values to logs, screenshots or the browser bundle. Existing environment reference/backup-scope documents describe the earlier baseline; this guide covers the scoped email release.

### Website build and Express runtime

| Variable                                                     | Use                                                                                                                                                                                                                      |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `VITE_SUPABASE_URL`                                          | Existing public project URL: `https://xmyipuurzelvuzymimlq.supabase.co`. Reused by the Seton form, Currie protected guide and Copperfield editor/recommendations.                                                        |
| `VITE_SUPABASE_PUBLISHABLE_KEY`                              | Existing browser-safe project publishable key. Set at build time; it is public routing configuration, not visitor authentication or a service-role key.                                                                  |
| `PORT`, `NODE_ENV`                                           | Express runtime port and mode; hosts normally supply `PORT`, and `pnpm start` sets `NODE_ENV=production`.                                                                                                                |
| `VITE_ANALYTICS_ENDPOINT`, `VITE_ANALYTICS_WEBSITE_ID`       | Optional existing analytics configuration. The HTML contains an analytics script tag; blank values alone do not guarantee that no request occurs. Verify or separately remove that integration if analytics is unwanted. |
| `VITE_APP_ID`, `VITE_OAUTH_PORTAL_URL`                       | Existing legacy OAuth helper; not required by Seton or public listing routes.                                                                                                                                            |
| `VITE_FRONTEND_FORGE_API_URL`, `VITE_FRONTEND_FORGE_API_KEY` | Existing unused map helper. Do not transplant platform credentials to an external host; separately approve any replacement.                                                                                              |
| `BUILT_IN_FORGE_API_URL`, `BUILT_IN_FORGE_API_KEY`           | Managed development-only media proxy configuration; server-side only. These are not portable production media hosting. Leave unset on independent hosts.                                                                 |

Set the two existing `VITE_SUPABASE_*` values in Railway/Render/Vercel **before building**; changing them requires rebuilding. No new Seton-specific frontend variable is needed. Never prefix a Resend, service-role or HMAC secret with `VITE_`.

### Supabase Edge runtime only

| Variable                                         | Setup and handling                                                                                                                                                                                                                                                                                                              |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ROYALSTR_RESEND_API_KEY`                        | Dedicated Resend sending key, restricted to the approved `mail.royalstr.ca` domain. Keep only in Supabase Edge secrets. Verify the domain/sender in the owner-controlled Resend account.                                                                                                                                        |
| `ROYALSTR_CONTACT_HASH_SECRET`                   | Shared contact payload/rate-limit HMAC secret; generate a random 32-byte value (for example `openssl rand -hex 32`) and retain it securely across redeployments/retries.                                                                                                                                                        |
| `ROYALSTR_CONTACT_ALLOWED_ORIGINS`               | Comma-separated **exact origins**, without paths or trailing slashes. Defaults: `https://premiumstays.vip,https://www.premiumstays.vip`. Add each approved external/preview origin or localhost origin deliberately; do not use `*`. Applies to Seton, not the existing company endpoint's public CORS behavior.                |
| `ROYAL_STR_PUBLIC_KEY`, `ROYAL_STR_HASH_SECRET`  | **Preserve the existing company intake values.** The first matches its existing public routing key; the second protects existing company lead fingerprints. Do not replace these with the new shared contact secret.                                                                                                            |
| `ROYALSTR_CONTACT_FROM`, `ROYALSTR_CONTACT_TO`   | Existing shared-mailer runtime override names. Leave unset to use the approved sender **`RoyalSTR <enquiries@mail.royalstr.ca>`** and fixed recipient **`tenouttaten.ca@gmail.com`**; if configured, keep exactly those approved values. No visitor-controlled recipient or sender is accepted. Visitor email becomes Reply-To. |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`      | **Supabase platform-provided** in the deployed Edge runtime. Service-role access is server-only; never copy the real value into the website, backup, frontend build or host settings.                                                                                                                                           |
| `SUPABASE_PUBLISHABLE_KEYS`, `SUPABASE_ANON_KEY` | **Supabase platform-provided**: the former is a JSON object of public key names to publishable-key values; the latter is the legacy anon-key fallback. Seton checks the request's `apikey` against these runtime values. Do not overwrite them via user secrets; check platform provisioning if absent.                         |
| `SUPABASE_ACCESS_TOKEN`                          | Optional Supabase CLI authentication only, not a deployed website/function variable. Prefer `supabase login`; keep any automation token out of the repository.                                                                                                                                                                  |

Configure only the custom Edge variables through **Supabase Dashboard → Edge Functions → Secrets**, or through the CLI using an owner-controlled file outside the repository with restricted permissions:

```bash
supabase secrets set --project-ref xmyipuurzelvuzymimlq --env-file /SECURE/OUTSIDE-REPO/royalstr-edge-secrets.env
```

That file must contain only intended custom settings, not the entire template or platform-provided `SUPABASE_*` entries. Avoid literal credentials in shell commands/history. Preserve existing company/guest secrets; do not unset unrelated secrets or rotate hash secrets casually. A changed hash secret can break identical-payload retry matching for pending records.

## Website hosting

### Railway / Render: Express Node Web Service

1. Connect the approved GitHub repository and branch, with root **`property-site`**. On Railway, select this directory's `railway.toml` as the configuration context, not a repository-root Dockerfile.
2. Select the supported Node version and pinned pnpm above. Build with `pnpm install --frozen-lockfile --prod=false && pnpm build`; start with **`pnpm start`**. The existing Railway file uses `pnpm install --frozen-lockfile && pnpm build`; ensure it includes devDependencies or use the explicit override above.
3. Set the two browser-safe Supabase build variables. Retain runtime dependencies and let the host supply `PORT`.
4. Check `/` health and raw route metadata on the temporary hostname before assigning `premiumstays.vip` or changing DNS. Add that exact hostname to the Seton allowed-origin setting before testing its form.
5. Supabase functions are deployed separately below; running the Express website does not deploy them or apply SQL.

### Vercel / static hosting

Root: **`property-site`**. Build: `pnpm install --frozen-lockfile --prod=false && pnpm build`. Output: **`dist/public`**. Do **not** run the long-lived Express `pnpm start` on Vercel. The Supabase backend remains separately deployed.

Serve existing files first, map clean dedicated routes to their generated `index.html`, then apply the SPA fallback. This illustrative Vercel configuration is not a claim that a config file has already been installed:

```json
{
  "buildCommand": "pnpm install --frozen-lockfile --prod=false && pnpm build",
  "outputDirectory": "dist/public",
  "routes": [
    { "handle": "filesystem" },
    {
      "src": "/(seton-social|seton-investment-overview|sample-guest-guide|arbour-lake|investment-overview|calgary-currie|calgary-currie/neighbourhood|copperfield|copperfield-guest-guide|copperfield-owner|currie-guest-guide|page-hub|portfolio-investment)/?",
      "dest": "/$1/index.html"
    },
    { "src": "/(.*)", "dest": "/index.html" }
  ]
}
```

Preserve all generated route documents; update the dedicated-route list if routes are added. A blanket rewrite to `/index.html` loses per-route metadata/nonindexing for crawlers. Confirm clean `/seton-social` and `/seton-investment-overview` responses contain their own title/image and noindex directives, rather than another property's tags. Static hosting supports the same independently deployed email and protected-guide endpoints.

## Separately deploy the Supabase backend

Use the existing project; do not create a replacement provider/project. Deploying source or the website does not install database objects, private guide content, Auth configuration, Storage, runtime secrets or Edge Functions.

### Migrations: inspect history, then apply only missing files

Paths below are relative to the **GitHub repository root**. For a fresh project, apply the existing guest migrations in dependency order, then the company base schema and email additions:

1. `property-site/supabase/migrations/20260902_currie_guest_guide.sql`
2. `property-site/supabase/migrations/20261027_copperfield_guest_guide.sql`
3. `property-site/supabase/migrations/20261027_copperfield_owner_editor.sql`
4. `property-site/supabase/migrations/20261027_copperfield_explore_editor.sql` (**after owner editor**, despite alphabetical order)
5. `property-site/supabase/migrations/20261103_copperfield_explore_photos.sql`
6. `property-site/supabase/migrations/20261103_copperfield_favourites_refresh.sql`
7. `property-site/supabase/migrations/20261202_royal_str_leads.sql` — initial company migration, also retained at the repository root, required before the company email migration.
8. `property-site/supabase/migrations/20261206_seton_contact.sql`
9. `property-site/supabase/migrations/20261206_royal_str_lead_email.sql`

Use Supabase SQL Editor to execute the reviewed missing files in this order, or the established CLI migration workflow after reconciling history/dependencies. Several legacy files share date-only version prefixes, so do not blindly run `supabase db push` against a fresh directory or rename/replay applied migrations. In the current project, confirm the company base already exists and apply only unapplied additions; its initial create-table migration must not be rerun. Do not replace guest schemas/policies or delete old functions to resolve a migration error.

Retain the private Currie bucket `currie-guest-guide-private`, guide JSON, bcrypt PIN/token hashes and signed-image flow. Retain Copperfield owner allowlists, Supabase Auth redirect URLs, recommendation tables and image bucket. See `GUEST_GUIDE_ADMIN.md` and `COPPERFIELD_OWNER_EDITOR.md` for provisioning/rotation. Source backups do not contain these live private data or account settings.

### Functions and gateway configuration

The reviewed functions/shared mailer and scoped CLI configuration are included in `property-site/supabase/config.toml`:

```toml
[functions.seton-contact]
verify_jwt = false

[functions.royal-str-lead]
verify_jwt = false
```

Do not change verification settings for `currie-guide-access`, `copperfield-guide-access` or any other existing function. Public publishable keys are not user JWTs; each contact handler performs its own routing-key/body validation. Origin/key checks are abuse friction, **not authentication**.

From **`property-site/`**, after the missing migrations and custom secrets are configured:

```bash
supabase login
supabase link --project-ref xmyipuurzelvuzymimlq
supabase functions deploy seton-contact --project-ref xmyipuurzelvuzymimlq --no-verify-jwt
supabase functions deploy royal-str-lead --project-ref xmyipuurzelvuzymimlq --no-verify-jwt
```

The repository-root company backend and `property-site` copy address the **same** `royal-str-lead` function name in this project. Sync the reviewed release copies before deployment; do not later overwrite the notification-enabled function with an older database-only copy. The company page design/intake contract and existing `ROYAL_STR_*` settings remain unchanged.

## Notification operations and safe retry

The service stores private enquiry/audit records before contacting Resend. Seton records are in `public.seton_contact_enquiries`; existing company leads are in `royal_str_private.leads`, with email audits in `royal_str_private.lead_email_notifications`. RLS/grants restrict these to server/admin access, not visitors or ordinary authenticated editors.

**Stored ≠ provider accepted ≠ delivered.** `notification_state=accepted` plus `provider_message_id` records Resend API acceptance, not inbox arrival. A database record can exist even if sending fails. Inspect `sending`/`failed`/`accepted`, `created_at`, `claimed_at`, `attempts`, `last_error_code` and provider ID in the owner dashboard; check Resend events/logs and the recipient inbox for delivery, bounces and spam. No webhook-driven delivery reconciliation, background email retry worker, automated SMS, autoresponder or newsletter subscription is introduced. Optional text permission records consent for manual follow-up only.

For an uncertain result, wait at least **60 seconds**, then retry the **same request ID and identical normalized payload**. Resend uses `royalstr-seton-<requestId>` or `royalstr-company-<requestId>` as its idempotency key. The database suppresses resends after durable acceptance and rejects conflicting payloads. The UI retains the request ID only for an unchanged pending submission in the current page instance; reloading, editing or starting over can generate a new ID and a duplicate enquiry.

Retry claims are limited to **five total attempts and a maximum 23-hour age** from the notification record's creation, inside Resend's **24-hour provider idempotency window**. These limits are safeguards, not a scheduled retry system. At the limit, on `manual_review`, or if provider acceptance/audit updates disagree, inspect both database and Resend before any manual resend. Never evade the limit with a fresh ID, delete an audit row, reset timestamps, or resend an accepted message blindly; uncertain delivery after the provider window can duplicate mail. Keep personal details in the restricted dashboards, not public support logs. Agree an owner retention/review policy; no automatic deletion or failure-monitoring job is configured.

## Portability, media and suspension

The public GitHub baseline is a **full build-source backup**, not a database/account backup or fully media-independent archive. The existing assessment counted **166 distinct literal `/manus-storage/` media paths**; those images, PDFs and videos remain external dependencies. That count is not a downloaded-media inventory. The Express production server has no equivalent of the managed development media proxy; same-origin missing media can fall through to SPA HTML on another host. A successful build is not proof that media works independently.

Migrate the approved media and rewire every affected URL through a separately authorized owner-controlled storage workflow before claiming media independence. Include Seton manifests, page-local galleries/comparables, reports, hero video/poster, public guide visuals and absolute `premiumstays.vip` asset links. Do not copy Manus runtime secrets as a workaround. Fonts, analytics, maps/outbound links, canonical/return URLs and DNS may also depend on external services.

**A Manus suspension stops the Manus-hosted site, preview and Manus media delivery.** An already externally hosted source deployment and separately deployed **Supabase + Resend** backend are not stopped merely by that suspension, but remain subject to their own active accounts, limits/billing, project/function/secrets, sender-domain verification, hosting and DNS. Manus-origin photos/documents and return links can still fail inside an external site. If Supabase or Resend is paused/unavailable, the static page may load but the form cannot confirm sending. GitHub availability alone does not keep a deployment or backend running.

## Release checks (record results; do not assume completion)

- Complete the new release's source sync without real credentials; retain the backup-only WiFi substitutions and all existing guide source/migrations.
- Run a frozen install, `pnpm check`, shared contact tests with mocked provider calls, and `pnpm build` using the pinned toolchain. Do not treat mocked email tests as real sends.
- Inspect raw clean-route HTML for Seton, Currie, Copperfield and investor/sample routes; verify correct social tags, dedicated generated files and retained nonindexing.
- Verify the intended project, missing migration order, two deployed function versions, scoped no-JWT settings, preserved company secrets, Resend sender domain and exact Seton allowed origins.
- Test missing configuration, invalid consent/fields, honeypot, disallowed origin, rate limit, provider failure, same-ID retry and conflicting payload behavior. Verify private tables remain unreadable by public/ordinary authenticated clients.
- With explicit release/send authorization, make a clearly labelled test enquiry; separately verify the durable row, Resend acceptance and actual recipient delivery/Reply-To. Review failed/stuck records. Record evidence before claiming real sending or publication.
- Recheck Currie PIN/opaque-link access and signed visuals, public Copperfield guide, owner editor and media/PDF/video responses on the actual target host. Confirm DNS and rollback plan before production cutover.
