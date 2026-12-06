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
