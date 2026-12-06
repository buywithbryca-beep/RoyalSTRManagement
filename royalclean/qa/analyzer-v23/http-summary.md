# V2.3 bounded SDK/HTTP acceptance

**Outcome: PASS — 47 checks passed, 0 failed.**

Started: 2026-12-06T04:41:48.646Z; finished: 2026-12-06T04:41:49.865Z.

Actual installed Supabase SDK over HTTP to the supplied V2.3 gateway and local real Postgres rules. Sandbox auth, storage transport and AI provider are supplied stand-ins; not production Supabase storage/auth or real AI acceptance.

## Preserved failed preflight

The original preflight had 3 passing checks and 1 harness failure: the assumed title Arrival did not match the observed exact title Arrival and initial condition. It made zero writes. The authorized --continue-preflight guard verified zero usage, no request/native IDs, an auth/context-only transcript, unchanged complete state and SQL counts, and fresh unchanged state/SQL. Fresh auth/context also matched before the first write.

The following seven original files were preserved byte-for-byte; their SHA-256 hashes and sizes were independently verified:
- http-preflight-results.json
- http-preflight-run.log
- http-preflight-transcript.jsonl
- http-preflight-summary.md
- http-preflight-baseline-state.json
- http-preflight-final-state.json
- http-preflight-sql-proof.jsonl

## Usage and remaining limits

Distinct requests: 3; unique submissions: 3; counted analyses/engine calls requested: 3.
Analyze HTTP calls: 5 (3 successful, 2 pre-engine refusals). Submit HTTP calls: 6 (including invalid, simultaneous and repeated calls). Successful native Report Issue RPCs: 1.
**Remaining: 8 daily analyses; 2 JOB2 submissions.**

## Exact state and read-only SQL deltas

| Record | Delta |
| --- | ---: |
| requests | +3 |
| issues | +3 |
| assessments | +3 |
| captures | +3 |
| alerts | +3 |
| photos | +1 |
| evidence | +3 |
| staged_files | +4 |

Both state snapshots and SQL agree. The three issues comprise one native Report Issue and two new Analyzer issues; the third Analyzer submission attaches evidence to the existing native issue. Every proof query is BEGIN READ ONLY with explicit required columns and LIMIT no greater than 20.

## Preserved submitted IDs

| Case | Request ID | Assessment ID | Issue ID |
| --- | --- | --- | --- |
| kitchen_corrected | `c9133561-a7b5-409b-8aae-70e2039c1f9a` | `bd61b9e5-0520-429d-bfeb-0ea2afcf3954` | `381294d5-6fcc-47c0-937a-776c0ed198ee` |
| arrival_zero_room | `0080026a-25ec-4b66-99e8-163eaaa17ba1` | `ca3f8be6-513e-4ffd-b604-97e40b18f339` | `fe01f8c4-5089-4920-8e98-7c4b460af11a` |
| bathrooms_no_choice | `493a787f-2dfe-4e40-8c76-36ba7e131090` | `cbc84445-f58f-4183-b409-0dacaaf2e102` | `143485ca-f1f9-4171-b8c8-9293cb08d53b` |

All three statuses are submitted, with one analysis attempt each. Kitchen analysis resolves Kitchen, then submit corrects it to Bathroom under Bathrooms. Arrival has no physical room and label Arrival and initial condition; Bathrooms without choice has no physical room and label Bathrooms. Full draft/receipt/final evidence is preserved in http-results.json.
Native issue: `143485ca-f1f9-4171-b8c8-9293cb08d53b`; native photo: `be5460de-093e-4909-b3dc-9bdaf06f79aa`.

