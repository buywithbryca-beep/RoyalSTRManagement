# RoyalClean

A portable React 19 / Vite 7 / TypeScript cleaner utility with **local practice Clock In and room checklists/notes/Done**, built on the C1 design. Practice Mode uses fictional jobs only. No live CasaConnect route or production system is changed. Automatic publication is off; production backup configuration is postponed in `RELEASE_GATES.md`.

## Run locally

Requires **Node >=22.12.0** and **npm 10.8.2**. No application credentials or environment variables are required.

```sh
npm ci
npm run check
npm run dev
```

Open `http://localhost:3000/clean/`. For a production build served by the dependency-free Node server:

```sh
npm run build
npm start
```

Optional server settings: `PORT=8080 HOST=127.0.0.1 npm start`. Defaults are port 3000 and host `0.0.0.0`. Build before starting; do not use the development server for hosting. `serve.mjs` supports GET/HEAD, safe extensionless SPA fallback, missing-asset 404s, and appropriate HTML/hashed-asset cache headers.

## Source and deployment

The independent repository is `buywithbryca-beep/RoyalSTRManagement`, isolated branch `royalclean-c1`, source folder `royalclean`. Complete C1 source was verified byte-for-byte for all 51 files at `fcfbe0ef6acace827106f41ec1fced030086ddb9`; subsequent documentation records that evidence. Existing GitHub `main` remains `6beadd3f4bd77948292e663a97f6853377e163f6`. The managed Manus checkpoint repository is separate.

The exact fresh-clone command is:

```sh
git clone --branch royalclean-c1 --single-branch https://github.com/buywithbryca-beep/RoyalSTRManagement.git && cd RoyalSTRManagement/royalclean && npm ci && npm run build && npm start
```

See [DEPLOYMENT.md](./DEPLOYMENT.md) for Netlify, Vercel, Render, Railway, Docker, verification commands, and suspension/availability details. These are deployment-ready instructions/configuration, **not completed host deployments**. User approval is required before creating a host or attaching production domains. Netlify must be a **new standalone site**; never alter the existing site.

The build base is `/`; client routes include `/clean/`, `/clean/jobs`, `/clean/earnings`, `/clean/profile`, `/clean/job`, `/clean/job/rooms` and `/clean/job/rooms/:roomId`. Photos are local in `public/clean/assets`; DM Sans is bundled from `@fontsource-variable/dm-sans`. Independently hosted builds make no Manus runtime calls. Manus preview/hosting remains account-dependent; GitHub and independent hosting have separate access/billing dependencies.

## Local practice behavior and limits

Start the explicitly local practice clock, open Rooms, select a room, check its configured practice tasks, add optional fictional typed notes and press Done. Verified local saves survive navigation and refresh in the same tab. Reopen a completed room to correct it; unchecking a requirement moves it back to In Progress. Save errors keep the latest edit visible with retry or explicit discard. Only Living Room has an existing illustrative reference image; missing configurations are labeled honestly. Photo evidence, camera/library upload, video, dictation and management editors remain deferred.

Clock and room data use separate browser session storage keys. Resetting the clock does not erase room drafts; a separately confirmed room reset affects only the fictional job's rooms. Closing the tab or clearing browser data can discard practice data, while browser session restoration may retain it. No durable offline/PWA save or backup is promised. Optional device location is requested only by an explicit permission action and is not sent to RoyalSTR. All device time and practice results are unverified, not attendance or submitted QC.

No production connection, backend/database, credentials, authentication, notification, payment, work submission or production record write is implemented. Existing independent Railway, Render and Vercel recipes remain valid with no new environment variables or runtime dependencies. Pending production backup, schema mapping and release work remain tracked rather than performed. See `qa/README.md` for focused tests and actual limitations.

The product specification is preserved in [CLEANER_APP_SPEC.md](./CLEANER_APP_SPEC.md); the future integration boundary is documented in [BACKEND_CONTRACT.md](./BACKEND_CONTRACT.md).
