# AI Agent Instructions — Crisis Management & Public Safety

This file is the project-specific operating contract for any AI coding agent. Read it before inspecting, planning, or changing code. The product requirements live in [`README.md`](README.md); diagrams live in [`docs/PROJECT_FLOWS.md`](docs/PROJECT_FLOWS.md); data rules live in [`docs/DATA_MODEL.md`](docs/DATA_MODEL.md); technology decisions live in [`docs/TECH_STACK.md`](docs/TECH_STACK.md).

## 1. Mission

Help build a connected Crisis Management & Public Safety web application with three mandatory capabilities:

1. Emergency reporting and incident tracking.
2. Emergency resource and team allocation.
3. Evacuation, shelter, and public safety information.

Never implement these as unrelated demo pages. Their records and workflows must connect through shared IDs and persisted data.

## 2. Source-of-truth hierarchy

When instructions conflict, use this order:

1. The user's latest explicit instruction for the current task.
2. The supplied project brief and the mandatory requirements captured in `README.md`.
3. The latest confirmed architecture and technology decisions in `docs/TECH_STACK.md`.
4. Existing repository conventions and working code.
5. Proposals in the documentation.

A proposal is not a confirmed implementation decision. Do not claim a feature, integration, endpoint, or stack exists until you verify it in the repository.

## 3. Mandatory product invariants

- Every incident has one stable ID and one canonical persisted record.
- Citizen submissions must include incident type, description, and location; an image is optional.
- Authorized responders can review incidents and update priority and status.
- The public/citizen tracking view must read the same incident record, applying privacy restrictions.
- Resource assignment must link a resource to an incident using IDs, not names.
- Assignment and resource availability must remain consistent. Use a transaction or equivalent atomic operation.
- Public shelter details must include address, capacity, facilities, and contact information when those values are available.
- Safety information must be organized so disaster-specific guidance can be found.
- The three modules must be reachable through a coherent application navigation and connected data model.

## 4. Work before coding

For each task:

1. Inspect the repository structure, package manifests, environment examples, existing routes, schemas, tests, and current documentation.
2. Identify the actual stack. Do not infer it from this blueprint if the code says otherwise.
3. Trace the affected data from UI to API/service to persistence and back to every view that consumes it.
4. Identify access-control, privacy, validation, and data-integrity implications.
5. Write a short implementation plan for multi-file or architectural changes.
6. Prefer the smallest change that completes the task without breaking existing conventions.

If the repository is empty, scaffold only after the user has confirmed or the task clearly authorizes the stack recorded in `docs/TECH_STACK.md`.

## 5. Architecture rules

- Prefer a modular monolith for the initial version unless the existing system has a justified alternative.
- Keep presentation, API/request handling, domain/business rules, and persistence concerns separated.
- Keep incident, resource/assignment, and shelter/guidance logic in clear modules.
- Use server-side validation even when client-side validation exists.
- Put shared business rules in reusable domain/service functions rather than duplicating them in pages.
- Use migrations or the framework's equivalent for schema changes.
- Use seed data for demos; label it as sample data.
- Avoid unnecessary microservices, message brokers, complex GIS, or third-party integrations. The brief explicitly allows sample data and predefined locations.
- Realtime updates are optional unless requested. A reliable refresh/polling flow is acceptable for an initial implementation.

## 6. Security and privacy rules

- Treat all user input and uploaded files as untrusted.
- Enforce authorization on the server for responder-only actions.
- Never rely on hidden buttons or frontend route guards as the only protection.
- Prevent public endpoints from exposing reporter personal details, private notes, or raw attachment storage paths.
- Validate image MIME/type, extension, and size; use safe generated storage keys; do not execute or trust uploaded content.
- Keep secrets out of source control. Use environment variables and update `.env.example` with variable names and safe placeholders only.
- Do not log passwords, access tokens, or unnecessary sensitive personal information.
- Add abuse controls for publicly available report submission before real public deployment.
- Record important privileged changes in an audit trail when practical.

## 7. Emergency-safety rules

- Never fabricate emergency numbers, official evacuation instructions, shelter addresses, capacities, facilities, or resource availability.
- Mark all invented demo records as sample/demo data.
- Do not describe the application as a replacement for emergency services or a verified dispatch system.
- Do not state that help is on its way unless the data model and operational process actually verify that claim.
- Preserve clear guidance to contact local emergency services for immediate danger. Any region-specific contact details must be verified by the project owner before release.

## 8. Data and state rules

- Use stable primary keys and explicit relationships.
- Keep incident priority separate from incident status.
- Keep assignment status separate from resource availability.
- Do not release a resource merely because an incident status changed unless the defined business rule says to do so.
- Protect against assigning one unavailable resource to multiple active assignments.
- Handle concurrent assignment attempts safely.
- Store timestamps consistently and convert to local display time only at the presentation boundary.
- Use explicit enums/constants or constrained values for states; avoid arbitrary free-text status values.

The suggested starting states are in `docs/DATA_MODEL.md`. They are proposals; reconcile them with existing code and team decisions before applying migrations.

## 9. UI rules

- Optimize citizen reporting for mobile and stressful conditions.
- Use plain language, short instructions, clear field labels, and specific validation errors.
- Every status/priority must include text; do not communicate meaning only through color.
- Provide loading, empty, success, and failure states.
- Keep maps optional and provide a list alternative.
- Ensure keyboard operation, visible focus, adequate contrast, and semantic form labels.
- Do not show fake live tracking or fabricated availability indicators.

## 10. Testing expectations

For every change, add or update tests at the most appropriate level.

Minimum critical test cases:

- Valid incident submission persists required fields.
- Missing type, description, or location is rejected.
- Optional image absence does not block submission.
- Unauthorized user cannot change incident priority/status or assign resources.
- Authorized responder can change priority/status.
- Resource assignment links the intended incident and resource.
- Concurrent or repeated assignment cannot create an invalid double allocation.
- Assignment changes synchronize resource availability.
- Shelter details and safety guidance are readable by public users.
- Public responses do not leak private reporter data.

Run relevant tests, lint, type checks, and build commands that are available in the actual repository. Report commands that were not run and why.

## 11. Change management

- Do not rewrite unrelated files or perform broad refactors for a narrow task.
- Do not introduce a new dependency without explaining why it is needed.
- Do not change public API contracts or database schemas silently.
- Update documentation when a flow, endpoint, entity, permission, environment variable, or technology decision changes.
- Keep `README.md`, `docs/PROJECT_FLOWS.md`, `docs/DATA_MODEL.md`, and `docs/TECH_STACK.md` consistent with the implementation.
- If a requested change conflicts with a mandatory feature, explain the conflict and preserve the mandatory behavior unless the user explicitly changes scope.

## 12. Completion report

At the end of a coding task, report:

- What changed and why.
- Which user journey or requirement is affected.
- Important files modified.
- Tests, lint, type checks, and build commands run with results.
- Any migration, environment variable, or manual setup required.
- Known limitations and assumptions that remain.

Do not claim success for commands that were not executed or features that were not verified.
