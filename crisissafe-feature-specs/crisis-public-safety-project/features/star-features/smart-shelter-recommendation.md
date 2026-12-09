# ★ Star Feature 6 — Smart Shelter Recommendation

> Tier: **Star** · Module: 3 (Evacuation & Public Safety) · Shared rules: [`../ai-ml-overview.md`](../ai-ml-overview.md)
> Covers: **Nearest Shelter Recommendation**.

## 1. Problem

"Nearest" is not always "best": a shelter may be inside the hazard zone, closed, lacking needed facilities, or too small. People in distress need a clear, safe suggestion with reasons.

## 2. What it does

Given a location (GPS, typed area, or incident location) and optional needs/disaster type, return a ranked short list of shelters with **distance, reasons, and warnings**. Works for citizens (public) and responders (for evacuation planning).

## 3. Inputs / outputs

| Input | Notes |
|---|---|
| Location | Required (GPS or manual); not stored unless user is submitting an incident |
| Disaster type | Optional: flood, fire, earthquake… |
| Needs | Optional filters: wheelchair access, medical facility, pets, family/children, power, food, water |
| Party size | Optional |

```json
{
  "recommendations": [
    {"shelter_id":"S-03","name":"Sample Community Hall (sample data)","distance_km":1.8,
     "distance_basis":"straight-line, approximate","status":"OPEN",
     "score":0.88,
     "reasons":["within 2 km","has medical room","wheelchair accessible"],
     "warnings":["occupancy last updated 3h ago"]},
    {"shelter_id":"S-01","distance_km":0.9,"score":0.52,
     "warnings":["near reported flood area — may be affected"]}
  ],
  "excluded":[{"shelter_id":"S-05","reason":"marked CLOSED"}],
  "model_version":"shelter-rules-0.1"
}
```

## 4. Scoring approach

Hard filters: `is_active`, status not `CLOSED`, shelter not flagged unsafe, needs filters (if mandatory).

Weighted factors (configurable): distance (straight-line; routed distance optional later) · facility match to needs · stated capacity vs party size · verified occupancy/availability **only if fresh** · hazard proximity penalty (shelter near active incidents/clusters of the same disaster type) · disaster-type suitability (e.g. upper floors for flood — only if recorded in shelter data).

Stages: rules baseline → (optional) learned weighting from user selections/feedback. A simple transparent rule scorer is sufficient and preferred.

## 5. Functional requirements

- **SHL-01** Public endpoint, no login; location sent per request and not persisted (or stored only coarse, aggregated, with consent).
- **SHL-02** Distance labelled "approximate straight-line" unless real routing is integrated.
- **SHL-03** **Never state that a shelter has free space** unless verified, timestamped occupancy exists; otherwise show "capacity (stated): N — availability not verified" (README §9).
- **SHL-04** Warnings for stale data, missing contacts, or hazard proximity are always displayed with the result.
- **SHL-05** If no shelter qualifies → clear message, widen-search option, and emergency contacts.
- **SHL-06** Explanations for each result ("why recommended").
- **SHL-07** Sample/demo shelters carry a "Sample data" badge; recommendations on demo data are labelled as demonstration.
- **SHL-08** Accessible list-first result; map optional.
- **SHL-09** Responders can see the recommendation for an incident's location and use it in evacuation advice; any citizen-facing message still follows reviewed guidance.
- **SHL-10** Admin can mark a shelter unsafe/closed instantly; recommendation reflects it on next request.
- **SHL-11** Rate limiting on the public endpoint.

## 6. Data additions

`Shelter.facility_tags[]`, `status`, `current_occupancy`, `occupancy_updated_at`, `accessibility_notes`, `is_demo` (see `evacuation-public-safety.md`) · `ShelterFlag` (`shelter_id`, `type` such as `UNSAFE`/`HAZARD_NEARBY`, `set_by`, `set_at`, `expires_at`) · config for weights.

## 7. API sketch

| Method | Route | Access |
|---|---|---|
| GET | `/api/shelters/recommend?lat=&lng=&disaster=&needs=&party=` | Public |
| GET | `/api/responder/incidents/{id}/shelter-recommendations` | Responder |

## 8. UI

"Find best shelter" button on Safety & Shelters and on the tracking page: location prompt → ranked cards (name, approx. distance, status text, facility chips with labels, reasons, warnings, tap-to-call, copy address). Visible disclaimer: "Confirm with the shelter contact before travelling; follow local authority instructions."

## 9. Evaluation

Scenario tests: closed shelters never appear; mandatory-needs filter respected; hazard-adjacent shelter ranked lower with a warning; ties handled deterministically. Metrics: constraint-violation rate (must be 0), rank agreement with expert-chosen best shelter on test cases, response latency.

## 10. Risks

| Risk | Mitigation |
|---|---|
| Sending people to a full/unsafe shelter | No availability claims without verified data; warnings; contact prompt |
| Location privacy | Don't persist; HTTPS; coarse logging |
| Outdated shelter data | `updated_at` display; admin review reminders |

## 11. Acceptance criteria

- [ ] Recommendation returns ranked shelters with distance, reasons, and warnings.
- [ ] Closed/inactive/unsafe shelters are excluded.
- [ ] Needs filters narrow results correctly.
- [ ] No claim of free capacity without fresh verified occupancy.
- [ ] Works without map and without login.
- [ ] Empty result shows guidance and emergency contacts.

## 12. Demo script

Citizen enters their area, ticks "wheelchair access" → sees 3 sample shelters ranked with reasons; one flagged "near reported flood area".
