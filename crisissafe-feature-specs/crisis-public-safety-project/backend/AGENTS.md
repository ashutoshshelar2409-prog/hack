# Backend Agent Instructions

Read the parent `../Agent.md`, `../README.md`, and `../docs/DATA_MODEL.md` before implementing backend behavior.

- Follow only the confirmed stack in `../docs/TECH_STACK.md` and existing repository conventions.
- Validate and normalize all untrusted input at the server boundary.
- Enforce authentication and authorization for every responder-only operation.
- Keep domain rules in reusable services/modules rather than duplicating them in request handlers.
- Use stable IDs and explicit relationships for incidents, resources, assignments, shelters, and users.
- Make assignment creation and resource availability updates one atomic transaction; protect against concurrent double allocation.
- Return privacy-safe public DTOs/projections. Never expose reporter contact details, internal notes, private attachment keys, or audit metadata publicly.
- Keep priority, incident status, assignment status, and resource availability as separate concepts.
- Store secrets in environment variables; document variable names in the example environment file without real values.
- Do not invent emergency information or present sample records as operational data.
- Add tests for validation, authorization, privacy, and data-integrity behavior.
