# Royal STR Page Hub

A self-contained directory for the five existing property series and thirteen linked pages: Arbour Lake, Currie, Copperfield, Vancouver Penthouse and Seton. The full-series dropdown, live property/page search and native expandable guide/report sections work on mobile and desktop. Ordinary links remain usable without JavaScript. Links open in new tabs so the hub stays available.

Open `index.html` locally, or run `python3 -m http.server 8080 --directory page-hub` from the parent project. No build step or package install is required for the hub. Do not change the existing property homepage, navigation or private-access logic to use it.

The existing project serves it at `/page-hub` through an additive Vite/Express integration. See `DEPLOYMENT.md` for hosting, GitHub backup, environment variables and the explicit unlisted-versus-private distinction.

## Optional regression tests

Install Playwright as a development-only dependency in this folder (`npm install --no-save --package-lock=false playwright`). Start the existing app on port 3000 and run `node verify.mjs`. Chromium defaults to `/usr/bin/chromium`; `CHROMIUM_PATH` can override its location and `HUB_TEST_URL` can override the test URL. These test-only settings are not needed by the hub or hosting build. Generated previews and local test dependencies are ignored by Git.
