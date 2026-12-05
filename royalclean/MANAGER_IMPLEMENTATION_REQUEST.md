# RoyalClean manager implementation request

Received December 5, 2026. This user instruction supersedes the draft-only scope and the smaller two-view MVP, not the existing OPS reuse or cleaner-design boundaries.

The cleaner application looks and works well so far. Keep the existing design and workflow. Do not redesign it.

Now proceed with the actual Manager Dashboard using your existing MANAGER_DASHBOARD_REQUIREMENTS.md and MANAGER_DASHBOARD_DATA_SCHEMA.md as the starting point.

I need the following:

### Home Dashboard
- Today's scheduled cleans.
- Cleaners who have arrived.
- Cleaners who are late.
- Active cleaning sessions and live timers.
- Current cleaning progress.
- Upcoming guest arrivals.
- Cleans awaiting review.
- Inventory shortages.
- Maintenance reports.
- Purchase receipts.
- Immediate attendance and completion notifications.

### Calendar
- Existing Hospitable reservation-based cleaning schedules.
- Assign or reassign cleaners through the existing RoyalSTR capabilities.
- View scheduled, active and completed cleans.
- Support manual cleaning assignments.
- Correctly handle reservation changes and cancellations.

### Cleaners
- View authorized active and inactive cleaners.
- Individual cleaner profiles.
- Cleaning history.
- Clock-in and clock-out records.
- Total working duration.
- Completed cleaning reports.
- Recorded cleaning fees and payment status where supported by the existing backend.

### Homes
- View existing RoyalSTR properties.
- Property hero photographs.
- Room configuration.
- Reference photographs showing how each room should look.
- Property-specific cleaning checklists.
- Property-specific inventory.
- Property-specific Before You Leave instructions.

Reuse existing RoyalSTR administration capabilities rather than building a competing property administration system.

### Quality Control
- Review completed cleaning jobs.
- View actual photographs alongside reference photographs.
- Review checklists, notes, inventory and reported issues.
- Approve a clean or request corrections.
- Preserve original submissions.
- Clearly distinguish attendance, cleaning submission, QC approval and property readiness.

### Reports
- Filter by cleaner, property and date.
- Completed cleaning reports.
- Printable reports.
- Hours and cleaning costs.
- Inventory shortages.
- Damage and maintenance history.
- Purchase receipt records.
- Google Sheets reporting when configured.

### Design
Continue the existing RoyalClean baby blue visual identity, but make the manager interface more operational and information-focused. Optimize for both desktop and mobile.

### Backend
Follow PROJECT_STANDARDS.md.

RoyalClean, RoyalSTR and KDABRA must use the existing RoyalSTR-OPS backend.

Do not introduce duplicate property records, separate authentication systems or competing Hospitable integrations.

The existing HOSPITABLE_TOKEN is already configured on the Supabase server.

Continue building the manager interface while resolving the actual backend mapping.

Do not spend additional time on automated backup infrastructure. Keep it deferred. Perform only proportionate safety checks necessary for approved production changes.

Do not stop at requirements documents, mockups or isolated tests. Implement the manager experience and demonstrate the complete workflow from Hospitable reservation to cleaner assignment, check-in, cleaning, clock-out, manager review and shared operational history.

No unnecessary scope expansion. Finish the application.


## Latest continuation from the user

The proposed manager dashboard data schema is approved as the logical design direction, subject to mapping against our actual RoyalSTR-OPS backend. Proceed with implementation and complete workflow testing. Keep the existing cleaner interface and supplied app icon; RoyalClean remains internal use. Prioritize live attendance, Hospitable calendar/assignments, existing property/room/reference/checklist configuration, completed reports, QC approval/corrections, inventory/maintenance/receipts and shared RoyalSTR/KDABRA operational information. No duplicate structures or competing administration. Keep the existing Manus domain; custom domains, commercialization and automated backup infrastructure remain deferred.

The user supplied the actual source repository `https://github.com/buywithbryca-beep/royalstr-ops` and the existing OPS publishable client key. The URL/key were saved using protected configuration. Do not ask for them again or copy key values into this repository. Source access is resolved; remaining actual test-identity and native retry/evidence-history gaps are recorded in INTEGRATION_FINDINGS.md.
