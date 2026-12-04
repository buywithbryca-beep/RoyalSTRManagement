# RoyalClean

A portable React 19 / Vite 7 / TypeScript cleaner-app **C1 design and navigation preview**. Practice Mode uses fictional jobs only. No live CasaConnect route or production system is changed.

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

The build base is `/`; client routes include `/clean/`, `/clean/jobs`, `/clean/earnings`, `/clean/profile`, `/clean/job`, and `/clean/job/rooms`. Photos are local in `public/clean/assets`; DM Sans is bundled from `@fontsource-variable/dm-sans`. Independently hosted builds make no Manus runtime calls. Manus preview/hosting remains account-dependent; GitHub and independent hosting have separate access/billing dependencies.

## C1 limits

This is frontend-only fiction, with no production connection, backend, database, credentials, authentication, operational clock-in, uploads, location collection, notifications, payments, or production record writes. No PWA or offline-auth/upload capability is implemented. Backend workflows are not active now; they are not services that would merely stop after a suspension. C2 requires separate approval.

The product specification is preserved in [CLEANER_APP_SPEC.md](./CLEANER_APP_SPEC.md); the future integration boundary is documented in [BACKEND_CONTRACT.md](./BACKEND_CONTRACT.md).
