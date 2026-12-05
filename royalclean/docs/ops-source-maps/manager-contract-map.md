# RoyalClean manager → actual RoyalSTR OPS contract map

**Inspection date:** 5 December 2026. **Mode:** source inspection only. No browser, network, application execution, RPC calls, database queries, migrations, deployments, or application/source edits were performed. This Markdown file is the only deliverable written by this inspection.

## 1. Scope, provenance, and decision

Primary source root: `/home/ubuntu/ops-source-inspection/royalstr-ops-main`, supplied as `main` at `e5bc5b0cd7910464caae1c4c768f5e974ac2aa62`. This is an extracted snapshot, not a Git working copy: there is no usable `.git` metadata, so the supplied SHA was not independently resolved with Git. Secondary root: `/home/ubuntu/ops-source-inspection/royalstr-ops-royalstr-wip`, supplied at `9261ae775b0a5a5285185cd4849a779898e8b39e`. `/home/ubuntu/ops-source-inspection/main-wip-diff.json` identifies changed files and the primary SHA. Source presence and comments describing previously applied migrations are **not live-schema or deployment verification**.

In this document, `src/...` and `supabase/...` paths are relative to the primary root above. Paths prefixed **WIP** are relative to the secondary root. References include actual source line ranges. Migration ordering is by timestamp and last definition, not merely the numeric suffix.

**Feasibility:** The existing six RoyalClean manager sections can be retained and their read models can be mapped substantially to the single existing OPS database. There is no reason to build a second admin application, database, or Hospitable task/assignment engine. However, the current RoyalClean types deliberately describe device-only practice. They cannot truthfully represent connected OPS data unchanged, and existing OPS write contracts do not satisfy RoyalClean’s expected-revision, request-ID, durable QC-decision, and original-evidence safeguards. A live adapter must remain fail-closed until those mismatches and deployment/auth verification are resolved in a separately authorized step.

`PROJECT_STANDARDS.md` is absent in both supplied trees. `CLAUDE.md:14,29–32` identifies RoyalSTR as system of record, Hospitable as reservation provider, and Postgres authorization as authoritative. Its historical style and execution instructions do not authorize changes during this inspection. Actual contracts below take precedence over broad prose claims in repository notes.

## 2. Keep the implemented RoyalClean surface

Reuse `/home/ubuntu/royalclean/src/manager/model.ts` and `/home/ubuntu/royalclean/src/manager/ManagerWorkspace.tsx`, not another schema or rebuilt workspace. `model.ts:3` explicitly says its frontend model names are **not actual OPS tables or RPCs**.

| Existing section | Existing implementation | Actual OPS read owner | Mapping outcome |
|---|---|---|---|
| Home | `ManagerWorkspace.tsx:66–73,2466` → `HomeView` | Dashboard queries against `jobs`, `issues`, `supply_runs`, `kdabra_checks`, settings | Reuse the section. Native job status/offer/readiness must be represented; do not infer a live status from practice submission alone. |
| Calendar | `ManagerWorkspace.tsx:2375–2392` → `CalendarView` | `CalendarPage.tsx:113–154`; `jobs`, `reservations`, legacy inspections, RoyalSTR walkthroughs | Reuse filters, navigation, forms. Bookings require a real reservation read model; current manager snapshot has no reservations collection. |
| Cleaners | `ManagerWorkspace.tsx:2394–2422` → `CleanerView` | `profiles`; per-cleaner `jobs` and `supply_runs` in `CleanerRecordPage` | Reuse roster/detail. OPS roster also contains admins; role and test/active flags must not disappear. |
| Homes | `ManagerWorkspace.tsx:2423–2445` → `HomesView` / `PropertyConfiguration` | OPS `properties`, cleaning templates, supply items, property notes, property team | Reuse configuration display. These are **not** `rs_properties`/`rs_rooms`. |
| Quality control | `ManagerWorkspace.tsx:2446–2455` → `QualityView`; existing `ManagerCleanDetail.tsx` | Current `jobs.status/readiness`, job section/item snapshots, evidence, issues, audit rows | Readable. Durable approve-with-note / corrections / immutable submission contract is incomplete in OPS. |
| Reports | `ManagerWorkspace.tsx:2456–2465` → `ReportsView` | `ReportsPage.tsx:80–105`; `CleanerRecordPage.tsx:74–128`; existing pay calculation | Reuse report surface. Keep finished-work, QC, attendance verification, compensation, and payment distinct. |

`opsGateway.ts:5–18` presently makes no network/storage calls and returns `unsupported` for every adapter method. Its inaccessible-source explanation is now partially out of date because a source snapshot exists, but this inspection does **not** authorize changing it or imply that keys, test sessions, live policies, or endpoints were verified. Retain its fail-closed behavior.

The existing workspace’s practice copy, “Approved locally,” 3-second refresh, storage/media/practice event listeners, and device-only save notices are visible in `ManagerWorkspace.tsx:127–130,2216–2319`. They are not valid live-state labels, production polling policy, or cross-device synchronization contracts. Reuse the sections and adapter boundary, not those claims as evidence of a live integration.

## 3. Authoritative identities and authorization

### Single backend ownership

* **Authentication:** Supabase Auth `auth.users`; application identity is `public.profiles.id`, a UUID FK to `auth.users.id`. Roles are exactly `admin` and `cleaner`; no manager role exists (`0001_foundation.sql:9,24–36`; `src/types/db.ts:1–28`). A manager session must use the existing **active admin** authorization, not a locally selected manager persona.
* **Active admin authority:** `public.is_admin() RETURNS boolean` is a stable security-definer function with `search_path = ''`, checking `id = auth.uid() AND role = 'admin' AND active` (`0001:152–160`). `public.is_active_user() RETURNS boolean` checks the signed-in active profile (`0002_people.sql:5–12`).
* **Session/profile reads:** `AuthProvider.tsx:25–69` handles Supabase session events and existing link/test sign-in paths; `:81–94,110–115` selects `id, role, full_name, email, phone, active, must_change_password, pay_type, hourly_rate, minimum_hours, is_test` for the current user. It caches a profile locally for offline opening; that cache is not server authorization. `App.tsx:38–46` gates pages with session, active profile, password-change requirement, and role, explicitly as convenience only.
* **Browser boundary:** `src/lib/supabase.ts:3–14` uses `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` with persisted/refreshing user sessions. Service-role keys, Hospitable tokens, cron/webhook keys, VAPID private keys, Gmail refresh tokens, Twilio and AI/email credentials stay in server environment/Vault. No secret values were inspected or copied into this map.
* **Profiles:** authenticated users read themselves; active admins read everyone and can update profiles. Cleaners have no self-update policy for role/pay (`0001:298–303`). `keep_one_admin()` prevents removal of the final active admin (`0002:28–45`). Existing creation/deactivation/login-link/password operations are owned by `manage-user`, called through `src/lib/manageUser.ts` and `CleanersPage.tsx:59–90,208–223`; they are not manager roster-read RPCs or part of `ManagerAdapter`.
* **OPS properties/jobs:** active admins have `FOR ALL` policies; cleaners read assigned active work and associated properties. The latest `jobs_cleaner_read` also requires `is_active_user()` (`0001:311–326`; `0002:14–17`). Cleaner writes use server functions; no cleaner direct job update/insert/delete policy exists.
* **Reservations:** active-admin read only. `INSERT/UPDATE/DELETE` revoked from both `anon` and `authenticated`; `hospitable-sync` owns service-role writes (`0056_reservations.sql:19–23`).
* **Notification access:** a recipient reads only their own rows and may update only `read_at`; being an admin does not grant a global notification inbox (`0003_attendance.sql:25–35`).
* **Audit access:** `audit_log` is admin-readable, with no client insert/update/delete policy. The jobs/properties/profile triggers insert history (`0001:245–270,328–331`).

