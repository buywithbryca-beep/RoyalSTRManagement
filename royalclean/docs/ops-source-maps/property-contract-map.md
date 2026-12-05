# RoyalClean → existing OPS property contract map

## Scope and decision

Read-only inspection of `/home/ubuntu/ops-source-inspection/royalstr-ops-main`, identified by the task as `main` at `e5bc5b0cd7910464caae1c4c768f5e974ac2aa62`. This extracted snapshot has no `.git` directory, so the revision could not be independently verified. No browser/network access, application/source edits, source-script execution, database writes, or migrations were performed. This report is the only requested deliverable written. Findings describe checked-in source/migrations, **not verified deployed schema or configuration**.

**Reuse the cleaning administration, keyed by `public.properties.id`; do not create a RoyalClean property/room/checklist/inventory administration alongside it.** Preserve the accepted cleaner UI and supplied icon. This inspection does not require changing either.

## 1. Actual reuse routes

All paths below are route paths, **not deployed URLs**. The OPS deployment origin/base and its Supabase project configuration are unknown; do not invent them.

| Purpose | Existing route / component | Actual scope |
|---|---|---|
| Property list, create, details, archive, hero photo | `/admin/properties` → `PropertiesPage` | `properties`, `property_access`; details is an in-page panel, not a separate route. |
| Cleaner assignment, listing link, pay/times, hero, notes, supply configuration | `/admin/properties/:propertyId/setup` → `PropertySetupPage` | Existing cleaning property UUID. |
| Rooms, task/photo requirements, reference media, property final inspection | `/admin/properties/:propertyId/checklist` → `ChecklistPage` | `properties.default_template_id` → template sections/items/reference media. |
| Job scheduling/assignment and reports | `/admin/calendar`, `/admin/reports` | Existing jobs and evidence; not a second property administration. |
| Existing cleaner consumption | `/clean`, `/clean/job/:jobId`, `/clean/job/:jobId/section/:sectionId`, `/clean/job/:jobId/supplies`, `/clean/job/:jobId/finish` | Existing cleaner flow in `App.tsx`. |

The three manager property routes already reuse the **same components** in both `src/app/App.tsx:88–97` and `src/royalstr/RoyalApp.tsx:264–266`; the latter wraps them in the RoyalSTR `Team` shell. `App` requires an active profile and admin role for administration; RoyalSTR `TeamOnly` checks session/profile/admin role, while database `is_admin()` additionally requires active status. RoyalSTR Test Mode can redirect to `/analyzer`.

**Build-mode caveat:** `src/main.tsx:11–20` selects `RoyalApp` with `VITE_APP === 'royalstr'`; otherwise it selects `App`. `RoyalApp` has no `/clean` routes. Cleaner routes and automatic cleaner outbox initialization are in the non-Royal build. Source comments mention domains, but do not establish the current deployment. A manager link should use a verified OPS base plus the paths above, or mount/reuse these components against the same verified backend—not assume a cleaner deployment serves RoyalSTR routes.

## 2. Cleaning property/configuration fields and actions

