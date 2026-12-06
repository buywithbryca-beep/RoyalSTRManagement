# Current V2.3 reconciliation for Claude — December 5, 2026

Claude's final section 10.3 and section 20 answers were received via Bryan. The newly attached 12-file archive is genuinely updated, SHA256 `484189837b5858a14eb8425c41777e6ca45c8ccc99e1c500f72068048edbc9cd`; it contains the section mapping, native Report Issue paths, draft recovery, attempt fencing and prepared 0090 section check. Its **unchanged official 34 smoke checks passed, zero failures**, once on a fresh isolated PostgreSQL 16 runtime. The previous wrong-archive blocker is resolved, not carried forward as a current missing input. Original V2.1 receipts/runtime and all historical findings below remain preserved.

## Section 20 answers accepted

**Wire/media:** Frames are an object map from each registered video capture UUID to 1–4 base64 JPEGs, at most 2,000,000 characters per image and 12,000,000 per call. `open_issues` returns `{issues}`; analyze returns `open_issues`. `guest_ready` is `yes|no|unsure`; MiB limits use 1,048,576-byte units and derive the file extension from content type. At least one photo/video is required. Notes or voice alone return `MEDIA_NOT_READY` without an attempt and go through Report Issue instead. This explicit latest rule supersedes the original notes-only Analyzer simulation requirement; it is no longer an unanswered backend discrepancy.

**Eligibility:** Active assigned cleaner, job not cancelled and status exactly `in_progress|corrections_required`. No checkout-empty condition or independent check-in predicate is added. Historical own receipts remain read-only after the job ends. Existing attendance functionality is not reset, replaced or claimed verified by Analyzer.

**Recovery:** Read status first after every lost response; it now returns draft section/room/label/note, current analysis and final. `receipt.media` is authoritative. An interrupted not-yet-registered upload keeps its path/capture for upload/add-media recovery; a previously registered local original confirmed missing from the server list is requeued under a new capture ID without changing request, job, account or original bytes. Every intentional analyze is a new attempt. Stalled attempts are numbered so an older result cannot overwrite a restarted one. Cleaner final corrections remain separate from the engine output and are not overwritten by stale local/server drafts.

**Report Issue:** New words-only reports use the existing `report_issue`; existing issues accept a photo plus caption through `register_photo`, not a note-only attachment action. The open-issue DTO and own-job/status/newest-first filters are now explicit. `report_issue` has no idempotency token: after an uncertain response, read recent own reports on that job with identical notes before any retry. This is a documented matching safeguard, not a guarantee that separate identical intentional reports are the same request. Ambiguous matches must remain visible rather than blindly replayed. The cross-clean section flaw is identified in Claude’s supplied existing definition and fixed in prepared 0090; the new sandbox applies that fix, but production does not until approval.

**Origin/release:** The contract lists the two existing TenOuttaTen production domains. A single exact test origin can be added to `CLEANER_ANALYZER_ORIGINS` after Bryan approves; no wildcard or frontend credential change is needed. Current work stays on the isolated sandbox. Production migration, mapping, shared management regression/deployment, real storage/AI and the approved switch-on test window remain the separate section 18 release process.

## Observed section-clear constraint

The supplied `ca_submit` coalesces a null or omitted final section with the analyzed section. It cannot clear that section on submit. The assembled review caught the UI's misleading Other choice and corrected it: Review prevents that clear, and submit defensively blocks any already-persisted unsupported correction. To remove the section, the cleaner uses the existing Capture → change location → successful same-request reanalysis path, if another attempt is available. That analysis join actually assigns null to its server draft section. Title, description, category, urgency, disagreement and correction note remain preserved. No backend change or new RPC was invented. This newly observed constraint does not reopen the five historical unanswered question groups.

## Observed evidence and current boundary

The supplied gateway and SQL are real local code. Auth, storage bytes and AI remain fixture stand-ins; no real cleaner/production management report, provider intelligence or deployed Supabase policy is claimed from these tests. Official 34 evidence is under `qa/analyzer-v23/`. The standalone 129 database and 12 gateway suites are Claude's reported results; they are not present in the archive and were not rerun here. Assembled acceptance is complete: 47 actual SDK/HTTP checks, 54 actual Chromium checks, 2 additional read-only SQL assertions, 575 complete offline tests, successful check/build and 7 production-bundle gate/independent-Practice checks. These distinct layers are not summed into one artificial total. Full results and preserved harness failures are in `qa/analyzer-v23/README.md`. Native production Report Issue/attendance/Analyzer writes remain disabled; no live migration, key request, new provider, DNS or publication is performed.

