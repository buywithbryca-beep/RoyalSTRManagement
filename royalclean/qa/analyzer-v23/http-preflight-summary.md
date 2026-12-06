# V2.3 bounded SDK/HTTP acceptance

Outcome: BLOCKED_OR_FAIL. Checks: 3 passed; 1 failed.
Started: 2026-12-06T04:37:04.128Z; finished: 2026-12-06T04:37:04.464Z.

Actual installed Supabase SDK over HTTP to the supplied V2.3 gateway and local real Postgres rules. Sandbox auth, storage transport and AI provider are supplied stand-ins; not production Supabase storage/auth or real AI acceptance.

## Usage
{
  "distinct_requests": 0,
  "unique_submissions": 0,
  "submit_http_calls": 0,
  "analyze_http_calls": 0,
  "native_report_success_rpc_calls": 0
}

## Server counts
Baseline: {"requests":2,"issues":3,"assessments":1,"captures":3,"notifications":2,"issue_photos":1,"issue_evidence":1,"staged_files":4}
Final: {"requests":2,"issues":3,"assessments":1,"captures":3,"notifications":2,"issue_photos":1,"issue_evidence":1,"staged_files":4}
Delta: {"requests":0,"issues":0,"assessments":0,"captures":0,"notifications":0,"issue_photos":0,"issue_evidence":0,"staged_files":0}

## Preserved IDs
```json
{
  "cleaner_id": "cccccccc-5a4d-0000-0000-000000000001"
}
```

## Checks
- PASS: actual register_photo signature before named RPC
- PASS: real SDK corrections_required context exact wire and locked home
- FAIL: sections resolved by title: zero, one and multiple physical rooms — Cannot read properties of undefined (reading 'rooms')
- PASS: JOB1 requests and sections retained byte-for-byte in shared runtime

## Caveats
- Official unchanged 34-check smoke is not rerun. Archived 129 DB / 12 gateway suites are not claimed.
- No app, build, server, runtime, proxy, browser, Git, fixture, global switch or job status mutation.
- No videos here: frames wire map is checked from authoritative source only; actual browser MP4 is outside this run.
- Lost Report Issue response is simulated caller ignorance after one observed successful RPC, not an actual server/network drop.
- Switch-off/unlinked Report Issue independence is source/previous official smoke coverage only; global switch is not toggled.

## Blocker
Prerequisite failed: sections resolved by title: zero, one and multiple physical rooms
Do not rerun this script, reset the runtime, or create replacement request IDs. Inspect the last preserved HTTP action and http-final-state.json; call status on each recorded same request_id first. Continue only that ID from its durable state, within the remaining daily/per-job limits. Coordinate any shared-state/global change with the parent.

## Precise preflight diagnosis

This is an owned harness title-assumption error, not an observed backend restriction. The actual zero-room section is **Arrival and initial condition**, ID `72000000-5a4d-0002-0000-000000000001`. Kitchen and Bathrooms are present with the expected one and two rooms. No requests, media uploads, Report Issue calls, Analyzer calls, or submissions were created. All database count deltas are zero.

Do not rerun the entire suite or reset the runtime. The run stopped in preflight with zero request IDs and zero writes. Parent can authorize a continuation from the preserved context after correcting the owned harness literal Arrival to the observed exact title Arrival and initial condition and changing every expected Arrival label to that observed title. Retain the original failed preflight receipt, timestamp, baseline and log. Proceed from section discovery, not by repeating committed tests. If continuing later, coordinate shared counters and refresh only read-only current context/state first. No backend/runtime/fixture change is needed.
