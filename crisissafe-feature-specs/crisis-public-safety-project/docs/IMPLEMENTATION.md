# Implementation Documentation — CrisisSafe (Crisis Management & Public Safety)

> **Track 01 — Crisis Management & Public Safety**  
> **Document purpose:** Consolidated engineering and implementation guide synthesized from [`README.md`](../README.md), [`Agent.md`](../Agent.md), [`Claude.md`](../Claude.md), [`skill.md`](../skill.md), [`docs/`](.), and all specifications in [`features/`](../features/README.md).  
> **Project status:** Stack Confirmed — Ready for Phase 0 Scaffolding (see [`TECH_STACK.md`](TECH_STACK.md) for confirmed technologies; no application source code exists in the repo yet).

---

## 1. Source-of-Truth & Non-Negotiable Rules

When implementing any part of CrisisSafe, resolve conflicts using the hierarchy in [`Agent.md`](../Agent.md):
1. User's latest explicit instruction.
2. Project brief & mandatory requirements in [`README.md`](../README.md).
3. Confirmed technology decisions in [`TECH_STACK.md`](TECH_STACK.md).
4. Existing repository conventions and working code.
5. Proposals in `docs/` and `features/`.

### Mandatory Product Invariants
- **Connected single source of truth:** Every incident, resource, assignment, shelter, and guidance item has one canonical persisted record and stable ID. Never build disconnected mock pages or duplicate copies across citizen and responder views.
- **Three compulsory modules:**
  1. **Module 1 — Emergency Reporting & Incident Tracking** ([`incident-reporting.md`](../features/incident-reporting.md))
  2. **Module 2 — Emergency Resource & Team Allocation** ([`resource-allocation.md`](../features/resource-allocation.md))
  3. **Module 3 — Evacuation & Public Safety Information** ([`evacuation-public-safety.md`](../features/evacuation-public-safety.md))
- **Server-side authorization:** Hiding UI buttons is not security. Every privileged route must verify role and permissions on the server.
- **State separation:** Keep `Incident.priority`, `Incident.status`, `ResourceAssignment.assignment_status`, and `Resource.availability_status` strictly independent.
- **Atomic resource allocation:** Creating/updating a `ResourceAssignment` and updating `Resource.availability_status` must execute in a single database transaction with concurrency protection against double allocation.
- **Privacy-safe public views:** Public and citizen-tracking endpoints must never expose reporter contact details, internal responder notes, or raw attachment storage paths.
- **Emergency-information safety:** Never fabricate emergency numbers, shelter addresses, capacities, occupancy, or official guidance. Label all seeded/demo records with `is_demo` / "Sample data", and never imply help is on the way unless an `EN_ROUTE` assignment is actually persisted.

---

## 2. System Architecture

### 2.1 Confirmed Stack & Modular Monolith Structure
Build a **modular monolith** using the confirmed stack from [`TECH_STACK.md`](TECH_STACK.md):
- **Frontend:** Next.js (TypeScript / React) with Clerk client SDK and Leaflet (OpenStreetMap tiles + `Leaflet.heat` for Hotspot Detection).
- **Backend:** Python + FastAPI (REST + OpenAPI), verifying Clerk JWTs server-side and enforcing RBAC.
- **Database:** Neon (Serverless PostgreSQL) with relational transactions and migrations (e.g., SQLAlchemy + Alembic).
- **File Storage:** Supabase Storage (private bucket + signed URLs for optional incident images).
- **Geocoding:** Public Nominatim (OSM) proxied through FastAPI with `GeocodeCache` and debounced UI requests to respect the 1 request/second rate limit.

Avoid microservices, message brokers, or complex GIS until a concrete need is proven.