## Actual checks
- PASS: actual register_photo signature before named RPC
- PASS: fresh read-only context still matches preserved zero-write preflight
- PASS: real SDK corrections_required context exact wire and locked home
- PASS: sections resolved by title: zero, one and multiple physical rooms
- PASS: report_issue exact refusal Section does not belong to this job.
- PASS: 0090 foreign JOB1 section refusal writes no issue and mutates no section
- PASS: native notes-only report one RPC then observed recent exact-notes same-ID lookup
- PASS: native existing issue original JPEG photo and caption read through actual SDK
- PASS: same-ID start replays same receipt
- PASS: analyze c9133561-a7b5-409b-8aae-70e2039c1f9a rejects MEDIA_NOT_READY
- PASS: notes-only Analyzer counts no attempt and same request stays open
- PASS: kitchen_corrected authoritative receipt original JPEG media
- PASS: same-ID add_media replay is unchanged
- PASS: analyze c9133561-a7b5-409b-8aae-70e2039c1f9a rejects INVALID_REQUEST
- PASS: wrong-room analysis refusal spends no engine attempt
- PASS: kitchen_corrected exact analysis/open_issues/receipt DTO private allowlist
- PASS: kitchen_corrected exact status draft section/room/label/note recovery
- PASS: submit c9133561-a7b5-409b-8aae-70e2039c1f9a rejects INVALID_REQUEST
- PASS: wrong-room submit refusal is atomic with no persistence mutation
- PASS: same-ID simultaneous submit returns exactly the same receipt
- PASS: same-ID repeated submit returns same receipt and changes no rows
- PASS: kitchen_corrected submitted same-ID receipt with assessment and issue
- PASS: kitchen_corrected submitted status preserves exact corrected draft and final
- PASS: arrival_zero_room authoritative receipt original JPEG media
- PASS: arrival_zero_room exact analysis/open_issues/receipt DTO private allowlist
- PASS: arrival_zero_room exact status draft section/room/label/note recovery
- PASS: arrival_zero_room submitted same-ID receipt with assessment and issue
- PASS: arrival_zero_room submitted status preserves exact corrected draft and final
- PASS: bathrooms_no_choice authoritative receipt original JPEG media
- PASS: bathrooms_no_choice exact analysis/open_issues/receipt DTO private allowlist
- PASS: analyze open_issues includes native Report Issue attachment target
- PASS: bathrooms_no_choice exact status draft section/room/label/note recovery
- PASS: bathrooms_no_choice submitted same-ID receipt with assessment and issue
- PASS: bathrooms_no_choice submitted status preserves exact corrected draft and final
- PASS: receipts recover all three preserved submitted request IDs
- PASS: actual Analyzer open_issues exact envelope, DTO and newest-first ordering
- PASS: Report Issue exact DTO includes native and Analyzer findings on own job
- PASS: kitchen_corrected real SQL home, physical room, section, issue/evidence, original urgency and cleaner corrections
- PASS: arrival_zero_room real SQL home, physical room, section, issue/evidence, original urgency and cleaner corrections
- PASS: bathrooms_no_choice real SQL home, physical room, section, issue/evidence, original urgency and cleaner corrections
- PASS: real SQL section attention exact; zero/no-choice physical rooms are not created
- PASS: real SQL native photo caption and exact original bytes metadata
- PASS: three real management cleaner_finding alerts contain no private cost/trade
- PASS: real SQL creates no new Home, physical room, or walkthrough; repair-task table remains absent in supplied sandbox
- PASS: bounded task submits three findings and spends three counted analyses
- PASS: all server count deltas: 3 requests, 3 issues incl native, 3 assessments/captures/alerts/evidence, 1 photo, 4 original staged files
- PASS: JOB1 requests and sections retained byte-for-byte in shared runtime

## Evidence integrity and isolation

http-evidence-audit.json records a file-only post-run audit, with no new HTTP or SQL actions. All preserved preflight hashes/sizes match. Other jobs’ requests, issues and sections are unchanged. Feature switch/limits are unchanged. Native issue notes and urgency were not overwritten by evidence attachment. No fixture controls were touched, so none required restoration. The script was not replayed; official smoke and V21 were not reset, restarted or rerun.

Canonical evidence: http-results.json, http-run.log, http-transcript.jsonl, http-sql-proof.jsonl, http-baseline-state.json, http-final-state.json and http-evidence-audit.json.

## Remaining genuine issues and boundaries

**Remaining genuine failures in this bounded HTTP scope: none.**

- Official unchanged 34-check smoke is not rerun. Archived 129 DB / 12 gateway suites are not claimed.
- No app, build, server, runtime, proxy, browser, Git, fixture reset, global switch or job-status mutation. Only authorized test evidence and resulting issue/section persistence are written.
- Photo-only calls send frames as an empty object. The contract defines a video capture-ID object map, but no video frames transport is exercised here; browser MP4 is outside this run.
- Lost Report Issue response is simulated caller ignorance after one observed successful RPC, not an actual server/network drop.
- Switch-off/unlinked Report Issue independence is source/previous official smoke coverage only; global switch is not toggled.
- Production auth/storage, real AI, deployed CORS and management repair-task creation remain separately authorized staged acceptance, not acceptance established by this HTTP run. The supplied sandbox has no public.rs_tasks table.
