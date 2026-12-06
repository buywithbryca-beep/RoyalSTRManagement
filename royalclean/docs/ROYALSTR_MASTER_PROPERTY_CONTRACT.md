# RoyalSTR master Home contract — Claude handoff

## Claude acknowledgement and applied controls — December 6, 2026, 11:02 UTC

Claude's checkpoint 3 is now confirmed LIVE, not pending approval: his [issue reply](https://github.com/buywithbryca-beep/royalstr-ops/issues/1#issuecomment-7455977121) and `accounts-contract-for-manus.md` at `eba25ed` report the approved push. Actual Supabase readback confirms account migrations `20261206103350` / `20261206103400`, subsequent `0097_person_delete_test_cleans` at `20261206105300`, and `manage-user` v18 ACTIVE with JWT verification. Portable `manage-user/index.ts` is that exact observed v18 source, not an overwritten v17 or an independently deployed replacement. `auth.users` and `profiles` retain the same UUID; `rs_contacts` is only the linked directory card.

Native administrator-work definitions applied **10:50:09 UTC**, actual migration version `20261206105009` (source `supabase/migrations/20261206103500_tenouttaten_administrator_work.sql`). Live readback confirmed `is_assigned` byte-for-byte unchanged and seven existing function ACLs unchanged. Explicit admin-or-assigned work guards preserve actual Auth actor, normal cleaner permissions, paid/history protections and existing notifications. Analyzer eligibility/readability remain service-role-only helpers used by the existing bearer-authenticated endpoint. New admin-only `tenouttaten_manager_work_actors(p_jobs uuid[])` is bounded to 200 job IDs.

Shared-master controls applied **10:57:15 UTC**, actual migration version `20261206105715` (source `supabase/migrations/20261206104500_tenouttaten_master_property_controls.sql`, SHA256 `2300b464527f57116187064fc55a41f2425de55d99fceb22d3602a03086dacf0`). All three new RPCs were read back with authenticated-only execute grants and fixed search paths. They are `tenouttaten_master_property_details(p_id)`, `tenouttaten_create_master_property(p_id,p_name,p_address)` and `tenouttaten_edit_master_property(p_id,p_expected,p_name,p_address)`. Create proves a new UUID before the existing full native upsert. Edit preserves unknown fields and locks/rechecks protected current and retained provider history, mappings, duplicate candidates and CAS. No new table/index, merge, relink or backfill. No actual master/property/job/profile creation/edit/deletion was performed to verify these definitions.

Genuine personal `?code=` entry and `/reset-password` are implemented against existing `link-login`, Auth OTP/recovery/password update and `password_changed` contracts, with fresh identity/role checks, explicit account switching, safe URL cleanup, no open redirects, guarded Back navigation and password-save/synchronization separation. Personal codes remain revocable/reusable under the native protocol, not falsely advertised as one-time. Normal portals expose an explicit existing Forgot password request; no email is sent automatically.

CORS-only endpoint updates are LIVE: `link-login` v14 ACTIVE **10:49:16 UTC** and `password-reset` v7 ACTIVE **10:49:20 UTC**. The latter was rebased on Claude's concurrently deployed v6, preserving RoyalSTR team-origin recovery and legacy cleaner destinations. Eight actual allowed/unauthorized-origin OPTIONS checks passed. No real code exchange, password reset email, invite or password/account mutation was performed for these checks. Cleaner `make_link` and reset/invite destinations still target legacy Netlify; Auth redirect allowlist confirmation and positive genuine account/recovery acceptance remain open. Do not switch cleaner links or retire that site from source/CORS checks alone. The [actual compatibility reply](https://github.com/buywithbryca-beep/royalstr-ops/issues/1#issuecomment-7456229808) requests that coordination.

The owner's 10:59:24 UTC request to retire the remaining legacy internal account link was completed **11:00:46 UTC**. Only exact link `51bb9539-aa15-46a1-8e9e-74ff7059afe2` was set `active=false, cleaner_id=null`. Readback **11:01:01 UTC** confirmed zero remaining link references to `tenouttaten-internal@royalstr-ops.app`, with its account/profile, **4 test cleans, 3 internal sessions and 4 upload records retained**. No account, clean, session, upload or storage file was deleted. The existing session gate requires an active link; inactive-link bootstrap is rejected before account provisioning. Account/test-clean/file deletion is deliberately left to the owner in RoyalSTR Directory. See `qa/shared-accounts/internal-link-retirement.json`. This explicit approved metadata change is an exception to earlier no-business-write verification statements, not permission to run a reset or delete the account.

The initial request and old pending-acknowledgement observations below remain dated history, not current coordination blockers.