| Contract | Actual persisted fields / actions |
|---|---|
| `properties` details | `id uuid` generated PK; `name text NOT NULL`; `address`; `lat/lng double precision`; `checkin_radius_m integer NOT NULL DEFAULT 100`; `timezone text NOT NULL DEFAULT 'America/Edmonton'`; `bedrooms smallint`; `bathrooms numeric(3,1)`; `parking_instructions`, `garbage_instructions`, `laundry_instructions`, `supply_closet_location`; `standard_duration_min integer`; `standard_fee numeric(10,2)`; `notes`; `is_demo`; `archived_at`; creation/update timestamps. Create/edit in `PropertiesPage`; archive sets `archived_at` and list filters it out. |
| Sensitive `property_access` | `property_id uuid` PK/FK → properties, cascading delete; nullable `entry_instructions`, `access_code`, `wifi_name`, `wifi_password`; updated timestamp. Details panel loads/upserts separately from the property save, so saves are not one transaction. Cleaners do not query this table directly. |
| Setup additions | `default_cleaner_id`, `backup_cleaner_id` nullable profile FKs with SET NULL; `hospitable_property_id text UNIQUE`; `checkout_time time NOT NULL DEFAULT '11:00'`; `checkin_time time NOT NULL DEFAULT '16:00'`; `clean_window_min integer NOT NULL DEFAULT 240`; `assign_mode text NOT NULL DEFAULT 'regular' CHECK IN ('regular','rotate','manual')`. Setup switches modes, selects regular/backup, toggles rotation members, links/unlinks a Hospitable listing, and invokes `hospitable-sync` with `{action:'list_properties'}` / `{action:'sync'}`. Those function calls were inspected, not executed. |
| `property_team` | `(property_id, cleaner_id)` composite PK; FKs to properties/profiles with CASCADE; `position integer`, timestamp. Admin-only. UI appends members and removes/re-adds them; no dedicated reorder controls. |
| Property hero | `properties.photo_path text`, added by migration 0017; one nullable pointer into private `reference-photos`. **Not** legacy `properties.cover_photo_path` (foundation field, not used by inspected UI), and **not** `rs_properties.cover_path`. |
| Good to know | `property_notes`: generated UUID; required property FK CASCADE; `kind CHECK IN ('where','request')`, `title`, nullable `body`, `photo_path`, `media_kind CHECK IN ('photo','video')`, `position`, timestamps. Add/edit/delete/reorder; attach/remove one photo or video. Cleaner `GoodToKnow.tsx` queries live rows ordered by position. |
| Inventory configuration | `supply_items`: generated UUID; required property FK CASCADE; `name`, `par integer NOT NULL DEFAULT 1 CHECK par >= 0`, `position`, timestamp. Setup adds/renames/changes minimum/reorders/deletes. This is a supply-count list, not a separate stock ledger. |
| Inventory evidence | `supply_counts`: UUID; required job FK CASCADE; nullable item FK SET NULL; copied `name`, `count integer CHECK >= 0`, `par`, `counted_by`, `counted_at`. RPC replaces that job's counts, joins only items of the job's property, snapshots name/par, and alerts admins for `count < par`. |

Definitions: `supabase/migrations/20261202041459_0001_foundation.sql:50–82`, `20261202110000_0008_cleaner_flow.sql:10–16,257–322,613–631`, `20261202140000_0011_assign_modes.sql:3–15`, `20261202200000_0017_property_photo.sql:4`. UI contracts: `PropertiesPage.tsx:10–22,139–185`; `PropertySetupPage.tsx:37–43,68–137,162–303`.

`src/types/db.ts` is **handwritten and incomplete**, not a generated Database schema: `Property` omits `photo_path`, `default_template_id`, setup/assignment fields and timestamps; page-local interfaces supplement it. `src/lib/supabase.ts` calls `createClient(url,key)` without a generated Database generic. SQL definitions are the stronger field/constraint reference.

## 3. Rooms, checklist, snapshots and final checks

Cleaning “rooms” are `template_sections`, **not `rs_rooms`**:

- `templates`: UUID PK; `kind enum ('cleaning','inspection')`; name; nullable property FK CASCADE; archive/timestamps. `properties.default_template_id` is a nullable template FK SET NULL.
- `template_sections`: UUID; required template FK CASCADE; position; title; nullable instructions; `mandatory DEFAULT true`, `allow_na DEFAULT false`.
- `template_items`: UUID; required section FK CASCADE; position; `kind enum ('check','photo')`; label; `required DEFAULT true`, `allow_gallery DEFAULT false`.
- `reference_photos`: UUID; required section FK CASCADE; nullable cleaning-property FK CASCADE; `storage_path text NOT NULL`, nullable caption; position; created timestamp; `media_kind NOT NULL DEFAULT 'photo' CHECK IN ('photo','video')`.

`ChecklistPage` creates the property's cleaning template when needed, starts from `STANDARD_CHECKLIST` or empty, or copies another property's sections/tasks. Rooms can be renamed/instructed/reordered/duplicated/deleted; mandatory/NA flags are editable. Tasks/photo items can be added/renamed/reordered/deleted and required/gallery flags toggled. **Copy and duplicate do not copy reference-media rows/files.**

The `jobs_snapshot_on_start` trigger calls `ensure_job_sections(uuid)` on transition to `in_progress`. Its **latest definition is migration 0052**, not the original 0005 definition: it returns immediately if any job section already exists, snapshots the property's sections/items into `job_sections`/`job_items`, then appends the global team template described below. Snapshot fields include titles/instructions/order/required/gallery/mandatory/NA; item checks and section completion are job evidence.

**Two final-check contracts coexist in existing tables:**

