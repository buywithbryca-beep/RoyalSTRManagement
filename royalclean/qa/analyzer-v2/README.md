# Analyzer V2 local simulation verification

Date: December 5, 2026. Scope: the portable local simulated adapter and new internal cleaner preview, not Claude's deployed API or a real AI engine.

## Entry and separation

Open **Try local Analyzer demo** from the active job screen or Profile in development Preview. Its internal route is `/clean/analyzer-preview`. The sixth production KDABRA Analyzer tile remains disabled with no click handler; the exact six-tile layout is unchanged. Returning does not call Clock Out, complete rooms or reset the existing cleaning stores.

The preview uses a separate IndexedDB snapshot (`tenouttaten-analyzer-local-v2`) and fictional IDs/home/issues. Original selected files, draft revisions, pending action candidates, simulated server records and receipts stay on this device. Every phase says **Local demo. Nothing is sent to management.** Assessment output is a fixed labeled sample, not analysis of the uploaded media or notes. The local duplicate list is not synchronized with current practice Report Issue records. No environment variable can turn this adapter into a live transport.

## Checks actually performed

| Evidence | Command / result | What it establishes |
|---|---|---|
| `all-tests.tap` | `node --test qa/*.test.mjs`: **496 passed, 0 failed, 0 skipped** | All existing offline service/configuration/source regression suites plus the new Analyzer tests, before display-only copy cleanup and the four source-review corrections. Includes the existing 168 cleaning service tests; do not add that count to 496. |
| `focused-tests.tap` | `node --test qa/analyzer*.test.mjs`: **72 passed, 0 failed, 0 skipped** | Final affected-path check after all four review fixes: 49 simulated API/persistence cases, 7 source/import-graph wiring cases, 7 recovery-rule/source-wiring regressions and 9 existing six-tile assertions. The preceding 65 overlap with the baseline 496; the 7 recovery cases are new. Do not add suite counts as if independent. |
| `typecheck.txt` / `build.txt` | `npm run check`; `npm run build`: passed | Current static types and portable production assets compile. The existing main chunk size warning is nonfatal. Build output is not publication. |
| HTTP | Existing port 3000 returns 200 for the internal route and JSON route manifest; manifest includes the route | Route availability, not browser interaction or visual acceptance. |

The simulated API cases exercise stable request IDs, same-payload replay, concurrent analysis/submission, lost submission response and same-ID status recovery, original output versus corrections, filtered cleaner DTOs, duplicate attachment, closed/wrong-job issues, two failed analyses/manual submission, all specified error-code mappings, role/assignment/job checks, authorization loss while analyzing, practice defenses, quotas, original media bytes/path/limits, immutable submitted evidence, revision conflicts and injected failed atomic commits. The IndexedDB adapter test uses a controlled transaction double to verify that an aborted transaction is never confirmed as saved. Test-only memory injection is explicit; the browser accessor never silently falls back to memory.

The 7 UI checks inspect source and a bundled module graph. They prove the source contains the separate route, guarded local service calls and expected controls without OPS/AI dependencies; they do **not** click the controls or establish interactive UI correctness. Read-only assembled review is a source trace, not end-to-end runtime acceptance.

## Read-only assembled review and corrections

One bounded reviewer traced the actual source wiring and found four concrete UI defects. History could replace the sole unfinished editable draft; it is now prevented from replacing any unsubmitted finding, without adding a multi-draft system. A recovered removal could leave its attachment in UI memory; successful mutation and status recovery now reconcile just that confirmed removed capture, preserving unrelated memory-only originals. Media/status responses could prematurely return an intentional evidence edit to Review; the step rule now preserves Capture except for intentional/newly completed analysis. A submitted preview read error could block Return without a retry; a read-only Retry original preview is now available and saved submitted evidence is distinguished from unsaved files in the navigation rule.

The 7 new `analyzer-v2-recovery.test.mjs` cases execute those pure state/media/navigation rules and check their actual screen wiring. The affected 72-test suite and TypeScript/build were rerun after correction. The entire baseline 496 was not rerun or relabeled as final browser acceptance. No further review loop or additional infrastructure was introduced.

## Limitations and remaining acceptance

No new browser journey, screenshot, mobile viewport acceptance, real camera/library/microphone permission test, physical iPhone/Android test, or actual browser IndexedDB reopen/eviction test was performed for this Analyzer milestone. Prior cleaning journey screenshots/results remain historical evidence for their specific earlier build, not evidence for this new screen.

The implementation includes photo/video/voice selection, original previews, explicit microphone permission/track cleanup, local drafts, serialized revisions, exact pending actions, status-first timeout recovery, error scenarios and safe navigation/unload guards. Their browser interactions, unsupported playback, recording interruption, keyboard/safe areas and physical-device behavior still require acceptance. IndexedDB refusal retains current edits/files in memory with retry/discard warnings; forced close can lose never-saved data. Browser site-data clearing, eviction, a changed origin/profile/device and external storage cleanup are not covered by ordinary draft recovery.

No live endpoint, Supabase upload, production issue, management notification, AI request, migration, CORS/feature-switch change or publication occurred. Production authorization/storage/cleanup, allowed development origin, management Analyzer regressions and the full authenticated shared workflow require Claude's implemented backend, resolved schemas, approved test environment and the user's enablement approval. See `docs/ANALYZER_V2_RECONCILIATION.md` for the prepared, not yet acknowledged Claude handoff.
