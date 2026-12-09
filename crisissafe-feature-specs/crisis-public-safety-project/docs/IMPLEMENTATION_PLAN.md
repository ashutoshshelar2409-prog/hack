# CrisisSafe Implementation Plan

**Status:** Planning baseline created; application implementation is waiting on a confirmed technology stack.

## Repository assessment

The repository currently contains a project specification and planning documents under `crisissafe-feature-specs/crisis-public-safety-project/`. No frontend application, backend application, package manifest, database migration, or automated test suite was found in the inspected project tree.

Existing project requirements and conceptual data flows are retained. The proposed data model and workflow states remain proposals until confirmed.

## Delivery sequence

### Phase 0 — Foundation
- [x] Inspect repository and existing project brief.
- [x] Add repository-wide and module-specific agent instructions.
- [x] Record the implementation status and dependency on stack confirmation.
- [ ] Confirm frontend, backend, database, authentication, and deployment choices.
- [ ] Create application scaffold and reproducible local setup.

### Phase 1 — Public foundation
- [ ] Shared application shell and navigation.
- [ ] Public safety information and shelter directory using clearly labelled demo records.
- [ ] Accessibility and responsive layout baseline.

### Phase 2 — Incident reporting and tracking
- [ ] Incident submission with required type, description, and location.
- [ ] Optional, safely validated image attachment.
- [ ] Persisted incident reference and citizen-safe tracking view.
- [ ] Responder incident queue and protected priority/status updates.

### Phase 3 — Resource allocation
- [ ] Resource directory and availability states.
- [ ] Protected assignment workflow linked by stable IDs.
- [ ] Atomic assignment/resource availability updates.
- [ ] Assignment history and lifecycle rules.

### Phase 4 — Quality and release preparation
- [ ] Authorization and privacy tests.
- [ ] Validation and concurrency tests.
- [ ] End-to-end tests for all three connected modules.
- [ ] Setup, API, data model, and deployment documentation.
- [ ] Verify build and all available quality checks.

## Architecture guardrails

- Start with a modular monolith unless the selected stack or team constraints justify another design.
- Keep incident, resource/assignment, and public-safety domains separate but connected through persisted IDs.
- A shelter list is acceptable for the first version; a map is optional.
- Refresh/polling is acceptable initially; realtime infrastructure is not required by the brief.
- Use fictional demo data only and label it clearly.
- Never describe the app as a verified emergency dispatch service.

## Decision required before scaffold

The existing `docs/TECH_STACK.md` intentionally has no confirmed framework or database. The project agent instructions prohibit scaffolding an empty repository around an unapproved stack. Confirm the stack before Phase 0 can be completed.