Supabase JWTs are still required even with a public browser key. Neither a cached profile nor an app-local role flag can replace RLS. Test accounts deserve explicit separation: auto-selection excludes `profiles.is_test`, but **manual** admin offers intentionally do not (`0032_keep_tests_out.sql:1–2,6–67`). `check_in` marks seed/test work verified without real location proof (`0021:28–45`); this must never be presented as proof of physical attendance.

### Core FK/link contract

`jobs.property_id → properties.id`; `jobs.cleaner_id → profiles.id`; `reservations.property_id → properties.id`. There is **no** `jobs.reservation_id` column/FK. The native association is the equality of `jobs.external_source/external_id` and `reservations.external_source/external_id` for Hospitable records, with property identity checked for context. IDs must not be synthesized from names or addresses. `rs_properties.id` belongs to a separate namespace/schema family and is not an OPS property ID.

## 4. Exact read contracts

### 4.1 Roster

`CleanersPage.tsx:33–39` reads:

```text
profiles.select(
  'id, role, full_name, email, phone, active, must_change_password,
   pay_type, hourly_rate, minimum_hours'
).order('active', descending).order('full_name')
```

This is an all-people roster, including admins and inactive profiles. The Calendar assignment list reads `id, full_name, email, role, active, pay_type, hourly_rate, minimum_hours`, filters `active = true`, sorts by role descending then full name (`CalendarPage:148–153`), and explicitly labels admins in assignment options (`:607–611`). Neither query selects `is_test`; that is an omission to address before distinguishing practice from real assignable people, not proof there are no test accounts. The column is defined in `0014_test_cleaner_seed.sql:5`.

`ManagerCleaner`: `id ← id`; `name ← full_name`, falling back to existing email display behavior; `active ← active`; `initials` is presentation-derived. There is no roster `note` column. Do not invent employment notes or silently label admins as cleaners. OPS `role`, `is_test`, pay data, email/phone need explicit retention if used.

### 4.2 OPS property roster and configuration

`PropertiesPage.tsx:10–23` reads active/unarchived rows, ordered by name:

```text
properties: id, name, address, lat, lng, checkin_radius_m, timezone,
bedrooms, bathrooms, parking_instructions, garbage_instructions,
laundry_instructions, supply_closet_location, standard_duration_min,
standard_fee, notes, is_demo, archived_at, photo_path,
hospitable_property_id, assign_mode,
cleaner:profiles!properties_default_cleaner_id_fkey(full_name, active)
```

`PropertySetupPage.tsx:39–43` additionally reads the actual setup shape:

```text
properties: id, name, standard_fee, default_cleaner_id, backup_cleaner_id,
hospitable_property_id, checkout_time, checkin_time, clean_window_min,
assign_mode, photo_path                                  [id = propertyId]
profiles: id, full_name, email, role                      [active = true]
property_notes: id, kind, title, body, photo_path, media_kind, position
supply_items: id, name, par, position
property_team: cleaner_id, position
```

The latter three collections filter by `property_id` and order by `position`. Base property fields/types are in `0001:50–72`; default/backup cleaner and Hospitable/time fields in `0008:10–18`; assignment modes `regular|rotate|manual` and team PK `(property_id, cleaner_id)` in `0011:3–15`; `photo_path` in `0017_property_photo.sql:4`. `cover_photo_path` exists in the foundation, but current screens use `photo_path`; do not map the wrong column.

`ManagerProperty.id/name/address/timeZone` map to OPS `id/name/address/timezone`, preserving nullable addresses rather than asserting an address exists. `image/heroMedia` use real `photo_path` and private `reference-photos` signed access; absence is absence, not an invented stock home. `PropertyPhoto.tsx:17–29` shows the actual media path and admin replacement behavior. Configuration availability requires successful template/setup reads; a failed or omitted read is not an empty configured property.

### 4.3 Jobs and Calendar

The exact current `CalendarPage.tsx:13–14` select is:

```text
id, offer_status, offered_at, arrival_confirmed_at, offer_deadline,
accepted_at, declined_at, decline_reason, pay_type, additional_charges,
readiness, readiness_note, submitted_at, payment_status, paid_at,
payment_reference, incomplete_checkout, incomplete_reason,
checkout_distance_m, property_id, cleaner_id, status, scheduled_start,
scheduled_end, guest_checkout_at, next_guest_checkin_at, fee,
special_instructions, checked_in_at, checked_out_at,
checkin_verification, checkout_verification, checkin_manual_reason,
checkin_distance_m, access_released_at,
properties(name, timezone, photo_path, address, parking_instructions,
           garbage_instructions, laundry_instructions, supply_closet_location),
profiles!jobs_cleaner_id_fkey(full_name, email)
```

`CalendarPage:113–127`: month plus eight-day margins; `jobs.scheduled_start >= from AND < to`, ascending, limit 1000. Its query dates are constructed from UTC midnight strings, while displayed days use the home timezone. Detail deep-links fall back to `jobs ... eq('id', id).maybeSingle()` (`:156–166`). It polls every 30 seconds (`:142–146`). There is no single native manager snapshot RPC or atomic all-table snapshot revision. Current select omits `external_source`, `external_id`, `updated_at`, `created_by`; these are actual existing columns (`0001:121–126`) needed for provenance/a read freshness token, not a newly inferred schema.

The native statuses are exactly `unassigned|scheduled|in_progress|awaiting_qc|corrections_required|approved|not_guest_ready|cancelled` (`0001:11–14`; `db.ts:4–12`). Offer lifecycle is separate: `offered|accepted|declined|expired`, with timestamp/reason columns (`0008:23–32`). “Late” is calculated from `scheduled_start + late_grace_min` only when `status = scheduled` (`jobStatus.ts:15–17`); it is not a stored status. Calendar’s overdue indicator uses `in_progress` after `scheduled_end + 30 minutes` (`CalendarPage:54–71`). Native cancelled rows are hidden by Calendar styling, not erased.

Map `ManagerJob.id/propertyId/cleanerId ← jobs.id/property_id/cleaner_id`; schedule and guest-arrival fields ← `scheduled_start/scheduled_end/next_guest_checkin_at`; `cancelled ← status === cancelled`; `note ← special_instructions`. Preserve `guest_checkout_at` and the real raw status/offer lifecycle. `source = practice_turnover` must **not** be used for Hospitable jobs; the current union cannot represent them. A null `external_source` is consistent with the current manual insert, but must not turn every unknown/imported source into “manual.”

