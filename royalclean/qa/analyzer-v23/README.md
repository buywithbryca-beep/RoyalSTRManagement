# Analyzer V2.3 integration results

December 5, 2026 local integration milestone. The existing Electric Cobalt screen was adapted, not redesigned. Production Analyzer, native production submissions and publication remain disabled.

## Actual gateway and SQL

The genuinely updated 12-file archive has SHA256 `484189837b5858a14eb8425c41777e6ca45c8ccc99e1c500f72068048edbc9cd`. Its supplied source is byte-preserved under `tools/analyzer-integration`, outside production migrations. The unchanged official smoke ran once on a fresh isolated PostgreSQL 16 gateway at loopback 54330: **34 passed, zero failed**. See `claude-smoke.txt`, `claude-smoke-summary.json` and `package-hashes.json`. The prior V2.1 runtime/receipts at 54329 remain preserved. Neither runtime was reset to repeat committed journeys.

The additional actual Supabase SDK/HTTP suite passed **47 checks, zero failures**. It covered corrections-required access, final wire shapes, notes-only refusal without an engine attempt, section mappings with zero/one/multiple rooms, no physical-room choice, wrong-room rejection, corrected draft/final location, native Report Issue with JPEG/caption, prepared 0090 cross-clean refusal, same-ID repeated/concurrent submission and native recent-own-report recovery lookup. Three unique Analyzer requests/submissions used three engine calls; two refused analyze requests did not reach the engine. Existing-issue attachment preserved native notes and urgency. See `http-summary.md`, `http-results.json`, `http-transcript.jsonl` and `http-sql-proof.jsonl`.

The initial HTTP preflight had three passes and one harness title-assumption failure: the real title is Arrival and initial condition, not Arrival. It made zero writes. Its files are retained as `http-preflight-*`; the guarded continuation started from that read-only preflight, not from a replayed committed request.

## Actual assembled Chromium

**54 browser checks passed, zero failed assertions and no final runtime error or external-provider request.** `browser-results.json` contains the full journey and same-profile continuations. This is real headless Chromium interacting with the actual local gateway/SQL, not a synthetic DOM or frontend success stub.

JPEG, PNG, WebP, HEIC supplied as MIME image/heif, MP4 and M4A registered. Original selected-file SHA256s matched device blobs; PNG/WebP/HEIC had separately encoded JPEG uploads. A corrupt HEIC remained durably saved before conversion failure and survived reload under the same capture/request. An over 50 MiB video was refused before storage/upload. MP4 produced four persisted bounded JPEG frames. Headless microphone unavailability was disclosed without losing other files or notes.

Actual upload, analyze and submit responses were dropped only after `route.fetch()` returned a committed200. Status recovery retained the request ID, and the upload conflict recovered registration without another capture. A registered attachment was removed through the actual API outside the screen; status atomically requeued its unchanged original under a new capture ID/provenance, and the new path registered once. Actual IndexedDB write failure retained the edit and blocked navigation until retry.

Review corrected Kitchen to Bathrooms with the explicit mapped Ensuite room. File removal invalidated analysis, restored Capture, cleared obsolete output and retained all corrections; intentional reanalysis used the same request. Lost submit recovery produced one issue/assessment/fixture alert. Twice-failed analysis filed into the seeded existing issue with no new issue or assessment. Reload and both returns preserved the original cleaning clock, checklist, note, turnover and photo-store snapshots exactly. Fresh browser switch-off/ended-job launch was refused; historical own receipts stayed readable. All altered fixture controls were restored.

Home, Review and Receipt had no horizontal overflow at 375, 390, 430 and 1440px; approved cobalt/touch dimensions were retained. Independent device-only Practice completed a photo/analysis/receipt/reload flow without sandbox calls. Words alone correctly left Analyze disabled and directed the cleaner to Report Issue. Screenshots and originals metadata are referenced by the canonical result.

Two harness selectors needed correction: requeued media correctly says Saved on this device, not the error label Not ready; substring Title also matched Physical room's Use section title option. Both original failures are preserved as `browser-selector-*-failure.*`. Continuations used the same saved profile/request, with no replay of uploads, analysis or submission.

Two additional bounded read-only SQL assertions passed in `browser-postflight.json`: all six final active captures matched receipt IDs, linked Home and corrected/default room; the primary issue matched the correct job/Bathrooms section. These are not added to the 54 browser count. An initial malformed expected Home UUID was corrected against unchanged captured SQL rows and is preserved in `browser-postflight-expectation-failure.json`; local postgres file-access and multiline JSON parsing were harness issues, not gateway failures.

## Offline checks and production build

The complete current suite passed **575 offline tests, zero failures**, followed by check-only compilation and a successful portable build. These cover both adapters, local simulation, recovery rules and existing application regressions; do not add them to historical totals or call them 575 HTTP checks. See `all-offline-tests.txt`, `typecheck.txt`, `build.txt` and `build-shell.sha256`. The existing large-chunk warning remains nonfatal. Final PWA cache version is recorded in the build log.

The actual built production bundle passed **7 isolated browser checks** in `production-results.json`. It has no functioning sandbox proxy, the sandbox route is a disabled notice, no fixture auth/gateway/storage is initialized, and independent Practice photo/receipt/reload works without any provider request. This is a local portable static server, not deployment.

One bounded assembled review found the backend's null-section correction limit. Review now prevents misleading clearing and submit defensively rejects persisted unsupported corrections. Clearing uses the existing Capture/change-location/same-request-reanalysis path when another attempt is available; other answers remain unchanged. A focused executable regression is in the complete suite. No backend field/RPC was invented.

## Limits and release boundary

The SQL/gateway are real local supplied code. Auth, storage bytes and intelligence remain fixture stand-ins. No real OPS cleaner submission, actual provider diagnosis, deployed Supabase RLS/storage/CORS, physical-phone camera/microphone/library/OS eviction or shared production management delivery was established. Attempt fencing is present in the supplied source and tested in the simulator; a separately forced three-minute stale live attempt was not executed. Claude's reported 129 database and 12 gateway suites are absent from the archive and were not rerun here.

Production release still needs the existing backend/mapping deployment, the specific prepared 0090 correction with owner approval, existing cleaner-session/job transport instead of the fixture wrapper, exact origin/window approval and deployed shared-management regression. No new provider/key, second production database/auth system or blanket backup architecture is required by this sandbox milestone. Deferred backup/retention work stays on the existing future list.

The full source is scoped to `buywithbryca-beep/RoyalSTRManagement`, branch `royalclean-c1`, folder `royalclean`. Protected main and all outside-folder paths must remain byte-unchanged. The final handoff records managed checkpoint and exact isolated source verification separately. `DEPLOYMENT.md` and `.env.example` cover independent Railway, Render or Vercel frontend hosting and the private developer sandbox. Workspace suspension can stop Preview/temporary fixtures, not independently deployed code or GitHub; browser drafts remain origin/profile/device-specific and are not a source backup.

Initial full-source verification matched 552 application files at GitHub commit `abe1a3b1f3898111f2ededa6fa4cc9918d16c372`; outside-folder entries and protected main stayed unchanged. Documentation-only closeout is verified separately before delivery; it does not change tested executable code.
