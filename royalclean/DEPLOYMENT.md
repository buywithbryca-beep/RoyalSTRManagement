## December 6, 12:49 UTC — LIVE Cleaner and Manager, no login

Owner explicitly rejects the Open testing banner/restart control and Cleaner-to-Manager redirect. Normal root/clean/Profile now show only Cleaner and Manager, both live and credential-free. Manager directly switches to Cleaner. Cleaner offers the existing shared cleaning jobs by property, assigned worker and saved status, selects an actual job and reuses the same native six-app/attendance/media/Analyzer workflow. No new identity/database/provider, assigned-worker impersonation, automatic clock-in, fabricated completion, booking/payment change or reset. The dedicated shared account display name is now TenOuttaTen; technical shared Auth identity/permission flags remain internal, not a separate testing workspace. Normal entry no longer advertises Practice or sandbox. Historical job test provenance is not erased. Existing independently hostable deployment instructions/environment dependencies remain unchanged.

## December 6, 12:27 UTC — owner-authorized open testing

The owner explicitly removes sign-in for everyone and requests all shared OPS records in the existing TenOuttaTen manager, not a restricted property/invitation or fictional Practice. Existing `test-login` v15 is ACTIVE, with the additive `tenouttaten_open` action, www/bare/established Manus origins, no device enrollment, activation, email or password input. It creates only the dedicated real `test-mode@royalstr-ops.app` identity if missing, named Open testing, active admin/is_test with no forced change. It does not reassign jobs or reactivate retired links. Fresh live verification at12:26:57 UTC confirmed a genuine Auth session, matching profile, `is_admin=true`, and visibility of4 cleaning properties,14 jobs and6 profiles. No token is stored in the receipt.

Normal frontend cleaner/manager routes automatically establish this dedicated session; valid personal administrator sessions retain their actual identity. Existing cleaner sessions switch to the explicitly named shared testing account so all records are available, without editing their profiles or assignments. Writes remain real native RoyalSTR operations and anonymous testers are attributed to Open testing, not to an owner or an individual cleaner. Existing manager/native media/Analyzer/attendance logic is reused; no new provider/database/secret is introduced. Ordinary attendance truthfulness, booking protections and existing data are retained. Earlier login, individual-cleaner/device enrollment and designated-property requirements are superseded during this owner-authorized period. The legacy RoyalSTR timed enrolled-device branch is unchanged.

Restore on owner request: set existing Supabase Edge secret `TENOUTTATEN_OPEN_TESTING=false` (or change the explicit public branch to reject and redeploy test-login); deactivate only profile2139f781-2968-48cd-9d8a-c6fe3e31a361 using the existing account action to block already-issued sessions at the native active-profile/RLS checks; remove the OpenTestingAccess wrappers from the two normal App routes and publish the ordinary existing login interface. Never delete cleans/files or restore the retired link. Legacy `app_settings.test_mode_until` is deliberately unchanged. The secret is server-only and must never be VITE-prefixed.

Frontend remains independently deployable to Railway, Render or Vercel with the existing exact instructions and public Supabase build inputs. Deploy this source-controlled test-login function to the same approved Supabase project when reproducing the current behavior; add an independently hosted origin to OPEN_ORIGINS/ALLOWED_ORIGINS. No builder-hosted backend logic. A builder/workspace suspension does not stop existing Supabase records/Auth/storage/Analyzer, but can interrupt the currently Manus-hosted frontend or future builds; independently hosted source keeps operating subject to Supabase and its existing providers. A Supabase suspension stops real data, sessions, private files and Analyzer regardless of frontend host.

Publication and clean-browser functional verification are recorded separately; no physical GPS/clean completion or AI assessment is fabricated or claimed by these checks.

> **December 6 saved GPS map preview:** The owner explicitly requested Google Maps after check-in. The shared private attendance card displays a standard keyless Google map from the persisted arrival coordinates and server timestamp, with saved accuracy and honest verification status. No Maps Static API, API key, billing setup, proxy, backend migration or new environment variable is introduced. Google receives displayed coordinates (not account/job IDs); the iframe and fallback link suppress the private page referrer, and the existing arrival disclosure explains this before consent. It is a live map preview, not a stored screenshot or independent proof of attendance. GPS/time remain in existing Supabase even if Google is blocked; saved numbers/time and a direct Maps link remain visible. The same static source deploys to Railway, Render or Vercel with the recipes below. Workspace suspension does not delete GitHub/Supabase records; builder/hosting suspension can stop this Manus-hosted frontend until independently rehosted. Google availability is separate. No critical logic is hidden in a builder service.

> **Current testing account policy (December 6):** Shared `manage-user` v19 creates email-confirmed, active accounts immediately with no forced password change or invitation requirement. Admin-issued password resets also have no mandatory first change. This is the owner's explicit temporary testing policy; restore onboarding only when instructed. Existing authentication and record permissions remain; outgoing cleaner link destinations are unchanged. No additional environment variables or hosting dependencies were introduced.

# RoyalClean independent deployment

## Final checked normal-administrator source — December 6, 2026

The broad affected run passed **428/428**, the final account/deletion/portable-route follow-up passed **63/63**, and the targeted rejected-owner-entry/legacy regression run passed **81/81**, all with zero failures or skips (overlapping suites are not added together). Final TypeScript and production build passed after removal of the unpublished special owner/cleaner-share entry branches. The retained legacy invitation portal is byte-identical to the last actually published version; the normal administrator uses the existing authenticated `/clean/ops/work/:jobId` path, never the old launcher. Actual read-only Analyzer SQL/gateway inspection confirmed eligible administrator context is real, not the practice sample. No additional Analyzer backend change was needed. See `qa/administrator-work/release-build-check.json`, `analyzer-context-live.json` and `portable-route-check.json`.

Independent Vercel, Render and Netlify recipes now explicitly serve `/reset-password` without caching; the existing Node/Railway extensionless SPA fallback passed five actual local HTTP probes. No host or DNS was changed. At this final-source receipt, full isolated GitHub synchronization and the canonical automatic publishing push are the next release actions; this is not a claim of frontend publication or positive owner/device acceptance. Outgoing cleaner links/recovery destinations and legacy Netlify remain unchanged pending confirmed Auth redirects and genuine account/recovery acceptance. The explicitly retired internal link stays detached; the owner, not Manus, deletes the retained account and four test cleans in Directory.

## Normal administrator and genuine account entry — December 6, 2026, 11:02 UTC

Corrected source uses normal administrator sign-in and the existing Manager Dashboard. Calendar → selected clean → **Open cleaning job** enters `/clean/ops/work/<native job UUID>` with the actual administrator UID, without impersonation or changing assignment. It reuses Rooms, Inventory, Report Issue, Purchases, Before You Leave and the real KDABRA Analyzer. Active work uses actual native clocks/GPS and existing checklist/readiness/QC rules; source checks do not establish physical attendance. Existing attendance map/table/CSV separates assignment from audit-proven clock actors; unknown historical actors stay unknown and private GPS remains out of CSV. Manual master creation/editing uses the shared RoyalSTR identity; only name/address copies in existing linked cleaning configuration are synchronized, not IDs, mappings or history. Cleaner details and deletion use Claude's exact shared `manage-user` actions. Real-work/QC/pay blockers use deactivation; partial storage/Auth deletion receipts cannot be reported as complete success.

Native administrator-work definitions applied **10:50:09 UTC**, actual migration version `20261206105009` (source `supabase/migrations/20261206103500_tenouttaten_administrator_work.sql`). Live readback confirmed `is_assigned` byte-for-byte unchanged and seven existing function ACLs unchanged. Explicit admin-or-assigned work guards preserve actual Auth actor, normal cleaner permissions, paid/history protections and existing notifications. Analyzer eligibility/readability remain service-role-only helpers used by the existing bearer-authenticated endpoint. New admin-only `tenouttaten_manager_work_actors(p_jobs uuid[])` is bounded to 200 job IDs.

Shared-master controls applied **10:57:15 UTC**, actual migration version `20261206105715` (source `supabase/migrations/20261206104500_tenouttaten_master_property_controls.sql`, SHA256 `2300b464527f57116187064fc55a41f2425de55d99fceb22d3602a03086dacf0`). All three new RPCs were read back with authenticated-only execute grants and fixed search paths. They are `tenouttaten_master_property_details(p_id)`, `tenouttaten_create_master_property(p_id,p_name,p_address)` and `tenouttaten_edit_master_property(p_id,p_expected,p_name,p_address)`. Create proves a new UUID before the existing full native upsert. Edit preserves unknown fields and locks/rechecks protected current and retained provider history, mappings, duplicate candidates and CAS. No new table/index, merge, relink or backfill. No actual master/property/job/profile creation/edit/deletion was performed to verify these definitions.

