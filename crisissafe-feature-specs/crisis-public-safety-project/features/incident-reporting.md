# Feature Spec — Emergency Reporting & Incident Tracking

> **Feature group 2** · **Mandatory Module 1** · Tier: **Core** (GPS, verification, search, timeline = Extended)
> Read first: [`../README.md`](../README.md) §2 Module 1, [`../docs/PROJECT_FLOWS.md`](../docs/PROJECT_FLOWS.md) §2–3, [`../docs/DATA_MODEL.md`](../docs/DATA_MODEL.md).

## 1. Purpose

Let citizens report an emergency quickly, let authorized responders review and prioritize it, and let citizens follow its progress — all from **one canonical incident record**.

## 2. Scope

| Capability | Tier | Notes |
|---|---|---|
| Incident reporting | Core | Type + description + location required |
| Incident categories | Core | Controlled list (product decision; e.g. accident, fire, flood, other) |
| Incident description | Core | Required, max length enforced |
| Image upload | Core (optional field) | Validate type/size; private storage |
| GPS location detection | Extended | Browser geolocation, user-consented |
| Manual map location selection | Extended | Draggable pin; list/text fallback required |
| Address & landmark search | Extended | Geocoding provider TBD |
| Incident location verification | Extended | Cross-check GPS vs typed address |
| Incident dashboard | Core | Responder queue + citizen "my reports" |
| Priority management | Core | `LOW`/`MEDIUM`/`HIGH`/`CRITICAL` |
| Status tracking | Core | Lifecycle below |
| Incident history | Extended | Per-user and per-incident |
| Search & filtering | Extended | Status, priority, type, date, area, text |
| Incident timeline | Extended | Ordered events per incident |

## 3. Actors

Citizen (submit, track own) · Responder (review, prioritize, update status) · Admin (all responder rights + configuration). Priority and status updates are **responder/admin only**.

## 4. Flows

### 4.1 Citizen reports
1. Open **Report an emergency** → choose type (or "Not sure", see star feature *AI Incident Classification*).
2. Enter description.
3. Provide location: GPS, map pin, address/landmark, or typed text.
4. Optionally attach an image.
5. Review → submit. Server validates, persists, returns a **stable reference**.
6. Confirmation appears **only after the server confirms persistence**. Page repeats: "If someone is in immediate danger, call your local emergency number."

### 4.2 Responder reviews
Queue → filter/select → review type, description, location, attachment → set priority → update status → (optional) assign resource (see `resource-allocation.md`).

### 4.3 Citizen tracks
Open tracking view (account or reference + token) → see status, safe public instructions, timeline of public events.

## 5. Functional requirements

- **INC-01** Required: `incident_type`, `description`, location (`location_text` and/or coordinates, with a readable text always stored). Image optional.
- **INC-02** Server validates all input; client validation is convenience only.
- **INC-03** One persisted `Incident` per accepted submission; duplicate retries are prevented using an idempotency key or submit lock.
- **INC-04** A public **reference** (non-sequential, hard to guess) is returned on success.
- **INC-05** Image upload: allow-list MIME/extension, size limit, generated storage key, no client filename trust, no raw storage path exposed.
- **INC-06** Priority and status are **separate** controlled fields; arbitrary strings are rejected.
- **INC-07** Status transitions are validated against an allowed-transitions table (below).
- **INC-08** Every privileged change records actor and timestamp (`IncidentEvent`/`AuditEvent`).
- **INC-09** Citizen tracking returns a **privacy-safe projection** (no reporter contact info, internal notes, attachment keys).
- **INC-10** Search/filter works on the responder queue with pagination.
- **INC-11** GPS accuracy is stored/shown; permission denial falls back to manual entry without blocking submission.
- **INC-12** Location verification flags (does not block) a large GPS-vs-address mismatch for responder attention.
- **INC-13** Rate limiting / abuse control on public submission before real deployment.

