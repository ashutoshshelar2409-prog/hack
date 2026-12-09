"""AI/ML advisory services for all Star Features (advisory only, feature-flagged, auditable)."""

import json
import re
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.ai import AiFeedback, AiSuggestion, SystemConfig
from app.models.audit import AuditEvent
from app.models.enums import IncidentStatus, ResourceAvailability, ResourceType
from app.models.incident import Incident, IncidentEvent
from app.models.resource import Resource
from app.models.safety import Shelter
from app.models.user import User
from app.services.safety import _haversine_km

DEFAULT_AI_FLAGS: dict[str, bool] = {
    "AI_CLASSIFICATION_ENABLED": True,
    "AI_SEVERITY_ENABLED": True,
    "AI_DUPLICATE_ENABLED": True,
    "AI_HOTSPOT_ENABLED": True,
    "AI_RESOURCE_ENABLED": True,
    "AI_SHELTER_ENABLED": True,
}

TYPE_KEYWORDS: dict[str, list[str]] = {
    "FIRE": ["fire", "smoke", "flames", "burning", "blaze", "explosion"],
    "FLOOD": ["flood", "water", "submerged", "waterlogging", "river", "overflow", "drowning"],
    "ACCIDENT": ["crash", "collision", "accident", "vehicle", "car", "bus", "truck", "hit"],
    "MEDICAL": ["unconscious", "bleeding", "injured", "heart", "breathing", "ambulance", "collapsed"],
}

LIFE_THREAT_PHRASES = [
    "not breathing",
    "unconscious",
    "trapped",
    "fire spreading",
    "severe bleeding",
    "collapsed",
]

INCIDENT_TO_RESOURCE_TYPES: dict[str, list[str]] = {
    "FIRE": [ResourceType.FIRE_TRUCK.value, ResourceType.AMBULANCE.value, ResourceType.RESCUE_TEAM.value],
    "FLOOD": [ResourceType.RESCUE_TEAM.value, ResourceType.AMBULANCE.value],
    "ACCIDENT": [ResourceType.AMBULANCE.value, ResourceType.RESCUE_TEAM.value, ResourceType.FIRE_TRUCK.value],
    "MEDICAL": [ResourceType.AMBULANCE.value, ResourceType.RESCUE_TEAM.value],
    "OTHER": [ResourceType.RESCUE_TEAM.value, ResourceType.AMBULANCE.value],
}


class AiSuggestionResponse(BaseModel):
    id: str
    incident_id: str
    feature: str
    output: dict
    confidence: float | None
    model_version: str
    status: str
    decided_by: str | None
    decided_at: datetime | None
    created_at: datetime


class AiDecisionRequest(BaseModel):
    decision: str = Field(pattern="^(ACCEPTED|OVERRIDDEN|DISMISSED)$")
    final_value: str | None = Field(default=None, max_length=120)
    reason_code: str | None = Field(default=None, max_length=64)


class AiFlagUpdateRequest(BaseModel):
    key: str
    enabled: bool


class ResourceRecommendationItem(BaseModel):
    resource_id: str
    name: str
    resource_type: str
    score: float
    reasons: list[str]
    caveats: list[str]


class ResourceRecommendationsResponse(BaseModel):
    recommendations: list[ResourceRecommendationItem]
    coverage_warning: str | None
    model_version: str


class HotspotClusterItem(BaseModel):
    cell_id: str
    center_lat: float
    center_lng: float
    incident_count: int
    dominant_type: str
    incident_references: list[str]


class HotspotsResponse(BaseModel):
    clusters: list[HotspotClusterItem]
    heat_points: list[list[float]]
    k_threshold: int
    method: str


class ShelterRecommendationItem(BaseModel):
    shelter_id: str
    name: str
    address: str
    status: str
    distance_km: float | None
    distance_basis: str
    score: float
    reasons: list[str]
    warnings: list[str]
    is_demo: bool


class ShelterRecommendationsResponse(BaseModel):
    recommendations: list[ShelterRecommendationItem]
    excluded_count: int
    model_version: str


async def get_ai_flags(db: AsyncSession) -> dict[str, bool]:
    """Read AI feature flags from SystemConfig with safe defaults."""
    flags = dict(DEFAULT_AI_FLAGS)
    rows = (
        await db.execute(select(SystemConfig).where(SystemConfig.key.in_(list(DEFAULT_AI_FLAGS.keys()))))
    ).scalars().all()
    for row in rows:
        flags[row.key] = row.value.lower() == "true"
    return flags


