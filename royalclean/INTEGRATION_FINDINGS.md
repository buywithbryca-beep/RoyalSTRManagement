# RoyalSTR OPS integration findings

## Verified December 4, 2026

The user identified the existing RoyalSTR OPS Supabase project as `gshyqoxhlzlcscvpecah`. The URL and publishable key will be provided through environment configuration. No new database, authentication system, credential reset, duplicate property record or competing Hospitable integration is authorized.

The accessible source repository is `buywithbryca-beep/RoyalSTRManagement`, default branch `main`, read only baseline `6beadd3f4bd77948292e663a97f6853377e163f6`. Its recursive tree contains the RoyalSTR company landing page, private lead intake migration `supabase/migrations/20261202_royal_str_leads.sql` and Edge Function `supabase/functions/royal-str-lead/index.ts`. Its public configuration points to a **different** Supabase project, `xmyipuurzelvuzymimlq`. That lead integration must not be reused as the cleaner operations backend.

No operations assignment/attendance/QC/inventory/maintenance schema, Hospitable source, operations RPCs, storage access policy or PROJECT_STANDARDS.md was found in that repository tree. The connected GitHub account's accessible repository list contains no separate RoyalSTR OPS repository. Related accessible Manus task searches did not locate RoyalSTR OPS or PROJECT_STANDARDS; Hospitable mentions in the older listing task concern manually pasted guest guide links, not a turnover job engine. These findings are limited to the inspected source, not proof the user's integration does not exist elsewhere.

## Exact remaining inputs

* The existing operations source repository link and access, and PROJECT_STANDARDS.md. Alternatively, a read only schema export containing existing migrations, policies, RPC definitions and Edge Function source can provide the relevant mapping.
* The existing project URL and publishable key in environment configuration, as the user is preparing.
* An existing authorized test cleaner/manager session and fictional test assignment in that system for eventual integration acceptance. Do not create a production assignment as a test without authorization.

A publishable key identifies the public client and does not grant authenticated cleaner/manager identity. It does not provide SQL definitions or privileged policy/Edge Function inspection. No service role key or database password is requested for the frontend. Existing server functions should keep notification/Hospitable credentials on the server. Additional server secrets are needed only if verified existing functions are missing required configuration, not preemptively.

## Current behavior

Practice Mode remains isolated, persists fictional local work and actual selected image blobs on the current device, and sends no live notification, upload or job submission. Production integration is fail closed until the actual existing mapping and authorization can be verified. Local completion/QC demonstration is not production acceptance.

## Reuse boundary

Reservation changes, cancellations, deduplication and rescheduling belong to the existing Hospitable turnover engine. RoyalClean must consume its authoritative assignments and acknowledgements rather than authoring another synchronization engine. No production migration or data write has been made. Shared readiness records for RoyalSTR and KDABRA must use existing operations records, not a separate local practice database promoted to production.

## User supplied integration identifiers

The user supplied the existing project URL https://gshyqoxhlzlcscvpecah.supabase.co and identified the already deployed hospitable-sync Edge Function and its server secret HOSPITABLE_TOKEN. Those are user confirmed identifiers, not retrieved source or an inspected request schema. RoyalClean must reuse the existing synchronization and must never receive the token. The remaining source/policy/assignment action/test identity mapping is still needed; URL plus publishable key cannot expose deployed Edge Function definitions. No live hospitable-sync invocation was made to discover its behavior because that could write production reservations/jobs.

## December 5 configuration preparation

Reviewed current official Vite/Supabase and Railway/Render/Vercel guidance without making any OPS request. Optional public URL/key inputs are documented in `.env.example`; Docker now declares their build-stage ARGs. The offline preflight uses Vite loadEnv, rejects another project/unsafe URL, known public server-secret names/formats and unsupported live mode, and prints no values. Sixteen separate configuration tests pass. It does not validate key authenticity, ownership, RLS, an authenticated cleaner or deployed function source. No SDK/live adapter was added; practice stays disconnected even when public inputs are staged.

The existing publishable key has not been supplied/configured. The actual OPS source/PROJECT_STANDARDS or relevant read-only policy/function export and approved cleaner/manager test identities/fictional assignment remain the integration inputs. No new token or database is needed. The existing HOSPITABLE_TOKEN stays with hospitable-sync on the server; no function invocation, auth URL change, migration or live record write was performed. See DEPLOYMENT.md for build-time setup and preservation of shared auth defaults/landing consumers.

## December 5 manager implementation source recheck

The user authorized six section manager implementation while backend mapping continues (MANAGER_IMPLEMENTATION_REQUEST.md). Fresh authenticated GitHub reads again found RoyalSTRManagement main at 6beadd3f4bd77948292e663a97f6853377e163f6. Relevant paths remain only supabase/README.md, config.toml, royal-str-lead source and royal_str_leads migration. The accessible repository list contains RoyalSTRManagement, bazi-with-bry and Pickleball-Ranger-Project, not an OPS source repository. No actual OPS standards, assignment/attendance/submission/QC contracts or storage policies became accessible. These findings do not deny that the existing OPS system exists elsewhere.

The GitHub session connector is enabled; Supabase and Supabase API session connectors are not enabled. No new connection, token, SDK or SQL inspection was attempted. Requested the existing OPS repository/standards or read only schema/policy/function export through a deferred question while continuing UI implementation. Manager pages are explicitly disconnected and read existing fictional device work; local schedule changes are not Hospitable or shared OPS actions. Missing public key and authorized manager/cleaner test identities remain needed for eventual integration. No live hospitable-sync call, migration, data write, auth setting change or real notification occurred.

