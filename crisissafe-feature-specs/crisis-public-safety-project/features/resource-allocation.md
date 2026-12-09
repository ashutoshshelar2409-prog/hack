# Feature Spec — Emergency Resource & Team Allocation

> **Feature group 3** · **Mandatory Module 2** · Tier: **Core**
> Read first: [`../README.md`](../README.md) §2 Module 2, [`../docs/PROJECT_FLOWS.md`](../docs/PROJECT_FLOWS.md) §4, [`../docs/DATA_MODEL.md`](../docs/DATA_MODEL.md).

## 1. Purpose

Give responders one place to see ambulances, fire trucks, and rescue teams, know who is available, assign them to incidents, and keep assignment state and resource availability **consistent**.

## 2. Scope

| Capability | Tier |
|---|---|
| Resource inventory | Core |
| Ambulance / Fire truck / Rescue team management | Core (resource types) |
| Resource availability tracking | Core |
| Resource assignment | Core |
| Resource deployment tracking (assignment status) | Core |
| Team allocation (multi-member teams) | Extended |
| Resource status updates | Core |
| Resource assignment history | Extended |

## 3. Actors

Responder and Admin: view, assign, update. Citizens: at most a public-safe summary (e.g. "resources available: yes/no") if policy allows. Admin: create/edit/retire resources.

## 4. Flows

**Assign:** open incident → load resources → filter by type/availability → pick one → server checks permission and availability → **one transaction**: create `ResourceAssignment` + set resource availability → return authoritative state → refresh incident and resource views.

**Progress:** update assignment `ASSIGNED → EN_ROUTE → ON_SCENE → COMPLETED` (or `CANCELLED`). On `COMPLETED`/`CANCELLED`, apply the documented **release rule** and recompute availability.

**Manage inventory (Admin):** add/edit/deactivate resources; set type, name/call sign, base location text, capacity/crew size.

## 5. Functional requirements

- **RES-01** Directory lists type, name/identifier, availability, base location text, last update time.
- **RES-02** Availability values: `AVAILABLE`, `ASSIGNED`, `UNAVAILABLE`, `MAINTENANCE`.
- **RES-03** Assignment values: `ASSIGNED`, `EN_ROUTE`, `ON_SCENE`, `COMPLETED`, `CANCELLED`.
- **RES-04** Assignment creation and availability update are **atomic**; failure leaves neither half applied.
- **RES-05** A resource cannot hold two active assignments unless the domain rule explicitly allows it.
- **RES-06** Concurrent assignment attempts are serialized (row lock, conditional update, or unique constraint on active assignment).
- **RES-07** The server re-checks availability at assignment time (stale list protection).
- **RES-08** Release rule (proposal): on `COMPLETED`/`CANCELLED`, resource returns to `AVAILABLE` unless it is flagged `MAINTENANCE`/`UNAVAILABLE`.
- **RES-09** Incident status changes do **not** silently alter assignment status or free resources.
- **RES-10** Every assignment/status change writes an audit event (actor, time, from → to).
- **RES-11** History view lists all assignments per resource and per incident.
- **RES-12** Never show a resource as "on its way" unless an assignment with `EN_ROUTE` is actually recorded; do not imply live GPS tracking unless genuinely tracked.

## 6. Data additions

| Entity / field | Purpose |
|---|---|
| `Resource.crew_size`, `Resource.base_location_text`, `Resource.base_lat/lng` (optional) | Team allocation and distance estimates |
| `ResourceAssignment.notes`, `eta_text` (optional, human-entered) | Operational context |
| `ResourceTeamMember` (`resource_id`, `name`, `role`) | Optional team roster |
| Partial unique index on active assignments per resource | Double-allocation protection |

## 7. API sketch

| Method | Route | Access |
|---|---|---|
| GET | `/api/resources?type=&availability=` | Responder (public-safe summary optional) |
| POST | `/api/admin/resources` | Admin |
| PATCH | `/api/resources/{id}` | Responder/Admin (availability) |
| POST | `/api/incidents/{id}/assignments` | Responder |
| PATCH | `/api/assignments/{id}` | Responder |
| GET | `/api/resources/{id}/assignments` | Responder |

## 8. UI requirements

- Resource table with type icon, name, **text** availability badge, last updated.
- On the incident page: "Assigned resources" panel with current assignment status and a "Assign resource" action listing only eligible resources.
- Clear error when a resource became unavailable: show current state, offer alternatives.
- Optional map markers for resources; list always available.

## 9. Edge cases

- Resource goes `MAINTENANCE` while assigned → require explicit responder decision (cancel/reassign); never silently drop.
- Two responders pick the same resource → exactly one succeeds; the other gets a conflict message.
- Multiple resources assigned to one incident is allowed.
- Reassigning: cancel old assignment (release rule) then create new, in one audited flow.

## 10. Acceptance criteria

- [ ] Directory shows ambulances, fire trucks, rescue teams with availability.
- [ ] Assigning links the intended incident and resource by ID.
- [ ] After assignment, resource shows non-available state in all views.
- [ ] Concurrent assignment of the same resource cannot create double allocation.
- [ ] Completing/cancelling releases the resource per the documented rule.
- [ ] Citizen cannot assign or update resources via direct API calls.
- [ ] History shows who assigned what and when.

## 11. Tests

Transaction rollback on failure; concurrency test with parallel requests; permission matrix; release rule; availability synchronization across incident and resource views.

## 12. Links

`incident-reporting.md` · `analytics-admin.md` (utilization) · `location-maps.md` · Star: `star-features/intelligent-resource-allocation.md`.

## 13. Open decisions

- [ ] Can one resource serve multiple incidents (e.g. rescue team)?
- [ ] Final release rule and who can mark `MAINTENANCE`.
- [ ] Is a public availability summary shown to citizens?
