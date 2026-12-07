# TenOuttaTen — Official Design Rules

**Version:** 1.0  
**Effective:** December 5, 2026  
**Domain:** tenouttaten.ca  
**Design direction:** Electric Cobalt + Pure White  
**Status:** Approved colour direction; implementation and exact font availability subject to verification.

## 1. Brand purpose

TenOuttaTen is a property services and service management brand, not exclusively a cleaning company. The existing cleaning application is its first service module. Future walkthrough, inspection, inventory, maintenance and reporting capabilities may be offered under this brand, powered by KDABRA Intelligence where applicable.

RoyalSTR retains its White Platinum and Champagne Gold identity. KDABRA retains its Carbon and Platinum identity. TenOuttaTen shares their usability and typography philosophy but has a distinct Electric Cobalt identity.

Proposed wordmark: `tenouttaten.` in lowercase Google Sans Flex Bold, Graphite lettering with a Cobalt period. Proposed tagline: “Every property. Every detail.” The parent logo and tagline are not final artwork approvals. The spray bottle is reserved for the Cleaning module icon, not the entire parent brand.

## 2. Colour tokens (Palette C, approved Dec 6, 2026)

| Token | Hex | Role |
|---|---|---|
| Pure White | #FFFFFF | Cards, document pages |
| Alpine Frost | #F6F8FB | Secondary surfaces, table headers, stat chips |
| App canvas | #F4F6FA | Page background behind cards |
| Soft Silver | #E3E8F0 | Hairlines and dividers (used sparingly; shadows separate cards) |
| Electric Cobalt | #2F6BFF | Main action, active state, links, Cleaning and attendance tile |
| Dark Cobalt | #1F4FD6 | Pressed states and accessible link text |
| Glacial Aqua | #7FD3DA | Tile tone (Before You Leave, Quality control); tint #E2F6F7, ink #1E7178 |
| Aqua soft | #DDF3F5 | Tile tone (Inventory), ink #1E5F66 |
| Blue Slate | #5B7288 | Secondary text, tile tone (Report Issue, Maintenance); tint #E6EBF0, ink #43566A |
| Slate soft | #E4E9F0 | Tile tone (Purchases), ink #14213D |
| Deep Navy | #14213D | Primary text, dark surfaces, KDABRA and Owner report tiles, Manager sidebar active |
| Success Green | #22A06B | Completed and approved states only |
| Warning Amber | #E3A008 | Caution; warnings are white with an amber outline |
| Alert Red | #D64545 | Errors and urgent states only |

Status colours always come with words. No beige, cream, champagne gold or rainbow dashboards. Large colour areas are allowed only for the illustrated tiles, report covers and page heroes.

## 3. Typography (approved Dec 6, 2026)

- **Fraunces 600 to 700:** greetings, page titles, property names, tile titles, report titles (editorial voice). Never in dense controls.
- **Google Sans Flex 400 to 700:** interface text, labels, buttons, navigation, table text.
- **Geist Mono 500:** clocks, dates, times, durations, counts, money in stat tiles and page numbers.
- Body and inputs 15 to 16 px; secondary labels 12 to 14 px; section titles 17 to 20 px; editorial titles 24 to 44 px.

## 4. Icons and artwork (approved Dec 6 and 7, 2026)

- **Illustrated tiles:** the owner's black line drawings (circle vignettes with sparkles), stored as transparent masks in public/clean/assets/line and recoloured with CSS mask-image so one drawing works on every tone. Originals in assets/source/tile-line-art and assets/source/report-line-art.
- **Cleaner six tiles:** Rooms (cobalt), Inventory (aqua soft, supply shelf drawing), Report Issue (slate), Purchases (slate soft), Before You Leave (aqua), KDABRA Analyzer (navy).
- **Report Centre six tiles:** Cleaning and attendance (cobalt, time clock), Quality control (aqua, report and magnifier), Inventory (aqua soft, supply shelf), Purchases (slate soft, receipt), Maintenance (slate, wrench and gears), Owner report (navy, stars and handshake).
- Tile text sits top left; the drawing sits bottom right and never runs under text. On phones the tile subtitle is hidden.
- **Navigation icons:** Fluent UI System Color icons (MIT). **Utility icons:** Phosphor (arrows, close, small actions).
- No emojis, no mixed illustration styles, no AI star for KDABRA. The spray bottle app icon is unchanged.

