# TenOuttaTen Analyzer sandbox

A local stand in for RoyalSTR's Supabase so TenOuttaTen can build and test the cleaner Analyzer screen before anything is live. It runs the real cleaner-analyzer code and the real database rules (migration 0087) on a throwaway local Postgres. The AI gives a fixed answer. Nothing here reaches RoyalSTR's real project, real homes or real cleaners.

## Start

Needs PostgreSQL 16 server binaries (Ubuntu: `sudo apt install postgresql-16`) and Deno 2 (https://deno.com).

    bash tools/tenouttaten-sandbox/start.sh

It prints `TenOuttaTen Analyzer sandbox on http://localhost:54329`. Ctrl+C stops it and deletes all sandbox data; the next start is fresh.
If Postgres lives elsewhere: `PG_BIN=/path/to/postgres/bin bash start.sh`. If deno is not on PATH: `DENO=/path/to/deno bash start.sh`.

Check it: in a second terminal, `deno run -A tools/tenouttaten-sandbox/smoke.ts` must end with `34 smoke checks passed`.

## Point the app at it

- Supabase URL: `http://localhost:54329`
- Anon key: `sandbox-anon`
- Allowed web origins for the function: http://localhost:5173, http://localhost:3000, http://localhost:8080 (add more with `SANDBOX_ORIGINS=...` before start.sh)

Use the normal Supabase client: `auth.signInWithPassword`, `storage.from('rs-media').upload(...)`, `functions.invoke('cleaner-analyzer', { body })`. Standard uploads only (no resumable uploads in the sandbox).

## Accounts (password `sandbox-pass`)

| Email | Who |
|---|---|
| casey@sandbox.test | Cleaner with the jobs below |
| dana@sandbox.test | Another cleaner (for "not your job" tests) |
| practice@sandbox.test | Practice account (Practice Mode) |

## Jobs

| Job id | Cleaner | State | Use it to test |
|---|---|---|---|
| 30000000-5a4d-0000-0000-000000000001 | Casey | in_progress, linked home | The normal flow. Has an open Report Issue item (Bathroom fan is loud). |
| 30000000-5a4d-0000-0000-000000000002 | Casey | corrections_required | Analyzer allowed again |
| 30000000-5a4d-0000-0000-000000000003 | Casey | approved (finished) | JOB_NOT_ACTIVE; receipts still work |
| 30000000-5a4d-0000-0000-000000000004 | Practice | practice clean | Practice: sample answer, nothing saved |
| 30000000-5a4d-0000-0000-000000000005 | Casey | in_progress, home not linked | HOME_NOT_LINKED: send the cleaner to Report Issue |
| 30000000-5a4d-0000-0000-000000000006 | Dana | in_progress | NOT_YOUR_JOB when Casey tries it |

Rooms of the linked home: Kitchen 21000000-5a4d-0000-0000-000000000001, Bathroom ...0002, Primary bedroom ...0003, Ensuite ...0004.

Checklist sections on Casey's jobs 1 and 2 (ids 72000000-5a4d-000{job}-0000-00000000000{n}): 1 Arrival and initial condition (no room), 2 Kitchen (Kitchen), 3 Bathrooms (Bathroom and Ensuite), 4 Primary bedroom (Primary bedroom), 5 Final inspection (no room). Send the job_section_id to analyze and submit; add room_id only when the section covers two rooms.

## Report Issue

The sandbox also serves what Report Issue needs, run as the signed in cleaner with the real permissions: `rpc('report_issue', ...)`, `rpc('register_photo', ...)`, reads of `issues`, `job_sections` and `photos` (eq, neq and in filters, order, limit), and uploads to the `job-photos` bucket at `{job_id}/{file name}`. See contract section 19. The sandbox runs report_issue with the prepared section check (0090), as it will be after the final approval step.

## Play the manager's part (no sign in needed)

- `GET /sandbox/jobs`: the jobs and their state
- `GET /sandbox/state`: what management would see (requests, issues, issue photos, checklist sections, assessments, captures, alerts, staged files)
- `POST /sandbox/job` with `{"job_id": "...", "status": "awaiting_qc"}`: end the clean mid flow (or back to `in_progress`)
- `POST /sandbox/switch` with `{"on": false}`: the feature switch off (ANALYZER_OFF)
- `POST /sandbox/cleanup`: age every staged file and run the daily cleanup

## Trigger cases from the app

Type in the analyze note: `#ai-down` (engine unavailable: AI_UNAVAILABLE, failed after two) or `#slow` (the analysis takes 20 seconds: test IN_PROGRESS on a second tap and recovery with status after a dropped connection).

## Not covered by the sandbox

Real AI answers, Gemini video and voice notes, resumable uploads, the real sign in link flow, and RoyalSTR's management screens. Those are checked in the staged test on the real project after Bryan's approval.