### 4.4 Reservations

Actual table `0056_reservations.sql:4–18`:

```text
id uuid PK; property_id uuid NOT NULL FK properties;
external_source text NOT NULL DEFAULT 'hospitable' CHECK only 'hospitable';
external_id text NOT NULL length <= 120;
check_in date NOT NULL; check_out date NOT NULL; active boolean NOT NULL;
guests integer nullable CHECK 0..99;
guest_first_name text nullable length <= 60;
platform text nullable length <= 40;
synced_at timestamptz NOT NULL;
UNIQUE(external_source, external_id); CHECK(check_out >= check_in).
```

Calendar reads `id, property_id, check_in, check_out, guests, guest_first_name, platform`, filters `active = true`, `check_in <= toKey`, `check_out >= fromKey`, sorts by `check_in`, limit 1000 (`CalendarPage:122`). These are dates, not actual guest arrival timestamps. Displayed arrival/checkout times are constructed with `properties.checkin_time/checkout_time` and timezone (`:245–258`), using UI defaults if unavailable. `ManagerJob.guestArrivalAt` should use the job’s real `next_guest_checkin_at`; a reservation label may describe a verified linked reservation, never one guessed solely by similar dates/name. No guest contact details are stored in this table.

### 4.5 Dashboard and Reports

`DashboardPage.tsx:95–108` reads jobs with `id,status,offer_status,offer_deadline,scheduled_start,scheduled_end,checked_in_at,checkin_verification,checkin_manual_reason,checkin_distance_m,readiness,readiness_note` and property/cleaner labels. It includes recent scheduled-end work or active/QC states, up to 14 days ahead, excludes cancelled rows, and sorts schedule. It also reads open issues with related photo paths (limit 20), submitted supply runs, and KDABRA checks in `sent|analyzed` state. These are work queues, not a complete historical database.

`ReportsPage.tsx:80–105` reads:

```text
jobs: id, status, checked_in_at, checked_out_at, readiness, readiness_note,
external_source, properties(name, timezone),
cleaner:profiles!jobs_cleaner_id_fkey(full_name),
job_sections(status), photos(storage_path, photo_type),
issues(category, urgency, notes, status),
kdabra_checks(analysis, note, status), supply_counts(name, count, par)
```

It filters by `checked_out_at >= from AND < to`, orders checkout descending, limit 200. Its UI excludes `external_source = seed` by default and removes draft KDABRA checks. A finished clean is **not necessarily approved**; read the raw status/readiness and incomplete-checkout fields separately. Period calculation uses local JavaScript date boundaries (`ReportsPage:17–25`), while display uses Edmonton; do not silently assert all ranges are property-local.

Reports’ AI summary invokes the **existing** `daily-brief` with `{mode:'report', from, to, label, include_practice}`, expecting `{report, maintenance}` (`ReportsPage:91–101`). This is a server function, not a deterministic manager snapshot/read RPC; no invocation was made. Existing PDF generation is device-side (`:106–143`). No Google Sheets read/write integration was found in the inspected `src` or function sources.

## 5. Exact assignment, manual, reschedule, cancellation contracts

### Native signatures, ownership, and side effects

| Operation | Actual contract | Authoritative guard / behavior | Gap against RoyalClean inputs |
|---|---|---|---|
| Assign or reassign by offer | `public.admin_offer_job(p_job_id uuid, p_cleaner uuid) RETURNS void` → internal `offer_job` | `is_admin()` only in public wrapper. Internal function locks the job, writes cleaner/status/offer fields, stamps `offered_at`, resets acceptance/decline, computes deadline, notifies target (`0008:45–86`). Authenticated execute permission `:580–595`. | No expected revision, idempotency key, existing-job/open-state validation, active/test/role target validation, overlap guard, or compensation update in RPC. Repeated calls create fresh offers/notifications. Do not equate a row lock with stale-client protection. |
| Native Calendar assignment/reassignment | Direct `jobs.update(row).eq('id', job.id).select('id').single()`, then conditional `admin_offer_job` | UI allows edits only for `unassigned|scheduled` (`CalendarPage:481`). Row includes chosen `pay_type`; offer called only for newly chosen nonempty cleaner with future start (`:527–554`). | Two operations, not atomic. First save can succeed and offer fail; UI explicitly says “Saved, but … offer could not be sent.” No status/revision condition on UPDATE. |
| Manual creation | Direct `jobs.insert(row).select('id').single()` | Same row below; insert authorized by admin RLS and constraints (`CalendarPage:527–554`; `0001:127–128,323–324`). | No `create_manual_job` RPC. No `requestId` consumption/deduplication. End time is required by DB although logical input permits omission. New job UUID is DB default; `external_source/external_id/created_by` are omitted by this UI. |
| Reschedule | Direct `jobs.update(row).eq('id', job.id).select('id').single()` | Native UI validates end after start and derives times using property timezone, duration, fee/pay/instructions as part of the full row (`CalendarPage:518–542`). `jobs_admin_change_alerts` sends affected-cleaner notices; arrival reset trigger clears confirmation on start/cleaner change. | No standalone reschedule RPC, expected revision, atomic open-state condition, reservation-override policy, or server overlap check. Logical start-only input cannot be mechanically mapped to full native editor behavior without an explicit end/duration rule. |
| Cancel/remove from Calendar | Direct `jobs.update({status:'cancelled'}).eq('id', job.id)` | Native UI restricts editable/removable work; detail additionally requires no check-in (`CalendarPage:559–565,641–652`). Admin-change trigger notifies prior cleaner (`0012_changes.sql:60–70`). | No manager cancel RPC/revision/request key. UI state guard is not a DB immutable-work UPDATE restriction. Do not DELETE. |
| Cleaner accepts | `public.accept_job(p_job_id uuid) RETURNS void` | Locks job; current target + `offer_status = offered`; stamps `accepted_at`; notifies admins (`0008:88–110`). | Owned by cleaner lifecycle, not manager assign. No explicit active-user/deadline/status check inside this body. |
| Cleaner declines offer | `public.decline_job(p_job_id uuid, p_reason text) RETURNS void` | Locks job; current target/open offer; stamps decline; invokes existing backup/rotation; notifies admins (`0008:133–160`). | Not manager cancellation. Can reassign the same job rather than cancel it. |
| Cleaner drops scheduled job | `public.drop_job(p_job_id uuid, p_reason text) RETURNS void` | Current target, scheduled state, nonempty reason; backup/rotation; alert (`0012:5–39`). | Not manager cancellation, and no expected revision. |
| Arrival confirmation | `public.confirm_arrival(p_job_id uuid) RETURNS timestamptz` | Target must match caller, job scheduled and offer accepted; `coalesce(arrival_confirmed_at, now())` under lock (`0054_cleaner_texts.sql:24–35`). | Intent to arrive, not clock-in or verified attendance. |

The **actual Calendar insert/update payload** (`CalendarPage:527–539`) is:

```text
property_id, cleaner_id (null if unassigned),
status (scheduled if cleaner selected, otherwise unassigned),
scheduled_start, scheduled_end, guest_checkout_at, next_guest_checkin_at,
est_duration_min, fee (null or Number),
pay_type (selected profile's pay_type, fallback flat),
special_instructions (trimmed or null).
```

