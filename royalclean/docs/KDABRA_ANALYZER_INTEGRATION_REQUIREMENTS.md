# KDABRA Analyzer — Integration Requirements for Claude Code

> **December 5 V2 precedence:** The user now approves the shared API architecture in principle and requests a cleaner-facing internal Analyzer screen using a local simulated API. `TENOUTTATEN_ANALYZER_INTEGRATION_CONTRACT_V2.md` preserves Claude's supplied authoritative V2 unchanged. No redirect to royalstr.ca, external return URL or token-exchange service is needed. The earlier launch/cross-origin language below is retained as historical requirements; its security, privacy, recovery and practice-isolation outcomes still apply to protected API operations and internal navigation. `ANALYZER_V2_RECONCILIATION.md` records actual current authentication/room/Report Issue behavior, coverage and unresolved details for Claude. Production tile/API access remains disabled until Claude's backend implementation, integration testing and separate user approval. Local simulation is not deployed backend enforcement; no private AI key or Supabase service-role key is requested.

## Current scope and delivery boundary

RoyalClean needs a sixth application tile inside the active cleaning workflow, not a separate top-level application. Preserve the existing TenOuttaTen Electric Cobalt styling, Phosphor icons and existing fonts. The exact two-column, row-major order is **Rooms | Inventory; Report Issue | Purchases; Before You Leave | KDABRA Analyzer**. Use the exact Analyzer subtitle **“Scan & assess concerns.”**

UI preparation is delivered separately by the frontend task. The Analyzer tile must remain disabled, with no launch URL, endpoint call, upload or analysis enabled now. This document is a requirements handoff, not evidence of working integration or backend enforcement. No AI/backend implementation, migrations, providers or environment configuration are added by this task.

RoyalSTR already has the Analyzer built by Claude Code at `royalstr.ca`. That domain is not an approved Analyzer route or API contract. Claude must supply the exact existing route and contract; do not guess a path, payload, provider or storage schema, or expose an unrestricted endpoint as a temporary shortcut. Reuse that Analyzer and the existing OPS backend rather than building replacements.

## Existing authority and server enforcement

`BACKEND_CONTRACT.md`, especially its December 5 actual OPS mapping, establishes the existing RoyalSTR OPS Supabase authority. `src/cleaner/OpsCleanerPortal.tsx` currently verifies the existing authenticated user, reads their active cleaner profile and assigned job/property, and presents a read-only OPS boundary. Its presentation currently treats `in_progress` and `corrections_required` jobs without checkout as active. That frontend condition is not an agreed Analyzer eligibility rule or proof of server authorization; Claude must define the authoritative active-job rule, including correction-state eligibility.

The trusted server must derive the actor from the verified existing OPS session and resolve the current assignment and property associations from authoritative OPS records. Client-supplied job/property identifiers may identify a requested resource but cannot grant access or establish ownership. Do not trust local clocks, cached roles, user-editable metadata or a visible/hidden tile as authorization.

Enforce an active, authorized cleaner/job/property relationship on **launch, every protected read, upload, analysis and submission**, including retries and resumed sessions. Recheck at the protected operation rather than relying on a previous launch check. Expired authorization, reassignment, closed/cancelled jobs and other ineligible states must fail closed without exposing another assignment's data or accepting new work. The user must receive an actionable error while legitimate drafts remain recoverable under the agreed ownership rules.

## Authentication and launch contract

Claude must identify the existing supported authentication handoff rather than assume shared cookies, shared browser storage, token forwarding or a new exchange protocol. Any approved exchange must explicitly agree the allowed origins, intended audience, expiry, replay prevention, CSRF protection, session verification/renewal/logout and account-switch behavior. Launch and return validation belong on the trusted boundary, not only in frontend navigation checks.

Require HTTPS and a secure browser context before any future production launch or sensitive media capture/transfer. If the browser is not a secure context, fail closed and retain the current work with an actionable message. Backend authentication and active-job authorization remain mandatory independently of the browser secure-context check; HTTPS alone is not authorization.

Never place service keys, bearer/session tokens or personally identifiable information in query strings, URL fragments, `postMessage` payloads or logs. Do not expose a service-role key to the browser or substitute one for caller authorization. If cross-origin messaging is approved, define exact origin/source validation and the minimal non-sensitive message contract; messaging itself must not establish identity or authorize a write. Any exchange design must satisfy the agreed security constraints before enablement.

## Data, media and report outcomes

Pass only the property/job context and media genuinely needed for the assessment. Do not pass guest details, access codes, unrelated property records or a full property profile by default. Reuse existing private-media permissions and authorized job/property associations. Claude must identify the actual permitted storage/read/upload mechanisms, file limits, retention/deletion behavior and report linkage; no public bucket, broad signed access or duplicate media/report system is assumed.