Genuine personal `?code=` entry and `/reset-password` are implemented against existing `link-login`, Auth OTP/recovery/password update and `password_changed` contracts, with fresh identity/role checks, explicit account switching, safe URL cleanup, no open redirects, guarded Back navigation and password-save/synchronization separation. Personal codes remain revocable/reusable under the native protocol, not falsely advertised as one-time. Normal portals expose an explicit existing Forgot password request; no email is sent automatically.

CORS-only endpoint updates are LIVE: `link-login` v14 ACTIVE **10:49:16 UTC** and `password-reset` v7 ACTIVE **10:49:20 UTC**. The latter was rebased on Claude's concurrently deployed v6, preserving RoyalSTR team-origin recovery and legacy cleaner destinations. Eight actual allowed/unauthorized-origin OPTIONS checks passed. No real code exchange, password reset email, invite or password/account mutation was performed for these checks. Cleaner `make_link` and reset/invite destinations still target legacy Netlify; Auth redirect allowlist confirmation and positive genuine account/recovery acceptance remain open. Do not switch cleaner links or retire that site from source/CORS checks alone. The [actual compatibility reply](https://github.com/buywithbryca-beep/royalstr-ops/issues/1#issuecomment-7456229808) requests that coordination.

The owner's 10:59:24 UTC request to retire the remaining legacy internal account link was completed **11:00:46 UTC**. Only exact link `51bb9539-aa15-46a1-8e9e-74ff7059afe2` was set `active=false, cleaner_id=null`. Readback **11:01:01 UTC** confirmed zero remaining link references to `tenouttaten-internal@royalstr-ops.app`, with its account/profile, **4 test cleans, 3 internal sessions and 4 upload records retained**. No account, clean, session, upload or storage file was deleted. The existing session gate requires an active link; inactive-link bootstrap is rejected before account provisioning. Account/test-clean/file deletion is deliberately left to the owner in RoyalSTR Directory. See `qa/shared-accounts/internal-link-retirement.json`. This explicit approved metadata change is an exception to earlier no-business-write verification statements, not permission to run a reset or delete the account.

For an authorized independent restoration onto the existing RoyalSTR schema, apply the source administrator-work migration then the shared-master controls after the prior shared/native dependencies. **Do not replay these already-applied production migrations.** Existing account migrations0095/0096/0097 are Claude-owned shared schema dependencies; retain his canonical source and Directory lifecycle, do not recreate them as competing tables. Restore pre-auth endpoint sources with `supabase functions deploy link-login --project-ref gshyqoxhlzlcscvpecah --no-verify-jwt` and `supabase functions deploy password-reset --project-ref gshyqoxhlzlcscvpecah --no-verify-jwt`; retain `manage-user` JWT verification and coordinate its live version before redeploying. Its portable v18 source is an observed receipt, not permission to overwrite later concurrent versions. Preserve old cleaner/RoyalSTR destinations until the explicitly coordinated switch. No raw personal link, recovery fragment, password or service key belongs in Git or logs.

**Release boundary:** corrected frontend source is currently checked locally but not yet GitHub-synchronized, checkpoint-pushed or published. Fresh public metadata at 10:58:41 UTC still identified `021827997dc080bddfb50c5d4e69f34d65891dbf`, published 09:09:41 UTC. Rejected `e77b7ba` was never released by itself. Full corrected source must be committed and byte/hash-verified in `RoyalSTRManagement` / `royalclean-c1` / `royalclean/` before the canonical auto-publishing push. Protect GitHub main and unrelated files. A later exact source/publication receipt supersedes this dated boundary, not the positive owner/physical-phone acceptance that remains unclaimed.

No new provider, hosting account, API key or database is introduced. The frontend remains a portable static build; all critical SQL/Edge/frontend source is versioned. Existing `.env.example` and exact Railway, Render and Vercel instructions remain authoritative. Workspace suspension does not erase independent GitHub/Supabase; Manus hosting/account suspension can stop this www frontend and Preview. Independent hosting and existing Supabase remain separate; pending drafts depend on the original browser/origin. No DNS change or new hosting service was created.

The obsolete **Open as cleaner** / test-link owner procedure in the dated section below is rejected and superseded. Use only the normal website and actual administrator account.

## Any-cleaner owner testing and manual property deletion — December 6, 2026

The administrator uses Calendar → selected manual job → **Open as cleaner**. `/clean/try?job=<native job UUID>` invokes `admin_open_job` with the existing administrator session; the server resolves the actual assigned active cleaner and property. No second sign-in, initial cleaner password change, offer, schedule window or clock is required to explore all six applications. The same native job is used, never replaced. Newly added existing Auth/profile cleaners, manual jobs at connected properties, and nonzero native fees are supported; imported/submitted/paid/cancelled business work remains protected. The admin sign-in, pay/schedule/evidence/history are preserved. Missing actual home/room configuration produces native configuration errors rather than fabricated Seton defaults.

**Copy cleaner test link** copies `/clean/try#test=<base64url exact five-field session JSON>` only after that same job has opened. This private bearer capability resumes the same saved job through `resume_job`, without Auth login or private-invite bootstrap. Keep it out of Git/public posts. New administrator-issued links/sessions last seven days and are revoked when the issuer/cleaner loses authority or the job assignment/property changes; reopening does not silently revive expired/revoked access. Ordinary official cleaner authentication is unchanged. Broader job links cannot read other jobs or perform management/QC; use the existing authenticated Manager Dashboard. Original private Seton invitations retain their separate legacy contract.

For an authorized restoration on the existing RoyalSTR schema, apply the previously versioned internal/GPS/manager/entity-deletion/master-activation migrations first, then **in order** `20261206094000_tenouttaten_admin_test_launch.sql`, `20261206095000_tenouttaten_any_cleaner_testing.sql`, and `20261206095500_tenouttaten_manual_property_deletion.sql`. Consult their applied headers and the current receipts in `DEVELOPMENT_STATUS.md`; **do not replay an already applied production migration**. Applying definitions is not a job launch, deletion or reset. Deploy the complete existing gateway only after its migrations: `supabase functions deploy tenouttaten-internal --project-ref gshyqoxhlzlcscvpecah --no-verify-jwt`. Include `index.ts`, `adminLaunch.ts`, `delegatedManager.ts`, `manager.ts`, `reset.ts`, `deno.json`, `deno.lock` and `../_shared/sms.ts`. JWT verification is deliberately handled inside each admin route; other routes assert the exact current capability on every operation.

Homes supports **Delete manual property**, not merely deletion of cleaning configuration. Its existing preview dispatch is `tenouttaten_management_delete_preview(p_kind:'manual_property',p_id:<RoyalSTR master UUID>)`; confirmation uses `tenouttaten_management_delete(p_kind,p_id,p_expected,p_confirmation,p_revision)` with the exact preview revision and typed current name. The preview lists every selected master/configuration/checklist row. The backend rechecks source/history, all dependencies, current authority and exact scope transactionally. Airbnb/Hospitable identities and retained provider history are protected; bookings, jobs, other business references or stored media block deletion rather than being silently erased. No actual target is deleted by release verification. Existing four-argument cleaner/configuration deletion remains separate.

No new provider, hosting service, database or environment input is introduced. `.env.example` documents reuse of existing server-only `SUPABASE_SERVICE_ROLE_KEY` for domain-separated job-capability HMAC; that key and internally generated cleaner JWTs never enter frontend code or responses. Real saves and KDABRA remain in the existing Supabase/Analyzer. Full portable source includes every SQL and Edge module. **Railway, Render and Vercel remain supported** by the exact recipes below. Workspace suspension does not remove independent GitHub/Supabase data; Manus hosting/account suspension can stop this www copy and Preview until independently hosted. Browser-origin pending drafts remain browser-specific. No critical backend logic is hidden in Manus, and no host/DNS change is made.

## Property cover upload patch — December 6, 2026, 09:05 UTC

This patch requires **no migration, environment input, provider or hosting change**. It adds an explicit administrator photo picker/preview/save to the existing property configuration, using existing `properties.photo_path` and the private `reference-photos` bucket under the native cleaning property UUID. Existing backend RLS, authenticated accounts and SDK storage calls remain authoritative. JPEG, PNG and WebP are supported up to 10 MB by this cover control; the bucket's larger general media allowance does not raise that limit. Original files and room references are not deleted/reclassified.

