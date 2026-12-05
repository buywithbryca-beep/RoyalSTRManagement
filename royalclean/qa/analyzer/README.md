# KDABRA Analyzer tile verification

December 5, 2026. This milestone implements the six-application grid and prepares the existing RoyalSTR Analyzer integration requirements. It does not connect or implement an Analyzer backend.

## Fresh results

`tiles-tests.tap` records 28 passing offline component/source/asset tests from `node --test qa/analyzer-tiles.test.mjs qa/room-icons.test.mjs qa/seton-sample.test.mjs`. The new tile suite checks the exact six-label order, exact subtitle, equal standard tile classes, 34px decorative Phosphor duotone icons, the original five guarded navigation callbacks, native disabled semantics and linked reason, no Analyzer handler/URL/network/auth/storage action, and two-column/mobile style declarations. These are static rendering/source assertions, not measured browser layout or deployed backend authorization tests.

`services-tests.tap` records 168 passing cleaner service tests from `npm run test:services`, covering existing saved clock, checklist/draft, evidence linkage, inventory, issue/purchase/final-check/finish/retry behavior. The first broader service run found a stale reference-fixture expectation from before the already approved two Laundry pictures: it expected zero Laundry references and WebP only. The test now expects both JPEGs and retains all reference-only/evidence checks. No application data, persistence or service code was changed to pass this fixture.

`npm run build` passes TypeScript, Vite and PWA generation. Final app cache: `90e9ba7cefe09023`. The existing bundle-size advisory remains nonfatal; this task does not alter unrelated code splitting. The current source was reviewed read only for guard preservation, disabled launch, no provider/configuration/route changes and separation of future backend enforcement. That review prompted an explicit HTTPS/secure-context prerequisite in the handoff.

## Reproduce

From the project root after `npm ci`:

```sh
node --test qa/analyzer-tiles.test.mjs qa/room-icons.test.mjs qa/seton-sample.test.mjs
npm run test:services
npm run build
```

No browser, screenshots, real phone, camera, live Analyzer, production report, native assignment authorization, cross-origin handoff or round-trip preservation test was performed in this milestone. Existing navigation/save guards remain in use, but future external navigation must meet `docs/KDABRA_ANALYZER_INTEGRATION_REQUIREMENTS.md` before enabling launch. The live OPS cleaner workflow remains separately incomplete. No endpoint, new API/provider/backend, environment variable, dependency, migration, live write, reset, DNS change or publication was added.