Internal assignment functions `offer_job(p_job_id uuid,p_cleaner uuid) RETURNS void`, `pick_cleaner(p_property uuid) RETURNS uuid`, `next_teammate(p_property uuid,p_after uuid,p_skip uuid) RETURNS uuid`, `pass_to_backup(p_job_id uuid,p_from uuid) RETURNS boolean`, and `process_offers() RETURNS void` are **not browser manager endpoints**: execute is revoked from authenticated callers. Latest selection/fallback definitions are `0032_keep_tests_out.sql:6–67`, overriding `0011_assign_modes.sql`; manual/regular/rotate modes must reuse them. `process_offers` and its existing 10-minute cron are in `0008:163–198`. Do not add an independent frontend fallback/offer timeout engine.

`jobs_reset_arrival` is a before-update trigger on cleaner/start changes (`0054:11–21`). `jobs_admin_change_alerts` is an after-update trigger that sends old-cleaner removal, same-cleaner move, and cancellation alerts (`0012:42–70`). Assignment/changes are therefore **notification-producing writes**, even if the browser never explicitly calls push/SMS.

### Conflict/idempotency verdict

`ManagerAssignmentInput.expectedRevision`, reschedule/cancel expected revisions, `ManagerReviewInput.expectedRevision`, and `ManagerManualInput.requestId` are present in `model.ts:56–69`. No matching parameter/column is consumed by the existing native contracts above. `jobs.updated_at` is an actual server-touched read freshness value (`0001:191–207`) but **not** an accepted RPC revision or a composite job/evidence revision. Section/item/photo/supply writes may not touch the parent job. A pre-read followed by the existing unconstrained update/RPC is not compare-and-swap.

The unique Hospitable external pair prevents multiple job identities for a reservation; it does not make arbitrary manual creation/assignment/QC commands idempotent. Native conditional payment marking and arrival coalescing have narrower retry properties (below); do not generalize them to all operations. Current APIs cannot promise safe retry after an ambiguous network response or an atomic manual-create-plus-offer result. Returning `ok` as if these safeguards were fulfilled would be false.

## 6. Attendance, progress, submission, QC, readiness, and originals

### Attendance reads and server actions

Native job fields: `checked_in_at`, `checkin_lat/lng/accuracy_m/distance_m/verification`, `checkin_manual_reason`, `checkin_reviewed_by/at`; `checked_out_at`, `checkout_lat/lng/accuracy_m/distance_m/verification` (`0001:100–112`; `0003:4–7`). Read timestamp/distance/verification from server records, never from local button clicks. Duration is derived from checkout minus check-in; ongoing work has no final duration. Native helper clamps nonnegative duration (`pay.ts:15–18`).

* Latest **`check_in(p_job_id uuid, p_lat double precision, p_lng double precision, p_accuracy double precision, p_manual_reason text DEFAULT NULL) RETURNS jsonb`** is `0021_practice_account_any_time.sql:3–76`; it supersedes `0003` and `0015`. Assigned active work and scheduled state are checked under lock. Real work has time/radius/accuracy rules; unverified GPS with no manual reason returns `{ok:false,verified:false,distance_m,accuracy_m,radius_m}` without clock-in. A valid manual reason records `manual_pending`, not verified attendance. Seed/test work overrides location/time checks. Success returns `{ok:true,verified,checked_in_at}` and notifies admins.
* **`review_manual_checkin(p_job_id uuid, p_approve boolean) RETURNS void`**, `0003:210–234`, active admin only; UPDATE is conditional on `manual_pending`, stamps reviewer/time, becomes `manual_approved|manual_rejected`, otherwise raises. A repeated request is not a duplicate success and there is no expected revision or reviewer note. Manual approval is not GPS verification.
* **`finish_clean(p_job_id uuid,p_lat double precision,p_lng double precision,p_accuracy double precision,p_readiness public.readiness,p_note text,p_checklist jsonb) RETURNS jsonb`**, `0005:436–526`, is the active submission/checkout function. The old **`check_out(p_job_id uuid,p_lat double precision,p_lng double precision,p_accuracy double precision) RETURNS jsonb`** still has a definition in `0003:148–205`, but its authenticated execute grant is revoked in `0005:600–601`; do not revive it as manager/cleaner checkout.
* **`clock_out_incomplete(p_job_id uuid,p_lat double precision,p_lng double precision,p_accuracy double precision,p_reason text,p_consent boolean) RETURNS jsonb`**, `0037_clock_out_incomplete.sql:10–93`, requires assigned active work, `in_progress|corrections_required`, consent, reason length >= 10; stamps departure/submission, sets awaiting QC + `readiness = not_guest_ready`, records `incomplete_checkout`, `incomplete_reason`, `incomplete_open_rooms`, `incomplete_consent_at`, and alerts admins. Source body does not require a nonnull GPS location; do not promote UI location expectations into a guaranteed server contract.

`ManagerJob.attendance.verified` is currently literal `false`, so it cannot carry genuine OPS verification unchanged; add an explicitly approved native verification representation rather than cast false/true or conflate manual/practice verification.

### Cleaning configuration versus job evidence

`ChecklistPage.tsx:26–38` reads `properties(id,name,default_template_id)`, then `template_sections(id,template_id,position,title,instructions,mandatory,allow_na,template_items(*),reference_photos(*))`, filters by template ID and sorts by position. `template_items` includes `id,section_id,position,kind(check|photo),label,required,allow_gallery`; `reference_photos` includes `id,section_id,property_id,storage_path,caption,position,created_at,media_kind(photo|video)` (`0005:18–64`; `0010_media.sql:7–8`). Admin editing uses direct table writes, not manager configuration RPCs (`ChecklistPage:62–108,165–212`).

Started jobs use the **existing copied** `job_sections`/`job_items`, not a recomputation from today’s template:

```text
job_sections: id, job_id, source_section_id (nullable), position, title,
instructions, mandatory, allow_na, status,
not_applicable, notes, completed_at, reopened_at.
job_items: id, job_id, job_section_id, position, kind, label,
required, allow_gallery, checked, checked_at.
```

Definitions: `0005:72–103`. The `jobs_snapshot_on_start` trigger invokes `ensure_job_sections` when status becomes in progress (`0005:216–229`). Latest **`ensure_job_sections(p_job_id uuid) RETURNS void`** is `0052_every_clean_before_you_leave.sql:28–71`: returns if sections already exist, copies property template rows, then appends the existing global “Every clean: before you leave” template. It is internal/non-client-callable (`0005:577`). Do not rebuild that reminder set in a second engine. The global reminders may exist even when no property template is configured.

`useJob.ts:74–80` provides exact job-detail read patterns: sections by `job_id`, ordered position; items by `job_id`, ordered position; photos with `id,job_section_id,job_item_id,issue_id,photo_type,storage_path,uploaded_at`, ordered upload; issues with `id,job_section_id,category,urgency,notes,status`, ordered creation. Its `progressOf` counts `status = completed` sections (`:102–105`). Calendar detail separately reads section status/NA and exact issue/photo counts (`CalendarPage:654–665`); Reports counts completed sections (`ReportsPage:199–201`). Keep the metric section-based; no fabricated percentage or required-item completion total. Zero rows before start do not prove cleaning configuration is absent.