The full source follows the same `royalclean-c1` / `royalclean` isolated GitHub delivery and canonical checkpoint procedure below. Railway, Render and Vercel remain supported by the existing exact recipes. Suspending this workspace does not delete independent Supabase files, accounts or records; suspending the builder/hosting account can interrupt this www frontend until independently hosted. No critical upload logic is hidden in a builder backend. The existing `.env.example` is unchanged because all required public Supabase inputs are already documented. Actual photo selection/upload and physical-phone acceptance are not inferred from build or publication.

## Current production owner-operation release — December 6, 2026, 08:39 UTC

The production application is primary: `/clean/` and `/clean/worker` open actual cleaner authentication; `/clean/ops` opens the existing Manager Dashboard. `/clean/practice` is explicitly secondary and isolated. The private Seton invitation remains separate; it is not required for normal production management. RoyalSTR Homes (`rs_properties`) is the master directory, while existing `properties` rows are linked cleaning configurations. **Activate cleaning service** selects a master, reuses its exact existing mapping or explicitly recovers an older unlinked configuration, and otherwise creates only the linked native configuration. There is no independent master creation or automatic relink. Name/address come from RoyalSTR; the linked cleaning editor cannot replace that identity. Hospitable is optional for every cleaning/attendance/QC/Analyzer/report path, including manual and walkthrough-derived permanent homes.

The two additional versioned backend migrations are already applied to the existing `gshyqoxhlzlcscvpecah` project: entity-deletion definitions at **08:34:40 UTC** and master activation/mapping uniqueness at **08:36:42 UTC**, each `success=true`. **Do not replay them on production.** For an authorized independent restoration onto the existing RoyalSTR schema, apply `20261206082500_tenouttaten_entity_deletion.sql` then `20261206083500_tenouttaten_master_activation.sql` after the earlier manager/GPS/internal migrations listed below. They depend on the existing native `rs_properties`, `properties`, `profiles`, authorization and linking RPCs; they are not a replacement database bootstrap. Run migrations once with a project-authorized migration account. Do not call activation/delete/reset merely to validate installation.

The unique partial index on `properties(rs_property_id) WHERE rs_property_id IS NOT NULL` is valid and prevents duplicate mappings from every client, including the existing `rs_link_cleaning_home`. Existing mappings were preserved. A restoration with conflicting duplicate mappings must stop for explicit review, never merge/delete/backfill them silently. Native master creation remains in RoyalSTR; TenOuttaTen does not establish another property identity. The full shared contract and exact RPC payloads are in `docs/ROYALSTR_MASTER_PROPERTY_CONTRACT.md`, prepared for Claude review with no direct delivery/acknowledgement asserted.

The authenticated administrator deletion workflow is **preview → inspect actual dependencies/warnings → type the exact name → confirm irreversible deletion**. It deletes only an unused cleaning configuration or unused cleaner identity. The RoyalSTR master is retained, and linked bookings/configuration/business history/storage references block deletion. Archive/deactivation remain explicit alternatives. Actual anonymous activation, deletion preview and delete were refused **401 / 42501**; no real property/cleaner was activated/deleted for verification. Reset internal tests remains a separate preview-and-approval action; none was approved or executed.

### Exact current hosting/release procedure

1. Clone branch `royalclean-c1` from `buywithbryca-beep/RoyalSTRManagement`; use root directory `royalclean` and Node 22/npm 10.8.2. Supply existing `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` through protected **build-time** hosting configuration. No private key is needed. `.env.example` documents all inputs; `VITE_OPS_MODE=practice` names only the isolated fictional adapter, not the primary route or production authorization.
2. Run `npm ci && npm run check && npm run build`. Publish all of `dist` atomically with `/clean` and `/clean/*` SPA fallback, correct manifest MIME and no-cache HTML/service worker. For a Node static host use `npm start`, honoring provider `PORT` and `HOST=0.0.0.0`. Existing exact Railway, Render and Vercel recipes below remain supported; no such new service is created here.
3. Keep the current www Manus host and domain. Current build is `npm ci && npm run build`, output `dist`, with no Manus backend/database. **Automatic publication was read as enabled at 08:38:22 UTC.** Do not disable the user's setting or submit a duplicate explicit publish. Commit/check the source, synchronize/verify the full isolated GitHub folder first, then fetch/integrate canonical `origin/main` and push the checked checkpoint; that push triggers publication. A source/checkpoint receipt is not a successful deployment receipt.
4. Confirm the final runtime by public `POST /__system__/metadata` with `{}` and matching compiled assets/routes/JSON PWA manifest. Do not infer live delivery or physical-phone acceptance from local build success. Version history/final delivery receipt identify the actual new SHA. Retain the old successful runtime receipt below as historical, not a claim that older code is the new release.

**Independence:** this static frontend can deploy to **Railway, Render or Vercel** using the supplied configurations. Full frontend/assets/lockfile and the new SQL/Edge source are in the isolated GitHub application folder; critical operations remain in the user's existing Supabase, not hidden in Manus. Workspace suspension does not erase that independent GitHub/Supabase copy. Suspension of the Manus hosting/builder account can stop this www-hosted copy and Preview; independently hosted source/backend remain separate, subject to their own accounts. Device-only pending drafts still depend on the original browser/origin and are not a GitHub backup. Existing Supabase/Auth/Storage/KDABRA dependencies still apply after rehosting; approve any changed allowed origin there. No new provider, environment variable, site, DNS change or integration is introduced.

All dated release sections below are historical snapshots. This current production-first architecture/release procedure supersedes old Practice-default, automatic-publish-off and invitation-only instructions while retaining prior evidence.

## Verified live delivery — December 6, 2026, 08:19 UTC

The existing public **https://www.tenouttaten.ca** deployment successfully published runtime checkpoint **`3a6574d8af5c81a0e2a679183c67c08c33decd1a`**. A fresh public metadata request matched that exact SHA; **23/23 static artifacts were byte-identical** to the checked production build, all **seven HTTPS entry/deep routes** passed including `/clean/try` and `/clean/ops`, and `/clean/manifest.json` served `application/json` with the preserved PWA identity. See `qa/internal-testing/published-release-check.json`. The private fragment invitation is delivered separately, never committed.

Complete runtime source was verified as **617 exact files** at GitHub **`05b4b12521d925748414809ddb6e6b206962c37b`**, repository `buywithbryca-beep/RoyalSTRManagement`, branch `royalclean-c1`, folder `royalclean/`; protected GitHub main and outside-folder content were unchanged. This subsequent documentation/receipt-only update does not change or republish that runtime. Its final source synchronization is recorded by the following GitHub commit history. The dated prepublication sections below are historical snapshots, not current delivery blockers.

The build, publication and scoped actual shared-record/media/KDABRA/QC receipts do **not** declare official launch or complete owner acceptance. Positive phone GPS/camera/authenticated-admin operations and a delivered test SMS are not claimed. No reset was approved or executed; the admin-only reset still requires exact preview and approval. Railway, Render and Vercel portability and existing Supabase independence are documented below/in `DEPLOYMENT.md`; suspension of Manus hosting can stop this www copy, while independent GitHub source and Supabase remain separate. No new host, provider or DNS change occurred.

## Release handoff — December 6, 2026, 08:17 UTC

Final bounded release checks passed: **219/219** (95 internal/native checks plus 124 manager-helper/OPS gateway regressions), TypeScript, production build and actual Deno checking. `qa/internal-testing/release-build-check.json` records this source/build evidence. Subsequent checkpoint, full isolated GitHub source comparison and frontend publication are separate receipts in Version history/the release handoff; they are not inferred from tests. The following dated prepublication snapshots retain their then-current delivery state, not a claim that a later successful publication is still pending. Positive owner phone GPS and authenticated native administrator acceptance remain open; no internal reset is approved or executed.

## Current receipt: December 6, 2026, 08:09:57 UTC — backend active; frontend delivery pending

The native manager review/reset migration `supabase/migrations/20261206080000_tenouttaten_manager_actions.sql` was applied at **2026-12-06 08:09:39 UTC**, with `success=true`. `tenouttaten-internal` **version 4 is ACTIVE** as of **08:09:57 UTC**, including `index.ts`, `manager.ts`, `reset.ts`, `deno.json`, `deno.lock` and `_shared/sms.ts`. Version receipt: `/home/ubuntu/.mcp/tool-results/2026-12-06_08-09-57.678937420_supabase_deploy_edge_function_ec23afa0.json`. These are backend receipts, not evidence that the current frontend is published, checkpointed, committed or source-synchronized. The current frontend is **unpublished and uncommitted**; final checkpoint/source sync/publication and owner phone/authenticated-admin acceptance remain pending.

