# Isolated full-source synchronization

## Prefer scoped CLI

Use the enabled GitHub connector entry point required by its skill. Do not reset global auth or switch a managed canonical repository merely to make an isolated backup. A read permission response is not proof write transport will work. On write 403, report the actual restriction and use the owner's normal logged-in GitHub forms if authorized/available.

Pin the destination branch, application subfolder, protected main SHA and unrelated branch-tree baseline before writes. Generate a complete manifest, not only a changed-file list. Sync changed files to an already exact folder to avoid redundant uploads, then compare the entire resulting folder.

The bundled `source_manifest.py` reads tracked and unignored source files using Git, rejects unsafe links/paths and common secret/generated artifacts, and computes Git blob SHA-1s. It does not detect every embedded secret: inspect diffs/source separately. Its output is verification data, not a transfer archive.

The bundled `verify_remote_tree.py` consumes GitHub recursive-tree JSON fetched through the authorized connector. Reject truncated results. Compare every application blob and the exact file set, and all unrelated tree entries to a pinned baseline. Verify protected-main SHA separately with an authenticated ref read. Save full SHA/counts only after successful comparison.

## Native upload fallback

Use ordinary GitHub upload/commit forms with the existing signed-in session. Never extract cookies/tokens or implement raw authenticated REST writes in page scripts. Do not publish private source to a public CDN to move it into the browser.

Prepare small batches bounded by both file count and raw bytes. A successful observed bound is at most 25 files and 1,500,000 bytes per native batch; larger manifest payloads can reset the form. Treat these as a conservative known starting limit, not a guaranteed platform maximum.

Create each native File with its full safe project-relative path in `File.name`, and also set `webkitRelativePath`. GitHub ignored `webkitRelativePath` alone in this workflow and flattened nested filenames. Validate paths: no absolute paths, backslashes, empty/dot/dot-dot components or duplicates. If already on an application-subfolder upload form, use paths relative to that folder, not an extra repeated folder prefix.

Wait for `domcontentloaded` and actual controls instead of GitHub `networkidle`. Count only visible uploaded rows/remove controls; hidden template buttons can inflate counts. GitHub clears its file input after processing, so input length is not a reliable uploaded-file count. Check actual form errors, direct-branch selection and enabled commit control.

Commit once. Wait for the actual branch-tree redirect, not merely absence of `/upload/`: an intermediate POST `/upload` URL can appear before the commit finishes. After uncertainty, inspect branch ref and per-batch paths/blob hashes before retry. A changed SHA alone is not evidence that the intended files landed; another action could have changed the ref.

If a prior own upload produced stray flattened files, inspect them and hash-guard only those exact self-created copies before normal native deletion. Preserve correct nested assets/licenses. Do not clean arbitrary unrelated files or rewrite branch/main history.

Verify exact full application hashes/file set, unchanged protected main, and unchanged non-application tree entries after all batches. A normal native commit can produce a SHA different from the managed checkpoint; report both separately.