Logical room mapping: `id/name/instructions/notes ← job_sections.id/title/instructions/notes`; checks ← `job_items` with `kind = check`; photo requirements are separate photo items, not false checklist ticks; `photoIds` link actual `photos.job_section_id`/`job_item_id`. Map native `completed` to logical `done` only if approved as presentation normalization. `needs_attention`, NA status, required/gallery attributes and completion/reopen times cannot all be represented in current `ManagerRoom` and must not be discarded silently.

### Issues, inventory, purchases, and final checks

* `issues` has `id,property_id,job_id,job_section_id,section_label,category,urgency,notes,status,reported_by,created_at,resolved_at,resolved_by` (`0005:110–129`). Location is an actual section/section_label when available. Urgencies are `low|needs_attention|before_next_guest|critical`, not the current two-value manager union. `ManagerIssue.safetyAcknowledged` has no actual counterpart. Photos join through `photos.issue_id`. `set_repair_fixed(p_kind text,p_id uuid,p_fixed boolean) RETURNS void` is existing admin repair completion/reopen, not QC approval (`0023_maintenance.sql:12–38`). DELETE on issues and KDABRA checks is revoked from browser roles (`:9–10`).
* Property inventory configuration is `supply_items(id,property_id,name,par,position,created_at)`; submitted observations are `supply_counts(id,job_id,supply_item_id,name,count,par,counted_by,counted_at)` (`0008:257–289`). Map expected/actual/low to recorded `par/count/count < par`; preserve snapshot name/par for past work. `save_supply_counts(p_job_id uuid,p_counts jsonb) RETURNS integer` takes `[{item_id,count}]`, **deletes and replaces current job counts**, returns low-count total, and may notify admins (`0008:292–322`). There are no inventory unit/note/photo-link fields in these tables. Do not invent them or claim count history is append-only.
* Purchases/reimbursements are `supply_runs`, **not** a manager purchase table: `id,cleaner_id,property_id,job_id,message_id,amount,store,note,item_photo_path,receipt_photo_path,status,created_at,reviewed_by,reviewed_at,paid_at` (`0008:327–343`). There is no description/quantity/actualQuantity/currency schema matching `ManagerPurchase`; amount is a receipt total, not per-unit price. `submit_supply_run(p_amount numeric,p_store text,p_note text,p_item_path text,p_receipt_path text,p_job_id uuid,p_message_id uuid) RETURNS uuid` validates active account, positive amount, caller-owned receipt paths and linked work/message, then notifies admins (`0008:355–390`). Do not fill absent quantities with 1 as if it were a recorded fact.
* `jobs.final_checklist` is arbitrary JSONB (`0005:105`) stored from `finish_clean` without a defined field-level validation contract. `src/features/cleaner/FinishPage.tsx:60` passes `p_checklist: {}`. The required “Before you leave” items live in actual section snapshots from `0052`, not a secretly populated final-check object. There is no authoritative property-level `ManagerProperty.finalChecks` table. Do not create named final checks from the approved logical schema.

### QC and readiness: what exists, what does not

**Actual QC approval:** `DashboardPage.tsx:271–276` and `CleanerRecordPage.tsx:124–130` directly execute `jobs.update({status:'approved'}).eq('id',id)`. No `approve_clean`, `review_clean`, `request_corrections`, or `reopen_section` RPC was found in the inspected migrations/UI. The manager’s review note, expected revision, reviewer, stable decision ID, and submission identity are **not** accepted. DB admin authorization exists, but the shown UPDATE does not constrain prior status/readiness, require completed work, or protect against a stale decision. Approval does not change `jobs.readiness`; approval of a not-guest-ready submission is mechanically possible.

`corrections_required` exists in the enum and enables cleaner editing/submission (`0005:155–161,466`). Cleaner screens refer to reopened rooms (`CleanerHome.tsx:647`; `JobPage.tsx:49–50`), and `job_sections.reopened_at` exists, but no authoritative atomic correction decision + note + room reopening + notification endpoint was found. A permissive admin table UPDATE is not a safe equivalent to `ManagerAdapter.review({status:'changes_requested',note,expectedRevision})`. Keep corrections unsupported rather than invent that transaction in the client.

Readiness is exactly `guest_ready|guest_ready_minor|not_guest_ready` with nullable `jobs.readiness/readiness_note` (`0001:18,114–116`). `finish_clean` requires all mandatory sections completed, refuses `guest_ready` with an unresolved critical issue, requires explanation when not fully ready, then stamps `status = awaiting_qc`, checkout/submission/readiness/final JSON and returns `{ok,minutes,photos,issues,sections,verified}` (`0005:462–524`). This is cleaner-declared readiness with constrained validation, **not** manager-certified readiness. It overwrites checkout/submitted/readiness fields on a later permitted correction submission; there is no first-submitted timestamp, separate submission row, or submission revision counter.

**Available history:** `audit_log(id bigint,actor_id uuid,entity text,entity_id uuid,action text,old_values jsonb,new_values jsonb,created_at timestamptz)` (`0001:137–147`) records every job insert/update/delete. An admin read can filter actual `entity = 'jobs'` and `entity_id = job UUID`, ordered by `created_at` and stable `id`, to expose source-labelled status/readiness/attendance/payment changes. This read is supported by schema/RLS, but no dedicated existing manager QC-history query/RPC or semantic decision model is implemented. A status-change audit entry has actor/time and old/new job values, **not a manager QC note**. There is no dedicated `reviewHistory`, readiness-history, or immutable original-submission table.

**Original protection is partial:** recorded-work job DELETE is blocked (`0001:272–286`); cleaner photo removal is limited by editable job/uploader/completed section (`0005:371–390`); room/item snapshots protect against future template content edits. However, admin `FOR ALL` policies permit mutation of job sections/items/photos, admin storage delete is allowed, reference photos are not copied as immutable submission evidence, source-template deletion can null the snapshot’s `source_section_id` and cascade reference rows, and supply counts are replace-in-place. There are no audit triggers for cleaning job sections/items/photos/supply counts in the inspected migrations. The jobs audit preserves old job JSON, not lost/replaced media binaries or all child-row originals. `PropertyPhoto` and Checklist explicitly delete prior media on replacement/removal. Do not promise immutable originals or full revision history based on snapshotting alone.

## 7. Compensation and payment contract

Actual job columns are `fee numeric(10,2)`, `pay_type public.pay_type`, `additional_charges numeric(10,2) NOT NULL DEFAULT 0`, `payment_status unpaid|paid`, `paid_at`, `payment_reference` (`0001:94–96,117–120`). Actual cleaner rates are `profiles.hourly_rate numeric(10,2)` and `minimum_hours numeric(4,2)` (`:30–32`). No currency column exists on these jobs/profiles/supply runs. Existing formatting uses `$`/`en-CA` (`pay.ts:29`); currency must be an explicitly agreed convention, not invented as a recorded ISO field.

`src/lib/pay.ts:15–27` is the existing compensation formula to reuse:

```text
hoursWorked = max(0, (checked_out_at - checked_in_at) in hours),
              or 0 when either timestamp is missing.
flat: fee-or-zero + additional_charges-or-zero.
hourly: round(hoursWorked × current profile hourly_rate × 100) / 100 + extras.
hourly_minimum: use max(hoursWorked, current profile minimum_hours), then hourly formula.
```

Calendar detail can estimate hourly pay from planned timestamps when no recorded hours exist (`CalendarPage:46–50`). Label that as an estimate, not payable recorded hours. Historical hourly compensation is calculated using the **current profile rate/minimum**, not a persisted per-job rate snapshot or immutable payroll ledger. A raw `feeMinor` mapping is not total pay for hourly work/extras; decimal-major to integer-minor conversion requires explicit rounding and must preserve unknown/null, not present a missing fee as known zero.

Roster owed reads: approved/unpaid jobs plus approved supply runs (`CleanersPage:47–57`). Cleaner record reads checked-in, noncancelled jobs for the cleaner and all their supply runs, each descending and limit 1000 (`CleanerRecordPage:74–87`). “Everything” is still capped and not guaranteed exhaustive. A complete payroll/history adapter must expose pagination/coverage and must not hide cancellation history just because this native payable view does.

**`public.mark_cleaner_paid(p_cleaner_id uuid,p_job_ids uuid[],p_run_ids uuid[],p_reference text DEFAULT NULL) RETURNS jsonb`**, `0013_pay_cleaner.sql:3–43`, admin only, operates in one function transaction. It changes only that cleaner’s approved/unpaid jobs and approved receipts, stamps server time, stores reference on jobs only, returns `{jobs,runs}` row counts, and notifies cleaner if any rows changed. Repeating the same paid set updates zero eligible rows and sends no duplicate notice; this is narrow eligibility-based retry safety, not an operation-id ledger or all-or-nothing “every requested row was paid” assertion. No payment amount/currency/transfer is executed. `CleanerRecordPage:237–251` explicitly tells the admin to send money separately first. Do not create a duplicate payout engine or imply that marking paid transfers funds.

Receipt approval/rejection is direct UPDATE: Dashboard includes `reviewed_by` and client timestamp; CleanerRecord approval includes only client `reviewed_at` (`DashboardPage:279–284`; `CleanerRecordPage:124–130`). There is no immutable receipt review/payment-event history or receipt payment reference column. `ManagerAdapter` currently has no fee-edit or payment-mark method; these remain separate native capabilities, not invented adapter methods.

## 8. Hospitable: reuse ingestion, never move operational ownership

`supabase/functions/hospitable-sync/index.ts:60–179` is the existing engine. It authenticates cron via `check_cron_key`, webhook via `check_webhook_key`, or caller JWT through `is_admin`; service-role client owns writes; `HOSPITABLE_TOKEN` is server-only. It supports `sync` (default), `list_properties`, `probe` restricted to `/tasks|/teammates`, and `link`. Its `list_properties/link/probe` bodies allow cron or admin and deny webhook, despite shorter comments saying admin. Do not call them during this inspection or embed keys/provider credentials in the browser. `PropertySetupPage:54,80` already invokes the existing `list_properties/sync` entry points; no second engine is required.

The latest defining **`public.upsert_hospitable_turnover(p_property uuid,p_reservation_id text,p_checkout_date date,p_active boolean,p_next_checkin_date date,p_guests integer) RETURNS text`** is `0011_assign_modes.sql:80–144`, superseding `0008` and `0009_sync_tuning`. Service-role-only execute remains from `0008:552–553`; never a browser endpoint. It returns `created|updated|cancelled|skipped`. `p_guests` is in its signature but not used by the latest body.

Native behavior:

1. Resolves the actual OPS property. Computes checkout/start and next guest timestamp using stored property timezone/times; finish uses `clean_window_min` with native next-arrival adjustment (`0011:94–99`).
2. Matches existing work by `external_source = hospitable` and external reservation ID. Inserts only active future work, uses property standard fee/duration, then the existing `pick_cleaner`/offer engine (`:101–118`).
3. Existing jobs are mutable by sync **only** when status is `unassigned|scheduled` (`:120`). Cancelled, started, submitted, corrections, and approved work are skipped.
4. An inactive reservation cancels that open clean and notifies affected cleaner/admins (`:122–130`). A move updates schedule/guest times and alerts cleaner on start change (`:133–140`).

The Edge Function separately upserts calendar reservations with `onConflict:'external_source,external_id'`, first name only, dates/count/platform/active/synced_at (`hospitable-sync:140–154`). It queries reservations from 45 days back to 180 ahead; only processes turnover checkouts from two days back (`:127–138,156–167`). Missing provider records are not explicitly deactivated merely because absent from the fetched list; there is no stale-reservation reconciliation contract visible. Reservations and turnover changes are not one all-property transaction. `sync_runs(id,source,trigger,started_at,finished_at,created,updated,cancelled,error)` records runs (`0008:474–486`; function `:123,172–176`) and is admin-read only.

**Manual override warning:** moving a Hospitable-generated job in OPS while it remains scheduled can be overwritten by the next native sync. No `manual_schedule_override`, revision arbitration, or ownership-lock column exists in the inspected definition. By contrast, canceling the job prevents recreation while that existing cancelled row remains because the sync skips its status. Neither local move nor cancellation writes a reservation back to Hospitable. There is no outbound provider booking-change contract to map.

**Origin/deployment warning:** this source’s Hospitable and push Edge Function allowlists contain `https://royalstr-ops.netlify.app`, `http://localhost:5173`, and `http://localhost:4173` (`hospitable-sync:8–18`; `push:11–21`). This is not proof that a RoyalClean origin can invoke them. CORS/auth/deployed-source parity must be verified in an authorized integration phase; do not invent an origin or proxy with service-role credentials in the browser.

## 9. Notifications and shared RoyalSTR/KDABRA history

### Operational notifications

Actual notifications are `notifications(id,recipient_id,type,title,body,job_id,read_at,created_at)` (`0003:12–23`). `NotificationBell.tsx:24–45` reads own `id,type,title,body,job_id,read_at,created_at`, descending, limit 30, and subscribes to `INSERT` with recipient filter. It marks only `read_at` (`:57–63`). Native types include check-in/manual-check-in/checkout/not-ready, issues, offers/accept/decline/expire/drop/remove/move/cancel, supplies/receipts, KDABRA, message/read and payment events. A current logical notification with nonnullable job ID and only `attendance|completion`, `delivery = local_only` cannot represent the native collection; non-job notices exist.

Internal **`notify_admins(p_type text,p_title text,p_body text,p_job_id uuid) RETURNS void`** inserts one row per active admin (`0003:39–47`); **`notify_user(p_user uuid,p_type text,p_title text,p_body text,p_job_id uuid) RETURNS void`** inserts for one active profile (`0008:35–42`). Both are non-client-callable. **`send_host_message(p_cleaner uuid,p_body text,p_kind text,p_property uuid,p_job uuid) RETURNS uuid`** is the existing admin message endpoint, records `host_messages`, notifies cleaner; **`ack_host_message(p_id uuid) RETURNS void`** stamps own read once and notifies admins (`0008:203–252`). Do not duplicate notification insertion/message history in RoyalClean.