Final source checks passed: `npm run check`, **95/95 focused checks at 08:13 UTC**, `npm run build` and actual configured `index.ts` Deno check at **08:13:54 UTC**. Focused coverage is internal modules, reset, native management/property configuration/report actions and profile navigation. Logs: `/home/ubuntu/tenouttaten-final-focused-checks.log` and `/home/ubuntu/tenouttaten-final-build.log`. Separate historical manager-helper/OPS isolated-fixture updates are still in progress, not claimed complete. These checks are not deployment or owner acceptance.

The existing native Manager Dashboard now mounts property create/edit/archive, cleaner create/deactivate/reactivate, property-owned rooms/checklists/items/supplies/reference media/room mapping, issue-status changes, purchase approve/reject and native QC approve/request corrections. They use actual existing Supabase authorization and compare-and-swap (CAS) checks, not RoyalSTR's legacy UI or a public invitation with broad administrator rights. Archive/deactivation are not permanent deletion. Mounted controls and an applied migration do not establish positive owner-admin acceptance.

**Reset internal tests is mounted only on normal authenticated administrator Home.** Click preview first to read the actual exact records, storage objects, category counts, blockers and warnings; approval then requires typing `RESET INTERNAL TESTS`. The backend revalidates and freezes the actual scope/CAS, removes only exact returned paths through the Storage SDK, then transactionally finalizes the database deletion. Storage/database deletion is non-atomic. Any uncertain/partial storage or finalization outcome retains a frozen partial receipt with no automatic retry or unfreeze. The scope includes the designated Seton test setup and invitation link; there is no automatic reseed or link restoration. Delivered texts cannot be unsent. Business/Hospitable history and the marked service identity are protected. **No reset has been approved or executed.** Actual v4 no-auth preview and confirm requests both returned **401**, saved in `qa/internal-testing/reset-authorization-check.json`; no positive authenticated-admin preview is available.

Dated earlier milestones below are retained as historical evidence, not current frontend delivery or acceptance receipts. The current receipt and shared-internal-stage sections take precedence over older practice-only, read-only, migration-not-applied and QC-handoff statements. Existing environment documentation, exact independent hosting recipes and suspension disclosures remain applicable; no new provider is required.

## Current stage: shared Seton Social internal testing, not official release

The latest user instruction replaces cleaner credentials and scheduled assignments as internal test prerequisites. `/clean/try` uses a revocable invitation fragment and server-verified test session, automatically opening The Seton Social and the approved six applications. No individual tester profile, password or official onboarding is requested. Clock in/out are optional test actions; real KDABRA and saved media/notes/assessments use the existing RoyalSTR backend. The normal `/clean/worker` and `/clean/ops` authentication architecture remains available unchanged for eventual official release, which only the user declares.

The user's latest reporting priority is the **existing Manager Dashboard**, with the same Home/Calendar/Cleaners/Homes/Quality Control/Reports views and actual shared records across devices. Before v4, actual gateway v3 verification used two independent no-login Seton sessions: both read the same two native jobs, saved note/QC and byte-identical private photo. One real KDABRA Claude Sonnet 5.5 assessment (`claude-sonnet-5-5`) had already been saved earlier; no additional AI result is inferred from the v3/v4 checks. Explicit clock actions now require real fresh device GPS and save actual server time/coordinates/accuracy/capture time after the successfully applied GPS migration; old missing GPS stays missing. Missing GPS was actually refused; no positive device GPS was fabricated or verified. Clock is optional for exploration, and attendance is not inferred from submission checkout. The internal invitation exposes only its positively mapped test jobs; normal Manager OPS requires the existing active administrator account for business records and home/cleaner administration.

The narrowly scoped `tenouttaten-internal` Supabase function holds the backend session for one hidden internal service identity; no admin/service JWT or password reaches the browser. Invite/session hashes and object permissions are test-only metadata with no public table policy. Existing native jobs/sections/photos/issues/reports/storage are reused, limited to the designated test property and session. Existing `seed` provenance excludes these records from business automations; a strictly mapped active internal-session exception permits the real Analyzer while all ordinary seed/Practice behavior stays unchanged. No competing intelligence engine or new provider is created.

Invitation keys are revocable scoped capabilities, not production credentials. Keep their raw values out of Git/environment examples; only their hashes are stored in Supabase. Private uploads/API data are not service-worker cached. Optional SMS requires an explicit recipient, permission and send action and uses the existing server-side Twilio configuration with bounded test sends; no automatic guest/business text is initiated by opening the link or testing the clock. Real provider refusal/uncertainty must remain visible, never reported as a delivered SMS.

The source includes the test gateway and migration so this is independently deployable, not critical logic hidden in Manus. Apply only the versioned internal metadata migration to the existing approved Supabase project and deploy that function with its own capability validation. Keep existing production auth/policies and shared Analyzer unchanged apart from the specific test-session Practice predicate exception. The frontend build still uses only the documented existing public Supabase inputs; the backend's automatic Supabase runtime/service values and existing Twilio secrets remain server-side. The exact invitation and observed deployment receipt are delivered separately after live verification, not embedded as a public source key.

### Exact internal backend hosting instructions

Use the existing approved Supabase project, not a new database. From this application's root, authenticate the Supabase CLI using your own project-authorized account, run `supabase link --project-ref gshyqoxhlzlcscvpecah`, and deploy the included gateway with `supabase functions deploy tenouttaten-internal --project-ref gshyqoxhlzlcscvpecah --no-verify-jwt`. This is intentional: the function verifies its own invite/session capabilities, or actual administrator JWT/role for administrator actions, on every request. Include `index.ts`, adjacent `manager.ts`, `reset.ts`, `deno.json`, `deno.lock` and `_shared/sms.ts`; no private key goes into frontend hosting. Existing `manage-user` version 17 became ACTIVE at **2026-12-06 07:59:52 UTC**, with `verify_jwt=true` and only the reviewed origin correction for www/apex TenOuttaTen. Restore it with `supabase functions deploy manage-user --project-ref gshyqoxhlzlcscvpecah`, retaining JWT verification; its account/ban/audit behavior is native, not a new account service.

The December 6 internal migration is already applied to this project; do not replay it. For an approved restoration, apply the exact SQL in `supabase/migrations/20261206073000_tenouttaten_internal_testing.sql` once through Supabase migrations/SQL Editor before gateway use. `supabase/seed-seton-social.sql` is guarded native test-home provisioning and includes the existing `cleaning_section_rooms` map. This live gateway deliberately pins the observed Seton property/home/template UUIDs; a restoration to different generated IDs requires updating those three scope constants in both gateway and migration, not silently selecting another property. Do not apply these files to unrelated business properties.

The GPS migration `supabase/migrations/20261206075500_tenouttaten_clock_gps.sql` was also applied successfully at **2026-12-06 07:58:38 UTC**; do not replay it. For restoration apply it after the internal metadata migration, before deploying the updated clock caller. It replaces the obsolete two-argument service-only clock signature, adds nullable GPS fields without backfilling history, and preserves explicitly saved checkout time/location through report submission. Location failure does not block the applications. Source checks do not prove a real phone location capture.

The native manager review/reset migration `supabase/migrations/20261206080000_tenouttaten_manager_actions.sql` is already applied with `success=true` at **08:09:39 UTC**; do not replay it. An authorized restoration uses that exact migration after the internal metadata/GPS migrations, before the v4 manager-review/reset caller. Applying these function definitions is not reset approval or execution; do not invoke confirm/freeze/storage deletion/finalization merely to verify deployment.

The exact protocol and hash-only invitation insertion are in `supabase/functions/tenouttaten-internal/README.md`. An active link is enough to enable testing; no extra environment setup is required. Optional `TENOUTTATEN_INTERNAL_ENABLED=false` disables the endpoint; optional `TENOUTTATEN_INTERNAL_ORIGINS` changes allowed origins. Existing automatic Supabase runtime values and optional existing Twilio variables are documented in `.env.example`. The current invitation expires June 4, 2027 and sessions can last 30 days; server limits still apply. Revocation is `UPDATE public.tenouttaten_internal_links SET active=false WHERE id='<the intended link UUID>';` after confirming the intended link, not deletion of saved originals or reports.

The owner-login/scheduled-job instructions in the earlier release section below are historical official-workflow testing instructions, not prerequisites for this current internal link.

## Historical December 6 production-release assembly and owner phone instructions

The user confirms no cleaner/property currently depends on TenOuttaTen and authorizes hands-on testing on the actual infrastructure. Preserve working Practice, but do not develop it further. Claude's existing `cleaner-analyzer` endpoint is live; read-only checks confirm www CORS, unauthenticated SIGN_IN refusal, the enabled backend switch and the fixed same-job Report Issue predicate. Use the existing Supabase SDK/session, native property/job/checklist/storage records and KDABRA gateway. No new backend/provider or private key is needed.

