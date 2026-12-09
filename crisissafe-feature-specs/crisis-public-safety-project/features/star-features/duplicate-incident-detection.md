# ★ Star Feature 7 — Duplicate Incident Detection

> Tier: **Star** · Module: 1 (Emergency Reporting) · Shared rules: [`../ai-ml-overview.md`](../ai-ml-overview.md)

## 1. Problem

In a real emergency many people report the same event. Duplicates flood the queue, waste responder attention, and may trigger redundant assignments — but suppressing a real separate emergency would be dangerous.

## 2. What it does

Detects likely duplicates/related reports and **links** them — it never deletes, hides, or blocks a report.

- **At review time (primary):** responder sees "Possible duplicates (3)" with similarity reasons and can **link/merge** them into a primary incident.
- **At submission (optional, careful):** citizen is shown "A similar incident was reported nearby — does this look like the same event?" with *only privacy-safe public info*; they can still submit their own report.

## 3. Signals

| Signal | Method |
|---|---|
| Time proximity | Created within a configurable window (e.g. 60 min, type-dependent) |
| Geographic proximity | Distance threshold between coordinates; or same normalized landmark/address |
| Type agreement | Same/compatible type (user or AI-suggested) |
| Text similarity | TF-IDF cosine or multilingual sentence embeddings |
| Image similarity | Perceptual hash / image embedding distance |
| Reporter | Same reporter submitting repeatedly (likely retry or follow-up) |

Combined into a duplicate score with explanation. Baseline: rule-based (time AND distance AND type) → ML: logistic regression/GBM on pair features → optional embeddings.

## 4. Outputs

```json
{
  "candidates": [
    {"incident_id":"INC-…","score":0.91,"relation":"LIKELY_DUPLICATE",
     "reasons":["same type FLOOD","180 m apart","12 min apart","text similarity 0.82"]},
    {"incident_id":"INC-…","score":0.58,"relation":"RELATED"}
  ],
  "model_version":"dup-rules-0.1"
}
```
Relations: `LIKELY_DUPLICATE`, `RELATED` (same event, distinct needs), `UNRELATED`.

## 5. Functional requirements

- **DUP-01** Never auto-delete/hide/merge; AI only proposes (`AiSuggestion(feature=DUPLICATE)`).
- **DUP-02** Responder action **Link as duplicate of…** sets `Incident.duplicate_of` (primary) and creates audit + timeline events; the duplicate remains readable and keeps its own reporter.
- **DUP-03** Merge semantics: primary keeps status/priority/assignments; duplicates inherit **display** of the primary's public status so reporters still get updates; extra details/images from duplicates are surfaced on the primary ("+3 additional reports").
- **DUP-04** **Unlink** is possible if wrongly linked (audited).
- **DUP-05** Count of linked reports is shown and can *inform* (not set) severity: "multiple independent reports" is a confidence signal.
- **DUP-06** Submission-time hint never blocks submission and never reveals other reporters' details, exact location, description, or images.
- **DUP-07** Differentiate **retry duplicates** (same reporter + idempotency key / near-identical content in seconds) → silently collapse into one record per INC-03.
- **DUP-08** Thresholds configurable; separate thresholds for "possible" and "likely".
- **DUP-09** Handles missing coordinates (falls back to text/landmark/type/time).
- **DUP-10** Spam/abuse protection: many near-identical reports from one source flagged for review (feeds rate limiting).
- **DUP-11** Linked duplicates are included in clustering/hotspot inputs as **one event** option to avoid inflated counts, with a toggle.

## 6. Data additions

`Incident.duplicate_of` (nullable FK) · `IncidentLink` (`incident_id`, `linked_incident_id`, `relation`, `created_by`, `created_at`, `score`, `reasons_json`) · `AiSuggestion(feature=DUPLICATE)` · config: `DUP_TIME_WINDOW_MIN`, `DUP_DISTANCE_M`, `DUP_THRESHOLD_POSSIBLE`, `DUP_THRESHOLD_LIKELY`.

## 7. API sketch

| Method | Route | Access |
|---|---|---|
| GET | `/api/responder/incidents/{id}/duplicates` | Responder |
| POST | `/api/responder/incidents/{id}/link` (`primary_id`, `relation`) | Responder |
| DELETE | `/api/responder/incidents/{id}/link` | Responder |
| POST | `/api/incidents/similar-check` (type, coarse location, description hash) | Public, rate limited — returns only "similar report exists: yes/no + public status" |

## 8. UI

Responder: "Possible duplicates" panel with score, reasons, side-by-side comparison, **Link** / **Not a duplicate** buttons; badges in queue ("+3 reports"). Citizen (optional): neutral message "Others may have reported something similar nearby — you can still submit yours."

## 9. Evaluation

Planted-duplicate scenarios in synthetic data: precision/recall of LIKELY_DUPLICATE, **false-merge rate** (must be very low — a wrong merge is the dangerous error), time-to-detect, behavior with missing fields and multilingual text. Report on sample data honestly.

## 10. Risks

| Risk | Mitigation |
|---|---|
| Two real emergencies wrongly merged | Human-confirmed linking only; unlink; keep separate records and assignments |
| Info leak through hint | Return only boolean/public status |
| Gaming to suppress reports | Never block; rate-limit abuse; audit links |

## 11. Acceptance criteria

- [ ] Seeded near-duplicate reports appear as candidates with reasons.
- [ ] Linking requires a responder action, is audited, and is reversible.
- [ ] Linked duplicates still show correct public status to their reporters.
- [ ] Submission-time hint never blocks submission or exposes others' data.
- [ ] Retry double-submits create a single incident.
- [ ] Feature flag off → no candidates/hints; core flow unchanged.

## 12. Demo script

Three sample reports of the same fire within 10 minutes → responder sees "+2 possible duplicates" → links them → queue shows one incident with "3 reports"; all three reporters see the same updated status.
