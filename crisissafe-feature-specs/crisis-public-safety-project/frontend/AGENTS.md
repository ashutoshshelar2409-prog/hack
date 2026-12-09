# Frontend Agent Instructions

Read the parent `../Agent.md`, `../README.md`, and `../docs/PROJECT_FLOWS.md` before implementing UI.

- Follow the framework and conventions actually selected in `../docs/TECH_STACK.md`; do not introduce a framework independently.
- Build accessible, responsive citizen and responder experiences with plain language suitable for stressful situations.
- Include loading, empty, validation, success, and failure states.
- Citizen pages must not expose private reporter data, responder-only notes, or privileged controls.
- Treat client-side validation as a usability aid; the backend remains authoritative.
- Every incident status and priority must have a text label, not color alone.
- Shelter browsing must have a usable list alternative even if a map is later added.
- Do not show fake live tracking, fabricated shelter capacity, or unverified emergency contacts.
- Keep forms keyboard accessible with labels, visible focus, and actionable error messages.
- Add tests using the test tools already present in the repository.
