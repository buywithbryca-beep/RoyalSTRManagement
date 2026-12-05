# Existing OPS read integration review and corrections

Reviewed source is the independent RoyalClean frontend in this folder, mapped to separately inspected OPS main `e5bc5b0cd7910464caae1c4c768f5e974ac2aa62`. This record describes concrete defects found in one read-only assembled review and affected corrections, not a new broad security audit or production acceptance.

## Gateway lifetime and recovery

The Portal created subscription-owning gateways inside useMemo. React StrictMode can discard such calculations without cleanup. Construction/disposal now occurs in committed effects; adapter state is bound to the validated identity. The development React StrictMode fixture exercises mount, auth, revocation, retry, exit and reentry with exactly one active gateway and complete cleanup.

Authorization failure permanently invalidated the gateway, but retry used the same dead adapter and media failures left private views visible until refresh. The gateway now sends one safe auth-failure callback, including snapshot/media HTTP 401/403 and SQL 42501. Portal immediately clears identity/unmounts private views; retry verifies the current identity and creates a new adapter. Generic read errors recheck current authority when the operation signal remains usable, preventing concurrent silent role revocation from becoming merely stale storage error. Disposal is silent and late responses cannot notify the old host.

## Stored evidence and private configuration

Unsectioned arrival/job and unlinked inventory files were downloaded but omitted from every rendered section. Print waited for those invisible files forever. All otherwise unrepresented nonhero files now render in additional job/unlinked inventory groups, with no invented supply association. Unrepresented reference files have a separate explicit non-evidence group. Actual image/video load/error callbacks govern print readiness.

Direct private signed image/video/new-tab URLs bypassed the SDK no-store setting. Current configuration now uses exact-origin/bucket/path validation, bounded streaming no-store fetches, abortable active-view leases and revocable object URLs. Identical visible references share a lease; last unmount aborts/revokes. No private file is written to HTTP/offline/public cache or persistent device stores. Current references remain mutable configuration, not immutable originals.

## Native field and instruction fidelity

Incomplete checkout/reason/text-array open rooms were omitted and the fetched readiness note discarded. The actual native fields are now strictly decoded/mapped; nullable arrays remain text arrays, historical labels are preserved, and cleaner readiness explanations are separate from absent QC notes.

Homes asserted no final instructions because the frontend's separate finalChecks array was empty. Native Before You Leave/global checklist sections exist, so live views now point to actual checklist sections and existing OPS configuration rather than inventing missing configuration or a second editor.

## Verification and remaining scope

The first assembled fixture stopped after three checks before business rows appeared. Corrected lifecycle and fixture CORS count headers allowed actual SDK assembly without weakening count/auth guards. A later failure was only a test selector for the safe auth message; two later unit mismatches were only no-hyphen copy assertions. Diagnostic files are retained separately from final passing evidence.

Current evidence is in final-report.json, browser-results.json and portal-lifecycle-results.json. Gateway/auth/config and manager/private-media unit suites, typecheck/build, production assembled 375/1440 fixture, StrictMode lifecycle and affected owner-isolated practice manager/finish checks are distinct counts. All OPS requests in browser QA are intercepted with fictional native rows and bundled PNGs. No real manager sign in, OPS business read/write, live file transfer, notification, sync or migration occurred. Existing manager sign in and permitted fictional cleaner/job remain the next operational inputs; full native writes/correction history and physical phone acceptance remain open.
