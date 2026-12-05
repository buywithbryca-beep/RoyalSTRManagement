# RoyalClean current implementation plan

## December 5 visible-name correction

The user reports the interface still says RoyalClean. Replace the visible wordmark with TenOuttaTen and Clean module label, using shared locally styled text in the exact Google Sans Flex font. Update cleaner/manager/About/report/browser/home-screen display names to TenOuttaTen Clean. Preserve supplied icon, app ID/start URL/scope, technical storage/event/auth/source identities, actual records/backend behavior, approved layouts and current development domain. No new artwork, domain migration or publication is part of this correction. This supersedes the earlier visible-name-preserve assumption below, not the technical identity boundary.

## December 5 Electric Cobalt visual implementation

Apply the supplied TENOUTTATEN_DESIGN_RULES.md without redesigning approved layouts or altering behavior. White first surfaces, Frost supporting panels and Silver dividers replace historical palettes. Centralize color, contrast variants and fonts in src/theme.css; existing cleaner and manager styles consume these tokens. Use Dark Cobalt for primary white text actions, Electric Cobalt for module icons/progress, and explicit labeled operational states. Locally bundle exact Google Sans Flex, Geist Serif Regular and Geist Mono Regular/Medium with their OFL licenses. Serif is selective editorial typography; Mono is for clocks and operational figures. Existing supplied icon, RoyalClean identity, navigation, data stores/auth/OPS contracts and PWA routing remain unchanged. Only launch surface colors change to White.

The user confirms tenouttaten.ca is the official broader property services brand domain. Continue using the existing Manus application URL during development; no DNS/app migration, production routing decision, new module or publication is included. Automated infrastructure remains deferred. Existing manager and cleaner implementation below is historical context, not authority to retain its old baby blue palette.

## December 5 manager workspace

Implement the exact Home Dashboard, Calendar, Cleaners, Homes, Quality Control and Reports request in MANAGER_IMPLEMENTATION_REQUEST.md, using the two manager specifications as the contract starting point. Preserve existing cleaner layout, routes and cleaning workflow. No provider change, competing database, new auth, new Hospitable engine or automated backup work.

### Design

Continue the existing baby blue identity (#EFF7FC background, #C4DFF1 accents, Graphite text, white cards), bundled DM Sans and Phosphor duotone icons. Give managers a compact left navigation on desktop and readable touch friendly section navigation on mobile. Operational lists, explicit text statuses, filters and evidence take priority over decorative analytics. Maintain clear focus/labels and print-only report layouts. Keep cleaner screens unchanged apart from a manager entry and necessary data refresh wiring.

### Structure and implementation

`src/manager/model.ts` defines portable frontend read models, separate attendance/submission/QC/readiness and explicit capabilities. `src/manager/practiceAdapter.ts` reads existing saved fictional cleaner work rather than fabricating completed records. It provides verified device-only schedule assignment/manual actions in a separate clearly labelled practice store; completed evidence remains in existing services. `src/manager/ManagerWorkspace.tsx` and `manager.css` implement six working views, filters/calendar/roster/property inspections and report printing/export. `ManagerCleanDetail.tsx` reads retained originals and existing room/supply/issue/receipt/time snapshots and applies existing local QC with conflict checks and explicit local status. `App.tsx` owns the existing cleaner workflow and mounts the separate manager layout under /clean/manager. `qa` contains bounded manager service/component/journey checks alongside existing regression suites.

### Backend and portability

Full existing source is independently hostable with existing Docker/Node/static recipes and was synchronized to the isolated GitHub folder before building. No new runtime service or environment variable is needed for the disconnected manager implementation. Keep source readable and portable. Do not publish automatically; save checkpoint and synchronize the complete updated isolated folder without changing GitHub main or unrelated files.

Reinspect actual OPS source access in parallel. The known OPS URL and server-held Hospitable integration are not contracts. If mappings remain inaccessible, build operational controls against the existing durable local practice data with persistent unmistakable Practice labels and disabled live write/export capabilities. Do not claim shared records, verified attendance, successful notification, reservation imports, real fee/payment records, correction resubmission or production manager authorization. Connect only after actual OPS schema/policies/actions/identity and storage permissions are mapped. The accessible landing/lead project is not OPS.

## December 5 dedicated employee time clock

The latest `CLEANER_CHECK_IN_REQUIREMENTS.md` supersedes the menu-led Today layout and optional self-service location assumptions, not the existing room/evidence/finish persistence or manager separation. Replace cleaner entry with a compact branded profile header and dedicated assigned-property time clock, bundled Geist Mono figures and a large Phosphor clock, actual permission status/disclosure and continuous one-second hold with accessible confirmation. Resume existing saved sessions; do not reset user work. Keep the four existing cleaner navigation destinations within the cleaning workflow/profile rather than making entry a dashboard.

Structure: focused `src/components/CleanerCheckIn.tsx` and CSS for entry, reusable `HoldToConfirm.tsx` for both clock actions, isolated browser location/verification utilities, existing App routing/clock storage/turnover for practice. Inspect actual pinned OPS attendance/property/auth/mapping source in parallel. Production checks must fail closed until existing server assignment/window/geofence/authoritative attendance/notification actions are mapped and enforce the new requirements. Do not convert device practice into falsely verified production attendance or invent coordinates. Preserve existing read-only manager access, original evidence, auth/storage/PWA identities and domains. No new map/API provider without user approval; reuse actual existing technology when available. Record exact native gaps rather than implementing another backend. No production data/migration/publication.