async def set_ai_flag(
    db: AsyncSession, *, admin: User, key: str, enabled: bool
) -> dict[str, bool]:
    """Update one AI feature flag (Admin-only, audited)."""
    if key not in DEFAULT_AI_FLAGS:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Unknown AI flag.")
    existing = (
        await db.execute(select(SystemConfig).where(SystemConfig.key == key))
    ).scalar_one_or_none()
    val = "true" if enabled else "false"
    if existing is None:
        db.add(SystemConfig(key=key, value=val, updated_by=admin.id))
    else:
        existing.value = val
        existing.updated_by = admin.id
    db.add(
        AuditEvent(
            actor_id=admin.id,
            entity_type="SYSTEM_CONFIG",
            entity_id=key,
            action="AI_FLAG_UPDATED",
            change_summary=f"{key} = {val}",
        )
    )
    await db.commit()
    return await get_ai_flags(db)


def classify_incident_text(description: str, user_type: str) -> tuple[dict, float]:
    """Rule-based baseline classification + NLP entity extraction."""
    lower = description.lower()
    scores: dict[str, float] = {}
    matched_phrases: list[str] = []
    for inc_type, keywords in TYPE_KEYWORDS.items():
        hits = [kw for kw in keywords if kw in lower]
        if hits:
            matched_phrases.extend(hits)
        scores[inc_type] = len(hits)

    best_type = max(scores, key=lambda k: scores[k])
    best_hits = scores[best_type]
    if best_hits == 0:
        suggested = "OTHER"
        confidence = 0.45
    else:
        suggested = best_type
        confidence = min(0.95, 0.58 + 0.12 * best_hits)

    injuries_mentioned = any(w in lower for w in ["injur", "hurt", "bleed", "unconscious", "pain"])
    vulnerable = [w for w in ["child", "children", "elderly", "baby", "pregnant"] if w in lower]
    people_match = re.search(r"\b(\d+)\s*(people|persons|injured|trapped)\b", lower)
    people_affected = int(people_match.group(1)) if people_match else None

    output = {
        "suggested_type": suggested,
        "confidence": round(confidence, 2),
        "mismatch_with_user_choice": suggested != "OTHER" and suggested != user_type,
        "entities": {
            "injuries_mentioned": injuries_mentioned,
            "vulnerable_persons": vulnerable,
            "people_affected": people_affected,
        },
        "explanation": matched_phrases[:5] or ["no strong keywords; manual review"],
    }
    return output, round(confidence, 2)


def predict_incident_severity(description: str, incident_type: str) -> tuple[dict, float]:
    """Transparent weighted severity baseline with hard-coded life-threat floor."""
    lower = description.lower()
    risk = 0.25
    factors: list[dict[str, object]] = []

    if incident_type in {"FIRE", "MEDICAL"}:
        risk += 0.2
        factors.append({"factor": f"incident type {incident_type}", "weight": 0.2})

    if any(w in lower for w in ["injur", "bleeding", "smoke", "rising"]):
        risk += 0.25
        factors.append({"factor": "hazard or injury keywords", "weight": 0.25})

    floor_applied: str | None = None
    for phrase in LIFE_THREAT_PHRASES:
        if phrase in lower:
            risk = max(risk, 0.85)
            floor_applied = f"life-threat floor: '{phrase}'"
            factors.append({"factor": floor_applied, "weight": 0.5})
            break

    risk = min(0.99, round(risk, 2))
    if risk >= 0.85:
        severity = "CRITICAL" if floor_applied else "HIGH"
    elif risk >= 0.65:
        severity = "HIGH"
    elif risk >= 0.4:
        severity = "MEDIUM"
    else:
        severity = "LOW"

    output = {
        "suggested_severity": severity,
        "risk_score": risk,
        "factors": factors or [{"factor": "baseline default", "weight": 0.25}],
        "floor_rule_applied": floor_applied,
    }
    return output, risk