**Prepared 2026-12-06; coordination request posted to the existing private OPS repository at 10:12:46 UTC: https://github.com/buywithbryca-beep/royalstr-ops/issues/1.** The posted issue is an actual repository handoff, not proof that Claude has read, acknowledged or agreed to it. His linked web session requires sign-in, so no direct Claude conversation was sent. This document records the user’s identity policy, inspected native contracts, and applied migration separately from remaining coordination work.

## December 6, 10:04:56 UTC correction: normal administrator as actual actor

**10:13 UTC ownership clarification:** Bryan says Claude is fixing the outdated shared cleaners list that he could not modify or delete. The required Claude handoff is the canonical account/profile source and stable IDs, exact create/edit/delete or deactivate contracts, legacy Auth/profile reconciliation and actually deployed migration/Edge versions. The broader work/Analyzer/actor-reporting/property points below describe TenOuttaTen implementation requirements, not a request for Claude to build those features or a reason to hold all administrator work behind his cleaner-list correction. Manus owns that normal administrator integration; preserve existing cleaner history and shared identities.

The owner requires the normal https://www.tenouttaten.ca website and existing administrator account to select any authorized property/job, use all six existing applications, perform actual cleaning and review attendance/QC, plus add/edit/delete their own master properties and cleaner profiles. No separate cleaner login, impersonation, designated property, testing mode or special link. Keep the assignment and actual actor distinct; do not retag ordinary jobs as seed or silently reassign them to satisfy guards.

Read-only deployed SQL inspection at **10:06:17/10:06:56 UTC** confirms `is_admin()` uses active actual Auth/profile identity, but `is_assigned(p_job_id uuid)` requires `jobs.cleaner_id=auth.uid()`. `check_in`, `finish_clean`, `clock_out_incomplete`, `job_editable_by_me` work RPCs and job-linked `submit_supply_run` therefore need an explicitly agreed administrator work authorization boundary, not a global redefinition of assignment. Real GPS/manual reasons, work state, section completion and readiness protections must remain. Existing issue/photo/count actions already support actual administrator attribution; preserve that behavior.

Live `ca_eligible(p_job uuid,p_cleaner uuid)` additionally requires active cleaner role and the assigned cleaner. Existing `cleaner-analyzer` correctly derives the actual actor from verified bearer Auth and passes that ID to the `ca_*` chain. Keep that invariant; agree administrator authorization through eligibility, request/media ownership, analysis, recovery and submission. No cleaner JWT, identity substitution, competing Analyzer engine, provider or gateway bypass.

Existing `audit_log.actor_id` records the real caller, while job attendance/reports traditionally display `jobs.cleaner_id` (assignment). Agree how native reports project actual performance actors from existing authoritative evidence, without reporting an administrator’s work as the assigned cleaner or inventing attendance/GPS. Existing manager attendance/evidence/QC/report screens remain the UI.

For the requested CRUD completion, agree canonical master create/reuse and partial-edit/revision semantics rather than independently inserting another property identity. Existing `rs_save_property` is a full-field upsert, not duplicate-proof creation. Existing TenOuttaTen activation only selects/links a master; it does not expose master creation/name/address edit. Existing `manage-user` integration creates/deactivates/deletes unused cleaner identities but lacks a mapped cleaner-details edit contract. Share Claude’s corrected Auth/profile-consistent account administration and onboarding contract; do not create another account system or require the owner to sign into a cleaner identity.

**Integration handoff required:** the current deployed migration/Edge source commit and exact administrator work/Analyzer, actor reporting, canonical master create/edit and cleaner-details edit contracts. Scoped repository API requests returned404, but the already authenticated GitHub browser subsequently read `royalstr` at `621d0ef92f2ff9335b6b9c5fecb80a53e64eb5ac` and successfully posted issue1 above. That checkpoint records0093/0094 property work, not a verified administrator cleaning identity correction. The requested contract and Claude acknowledgement remain outstanding; no direct conversation delivery is claimed. No new migration, actor schema, account, shared helper redefinition or business-data mutation was made for this audit. The rejected special-link frontend remains unpublished.

## Master directory and entry paths

**RoyalSTR Homes (`public.rs_properties`) is the MASTER property directory.** The booking-connected path is **Airbnb → Hospitable → RoyalSTR → TenOuttaTen**. A non-Airbnb Home may enter through manual creation in RoyalSTR or through a completed walkthrough promoted to a permanent RoyalSTR profile. Those paths must converge on the same master identity, not parallel TenOuttaTen Homes.

TenOuttaTen primarily **selects an existing master Home and activates cleaning service**. No master creation is exposed or accepted by its property-configuration editor. Any future convenience creation must create/reuse the shared RoyalSTR master through an agreed backend contract, never an independent identity; that optional feature is not implemented here. Hospitable is optional for cleaning, attendance, QC, Analyzer and reporting. No provider listing is required or invented by activation.