Keep local drafts, queued uploads, accepted media, pending analysis and confirmed report submission visibly distinct. A production success claim requires an authoritative durable receipt identifying the accepted result and its authorized job/property/report linkage through the agreed contract, not a local thumbnail, navigation return, HTTP initiation or optimistic status. Claude must define idempotent retry and duplicate suppression for uploads, analyses and report submission, including timeout-after-acceptance recovery and partial failures. Never silently discard pending media or create duplicate reports on retry.

Label Analyzer output as an **assessment**, not automatically confirmed damage, assigned blame, management approval or an approved claim. Claude must define how a cleaner reviews or corrects the assessment and explicitly submits any resulting issue report into the existing RoyalSTR reporting workflow. An assessment alone must not mark rooms done, approve a report or complete the cleaning job.

## Return, recovery and practice isolation

Use an approved, allowlisted return to the current authorized cleaning workflow, not an arbitrary client-provided redirect. Success, cancel, back navigation, timeout, expired authentication and failed analysis must preserve the cleaner's verified checklist state, photos, notes, incomplete forms and pending media. Do not auto clock out, reset the job, mark it complete or clear drafts on launch/return. Revalidate authorization before restoring protected server data or accepting further work; do not silently attach recovered drafts to a different job or account.

Agree how state survives same-tab navigation, a new tab/window, refresh and cross-origin return. A cross-origin Analyzer cannot assume access to RoyalClean's `localStorage`, session storage or in-memory state. State-preservation requirements are not a claim that durable production recovery is already implemented.

Practice must never call production Analyzer, OPS writes or production media/report storage. A production-hosted OPS test account or seeded record is not automatically an isolated practice environment. Keep practice explicitly separate; never silently switch to live mode or synchronize fictional practice work into production.

## Exact decisions required from Claude before enablement

- Supply the real existing Analyzer launch route and protected action contract, approved origins and authentication handoff, including audience, expiry, replay/CSRF controls and session/account-switch behavior. Identify any approved future configuration; document it in `.env.example` and `DEPLOYMENT` only when that configuration is agreed and implemented.
- Define authoritative active-job eligibility, including check-in requirements, correction states, expiry, reassignment and checkout/closure behavior, and identify where every launch/read/upload/analyze/submit authorization check is enforced.
- Supply the actual request/result schema, validation and version expectations, durable receipt semantics, retry/idempotency behavior, and structured authorization, cancellation, connectivity and partial-failure outcomes. No proposed names in this document are API/schema definitions.
- Specify private storage permissions and media ownership/linkage, the minimum necessary property data, assessment review/submission behavior and integration with the existing issue-report record and management visibility.
- Specify the allowlisted return and cancel/error contract, state preservation/reconciliation and pending-media recovery across navigation/origins without trusting returned identity or completion claims.
- Provide a real authorized OPS test assignment and approved test environment for integration validation, identifying the account/job/property through a secure channel. Keep this distinct from local fictional practice; do not invent production identifiers or treat test flags as permission to bypass checks.

## Acceptance criteria

The UI has exactly the requested six-tile order, title/subtitle and existing brand treatment. Until an approved contract and backend enforcement exist, Analyzer stays disabled and performs no launch, network request, media operation or configuration-based fallback. This UI must not imply production integration is delivered.

Once separately approved and implemented, integration tests must demonstrate authorized launch and correct job/property/report linkage; rejection of tampered identifiers, expired sessions, cross-account access, replay and disallowed origins/returns; and denial when a job is reassigned or closed after launch, including during upload, analysis, submission and retry. Confirm actual receipts and duplicate-safe recovery after timeout or partial failure. Confirm that an assessment remains unconfirmed until the agreed review/submission step.

Test successful return, cancel, failure, refresh and cross-origin navigation with checklist state, photos, notes, incomplete forms and pending uploads present. No path may auto clock out/reset or lose work. Practice tests must demonstrate zero production Analyzer/media/report calls and no silent mode switch or synchronization. Record remaining gaps explicitly rather than enabling against assumptions.

## Portability boundary

Critical authentication, authorization, job/property data, media, reports and Analyzer processing must not depend on the Manus builder account remaining active. Existing OPS and the existing RoyalSTR Analyzer remain external runtime dependencies with their own availability and access requirements. A builder-account suspension must not be mistaken for loss of those external systems, and exported frontend code alone does not replace them. Keep approved integration configuration and deployment instructions portable in the project; do not move critical backend services into Manus or add unrelated infrastructure scope.