## December 5 actual OPS repository and client configuration resolved

The user supplied `https://github.com/buywithbryca-beep/royalstr-ops`. Native authenticated GitHub downloads made its main source available separately for inspection, pinned at `e5bc5b0cd7910464caae1c4c768f5e974ac2aa62`. The original main ZIP SHA-256 is `e5d6ae12f52810d9ec3c78d09f9e06a32fe7674c0d057e0ee0b5fbfb845549b0`. The observed WIP archive is at `9261ae775b0a5a5285185cd4849a779898e8b39e`; its additional walkthrough migrations are not assumed deployed. Neither source repository was edited. The older missing-source findings above are historical and are superseded by this resolution.

The existing OPS URL and publishable client key are configured through protected build environment inputs. The key is not copied into source or documents. A read-only GET of the existing public auth settings returned HTTP 200 on December 5 at approximately 11:54 UTC. This proves public auth reachability, **not** an authenticated manager, deployed migration parity or a successful cleaning turnover. Supabase service connectors remain disabled as selected by the user; no privileged SQL access or alternate bypass was used.

`PROJECT_STANDARDS.md` is absent from both supplied source trees. Repository `CLAUDE.md` ownership notes were inspected; the missing file is not treated as a reason to halt authorized independent frontend work. The actual cleaner, manager and property contract maps are preserved under `docs/ops-source-maps/`.

### Mapped authoritative records

Existing Supabase Auth users map to `profiles`; manager reads require fresh authenticated user, active `admin` profile and Postgres `is_admin()`, with RLS still authoritative. Cleaning uses `properties`, `jobs`, configured templates/sections/items, job snapshots, private `photos`, `issues`, `supply_items`, `supply_counts`, `supply_runs`, own `notifications` and `reservations`. `properties.photo_path` is the current private hero. Reservations pair to jobs by external source/ID **and property**, not an invented reservation foreign key. Existing `hospitable-sync` owns reservation import/change/cancellation/deduplication. No sync call was made for discovery.

Native attendance timestamps and verification, offer/arrival intent, submission/QC, cleaner-declared readiness, fees and recorded paid status are separate facts. Test-account verified attendance is not real GPS verification; manual approval is not GPS verification either. Notification insertion is recorded notification, not proven push/SMS/email delivery. `my_journal` is caller-scoped existing shared history, not a complete audit ledger or shared chat. The separate `rs_*` property namespace has no canonical bridge to cleaning properties and is not joined by name/address.

### Remaining actual gaps

* Existing `admin_offer_job` has no expected revision/request ID and repeat offers notify again; current manual save plus offer is non-atomic. No safe live mutation is manufactured from a pre-read.
* QC approval is a direct status update. Corrections reopen the same records; there is no immutable full submission version or note-bearing review/correction RPC. Job-only `audit_log` does not preserve all child records or pristine media. Stored OPS media may be compressed; RoyalClean must not call it immutable camera originals.
* Supply observations do not have unit/note/photo fields; purchases do not store quantity, updated-count or currency. These remain unavailable rather than invented. CAD is the existing display convention, not a stored currency or historical wage guarantee.
* Authorized existing manager/cleaner test access and an explicitly permitted fictional turnover are still needed for deployed workflow acceptance. No live assignment, attendance, photo upload, submission, approval, notification send or production migration has occurred.

The next frontend milestone implements explicit existing-account authentication and mapped read-only manager records within the six accepted sections. Practice remains network isolated; live mutations and the full cleaner integration remain incomplete. This is not another database, auth provider, property administration system or Hospitable engine.

### Existing administration origin verified

A public read of `https://royalstr-ops.netlify.app` on December 5 returned the RoyalSTR team application and its existing `/login` link. Source-mapped administration paths are `/admin/calendar`, `/admin/properties`, property `/setup` and `/checklist`. RoyalClean now links to those existing screens for native administration rather than offering a second editor. Separate-site sign in may be required. Public origin verification does not verify an authenticated admin page, deployed schema or current record contents; the RoyalClean Manus domain is not changed.

## December 5 actual existing manager read verified

The user signed in with their existing active manager account. Real authorized reads at approximately 12:35–12:44 UTC loaded all six sections, the selected native table/count contracts, existing roster/properties/configuration, imported Hospitable reservations, submitted test reports, observations and caller records. One report's eleven stored evidence images and eight current references decoded as Blob images, its full size viewer worked and printing became available only after loading. A normal reload retained the session and freshly authorized access. This supersedes historical missing manager sign in/no actual business read statements; it is selected manager read verification, not full deployed schema/policy parity or live turnover acceptance.

One other historical test report's associated storage read returned an explicit failure, including after one read only retry; sanitized metadata included HTTP 400. References remained readable and full evidence printing stayed blocked. The exact cause remains unresolved; do not claim all job files are accessible. No receipt records appeared in the inspected submitted jobs, so actual receipt binary reads remain unverified. The calendar showed one paired and one unpaired existing Hospitable reservation without guessing a join or running sync.

The Supabase service connector became available during sign in; earlier disabled statements are historical. No Supabase MCP/SQL call, business write, upload, assignment, QC decision, migration, sync, credential reset, notification send or publication occurred. Actual cleaner permissions/test turnover and native action/history gaps remain outstanding. See `qa/ops-integration/live-read-verification.md` for sanitized outcomes and limitations; no private rows, credentials or business media are committed.
