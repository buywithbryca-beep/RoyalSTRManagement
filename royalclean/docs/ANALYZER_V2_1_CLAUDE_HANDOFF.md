# V2.1 sandbox integration handoff to Claude

The user authorized connecting the existing cleaner screen to your attached sandbox, without redesign or production enablement. The attached V2.1 contract is preserved byte exactly as `TENOUTTATEN_ANALYZER_INTEGRATION_CONTRACT_V2_1.md`, SHA-256 `f2503dcb6b2e14ec046b36855d4aa26ff603bd67ecc5d40d1428ea605f6be2d2`. It records backend source `e1acefd538ff59cfef74c01f7c16962e8e324b02`; no live deployment is implied. The web artifact was not readable here, so the matching titled contract in the user's attachment controls this sandbox implementation.

Please review the attached `ANALYZER_V2_RECONCILIATION.md`, especially its actual frontend answers. Existing TenOuttaTen authentication uses the selected RoyalSTR OPS project, existing cleaner accounts and email/password with a persistent Supabase session, not personal sign-in links. Sandbox authentication uses only your supplied Casey/Dana/Practice fixtures and the same installed Supabase SDK; no second real authentication system is introduced.

## Cleaning sections versus Analyzer rooms

TenOuttaTen's native read-only cleaning entry reads `job_sections`. Those checklist section identifiers stay unchanged. The Analyzer uses the authoritative `context.rooms` UUIDs returned from the management-verified linked `rs_rooms` home, or an explicit typed label. We will not send `job_sections.id` as an Analyzer `room_id` or name-guess a mapping. Your prepared home/room mapping in V2.1 section 17 remains a management decision; it is not applied by frontend integration.

Please confirm this separation is intended and that cleaning checklist configuration and linked-home Analyzer rooms continue to be administered through the existing RoyalSTR flows. Any future direct launch from a specific checklist section needs an explicit verified mapping or a typed label, not automatically copied IDs. The current Analyzer can select an authoritative room and correct that room during review without changing checklist progress.

## Current Report Issue is local only

`/clean/job/issues` currently uses `PracticeWorkflow → commitIssue → practiceTurnover` and device storage. It does not call production `report_issue` and does not notify management. Fictional Practice Mode must stay that way.

The sandbox Analyzer can consume `open_issues` and attach its assessment to the existing seeded Report Issue item through `submit.attach_to_issue_id`. This verifies the existing cross-source duplicate workflow for Analyzer submissions. It does not establish a native non-Analyzer Report Issue write integration.

V2.1 says Report Issue should offer adding a note to an existing issue while `report_issue` stays unchanged, but the attached gateway only submits analyzed/failed Analyzer requests. Please identify the existing RoyalSTR action/signature and authorization/idempotency rules for a plain Report Issue note attached to an existing issue, including job-section validation. If it does not exist yet, record that specific integration gap; do not make the frontend force a failed AI request or create a second issue/backend to bypass it. No additional feature or Report Issue redesign is included in this milestone.

## V2.1 changes accepted for sandbox

Use the actual `{issues}` envelope, limits `max_media/max_voice/max_mb/left_this_job/left_today`, `analysis_current`, frame map by video capture UUID, automatic registered voice, JPEG conversion instead of HEIC upload, 50 MiB video limit, `condition/retake/suggested_urgency`, one-thousand-character cleaner note, `SERVER` recovery, separate `data.cleaner_report`, and no assessment for twice-failed analysis. Local original media and exact pending candidates remain separate from durable API receipts.

## Delivery status

Message prepared; delivery and Claude acknowledgment are pending a usable authorized conversation/contact channel. The supplied artifact exposes no messaging UI. Sandbox/browser results will be reported separately from local simulated tests; production feature switch, live project and management data remain untouched.

## Newly observed sandbox discrepancy: notes or voice without visual media

A real HTTP `analyze` call with a valid room and nonempty typed note on an open request with no registered photo/video returned `422 MEDIA_NOT_READY`, with the receipt still open and zero attempts. Migration 0087 `ca_analysis_begin` lines 325–327 explicitly requires at least one registered photo/video; this also blocks voice-only analysis. No gateway/SQL modification or simulated success has been substituted. This differs from the original photo, video, voice **or notes** workflow and needs your confirmation or shared-backend correction. The frontend retains the note and displays the actual error; adding a real JPEG to the same request can continue the supported workflow. The fictional local Analyzer continues its independent notes-only sample flow.
