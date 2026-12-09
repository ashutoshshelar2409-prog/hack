# ★ Star Feature 4 — Emergency Hotspot Detection

> Tier: **Star** · Cross-module analytics · Shared rules: [`../ai-ml-overview.md`](../ai-ml-overview.md)
> Covers: **Emergency Hotspot Detection**, **Incident Clustering**, **Geographic Heatmaps**.

## 1. Problem

Responders and planners need to see *where* and *when* incidents concentrate (e.g. flood-prone areas, accident-prone junctions) to position resources and prepare shelters.

## 2. What it does

1. **Hotspot detection** — finds areas with unusually high incident density over a time window.
2. **Incident clustering** — groups spatially/temporally/semantically related incidents (e.g. many flood reports in one locality = one *event*).
3. **Heatmap** — aggregated density layer on the responder map and analytics page.
4. **Emerging-spike alert** — flags a sudden rise in a category/area compared with its baseline.

## 3. Approach

| Stage | Method |
|---|---|
| Baseline | Grid/zone counts: count incidents per fixed cell or admin zone per time window; hotspot = above a configured threshold |
| v1 | **Density clustering** (e.g. DBSCAN/HDBSCAN with geographic distance) and **kernel density estimation** for smooth heatmaps |
| v2 | Spatial-statistical tests (e.g. local hotspot statistics) and time-aware clustering (space + time + type) |
| Spike detection | Compare current window vs rolling baseline (z-score / Poisson-style threshold) |

Output cluster summary: center, radius/hull, incident IDs, dominant type, time span, severity mix, trend (growing/stable/declining).

## 4. Inputs / outputs

Inputs: incident coordinates (or zone), type, created_at, status, severity (optional). Incidents without coordinates are excluded or mapped to a zone and reported as "unlocated: N".

```json
{
  "cluster_id": "CL-0042",
  "center": {"lat": 0.0, "lng": 0.0},
  "radius_m": 650,
  "incident_count": 14,
  "dominant_type": "FLOOD",
  "window": {"from": "…", "to": "…"},
  "trend": "growing",
  "severity_mix": {"HIGH": 4, "MEDIUM": 7, "LOW": 3},
  "method": "dbscan-0.1"
}
```

## 5. Functional requirements

- **HOT-01** Runs as a scheduled batch (e.g. every few minutes/hourly) and/or on demand; results cached.
- **HOT-02** Configurable parameters: time window, minimum incidents, radius/cell size, type filter (in `SystemConfig`).
- **HOT-03** Responder/Admin map shows heatmap + cluster polygons with labels; list alternative shows ranked hotspots in a table.
- **HOT-04** Clicking a cluster lists linked incidents; clusters are **links**, never merges of official records.
- **HOT-05** Privacy: aggregate only; minimum count per cell (k-threshold) before display; round coordinates; public view (if any) shows coarse zones only.
- **HOT-06** Spike alerts create an in-app notification for responders (see `notifications.md`) with the evidence window.
- **HOT-07** Sample/demo incidents excluded unless demo mode is on; label demo clusters.
- **HOT-08** Handle sparse data: show "not enough data" rather than misleading blobs.
- **HOT-09** Heatmap legend and a text summary ("Top 3 hotspots: …") for accessibility.
- **HOT-10** Results store the method and parameters used so they are reproducible.

## 6. Data additions

`HotspotRun` (`id`, `method`, `params_json`, `window_from`, `window_to`, `created_at`) · `IncidentCluster` (`id`, `run_id`, `center_lat`, `center_lng`, `radius_m`, `dominant_type`, `incident_count`, `trend`, `severity_mix_json`) · `IncidentClusterMember` (`cluster_id`, `incident_id`).

## 7. API sketch

| Method | Route | Access |
|---|---|---|
| GET | `/api/responder/analytics/hotspots?from=&to=&type=` | Responder/Admin |
| GET | `/api/responder/analytics/clusters/{id}` | Responder/Admin |
| GET | `/api/responder/analytics/heatmap?from=&to=` | Responder/Admin |
| POST | `/api/admin/analytics/hotspots/run` | Admin |

## 8. Evaluation

With synthetic scenarios (seeded known clusters + background noise): cluster purity, recall of planted hotspots, false-hotspot rate, stability across parameter changes, runtime for N incidents. State clearly that real-world validity requires real data.

## 9. Risks

| Risk | Mitigation |
|---|---|
| Reporting bias (more reports where more people/phones) | Show counts *and* normalization option (per zone/population if available); caveat in UI |
| Identifying individuals in sparse areas | k-threshold, coarse rounding |
| Over-interpretation | Label as "report density", not "danger level" |

## 10. Acceptance criteria

- [ ] Planted synthetic hotspot is detected and displayed on map and table.
- [ ] Cluster links to its member incidents; no records are merged or altered.
- [ ] Cells below the minimum count are hidden.
- [ ] Parameters are configurable and stored with each run.
- [ ] Works without the map (ranked list).
- [ ] Spike alert appears for a seeded surge.

## 11. Demo script

Seed 15 sample flood reports within one locality → run detection → heatmap + cluster "FLOOD, 15 incidents, growing" → responder opens linked incidents and uses the info to pre-position resources.