async def detect_duplicate_candidates(db: AsyncSession, incident: Incident) -> tuple[dict, float]:
    """Find recent incidents with matching type and spatial/text similarity."""
    cutoff = incident.created_at - timedelta(minutes=60)
    stmt = select(Incident).where(
        Incident.id != incident.id,
        Incident.incident_type == incident.incident_type,
        Incident.created_at >= cutoff,
    )
    others = list((await db.execute(stmt)).scalars().all())
    tokens_a = set(re.findall(r"\w+", incident.description.lower()))
    candidates: list[dict[str, object]] = []

    for other in others:
        reasons: list[str] = [f"same type {incident.incident_type}"]
        score = 0.35

        if (
            incident.latitude is not None
            and incident.longitude is not None
            and other.latitude is not None
            and other.longitude is not None
        ):
            dist_km = _haversine_km(
                incident.latitude, incident.longitude, other.latitude, other.longitude
            )
            if dist_km <= 0.5:
                score += 0.35
                reasons.append(f"{round(dist_km * 1000)} m apart")

        tokens_b = set(re.findall(r"\w+", other.description.lower()))
        if tokens_a and tokens_b:
            jaccard = len(tokens_a & tokens_b) / len(tokens_a | tokens_b)
            if jaccard >= 0.25:
                score += min(0.3, jaccard * 0.5)
                reasons.append(f"text similarity {round(jaccard, 2)}")

        if score >= 0.55:
            candidates.append(
                {
                    "incident_id": other.id,
                    "reference": other.reference,
                    "score": round(min(0.99, score), 2),
                    "relation": "LIKELY_DUPLICATE" if score >= 0.75 else "RELATED",
                    "reasons": reasons,
                }
            )

    candidates.sort(key=lambda c: float(c["score"]), reverse=True)
    top_score = float(candidates[0]["score"]) if candidates else 0.0
    return {"candidates": candidates[:5]}, top_score


async def run_incident_ai_advisory(db: AsyncSession, incident: Incident) -> None:
    """Run enabled AI advisory checks asynchronously/safely without mutating official fields."""
    try:
        flags = await get_ai_flags(db)
        if flags.get("AI_CLASSIFICATION_ENABLED"):
            cls_out, cls_conf = classify_incident_text(
                incident.description, incident.incident_type
            )
            db.add(
                AiSuggestion(
                    id=str(uuid.uuid4()),
                    incident_id=incident.id,
                    feature="CLASSIFICATION",
                    output_json=json.dumps(cls_out),
                    confidence=cls_conf,
                    model_version="cls-rules-0.1",
                )
            )

        if flags.get("AI_SEVERITY_ENABLED"):
            sev_out, sev_conf = predict_incident_severity(
                incident.description, incident.incident_type
            )
            db.add(
                AiSuggestion(
                    id=str(uuid.uuid4()),
                    incident_id=incident.id,
                    feature="SEVERITY",
                    output_json=json.dumps(sev_out),
                    confidence=sev_conf,
                    model_version="sev-rules-0.1",
                )
            )

        if flags.get("AI_DUPLICATE_ENABLED"):
            dup_out, dup_conf = await detect_duplicate_candidates(db, incident)
            if dup_out["candidates"]:
                db.add(
                    AiSuggestion(
                        id=str(uuid.uuid4()),
                        incident_id=incident.id,
                        feature="DUPLICATE",
                        output_json=json.dumps(dup_out),
                        confidence=dup_conf,
                        model_version="dup-rules-0.1",
                    )
                )

        await db.commit()
    except (SQLAlchemyError, ValueError):
        await db.rollback()


async def list_incident_suggestions(
    db: AsyncSession, incident_id: str
) -> list[AiSuggestionResponse]:
    """List AI suggestions for an incident."""
    rows = (
        await db.execute(
            select(AiSuggestion)
            .where(AiSuggestion.incident_id == incident_id)
            .order_by(AiSuggestion.created_at.desc())
        )
    ).scalars().all()
    return [
        AiSuggestionResponse(
            id=r.id,
            incident_id=r.incident_id,
            feature=r.feature,
            output=json.loads(r.output_json),
            confidence=r.confidence,
            model_version=r.model_version,
            status=r.status,
            decided_by=r.decided_by,
            decided_at=r.decided_at,
            created_at=r.created_at,
        )
        for r in rows
    ]


