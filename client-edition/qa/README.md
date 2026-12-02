# Client edition QA

Production hosting and `python3 build.py` need no Node packages or external service beyond the already approved Supabase form endpoint. These browser-test tools are optional development dependencies only.

With Node.js 22+, Python 3 and Chromium installed at `/usr/bin/chromium`, run from `client-edition/`:

```bash
npm install --prefix qa
python3 build.py
python3 -m http.server 8090 --directory dist
# In a second terminal, from client-edition/:
node qa/verify.mjs
```

On a different system update the Chromium path in `verify.mjs`. The test checks all four pages at 320, 390, 768 and 1440 px; image/font loading; overflow; local hash targets; review metadata; one main heading per page; eleven services; nine comparables; mobile menu/Escape/focus cleanup; the unchanged 0/5/7% growth arithmetic; enquiry invalid/error/retry/success states through mocked requests; and original Seton PDF download hashes/error feedback.

The Supabase request is intercepted in the form test. **No live enquiries are created.** Screenshot PNGs, results JSON and dependencies are local only and excluded from source sync.

`export-seton.mjs` and `prepare-pages.py` document the initial read-only migration from the existing local Seton preview. They are not required to build or host this edition. Export requires that original local preview at port 3000; snapshot preparation additionally uses BeautifulSoup, while the normal build uses Python's standard library only. Original React/CSS/media manifest copies and exported snapshots are retained in `source/reference-source/` and `source/` for traceability. Edit the prepared template/body fragments directly for normal work.

The two new portfolio originals are deliberately absent from public source and test downloads pending the owner's explicit document-sharing choice. The download tests cover only the previously approved Seton reports.