Testing addresses are `https://www.tenouttaten.ca/clean/worker` for cleaner access and `https://www.tenouttaten.ca/clean/ops/calendar` for the existing manager controls. Sign in with the existing active administrator to create/reschedule/assign clearly labeled test jobs, and with the existing cleaner for actual attendance and cleaning. Do not set the cleaner's `is_test` flag or use `external_source=seed` to unlock production Analyzer: backend Practice eligibility deliberately rejects those. A test label/provenance identifies cleanup records without pretending they are fictional local data. Existing reservation-linked jobs, payments, guest communications and booking/Hospitable automation remain untouched by this release work.

For an immediate phone test, assign Buwithbry a labeled test job with a start about 10–30 minutes in the future, accept its actual offer and check in at the property's real permitted location. The backend opens arrival 60 minutes before start and requires the property geofence and usable fresh GPS. A newly created past/current-start assignment follows existing Calendar behavior and does not automatically send a new offer; use the near-future schedule rather than bypassing acceptance or attendance. Admin-only accounts remain manager accounts and are not selectable as cleaner/Analyzer targets.

Buwithbry is an active nonpractice cleaner. The prepared `analyzer_test` job is accepted but scheduled for December 8; no eligible active job was observed at the read-only check. Reschedule an authorized test job through existing management, then actually check in within its server window with foreground GPS. Do not fabricate a check-in or bypass backend authorization to illuminate the tile. Physical iPhone authentication, camera/HEIC, media upload, KDABRA assessment and receipt remain hands-on acceptance, not inferred from source/build/HTTP checks.

The current PWA identity remains `/clean/` for id/start/scope with unchanged icons. This release adds a byte-identical `manifest.json` alias and links it from the online/offline shells because the existing Manus host served `.webmanifest` as octet-stream. Verify the JSON alias's actual published content type. Updates are explicit and guarded by real pending work; private/auth/API/property responses are never added to the offline shell cache.

Native OPS actions retain their real limitations: completion and checkout are one `finish_clean` operation, counts have only existing native fields, and media/QC are not an immutable full version ledger. Non-idempotent offer/issue/purchase operations must not be automatically replayed after an uncertain response. Visible read verification/partial outcomes are proportionate protections for owner testing, not a new infrastructure project. No real business write is executed just to validate the deployment.

Native QC approval is connected for these labeled test jobs; correction decisions and room reopening still require existing OPS administration. Actual notification insertion can invoke the existing internal push trigger, so do not equate a database notification with confirmed device delivery. The release does not execute guest communication, payment or booking sync.

Use the exact portable build and hosting recipes below. Public production inputs are still only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, configured at build time; `VITE_OPS_MODE=practice` preserves the independent default and is not the real-portal permission switch. Source must be synced to `RoyalSTRManagement`, branch `royalclean-c1`, folder `royalclean`; GitHub main and other sites are not changed. Publish the checked managed checkpoint once to the existing www Manus host, then compare live metadata and assets to that saved build. Historical SHA observations below are pre-release evidence, not the new runtime version.

Railway, Render and Vercel can independently host this complete static frontend; no critical production logic is hidden in Manus. If this workspace is suspended, independently hosted code and RoyalSTR Supabase remain separate. If the Manus builder/hosting account is suspended, this Manus-hosted www copy can stop, even though GitHub source and Supabase data remain independent. Browser-origin device drafts are not workspace/GitHub backups. Apex DNS is deliberately unchanged and is a later correction, not a reason to replace the working www host.

## December 6 production release: reuse verified existing hosting

The verified host is reused; no new Netlify site or DNS change. Claude's endpoint-ready confirmation has been received. The current production section above supersedes the pre-ready and older no-deploy/new-site-only/preparation-only clauses below; their historical evidence is retained.

**Verified current hosting:** `https://www.tenouttaten.ca/clean/` serves the existing Manus static deployment, not Netlify. The active custom www binding points to `cname.manus.space`. POST to `https://www.tenouttaten.ca/__system__/metadata` returned live source `ba7afca0a82c6a5e8601993e1aa177c7c8830568`, published `2026-12-06T06:12:06.542513376Z`. Existing isolated GitHub source is `7eaa2d8d7f5261c66ff4b299b54e51ac7f0fb806` on `royalclean-c1`, folder `royalclean/`; the previous full-source comparison verified all 559 files exactly. These two commits identify separate managed and GitHub histories, not different interfaces.

**Apex is not yet verified working:** `tenouttaten.ca` is absent from this project's domain bindings. At the December 6 check it resolved to mixed A records `104.18.26.246`, `15.197.148.33`, `3.33.130.190`, with nameservers `ns17.domaincontrol.com` and `ns18.domaincontrol.com`; HTTPS failed before HTTP on the tested connection. Earlier requests also saw a parked page. These are observations, not proposed DNS values or permission to edit them. Keep the active www hostname and existing browser origin; no DNS/site creation was performed.

### Release on the existing host

1. Obtain Claude's endpoint-ready receipt for the existing `gshyqoxhlzlcscvpecah` project and approved V2.3 function, including release-stage checks, allowed production origins and the test-window switch state. Do not infer readiness from sandbox receipts or the presence of a publishable key.
2. Complete the minimal real frontend adapter using the existing `getExplicitOpsClient()` session, final V2.3 wire and same-session `rs-media` uploads. Use a separate mode/cleaner/job namespace; retain original-first media, atomic revisions, same-ID recovery and no simulator fallback. Do not relax the DEV-only sandbox guards or change Practice storage. Correct Analyzer eligibility to include assigned `in_progress` or `corrections_required` jobs irrespective of an old checkout timestamp.
3. Keep the existing public BUILD inputs `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in protected host configuration, pointing only to the approved RoyalSTR project. Keep `VITE_OPS_MODE=practice`; it is not the Analyzer authorization switch. Do not add private AI/service-role/Hospitable credentials. The actual server switch and cleaner authorization remain authoritative. `.env.example` documents every current input.
4. Run the existing pinned build from the application root: `npm ci && npm run build`. Current managed static configuration already uses that exact command and `dist`, with database/server features off. Preserve `/clean/` manifest/worker scope, bundled assets/fonts/icons, no-cache worker/HTML and no private API caching.
5. Save the checked version as a managed checkpoint, sync/verify the full isolated GitHub folder and preserve GitHub main/other paths. Automatic publication remains off. Explicitly publish that checked checkpoint to the existing bound project, then verify live metadata names the delivered source and verify HTTPS/routes/PWA. Do not create a replacement site or new domain to perform this release.
6. Use `https://www.tenouttaten.ca/clean/worker` for the approved real cleaner iPhone test once the release is ready. Existing password authentication needs no new callback. Confirm actual original-file retention, real upload/analysis, same-home/section management receipt and return without losing cleaning progress. Physical iPhone acceptance is not established by desktop/static HTTP checks.

Historical pre-release observation at source ba7afca: that published version did not yet contain the real Analyzer adapter or full native cleaner writes. The assembled release now connects actual attendance, room completion and protected native finish; its successful publication must be confirmed independently rather than substituting practice actions.

Historical read-only published checks at ba7afca confirmed five files byte-identical to that build: main JS, main CSS, service worker, manifest and192px icon. Its worker cache was `royalclean-shell-f4c8d22f45c7e22c`; the .webmanifest MIME issue is addressed by this release's same-content JSON alias. See `qa/production-release/artifact-checks.json` for the retained old observations, not a current runtime receipt. Physical iPhone installation/auth/storage/AI acceptance remains separate.

**Portability and suspension:** full code/assets/lockfile/scripts are independently hostable using the Netlify, Railway, Render and Vercel recipes below. No new service was created. Reusing current Manus hosting means that live copy and Preview still depend on Manus account/service availability; GitHub, an independently deployed copy and the existing RoyalSTR Supabase backend do not. Confirmed device data remain browser-origin-specific; neither GitHub nor the workspace is a data backup. Actual auth/storage/KDABRA depend directly on the existing Supabase/backend accounts and shared engine, not a new Manus backend.

Reviewed December 5, 2026 against current official host/Vite/Supabase guidance. **Railway, Render and Vercel are supported independent hosting options**, not deployments made here. HOSTING_REVIEW.md records sources and provider caveats.

## Historical practice-stage scope and approval boundary

RoyalClean's current build is an **isolated fictional practice app**, not connected production operations. It implements a device-only end-to-end cleaner journey: actual unverified clock/time/location, room checklists and original photos, relevant supplies, issue reports, purchases/receipts, final checks, Clock Out/immutable summary and a local QC/photo-management role demonstration. No attendance, notification, upload, approval or readiness is sent to RoyalSTR.

