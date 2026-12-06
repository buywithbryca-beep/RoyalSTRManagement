> **Resolved by the December 5 V2.3 archive:** The newly supplied 12-file package is genuinely updated and passed unchanged 34 smoke checks. This document preserves only the earlier byte-identical V2.2 attachment finding; it is not a current missing-input blocker. See the current complete reconciliation.

# V2.2 sandbox attachment mismatch

The separate Markdown attached on December 5 correctly identifies V2.2, backend source `4ebf13941f7351609f3ac9e1e355832313c1cd6d`, and section 19's `job_section_id`, verified section/room mapping and native Report Issue/photo calls. It is preserved unchanged as `TENOUTTATEN_ANALYZER_INTEGRATION_CONTRACT_V2_2.md`, SHA-256 `89e7f8d04b315d52a8509eb05fbac54ae420b0a7b8501d652b12c13c2fab09e0`.

However, the attached `tenouttaten-sandbox(1).zip` SHA-256 `dcf4373d11aace5ddf7ebf5fa91d604770eddafe1dc71d9a157e96f8eee54484` contains **11 files byte-identical to the earlier V2.1 package**. Its bundled contract still says V2.1; README still requires 25 smoke checks; `smoke.ts` is the original 25-check script; migration 0087 has no `cleaning_section_rooms`, `rs_map_section_room` or `job_section_id`; gateway has no section input handling. The purported replacement does not contain section 19's Report Issue/`register_photo` routes or checklist fixtures.

The replacement was cancelled before stopping/restarting the current V2.1 service or rerunning its smoke. The V2.1 25/25 evidence and existing receipts remain preserved. **No 34-check V2.2 result is claimed.** Please provide the actual V2.2 ZIP containing the updated gateway, migration/seed, native RPC/read/storage routes and unchanged 34-check smoke. We will not fabricate the missing backend or patch your supplied authoritative files into an invented implementation.

Full per-file comparison is retained in `qa/analyzer-v21/replacement-archive-mismatch.json`. `ANALYZER_V2_RECONCILIATION.md` is downloadable for sharing with Claude and preserves the original findings plus current answers. Production Analyzer and native production mutations remain disabled.
