# Optional browser checks

The delivered HTML needs no Node.js or browser-testing dependency. For development QA, install a recent Node.js, then run from the source-pack root:

```bash
npm install --no-save playwright
npx playwright install chromium
node qa/verify.mjs
```

The test uses `/usr/bin/chromium` if present, otherwise Playwright's installed Chromium. It opens `index.html` from disk with network disabled at 320, 390, 768 and 1440 pixels. It checks image/font loading, overflow, desktop/mobile navigation, all three story dialogs and focus/Escape behavior, absence of the removed Longer view and FAQ sections/links, required/email validation and truthful offline error feedback. It must preserve filled fields after a failed submission. No real enquiry is sent by this offline test.

`node qa/connected.mjs` tests UI error/retry states with controlled responses. Adding `--live` performs one clearly labelled synthetic browser submission to the real approved endpoint. Use that flag only when authorized to create a test enquiry, and remove only its recorded synthetic row through an authorized Supabase administrator. Production visitor enquiries must not be removed by test cleanup. Screenshots and JSON reports are development artifacts, not site dependencies.