Push is an after-insert notification trigger, with private VAPID signing in Vault (`0007_push.sql:63–85`). `push` server `sendTo` returns send count, removes gone subscriptions and logs other failures (`functions/push/index.ts:58–84`), but does not persist a per-notification delivery status/receipt. Notification row presence means “recorded,” not “phone received/read.” Own `read_at` is an app acknowledgement, not push delivery.

SMS uses existing Twilio server functions and scheduled lifecycle, not a new manager scheduler. `sms_alerts_sent(alert_key,user_id,sent_at)` has composite PK, RLS and **no client policy** (`0035_sms_alerts.sql:2–9`). `functions/sms/index.ts:78–84` claims the key before send, frees on explicit provider failure; no SID/delivery receipt is stored there. Crash/unknown outcomes are not transactional exactly-once delivery. Cleaner lifecycle keys include offer timestamp, acceptance timestamp, scheduled start/end, next arrival (`:121–164`). `0054` owns cleaner-text switch, confirmation reset and existing cron; practice/test work is excluded. No direct browser-wide SMS history read is authorized.

### Shared record history, versus shared chat

**`public.my_journal(p_limit integer DEFAULT 30) RETURNS TABLE(at timestamptz,kind text,title text,body text,link text)`**, `0038_appearance_journal.sql:27–76`, is the existing active-admin read aggregation used by RoyalSTR (`src/royalstr/os/Today.tsx:257`; `src/royalstr/Journal.tsx`). It clamps 1..100 entries and combines:

* caller’s own notifications;
* caller’s SMS alert-send records via server security definer;
* caller’s sent Gmail log;
* market briefs and OPS intel;
* analyzed, non-test, sent/analyzed/reviewed/fixed KDABRA checks;
* finished legacy inspections;
* completed successful Hospitable sync runs that changed work.

This can reuse existing history without duplicating records. It has no event ID/job ID/actor/revision fields in its return type, often only generic page links, and does **not** include all job audit/QC decisions or all RoyalSTR walkthrough events. It is not a manager audit ledger or exhaustive cross-product history.

`gmail_sent_log` has `id,user_id,sent_at,to_address,subject,thread_id,message_id`; own-user read only (`0033_gmail.sql:25–36`). `my_gmail_account() RETURNS TABLE(email text,connected_at timestamptz,last_used_at timestamptz,auto_send boolean)` returns own connection metadata, never tokens (`:39–47`). `email_report_log(id,user_id,to_addr,subject,resend_id,status(sent|failed),error,created_at)` has **no client policies** (`0050_email_report_log.sql:6–18`) and is not included in current `my_journal`. Do not claim all report-email delivery history is accessible to the manager browser.

**KDABRA conversation history is device/origin-local, not a server conversation table.** `KdabraChatPage.tsx:13,69–95` uses localStorage key `cnl_kdabra_chat`, keeps the last 30 messages, and passes `{messages:[{role,content}]}` to `kdabra-ask`. RoyalSTR Home imports the same key and uses the same local storage (`src/royalstr/Home.tsx:11,40–63`). WIP panel imports it too (`WIP src/royalstr/kdabra/Here.tsx:5,44,97–108`). That shares a conversation among surfaces on the same origin/device, not across RoyalClean and RoyalSTR origins, users, or devices. The key is not user-scoped in the shown code. No database-backed manager/chat history table/RPC was found. Do not call this cross-device shared history or copy arbitrary cached chats into a different user’s manager view.

### RoyalSTR property intelligence remains distinct

`0039_royal_property_profiles.sql:1–5` explicitly defines a separate admin-only property-intelligence domain, with **no link to OPS properties, cleans or cleaners**. Its actual tables are `rs_properties`, `rs_rooms`, `rs_walkthroughs`, `rs_captures`, `rs_notes`, `rs_observations`, `rs_checks`, `rs_tasks`, `rs_measurements` (definitions `:7–142`; read-only client policies `:145–156`). Later finding/suggestion/analyzer schemas preserve this `rs_*` domain, not a cleaning job schema.

Main **`public.rs_home_record(p_property uuid) RETURNS jsonb`** is latest-defined in `20261203150048_rs_presence_and_rooms.sql:40–73`, active-admin only; returns `home,rooms,walkthroughs,captures` counts, `our_notes,kdabra_findings,checklist,tasks,measurements,fire_plans`. It distinguishes human notes, AI observation `presence`, on-site `verified_presence`, correction/review. It does not include OPS jobs/reservations/QC. `src/royalstr/walk/api.ts:261–271` reads actual `rs_*` collections by their property ID; no name/address matching establishes a canonical OPS↔RoyalSTR link. A future central Property Memory is a missing mapping capability, not permission to manufacture a bridge or second property database.

Cleaner KDABRA records **do** link directly to OPS work: `kdabra_checks.property_id/job_id/reported_by/photo_path/video_path/note/analysis/status/created_at/reviewed_at/fixed_at/fixed_by` (`0008:406–425`; `0018:9`; `0023:4–7`). Latest **`submit_kdabra(p_job_id uuid,p_path text,p_note text,p_video_path text DEFAULT NULL,p_send boolean DEFAULT TRUE) RETURNS uuid`** and **`send_kdabra(p_id uuid) RETURNS void`** are `0022_kdabra_check_first.sql:7–67`. Drafts are not meant for the shared manager report until sent. Base admin RLS can technically read drafts; Dashboard/Reports filter them rather than enforcing secrecy at RLS. `send_kdabra` is locked/conditional on draft; submission has no request ID and can create repeated rows. Dashboard’s `kdabra_checks.update({status:'reviewed',reviewed_at:clientTime})` means “Seen it,” not QC approval (`DashboardPage:286–295`).

## 10. WIP comparison and latest-definition cautions

Read-only `diff` confirmed all existing main migration files match WIP; WIP only adds:

```text
20261204132140_0058_rs_room_done_and_purposes.sql
20261204171607_0059_rs_evidence.sql
20261204171635_0060_rs_home_record_reviews.sql
20261205093549_0061_rs_capture_review_and_repairs.sql
```

These are `rs_*` walkthrough/property-evidence changes, **not presumed applied** and not cleaning job RPCs. Main/WIP `DashboardPage`, `CleanersPage`, `ReportsPage`, `ChecklistPage` and `hospitable-sync` compare identical. Calendar’s only diff is an import and `useKdabraHere({kind:'clean',label,job_id:j.id})` in JobDetail (`WIP CalendarPage.tsx:1,642–643`); no job reads/mutation signatures changed. WIP `kdabra-ask` screen context reads `jobs(scheduled_start,scheduled_end,status,properties(name),profiles!jobs_cleaner_id_fkey(full_name))` by supplied job UUID under caller permissions (`WIP functions/kdabra-ask/index.ts:166–198`), rather than adding an assignment engine.

