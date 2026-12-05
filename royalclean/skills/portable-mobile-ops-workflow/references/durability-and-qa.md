# Durability, evidence and QA

## State that may be called saved

Keep clock, room and turnover records separate and versioned. Read back durable writes and validate the actual stored value before reporting success. Import legacy tab drafts only after durable readback. Never silently coerce a malformed count into zero or erase a corrupt draft without recovery choices.

Use atomic IndexedDB transactions for original image blobs and their metadata. Validate signatures and actual decoding, not extensions/MIME labels alone. Enforce explicit image count/byte limits. Disclose unsupported HEIC or other formats rather than inventing conversion. Keep original bytes; use temporary object URLs for viewing and release them appropriately.

Distinguish saved on this device, remotely uploading, remote confirmed and failed. A file that cannot enter IndexedDB remains an unsaved memory draft: retain it visibly with retry/discard/unload protection, and disclose that forced termination can lose it. Ordinary same-origin/profile reopen is not eviction-proof recovery. Host/device changes do not migrate browser stores.

## Exact-candidate recovery

Freeze failed commit forms while their exact serialized candidate is pending. Retry that candidate rather than regenerating child IDs/timestamps, applying purchases twice or adding inventory quantities again. Create a fresh form ID only after confirmation/reconciliation. Treat conflicting storage as a visible conflict, not permission to overwrite silently.

Preserve the previous original until replacement commits atomically. Confirm deletion. Reconcile media links after committed report/purchase add/delete; distinguish orphaned local blobs from linked submission evidence. Do not count a canceled form's image as required job evidence.

Allow room notes/checklist correction before finish. Unchecking a required completed item reopens it. Verify required original photos before Done and return to the room grid only after verified success. A failed note/caption save must keep the unsaved edit and guard navigation; explicit discard must restore the last confirmed affected record with verification.

## Finish and review

Disable busy form inputs and guard navigation during asynchronous verification. Reread clock/rooms/current drafts immediately before finish and again after async photo verification. A second tab can change the room while IndexedDB completion is held; stale finish must be rejected.

Keep the attempted end timestamp/full candidate stable after a failed Clock Out. Confirm finish before locking the clock or showing a saved summary; reopen a recovered finish directly to its immutable summary. Preserve full room notes/evidence/issues/counts/receipts and timestamps. Submitted cleaner evidence must not be editable via a local role toggle.

Persist manager QC notes separately from outcome history. Typing a note is not approval. Explicit approval/request changes creates a decision; local request changes is not a production return/correction workflow unless implemented against the existing backend.

## PWA boundaries

Register the worker only for the approved application route in production. Keep its start URL/scope/application ID separate from unrelated pages. Cache a deliberately empty safe shell, immutable code/fonts and explicitly approved public fixtures/icons. Never use raw personalized HTML or auth/API/property-access responses as offline fallback.

Hash the built shell/assets to version caches. Keep new workers waiting until explicit user action and block reload while unsaved work exists. Serve worker/manifest with revalidation rather than immutable cache headers. Offline first navigation requires a prior successful online installation. Test provider headers and actual installation separately from localhost.

## Evidence classification

Service tests establish validated state transitions under injected storage; a synthetic module harness establishes only the exercised service/DOM boundaries. An assembled production-bundle journey establishes the wired local flow. Headless viewport checks do not establish native iPhone/Android capture, camera permission denial, keyboard/browser-chrome safe areas, home-screen installation or OS recovery.

Record test cases and assertions separately. Save before-run timestamps/hashes if replacing canonical result files. Keep older focused scripts as historical evidence when their assumptions are obsolete; do not rerun them and label the result current. Use complete TAP/log output and result JSON, with a readable QA guide explaining counts and limitations.

For each relevant failure, state the actual layer exercised: local record read/write/readback; atomic local blob save/replace; app navigation/reopen; offline installed shell; or authenticated remote upload/submission. Do not call local fault injection a dropped remote upload. Mocked location denial is not actual camera permission denial.

Use actual valid image Files (public icon fixtures are acceptable if disclosed) and isolated fictional assignments/notes. Do not test with live owner/guest data. Production assignment isolation, server acknowledgement, storage policies, reservation cancellation/rescheduling/deduplication and shared readiness require the approved existing contracts and authorized identities.