## Exact origin for the separately approved live-test window

The current configured Preview origin, confirmed from bound-project configuration, is:

```text
https://8328-iy0j8cmaxenomhbkqmdtr-51a94513.us5.manus.computer
```

This is an origin only, not a path or wildcard. It is supplied for Bryan/Claude to approve and add for the section 18 test window; no allowlist or feature switch has been changed here. Local acceptance is ready for that release preparation, not an assertion that live testing is already enabled. Before live requests, deploy the approved existing backend/mapping and prepared 0090 fix, replace the fixture wrapper with the existing OPS cleaner session and actual assigned-job transport, approve this exact origin/window, then verify deployed storage/auth/filtering and shared management regression. Analyzer eligibility must use the final status/assignment rule, not the separate attendance portal's checkout-filtered active display. No private provider or service-role key is requested.

All five historical question groups now have contract answers. Remaining release evidence is not called a missing API schema. This complete file is downloadable for Bryan to attach to Claude; earlier history is retained below for traceability.

---

# Historical V2.2 attachment finding — superseded by the correct V2.3 archive

> Archive only: the statements and requests below describe earlier attachments. They are superseded; do not request another replacement archive or reopen the answered questions.

The separate V2.2 Markdown is preserved unchanged as `TENOUTTATEN_ANALYZER_INTEGRATION_CONTRACT_V2_2.md`. Its section 19 resolves the two reported architecture gaps **in the contract**. The attached ZIP does not contain that implementation: all 11 files are byte-identical to V2.1 and its smoke remains 25 checks. Replacement was cancelled without restarting the running sandbox. Please send the actual V2.2 34-check package. `ANALYZER_V2_2_ATTACHMENT_BLOCKER.md` records exact hashes and missing symbols. No 34/34 or V2.2 runtime result is claimed.

## Section 19 resolves these findings

**Cleaning sections and physical rooms:** Keep native `job_sections` IDs and send `job_section_id` to analyze and final submit. Use context's verified section coverage, never guess/copy a checklist ID into `room_id`. One mapped room is chosen by the server; multiple mapped rooms allow an explicit in-section choice; zero/no choice uses the section title. The issue remains on that same job section and marks it needs_attention; the assessment/original captures use the resolved physical room. This preserves one Home/room model and existing RoyalSTR configuration rather than a competing database. The current V2.1 UI cannot prove these new rules until the matching backend arrives.

**Report Issue:** The supplied real-job path is the existing caller-session `report_issue(p_job_id,p_section_id,p_category,p_urgency,p_notes)` plus `job-photos` upload and `register_photo(p_job_id,p_section_id,null,p_issue_id,'damage',p_path,p_caption)`. Read own-job open/in-progress issues first. Add photos to an existing issue, including Analyzer issues; Analyzer can add an assessment to a Report Issue item. The previous request for an unspecified plain-note attachment RPC is superseded by this explicit photo-attachment design, not a reason to invent another action. Fictional Practice Mode remains device-only. Current TenOuttaTen native production writes are still disabled; naming these functions does not activate them or establish retry safety.

## Other original reconciliation questions

**Authentication:** Already answered: existing project `gshyqoxhlzlcscvpecah`, existing cleaner accounts, email/password and a persistent Supabase session. Section 2 confirms reuse. Personal sign-in links are not TenOuttaTen's current entry. No new auth, private AI key or service-role key is needed.

**Exact wire/media/corrections:** Sections 8–10 now define envelopes, MiB limits as implemented in supplied SQL, per-video frame map, caller upload paths, registered voice, `analysis_current`, media invalidation/refund, cleaner allowlist and separate `data.cleaner_report`. Failed requests create no assessment. The internal screen keeps exact local drafts/originals separate from durable receipts; status-first same-ID recovery and independent local Practice are implemented against the actual available V2.1 gateway. These are no longer missing-schema questions.

**Authorization/return:** Sections 5–6 define current assignment/active-cleaner/status, practice, verified Home and feature-switch enforcement, read-only historical receipts, pre/post-analysis checks and atomic submit. Internal navigation eliminates cross-origin token/return exchange; no external return URL is required. The original cleaning stores are not reset or completed by Analyzer. Actual deployed rules, management regression, real provider/storage/CORS and physical-phone acceptance remain release tests, not proof supplied by local fixtures.

## Still not covered or not yet evidenced