1. The standard property checklist contains editable `Final inspection`: lights/fans off, windows closed, required front-door photo (`standardChecklist.ts:26–27`). It is administered on that property's checklist route like another section.
2. Migration `20261204110000_0052_every_clean_before_you_leave.sql` defines global `templates(property_id IS NULL, name='Every clean: before you leave', kind='cleaning')`, with mandatory, non-NA `Before you leave` and seven required checks: smart-lock batteries; keys back in lockbox; TV-remote batteries; laminated Wi-Fi sheet; left-behind items reported; hood grease; ceiling-vent dust. Latest `ensure_job_sections` appends it last even if the property has no template. **No existing dedicated UI route edits this global template**; the property checklist page only loads `default_template_id`. Reuse its existing tables/editor concepts if global final-check administration is required; do not claim that such a route already exists.

`FinishPage.tsx:58–60` sends `p_checklist: {}` to `finish_clean`; the `jobs.final_checklist jsonb` column is not a separately configured checklist system. Server submission checks completion of mandatory **job sections**, readiness and open critical issues. An explicit `clock_out_incomplete` exception path records reason/consent/open rooms and submits as not guest ready; preserve that accepted flow.

**Snapshot limitation:** reference media are *not* copied into a job. Cleaner `SectionPage.tsx:42–44` reads current `reference_photos` through `job_sections.source_section_id`. Template edits do not change copied text/tasks, but reference replacement/deletion affects existing and historical cleans; deleting a template section nulls the job source pointer and cascades its reference rows. Notes and supply configuration are also read live; counts snapshot only when saved.

## 4. Hero/reference upload, read, ordering, replace and delete

| Operation | Actual behavior / policy |
|---|---|
| Upload path | `uploadPhoto('reference-photos', propertyId, file)` → `<property_uuid>/<random_uuid>.jpg`, upload `upsert:false`, `image/jpeg`. Client compresses to max long side 1600px, quality 0.8; decode/compression failure falls back to original blob while upload still advertises JPEG. `uploadMedia` uses the same photo path or random `.mov/.webm/.mp4` with video MIME; client rejects video over 50 MiB. |
| Bucket limits | `reference-photos` private; latest migration 0010 allows JPEG/PNG/WebP/HEIC and MP4/QuickTime/WebM, limit **104857600 bytes**. `job-photos` private with same MIME list/limit after 0018. No storage UPDATE policy for either bucket appears in the inspected migrations; existing helpers never overwrite. |
| Reference storage read | `reference_photos_read`: admin OR `has_job_at_property(try_uuid(first folder of name))`. Storage insert/delete are admin-only (`reference_photos_write`, `reference_photos_delete`). Insert policy does **not** validate property existence or path/row agreement; helpers provide the convention. |
| Row read | `reference_photos_cleaner_read` uses `can_see_template_section(section_id)`: admin OR an assigned job section whose `source_section_id` equals this section. This is narrower than the bucket's property-based read rule. Before the first clean starts, references may be unreadable as rows, despite a readable hero pointer. |
| Signed rendering | `photos.ts:signedUrl(bucket,path)` creates a 3600-second link, cache key `bucket/path`, reused for 50 minutes. `SignedImage` renders photo/video; `SignedMedia` fixes bucket to `reference-photos`, chooses video from `media_kind`, uses controls/playsInline. Components do not periodically refresh links while mounted. Persist storage paths, not permanent/public or signed URLs. |
| Hero replacement | `PropertyPhoto.tsx:25–29`: upload new → update `properties.photo_path` → delete old on update success. Setup `PhotoBlock` does similar, but `saveProp` reports errors without throwing, so it can delete old media even if pointer update failed. Setup Remove clears pointer then deletes old, with the same error-handling weakness. |
| Reference order/caption/replace | Multiple files append with `position = last + 1`, displayed sorted. `caption`/`position` exist in DB, but current UI has **no reference caption editor, reorder controls, or direct replacement control**; replacement is remove/add, producing a new row/path/order. Room and task order controls do exist. |
| Reference delete | Checklist deletes storage object first, then DB row; errors are ignored. Deleting a room cascades reference rows but does **not** delete their storage objects. |
| Note media replace/delete | Upload → delete old → save new pointer; removal/deleting note also deletes storage before DB update/delete. This is not atomic and failure can leave dangling pointers or orphan new uploads. |
| Cleaner hero fallback | `PropertyMap.usePropertyPhoto` prefers `properties.photo_path`; otherwise queries up to eight property reference rows ordered by position and chooses a non-video. Since positions are per section, the fallback has no stable total property-wide order. |