Practice clock/rooms/turnover persist with verified localStorage; actual photos use atomic IndexedDB metadata/original blobs. Confirmed work survives normal reload and reopening on the same origin/profile/device. Site-data clearing, browser eviction/private mode or changing host/device can remove or separate local work. Files which cannot enter device storage remain in memory with explicit warning and retry/discard/unload protection; overriding the warning with forced close can lose never-saved changes. There is no remote upload/backup promise.

The app-owned branded PWA starts/scopes at `/clean/`. Production builds include a safe empty offline shell, immutable bundled assets and explicit public fixture/icon whitelist; no API/auth/confidential property response is cached. Updates require explicit action and protect unsaved work. Custom manifest/vector/Apple/PNG/maskable assets are bundled. Real phone installation/camera/OS recovery still needs physical device acceptance.

**Release state:** automatic publication is off and this development version has not been published. Latest instructions authorize C2/C3/C4 and safe integration preparation; automated infrastructure remains future work, not a blanket development hold. The actual OPS source/PROJECT_STANDARDS/action-policy mapping is missing, as documented in INTEGRATION_FINDINGS.md. Production changes are listed individually in RELEASE_GATES.md with proportionate prerequisites. No production migration/live write was authored or applied. Source synchronization/checkpointing does not publish.

**No Netlify, Vercel, Render, or Railway deployment has been performed.** Obtain user approval before creating a hosting service, connecting a production domain, or attaching this app to any production system. In particular, use a **NEW standalone Netlify site only**: do not edit, relink, replace, or deploy to an existing Netlify/CasaConnect site. No live CasaConnect route has been changed.

## Source and toolchain

- Repository: `https://github.com/buywithbryca-beep/RoyalSTRManagement`
- Isolated source branch: `royalclean-c1`
- Application/source root within the repository: `royalclean`
- Last complete pre-review local milestone: managed checkpoint `9512c975d086a2440630a10151e63f217e507526`, 127-file byte-exact GitHub source at `998b3374f036c2d3245e2b2aa7e72e679c2c706a`. Use the current isolated branch tip for this review's later changes.
- Verified foundation commit: `a88c473f9a8c8c9258c291b638c279128c5d5337`. This identifies the verified foundation, **not** a claimed final C1 release commit.
- Complete C1 source commit: `fcfbe0ef6acace827106f41ec1fced030086ddb9`. All 51 files were verified byte-for-byte against local source, assets, lockfile and screenshot evidence. A subsequent documentation-only commit records this verification; use the current `royalclean-c1` tip for the latest notes.
- The managed `main`/Manus checkpoint is separate; do not substitute it for this isolated source branch or merge it as part of deployment.
- Node.js **22.12.0 or newer**; npm **10.8.2**. Use Node 22 on hosts for consistency. `package-lock.json` must be committed; do not replace `npm ci` with an unpinned install during deployment.
- React 19, Vite 7, TypeScript; Vite base is `/`, build output is `dist`.

No credentials or environment file are required for practice. `VITE_OPS_MODE` defaults to `practice`; the new offline preflight rejects `live` or unknown modes because no live adapter is implemented. Optional `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` can be staged for the existing OPS project, but are not used by the practice app and never activate a connection. `.env.example` documents these public build inputs and the server/toolchain variables. `npm run check:ops`, `npm run build` and the development prehook validate known public credential names/formats and target isolation without contacting Supabase or printing values. This is not a comprehensive secret scanner or credential/RLS validation.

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

The client owns `/clean/`, `/clean/jobs`, `/clean/earnings`, `/clean/profile`, `/clean/job`, `/clean/job/rooms`, `/clean/job/rooms/:roomId`, inventory/issues/purchases/final checks/summary, and `/clean/management`. Direct navigation and refresh require an HTML fallback for these client routes. The build base remains `/`, **not** `/clean/`: Vite-generated files are served at `/assets/...`, while illustrative photos from `public/clean/assets` are served at `/clean/assets/...`. Google Sans Flex comes from pinned `@fontsource-variable/google-sans-flex` 5.3.2 and is bundled locally; exact Geist Serif Regular and Geist Mono Regular/Medium assets and OFL notices are included under `/clean/assets/fonts`. Do not strip `public`, exclude font/license files, introduce a CDN font dependency, or rebase the build to `/clean/`.

`serve.mjs` uses only Node built-ins and serves only `dist`, resolved relative to the script rather than the shell working directory. It supports GET and HEAD, rejects malformed URL encodings and traversal attempts, checks symlinks remain within `dist`, and uses the index fallback **only for extensionless paths**. Missing asset URLs such as `.js`, `.webp`, `.woff2`, `.svg`, and `/favicon.ico` receive 404, never the app HTML. A built favicon is served normally with its MIME type; the server does not invent a favicon or use the SPA as one. Unsupported methods receive 405. Startup fails clearly if the build is missing or the port cannot be bound; request errors are handled without exposing filesystem details.

Index HTML and HTML route fallbacks have `Cache-Control: no-store`. Vite hash-named files under `dist/assets` have `public, max-age=31536000, immutable`; ordinary unversioned assets require revalidation. Deploy the complete build atomically where supported to avoid an old index referencing removed chunks.

## Hosting recipes — configurations only, not deployed

