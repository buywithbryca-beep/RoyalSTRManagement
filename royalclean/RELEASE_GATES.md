# Outstanding backup and release requirements

Updated December 4, 2026. The user postponed backup configuration and authorized local development with isolated testing only. No live Supabase connection, production migration, live data change or dependent deployment is authorized in this phase.

## Backup configuration deferred

Database backup coverage and a verified restoration procedure remain outstanding. Storage/media backup coverage, retention, ownership, recovery objectives and configuration/secrets recovery must be agreed later. Source archives, GitHub commits and Manus checkpoints do not back up live Supabase data or storage. Do not mark backup readiness complete without verified evidence. No backup service or schedule has been configured by this task.

## Migration register

| Proposal | Status | Production changes |
| --- | --- | --- |
| C2 local practice Clock In | No migration needed | Browser session storage only, isolated fictional identifiers |
| C2 local practice room checklists and notes | No migration needed | Separate browser session storage only, no production QC or media |
| RoyalSTR property and room configuration | Pending read only existing schema discovery and approved mapping | None authored or applied |
| Inventory configuration and observations | Pending existing schema discovery and approved mapping | None authored or applied |
| Auth, permissions and media policies | Pending audit and explicit approval | None authored or applied |

Do not infer that new tables or policies are needed. Each future proposal must identify exact existing affected objects, purpose, landing page consumers, permissions, compatibility, rollback, backup verification evidence and user approval before execution.

## Deployment requirements

Automatic publication is to be disabled for local development. C1 remains the published baseline; development checkpoints are not permission to deploy. Keep the independent RoyalClean project and `royalclean/` source isolated from existing landing pages, domains, guest guides and GitHub main. No credentials are required for local practice functionality.

Before a future production release: verify backup/restoration and media coverage; audit landing page dependencies; approve backend mapping and any actual migrations; verify role/row/storage restrictions; securely configure only approved environment values; verify isolated routes and host configuration; test rollback and real outcomes; obtain release approval. No service role secret may appear in frontend code.

## Source synchronization

C1 full source was verified at GitHub `0d01440c9c9aebb0579d571383a4e144176a22ae`. Continue the already authorized full source synchronization to isolated `royalclean-c1` and folder `royalclean/`, preserving commits and managed development checkpoints without automatic publication. The final handoff identifies the actual verified C2 source commit or states any remaining source gap honestly. This source control work does not configure or verify production database/media backups. Never overwrite GitHub main or existing repository pages.
