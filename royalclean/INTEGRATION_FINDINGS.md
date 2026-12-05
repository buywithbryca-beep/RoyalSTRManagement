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