## Exact identities and mappings

| Record | Meaning / relationship |
| --- | --- |
| `public.rs_properties.id` (UUID) | Permanent RoyalSTR master Home identity. Select only `id,name,address` for TenOuttaTen’s Home picker; do not request contact/access fields. |
| `public.properties.id` (UUID) | Existing OPS cleaning configuration identity, **not** the master ID. Jobs and operational configuration retain this ID. Never substitute the master UUID into an OPS job/configuration reference. |
| `public.properties.rs_property_id` | Explicit pointer to `public.rs_properties.id`; accompanied by `rs_link_verified_by` and `rs_link_verified_at`. Matching names, addresses or coincidentally equal UUIDs do not establish this mapping. |
| `public.properties.hospitable_property_id` | Optional provider listing identifier. Neither the RoyalSTR master UUID nor the OPS UUID; never use it as a cleaning eligibility gate. Existing provider mappings are preserved. |
| `public.rs_rooms.id`, `rs_rooms.property_id` | Canonical physical-room UUID and its master Home UUID (`rs_properties.id`). No second physical-room model is introduced. |
| `public.rs_walkthroughs.id`, `rs_walkthroughs.property_id` | Dated walkthrough UUID and the master UUID it already references. `rs_home_record(p_property uuid)` reads that master’s rooms, walkthroughs and dated records. |
| `properties.default_template_id → templates.id` | Operational cleaning checklist. `templates.property_id` is the OPS configuration UUID. `template_sections.template_id` and `template_items.section_id` remain native checklist links. |
| `public.cleaning_section_rooms` | Composite identity `(property_id, template_section_id, rs_room_id)`: OPS configuration UUID, checklist-section UUID and canonical physical-room UUID, plus `verified_by,verified_at`. Explicit human-confirmed mapping; no name-based matching. |
| `jobs.property_id`, `job_sections.source_section_id` | OPS configuration UUID and original checklist-section pointer. Native job snapshots and their evidence/report originals are not rewritten by Home recovery. |
| `supply_items.property_id`, `reference_photos.property_id` | OPS configuration UUID. Current mutable configuration, not immutable historical evidence. Native private storage paths remain unchanged. |

**Applied operational uniqueness:** partial unique index `tenouttaten_one_cleaning_configuration_per_home` on `public.properties(rs_property_id) WHERE rs_property_id IS NOT NULL`. It enforces at most one cleaning configuration per master across **all writers**, including the older native link RPC, and includes archived configurations. It is not global deduplication of `rs_properties` by physical address/name and does not reconcile legacy unlinked configurations. The old native linker can still change a pointer to an otherwise-unused master; TenOuttaTen does not expose that relinking behavior.

## Existing native RPCs — live definitions previously inspected

Saved read-only live inspection at **08:25:57 / 08:26:04 UTC** confirmed these signatures and bodies:

```sql
public.rs_save_property(
  p_id uuid, p_name text, p_address text,
  p_purpose text, p_stage text, p_contact text
) returns uuid

public.rs_link_cleaning_home(p_property uuid, p_home uuid) returns void
```

Both are security-definer functions with empty `search_path`, guarded by native `is_admin()` (active administrator). `rs_save_property` is an **UPSERT on the supplied master UUID**; it trims text, defaults null purpose/stage to `str`/`prospect`, and updates name/address/purpose/stage/contact on conflict. It is not a duplicate-proof create-only endpoint. TenOuttaTen no longer calls it, including through an obsolete runtime `createHome` action.

`rs_link_cleaning_home` validates the cleaning configuration and optional Home exist, sets the pointer and verification actor/time, and accepts null to unlink. Its void receipt alone cannot confirm a link. It has no original-link compare-and-swap guard. The applied unique index now prevents duplicate non-null master pointers from this and other writers. The activation RPC calls this native helper **inside its transaction** for an explicitly selected unlinked configuration; the browser does not call it directly or fall back to it.

Physical-room APIs remain unchanged: `rs_save_room(p_id uuid,p_property uuid,p_floor text,p_name text,p_sort integer) returns uuid`, then `rs_map_section_room(p_property uuid,p_section uuid,p_room uuid,p_on boolean) returns void`. The first property argument is a master UUID; the mapping’s property argument is an OPS UUID. Room creation/mapping remain separate requests; failures require refresh and selection of the existing room, not automatic replacement creation.

## New atomic activation — applied by parent, not pending

Migration: `supabase/migrations/20261206083500_tenouttaten_master_activation.sql`.

```sql
public.tenouttaten_activate_cleaning_home(
  p_home uuid,
  p_request_id uuid,
  p_timezone text,
  p_existing_property uuid default null
) returns jsonb
-- {ok:true, property_id:<OPS UUID>, home_id:<master UUID>,
--  reused:<boolean>, reactivated:<boolean>}
```

