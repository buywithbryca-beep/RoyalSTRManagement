# RoyalClean — Development Status

**Checkpoint:** C1 — Design and navigation only  
**Documentation snapshot:** 2026-12-04  
**Project:** Standalone `/home/ubuntu/royalclean`

## Authorization and source of truth

The latest user instruction authorizes an independent RoyalClean C1 preview. No existing CasaConnect application, landing page, or route may be edited. The full supplied specification is preserved verbatim after a separate precedence note in `CLEANER_APP_SPEC.md`. Its original infrastructure/route directions do not override the latest independent-build authorization.

C1 approval is permission to build the design preview, **not acceptance of a completed implementation** and not approval for C2–C5.

## Documentation work completed in this task

- Read the full authoritative source at `/home/ubuntu/upload/pasted_content.txt`.
- Created `CLEANER_APP_SPEC.md` with a separate latest-authorization note and the unmodified source body.
- Created `DESIGN_RULES.md` for the exact palette, Phosphor duotone icons, mobile C1 screens, illustrative fictional data, and non-operational navigation.
- Created `BACKEND_CONTRACT.md` as an explicitly unapproved conceptual inventory of all eventual actions and their security/confirmation requirements, without inventing actual schemas or interfaces.
- Created this status document and `CHANGELOG.md`.

This documentation task writes only those five root-level Markdown files. It does not implement application code or change dependencies, configuration, databases, deployments, or existing CasaConnect assets.

## C1 implementation and review status

| Item | Status at this documentation snapshot |
| --- | --- |
| Independent mobile Today design | Pending main-agent implementation and review; not verified here |
| Friendly greeting, live display clock, fictional photo, time card | Approved C1 scope; implementation not verified here |
| Clock In design button | Approved only as non-operational preview; implementation not verified here |
| Active-job design preview and five icon tiles | Approved only as design/navigation; implementation not verified here |
| Today / Jobs / Earnings / Profile navigation | Approved C1 scope; implementation not verified here |
| Local fictional records and clearly illustrative imagery | Required boundary; implementation/assets not audited here |
| Exact palette and Phosphor duotone consistency | Required; visual conformance not yet verified here |
| Working-design preview | Pending main agent |
| C1 screenshots for user approval | Pending main agent; none produced or verified by this task |
| User acceptance of implemented screens | Pending presentation and explicit approval |

The main agent has already inspected the PremiumStays visual reference. This documentation task did not browse it and does not claim an independent visual review.

## Verification record

No application build, runtime smoke test, navigation test, responsive screenshot review, accessibility audit, workflow test, real-phone test, upload test, offline test, or production test has been performed by this documentation task. No result should be inferred from the presence of these files.

Documentation verification is limited to confirming that the source specification body was copied unchanged and that the five requested documents were created. This is not an application test result. The main agent should update this status only with checks actually performed and associated evidence.

No Git command, commit, push, GitHub synchronization, or remote SHA verification was performed by this task. No production deployment or remote integration was performed. Do not mark any of these complete without actual verification and applicable authorization.

## Deferred checkpoints

| Checkpoint | Status and boundary |
| --- | --- |
| C2 — Interactive cleaning workflow | Deferred / not authorized now. No actual clock-in/out, room completion, checklist/note save, inventory updates, issue reports, purchases, final review, or job submission. |
| C3 — Media, offline, and PWA | Deferred / not authorized now. No camera/library operations, media management/upload flows, durable offline recovery, service worker, install manifest, or home-screen installation work. |
| C4 — Full acceptance testing | Deferred. Full workflow tests at 375px, 390px, and 430px; media failure/interruption/reopen tests; and supported real-phone checks are not complete. Basic C1 design review is not C4 completion. |
| C5 — Production integration | Blocked pending explicit approval of the existing RoyalSTR backend contract. No auth/provider/database/notification/synchronization work authorized. |

## Production boundary

Practice Mode must use fictional local data and clearly illustrative locally bundled stock imagery. It must make no backend/provider or remote calls, contain no live credentials, and never access live cleaning records. Do not create a competing database, change Supabase/RoyalSTR, build Hospitable synchronization, or call Twilio. Production authentication, access restrictions, retention/audit policy, and notification acknowledgements remain requirements to approve, not implemented capabilities.

## Next permitted work

The main agent may complete only the approved standalone C1 design and navigation, verify it honestly, capture screenshots, and present the working preview for approval. Clock In and active-job treatments must remain unmistakable design previews. Do not expand into later checkpoints based on a successful visual preview or the existence of the conceptual contract.

## Material open concerns

1. The original `/clean/` hosting/PWA directions must be reconciled with the independently authorized deployment before future integration; they do not authorize edits to CasaConnect now.
2. C1 implementation, imagery provenance/labeling, screenshot evidence, and visual conformance remain unverified by this documentation task.
3. Existing backend schemas, APIs, permission rules, notification semantics, retention periods, and production deployment mapping have not been supplied or approved. They must not be invented.
4. Original milestone GitHub instructions are not proof of synchronization and do not authorize Git actions in this documentation task.
