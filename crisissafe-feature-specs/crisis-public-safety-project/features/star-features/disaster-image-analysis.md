# ★ Star Feature 3 — Disaster Image Analysis

> Tier: **Star** · Module: 1 (optional image upload) · Shared rules: [`../ai-ml-overview.md`](../ai-ml-overview.md)
> Covers: **Disaster Image Classification**, **Fire & Smoke Detection**, **Flood Image Detection**.

## 1. Problem

Photos carry rich evidence, but responders must open and judge each one manually. Photos may also be irrelevant, misleading, or mislabelled.

## 2. What it does

For each uploaded incident image, run analysis asynchronously and produce:
- **Scene class**: fire, smoke, flood/standing water, vehicle accident, structural damage, other, no-hazard-detected.
- **Detector outputs**: fire present, smoke present, flood water present (confidence each; optional bounding boxes/heatmap).
- **Consistency check**: does the image agree with the reported type? (mismatch → review hint, never rejection)
- **Quality flags**: very blurry/dark, duplicate image (hash), screenshot/unrelated.

Stored as `AiSuggestion(feature=IMAGE)`; the original image and report are untouched.

## 3. Inputs / outputs

```json
{
  "scene_class": "FIRE",
  "scores": {"fire": 0.91, "smoke": 0.88, "flood": 0.02, "accident": 0.05},
  "regions": [{"label":"smoke","bbox":[0.12,0.05,0.80,0.55],"score":0.88}],
  "matches_reported_type": true,
  "quality": {"blur":"low","too_dark":false},
  "image_hash": "phash:...",
  "model_version": "img-pretrained-0.1"
}
```

## 4. Approach

| Stage | Method |
|---|---|
| Baseline | Simple image heuristics (e.g. color/brightness cues) are weak — treat as *demo only*, or skip and use pretrained |
| v1 | **Pretrained image classifier** fine-tuned (transfer learning) on a small labelled set of fire/smoke/flood/accident/neutral images |
| v2 | Object-detection model for localized fire/smoke; explainability via heatmap overlay |

Use **licensed or public-domain/open datasets** and respect their terms; document each dataset's source and license in the model card. Include many negative/“hard negative” images (sunsets, steam, fog, red objects, puddles, rivers) to limit false alarms.

## 5. Functional requirements

- **IMG-01** Triggered after the image passes upload validation; runs asynchronously; timeouts/failures never block the report.
- **IMG-02** Never auto-reject or delete an image based on AI output.
- **IMG-03** "No hazard detected" must read "AI did not detect a hazard — this does **not** mean the situation is safe."
- **IMG-04** Mismatch with reported type adds a review hint; it does not change the type.
- **IMG-05** Thresholds are per class and configurable; borderline results show "uncertain".
- **IMG-06** Results feed severity prediction as optional features.
- **IMG-07** Perceptual hash computed for duplicate-image detection (see duplicate feature).
- **IMG-08** Image is processed server-side from private storage; no public URLs; no sending to third parties unless explicitly configured and disclosed.
- **IMG-09** EXIF handling: strip metadata from any publicly served copy; GPS EXIF may be used **only** as a responder-visible verification hint, never published.
- **IMG-10** Faces/license plates: do not run identification; optionally blur in non-responder views.
- **IMG-11** Model is robust to file corruption and decompression bombs (size/dimension limits before inference).
- **IMG-12** Responder UI shows image with optional overlay toggle and the model version.

## 6. UI

Responder incident page: image thumbnail with chips (🔥 Fire 91% · Smoke 88%), "AI-generated" label, overlay toggle, mismatch warning, quality warnings. Citizen sees none of the AI chips by default.

## 7. Evaluation

Per-class precision/recall/F1, **false-negative rate for fire and flood** (priority), false-positive rate on hard negatives, confusion matrix, performance by lighting/night/low resolution/compressed images, inference latency (CPU-friendly target for demo). Evaluate on images **not** used in training; report dataset sizes honestly.

## 8. Risks

| Risk | Mitigation |
|---|---|
| False reassurance from "no hazard" | Mandatory disclaimer wording; never downgrade |
| AI-generated/old/stock images | Treat as evidence only; responders verify; hash reuse detection |
| Privacy (faces, locations) | Private storage, no ID, EXIF stripped for public |
| Dataset bias | Diverse data, per-condition evaluation |

## 9. Acceptance criteria

- [ ] An uploaded fire image yields fire/smoke scores stored as a suggestion.
- [ ] A neutral/no-hazard image does not trigger a hazard label and shows the disclaimer.
- [ ] Mismatch hint appears when image and reported type disagree.
- [ ] Failure in the model leaves the incident and image intact.
- [ ] No public endpoint exposes the image path or AI output.
- [ ] Model card lists data sources, licenses, metrics, and limitations.

## 10. Demo script

Upload a flooded-street photo labelled "Other" → responder sees "Flood 87%, mismatch with reported type" → responder updates type via normal flow.
