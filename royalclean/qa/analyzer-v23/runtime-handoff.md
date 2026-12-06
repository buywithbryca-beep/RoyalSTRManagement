# V23 isolated runtime handoff

Validated December 6, 2026, 04:30 UTC. **Ready local Supabase base URL: `http://localhost:54330`.** Anon key: `sandbox-anon`. The supplied V23 source is running unchanged, and the unchanged official smoke completed **once on a verified fresh database: 34 passed, 0 failed, exit 0**. The runtime and its now-populated database are deliberately left running for parent SDK/UI integration. **Do not rerun the official smoke on this database.**

## Runtime identity and isolation

| Item | V23 value |
|---|---|
| Package root | `/home/ubuntu/analyzer-v23-package/tenouttaten-sandbox` |
| Wrapper PID / PGID | `112986` / `112986` |
| Deno PID / PGID | `113039` / `112986` |
| Postgres PID / PGID | `113019` / `113019` |
| Postgres socket | `/tmp/tmp.Xh8bBAWjGx` |
| Postgres data | `/tmp/tmp.8eee78oceJ/data` |
| Postgres log | `/tmp/tmp.8eee78oceJ/log` |
| HTTP listener | `127.0.0.1:54330` |
| Internal gateway Supabase URL / SELF | `http://localhost:54330` |
| Deno | `2.9.6` |
| Postgres / psql | `16.15` |
| Cached official Supabase JS / pg versions | `2.120.0` / `8.23.1` |

Native `SANDBOX_PORT` support is in supplied `sandbox.ts` lines 16–18; `start.sh` preserves inherited environment. `SANDBOX_URL` is native in supplied `smoke.ts` line 4. The only runtime wrapper is the environment-only `launch-v23-runtime.sh` outside the package. It executes supplied `start.sh`; it does not replace any backend behavior. Deno and its dependency cache were reused without installation.

`SANDBOX_ORIGINS` contains `http://localhost:5173`, **`http://localhost:3000`**, `http://localhost:8080`, and exactly **`https://8328-iy0j8cmaxenomhbkqmdtr-51a94513.us5.manus.computer`**. Actual gateway preflight and authenticated response headers were validated for the required two origins. An unrelated origin was not allowed by the gateway. Auth/storage transport routes retain the supplied sandbox's permissive CORS; that is not a production CORS claim.

The original V21 runtime was never stopped, restarted, reset, or mutated by this task. Its original wrapper `105996`, Deno `106042`, Postgres `106028`, socket `/tmp/tmp.iCDUBanftq`, data `/tmp/tmp.Iz2OgTOCN4/data`, and healthy `http://localhost:54329` remained present at final verification. The parent browser job was not controlled. System PostgreSQL `16/main` remains **down**. Both throwaway Postgres instances use Unix sockets and no TCP database listener.

## Actual receipts and state

The official command and timestamps are in `smoke-command.txt`, `smoke-started-once.txt`, and `smoke-finished-at.txt`. Full, untruncated output is `smoke-full.log`; parsed results are `smoke-result.json`. Source smoke SHA256: `c00b703bb38da53c7ea3be92b0c1a9535b5f7ec6b5ff68c4795ba7edc30ca71c`.

The retained manager state has **2 submitted requests, 3 issues, 1 assessment, 3 captures, 2 alerts, 1 issue photo, 1 issue-evidence link, 4 staged files, 10 checklist sections, and 0 walkthroughs**. Job `30000000-5a4d-0000-0000-000000000001` is back to `in_progress` after the official smoke ended and reopened it. Job 2 remains `corrections_required`. No fixture was reset after smoke.

Submitted request IDs:

- `e1314996-cbfc-47ec-b2ff-c46dccc33ec6`: successful Analyzer assessment and new issue.
- `910df4aa-fd39-44b0-afb6-10934761fc81`: both AI attempts failed; cleaner description submitted against the seeded Report Issue item with no new assessment.

`gateway-receipts.json` saves actual authenticated `context`, `open_issues`, `receipts`, and both `status` responses, including durable `draft` fields and final receipts. `sql-evidence.jsonl` records actual local SQL counts, request/capture/assessment/issue records, storage policies, DB listener settings, and installed V23 function definitions. Original engine management fields remain in the database alongside separate cleaner corrections, not in the cleaner-safe analysis DTO.

A **separately labeled supplemental negative probe**, not added to the official 34 count, called native `report_issue` with a section from another clean. Installed prepared 0090 rejected it with `Section does not belong to this job.` and the complete manager-visible state stayed unchanged. Its receipt is `supplemental-0090-negative-probe.json`. Installed SQL definitions confirm the V23 `draft` status object and `p_attempt` finish/failure signatures; these are not a full concurrency-suite claim.

## Package provenance and boundaries

Archive `/home/ubuntu/upload/tenouttaten-sandbox(2).zip` SHA256 is **`484189837b5858a14eb8425c41777e6ca45c8ccc99e1c500f72068048edbc9cd`**. All **12** extracted files matched archive bytes and retain identical before/after SHA256 hashes. See `archive-extraction-validation.json`, `package-hashes-before.sha256`, `package-hashes-after.sha256`, and `package-integrity-check.txt`.

Authoritative uploaded V23 contract `/home/ubuntu/upload/TenOuttaTenAnalyzerintegrationcontract(4).md`, including section 20, was read. Its SHA256 is `179c3f54b432f11b89b11c60362557cb16541317f69eb085d6cf4e5a1de6499c`.

This validates the **actual supplied gateway, shared Analyzer code, SQL migration 0087, prepared 0090, and official SDK smoke against fictional private local fixtures**. Sign-in tokens/auth service, storage byte service, and AI responses are supplied sandbox stand-ins. No production project, real AI, production auth, production storage, deployment, migration, feature switch, Git/MCP/browser, or app source was touched. The archive lacks the standalone 129-database-check and 12-gateway-test suites; **neither was run or claimed**.

## Connectivity limitation

The ready endpoint is the same-sandbox **local** URL above. A direct test of `https://54330-iy0j8cmaxenomhbkqmdtr-51a94513.us5.manus.computer/health` returned **HTTP 502 `SESSION_CONNECT_FAILED`**. The unchanged supplied source binds `127.0.0.1`, while the external forwarding proxy connects to the sandbox network address. Full headers/body are saved as `forwarded-health.headers.txt` and `forwarded-health.body.txt`. No bind change, public proxy, fresh HTML, or app integration was made; a parent-owned same-sandbox SDK/server proxy may target `http://localhost:54330` separately. Do not present the forwarded URL as ready.

## Lifecycle ownership

V23 is left active under a detached process group, not a finite smoke job. It remains subject to sandbox hibernation/lifetime limits; this is not an always-on production deployment. Keep it running and preserve receipts during UI integration. No shutdown was executed.

Only after explicit authorization to retire **this V23** runtime, `kill -TERM -- -112986` targets its wrapper and Deno process group; supplied `start.sh` has an EXIT trap to stop and remove its own throwaway Postgres data/socket. If cleanup must be inspected, use only V23 identifiers above. Never use broad `pkill`, system-cluster start/stop, or the old V21 process group/data paths. Any later fresh validation must start a new throwaway DB; never rerun smoke on this retained populated DB.
