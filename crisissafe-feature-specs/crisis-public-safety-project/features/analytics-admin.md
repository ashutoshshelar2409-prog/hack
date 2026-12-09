# Feature Spec — Analytics & Administration

> **Feature group 7** · Supports operations oversight · Tier: **Extended**
> Read first: [`../docs/DATA_MODEL.md`](../docs/DATA_MODEL.md), `incident-reporting.md`, `resource-allocation.md`.

## 1. Purpose

Give admins (and permitted responders) accurate operational statistics and the controls to manage users and system configuration.

## 2. Scope

| Capability | Notes |
|---|---|
| Total / active incident statistics | Counts; active = not `RESOLVED`/`CLOSED` |
| Incident category analytics | Counts per type |
| Priority distribution | Counts per priority |
| Average response time | Defined below |
| Incident resolution statistics | Resolution rate, time to resolve |
| Resource utilization analytics | Time assigned vs available |
| Shelter occupancy tracking | Needs verified occupancy updates |
| Geographic incident analytics | By area/zone; heatmap |
| Daily / weekly / monthly reports | Generated summaries, exportable |
| User management | Admin |
| System configuration | Admin |

## 3. Metric definitions (confirm with team)

| Metric | Proposed definition |
|---|---|
| Time to acknowledge | `first status ≠ SUBMITTED` timestamp − `created_at` |
| Time to first assignment | first `ResourceAssignment.assigned_at` − `created_at` |
| Time to on-scene | first `ON_SCENE` timestamp − `created_at` |
| Average response time | Mean of *time to acknowledge* (or time to first assignment — choose one and label it) |
| Resolution time | `RESOLVED` timestamp − `created_at` |
| Resource utilization | Σ active assignment duration ÷ observed period per resource |
| Shelter occupancy % | `current_occupancy ÷ stated capacity`, only when `occupancy_updated_at` is fresh |

Always display the definition and the time window beside the number.

## 4. Functional requirements

- **ANA-01** Dashboards read from the canonical tables (or clearly derived aggregates); no separate hand-maintained copies.
- **ANA-02** Filters: date range, type, priority, area; defaults to last 7 days.
- **ANA-03** Charts always have a table/text alternative and labelled axes.
- **ANA-04** Reports (daily/weekly/monthly) can be generated on demand and optionally scheduled; export CSV (see `additional-features.md`).
- **ANA-05** Statistics exclude `is_demo` records unless a "include demo data" toggle is on.
- **ANA-06** Aggregations suppress tiny cells (e.g. fewer than N incidents per small area) in anything shared beyond admins.
- **ANA-07** User management: list/search users, change role, activate/deactivate, view last login; all changes audited.
- **ANA-08** System configuration (admin only, audited): incident types, priority labels, resource types, facility vocabulary, timezone, upload limits, emergency numbers, feature flags (AI features on/off), alert thresholds.
- **ANA-09** Shelter occupancy updates record who, when, and the value; stale values are flagged.
- **ANA-10** Empty states: "No incidents in this period", not zeros presented as success.

## 5. Data additions

| Entity | Purpose |
|---|---|
| `SystemConfig` (`key`, `value`, `updated_by`, `updated_at`) | Configurable settings |
| `ReportRun` (`type`, `period_start`, `period_end`, `generated_by`, `file_key`) | Report history |
| `ShelterOccupancyLog` (`shelter_id`, `occupancy`, `recorded_by`, `recorded_at`) | Occupancy tracking |
| Derived views / materialized aggregates | Performance |

## 6. API sketch

| Method | Route | Access |
|---|---|---|
| GET | `/api/admin/analytics/summary?from=&to=` | Admin / permitted responder |
| GET | `/api/admin/analytics/incidents-by-type` | Admin |
| GET | `/api/admin/analytics/response-times` | Admin |
| GET | `/api/admin/analytics/resource-utilization` | Admin |
| GET | `/api/admin/analytics/geo` | Admin |
| POST | `/api/admin/reports` | Admin |
| GET/PATCH | `/api/admin/users`, `/api/admin/config` | Admin |
| POST | `/api/shelters/{id}/occupancy` | Authorized |

## 7. UI requirements

KPI cards (total, active, avg response time, resolved today); charts for category and priority; time-series; resource utilization table; shelter occupancy table with "last updated"; config forms with validation and change confirmation.

## 8. Edge cases

No data in period → empty state. Incidents never acknowledged → excluded from average but counted separately ("unacknowledged"). Timezone boundaries → use configured timezone for day buckets. Config change that would break live data (removing a used incident type) → deactivate rather than delete.

## 9. Acceptance criteria

- [ ] Total and active incident counts match the incident list for the same filters.
- [ ] Average response time shows its definition and sample size.
- [ ] Priority/category distributions sum to total.
- [ ] Resource utilization reflects assignment history.
- [ ] Reports can be generated and exported for a chosen period.
- [ ] Non-admins cannot access admin analytics/config via direct API calls.
- [ ] Config and role changes are audit-logged.

## 10. Open decisions

- [ ] Final response-time definition.
- [ ] Who (besides admin) can see analytics.
- [ ] Scheduled report delivery (in-app vs email).
