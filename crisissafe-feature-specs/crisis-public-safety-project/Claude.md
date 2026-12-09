# Claude Project Context — Crisis Management & Public Safety

You are working on a connected web application for **Crisis Management & Public Safety** (Track 01). Read this file and `Agent.md` before making changes. `README.md` is the product requirements and acceptance-criteria source.

## Product in one paragraph

Citizens must be able to submit an emergency incident with its type, description, and location, optionally attach an image, follow the permitted progress of the report, and find shelter and safety information. Authorized responders must be able to review incidents, set priority, update status, view available ambulances/fire trucks/rescue teams, assign resources to incidents, and update resource availability and assignment status. The application must connect these features through shared data and clear user journeys.

## Three compulsory modules

1. **Emergency Reporting & Incident Tracking** — citizen incident form; incident dashboard; responder review; priority/status updates; citizen progress view.
2. **Emergency Resource & Team Allocation** — resource directory; availability; responder assignment to incidents; assignment status and availability synchronization.
3. **Evacuation & Public Safety Information** — predefined shelter map or list; address, capacity, facilities, and contact details; disaster-specific evacuation instructions, safety guidelines, and emergency contacts.

Do not omit a module or implement it as a disconnected mock page.

## Main product flow

```text
Citizen submits incident
    -> server validates and stores one incident record
    -> incident appears in responder dashboard
    -> authorized responder reviews and sets priority/status
    -> responder assigns an eligible resource
    -> assignment and resource availability are updated consistently
    -> citizen tracking view reads the updated incident status
    -> citizen can find relevant shelter and safety information
```

## What to inspect first

1. `README.md` — complete requirements, acceptance criteria, build phases.
2. `Agent.md` — engineering, security, privacy, emergency-safety rules.
3. `docs/PROJECT_FLOWS.md` — Mermaid flow diagrams and connected system behavior.
4. `docs/DATA_MODEL.md` — conceptual entities, relationships, suggested state rules.
5. `docs/TECH_STACK.md` — actual technology decisions and unresolved choices.
6. The actual source tree and package/dependency files. Verify the implementation; do not assume docs and code are synchronized.

## Critical engineering rules

- **Inspect before editing.** Identify the current framework, folder conventions, API patterns, schema, tests, and runtime commands.
- **Do not invent the stack.** The original brief does not prescribe one. `docs/TECH_STACK.md` distinguishes confirmed decisions from proposals.
- **Keep one source of truth.** A citizen submission, responder queue, and tracking view must refer to the same persisted incident ID.
- **Enforce permissions on the backend.** A hidden frontend control is not a security boundary.
- **Keep state concepts separate.** Incident priority, incident status, assignment status, and resource availability are distinct fields/concepts.
- **Use atomic allocation.** Assignment creation and resource availability updates must succeed or fail together. Prevent invalid concurrent/double allocation.
- **Protect personal data.** Public views must not leak reporter contact details, private notes, or private attachment URLs.
- **Treat uploads as untrusted.** Validate file type/size and use safe storage keys.
- **Do not fabricate safety data.** No made-up emergency numbers, shelters, capacity, official evacuation guidance, or live resource claims. Mark demo data.
- **Design for stressful use.** Mobile-first, plain language, accessible controls, explicit errors, and a list alternative to maps.
- **Do not over-engineer.** A modular monolith, one database, predefined locations, and sample data are sufficient for the initial scope unless the repository or user establishes otherwise.

## Working method

For every task:

1. Restate the affected behavior internally as an actor → action → data → permission → outcome flow.
2. Trace UI → API → authorization → validation → domain service → database → refreshed view.
3. Identify edge cases, privacy implications, and related screens.
4. Implement the smallest coherent change using existing repository patterns.
5. Add/update tests for happy path, invalid input, unauthorized access, and data consistency.
6. Run available tests, lint, type check, and build commands; report anything not run.
7. Update the relevant Markdown docs if behavior, schema, API, or technology decisions changed.

## Expected response after coding

Provide a concise report with:

- Summary of behavior implemented.
- Files changed.
- Affected user journey and compulsory module(s).
- API/schema/environment changes, if any.
- Tests and commands run, with actual results.
- Remaining assumptions, limitations, or manual setup.

Never claim a feature is implemented or verified unless you inspected and tested the corresponding code. If the user asks only for analysis or planning, do not modify source code unnecessarily.
