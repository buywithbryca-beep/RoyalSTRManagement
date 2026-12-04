# RoyalClean current completion instructions

Received December 4, 2026. Latest user directions take precedence over historical gates.

Let's refocus on finishing RoyalClean. I do not want to spend more development time discussing automated backups, retention schedules, recovery objectives or additional infrastructure right now.

Keep those items on the future infrastructure task list.

Our immediate objective is a fully functional cleaning application with a seamless end-to-end workflow.

## Priority 1: Complete the cleaner experience

Finish the following:

- Assigned cleaning jobs only.
- Large, obvious check-in interface.
- Verified clock-in and immediate management notification.
- Persistent working timer.
- Room-by-room cleaning checklists.
- Reference photographs.
- Actual cleaning photographs.
- Property-specific inventory counts.
- Damage and maintenance reporting.
- Purchases and receipt uploads.
- Property-specific Before You Leave checklist.
- Clock-out.
- Completed cleaning summary.
- Management quality control and approval.

The cleaner should never get confused about what to do next.

## Priority 2: Hospitable integration

RoyalSTR already has an existing Hospitable integration. Inspect and reuse it rather than creating a competing integration.

The intended workflow is:

1. Reservation received through Hospitable.
2. Turnover cleaning job generated.
3. Management assigns the cleaner.
4. Cleaner receives the assignment.
5. Cleaner arrives and checks in.
6. Management receives immediate notification.
7. Cleaner completes the cleaning workflow.
8. Cleaner checks out.
9. Management reviews the completed cleaning.
10. Property readiness and operational records are available to RoyalSTR and KDABRA.

Handle reservation changes, cancellations, duplicate jobs and rescheduling correctly.

## Priority 3: Shared backend

Follow PROJECT_STANDARDS.md.

RoyalClean is replacing Clocked N Loaded.

RoyalSTR, RoyalClean and KDABRA must ultimately share the existing RoyalSTR-OPS backend and authoritative business records.

Reuse existing authentication, properties, cleaning assignments, Hospitable integration, inventory, maintenance and other relevant backend capabilities.

Do not introduce duplicate property tables, competing production databases or unnecessary administration systems.

Inspect and map the existing backend while continuing development. Do not turn the architecture review into another lengthy development project.

## Priority 4: Eliminate workflow hiccups

Test the entire cleaner journey, not just individual components.

Pay particular attention to:

- Closing and reopening the application.
- Refreshing during an active cleaning session.
- Accidentally navigating away.
- Camera permission failures.
- Interrupted photograph uploads.
- Temporary internet loss.
- Duplicate check-in or submission attempts.
- Missing mandatory photographs.
- Incorrect inventory counts.
- Unfinished rooms.
- Urgent maintenance issues.
- Clock-out with incomplete tasks.
- Recovery of unfinished cleaning sessions.

Never silently lose photographs, notes, timestamps or checklist progress.

Make error recovery obvious and easy for cleaners.

## Priority 5: Finish and test

Complete C2, C3 and C4 in sequence.

Continue independently within the approved scope without repeatedly stopping for minor decisions.

Keep the approved baby blue aesthetic and simple, friendly mobile interface.

Do not introduce new features, redesign completed screens or expand the infrastructure scope unnecessarily.

Report actual blockers only.

Automated backups are deferred. Continue all development and integration preparation that can safely proceed. If a specific production change requires a safety precaution, identify that exact change and propose the simplest proportionate solution.

I want a working application, not another infrastructure planning exercise.

Finish the build, connect the existing Hospitable workflow, and demonstrate a complete cleaning turnover from assignment to clock-out without hiccups.

## Existing backend connection follow up

The user is preparing the existing RoyalSTR OPS Supabase connection. Project reference: `gshyqoxhlzlcscvpecah`. Use the existing RoyalSTR backend and PROJECT_STANDARDS.md. Project URL and publishable key will be supplied through environment configuration. Inspect existing RoyalSTR GitHub migrations, authentication, RPCs, Edge Functions, Hospitable and storage. Reuse capabilities, no new database/duplicate properties/credential reset/separate auth. Explain any input needed beyond URL/key exactly. Continue current build in parallel.

## Existing Hospitable secret and Edge Function follow up

The user confirms that the existing RoyalSTR OPS Supabase Edge Function secrets already contain HOSPITABLE_TOKEN. Reuse that server held secret and the existing hospitable-sync Edge Function, not a new token or competing integration. The supplied existing project URL is https://gshyqoxhlzlcscvpecah.supabase.co. No live sync call is needed merely to inspect its source/contract.