async def record_suggestion_decision(
    db: AsyncSession,
    *,
    responder: User,
    suggestion_id: str,
    payload: AiDecisionRequest,
) -> AiSuggestionResponse:
    """Record a human decision (ACCEPT/OVERRIDE/DISMISS) on an AI suggestion."""
    row = (
        await db.execute(select(AiSuggestion).where(AiSuggestion.id == suggestion_id))
    ).scalar_one_or_none()
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Suggestion not found.")

    row.status = payload.decision
    row.decided_by = responder.id
    row.decided_at = datetime.now(UTC)

    db.add(
        AiFeedback(
            id=str(uuid.uuid4()),
            suggestion_id=row.id,
            final_value=payload.final_value,
            reason_code=payload.reason_code,
            created_by=responder.id,
        )
    )
    db.add(
        AuditEvent(
            actor_id=responder.id,
            entity_type="AI_SUGGESTION",
            entity_id=row.id,
            action=f"AI_SUGGESTION_{payload.decision}",
            change_summary=f"feature={row.feature}; final_value={payload.final_value}",
        )
    )
    await db.commit()
    await db.refresh(row)

    return AiSuggestionResponse(
        id=row.id,
        incident_id=row.incident_id,
        feature=row.feature,
        output=json.loads(row.output_json),
        confidence=row.confidence,
        model_version=row.model_version,
        status=row.status,
        decided_by=row.decided_by,
        decided_at=row.decided_at,
        created_at=row.created_at,
    )


async def link_duplicate_incident(
    db: AsyncSession, *, responder: User, incident_id: str, primary_id: str
) -> None:
    """Human-confirmed duplicate linking (never auto-deletes)."""
    if incident_id == primary_id:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="An incident cannot be linked as a duplicate of itself.",
        )
    inc = (await db.execute(select(Incident).where(Incident.id == incident_id))).scalar_one_or_none()
    primary = (
        await db.execute(select(Incident).where(Incident.id == primary_id))
    ).scalar_one_or_none()
    if inc is None or primary is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Incident not found.")

    inc.duplicate_of = primary.id
    db.add(
        IncidentEvent(
            incident_id=inc.id,
            event_type="LINKED_DUPLICATE",
            actor_id=responder.id,
            from_value=None,
            to_value=primary.reference,
            public_visible=False,
        )
    )
    db.add(
        AuditEvent(
            actor_id=responder.id,
            entity_type="INCIDENT",
            entity_id=inc.id,
            action="DUPLICATE_LINKED",
            change_summary=f"Linked {inc.reference} as duplicate of {primary.reference}",
        )
    )
    await db.commit()


async def unlink_duplicate_incident(
    db: AsyncSession, *, responder: User, incident_id: str
) -> None:
    """Reversible unlink of a duplicate incident."""
    inc = (await db.execute(select(Incident).where(Incident.id == incident_id))).scalar_one_or_none()
    if inc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Incident not found.")
    old_primary = inc.duplicate_of
    inc.duplicate_of = None
    db.add(
        AuditEvent(
            actor_id=responder.id,
            entity_type="INCIDENT",
            entity_id=inc.id,
            action="DUPLICATE_UNLINKED",
            change_summary=f"Unlinked from primary {old_primary}",
        )
    )
    await db.commit()


async def recommend_resources_for_incident(
    db: AsyncSession, incident_id: str
) -> ResourceRecommendationsResponse:
    """Rank only AVAILABLE resources by type compatibility and crew size."""
    inc = (await db.execute(select(Incident).where(Incident.id == incident_id))).scalar_one_or_none()
    if inc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Incident not found.")

    preferred_types = INCIDENT_TO_RESOURCE_TYPES.get(
        inc.incident_type, [ResourceType.RESCUE_TEAM.value]
    )
    available = (
        await db.execute(
            select(Resource).where(
                Resource.availability_status == ResourceAvailability.AVAILABLE.value
            )
        )
    ).scalars().all()

    ranked: list[ResourceRecommendationItem] = []
    for res in available:
        if res.resource_type not in preferred_types:
            continue
        type_rank = len(preferred_types) - preferred_types.index(res.resource_type)
        score = round(min(0.99, 0.5 + 0.15 * type_rank + (0.02 * (res.crew_size or 1))), 2)
        ranked.append(
            ResourceRecommendationItem(
                resource_id=res.id,
                name=res.name,
                resource_type=res.resource_type,
                score=score,
                reasons=[f"compatible type: {res.resource_type}", "status: AVAILABLE"],
                caveats=["advisory ranking; server re-validates availability on assign"],
            )
        )

    ranked.sort(key=lambda r: r.score, reverse=True)
    warning = (
        f"No compatible AVAILABLE resources found for {inc.incident_type}."
        if not ranked
        else None
    )
    return ResourceRecommendationsResponse(
        recommendations=ranked,
        coverage_warning=warning,
        model_version="alloc-rules-0.1",
    )