1. **Actual V2.2 test package is missing.** The uploaded ZIP is V2.1, so section-to-room validation, native Report Issue/issue photo calls and the 34 checks cannot be tested truthfully from it.
2. **Notes-only/voice-only workflow:** Actual V2.1 `ca_analysis_begin` requires at least one registered photo/video and returns `MEDIA_NOT_READY` for nonempty notes without visual media, without consuming an attempt. This also blocks voice-only analysis. Section 19 does not address the original photo/video/voice **or notes** workflow. Confirm the intended shared-engine rule or provide its correction in the matching package. The screen keeps input and shows the real error; local Practice notes-only remains supported.
3. **Native Report Issue retry/section validation:** Section 19 gives exact existing signatures but no request identity or accepted-but-lost-response recovery rule for `report_issue`/`register_photo`. Confirm their actual replay behavior and that a provided section belongs to the caller's job. The prior source-only finding is not claimed a deployed exploit; the missing V2.2 source must be inspected/tested before real writes. No second database or forced failed-AI workaround is proposed.
4. **Stalled analysis fencing:** Clarify how an older engine result is prevented from completing a newer attempt after the three-minute retry window. The available V2.1 finish checks state/media version, not an explicit attempt token. Concurrent/in-flight calls and normal lost-response recovery passed locally, but a genuinely stalled older attempt was not reproduced. Please identify the implemented rule in current V2.2 source.
5. **Check-in versus correction eligibility:** The contract authorizes `in_progress|corrections_required`; the native frontend previously also checked checkout null. Confirm that the status rule is authoritative for corrections even with a recorded earlier checkout, and whether recorded check-in is independently required. We will not manufacture an attendance requirement or infer authorization from a display label.

The original V2 reconciliation is retained below as historical context. This downloadable file is supplied for Bryan to attach to Claude; complete-file forwarding/acknowledgment is not claimed. Production Analyzer, migrations, deployments and native production mutations remain disabled.

---

> **December 5 V2.1 update:** The user now authorizes the existing preview to connect to Claude's attached isolated integration sandbox instead of simulated frontend responses. The V2.1 contract is authoritative for this milestone and is preserved unchanged as `TENOUTTATEN_ANALYZER_INTEGRATION_CONTRACT_V2_1.md` (SHA-256 `f2503dcb6b2e14ec046b36855d4aa26ff603bd67ecc5d40d1428ea605f6be2d2`). Its backend implementation is built/tested in isolation, not deployed or activated. The historical V2 statements below remain a record of the prior milestone, not current missing-schema claims. Production remains disabled. Actual supplied smoke passed 25/25; real HTTP gateway/SQL recovery, concurrent submit, corrected room/original engine separation and existing-issue attachment were observed. Browser results are recorded separately after completion.
>
> V2.1 resolves the wire envelopes/limits, capture extension, analysis-current/media invalidation/refund, frame map, cleaner fields, failed-request/no-assessment and separate `data.cleaner_report` semantics. The remaining coordination answers are unchanged: cleaning uses `job_sections`, Analyzer uses authoritative `context.rooms` from linked `rs_rooms`; current Report Issue is local device practice, not a native `report_issue` call. `ANALYZER_V2_1_CLAUDE_HANDOFF.md` asks for confirmation of the separation and the existing safe plain-note attachment action rather than creating another backend. A newly reproduced discrepancy is that migration 0087 requires photo/video, so notes-only and voice-only analysis return `MEDIA_NOT_READY` without consuming an attempt. These backend files were not modified. This document and the precise handoff are prepared, not externally delivered or acknowledged without a usable authorized Claude contact channel.

# TenOuttaTen Analyzer V2 reconciliation and Claude handoff

## Decision and implementation boundary

The shared API/shared engine architecture is accepted in principle. The user now authorizes a cleaner-facing Electric Cobalt screen and a **local simulated API**, not a live connection. No redirect to royalstr.ca, external return URL or token exchange service is needed. Keep the sixth production tile disabled until Claude's backend implementation, integration/security/regression tests and the user's separate approval.

The supplied authoritative V2 is preserved unchanged as `TENOUTTATEN_ANALYZER_INTEGRATION_CONTRACT_V2.md` (SHA-256 `c36464df5e52bca43d5181692ea62b7eb7e5307af6dfed97192279084cd3220a`). This reconciliation compares it against the original `KDABRA_ANALYZER_INTEGRATION_REQUIREMENTS.md`, not an unavailable separate V1. V2 describes backend work that is **not built**; its proposed tables, policies, feature switch and receipts are not claimed deployed.