Uses the **same active-admin authenticated JWT**, via `tenouttaten_manager_assert_admin()`; no service-role browser secret or admin impersonation. The backend validates PostgreSQL timezone, requires a fresh read-committed transaction, locks in fixed order, and rereads authoritative state. It reuses the exact existing master mapping, refuses conflicting/ambiguous mappings and request-ID collisions, or atomically links an explicitly selected unlinked OPS configuration. New operational configuration is inserted with its master pointer and verification fields already set. It never creates a master Home, copies provider identities, or requires Hospitable. Reusing an existing configuration does not rewrite name/address/timezone or other operational settings. Explicit primary activation may reactivate the exact archived mapped row; the recovery editor refuses archived configurations.

The primary **Activate cleaning service** form also includes archived **unlinked** configurations in its explicit existing-configuration selector. They are labeled “archived, will reactivate,” and confirmation explicitly states reactivation. This provides recovery when an archived legacy name/address match correctly blocks a new configuration. The separate detailed configuration editor below remains limited to unarchived rows. Protected Seton is excluded from explicit legacy recovery selection; mapped-home reuse is not a remap.

### Historical-unlinked recovery editor (this unit)

Only available while the current OPS configuration has no master pointer; no unlink/relink action is offered. An administrator selects a visible existing master by name/address/UUID and explicitly confirms the same physical Home. The single RPC request is:

```ts
{
  p_home: selectedMasterHome.id,
  p_request_id: currentProperty.id,
  p_timezone: currentProperty.timezone,
  p_existing_property: currentProperty.id
}
```

The current OPS UUID is intentionally both the retained request ID and required existing configuration ID; the applied backend accepts this recovery case. Authorization, property state (including timezone) and selected Home are reread before the call. Success requires `ok === true`, **returned `property_id === currentProperty.id`**, the selected `home_id`, a boolean `reused`, and readback of that original configuration’s matching master pointer. Returning another cleaning configuration is not recovery success. No automatic retry, direct pointer write, fallback RPC or master creation runs. Uncertain results require refresh/reconciliation; if the link completed, the editor will no longer offer linking.

Missing master pointer means Analyzer **needs Home (`HOME_LINK_MISSING`)**, not “Other”. “Other” describes an unmapped checklist section only after a valid Home link. A Home link alone is not a verified physical-room mapping, attendance proof, clean, QC decision or Analyzer result.

## Confirmed evidence vs implementation scope

- **08:33:46 UTC parent read-only preflight:** zero duplicate non-null master-mapping groups; no mapping cleanup required.
- **08:36:42 UTC parent migration receipt:** `success:true`; activation function and partial unique index applied. Receipt: `/home/ubuntu/.mcp/tool-results/2026-12-06_08-36-42.880996271_supabase_apply_migration_a99ab648.json`.
- **08:39:27 UTC parent readback:** index valid and unique, with the exact non-null master-pointer predicate. No mappings/data were rewritten or backfilled.
- **08:39:28 UTC anonymous negative authorization check:** HTTP 401 / PostgreSQL `42501`, refused. Repository receipt: `qa/internal-testing/master-activation-authorization-check.json`; actual activations/deletions zero. This is **not** an authenticated end-to-end activation test.
- **Local implementation verification:** `node --test qa/native-property-configuration.test.mjs` — **36/36 passed**; `npm run check` — passed. These are mocked client/service regressions plus static UI checks and TypeScript, not live admin business mutations or deployed UI proof.

This scoped unit changes only the recovery service/editor, its QA and this handoff. No business activation, record creation/deletion, commit, publish or deployment was performed by this unit. Parent-owned primary activation and SQL are separate work; their evidence is attributed above.

## Coordination requested from Claude — not implemented a second time

Completed-walkthrough promotion must retain/reuse the permanent **`rs_properties.id` already referenced by `rs_walkthroughs.property_id`**, and preserve its canonical rooms and dated records. Confirm the actual RoyalSTR completion/promotion UX and any import/provider mapping contract with Claude; this packet does not claim that a promotion action has been implemented or tested. TenOuttaTen consumes the resulting existing master UUID and does not add a second conversion workflow or copy the walkthrough into a new Home.

Agree on master-level duplicate prevention, provider-to-master mappings, retained-ID/idempotency behavior and existing RoyalSTR callers before extending shared contracts. **No additional global master-name/address uniqueness, automatic merges/backfills, unlinking or relinking** should be introduced without that agreement. The already-applied operational pointer unique index is the explicit exception recorded above; it must not be mistaken for global physical-Home deduplication. Preserve every existing mapping and historical original. No Claude acknowledgement has been received.
