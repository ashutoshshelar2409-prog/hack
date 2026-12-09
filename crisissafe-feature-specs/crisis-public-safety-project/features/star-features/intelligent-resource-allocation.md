# ★ Star Feature 5 — Intelligent Resource Allocation

> Tier: **Star** · Module: 2 (Resource & Team Allocation) · Shared rules: [`../ai-ml-overview.md`](../ai-ml-overview.md)
> Covers: **Intelligent Resource Recommendation** and **Resource Demand Prediction**.

## 1. Problem

Choosing the right ambulance, fire truck, or rescue team for an incident involves many factors, and planning staffing/positioning needs foresight. Under pressure, responders may miss a better option.

## 2. What it does

1. **Recommendation:** for an incident, rank *currently available, eligible* resources with a transparent score and explanation. The responder chooses; the normal assignment flow (atomic transaction) is used.
2. **Demand prediction:** forecast expected incident volume by type, area, and time bucket so admins can plan resource coverage.
3. **Coverage gaps:** highlight when no available resource of a needed type exists nearby ("no ambulance available") instead of silently ranking poor options.

It **never assigns** a resource and never changes availability; `ResourceAssignment` is created only by a responder.

## 3. Recommendation logic

Eligibility filter (hard rules): `availability = AVAILABLE`; resource type compatible with incident type; not `MAINTENANCE`/`UNAVAILABLE`; no conflicting active assignment.

Score (transparent weighted sum, weights configurable):

| Factor | Notes |
|---|---|
| Type match | Fire → fire truck, injuries → ambulance, flood/rescue → rescue team (mapping in config; multiple types may be suggested together) |
| Proximity | Straight-line distance from resource **base/last-known location** to incident; label "approx., not live ETA" |
| Capacity/crew fit | e.g. multiple injured → more than one ambulance suggested |
| Workload/fatigue proxy | Recent assignment count/time-on-duty if recorded |
| Incident severity | Suggested/official priority raises the importance of speed over cost |
| Coverage impact | Penalize leaving an area with zero remaining coverage when alternatives exist |

Output:
```json
{
  "recommendations": [
    {"resource_id":"R-12","name":"Ambulance A-12","score":0.84,
     "reasons":["type match: injuries","approx. 2.1 km from base","available"],
     "caveats":["distance is straight-line from base"]},
    {"resource_id":"R-07","name":"Ambulance A-07","score":0.71,"reasons":["approx. 4.8 km from base"]}
  ],
  "coverage_warning": null,
  "model_version": "alloc-rules-0.1"
}
```

## 4. Demand prediction

| Stage | Method |
|---|---|
| Baseline | Historical average per (type × zone × weekday × hour-bucket); moving average |
| v1 | Seasonal time-series (e.g. seasonal-naive / exponential smoothing) |
| v2 | Gradient-boosted regression with calendar and optional weather/event features |

Output: expected count with a prediction interval per bucket + "suggested minimum resources" based on admin-defined ratios. Labelled "forecast — planning aid only". With little data, show "insufficient history" rather than a number.

## 5. Functional requirements

- **ALLOC-01** Recommendations load on the incident page next to "Assign resource"; computed on demand (fast) and based on **current persisted availability**.
- **ALLOC-02** The server **re-validates** availability at assignment time; a recommended resource can still be rejected if it just became unavailable.
- **ALLOC-03** Responders can choose any eligible resource; picking a non-recommended one is allowed and recorded as an override reason (optional).
- **ALLOC-04** Explanations list each factor; caveats are shown for approximations.
- **ALLOC-05** Does not claim live location or ETA unless real tracking exists (README §9).
- **ALLOC-06** Coverage-gap warning when no eligible resource exists; suggests contacting external help per operating procedure (text configurable).
- **ALLOC-07** Demand forecast is admin/responder-only; uses aggregates; excludes demo data unless demo mode is on.
- **ALLOC-08** Weights/mappings configurable and audited.
- **ALLOC-09** Works without coordinates (falls back to type + availability ordering).
- **ALLOC-10** Backtest tooling for forecast: compare predicted vs actual on held-out periods.

## 6. Data additions

`AiSuggestion(feature=RESOURCE)` for recommendation snapshots · `ResourceTypeMapping` (`incident_type`, `resource_type`, `priority_order`) · `DemandForecast` (`id`, `generated_at`, `bucket_start`, `zone`, `type`, `expected`, `lower`, `upper`, `method`).

## 7. API sketch

| Method | Route | Access |
|---|---|---|
| GET | `/api/responder/incidents/{id}/resource-recommendations` | Responder |
| GET | `/api/admin/analytics/demand-forecast?from=&to=&zone=&type=` | Admin/Responder |
| PATCH | `/api/admin/ai/allocation-config` | Admin |

## 8. UI

"Recommended" ranked list inside the assign dialog with score bars **and numbers**, reasons, caveats; "Assign" button runs the standard assignment flow. Warning banner for coverage gaps. Forecast chart with interval and table alternative.

## 9. Evaluation

Recommendation: agreement rate between top-1 and responder's choice on scenarios, constraint violations (must be zero), response time of scoring. Scenario tests (e.g. nearest unavailable ambulance is never recommended). Forecast: MAE/MAPE vs naive baseline, interval coverage. Report on sample data honestly.

## 10. Risks

| Risk | Mitigation |
|---|---|
| Stale availability | Server re-check; show "last updated" |
| Misleading distance | Label approximate; hide if base location missing |
| Responders over-rely | Advisory label; allow overrides; track override rate |
| Forecast on tiny data | "Insufficient history" state |

## 11. Acceptance criteria

- [ ] Only `AVAILABLE`, type-compatible resources appear in recommendations.
- [ ] Recommendation list explains scores and caveats.
- [ ] Assigning from the list uses the existing atomic assignment flow.
- [ ] A resource that becomes unavailable is rejected safely at assignment time.
- [ ] Coverage-gap warning appears when none are eligible.
- [ ] Demand forecast shows intervals or "insufficient history".

## 12. Demo script

Fire incident with injuries → panel suggests Fire Truck F-03 and Ambulance A-12 with reasons → responder assigns both → resource availability and incident view update.