async def compute_hotspots(
    db: AsyncSession, *, k_threshold: int = 2, include_demo: bool = False
) -> HotspotsResponse:
    """Grid-based hotspot clustering with minimum k-threshold privacy protection."""
    stmt = select(Incident).where(
        Incident.latitude.is_not(None),
        Incident.longitude.is_not(None),
    )
    if not include_demo:
        stmt = stmt.where(Incident.is_demo.is_(False))
    incidents = list((await db.execute(stmt)).scalars().all())

    cells: dict[tuple[float, float], list[Incident]] = {}
    for inc in incidents:
        cell_lat = round(inc.latitude or 0.0, 2)
        cell_lng = round(inc.longitude or 0.0, 2)
        cells.setdefault((cell_lat, cell_lng), []).append(inc)

    clusters: list[HotspotClusterItem] = []
    heat_points: list[list[float]] = []

    for (clat, clng), group in cells.items():
        if len(group) < k_threshold:
            continue
        type_counts: dict[str, int] = {}
        for g in group:
            type_counts[g.incident_type] = type_counts.get(g.incident_type, 0) + 1
        dominant = max(type_counts, key=lambda t: type_counts[t])
        clusters.append(
            HotspotClusterItem(
                cell_id=f"{clat},{clng}",
                center_lat=clat,
                center_lng=clng,
                incident_count=len(group),
                dominant_type=dominant,
                incident_references=[g.reference for g in group],
            )
        )
        heat_points.append([clat, clng, float(min(1.0, len(group) / 5.0))])

    clusters.sort(key=lambda c: c.incident_count, reverse=True)
    return HotspotsResponse(
        clusters=clusters,
        heat_points=heat_points,
        k_threshold=k_threshold,
        method="grid-0.01deg-v0.1",
    )


async def recommend_shelters(
    db: AsyncSession,
    *,
    lat: float,
    lng: float,
    needs: str | None = None,
) -> ShelterRecommendationsResponse:
    """Public smart shelter recommendation excluding CLOSED/inactive shelters."""
    shelters = list((await db.execute(select(Shelter).where(Shelter.is_active.is_(True)))).scalars().all())
    active_incidents = list(
        (
            await db.execute(
                select(Incident).where(
                    Incident.status.notin_(
                        [IncidentStatus.RESOLVED.value, IncidentStatus.CLOSED.value]
                    ),
                    Incident.latitude.is_not(None),
                    Incident.longitude.is_not(None),
                )
            )
        )
        .scalars()
        .all()
    )

    need_list = [n.strip().lower() for n in (needs or "").split(",") if n.strip()]
    recs: list[ShelterRecommendationItem] = []
    excluded = 0

    for s in shelters:
        if s.status == "CLOSED":
            excluded += 1
            continue
        tags = s.facility_tags.lower()
        if need_list and not all(n in tags or n in s.facilities.lower() for n in need_list):
            excluded += 1
            continue

        dist = (
            _haversine_km(lat, lng, s.latitude, s.longitude)
            if s.latitude is not None and s.longitude is not None
            else None
        )
        score = 0.7
        reasons: list[str] = []
        warnings: list[str] = ["capacity is stated only; live availability not verified"]

        if dist is not None:
            score += max(0.0, 0.25 - min(dist, 25.0) * 0.01)
            reasons.append(f"approx. {dist} km straight-line")
        if need_list:
            reasons.append(f"matches needs: {', '.join(need_list)}")

        # Hazard proximity warning if active incident within 1 km
        if s.latitude is not None and s.longitude is not None:
            for inc in active_incidents:
                inc_dist = _haversine_km(
                    s.latitude, s.longitude, inc.latitude or 0.0, inc.longitude or 0.0
                )
                if inc_dist <= 1.0:
                    score -= 0.25
                    warnings.append(
                        f"near active {inc.incident_type} report ({inc.reference}) — verify safety"
                    )
                    break

        recs.append(
            ShelterRecommendationItem(
                shelter_id=s.id,
                name=s.name,
                address=s.address,
                status=s.status,
                distance_km=dist,
                distance_basis="straight-line, approximate",
                score=round(max(0.05, min(0.99, score)), 2),
                reasons=reasons or ["active shelter"],
                warnings=warnings,
                is_demo=s.is_demo,
            )
        )

    recs.sort(key=lambda r: r.score, reverse=True)
    return ShelterRecommendationsResponse(
        recommendations=recs[:5],
        excluded_count=excluded,
        model_version="shelter-rules-0.1",
    )