This document is the coordination handoff for Claude. It has not been acknowledged by Claude and no external message or backend change is implied. The questions below must be resolved before live wiring; none prevents the approved local simulation.

## Answers to V2 section 14: actual current frontend

| Question | Confirmed current implementation | Consequence for V2 |
|---|---|---|
| Which project/accounts/authentication? | Existing OPS project `gshyqoxhlzlcscvpecah`; existing cleaner accounts. `OpsCleanerPortal.tsx` calls `auth.signInWithPassword`, validates `auth.getUser()` and the current active cleaner profile, starts session refresh and signs out this device only. `opsAuth.ts` persists the Supabase session and disables URL session detection. | Use V2's same-session alternative. Personal `make_link`/`link-login` entry is not implemented in TenOuttaTen. Future requests use the existing access token in Authorization and publishable key in apikey over HTTPS. Never request a private AI key or service-role key. |
| Where do cleaning rooms come from? | Live read-only cleaner entry loads `job_sections` for the assigned `job.id`; local practice uses `getPracticeRooms`. | V2's `context.rooms` from linked-home `rs_rooms` is a distinct Analyzer source. Preserve checklist section IDs; do not substitute them as `rs_rooms` IDs or guess mapping by names. The simulated Analyzer uses fictional linked-home room UUIDs and a typed-label option. |
| Does Report Issue call `report_issue` today? | No. `/clean/job/issues` uses `PracticeWorkflow` → `commitIssue` → `practiceTurnover`/local persistence. Local records state `managerNotified:false`. No current native write call exists. | Section 9.4 assumes a future Report Issue integration. Do not claim the local duplicate list is production synchronized or that Analyzer request idempotency fixes native `report_issue` retries. Define that integration before live connection. |

Evidence: `src/manager/opsAuth.ts:4–26`; `src/cleaner/OpsCleanerPortal.tsx:133–194,229–248,284–286`; `src/App.tsx` practice-service construction and `PracticeWorkflow` props; `src/components/PracticeWorkflow.tsx:254–317`; `src/services/practiceTurnover.ts:1385–1428`. These are source observations, not a newly performed live cleaner sign-in or API acceptance test.

## Coverage of the original requirements

| Original requirement | V2 coverage | Remaining decision/evidence |
|---|---|---|
| Reuse existing Analyzer and OPS authority; no competing engine | Sections 2–4: one shared diagnosis module and a narrow cleaner door | Claude must implement and prove unchanged admin behavior before deployment. |
| Authenticated cleaner, current assignment and authoritative property | Sections 4–5: management-verified property link and per-action eligibility | Clarify correction/check-in/checkout semantics and exact upload-policy predicates; verify all deployed paths. |
| Protect every read/upload/analyze/submit/retry | Sections 5, 8 and 10 include upload checks, pre/post analysis rechecks and transactional submission | Historical status/receipts intentionally use weaker read-only assignment eligibility; do not treat them as permission for new work. Clarify replay and stale attempt fencing. |
| Secure identity and minimum property context | Same Supabase session and locked home; section 7 cleaner allowlist | No cross-origin browser token handoff is needed. Enforce the allowlist on every response/error/issue field, not only analysis. |
| Private media, ownership and linkage | Section 8: private staging paths, caller uploads, local previews and registered files linked on submission | Define extension derivation, upload conflict retry, local original recovery and cleanup expiry. No cleaner storage readback is permitted by this proposal. |
| Durable receipts and safe retry | Section 10 gives request UUID, states, status recovery and transactional idempotent submit | Complete JSON schemas, altered-payload behavior and retry-versus-intentional-reanalysis semantics are still needed. Receipt lacks explicit home and editable-draft recovery context. |
| Assessment is not confirmed damage/approval | Section 7 filtering; section 10.3 original engine output separate from cleaner corrections; no tasks/costs | Define failed/no-analysis observation shape and media-change invalidation; preserve management approval boundary. |
| Return without losing cleaning work | Section 3.4 internal screen removes the redirect problem | Durable client drafts/blobs, unsaved/busy guards and refresh/account-switch/expiry acceptance remain frontend work and integration tests. No clock-out, checklist completion or job reset on return. |
| Completely isolated local Practice Mode | Section 6 server defense in depth and no production calls from TenOuttaTen practice | Local demo must not call even the production sample endpoint. Test accounts/seed jobs are not permission to upload real media. |
| Portable runtime independent of builder | Existing external Supabase/shared Analyzer and portable frontend | Document only agreed/implemented public configuration. No Manus backend, new provider, secret request or new environment variable is introduced by this simulator. |