```mermaid
flowchart TB
    subgraph Clients[Client Layer — Mobile-First & Accessible]
        PUB[Public / Citizen Web UI]
        RESP[Responder Dashboard]
        ADM[Admin Console]
    end

    subgraph App[Application & Security Boundary]
        GW[Routes / Controllers]
        AUTH[AuthN & RBAC Policy Layer]
        VAL[Server-Side Validation & Normalization]
    end

    subgraph CoreModules[Core Domain Modules]
        INC[Incident Service]
        RES[Resource & Assignment Service]
        SAFE[Shelter & Safety Guidance Service]
    end

    subgraph ExtendedModules[Extended & Advisory Modules]
        GEO[Geo / Map Abstraction]
        NOTIF[Notification & Broadcast Service]
        ANA[Analytics & Export Service]
        AI[AI Advisory Pipeline — Feature Flagged]
    end

    subgraph Persistence[Persistence Layer]
        DB[(Relational Database + Migrations)]
        FILES[(Private Attachment Storage)]
        AUDIT[(AuditEvent Log)]
    end

    PUB & RESP & ADM --> GW
    GW --> AUTH --> VAL
    VAL --> INC & RES & SAFE & GEO & NOTIF & ANA
    INC & RES & SAFE & NOTIF & ANA <--> DB
    INC --> FILES
    INC & RES & AUTH & ANA --> AUDIT
    INC -. async .-> AI
    AI -. AiSuggestion .-> DB
```

