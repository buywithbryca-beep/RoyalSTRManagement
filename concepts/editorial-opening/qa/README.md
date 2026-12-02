# Editorial opening QA

No browser-testing dependency is needed to build or host the page. The tests are optional local development tools only.

On Linux with Chromium at `/usr/bin/chromium`, install Node.js 22 or newer, then from `concepts/editorial-opening/` run:

```bash
npm install --prefix qa
python3 build.py
node qa/verify.mjs
```

The checked-in test package pins Playwright to the version used for this review. If Chromium is elsewhere, update `executablePath` in `verify.mjs` to your local Chromium/Chrome executable. Ubuntu's system Chromium can be installed through its supported package manager.

The test opens local finished HTML at 320, 390, 768, 1024 and 1440 px, with network access disabled for the responsive checks. It verifies embedded images/fonts, no horizontal overflow, review metadata, correct headline, working anchor targets, native dialogs, Escape, restored keyboard focus, body-scroll cleanup and honest offline form feedback. A second browser context intercepts the Supabase endpoint and returns a simulated 503 followed by success; the request UUID must remain identical on retry. Invalid fields must not submit, and reduced-motion scrolling must be `auto`.

**No live enquiry is created.** Do not remove request interception for the mock test. QA screenshots and `results.json` are generated locally and excluded from GitHub/source packaging. They are not permanent test fixtures. The source pack contains no `node_modules`, browser binaries or credentials.
