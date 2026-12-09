/**
 * Predefined threat-level and resource-posture calculations per UI.md §8.3.
 * Derived directly from canonical incident & resource records.
 */

import type { IncidentResponder, ResourceItem } from "@/lib/api";

export interface ResourceTypePosture {
  resourceType: string;
  label: string;
  available: number;
  assigned: number;
  unavailableOrMaint: number;
  total: number;
}

export interface ThreatAssessment {
  level: "NORMAL" | "ELEVATED" | "CRITICAL";
  reasons: string[];
  activeCritical: IncidentResponder[];
  activeHighCount: number;
  postureByType: ResourceTypePosture[];
  shortageWarnings: Array<{ id: string; message: string; href: string }>;
}

const TYPE_LABELS: Record<string, string> = {
  AMBULANCE: "Ambulances",
  FIRE_TRUCK: "Fire Trucks",
  RESCUE_TEAM: "Rescue Teams",
  OTHER: "Other Resources",
};

export function computeThreatAssessment(
  incidents: IncidentResponder[],
  resources: ResourceItem[]
): ThreatAssessment {
  const activeIncidents = incidents.filter(
    (i) => i.status !== "RESOLVED" && i.status !== "CLOSED"
  );
  const activeCritical = activeIncidents.filter((i) => i.priority === "CRITICAL");
  const activeHighCount = activeIncidents.filter((i) => i.priority === "HIGH").length;

  const postureByType: ResourceTypePosture[] = ["AMBULANCE", "FIRE_TRUCK", "RESCUE_TEAM", "OTHER"].map(
    (rt) => {
      const matching = resources.filter((r) => r.resource_type === rt);
      return {
        resourceType: rt,
        label: TYPE_LABELS[rt] ?? rt,
        available: matching.filter((r) => r.availability_status === "AVAILABLE").length,
        assigned: matching.filter((r) => r.availability_status === "ASSIGNED").length,
        unavailableOrMaint: matching.filter(
          (r) => r.availability_status === "UNAVAILABLE" || r.availability_status === "MAINTENANCE"
        ).length,
        total: matching.length,
      };
    }
  );

  const totalResources = resources.length;
  const totalAvailable = resources.filter((r) => r.availability_status === "AVAILABLE").length;
  const availablePct = totalResources > 0 ? totalAvailable / totalResources : 1;

  const shortageWarnings: Array<{ id: string; message: string; href: string }> = [];

  for (const p of postureByType) {
    if (p.total > 0 && p.available === 0) {
      shortageWarnings.push({
        id: `type-${p.resourceType}`,
        message: `0 ${p.label} currently available (${p.assigned} deployed)`,
        href: "/responder/resources",
      });
    }
  }

  if (activeCritical.length > 0 && totalAvailable === 0) {
    for (const crit of activeCritical) {
      shortageWarnings.push({
        id: `crit-${crit.id}`,
        message: `${crit.reference} (${crit.incident_type}) is CRITICAL with 0 available resources`,
        href: `/responder/incidents/${crit.id}`,
      });
    }
  }

  const reasons: string[] = [];
  let level: "NORMAL" | "ELEVATED" | "CRITICAL" = "NORMAL";

  const criticalWithZeroAvail = activeCritical.length >= 1 && totalAvailable === 0;
  if (activeCritical.length >= 3 || criticalWithZeroAvail) {
    level = "CRITICAL";
    if (activeCritical.length >= 3) {
      reasons.push(`${activeCritical.length} active CRITICAL incidents (threshold: ≥ 3)`);
    }
    if (criticalWithZeroAvail) {
      reasons.push(
        `${activeCritical.length} active CRITICAL incident(s) with 0 available resources`
      );
    }
  } else if (
    activeCritical.length >= 1 ||
    activeHighCount >= 3 ||
    (totalResources > 0 && availablePct <= 0.25)
  ) {
    level = "ELEVATED";
    if (activeCritical.length >= 1) {
      reasons.push(`${activeCritical.length} active CRITICAL incident(s)`);
    }
    if (activeHighCount >= 3) {
      reasons.push(`${activeHighCount} active HIGH incidents (threshold: ≥ 3)`);
    }
    if (totalResources > 0 && availablePct <= 0.25) {
      reasons.push(
        `Overall available resources at ${Math.round(availablePct * 100)}% (threshold: ≤ 25%)`
      );
    }
  } else {
    reasons.push("All predefined threat thresholds are within normal bounds.");
  }

  return {
    level,
    reasons,
    activeCritical,
    activeHighCount,
    postureByType,
    shortageWarnings,
  };
}
