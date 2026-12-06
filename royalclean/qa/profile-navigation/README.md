# Compact profile navigation

December 6, 2026. Scoped visual update requested by the user.

The six long profile entry bars are now compact two-column navigation cards grouped into **Workspaces** and **Analyzer testing**. Cleaner access is subtly emphasized; all cards retain the existing White/Electric Cobalt tokens and font. Each has an action-specific Phosphor icon, shorter visible label, live-account or device-practice description and directional caret. Analyzer uses scan corners; Analyzer Practice uses a test tube. The sidebar's decorative sparkle is now a home. The supplied app artwork is unchanged.

All six original action names remain accessible labels. The exact routes and existing protected navigation are preserved, including the practice manager state transition. No cleaning progress, original media, stores, authentication, backend services or production Analyzer lock changed.

## Observed verification

- `node --test qa/*.test.mjs`: **585 passed, zero failed**, including 10 new component render/action/isolation/layout checks. Full output: `offline-tests.txt`.
- `npm run build`: TypeScript check and portable production build passed. PWA cache: `f4c8d22f45c7e22c`. Full output: `build.txt`. Existing >500 KB bundle warning is nonfatal.
- DEV `/clean/profile`: HTTP 200.
- Host-managed TypeScript/CSS/HTML diagnostics remain registered.
- The first full-suite run had 584 passes and one stale test lookup: its `Try local Analyzer practice` assertion read only App after the entry controls moved to ProfileNavigation. Preserved in `offline-preflight.txt`. The test now confirms the component import, accessible label and exact practice route; production-lock assertions remain intact.

These are offline component/action/source checks and build/readiness observations, not new browser screenshots, physical-device acceptance, or live backend tests. No stored user journey was replayed or reset.

## Delivery and portability

Automatic publication was observed enabled at task resumption and explicitly disabled before this Preview-only checkpoint. No publication was requested. Source delivery is confined to `buywithbryca-beep/RoyalSTRManagement`, branch `royalclean-c1`, folder `royalclean/`; unrelated source paths are preserved. Concurrent changes to protected GitHub main by other work are not ours and must never be overwritten.

No dependency, provider, environment variable or backend was added. Existing `.env.example` and `DEPLOYMENT.md` retain independent Railway, Render and Vercel frontend instructions. Workspace suspension affects Preview and temporary sandbox fixtures; independent hosting and GitHub source do not depend on this workspace. Origin-specific browser storage remains device-local.

Implementation checkpoint: `f8e47de597ffe1dd6295359ac429441b9e3d8ad3`. Initial isolated GitHub source: `1cb9ce26abfa9fbd94e237a74a2cd74a440d9a5a`, all **559 files** exact with no missing/extra/mismatched source files and unchanged non-application branch-tree entries. Protected main was independently advanced before the upload; its fresh `750c961dfb80443e60ec1b250a50b41a84704cbc` baseline stayed unchanged through this operation. A documentation-only closeout records the now-observed roadmap outcome; the final receipt is separate from publication.

## Publication correction at final checkpoint

Final documentation checkpoint `41773eb78f18f37c99b4411ddd758b1e84bf1bf1` was recorded. Its checkpoint receipt unexpectedly reported **automatic publication submitted**, even though earlier `PUT config/publishing` calls had returned `auto_publish:false`. A fresh configuration read returned `auto_publish:true`. Therefore earlier Preview-only/no-publication intentions are **not** a claim that no publication was initiated. No manual publication was requested and no live completion is confirmed here. Future automatic publication was requested off again; this does not cancel an already-submitted operation. Production Analyzer remains gated off in the source. Final source before this correction: `98ad104f0355d483b612700a2492dbf1ba0070fd`, 559 files verified.

Subsequent fresh configuration read confirmed `auto_publish:false` after the final off request. No further publish request was made. The already-submitted publication's completion remains unconfirmed.