The six-tile grid and production-disabled control remain unchanged. The separate demo entry does not satisfy or bypass the production eligibility gate.

## Questions for Claude before live connection

### 1. Supply the precise wire schema

Provide versioned request/response JSON or TypeScript for each action: response envelopes, limits keys/units, `frames` shape, `cleaner_guidance.guest_ready`, issue DTO, room-ID-versus-label precedence and correction/disagreement fields. Specify capture extension/key derivation because `add_media` has no extension/path field. Define text-only input and the shape saved when both engine attempts fail. State whether changing registered media/room/note invalidates prior analysis and what happens after two attempts.

The simulator preserves specified action/body/receipt/error names. Where V2 gives only prose, `src/analyzer/contract.ts` explicitly labels local assumptions: `{receipt}`, `{receipts}`, `{open_issues}` envelopes; numeric limits keys; `frames:[{capture_id,jpegs}]`; MiB byte thresholds; display string for `guest_ready`. These are not asserted final production wire definitions. The local client stores editable room/note/final/selection separately from the API receipt.

### 2. Resolve eligibility and matching storage guards

The present live read UI uses `in_progress|corrections_required` **and checkout null**. V2 section 5.2 permits corrections while section 13.2 says after clock-out writes are refused. Confirm whether reopening corrections restores eligibility despite prior checkout, and whether recorded check-in is independently required. Do not infer policy from a status label or silently adopt the frontend condition.

Show the Edge/transaction/storage predicates for active `role=cleaner`, current assignment, nonpractice, verified home, feature switch and owned writable request. Section 8.75 expressly lists fewer conditions than section 5.50; confirm `TO authenticated` and how all existing permissive policies interact. Registration-only limits do not cap abandoned staged bytes; specify the relevant size/body/staging bounds without creating another storage system.

### 3. Specify recovery, expiry and replay semantics

Explain repeated `analyze` versus the intentional second analysis, changed-payload conflicts, retry after an accepted-but-lost response, interrupted direct upload without cleaner SELECT/upsert, and fencing of a stalled analysis when an earlier engine result returns. Clarify atomic quotas and bounds on frame payloads/open requests.

V2's private no-readback media and cleanup periods require explicit local original preservation, refresh/reopen/account-switch ownership and expired-media UX. A receipt is not a recoverable editable draft or a copy of its bytes. Recovered files must never be attached to a different account/job or silently re-created after cleanup. The original sample assessment and cleaner corrections must stay distinct.

### 4. Define the future Report Issue duplicate action

Today's Report Issue is local only. Explain how a future no-Analyzer report attaches to an existing issue while `report_issue` remains unchanged; `submit` currently expects an analyzed/failed Analyzer request. Provide the safe open-issue DTO and native Report Issue retry/section-association contract. Existing source mapping identified a cross-job section check gap and no client idempotency token; these are source findings, not newly reproduced deployed exploits. Do not broaden this local milestone into native business writes.

### 5. Confirm approved live test origin and environment

V2 lists only the two public TenOuttaTen origins, while current development remains on the existing Manus development environment. Supply the exact approved origin and authorized test assignment/environment for later integration tests; no wildcard or live CORS change is made now. Confirm regressions, production-specific backup/rollback precautions, backend tests and user approval before enablement. Backups remain a future production gate, not a blocker to this isolated local screen.

## Local simulation semantics and limits

The demo uses fictional UUIDs and a local simulated server state to exercise eligible-job flows with `context.practice=false`; this is a test fixture, not a production practice request. It never initializes the OPS client, fetches the proposed endpoint, uploads to Supabase, invokes AI or writes real issues/notifications. A fixed sample assessment is labeled as sample; stored receipt IDs and notification counters are simulated. The local duplicate list includes fictional Analyzer and Report Issue examples, not existing real reports.

The demo retains original selected blobs on the device and editable drafts in its separate namespaced store. Storage refusal or unsaved originals must stay visible and block unsafe navigation. Browser storage eviction, a different device/profile, physical camera/microphone behavior, production no-readback recovery and actual remote authorization/cleanup are separate acceptance items. Ordinary local recovery is not a backup or an eviction-proof guarantee.

## Coordination status

Handoff prepared for Claude; acknowledgment and final schemas pending. Do not connect the simulator to live endpoints through an environment flag or fallback. Replace the local adapter only in a separately approved integration change after the questions and backend evidence are resolved. Production remains disabled.
