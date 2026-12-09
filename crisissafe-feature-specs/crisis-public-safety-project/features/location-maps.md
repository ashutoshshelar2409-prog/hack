# Feature Spec — Location Intelligence & Maps

> **Feature group 5** · Supports Modules 1–3 · Tier: **Extended** (the brief accepts a list instead of a map)
> Read first: [`../Agent.md`](../Agent.md) §9 (UI rules: maps optional, list alternative).

## 1. Purpose

Capture accurate incident locations and visualize incidents, resources, and shelters geographically — while keeping every map feature optional and every key detail reachable without the map.

## 2. Scope

| Capability | Notes |
|---|---|
| GPS detection | Browser geolocation with consent |
| Interactive map | Pan/zoom; provider TBD |
| Draggable location pins | Adjust reported location |
| Reverse geocoding | Coordinates → readable address |
| Address geocoding | Address/landmark → coordinates |
| Live incident map | Responder view of current incidents |
| Incident / Resource / Shelter markers | Distinct icons + text labels |
| Priority-based map markers | Color **and** icon/label |
| Map-based incident filtering | By viewport, status, priority, type |
| Geographic heatmaps | Aggregated density; see star feature |

## 3. Actors

Citizen: location capture, shelter map. Responder/Admin: live incident map, resource markers, filters, heatmaps.

## 4. Flows

**Capture location:** tap "Use my location" → permission prompt → coordinates + accuracy → reverse geocode to text → user may drag pin or edit text → submit with `location_source`.
If permission denied or geocoder unavailable → fall back to typed address/landmark; submission is never blocked.

**Live map:** responder opens map → markers load for current viewport → filter chips → click marker → mini detail card → open full incident page.

## 5. Functional requirements

- **MAP-01** Location capture stores readable `location_text` plus optional `latitude`, `longitude`, `accuracy_m`, `source`.
- **MAP-02** Dragging the pin updates coordinates and re-runs reverse geocoding (debounced); user can override the text.
- **MAP-03** Geocoding/reverse geocoding go through a backend or provider-agnostic service so the vendor can change.
- **MAP-04** Map failure (tiles, provider outage, blocked script) falls back to list/text input with a visible notice.
- **MAP-05** Markers: incident (by type), resource (by type), shelter; priority shown by color + shape/label + accessible name.
- **MAP-06** Public maps show **approximate** incident locations (rounded/offset to an approved precision) or none at all; exact coordinates are responder-only.
- **MAP-07** Viewport queries are bounded and paginated/clustered to avoid loading all records.
- **MAP-08** Map filters are in sync with list filters (same query parameters).
- **MAP-09** Heatmaps use aggregated cells with a minimum-count threshold; no individual reporter is identifiable.
- **MAP-10** Verification: compare GPS point against geocoded typed address; mark `MISMATCH` above a configurable distance.
- **MAP-11** Do not fabricate live resource positions; show base/last-known location with timestamp and label.

## 6. Data additions

| Field / entity | Purpose |
|---|---|
| `Incident.location_accuracy_m`, `location_source`, `location_verified` | Provenance |
| `GeocodeCache` (`query_hash`, `result`, `fetched_at`) | Optional; reduce provider calls |
| `HeatmapCell` (materialized/derived) | Aggregated density |
| Config: `MAP_PROVIDER`, `MAP_*` keys | Environment variables (see `TECH_STACK.md`) |

## 7. API sketch

| Method | Route | Access |
|---|---|---|
| GET | `/api/geo/reverse?lat=&lng=` | Public (rate limited) |
| GET | `/api/geo/search?q=` | Public (rate limited) |
| GET | `/api/responder/map/incidents?bbox=&status=&priority=` | Responder |
| GET | `/api/map/shelters?bbox=` | Public |
| GET | `/api/responder/map/resources?bbox=` | Responder |
| GET | `/api/responder/analytics/heatmap?from=&to=&type=` | Responder |

## 8. UI requirements

- Always offer "list view" toggle; markers have accessible labels (`aria-label`).
- Show GPS accuracy radius; warn when accuracy is poor.
- Legend explains marker shapes and priority levels in text.
- Keyboard accessible controls for zoom/recenter; do not require drag to set location.
- Low-bandwidth mode disables tiles and shows list only.

## 9. Edge cases

GPS spoofing or wrong location → verification flag, responder confirms by contact/other info. Indoor/poor GPS → large accuracy radius, prompt to refine. Coordinates outside service area → warn, allow submit. Provider rate limit → cached/fallback text.

## 10. Acceptance criteria

- [ ] GPS detection fills coordinates and readable address; denial falls back gracefully.
- [ ] Pin drag updates location and address.
- [ ] Live map shows incident, resource, and shelter markers with text-labelled priority.
- [ ] Map filters match list filters.
- [ ] With map disabled, every capability remains usable via list/text.
- [ ] Public views never expose exact reporter coordinates.
- [ ] Heatmap shows aggregated cells only.

## 11. Links

`incident-reporting.md` · `resource-allocation.md` · `evacuation-public-safety.md` · Star: `star-features/emergency-hotspot-detection.md`.

## 12. Open decisions

- [ ] Map library and tile/geocoding provider (and licensing/cost).
- [ ] Public precision rule for incident markers.
- [ ] Service-area boundary for validating coordinates.
