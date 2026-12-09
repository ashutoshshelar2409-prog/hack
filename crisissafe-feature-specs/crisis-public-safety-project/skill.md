# Skill: Implement and Maintain the Crisis Management & Public Safety App

## Skill purpose

Use this workflow when building, reviewing, extending, debugging, or testing this project. The result must be a connected public-safety application, not a set of isolated screens.

## Trigger tasks

- Create or modify an incident reporting flow.
- Build incident dashboards, tracking, priority, or status updates.
- Add resources, rescue teams, or incident allocation.
- Add shelters, evacuation instructions, safety guidance, or emergency contacts.
- Connect data across citizen and responder views.
- Review architecture, security, data model, tests, or documentation.

## Required context

Before acting, read:

- `README.md` — product purpose, mandatory scope, acceptance criteria.
- `Agent.md` — cross-agent engineering and safety rules.
- `docs/PROJECT_FLOWS.md` — expected user and system flows.
- `docs/DATA_MODEL.md` — conceptual entities and proposed states.
- `docs/TECH_STACK.md` — confirmed stack and unresolved choices.

Then inspect the actual repository. Documentation does not prove that a feature is implemented.

## Standard procedure

### Step 1 — Classify the task

Classify the request as one or more of:

- `incident-reporting`
- `incident-operations`
- `resource-allocation`
- `shelter-directory`
- `safety-guidance`
- `authentication-and-permissions`
- `data-model-or-api`
- `integration-or-quality`
- `documentation`

Identify which of the three mandatory modules are affected.

### Step 2 — Trace the complete flow

For each affected feature, trace:

`User action → UI/form → request/API → authorization → validation → domain logic → persistence → response → refreshed UI`

For resource allocation, also trace:

`Assignment created/updated → resource availability recalculated → incident and resource dashboards refreshed`

For incident status changes, trace:

`Responder update → server-side permission check → persisted incident status → citizen tracking projection`

Do not stop at the frontend. Verify the data path end to end.

### Step 3 — Define behavior before implementation

Write down:

- Actor and permission.
- Required and optional inputs.
- Validation rules.
- Success response and user feedback.
- Failure states.
- Data created or updated.
- Other screens that must reflect the change.
- Tests that prove the behavior.

If a requirement is ambiguous, follow existing repository behavior where safe and identify the assumption in the completion report. Do not invent official safety data.

### Step 4 — Implement

- Follow the stack and patterns already used in the repository.
- Reuse existing components, services, schemas, and API clients.
- Keep business rules out of UI-only code.
- Validate on both client and server where applicable.
- Use transactions for related writes that must succeed or fail together.
- Keep permissions enforced by the backend.
- Keep public response payloads privacy-safe.

### Step 5 — Verify

Run the relevant tests and available quality checks. At minimum, verify:

- Expected user can complete the happy path.
- Missing/invalid input is rejected.
- Unauthorized user is rejected.
- Failure leaves data in a consistent state.
- Connected views show the same latest persisted information.
- Mobile layout and keyboard-accessible interaction remain usable.

### Step 6 — Update documentation

Update the relevant files when implementation changes:

- `README.md` for product scope, setup, or acceptance changes.
- `docs/PROJECT_FLOWS.md` for changed user/system flows.
- `docs/DATA_MODEL.md` for entity, relationship, or state changes.
- `docs/TECH_STACK.md` for new/changed technologies and commands.
- `Agent.md` or `Claude.md` only when agent operating rules materially change.

## Feature-specific playbooks

### A. Incident reporting

1. Render a short form with incident type, description, and location as required fields.
2. Make image upload optional.
3. Validate required fields and attachment constraints on the server.
4. Persist one incident record and return a stable reference.
5. Display a clear confirmation only after persistence succeeds.
6. Ensure the incident appears in responder operations and is accessible through the permitted tracking flow.

**Do not:** expose private reporter fields publicly, accept arbitrary status values, or treat a client-side success message as proof of storage.

### B. Incident operations

1. Retrieve the operational queue for an authorized responder.
2. Show meaningful filters and readable status/priority labels.
3. Load the selected incident's current persisted details.
4. Validate and save priority/status changes on the server.
5. Record actor and timestamp for important changes.
6. Refresh all affected projections, including the permitted citizen tracking view.

**Do not:** create a second incident copy for the dashboard or use priority and status interchangeably.

### C. Resource allocation

1. Read eligible resources and their current state.
2. Confirm the responder has assignment permission.
3. Validate that the resource is eligible and not already committed to an incompatible active assignment.
4. Create/update the assignment and resource availability atomically.
5. Return the authoritative updated assignment and resource state.
6. Reflect the result in both incident and resource dashboards.
7. Define explicit release behavior for completed/cancelled assignments.

**Do not:** update only the UI or update the assignment without synchronizing availability.

### D. Shelters and safety guidance

1. Retrieve only known shelter and guidance records.
2. Display address, capacity, facilities, and contact details for each shelter.
3. Provide a map or a usable list; do not make a map the only way to access details.
4. Organize instructions by disaster type.
5. Identify missing or unverified fields; never fill them with guesses.
6. Mark seeded content as sample data.

**Do not:** invent official directions, phone numbers, shelter capacity, or availability.

## Definition of a successful task

A task is complete only when:

- The requested behavior works across the full user-to-data flow.
- Relevant authorization, validation, privacy, and consistency rules are enforced.
- Relevant automated checks pass, or failed/unavailable checks are disclosed.
- Connected screens use the same canonical records.
- Documentation is updated when the design or behavior changed.
- The final report clearly separates implemented, tested, and still-assumed behavior.

## Output format for an agent's completion report

```text
Task:
Affected module(s):
User journey changed:
Implementation summary:
Files changed:
Data/API changes:
Security and privacy considerations:
Tests/checks run:
Results:
Known limitations / remaining decisions:
```