Always select `royalclean-c1`, confirm the source root is `royalclean`, and obtain approval before creating a different hosting service or changing domains. For actual cleaner/manager operations, configure both existing public build inputs `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in that host's protected build environment before building. No private backend credential is required on the frontend host. `VITE_OPS_MODE=practice` preserves the isolated fictional adapter and does not make Practice the primary route or unlock production permissions.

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
- Install Command: `npm install --global npm@10.8.2 && npm ci`.
- Build Command: `npm run build`.
- Output Directory: `dist`.
- `royalclean/vercel.json` contains only the two SPA rewrite patterns `/clean` and `/clean/:path*`, both targeting `/index.html`.

Configure the project root and Production Branch `royalclean-c1` in Vercel settings; `vercel.json` cannot select them. Preserve the scoped rewrites. Explicit worker/manifest revalidation and hashed-asset headers are now supplied. Keep automatic Git deployments off during this preparation; do not connect an existing landing project. When staging optional public OPS values, set them in the intended build environment and redeploy only after release approval.

### Render — static site

- Create a new **Static Site**, not a backend web service.
- Source branch: `royalclean-c1`; Root Directory: `royalclean`.
- Build Command: `npm install --global npm@10.8.2 && npm ci && npm run build`.
- Publish Directory: `dist` (relative to that root).
- Node: 22.12.0 or newer.
- Rewrite `/clean` → `/index.html` and `/clean/*` → `/index.html`, action **Rewrite** (not Redirect).

For a manual site, set `NODE_VERSION=22.12.0`, `SKIP_INSTALL_DEPS=true` and `VITE_OPS_MODE=practice`, matching the supplied blueprint. This avoids Render's extra implicit dependency install; the build installs pinned npm and runs `npm ci`. For a Blueprint, specify **Blueprint Path `royalclean/render.yaml`**, relative to the repository root; `rootDir: royalclean` and `staticPublishPath: dist` then select the app correctly. `autoDeployTrigger: off` is preserved, but importing a Blueprint can create/deploy a site and still requires approval. Explicit HTML/cleaner route, worker/manifest and immutable hashed-asset headers are supplied. Optional public OPS values belong in build environment inputs, not committed YAML.

### Railway — Node static service

- After approval, start a **new empty service** so source/build settings can be set before the first deployment. Connect the existing repository and choose branch `royalclean-c1`; set service Root Directory to `/royalclean`.
- Use the detected app-root `Dockerfile` as the chosen build path. It selects Node 22 and npm 10.8.2; leave a separate custom Build Command empty because the Dockerfile installs/builds.
- Leave Start Command empty to use the image CMD `node serve.mjs`, or explicitly set that same command. Healthcheck Path: `/clean/`, which returns the local static shell; this is not OPS health.
- Railway supplies `PORT`; leave `HOST` unset to use `0.0.0.0`. Do not hardcode the service port to 3000 when the platform provides one.

Set `VITE_OPS_MODE=practice` and both existing public OPS values under service Variables for a live cleaning/manager build. The Dockerfile declares their ARGs in the build stage. No extra database/volume/backend service is needed. Keep a newly created independent host's automatic deploys disabled until its release settings are approved; this does not change the user's current Manus auto-publish setting. A native Node builder is an alternative only if intentionally configured instead of Docker detection: build `npm install --global npm@10.8.2 && npm ci && npm run build`, start `npm start`.

No legacy `railway.json`/`railway.toml` is added: Railway now deprecates Config as Code in favor of IaC. Official pages disagree on the legacy cutoff date; the dashboard/Dockerfile recipe avoids that ambiguity and does not require adding project-wide IaC for this app.

### Docker — optional, app-root build context

From `RoyalSTRManagement/royalclean`:

```sh
docker build -t royalclean-c1 .
docker run --rm -p 3000:3000 royalclean-c1
```

The build context must be `royalclean`, not the repository root. The two-stage `node:22-alpine` image pins npm 10.8.2 for `npm ci` and `npm run build`; the runtime copies only `dist` and `serve.mjs`, runs as the non-root `node` user, exposes 3000, and defaults to `PORT=3000` / `HOST=0.0.0.0`. There are no runtime npm dependencies. `.dockerignore` excludes local environment files, credentials, dependency trees, and source-control metadata. Rebuild the image for source changes.

To stage the user-selected public inputs from an already protected local environment, use `docker build --build-arg VITE_OPS_MODE=practice --build-arg VITE_SUPABASE_URL --build-arg VITE_SUPABASE_PUBLISHABLE_KEY -t royalclean-c1 .`. The bare build-arg names read local environment values without putting values in the shell command. Build arguments are **not secret storage**. Runtime `docker run -e VITE_...` cannot change a compiled Vite bundle. No Docker image build or provider deployment was performed during this review; local typecheck/build and offline preflight tests are the available evidence.

## Historical preparation of the existing live OPS integration

Use only `https://gshyqoxhlzlcscvpecah.supabase.co`. A URL alone can be staged; when adding a key, use the existing `sb_publishable_` key through protected environment input. The offline preflight rejects another project (including the unrelated landing/lead project), endpoint paths/credentials, server-secret formats/names and unsupported live mode. It checks format/target, **not whether a key is authentic or belongs to that project**. Its deliberate publishable-key slot does not accept legacy JWTs; do not rotate/disable keys used by other apps.

Set public values at **build time** on Vercel/Render or through Railway Docker ARGs. Rebuild after a public-value change; changing only runtime variables cannot modify an already built static bundle. Keep `HOSPITABLE_TOKEN` in the existing Supabase function secret store. Do not copy it, a service role key, secret key or database password into any frontend/host ARG. No new provider, SDK, key, database, auth system or synchronization engine was introduced.

The next integration step requires the actual existing OPS source and PROJECT_STANDARDS.md, or relevant read-only migrations/policies/grants/RPC/Edge Function source export. Map assignment reads, attendance acknowledgement/management notification, media ownership/storage, inventory/issues/purchases, protected finish/QC and shared readiness to real contracts. Use the already deployed `hospitable-sync` for reservations/changes/cancellations/deduplication/rescheduling; do not call it to discover its contract.

After that mapping and hostname approval, inspect persistent existing Supabase Auth sessions/refresh and cleaner/manager row/storage permissions with authorized test identities and an approved fictional assignment. Map the actual callback route before adding an exact cleaner redirect to the shared allowlist. **Preserve the existing Site URL, redirect entries, email defaults and landing-page consumers** unless a specific change is approved. Do not invent an auth callback or loosen policies to make a demo work. URL/key alone do not authenticate a cleaner or expose SQL/function definitions. No live integration is enabled by this configuration preparation.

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

Historical practice-stage limitation: production auth/assignments, verified attendance/notifications, remote photo uploads/submission, Hospitable synchronization/review/readiness and earnings/payments were **not connected at that stage**. They were already unavailable in that practice build rather than becoming unavailable because of suspension. The current native connections and their still-pending acceptance are documented at the top; they depend directly on gshyqoxhlzlcscvpecah's existing OPS actions/roles/storage and server-held credentials. No second backend or operations engine was introduced.

## Historical December 5 manager workspace addition

The same portable static build now serves `/clean/manager`, `/clean/manager/calendar`, `/clean/manager/cleaners`, `/clean/manager/homes`, `/clean/manager/quality`, `/clean/manager/reports`, and manager cleaner/home/job detail paths. Existing scoped `/clean/*` SPA rules cover these routes; no new runtime server, provider or environment variable is required. The cleaner design/workflow remains unchanged. Access the manager through Profile → Open manager dashboard. This entry is explicitly unauthenticated device practice, not production manager access.

Manager scheduling uses a separate bounded device-only store; confirmed cleaner evidence continues to use the original clock/room/turnover stores and actual original IndexedDB Blobs. Scheduling changes do not import or cancel a Hospitable reservation, deliver an assignment or enable new cleaner workflows. Only the original Willow/Maya assignment remains connected to the existing protected practice cleaner journey. Homes reuses configuration and existing photo controls instead of creating another property administration system. QC/reports keep attendance, local submission, local review and unknown readiness/fees/payment distinct. CSV export is local; Google Sheets remains unavailable until existing configuration is provided.

Manager source and actions are included in GitHub and do not call Manus runtime backend services. An independently hosted manager continues to work subject to its host, HTTPS/browser features and same-origin device storage. Suspension of this workspace/account affects Manus Preview/hosting, not an independent deployment or GitHub. Live OPS/Hospitable/notifications/shared RoyalSTR/KDABRA history are still disconnected, not hidden platform services that would stop upon suspension. Reuse the existing OPS source/policies/functions once supplied; do not enable a competing backend to bypass the current mapping gap.

Manager mutations require the browser's Web Locks API in a secure context (HTTPS, with localhost allowed for development). One origin-wide exclusive lock spans fresh record checks, original verification, writes/readback and returned snapshots. If unavailable, the manager remains readable but editing/review is disabled; no unsafe concurrency fallback is used. Lock acquisition times out after five seconds without running the queued mutation. An acquired critical section is not released simply because a caller times out. Pending review saves use explicit exact-candidate retry and stay distinct from newly requested decisions.


## Seton Social sample and supplied branding

The December 5 sample name/address/photos and RoyalClean logo update adds no environment variables or backend services and uses the same Railway, Render and Vercel instructions above. Runtime photos, header logos, favicon and install icons are bundled in `public/clean/assets/`; byte-exact supplied originals and provenance are retained in repository `assets/source/`, outside the published `dist` output. The existing CDN `app.config.ts` icon is builder metadata only. Independent hosting does not depend on that CDN or the builder account for app branding/photos. Stable historical `practice-willow` storage identifiers intentionally remain to preserve device progress; they are not user-visible property names or an OPS migration. Existing saved custom hero photos and immutable submissions are not deleted/replaced by changing the default sample.

## Historical December 5 explicit existing OPS manager read integration

This section supersedes the historical statements above that no SDK/auth/read adapter exists. The existing six manager sections are reused; the cleaner interface, supplied icon, Practice Mode and current Manus domain remain unchanged. `@supabase/supabase-js` is pinned to the existing OPS source version `2.120.0`. All authentication, mapping, reads and error handling are in portable source; no Manus server/database/runtime logic is used.

Use the same Railway, Render or Vercel instructions above. To enable the separate manager entry, configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in the selected host's **build environment**, using only the existing OPS project and existing publishable key. Leave `VITE_OPS_MODE=practice` because live cleaner writes and safe manager mutations are not complete. Build with `npm ci && npm run build`; no additional service, database, migration or auth provider is needed. Docker/Railway use the already declared two public build ARGs; changing runtime environment after a static build is insufficient. Every variable remains documented in `.env.example`.

Open Profile → **Open live OPS manager**, or `/clean/ops`. It uses password sign in to existing Supabase accounts, fresh server user/profile/admin permission and existing RLS. No signup, credential reset, automatic test login, redirect callback or shared auth-default change occurs. Only an active existing administrator can load records. Session storage is separately scoped to this RoyalClean origin/key; sign out affects this device's session, not other account sessions. Practice Mode does not initialize the live client, load live business records or refresh live data. Re-entering OPS verifies the session rather than trusting cached roles.

The mapped adapter reads native reservations/jobs/attendance/progress, property templates/current private references, shortages/issues/receipts, recorded fees/paid flags, own recorded notifications and the existing caller-scoped journal. Private file URLs expire; report media are stored OPS files which may be compressed, not promised camera originals. Business records and private media are not persisted to offline/public caches. Authentication failure removes the live snapshot; ordinary read/network errors visibly mark any retained memory data stale. Read-only fixture tests do not establish deployed schema/policy parity.

Live schedule and QC mutation controls are unavailable here because existing offers lack revision-safe exact retries and corrections lack protected full submission/review history. No production write, migration, sync invocation or notification send was made. The existing property/room/supply administration is retained rather than duplicated. Full assigned-cleaner backend integration and the authorized live turnover demonstration remain outstanding.

If the workspace/builder account is suspended, the Manus-hosted copy/Preview may become unavailable. An independently deployed copy continues to use GitHub source, the selected host and the **existing Supabase** project directly. Its manager authentication/private reads therefore depend on that Supabase project, its users/RLS/storage and the independent host/DNS, not Manus runtime services. Existing server-held Hospitable/notification functions continue independently of this frontend; RoyalClean does not own or replace them. Local confirmed practice data remain bound to the browser origin/storage. Builder logo metadata is not a runtime asset dependency.

## Historical December 5 clock-first entry and private recorded maps

The same Railway, Render and Vercel instructions and scoped `/clean/*` handling cover `/clean/worker`. No new environment variable, API key, database or platform backend is introduced; `.env.example` remains complete. Use the existing OPS public build inputs and existing active cleaner/manager accounts. Keep `VITE_OPS_MODE=practice`; native attendance/cleaning writes remain disabled pending the documented server enforcement/retry/history fixes.

Foreground GPS requires HTTPS (or localhost), device Location Services and browser permission. New device-practice arrival/departure require fresh capture and a one-second hold or accessible confirmation; this is not verified production attendance. Existing saved practice work stays on its original origin. Do not clear data/change hostname to force an update.

Private native maps use bundled Leaflet 1.9.4 and the existing OPS OpenStreetMap tile endpoint only after explicit view. No Manus map proxy/key is used. Independently hosted maps depend on that existing HTTPS tile host, which can infer the viewed area; failed tiles leave saved attendance facts available. Tile URLs carry no raw GPS payload or cleaner/job IDs. GPS details are not printed/exported/offline cached. Map opening never captures device GPS. Native maps/auth/reads depend on existing Supabase RLS/storage and the chosen host, not the builder. Workspace/account suspension affects Manus hosting/Preview, not an independently deployed build or GitHub source.

## Historical Analyzer V2 local simulation (December 5, 2026)

The new internal `/clean/analyzer-preview` route is portable static frontend code, available from **Try local Analyzer demo** in Profile or the job screen. The production KDABRA Analyzer tile remains disabled. Use the existing SPA fallback/build/start recipes above on Railway, Render or Vercel; no extra server, provider, environment variable, key or backend service is required. `.env.example` remains unchanged because this module reads no environment inputs. No deployment or DNS/CORS change was performed.

Original selected blobs, draft revisions, exact pending requests and simulated receipts are stored in a separate browser IndexedDB namespace on the same origin/profile/device. Neither the builder nor a remote API stores these Analyzer drafts. There is no AI call, live Supabase upload, production issue or management notification. No environment switch enables production. Browser data clearing/eviction, a changed domain/profile/device and forced closure of unsaved memory can lose or separate local data; independently hosting the source does not migrate it.

If this workspace or builder account is suspended, its Preview/hosted copy may stop. An independently deployed copy and the GitHub source do not depend on this workspace; the local Analyzer continues subject to that host, HTTPS/browser support and its existing local data. There is no hidden builder analysis/storage backend to stop working. Existing authenticated OPS reads elsewhere in the app still depend directly on the user's existing Supabase project and independent host, as described in the latest OPS notes above. Any future live Analyzer will also depend on Claude's separately approved shared backend; it is not connected by this milestone.

## Historical Analyzer V2.3 attached integration sandbox (December 5, 2026)

This section supersedes the older Analyzer-preview entry above. `/clean/analyzer-preview` now uses the supplied local HTTP gateway and migration 0087 SQL through a **development-only** Vite proxy. `/clean/analyzer-practice` retains the independent device-only simulation. The production six-tile Analyzer remains disabled. In a production build, the sandbox route displays unavailable without initializing its transport; no environment flag or external URL enables it.

The complete unchanged supplied package is retained under `tools/analyzer-integration/`, not the app's production migrations. To run independently on Linux with passwordless local sudo (or as the local postgres user), install PostgreSQL 16 server/client binaries and Deno 2 first. The observed QA versions were PostgreSQL 16.15 and Deno 2.9.6; Node/npm app versions remain as above. Keep the local gateway terminal open:

```sh
cd RoyalSTRManagement/royalclean
PG_BIN=/usr/lib/postgresql/16/bin DENO=deno SANDBOX_PORT=54330 \
SANDBOX_ORIGINS=http://localhost:3000,http://localhost:5173,http://localhost:8080 \
bash tools/analyzer-integration/tools/tenouttaten-sandbox/start.sh
```

In a second terminal from the same app root:

```sh
npm ci
npm run dev
# Open /clean/analyzer-preview on localhost:3000.
# App uses the fixed same-origin /__analyzer-sandbox proxy to 127.0.0.1:54330.
```

Run the official smoke **once on a fresh sandbox**, before browser submissions, in a third terminal:

```sh
cd RoyalSTRManagement/royalclean/tools/analyzer-integration
DENO_NO_PACKAGE_JSON=1 SANDBOX_URL=http://localhost:54330 \
deno run -A --node-modules-dir=none tools/tenouttaten-sandbox/smoke.ts
```

The script creates a throwaway PostgreSQL cluster with a private Unix socket and no TCP listener. Stopping/restarting it destroys its receipts; the supplied smoke asserts exact fresh totals and must not be rerun on populated data. Auth uses only public `casey@sandbox.test` / `sandbox-pass` fixture credentials through the existing SDK. Storage bytes are in local server memory, metadata/RLS in local SQL, and AI is a fixed response with no private provider key. Do not set real Supabase, Anthropic or Gemini secrets for this test. `.env.example` documents the tool-only variables and generated stand-ins; these are not frontend hosting inputs.

**Railway, Render and Vercel can host the portable production frontend using the existing recipes.** Those recipes intentionally do not expose this test gateway or PostgreSQL. The sandbox is a developer test process, not a production backend or a new provider. Real Analyzer activation must reuse Claude's existing RoyalSTR backend and separate release approval; no private key or critical engine logic is hidden in Manus. Local photo conversion/frame processing, persistence and transport source are included in GitHub.

If this cloud workspace or builder account is suspended, the current Preview and its temporary sandbox listener may stop. Its throwaway server receipts/storage are not a durable production service. An independently started clone can run a fresh identical sandbox, but does not restore the current temporary receipts. An independently hosted production frontend and its local Practice Analyzer remain independent of Manus, subject to host/DNS/browser storage and existing Supabase dependencies for the separate live read views. Changing origin/profile/device does not migrate drafts or original blobs. Physical phone capture, real AI/storage, deployed CORS and management regression acceptance are not established by this sandbox.

## Historical V2.2 package mismatch (resolved by V2.3)

The separately supplied V2.2 Markdown is retained under `docs/`, but the claimed replacement ZIP has the same 11 file hashes as V2.1 and the unchanged 25-check smoke. It is not the section-mapping/native Report Issue/34-check implementation. The checked-in developer runtime remains truthfully labeled V2.1; its SQL files stay under `tools/`, not the app's production migration directory. Do not run this package against RoyalSTR OPS or claim 34 checks passed. The original runtime was not restarted and its temporary receipts are preserved in QA evidence. Downloadable reconciliation and the exact attachment mismatch are in `docs/ANALYZER_V2_RECONCILIATION.md` and `docs/ANALYZER_V2_2_ATTACHMENT_BLOCKER.md`. A correct V2.2 archive is the specific missing input, not a new hosting/database/provider requirement.

## Historical V2.3 runtime and release preparation

The new 12-file package is byte-preserved under tools/analyzer-integration, including prepared0090. Its unchanged official34 smoke passed on a separate fresh loopback54330/PostgreSQL16 fixture. The earlier V2.1 runtime and receipts were retained at54329, not overwritten. The current DEV proxy points only to54330; SANDBOX_PORT must be54330 for the recipe above (the supplied script otherwise defaults54329). Standard localhost3000 Preview remains the frontend; the private listener is not independently forwarded or published. Production builds have no functioning sandbox proxy and never initialize this transport.

Section20 resolves the previous wire/notes-only/eligibility/replay questions: photo/video required, section-first room mapping, authoritative status draft/media, explicit attempt fencing and existing Report Issue photo/caption calls. The simulator uses the same final shapes but stays device-only. Native production report_issue still needs the separately approved prepared0090 fix, and live Analyzer still needs section18 deployment/mapping/test-window approval. No production SQL, origin setting or switch was changed.

The selected backend remains RoyalSTR's existing Supabase/shared intelligence engine. No private provider key, second production database/auth system, new media service or critical builder-only backend is introduced. Independently hosted code works on Railway, Render or Vercel with the existing recipes; builder suspension stops this Preview and temporary fixtures, not independent hosting, GitHub or existing Supabase. Browser-local drafts are origin/profile/device-specific and GitHub is not a data backup.