Sources: `src/lib/photos.ts:3–54`, `src/components/ui/SignedMedia.tsx`, `SignedImage.tsx`, `src/components/admin/PropertyPhoto.tsx`, `PropertySetupPage.tsx:309–340,404–418`, `ChecklistPage.tsx:192–253`; storage policies in migration 0005:612–636, later limits in 0010/0018.

## 5. Exact authorization and evidence contracts

The checked-in helpers retain these definitions; no later replacement of the core predicates/photo RPCs or their storage policies was found:

| Backend helper / RPC | Contract |
|---|---|
| `is_admin()` | profile `id = auth.uid() AND role = 'admin' AND active`. |
| `is_assigned(p_job_id uuid)` | job's cleaner is caller, job status is not cancelled, assigned profile active. |
| `has_job_at_property(p_property_id uuid)` | caller has **any non-cancelled** assigned job at property and active profile. No future/current/time-window or accepted-offer requirement. |
| `job_editable_by_me(p_job_id uuid)` | `is_assigned(p_job_id)` AND job status in `('in_progress','corrections_required')`. **No `submitted_at IS NULL` condition.** |
| `get_property_access(p_job_id uuid)` | admin bypass; otherwise assigned caller, status scheduled/in_progress/corrections_required, now after scheduled start minus configurable opening interval OR released timestamp, and before scheduled end plus closing interval. Defaults: 60 minutes before / 120 minutes after. Returns four access fields, not property record. |
| `toggle_job_item(p_item_id uuid,p_checked boolean)` | editable job; check-kind item; refuses completed section. |
| `save_section_notes(p_section_id uuid,p_notes text)` | editable job; trims/nulls notes; does **not** refuse completed section. |
| `complete_section(p_section_id uuid)` | editable job; `section_missing` rejects unchecked required checks or required photo items with no `photos` row; marks completed. |
| `mark_section_na(p_section_id uuid,p_reason text)` | editable job; section must allow NA; reason may be blank. |
| `register_photo(p_job_id uuid,p_section_id uuid,p_item_id uuid,p_issue_id uuid,p_type public.photo_type,p_path text,p_caption text) RETURNS uuid` | editable caller OR admin; first path segment must equal job UUID; supplied section/item/issue must belong to job, item must be photo-kind. Derives property from job and stamps uploader/server time. |
| `remove_photo(p_photo_id uuid) RETURNS text` | editable assigned caller and uploader ownership check; refuses completed section; deletes row then returns path for storage deletion. |
| `save_supply_counts(p_job_id uuid,p_counts jsonb) RETURNS integer` | editable caller OR admin; JSON array `{item_id,count}`; replaces counts and snapshots property-scoped items; returns number low. |
| `finish_clean(p_job_id uuid,p_lat double precision,p_lng double precision,p_accuracy double precision,p_readiness public.readiness,p_note text,p_checklist jsonb) RETURNS jsonb` | assigned caller; locks job; in_progress/corrections_required; mandatory sections completed; guest_ready prohibited for unresolved critical issue; explanation required for other readiness values. Sets awaiting_qc, server checkout/submission time, GPS result, readiness/note/final_checklist; returns ok/minutes/photos/issues/sections/verified. |

`properties`, notes and supply items are admin-write / cleaner-read by `has_job_at_property`; templates/sections/items and property_team are admin-only directly. Job sections/items/photos/counts are admin-all / assigned-cleaner-select; cleaner writes use RPCs, not direct table mutation.

Job storage: `job_photos_read` allows admin or assigned caller for first-folder job UUID; upload allows admin or editable caller. Delete allows admin, or editable caller **only if no `photos` row still references that path**. There is no UPDATE policy. UI `SectionPage` disables completed-section edits and any job outside the editable statuses. After normal or incomplete submission into awaiting_qc, cleaner photo/notes/count mutations fail by job status.

**Do not call this universal immutable submitted evidence:** admins have ALL policies on `photos`, job sections/items/counts and admin storage delete; no evidence-locking triggers exist there. `corrections_required` re-enables editing despite `submitted_at` already being set. Only the job-delete trigger separately prevents deletion of jobs with recorded work/locked statuses, including admin deletion (`0001:272–286`).

