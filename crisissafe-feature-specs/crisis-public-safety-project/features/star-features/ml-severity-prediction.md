# ★ Star Feature 2 — ML Severity Prediction

> Tier: **Star** · Module: 1 · Shared rules: [`../ai-ml-overview.md`](../ai-ml-overview.md)
> ⚠ `DATA_MODEL.md` warns against inferring priority from free text without a **validated triage policy**. This feature is therefore **advisory** and gated behind that policy.

## 1. Problem

Responders must triage many reports quickly. A consistent, explainable severity suggestion helps surface the most urgent incidents first.

## 2. What it does

Produces a **suggested severity** (`LOW`/`MEDIUM`/`HIGH`/`CRITICAL`, aligned with the priority scale) plus a numeric risk score and the factors behind it. The official `priority` field is changed **only** by a responder.

## 3. Inputs / outputs

| Inputs | Source |
|---|---|
| Incident type (user + AI-suggested) | `Incident`, `AiSuggestion` |
| Text signals: injuries, trapped/unconscious, number of people, vulnerable persons, spreading/worsening language | NLP extraction (see classification) |
| Image signals: fire/smoke/flood confidence | `disaster-image-analysis.md` |
| Context: time of day, area risk (hotspot), proximity to shelters/hospitals (optional), concurrent incidents nearby | Derived |

```json
{
  "suggested_severity": "HIGH",
  "risk_score": 0.78,
  "confidence": 0.71,
  "factors": [
    {"factor":"injuries mentioned","weight":0.30},
    {"factor":"smoke detected in image (0.82)","weight":0.25},
    {"factor":"3+ people affected","weight":0.15}
  ],
  "floor_rule_applied": null,
  "model_version": "sev-rules-0.1"
}
```

## 4. Approach

| Stage | Method |
|---|---|
| Baseline | **Rule-based triage score** built from a domain-expert-approved table (weights per signal); transparent |
| ML v1 | Gradient-boosted trees or logistic regression on structured + text-derived features |
| ML v2 | Ordinal model (respects LOW<…<CRITICAL), calibrated probabilities |

**Safety rules (hard-coded, not learned):**
- *Life-threat floor:* indicators like "not breathing", "trapped", "unconscious", "fire spreading" ⇒ suggestion is **at least HIGH** regardless of model output.
- *No auto-downgrade:* the model can never lower a priority a responder already set.
- *Uncertain ⇒ escalate for review:* low confidence shows "needs human triage" rather than a low severity.

## 5. Data and training

- No real historical triage labels exist yet. Start with the rule baseline + **synthetic labelled scenarios** written with a domain reviewer; label as demo.
- Later: use responder-set priorities as labels (noting responder decisions are themselves imperfect and may encode bias).
- Split by time, not random, once real data exists. Keep an expert-reviewed evaluation set of tricky cases.

## 6. Functional requirements

- **SEV-01** Stored as `AiSuggestion(feature=SEVERITY)`; never writes official `priority`.
- **SEV-02** Responder queue can sort/filter by *suggested* severity **separately** from official priority; labelled clearly.
- **SEV-03** Factors/explanation always shown (top contributors).
- **SEV-04** Recomputes when material new info arrives (image result, edit, nearby duplicate/cluster) and keeps version history.
- **SEV-05** Floor rules and thresholds configurable in `SystemConfig` and audited.
- **SEV-06** Not shown to citizens as an official priority; citizens see only the responder-set status/priority per policy.
- **SEV-07** Feature disabled by default until the triage policy is confirmed (flag `AI_SEVERITY_ENABLED`).
- **SEV-08** Fairness check: compare suggestion distributions across areas/languages; investigate gaps.

## 7. UI

Responder incident card: badge "AI-suggested: HIGH (unverified)" next to the official priority; expandable "Why?" list; one-click "Apply as priority" (opens normal priority update with confirmation); "Dismiss". Queue sort option "Suggested urgency". Text + icon + color (never color only).

## 8. Evaluation

- Ordinal metrics: weighted kappa, MAE on ordinal scale.
- **Recall for HIGH/CRITICAL** (primary safety metric) and under-triage rate (suggested lower than expert label) — minimize; report over-triage rate separately.
- Calibration (reliability curve), override rate, time-to-priority change with vs without suggestion (demo study).

## 9. Risks

| Risk | Mitigation |
|---|---|
| Under-triage of a real emergency | Floor rules, escalate-on-uncertainty, human review, track under-triage |
| Automation bias | Clear labels, show reasoning, track overrides |
| Biased labels/areas | Fairness checks, expert review |
| Gaming by fake reports | Rate limits, duplicate detection, responder verification |

## 10. Acceptance criteria

- [ ] Suggestion appears for new incidents, separate from official priority.
- [ ] Life-threat floor rule demonstrably raises suggestions in tests.
- [ ] Applying a suggestion requires an explicit responder action and is audited.
- [ ] Disabling the flag removes the UI element and leaves triage unaffected.
- [ ] Evaluation report includes under-triage rate on the sample set.

## 11. Demo script

Submit "man unconscious after crash, 2 injured" → baseline suggests CRITICAL with factors → responder opens "Why?", applies priority → audit log records actor and source "AI-suggested".
