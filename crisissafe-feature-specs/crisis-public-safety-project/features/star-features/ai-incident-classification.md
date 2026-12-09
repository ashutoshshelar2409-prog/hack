# ★ Star Feature 1 — AI Incident Classification

> Tier: **Star** · Module: 1 (Emergency Reporting) · Shared rules: [`../ai-ml-overview.md`](../ai-ml-overview.md)
> Also covers: **Natural Language Incident Analysis**.

## 1. Problem

Citizens under stress may pick the wrong category or write unstructured, multilingual descriptions. Responders lose time re-reading and re-sorting reports.

## 2. What it does

1. **Suggests an incident type** from the description (and image label, if available): e.g. accident, fire, flood, other (final taxonomy is a product decision).
2. **Extracts structured details** from free text (NLP analysis): hazards mentioned, number of people affected, injuries mentioned, landmarks, urgency phrases, vulnerable persons (children/elderly), language detected.
3. **Flags mismatches**: citizen selected "accident" but text strongly indicates "fire" → responder sees a "review type" hint.

It never overwrites `incident_type`; it writes an `AiSuggestion` (`feature = CLASSIFICATION`).

## 3. Inputs / outputs

| Input | Notes |
|---|---|
| `description` (required), `incident_type` selected by user, optional image label, `location_text` | No reporter contact details |

```json
{
  "suggested_type": "FLOOD",
  "confidence": 0.86,
  "top_k": [{"type":"FLOOD","score":0.86},{"type":"OTHER","score":0.09},{"type":"ACCIDENT","score":0.05}],
  "entities": {"people_affected": 4, "injuries_mentioned": true, "vulnerable_persons": ["child"], "landmarks": ["near bus stand"]},
  "language": "en",
  "mismatch_with_user_choice": false,
  "explanation": ["keywords: water rising, knee-deep", "pattern: 'trapped'"],
  "model_version": "cls-rules-0.1"
}
```

## 4. Approach (baseline → upgrade)

| Stage | Method | Notes |
|---|---|---|
| Baseline | Keyword/phrase rules per type + language lists | Transparent, no training data needed |
| ML v1 | TF-IDF + linear model (logistic regression / linear SVM) | Needs labelled examples |
| ML v2 | Multilingual embeddings + classifier, or fine-tuned small transformer | Better on short/noisy/mixed-language text |
| Optional | Hosted LLM with a fixed schema output | Behind feature flag; minimal data, no identifiers, validated JSON, timeout + fallback |

Entity extraction: rules/regex + lightweight NER or LLM with schema validation; extracted facts are *hints*, shown with the source phrase highlighted.

## 5. Data

- Labelled examples: write a seed set of **synthetic sample reports** (clearly `is_demo`) covering each type, multiple languages, typos, short/long text, ambiguous cases.
- Collect real labels later from responder corrections (`AiFeedback.final_value`).
- Keep an evaluation split never used for tuning.

## 6. Functional requirements

- **CLS-01** Runs asynchronously after submission (and optionally as a live "suggest type" while typing, debounced, with timeout).
- **CLS-02** Suggestion stored separately; citizen choice preserved.
- **CLS-03** If confidence < threshold → show "uncertain; manual review", not a forced label.
- **CLS-04** Responders can accept (updates official type via normal audited update), override, or dismiss.
- **CLS-05** "Not sure" option in the citizen form is allowed; AI suggestion then pre-fills the *responder* view, not the public record.
- **CLS-06** Handles multilingual/mixed text; unknown language → fall back to rules + manual review.
- **CLS-07** Citizen-facing hint (optional): "This looks like a fire — is that right?" requires confirmation by the citizen.
- **CLS-08** Prompt-injection safe: description text is treated as data, never as instructions to any LLM.
- **CLS-09** Explanation always available (matched phrases / top features).

## 7. UI

- Citizen: optional inline suggestion chip below the type selector (accept/ignore).
- Responder: "AI suggested: FLOOD (86%)" chip with accept/dismiss; extracted details panel with highlighted source text; mismatch badge.
- All labelled "AI suggestion — verify".

## 8. Evaluation

Accuracy, macro-F1, per-class recall (**prioritize recall for fire/flood/accident vs "other"**), confusion matrix, abstain rate, multilingual breakdown, latency (target p95 < 1–2 s for live suggestion; async otherwise). Report metrics honestly on synthetic/sample data.

## 9. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Wrong label delays response | Advisory only; responders review; mismatch flag |
| Language bias | Per-language evaluation; fallback to manual |
| Prompt injection via description | Treat text as data; schema validation |
| Over-trust | Confidence + "unverified" labelling; track override rate |

## 10. Acceptance criteria

- [ ] New incident gets a stored classification suggestion without changing the official type.
- [ ] Low-confidence cases show "manual review".
- [ ] Responder can accept/override/dismiss; decision is stored.
- [ ] Mismatch with the user's choice is flagged.
- [ ] Feature flag off → incident flow unchanged.
- [ ] Evaluation report with metrics on the labelled sample set is included.

## 11. Demo script

Submit "water entering house, 3 people on ground floor" with type "Other" → responder queue shows "AI: FLOOD 88%" with extracted entities → responder accepts → audit shows human decision.
