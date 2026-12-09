# Feature Spec — AI & Machine Learning Overview (Star Features)

> **Feature group 8 / 10** · Tier: **Star (differentiators)** — advisory layer on top of the core modules
> Read first: [`../Agent.md`](../Agent.md) §7–8, [`../docs/DATA_MODEL.md`](../docs/DATA_MODEL.md) (note: *"Do not infer priority automatically from free-text without a validated triage policy."*)

## 1. Purpose

Define the shared rules, architecture, and data for every AI/ML feature so the seven star features behave consistently and safely. AI **assists humans**; it never replaces a responder's decision or changes official records on its own.

## 2. Full AI feature list → spec map

| Proposed feature (group 8) | Covered in |
|---|---|
| AI-Powered Incident Classification | `star-features/ai-incident-classification.md` ★ |
| Natural Language Incident Analysis | `star-features/ai-incident-classification.md` (NLP extraction section) |
| ML-Based Emergency Severity Prediction | `star-features/ml-severity-prediction.md` ★ |
| Disaster Image Classification, Fire & Smoke Detection, Flood Image Detection | `star-features/disaster-image-analysis.md` ★ |
| Emergency Hotspot Detection, Incident Clustering | `star-features/emergency-hotspot-detection.md` ★ |
| Resource Demand Prediction, Intelligent Resource Recommendation | `star-features/intelligent-resource-allocation.md` ★ |
| Nearest Shelter Recommendation | `star-features/smart-shelter-recommendation.md` ★ |
| Duplicate Incident Detection | `star-features/duplicate-incident-detection.md` ★ |
| Multilingual AI Safety Assistant | Section 8 below (stretch; not in the 7 recommended stars) |

## 3. Non-negotiable AI rules

1. **Advisory only.** AI outputs are *suggestions*. They never set official priority/status, assign resources, close incidents, or message citizens automatically.
2. **Separate storage.** AI results live in `AiSuggestion`, not in the official `priority`/`status`/`incident_type` columns. The citizen's original input is never overwritten.
3. **Human decision recorded.** When a responder accepts, edits, or dismisses a suggestion, record it (`accepted`/`overridden`/`dismissed`, actor, time).
4. **Labelled in the UI.** Every AI output shows "AI suggestion", confidence, and "unverified" until a human acts.
5. **Graceful failure.** If a model errors or times out, the core flow continues unchanged (report still submits; queue still loads).
6. **No invented facts.** AI must not generate emergency numbers, shelter details, or official instructions. Safety text comes from reviewed records.
7. **Privacy.** Send only the minimum data to a model; no reporter contact details; if an external AI service is used, disclose it, avoid sharing identifiers, and keep it behind a feature flag.
8. **Feature flags.** Each AI feature can be switched off in `SystemConfig` without breaking anything.
9. **Safety-first asymmetry.** When uncertain, prefer routing to a human and over-triage (flag for review) rather than under-triage.
10. **Honest metrics.** Report precision/recall on **labelled sample/synthetic data** as such; never claim real-world accuracy that was not measured.
11. **Demo data.** Training/eval data created for the demo is labelled `is_demo`/synthetic.

## 4. Shared architecture (technology-neutral)

```mermaid
flowchart LR
  INC[Incident created/updated] --> Q[AI job queue / async task]
  Q --> S1[Classification]
  Q --> S2[Severity]
  Q --> S3[Image analysis]
  Q --> S4[Duplicate check]
  S1 & S2 & S3 & S4 --> AS[(AiSuggestion)]
  AS --> UI[Responder dashboard: suggestion chips]
  UI --> H{Human decision}
  H -->|accept / override / dismiss| FB[(AiFeedback)]
  FB --> EV[Evaluation & retraining data]
  BATCH[Scheduled jobs] --> S5[Hotspots] & S6[Demand forecast]
  S5 & S6 --> AN[(Analytics views)]
```

- **Async by default**: submission returns immediately; AI results arrive after. Real-time AI at submit time (e.g. duplicate hint) must have a short timeout and a safe fallback.
- **Inference service boundary**: a module/service interface (`predict(input) → {label, score, explanation, model_version}`) so models can be swapped (rules → classical ML → pretrained → hosted) without touching callers.
- **Baseline first**: every feature ships with a transparent rule/heuristic baseline; ML must beat it on the evaluation set to be enabled.

## 5. Shared data model (proposal)

| Entity | Fields |
|---|---|
| `AiSuggestion` | `id`, `incident_id`, `feature` (`CLASSIFICATION`/`SEVERITY`/`IMAGE`/`DUPLICATE`/`RESOURCE`/`SHELTER`), `output_json`, `confidence`, `model_version`, `explanation`, `status` (`PENDING`/`ACCEPTED`/`OVERRIDDEN`/`DISMISSED`), `decided_by`, `decided_at`, `created_at` |
| `AiModelVersion` | `id`, `feature`, `name`, `version`, `kind` (`RULES`/`ML`/`PRETRAINED`/`HOSTED`), `trained_on`, `metrics_json`, `is_active`, `created_at` |
| `AiFeedback` | `suggestion_id`, `final_value`, `reason_code`, `created_at` |
| `AiJob` | `id`, `incident_id`, `feature`, `status`, `error`, `started_at`, `finished_at` |

Config flags: `AI_CLASSIFICATION_ENABLED`, `AI_SEVERITY_ENABLED`, `AI_IMAGE_ENABLED`, `AI_DUPLICATE_ENABLED`, `AI_RESOURCE_ENABLED`, `AI_SHELTER_ENABLED`, `AI_HOTSPOT_ENABLED`.

## 6. API sketch

| Method | Route | Access |
|---|---|---|
| GET | `/api/responder/incidents/{id}/ai-suggestions` | Responder |
| POST | `/api/responder/ai-suggestions/{id}/decision` | Responder (`accept`/`override`/`dismiss` + reason) |
| GET | `/api/admin/ai/models` | Admin |
| PATCH | `/api/admin/ai/config` | Admin (feature flags) |
| GET | `/api/admin/ai/metrics` | Admin (acceptance rate, override rate, latency) |

## 7. Evaluation and monitoring

- Offline: labelled evaluation set, confusion matrix, per-class precision/recall, calibration of confidence.
- Online: suggestion **acceptance rate**, **override rate**, latency, failure rate, drift in input distribution.
- Release gate: a model/rule set is enabled only after meeting documented thresholds and an expert review of failure cases.

## 8. Multilingual AI safety assistant (stretch, optional)

- Answers *only* from the reviewed safety guidance/contacts/shelter records (retrieval over approved content), cites the source record, and says "I don't have that information" otherwise.
- Always shows the emergency-number shortcut and a disclaimer; never gives medical or legal instructions beyond approved text.
- Not a dispatch channel; cannot create incidents without explicit user confirmation.
- Language list follows `additional-features.md` §3.5.

## 9. Acceptance criteria (cross-cutting)

- [ ] No AI path writes to official `priority`, `status`, or `incident_type` without a human action.
- [ ] Every suggestion shows label, confidence, and model version; humans can accept/override/dismiss.
- [ ] Turning off any AI flag leaves the core journey working.
- [ ] AI failure/timeout never blocks incident submission or responder updates.
- [ ] Decisions and overrides are stored and reported in AI metrics.
- [ ] Documentation of data sources, training data, and metrics is included per feature.