## 6. Status model (proposal from `DATA_MODEL.md`)

`SUBMITTED → UNDER_REVIEW → ACKNOWLEDGED → IN_PROGRESS → RESOLVED → CLOSED`

| From | Allowed to |
|---|---|
| SUBMITTED | UNDER_REVIEW, ACKNOWLEDGED |
| UNDER_REVIEW | ACKNOWLEDGED, IN_PROGRESS, RESOLVED |
| ACKNOWLEDGED | IN_PROGRESS, RESOLVED |
| IN_PROGRESS | RESOLVED |
| RESOLVED | CLOSED, IN_PROGRESS (reopen, audited) |

Priority changes never change status; status changes never change assignment status. `REJECTED` only if the team defines the rule.

## 7. Data additions

| Entity / field | Purpose |
|---|---|
| `Incident.reference` | Public tracking reference |
| `Incident.location_accuracy_m`, `location_source` (`GPS`/`MAP_PIN`/`ADDRESS`/`TEXT`) | Location provenance |
| `Incident.location_verified` (`VERIFIED`/`MISMATCH`/`UNVERIFIED`) | Verification outcome |
| `Incident.idempotency_key` | Duplicate-submit protection |
| `IncidentEvent` (`incident_id`, `type`, `actor_id`, `from`, `to`, `public_visible`, `created_at`) | Timeline + history |
| `IncidentAttachment` (`incident_id`, `storage_key`, `mime`, `size`) | Optional images |

AI-related fields (`ai_suggested_type`, `ai_severity`, …) live in the shared `AiSuggestion` table (see `ai-ml-overview.md`) — never in free-form columns that look official.

## 8. API sketch

| Method | Route | Access |
|---|---|---|
| POST | `/api/incidents` | Public/authenticated per abuse policy |
| GET | `/api/incidents/{ref}` | Owner / token holder (safe projection) |
| GET | `/api/me/incidents` | Citizen |
| GET | `/api/responder/incidents?status=&priority=&type=&q=&page=` | Responder |
| PATCH | `/api/responder/incidents/{id}` | Responder — priority/status |
| GET | `/api/responder/incidents/{id}/timeline` | Responder |

## 9. UI requirements

- Short mobile-first form; explain why each required field is needed; preserve data after recoverable errors.
- Status/priority shown as **text + icon + color** (never color alone).
- Loading, empty, success, and failure states for every view.
- Dashboard: sortable table/list, filter chips, priority badges, link to map view (optional).

## 10. Edge cases

- Image rejected → decide deliberately whether the rest can still be submitted (recommended: yes, with a clear note).
- Backend unreachable → show "not confirmed"; never fake success (offline drafts: see `additional-features.md`).
- Two responders update simultaneously → optimistic concurrency/version check; second gets a conflict message.
- Reporter edits after submit → append "additional info" event; do not rewrite history.

## 11. Acceptance criteria

- [ ] Submission with type, description, location persists one record and returns a reference.
- [ ] Missing type/description/location is rejected with field-specific messages.
- [ ] Submission works without an image.
- [ ] Incident appears in responder queue without manual copying.
- [ ] Responder can change priority and status; citizen tracking reflects the saved status.
- [ ] Non-responder cannot update priority/status through direct API calls.
- [ ] Public/tracking responses contain no reporter contact data or storage paths.
- [ ] Timeline shows ordered events with actors and timestamps.

## 12. Dependencies and links

`authentication.md` (roles) · `location-maps.md` (location capture) · `resource-allocation.md` · `notifications.md` · Star: `star-features/ai-incident-classification.md`, `ml-severity-prediction.md`, `disaster-image-analysis.md`, `duplicate-incident-detection.md`.

## 13. Open decisions

- [ ] Final incident type list and priority triage policy.
- [ ] Anonymous reporting and tracking-token design.
- [ ] Whether `RESOLVED` incidents are visible publicly and for how long.
- [ ] Image limits (size, count) and storage provider.