## 4a. Reports (Dec 7, 2026)

- The in app Report Centre and the printed PDF are separate layouts. The app shows editable cards (phones) and tables (700 px and up); the PDF is a designed document.
- Four stages: Report, Filters, Review and edit, Save or share. Never one long screen.
- Export buttons share one size (56 px high), one icon size (22 px) and one type style; side by side on wide screens, stacked on phones.
- Proposed PDF templates (pending approval) are on the design canvas: navy TENouttaTEN band, coloured cover strip with the report's drawing, meta band, summary with a cobalt rule, purpose built body per report, page numbers. Maintenance keeps the KDABRA Analyzer finding layout. Owner reports never show pay, margins, cleaner names or internal notes.

## 5. Mobile interface

- Native-app feel, white-first surfaces, spacious cards and clear visual hierarchy.
- Property hero photographs must be editable management content, not hard-coded assets.
- Use large primary actions, generous spacing, readable labels and thumb-friendly tap targets (aim for at least 44 × 44 CSS px).
- Use subtle Silver separators, alternating White/Frost sections, restrained shadows and rounded cards.
- Use progressive disclosure for technical detail; prioritize the current task.
- Preserve existing Today, Jobs, Earnings and Profile navigation and approved cleaning workflows.
- Respect safe areas, keyboard visibility, reduced-motion preferences, and mobile widths of 375, 390 and 430 px.
- Keep success, loading, offline, failed upload and pending submission states distinct and truthful.
- No unrelated feature development as part of rebranding.

## 6. Home screen and installable PWA

**Approved Cleaning application icon (December 6, 2026):** the owner supplied artwork LogoIcon (master copy in `assets/source/tenouttaten-clean-icon/LogoIcon-original.png`): a blue spray bottle holding a white house with blue windows, a yellow two point sparkle and blue spray marks, on a light blue rounded tile with soft waves. Its artwork, colours and details are fixed; do not redraw, recolour or restyle it. Exports only remove the black surround and resize:

- `master-rounded.png`: the tile with transparent corners, for favicons, the PWA "any" icons, the high resolution icon and the social preview.
- `master-fullbleed.png`: the same art trimmed 2.5% inside the tile edge with the corners filled from the tile's own edge colour, so iOS and Android apply their own rounding once (no double rounded corners, no black). Used for the Apple Touch Icon (180) and `icon-1024.png`.
- Maskable Android icon: the full bleed art at 80% inside an edge extended background (safe zone).
- Files: `public/clean/assets/icons/` (apple-touch-icon, icon-192, icon-512, icon-rounded-1024, icon-1024, icon-maskable-512, favicon-16, favicon-32), `public/favicon.ico` (16, 32, 48), `public/clean/assets/social/og-image.jpg` (1200 × 630, icon beside the tenouttaten. wordmark on White and Alpine Frost).
- App name TenOuttaTen Clean, short name TenOuttaTen, website tenouttaten.ca.

The earlier concept below (white spray bottle on Electric Cobalt) is superseded by this artwork.

Earlier concept: a custom Cleaning icon, white spray bottle with a small sparkle on Electric Cobalt, simple flat artwork readable at small sizes. Export vector master and appropriate PNG assets: Apple Touch Icon 180 × 180, standard 192 × 192 and 512 × 512, and maskable Android variant with safe-zone padding. Configure the manifest, app name, favicon, standalone display and matching launch colours. Existing CasaConnect routes must remain unaffected until approved domain migration. Do not alter DNS, start URL, scope or production routing without an approved migration plan. Verify installation on real iOS and Android devices where possible.

## 7. Brand and application boundaries

The current cleaning app can be called TenOuttaTen Clean; TenOuttaTen is the parent brand. Future modules are roadmap concepts only. “Powered by KDABRA Intelligence” describes applicable integrated intelligence, not proof every function is AI-powered. Preserve existing data contracts, authentication, storage permissions and backend integration. A visual update must not create a new database or duplicate modules. External company onboarding requires separately approved tenant isolation and security design.

## 8. Developer acceptance and change control

