# CrisisSafe — Feature Specifications

Per-feature specifications derived from the project docs ([`../README.md`](../README.md), [`../Agent.md`](../Agent.md), [`../Claude.md`](../Claude.md), [`../docs/`](../docs/)). Each file is written so a coding agent or teammate can implement and test one feature area without guessing.

> **Reading order for agents:** `../README.md` → `../Agent.md` → this index → the feature file you are changing → `../docs/DATA_MODEL.md` / `../docs/TECH_STACK.md`.
> Specs are **proposals** until confirmed; they do not claim anything is implemented. Where a spec conflicts with `Agent.md` safety rules, `Agent.md` wins.

## Tiers

| Tier | Meaning |
|---|---|
| **Core** | Required by the supplied brief (three mandatory modules) |
| **Extended** | Useful additions beyond the brief |
| **Star** | AI/ML differentiators; advisory only, behind feature flags |

## Feature map

| # | Feature group | Spec file | Tier | Module |
|---|---|---|---|---|
| 1 | Authentication & User Management | [`authentication.md`](authentication.md) | Core + Extended | All |
| 2 | Emergency Reporting & Incident Tracking | [`incident-reporting.md`](incident-reporting.md) | Core | 1 |
| 3 | Emergency Resource & Team Allocation | [`resource-allocation.md`](resource-allocation.md) | Core | 2 |
| 4 | Evacuation & Public Safety | [`evacuation-public-safety.md`](evacuation-public-safety.md) | Core | 3 |
| 5 | Location Intelligence & Maps | [`location-maps.md`](location-maps.md) | Extended | 1–3 |
| 6 | Notifications & Communication | [`notifications.md`](notifications.md) | Extended | 1–3 |
| 7 | Analytics & Administration | [`analytics-admin.md`](analytics-admin.md) | Extended | Ops |
| 8 | AI & ML (shared rules, architecture, data) | [`ai-ml-overview.md`](ai-ml-overview.md) | Star | — |
| 9 | Additional Features | [`additional-features.md`](additional-features.md) | Extended | Cross-cutting |

### ★ Star features

| # | Star feature | Spec file | Module |
|---|---|---|---|
| 1 | AI Incident Classification (+ Natural Language Incident Analysis) | [`star-features/ai-incident-classification.md`](star-features/ai-incident-classification.md) | 1 |
| 2 | ML Severity Prediction | [`star-features/ml-severity-prediction.md`](star-features/ml-severity-prediction.md) | 1 |
| 3 | Disaster Image Analysis (+ Fire/Smoke, Flood detection) | [`star-features/disaster-image-analysis.md`](star-features/disaster-image-analysis.md) | 1 |
| 4 | Emergency Hotspot Detection (+ Clustering, Heatmaps) | [`star-features/emergency-hotspot-detection.md`](star-features/emergency-hotspot-detection.md) | Analytics |
| 5 | Intelligent Resource Allocation (+ Demand Prediction) | [`star-features/intelligent-resource-allocation.md`](star-features/intelligent-resource-allocation.md) | 2 |
| 6 | Smart Shelter Recommendation | [`star-features/smart-shelter-recommendation.md`](star-features/smart-shelter-recommendation.md) | 3 |
| 7 | Duplicate Incident Detection | [`star-features/duplicate-incident-detection.md`](star-features/duplicate-incident-detection.md) | 1 |

The *Multilingual AI Safety Assistant* is a stretch item described in `ai-ml-overview.md` §8.

## Cross-feature dependencies

```mermaid
flowchart LR
  AUTH[authentication] --> INC[incident-reporting]
  AUTH --> RES[resource-allocation]
  INC --> RES
  INC --> NOT[notifications]
  RES --> NOT
  INC --> MAP[location-maps]
  SAF[evacuation-public-safety] --> MAP
  INC --> ANA[analytics-admin]
  RES --> ANA
  SAF --> ANA
  INC --> S1[★ Classification]
  S1 --> S2[★ Severity]
  INC --> S3[★ Image analysis]
  S3 --> S2
  INC --> S7[★ Duplicate detection]
  S7 --> S4[★ Hotspots]
  MAP --> S4
  S2 --> S5[★ Resource allocation AI]
  RES --> S5
  SAF --> S6[★ Shelter recommendation]
  S4 --> S6
  ADD[additional-features] -.-> INC & SAF
```

## Suggested build order

| Phase | Build | Gate |
|---|---|---|
| 1 | `authentication` (roles) → `incident-reporting` | Report → queue → priority/status → tracking works |
| 2 | `resource-allocation` | Atomic assignment keeps availability consistent |
| 3 | `evacuation-public-safety` (list first) | Shelters, guidance, contacts public |
| 4 | `location-maps`, `notifications` (in-app), `additional-features` (112, responsive, drafts) | Map optional; list always works |
| 5 | `analytics-admin` | Metric definitions confirmed |
| 6 | `ai-ml-overview` foundations (AiSuggestion, flags, feedback) | AI off ⇒ core unchanged |
| 7 | Star: Duplicate → Classification → Image → Severity → Hotspots → Resource AI → Shelter recommendation | Each passes its acceptance list |

## Consolidated data additions (summary)

`IncidentEvent`, `IncidentAttachment`, `IncidentLink`, `Incident.reference/location_*/duplicate_of`, `ResponderProfile`, `PasswordResetToken`, `ResourceTeamMember`, `EmergencyContact`, `ShelterOccupancyLog`, `ShelterFlag`, `Notification`, `NotificationPreference`, `Announcement`, `Broadcast`, `SystemConfig`, `ReportRun`, `ExportJob`, `AiSuggestion`, `AiModelVersion`, `AiFeedback`, `AiJob`, `HotspotRun`, `IncidentCluster(+Member)`, `DemandForecast`, `ResourceTypeMapping`. Details are in each spec; reconcile with `../docs/DATA_MODEL.md` before writing migrations.

## Rules that apply to every feature

1. One canonical record per entity; views read shared data.
2. Authorization is enforced on the server.
3. Priority ≠ status ≠ assignment status ≠ resource availability.
4. Public views are privacy-safe projections.
5. Never fabricate emergency numbers, shelters, capacities, guidance, or live resource claims; label demo data.
6. AI is advisory, labelled, reversible, and optional.
7. Maps are optional; a list alternative always exists.
8. Status/priority are never conveyed by color alone.
9. Update the docs when behavior, schema, API, or stack decisions change.
