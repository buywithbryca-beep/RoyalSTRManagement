---
name: portable-mobile-ops-workflow
description: Build or continue a portable mobile operations frontend that reuses an existing backend. Use for cleaner or field-worker journeys, durable device drafts and photo evidence, scoped PWAs, failure-recovery QA, independent Railway/Render/Vercel hosting, and isolated byte-verified GitHub source delivery without affecting an existing website.
---

# Portable mobile operations workflow

Use this workflow to deliver an operational frontend without creating a competing operations system. Follow the latest user-approved scope; do not restore historical milestone stops, redesign accepted screens or make deferred infrastructure a blanket development hold.

## 1. Restore authority and isolation

Read the supplied specification, latest requirements, design rules, roadmap, backend contract and release gates. Preserve original clauses and append dated precedence notes rather than silently rewriting history. Distinguish local practice, authenticated production behavior and unimplemented requirements.

Inspect the bound project and existing configuration; do not reinitialize it. Load Webdev and GitHub integration guidance when those systems are involved. Record the authorized repository, branch, application subfolder, protected default-branch SHA and unrelated-route boundary before writes. Keep publication separate from checkpointing and honor automatic-publication settings.

## 2. Establish portability before building

Confirm that the full application source, original assets, lockfile, scripts and required documentation can be delivered independently. Use reproducible install/build/start commands and an explicit application root in a mixed repository. Document every used environment variable in `.env.example` and exact standalone instructions in `DEPLOYMENT.md`.

Reuse the user-selected provider. Ask before introducing an unapproved API/database/auth/storage/maps/AI/media provider. Keep critical application logic in source; do not hide it in builder-only services. Explain what remains available on an independent host and what depends on builder hosting, DNS, provider accounts or browser storage.

Read [hosting and OPS preparation](references/hosting-and-ops.md) when reviewing deployment or preparing existing-backend configuration. Verify changing provider details against current official sources.

## 3. Map the actual existing backend

Inspect the authoritative repository/standards or an authorized read-only source export: migrations, policies, grants, RPCs, Edge Functions and storage rules. A project URL and public key are not source definitions or an authenticated worker identity. Record what was actually found and the exact missing input; an inaccessible source is not proof the integration does not exist.

Map required actions to real existing contracts. Keep conceptual product requirements explicitly unapproved until signatures/fields are inspected. Reuse existing assignment, reservation synchronization, notification, readiness and manager configuration ownership. Do not create duplicate property tables, separate auth, another synchronization engine or arbitrary endpoint calls to discover behavior.

Keep server-held secrets server-held. Stage public build values with fail-closed validation, but never label their presence a functioning connection. Do not invoke an existing synchronization function merely to inspect it. Request only the needed source/access, existing public key through protected configuration, and authorized test identities/fictional assignment. Continue independent local work while those inputs are missing.

## 4. Complete the simple journey without losing work

Update outcome-based TODO criteria before implementation. Keep the user's configured rooms, quantities, actors, transitions and exceptions explicit. Build one obvious next action: assignment → attendance → active work → evidence/supplies/issues/receipts → applicable final checks → clock out → confirmed summary → management review.

Use isolated fictional service boundaries while production mapping is unavailable. Do not imply verified attendance, successful remote upload, notification, reimbursement or authoritative approval from a local demonstration. Use actual selected original files; never replace missing evidence with illustrative property photos.

Read [durability and recovery](references/durability-and-qa.md) before editing persistence, media, finish logic or acceptance tests. Preserve exact failed candidates, timestamps and originals; verify writes before clearing drafts or navigating. Protect submitted evidence and reread authoritative current state across asynchronous completion.

Treat source-free property/room/inventory editing as an existing management integration requirement, not permission to build a second admin. Keep local role toggles clearly unauthenticated. Scope a cleaner PWA to its approved route and cache only an explicit safe shell/public assets, never confidential/auth/API responses.

## 5. Verify the claims, not just components

Separate independent work by ownership: one bounded QA agent can inspect/rerun existing service and journey suites while the parent prepares unused documentation/configuration. Coordinate builds and avoid competing application edits. Use separate headless profiles, not the owner's logged-in browser, for fictional QA.

Compare saved result structures/counts/dates to the README; then run the current service suites, typecheck/build and assembled journey when authorized. Record exact commands, date, passed/failed/skipped counts, screenshots, observed runtime/network errors and recovery scenarios. Never add assertions and test cases into an invented total. Identify historical harnesses and stale assumptions.

Report real phone camera/library/permission/installation/OS termination/storage eviction separately from viewport/headless/file-fixture tests. Distinguish interrupted local storage from remote upload queue failure. Preserve honest limits next to each claim. Fix confirmed defects and rerun affected checks rather than repeatedly expanding acceptance.

## 6. Deliver source with exact isolation checks

Prefer the authorized connector/CLI without resetting global credentials or changing the canonical repository merely to copy source. If a normal signed-in browser fallback is necessary, read [source synchronization](references/source-sync.md) before uploads. Do not use public transfer URLs for private source or extract browser credentials.

Use the bundled deterministic tools for file-based verification:

```sh
python3 scripts/source_manifest.py --root /absolute/application --output /absolute/manifest.json
python3 scripts/verify_remote_tree.py --manifest /absolute/manifest.json --tree /absolute/remote-tree.json --prefix application --baseline-tree /absolute/baseline-tree.json
```

Fetch the remote JSON tree with the authorized GitHub connector separately. The scripts do not authenticate, upload or mutate anything. Compare the exact folder file set and Git blob hashes, unrelated tree entries against a pinned baseline, and the protected default branch separately. Never replay an uncertain commit before inspecting actual ref/path/hash outcomes.

Update status/changelog and save the approved checkpoint without publishing. Deliver the reusable skill once through its skill card when creating this workflow. In the final handoff, link requested guides/reports, state verified SHAs/counts and exact remaining blockers; do not claim installation, production connection or publication that did not occur.

## Reference example

Read [RoyalClean example](references/royalclean-example.md) only when applying this process to the cleaner application or interpreting its specific historical QA counts. Do not import its fixture identifiers, provider project, inventory or test totals into unrelated projects.