1. Save this file as the authoritative TenOuttaTen design reference in the application repository (or reconcile with existing DESIGN_RULES.md).
2. Verify existing font and icon imports; centralize palette and component tokens.
3. Apply the branding to existing screens without changing their behavior.
4. Provide before/after screenshots at mobile widths; test readability, contrast, navigation, capture and submission regressions.
5. Verify PWA artwork and installation metadata separately from domain deployment.
6. Record changes in CHANGELOG.md and DEVELOPMENT_STATUS.md, commit and push the approved checkpoint, and verify the remote SHA.
7. Do not independently redesign approved screens, change the palette, add modules or deploy without the applicable approval.

## 9. Decision record

December 6, 2026 (owner, final design overhaul): Fraunces 600 to 700 (Fraunces Variable, OFL, bundled) replaces Geist Serif for editorial headings, greetings and property titles; Google Sans Flex 400 to 700 for interface text; Geist Mono 500 for clocks, dates, durations and numbers. One design layer in src/os.css: Alpine Frost canvas, white cards with soft shadows instead of borders, 14 to 26 px radii, photo heroes (4:3 on phones), colour tiles in Palette C with the owner's line art (assets/source/tile-line-art) drawn as recolourable masks, Manager sidebar on wide screens and a bottom bar with More on phones, calendar rows with home photos, Homes as a photo grid, styled landing page. Recovery checkpoint before the overhaul: branch checkpoint-pre-design-overhaul (59c9d79).

December 6, 2026: brand renamed TENouttaTEN OS, a property services operating system (not only cleaning). Wordmark `TENouttaTEN.` (TEN and TEN in capitals for the 10 out of 10 idea, Cobalt period) in Google Sans Flex Bold, with `OS` below in place of `Clean`. The spray bottle app icon stays. App name TENouttaTEN OS, short name TENouttaTEN, website tenouttaten.ca. This supersedes the lowercase `tenouttaten.` wordmark and the `Clean` module label in sections 1 and 7.

December 6, 2026: approved onboarding (six slides by ChatGPT, originals in assets/source/onboarding). Built as real screens in src/components/Onboarding.tsx: illustrations cropped from the approved slides (public/clean/assets/onboarding, about 25 KB each, edges faded into the #FAF9FB page), Geist Serif titles, swipe between slides, dots, Back, Next, Skip, Get started. Shown once per person per device; Help reopens it. Copy on slide 1 states location honestly: location is shared only at start and finish when a manager turns it on, never in the background. Do not redesign the illustrations or layout.

December 6, 2026 (owner's choice after comparing three palettes and four icon libraries on the design canvas): Palette C and Fluent UI Color icons.
- Palette C: Electric Cobalt #2F6BFF (main actions, active navigation, links), Glacial Aqua #7FD3DA (tint #E2F6F7, text #1E7178), Blue Slate #5B7288 (tint #E6EBF0, text #43566A), Deep Navy #14213D (text, the KDABRA tile, dark surfaces). Pure White and Alpine Frost stay the backgrounds; status green, amber and red are unchanged. Tokens in src/theme.css (--color-navy, --color-aqua*, --color-slate*; --color-graphite now holds Deep Navy).
- Icons: Fluent UI System Color icons (Microsoft, MIT), copied as needed into src/components/icons/FluentIcon.tsx (no runtime package; licence in docs/licenses). They keep their own colours. Phosphor stays for small utility icons until each screen is refined.
- The six cleaning tiles and Finish clean use the owner supplied illustrations (originals in assets/source/tile-illustrations, cropped without the painted checkerboard into public/clean/assets/art).

December 6, 2026: the owner supplied LogoIcon as the official TenOuttaTen Clean application icon (section 6). It replaces the earlier spray bottle concept on every icon, the manifest, favicons and the social preview.


December 5, 2026: Pure White and Electric Cobalt selected in place of Sage/Slate green. Version 1.0 uses the latest proposed Cobalt #2F6BFF token set from the conversation (the initial concept preview used #3455FF). Font choices follow the proposed RoyalSTR/Analyzer design standard, pending source-code verification. Detailed spacing, accessibility rules and proposed artwork treatment are implementation guidance. Future changes must be recorded as a new revision.
