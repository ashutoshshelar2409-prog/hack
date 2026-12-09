# Repository-wide Agent Instructions

This repository contains the CrisisSafe / Crisis Management & Public Safety project blueprint.

## Before making changes
1. Read `crisissafe-feature-specs/crisis-public-safety-project/Agent.md` and its `README.md`.
2. Read `docs/TECH_STACK.md`, `docs/DATA_MODEL.md`, and `docs/PROJECT_FLOWS.md` in that project folder.
3. Inspect the current tree and package manifests. Never assume an application framework or that a planned feature already exists.
4. Keep the three mandatory capabilities connected through shared persisted records:
   - incident reporting and tracking;
   - emergency resource and team allocation;
   - shelters, evacuation, and public safety information.
5. Preserve existing work. Make small, reviewable changes and update documentation when behavior or architecture changes.

## Safety, privacy, and integrity
- Enforce responder permissions on the server, not only in the UI.
- Never expose reporter personal information or private responder notes in public responses.
- Make resource assignment and resource availability changes atomic.
- Never invent emergency contacts, official instructions, shelter details, or live resource availability. Clearly label fictional demo data.
- Do not claim an incident has been dispatched, assistance is on the way, or a shelter has current capacity unless verified by the actual system.
- Keep secrets out of source control.

## Quality
- Add or update tests for changed behavior.
- Run available tests, lint, type checks, and builds; report exactly what was and was not run.
- Update the relevant README and docs.
- Do not scaffold an application stack until the team confirms the stack in `docs/TECH_STACK.md`.

## Completion report
Summarize changed files, requirements addressed, validation commands/results, setup needs, and remaining limitations.