WIP `0061:45–93` replaces `rs_home_record` with dated walkthrough notes/reviews, findings/tasks/cost, evidence/home-facts, and removed-capture filtering; its own notice says records describe the home as recorded then, not necessarily now. `0061:11–25` adds `rs_captures.removed_at/removed_by` and `rs_remove_capture(p_id uuid,p_removed boolean) RETURNS void`; `:27–43` adds `rs_note_concern(p_note uuid,p_status text,p_ref uuid) RETURNS void` using existing suggestions. These do not add immutable OPS job/photo submission history or a canonical OPS property bridge. Do not adopt WIP output keys or soft-delete behavior as deployed main cleaning contracts.

Latest cleaning definitions that must be used instead of older similarly named SQL:

| Concern | Latest defining source in main |
|---|---|
| Hospitable turnover upsert | `20261202140000_0011_assign_modes.sql:80–144` |
| Cleaner selection/rotation/fallback exclusions | `20261203030300_0032_keep_tests_out.sql:6–67` |
| Check-in | `20261202233000_0021_practice_account_any_time.sql:3–76` |
| Submit/draft/send cleaner KDABRA | `20261202234500_0022_kdabra_check_first.sql:7–67` |
| KDABRA fixed state / repair lifecycle / browser DELETE revokes | `20261202240000_0023_maintenance.sql:4–38` |
| Incomplete departure | `20261203130000_0037_clock_out_incomplete.sql:4–93` |
| Property + global per-job checklist snapshot | `20261204110000_0052_every_clean_before_you_leave.sql:28–71` |
| Arrival confirmation/reset and cleaner-text switch | `20261204130000_0054_cleaner_texts.sql:7–46` |
| Reservations and no-browser-write policy | `20261204105255_0056_reservations.sql:4–23` |

## 11. Logical-schema mismatches and release blockers

The user-approved logical schema remains a frontend design subject to actual mapping. This table is a compatibility finding, **not an implementation or migration proposal**.

| Current RoyalClean type/behavior (`model.ts`) | Actual OPS incompatibility | Truthful disposition |
|---|---|---|
| Snapshot `mode:'practice', connected:false`; capabilities literal practice-only/false (`:48–54`) | Cannot carry connected admin reads or native capability provenance | Retain practice type/behavior; an approved, discriminated connected representation is required before a live adapter can return data. Never cast live data as practice. |
| Job source only `practice_turnover|manual` (`:34`) | Hospitable and native seed/unknown external sources exist | Preserve actual external provenance; do not relabel a real reservation as practice/manual. |
| Job `revision:string`; write `expectedRevision` (`:35,56–69`) | Existing operations do not compare client revision; parent timestamp does not cover child evidence | Fail closed for revision-protected writes; expose read freshness separately from conflict-safe mutation capability. |
| Manual `requestId` and optional end (`:57–60`) | Native insert has no request dedupe and requires end after start | Manual creation cannot claim idempotency or derive an absent duration without an agreed mapping. |
| Attendance `verified:false` (`:36`) | Real GPS/manual/test verification variants | Preserve native values and qualification; no fabricated site verification. |
| Submission `{id,firstSubmittedAt,revision,localOnly:true}` (`:37`) | OPS has current `submitted_at`, no submission entity/revision/first marker | Do not fabricate a submission ID/revision or pretend a local submission is the live original. |
| Review `note,at,localOnly:true`; `reviewHistory` (`:31,38`) | Approval is job status update; no review-note or semantic decision table; audit is row-change history | Read source-labelled current status/audit only. Durable manager review/corrections/retry contract is missing. |
| `readiness:'unknown'`, `paymentStatus:'unknown'` (`:38,41`) | OPS has native readiness and payment enums | Preserve practice semantics while requiring an approved live representation; do not discard real fields. |
| Simplified rooms/checks (`:7–12`) | Native attention/NA/photo requirements/required/gallery/source and timestamps | Read the existing snapshots; retain unsupported distinctions, do not rebuild template engine. |
| Inventory unit/note/photos; issue safety flag; purchase quantities/currency (`:13–24`) | Absent from actual supply/issue/receipt schema | Mark absent/unsupported explicitly; no guessed units, quantities, acknowledgements, or invented joins. |
| Notification `jobId` required, two kinds, `local_only` (`:44–47`) | Nullable job IDs, many native types; recorded notice does not prove delivery | Separate native notices from local practice events; current own-recipient read only. |
| `canReview/canEditSchedule` (`:42`) | UI booleans are not RLS, revision, immutable-original, or atomic workflow guarantees | Derive only from verified identity/source capability and keep unsafe commands disabled. |
| `getMedia(): MediaRecord[]` (`:75`) | Existing `MediaRecord` is practice metadata + original Blob (`practiceMedia.ts:11–16`); OPS stores private paths, not all name/type/size fields | Reuse media presentation but require explicit authenticated path/blob metadata mapping; do not manufacture missing metadata or persist signed URLs as permanent public media. |
| `retryReview/hasPendingReview` (`:71–74`) | No stable OPS QC request ID/readback decision contract | Keep practice retained-review behavior; do not replay a live decision after an ambiguous outcome. |

**Blocking issues before live manager activation:**

1. **Verification boundary:** No live schema, policies/grants, deployed functions, project/browser configuration, authenticated admin/test sessions, CORS, or cross-device behavior was checked. Extracted code and comments cannot establish live readiness. `PROJECT_STANDARDS.md` remains absent.
2. **Truthful types:** The existing practice-only literals/unions cannot contain native OPS statuses, reservation collections/provenance, verification, review/payment/readiness and notifications without an approved extension. Reuse the six sections; do not build a parallel frontend schema/database.
3. **Conflict and retries:** No existing assignment/manual/schedule/cancel/QC contract consumes expected revisions or manager request IDs. The native schedule+offer sequence is non-atomic and can partially succeed. No overlap/availability or immutable-record update protection exists in those shown server contracts.
4. **QC/corrections and originals:** No atomic note-bearing QC approve/corrections/reopen decision endpoint, stable decision history, immutable original submission, child-evidence audit, or safe retained-decision retry. Native jobs audit is useful but incomplete for that promise.
5. **Provider authority:** Hospitable-generated scheduled work can be moved back by sync; no manual override/arbitration contract. Reuse current ingestion and OPS assignment lifecycle; do not shift ownership to Hospitable Tasks or write reservations from the browser.
6. **History/notification scope:** Current journal is limited and caller-scoped; push/SMS delivery is not a durable receipt; KDABRA chat is localStorage, not cross-origin/cross-device history. `rs_*` properties have no verified canonical link to OPS properties/jobs. Email-report logs are server-only.
7. **Financial semantics:** Decimal-major amounts, no stored ISO currency, hourly calculations using current profile rates, and payment-marking rather than transfer. A total immutable payroll ledger or request-idempotent transfer capability is not present.

**Safe next planning conclusion:** Reuse the approved RoyalClean model/adapter boundary and all six existing sections. The actual OPS reads above are the candidate source-backed contracts for an authorized read-only adapter phase after type/auth/deployment verification. Keep all live mutations, automatic provider calls, migrations, new schedulers, cross-device/shared-chat claims and backend-secret exposure disabled. This inspection supplies the mapping and blockers only; it does not approve or implement any of those changes.
