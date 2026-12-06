# Currie + Radium investor portfolios

A compact, standalone investor library linked only from `https://premiumstays.vip/seton-social`: desktop navigation, mobile menu, footer and the retained owner-edition section.

- `index.html`: exact managed-production HTML, using the owner's approved Supabase files.
- `source/index.template.html`: complete editable page source, including all CSS and native links.
- `site/index.html` and `site/media/`: prebuilt, independently hostable website with local sanitized PDFs and cover previews. No runtime, database, API, key, external font, Supabase or Manus dependency.
- `build.py`: Python-standard-library builder for the portable website. Run `python3 build.py` in this directory.
- `serve.py` and `Dockerfile`: standalone local/Railway hosting.
- `media-manifest.json`: exact sanitized asset byte sizes and SHA256 values.
- `integration/`: exact changed Seton Social, Vite and Express snapshots for reference, not a full backup of the older property application.
- `qa/`: optional Playwright tests; not needed by the deployed page.

Read `DEPLOYMENT.md` for Vercel, Render, Railway, environment, privacy and suspension instructions. The existing root `.env.example` already covers the optional Railway/local `PORT`; static hosting requires no variables and no key is embedded.

Both PDFs are investor copies. Currie's private statement appendix is excluded. The seven-page Radium copy is prepared from the owner's Complete PDF. Pages 1–5 are unchanged. Pages 6–7 retain the 2024/2025 transaction and payout tables, every financial figure, dates, nights, counts, headings and public listing text; only private names, booking/confirmation/resolution/reference codes, account/payout IDs and payout-recipient/account details are truly redacted. The two unredacted embedded report duplicates are excluded, while all seven visible pages remain available. Retained screenshot profile details are removed with actual PDF redactions, not visual overlays. The supplied financial figures remain unchanged and are not independently audited or guaranteed. Neither private original is included in this source. Radium's existing cover is unchanged; the portable site includes the updated PDF under the existing local filename.

The page is noindex/unlisted, not password protected. Existing investment overviews, property pages, guides, the hub and the paused company design are unchanged.

Navigation-only regression test: after installing the existing optional Playwright test dependency, run `node qa/verify-navigation.mjs http://localhost:3000`. The script checks the exact visible portfolio label and native target in desktop navigation, mobile menu and footer at 320, 390, 761, 1024 and 1440 pixels, while retaining the original owner-edition entry. No PDFs, page design, existing route or provider is changed by this navigation update.
