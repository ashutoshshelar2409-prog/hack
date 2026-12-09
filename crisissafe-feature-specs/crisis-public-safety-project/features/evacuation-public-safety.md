# Feature Spec — Evacuation & Public Safety

> **Feature group 4** · **Mandatory Module 3** · Tier: **Core** (nearest-shelter finder, filtering = Extended)
> Read first: [`../README.md`](../README.md) §2 Module 3, [`../Agent.md`](../Agent.md) §7 (Emergency-safety rules).

## 1. Purpose

Help anyone find shelters, evacuation instructions, safety guidelines, and emergency contacts — without needing an account, and without ever presenting invented data as official.

## 2. Scope

| Capability | Tier |
|---|---|
| Emergency shelter directory | Core |
| Shelter location mapping | Core (map **or** list) |
| Shelter capacity management | Core (stated capacity) |
| Shelter facilities information | Core |
| Shelter contact details | Core |
| Shelter availability | Extended (needs verified occupancy data) |
| Nearest shelter finder | Extended |
| Evacuation instructions | Core |
| Disaster-specific safety guidelines | Core |
| Emergency contact directory | Core |
| Safety information filtering | Extended |

## 3. Actors

Public visitors, citizens, responders: read. Admin (and optionally designated responders): create/edit/deactivate shelters, guidance, and contacts.

## 4. Flows

**Browse shelters:** open **Safety & Shelters** → list (map optional) → select shelter → address, capacity, facilities, contact.

**Nearest shelter:** allow GPS or type a location → compute straight-line distance → sorted list with distance label ("approx., straight-line"). Smarter ranking: `star-features/smart-shelter-recommendation.md`.

**Read guidance:** choose disaster type (flood, fire, earthquake, accident…) → evacuation instructions → safety guidelines → emergency contacts.

## 5. Functional requirements

- **SAF-01** Shelter record: name, address, stated capacity, facilities, contact (name/phone), coordinates optional, `is_active`, `is_demo`.
- **SAF-02** Capacity means **stated capacity**, not free space. Show "Capacity: N (stated)". Show occupancy/availability only if verified and timestamped.
- **SAF-03** Missing/unverified fields are displayed as "Not available" or omitted — never guessed.
- **SAF-04** Guidance is stored per disaster type with `source_reference` and `reviewed_at`.
- **SAF-05** Safety guidance can be filtered by disaster type and (optionally) audience (e.g. elderly, children, accessibility needs).
- **SAF-06** Emergency contact directory lists verified numbers; the local emergency number is **configurable** and verified by the project owner before release.
- **SAF-07** All pages are public (no login) and readable on low bandwidth; a list view always exists.
- **SAF-08** Facilities use a controlled vocabulary (e.g. water, food, medical, power, toilets, wheelchair access, pet-friendly) to allow filtering.
- **SAF-09** Demo content is visibly marked "Sample data" and never styled as official.
- **SAF-10** Shelters in an active hazard area can be flagged by responders ("closed/unsafe") so they are not recommended.

## 6. Data additions

| Entity / field | Purpose |
|---|---|
| `Shelter.facility_tags[]` | Filtering |
| `Shelter.current_occupancy`, `occupancy_updated_at` (optional) | Availability tracking (see `analytics-admin.md`) |
| `Shelter.status` (`OPEN`/`FULL`/`CLOSED`/`UNKNOWN`) | Public availability label |
| `Shelter.accessibility_notes`, `opening_hours_text` | Practical info |
| `EmergencyContact` (`label`, `phone`, `category`, `region`, `verified_by`, `verified_at`, `is_demo`) | Directory |
| `SafetyGuidance.audience`, `language` | Filtering and translation |

## 7. API sketch

| Method | Route | Access |
|---|---|---|
| GET | `/api/shelters?disaster=&facility=&near=lat,lng` | Public |
| GET | `/api/shelters/{id}` | Public |
| GET | `/api/safety-guidance?disaster_type=&audience=` | Public |
| GET | `/api/emergency-contacts?category=` | Public |
| POST/PATCH | `/api/admin/shelters`, `/api/admin/safety-guidance`, `/api/admin/emergency-contacts` | Admin |

## 8. UI requirements

- Large tap-to-call links for contacts; copy-address button.
- Shelter cards: name, distance (if known), status text, capacity (stated), facility icons **with labels**.
- Guidance pages: short numbered steps, plain language, printable, offline-friendly.
- Map is a progressive enhancement; all details reachable without it.

## 9. Edge cases

- No shelters match filter → say so; suggest widening filter and show emergency contacts.
- Location unavailable → ask for manual area/landmark.
- Stale occupancy → show "last updated" or hide.
- Guidance missing for a disaster type → show "No guidance entered yet" plus general emergency contacts.

## 10. Acceptance criteria

- [ ] Visitor without login can browse shelters and read details with address, capacity, facilities, contact.
- [ ] List view works with the map disabled.
- [ ] Guidance is filterable by disaster type.
- [ ] Emergency contacts are visible and tap-to-call on mobile.
- [ ] Demo data is labelled; no fabricated numbers appear as official.
- [ ] Nearest-shelter results are sorted by distance and labelled approximate.

## 11. Links

`location-maps.md` · `analytics-admin.md` (occupancy) · `additional-features.md` (112 shortcut, multilingual) · Star: `star-features/smart-shelter-recommendation.md`.

## 12. Open decisions

- [ ] Authoritative source of guidance and contacts for the deployment region.
- [ ] Who may update shelter occupancy.
- [ ] Disaster types and audience categories to support.