### 2.2 Logical Backend Request Pipeline
Every API handler should follow this execution order (using the chosen framework's idiomatic equivalents):
1. **Route / Controller** — parse request, extract idempotency key if present.
2. **Authentication** — verify session/token (when required; fail closed on expired sessions).
3. **Authorization (RBAC)** — enforce role policy (`CITIZEN`, `RESPONDER`, `ADMIN`) on the server.
4. **Validation & Normalization** — validate types, lengths, enums, MIME/file sizes; reject invalid input with field-level errors.
5. **Domain Service** — execute business rules (status transitions, release rules, privacy projections).
6. **Transaction** — wrap multi-record mutations (e.g., assignment + resource availability) in an atomic transaction.
7. **Audit & Events** — write `AuditEvent` and `IncidentEvent`, then emit domain events to `Notification` and async `AI` queues (external channel/AI failures must never roll back core persistence).
8. **Response DTO** — return role-appropriate projection (strip private fields for public/citizen views).

---

## 3. Consolidated Data Model & Schema Blueprint

Reconcile this consolidated model with [`DATA_MODEL.md`](DATA_MODEL.md) and confirm exact column types in [`TECH_STACK.md`](TECH_STACK.md) before writing migrations.

### 3.1 Core Entities (Required for MVP)

| Entity | Key Fields & Constraints | Rules |
|---|---|---|
| `User` | `id` (PK), `display_name`, `email` (unique), `password_hash`, `role` (`CITIZEN` \| `RESPONDER` \| `ADMIN`), `is_active`, `preferred_language`, `notification_prefs`, `created_at` | Slow salted password hash; deactivation invalidates active sessions immediately; last admin cannot be deactivated. |
| `Incident` | `id` (PK), `reference` (unique, non-sequential), `reporter_id` (nullable FK), `incident_type`, `description`, `location_text`, `latitude`, `longitude`, `location_accuracy_m`, `location_source` (`GPS` \| `MAP_PIN` \| `ADDRESS` \| `TEXT`), `location_verified` (`VERIFIED` \| `MISMATCH` \| `UNVERIFIED`), `priority` (`LOW` \| `MEDIUM` \| `HIGH` \| `CRITICAL`), `status` (`SUBMITTED` \| `UNDER_REVIEW` \| `ACKNOWLEDGED` \| `IN_PROGRESS` \| `RESOLVED` \| `CLOSED`), `reviewed_by` (FK), `duplicate_of` (nullable FK), `idempotency_key` (unique nullable), `version` (optimistic lock), `is_demo`, `created_at`, `updated_at` | `incident_type`, `description`, `location_text` required. `priority` and `status` are independent. Store timestamps in UTC; convert at UI boundary. |
| `IncidentAttachment` | `id` (PK), `incident_id` (FK), `storage_key`, `mime`, `size`, `created_at` | Optional upload. Validate MIME/extension/size; generate safe `storage_key`; never expose raw paths publicly; strip EXIF for public copies. |
| `IncidentEvent` | `id` (PK), `incident_id` (FK), `type`, `actor_id` (FK), `from_value`, `to_value`, `public_visible` (bool), `created_at` | Powers incident timeline and responder activity feed. |
| `Resource` | `id` (PK), `name`, `resource_type` (`AMBULANCE` \| `FIRE_TRUCK` \| `RESCUE_TEAM` \| `OTHER`), `availability_status` (`AVAILABLE` \| `ASSIGNED` \| `UNAVAILABLE` \| `MAINTENANCE`), `location_text`, `base_lat`, `base_lng`, `crew_size`, `is_demo`, `updated_at` | Do not claim live GPS location unless genuinely tracked. |
| `ResourceAssignment` | `id` (PK), `incident_id` (FK), `resource_id` (FK), `assigned_by` (FK), `assignment_status` (`ASSIGNED` \| `EN_ROUTE` \| `ON_SCENE` \| `COMPLETED` \| `CANCELLED`), `notes`, `eta_text`, `assigned_at`, `completed_at` | Enforce **partial unique index** on `(resource_id)` where `assignment_status IN ('ASSIGNED', 'EN_ROUTE', 'ON_SCENE')` (unless multi-assignment is explicitly enabled). |
| `Shelter` | `id` (PK), `name`, `address`, `capacity` (int, stated), `facilities` / `facility_tags[]`, `contact_name`, `contact_phone`, `latitude`, `longitude`, `status` (`OPEN` \| `FULL` \| `CLOSED` \| `UNKNOWN`), `current_occupancy`, `occupancy_updated_at`, `accessibility_notes`, `opening_hours_text`, `is_active`, `is_demo` | `capacity` is stated capacity, not available space. Missing fields render as "Not available". |
| `SafetyGuidance` | `id` (PK), `disaster_type`, `title`, `evacuation_instructions`, `safety_guidelines`, `emergency_contacts`, `audience`, `language`, `source_reference`, `reviewed_at`, `is_demo` | Must be human-reviewed per language before publication. |
| `EmergencyContact` | `id` (PK), `label`, `phone`, `category`, `region`, `verified_by`, `verified_at`, `is_demo` | Local emergency number (default `112`) configurable via `SystemConfig`. |
| `AuditEvent` | `id` (PK), `actor_id` (FK), `entity_type`, `entity_id`, `action`, `change_summary`, `created_at` | Minimal metadata; no passwords, tokens, or unnecessary PII. |

### 3.2 Extended & AI Entities (Add in Later Phases)
- **Auth & Teams:** `ResponderProfile` (`user_id`, `agency`, `unit`, `verified_by`, `verified_at`), `PasswordResetToken` (`user_id`, `token_hash`, `expires_at`, `used_at`), `ResourceTeamMember` (`resource_id`, `name`, `role`).
- **Shelters & Ops:** `ShelterOccupancyLog` (`shelter_id`, `occupancy`, `recorded_by`, `recorded_at`), `ShelterFlag` (`shelter_id`, `type`, `set_by`, `set_at`, `expires_at`).
- **Notifications & Admin:** `Notification`, `NotificationPreference`, `Announcement`, `Broadcast`, `SystemConfig`, `ReportRun`, `ExportJob`, `GeocodeCache`.
- **AI/ML Advisory Layer:** `AiSuggestion` (`id`, `incident_id`, `feature`, `output_json`, `confidence`, `model_version`, `explanation`, `status` [`PENDING`\|`ACCEPTED`\|`OVERRIDDEN`\|`DISMISSED`], `decided_by`, `decided_at`, `created_at`), `AiModelVersion`, `AiFeedback`, `AiJob`, `HotspotRun`, `IncidentCluster`, `IncidentClusterMember`, `IncidentLink`, `DemandForecast`, `ResourceTypeMapping`.

### 3.3 State Machines & Integrity Rules

**Incident Status Transitions (`Incident.status`):**
```text
SUBMITTED ──► UNDER_REVIEW ──► ACKNOWLEDGED ──► IN_PROGRESS ──► RESOLVED ──► CLOSED
    │              │                │                                 │
    └──────────────┴────────────────┴─────────────────────────────────┴──► (Reopen: RESOLVED -> IN_PROGRESS, audited)
```
- `SUBMITTED` → `UNDER_REVIEW`, `ACKNOWLEDGED`
- `UNDER_REVIEW` → `ACKNOWLEDGED`, `IN_PROGRESS`, `RESOLVED`
- `ACKNOWLEDGED` → `IN_PROGRESS`, `RESOLVED`
- `IN_PROGRESS` → `RESOLVED`
- `RESOLVED` → `CLOSED`, `IN_PROGRESS` (audited reopen)

**Resource Allocation & Release Rule:**
- **Assign:** Inside one transaction, verify `Resource.availability_status == 'AVAILABLE'` (with row lock / conditional update + partial unique index), insert `ResourceAssignment` (`ASSIGNED`), and set `Resource.availability_status = 'ASSIGNED'`.
- **Release:** When `assignment_status` transitions to `COMPLETED` or `CANCELLED`, set `completed_at` and return `Resource.availability_status` to `AVAILABLE` **unless** the resource is flagged `MAINTENANCE` or `UNAVAILABLE`.
- **Decoupling:** Changing `Incident.status` never automatically alters `ResourceAssignment.assignment_status`.

---

## 4. Consolidated API Surface

All routes below are REST-style proposals to adapt to the chosen backend. Return consistent error objects (`{ code, message, fieldErrors? }`) and appropriate HTTP codes (`400`, `401`, `403`, `404`, `409`, `429`).

### 4.1 Authentication & User Management
| Method | Route | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register `CITIZEN` account (generic error on duplicate email) |
| `POST` | `/api/auth/login` | Public | Rate-limited login; issues session/token |
| `POST` | `/api/auth/logout` | Authenticated | Server-side session/token invalidation |
| `POST` | `/api/auth/password-reset/request` | Public | Always returns generic confirmation; stores hashed 30m token |
| `POST` | `/api/auth/password-reset/confirm` | Public (token) | Single-use reset; revokes all existing sessions |
| `GET`/`PATCH` | `/api/me` | Authenticated | View/update display name, language, notification prefs |
| `POST` | `/api/admin/responders` | Admin | Create/invite `RESPONDER` account |
| `PATCH` | `/api/admin/users/{id}` | Admin | Activate/deactivate, change role (audited) |

### 4.2 Incidents & Reporting (Module 1)
| Method | Route | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/incidents` | Public / Citizen | Submit incident (`type`, `description`, `location`, optional image, `idempotency_key`) |
| `GET` | `/api/incidents/{ref}` | Owner / Token / Responder | Privacy-safe tracking projection |
| `GET` | `/api/me/incidents` | Citizen | List own submitted incidents |
| `GET` | `/api/responder/incidents` | Responder | Paginated operational queue (`status`, `priority`, `type`, `q`, `page`) |
| `PATCH` | `/api/responder/incidents/{id}` | Responder | Update `priority` and/or `status` (checks allowed transitions & optimistic version) |
| `GET` | `/api/responder/incidents/{id}/timeline` | Responder | Ordered `IncidentEvent` history |
| `POST` | `/api/incidents/similar-check` | Public (rate-limited) | Optional duplicate hint (returns boolean + public status only) |

### 4.3 Resources & Assignments (Module 2)
| Method | Route | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/resources` | Responder (or public summary) | Filter by `type`, `availability` |
| `POST` | `/api/admin/resources` | Admin | Create resource |
| `PATCH` | `/api/resources/{id}` | Responder / Admin | Update availability (e.g., `MAINTENANCE`) |
| `POST` | `/api/incidents/{id}/assignments` | Responder | Atomic assignment creation + availability update |
| `PATCH` | `/api/assignments/{id}` | Responder | Update assignment status (`EN_ROUTE`, `ON_SCENE`, `COMPLETED`, `CANCELLED`) |
| `GET` | `/api/resources/{id}/assignments` | Responder | Assignment history for a resource |

### 4.4 Shelters, Guidance & Contacts (Module 3)
| Method | Route | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/shelters` | Public | List/filter shelters (`disaster`, `facility`, `near=lat,lng`) |
| `GET` | `/api/shelters/{id}` | Public | Shelter details (address, stated capacity, facilities, contacts) |
| `GET` | `/api/shelters/recommend` | Public (rate-limited) | Smart shelter recommendation with reasons & warnings |
| `GET` | `/api/safety-guidance` | Public | Filter by `disaster_type`, `audience`, `language` |
| `GET` | `/api/emergency-contacts` | Public | Verified emergency numbers directory |
| `POST`/`PATCH` | `/api/admin/shelters`, `/api/admin/safety-guidance`, `/api/admin/emergency-contacts` | Admin | Manage public safety reference data |
| `POST` | `/api/shelters/{id}/occupancy` | Authorized | Log verified occupancy update |

### 4.5 Extended: Geo, Notifications, Analytics & AI
- **Geo:** `GET /api/geo/reverse`, `GET /api/geo/search`, `GET /api/responder/map/incidents?bbox=`, `GET /api/map/shelters?bbox=`, `GET /api/responder/map/resources?bbox=`.
- **Notifications:** `GET /api/notifications?unread=`, `PATCH /api/notifications/{id}/read`, `GET/PUT /api/me/notification-preferences`, `GET /api/announcements`, `POST /api/admin/broadcasts`, `POST/PATCH /api/admin/announcements`.
- **Analytics & Admin:** `GET /api/admin/analytics/summary`, `/incidents-by-type`, `/response-times`, `/resource-utilization`, `/geo`, `POST /api/admin/reports`, `GET/PATCH /api/admin/config`.
- **AI Advisory:** `GET /api/responder/incidents/{id}/ai-suggestions`, `POST /api/responder/ai-suggestions/{id}/decision`, `GET /api/responder/incidents/{id}/resource-recommendations`, `GET /api/responder/incidents/{id}/duplicates`, `POST/DELETE /api/responder/incidents/{id}/link`, `GET /api/responder/analytics/hotspots`, `GET /api/admin/ai/models`, `PATCH /api/admin/ai/config`, `GET /api/admin/ai/metrics`.

---

## 5. Phased Implementation Roadmap

Follow this build order from [`README.md`](../README.md) §10 and [`features/README.md`](../features/README.md) so each phase produces a verifiable, connected slice:

| Phase | Scope & Specs | Completion Gate |
|---|---|---|
| **0. Foundation** | Confirm stack in `TECH_STACK.md`; repo scaffold; `.env.example`; DB connection; shared error handling; mobile-first layout shell + persistent `112` shortcut. | App starts locally; config documented; healthcheck passes. |
| **1. Auth & Data Core** | Migrations for core entities; RBAC middleware (`CITIZEN`, `RESPONDER`, `ADMIN`); login/register/logout/reset; `AuditEvent`; clearly labelled `is_demo` seed data. | Protected responder/admin endpoints return `403` to citizens/unauthenticated callers. |
| **2. Incident Reporting** | Citizen report form (type, description, location, optional image); server validation; safe file storage; `idempotency_key`; stable `reference`; confirmation screen. | Valid submission persists 1 canonical record; missing required fields rejected; works without image. |
| **3. Incident Operations** | Responder queue (filter/paginate); detail view; separate priority & status updates with transition checks; `IncidentEvent` timeline; privacy-safe citizen tracking view. | Responder priority/status update appears in citizen tracking view without leaking private fields. |
| **4. Resource Allocation** | Resource directory; atomic assignment transaction; assignment status lifecycle; release rule; concurrency lock/unique index; assignment history. | Parallel assignment requests for the same resource never double-allocate; availability stays synchronized. |
| **5. Public Safety** | Public shelter list (+ optional map); shelter detail view; disaster-specific `SafetyGuidance`; `EmergencyContact` directory with tap-to-call. | Visitor without login can browse shelters, guidance, and contacts; missing data shown honestly. |
| **6. Extended & Polish** | `location-maps.md` (GPS, pin drag, map/list toggle), `notifications.md` (in-app alerts, broadcasts), `additional-features.md` (offline drafts, i18n, low-bandwidth mode, CSV/JSON exports), `analytics-admin.md`. | All acceptance criteria for extended specs pass; WCAG 2.1 AA checks pass. |
| **7. AI/ML Star Features** | `ai-ml-overview.md` foundations (`AiSuggestion`, `AiFeedback`, feature flags) → Duplicate Detection → Classification/NLP → Image Analysis → Severity Prediction → Hotspots → Intelligent Resource Allocation → Smart Shelter Recommendation. | Turning off any AI flag leaves core flows intact; all suggestions labelled advisory with human accept/override/dismiss. |

---

## 6. UI/UX, Accessibility & Resilience Standards

- **Stress-first design:** Single-column mobile-first forms, ≥ 44px touch targets, plain language, and form data preserved on recoverable errors.
- **No color-only indicators:** Every status, priority, and availability badge must pair color with text and an icon.
- **Map-optional rule:** Every map view (shelters, incidents, resources, hotspots) must have a full-featured list/table alternative and work when map tiles fail or low-bandwidth mode is active.
- **Emergency call shortcut:** Persistent configurable `tel:` link (`SystemConfig.emergency_number`, default `112`) on public, report, tracking, and offline views, accompanied by *"For immediate danger, call your local emergency number."*
- **Offline drafts:** Store unsubmitted reports locally with a **"Draft — NOT submitted"** badge; require explicit user confirmation on reconnect using `idempotency_key`.
- **Accessibility (WCAG 2.1 AA):** Semantic HTML, visible focus rings, keyboard navigation, `aria-live` regions for status/feed updates, and table alternatives for analytics charts.
- **Export safety:** Redact reporter PII by default and sanitize CSV cells starting with `=`, `+`, `-`, `@` against formula injection.

---

## 7. AI/ML Advisory Layer Implementation Guide

All seven Star Features share one architecture ([`ai-ml-overview.md`](../features/star-features/ai-ml-overview.md)):
- **Inference boundary:** Implement a uniform interface `predict(input) -> { label, score, explanation, model_version }` so transparent rule/heuristic baselines ship first and can be upgraded to ML/pretrained/hosted models without changing callers.
- **Async execution:** Run classification, image analysis, severity, and duplicate checks asynchronously via `AiJob` after incident submission returns. Real-time hints (e.g., `similar-check` or live type hint) must enforce short timeouts and silent fallback.
- **Human-in-the-loop:** Store outputs in `AiSuggestion`; responders explicitly `ACCEPT`, `OVERRIDE`, or `DISMISS` (recorded in `AiFeedback`). Never auto-write `Incident.incident_type`, `Incident.priority`, `Incident.status`, or `ResourceAssignment`.
- **Safety guards:**
  - *Severity:* Hard-coded life-threat floor rules (e.g., "unconscious", "trapped", "fire spreading" → at least `HIGH`) and no auto-downgrade of responder-set priority; gated behind `AI_SEVERITY_ENABLED` until triage policy is confirmed.
  - *Image analysis:* Never auto-reject images; "no hazard detected" must display *"AI did not detect a hazard — this does not mean the situation is safe."*
  - *Hotspots:* Enforce minimum `k`-threshold per cell and coarse coordinate rounding for privacy.
  - *Duplicate detection:* Never auto-delete or auto-hide reports; linking sets `duplicate_of` via human action and is reversible.

---

## 8. Testing & Verification Checklist

Every implementation PR/phase must include automated tests covering:
1. **Incident reporting:** Valid submission persists; missing type/description/location rejected; optional image omitted succeeds; idempotency key prevents duplicate retries; public tracking omits reporter PII and raw storage keys.
2. **Authorization (RBAC):** Direct API calls by `CITIZEN` or unauthenticated users to responder/admin endpoints return `403`/`401`.
3. **Incident operations:** Valid priority/status updates persist and write `IncidentEvent` + `AuditEvent`; invalid status transitions and stale optimistic versions are rejected.
4. **Resource allocation:** Atomic assignment updates both `ResourceAssignment` and `Resource.availability_status`; rollback on failure; parallel assignment requests for the same resource allow only one winner (`409` for loser); release rule restores `AVAILABLE` unless `MAINTENANCE`/`UNAVAILABLE`.
5. **Public safety:** Public users can read shelters, guidance, and contacts without auth; missing fields are not fabricated; demo data is labelled.
6. **AI advisory (when enabled):** Feature flags off leave core flows unchanged; AI timeout/error does not block submission; life-threat floor rule raises severity suggestion.

### Pre-Implementation Open Decisions (Track in [`TECH_STACK.md`](TECH_STACK.md))
- [x] Frontend framework (`Next.js`), backend framework (`Python + FastAPI`), database (`Neon PostgreSQL`), auth (`Clerk`), storage (`Supabase Storage`), and map/geocoding (`Leaflet + OpenStreetMap + Nominatim + Leaflet.heat`).
- [ ] Exact Python ORM/migration tool (e.g., SQLAlchemy + Alembic) and UI component/styling library (e.g., Tailwind CSS).
- [ ] Whether anonymous incident reporting (without Clerk login) is permitted and how tracking tokens work.
- [ ] Image upload size/format limits.
- [ ] Final incident categories, priority triage policy, and multi-assignment rules for rescue teams.
- [ ] Authoritative regional emergency contacts and reviewed safety guidance translations.