## 6. `rs_*` is genuinely separate, not a cleaning-property bridge

Migration `20261203142053_0039_royal_property_profiles.sql:1–3` explicitly states there is no link to properties/cleans/cleaners, and its actual FKs agree. `rs_properties` has an independent caller-supplied UUID PK; `name/address`, purpose `str/ltr/listing`, stage `prospect/onboarding/active/passed`, contact, cover path, creator/timestamps, report notes. Later migrations add nullable building type, bounded orientation JSON object, nullable condo-board boolean. Latest allowed types in 0051: house/townhouse/condo/basement_suite/laneway/duplex/triplex/fourplex/other.

`rs_rooms` → `rs_properties` stores floor/name/sort; walkthroughs, captures, checks, tasks, findings, floor/fire plans also attach to this model. Its `final_check` walkthrough kind is not a cleaning final checklist. `rs_save_property`, `rs_save_room`, `rs_set_cover`, orientation/condo RPCs are admin-gated; rs tables are admin-read and writes generally go through these functions. Its private `rs-media/<rs_property_uuid>/...` is admin-only read/insert in inspected policies—not cleaner-authorized reference media.

**No FK, bridge column/table, synchronization function, or mapping between `rs_properties.id` and `properties.id` was found in the inspected sources/migrations.** Similar name/address, or an accidental equal UUID, is not evidence of relationship. Actual links are cleaning jobs/templates/reference rows/supply items/property guides/**0056 reservations** → `properties`; walkthrough/room/capture/fire records → `rs_properties`. Latest 0057 deletes only rs floor/fire-plan records and does not create a bridge. Do not convert an rs UUID into a cleaning setup URL or expose rs-media to cleaners without an explicit authorized mapping/promotion design.

## 7. Blockers / missing constraints to resolve before promising the full manager contract

1. **Deployment/backend identity unverified:** obtain actual OPS base, build mode, shared Supabase project and deployed migration inventory. This snapshot cannot prove runtime permission behavior, current records, or revision metadata.
2. **Global final-check editor absent:** property Final inspection is editable today; team-wide Before you leave is backend-defined but has no dedicated current admin route. No UNIQUE identity constraint enforces the global template's `(property_id IS NULL,name)` selector; its RPC uses LIMIT 1.
3. **References are mutable live configuration:** no historical reference snapshot/versioning; deletion/replacement can alter the context of past submitted evidence. If immutable submitted context is required, existing text snapshots alone do not satisfy it.
4. **Evidence immutability is status/role limited:** admin mutation remains allowed; corrections can alter previously submitted evidence. Photo registration does not reject completed sections, require actual uploaded object existence/content, enforce item-to-section agreement, or enforce capture-only/gallery restrictions. `section_missing` accepts row existence, including registered video, for a photo requirement. A required-upload guarantee needs stronger backend checks, not just accepted UI controls.
5. **Relational/ordering gaps:** default template FK does not enforce same property or cleaning kind; reference property need not match its section/template property and path; positions have non-unique indexes only, no uniqueness/nonnegative checks. Reordering is sequential, non-transactional, with concurrency/partial-save risk. No unique storage-path constraint on reference rows/pointers prevents shared references from being deleted underneath another use.
6. **Media lifecycle gaps:** upload/row update/delete are separate requests; multiple paths ignore failures; setup hero can delete old object after failed pointer save; room deletion leaves orphan files. No rollback or storage cleanup contract is provided. Reference ordering/caption/direct replace are DB possibilities but not current manager actions.
7. **Counting is not mandatory completion:** supply RPC ignores mismatched/unknown items, accepts partial/empty arrays and replaces counts; no uniqueness per job/item. `finish_clean` does not require counts, full configured-item coverage, or upload-outbox completion. UI initializes unsaved counts at par; UI blocks pending non-refused outbox items, but backend cannot establish all evidence reached the server.
8. **Input/authorization scope gaps:** core property fields lack DB range checks for coordinates, nonnegative fee/durations/bedrooms/bathrooms, positive radius/window, valid timezone, and cleaner/default/backup/team-role consistency. UI minimums/filtering are not DB constraints. General property/reference reads include historic non-cancelled assigned jobs indefinitely; only access secrets are time-gated. Do not describe all property information as current-job-only.

These are inspection findings, not authorization to change production. Reuse the existing manager routes and backend contracts first; any strengthening or missing editor is a separately scoped, reviewed change.
