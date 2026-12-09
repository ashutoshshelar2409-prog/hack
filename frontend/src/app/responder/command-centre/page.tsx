"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ResponderAuthGate } from "@/components/ResponderAuthGate";
import { PriorityBadge, StatusChip, ThreatLevelBadge } from "@/components/ui/Badges";
import {
  ApiErrorEnvelope,
  IncidentResponder,
  listResponderIncidents,
  listResources,
  ResourceItem,
} from "@/lib/api";
import { computeThreatAssessment } from "@/lib/threat";

function CommandCentreView({ token }: { token: string }) {
  const [incidents, setIncidents] = useState<IncidentResponder[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const loadState = useCallback(async () => {
    try {
      const [queueRes, resList] = await Promise.all([
        listResponderIncidents(token, { page: 1 }),
        listResources(token),
      ]);
      setIncidents(queueRes.items);
      setResources(resList);
      setLastUpdated(new Date().toLocaleTimeString());
      setError(null);
    } catch (err) {
      const apiErr = err as ApiErrorEnvelope;
      setError(apiErr?.message || "Failed to refresh Command Centre state.");
    }
  }, [token]);

  useEffect(() => {
    loadState();
    const timer = setInterval(loadState, 5000);
    return () => clearInterval(timer);
  }, [loadState]);

  const threat = useMemo(
    () => computeThreatAssessment(incidents, resources),
    [incidents, resources]
  );

  return (
    <section aria-labelledby="cc-heading" className="command-centre-shell">
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "1rem",
          marginBottom: "1.25rem",
        }}
      >
        <div>
          <h1 id="cc-heading" style={{ margin: 0, fontSize: "1.5rem", letterSpacing: "0.04em" }}>
            S.H.I.E.L.D. EMERGENCY COMMAND CENTRE
          </h1>
          <p style={{ margin: "0.25rem 0 0", color: "#94a3b8", fontSize: "0.875rem" }}>
            Auto-syncing every 5s · Last updated: {lastUpdated || "loading..."}
          </p>
        </div>
        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
          <Link href="/responder" className="btn btn-secondary">
            ← Back to Dashboard
          </Link>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: "1rem" }}>
          {error}
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: "1rem",
        }}
      >
        {/* Panel 1: Global Threat Level */}
        <div
          className="command-centre-panel"
          role="region"
          aria-label="Global Threat Level"
          aria-live={threat.level === "CRITICAL" ? "assertive" : "polite"}
        >
          <div style={{ fontSize: "0.8rem", color: "#94a3b8", fontWeight: 700 }}>
            GLOBAL THREAT LEVEL
          </div>
          <div style={{ marginTop: "0.75rem" }}>
            <ThreatLevelBadge level={threat.level} />
          </div>
          <h2 style={{ fontSize: "0.95rem", marginTop: "1rem", color: "#cbd5e1" }}>
            Why this level:
          </h2>
          <ul style={{ margin: "0.25rem 0 0", paddingLeft: "1.25rem", color: "#e2e8f0" }}>
            {threat.reasons.map((r, idx) => (
              <li key={idx}>{r}</li>
            ))}
          </ul>
        </div>

        {/* Panel 2: Active Critical Incidents */}
        <div className="command-centre-panel" role="region" aria-label="Active Critical Incidents">
          <div style={{ fontSize: "0.8rem", color: "#94a3b8", fontWeight: 700 }}>
            ACTIVE CRITICAL INCIDENTS
          </div>
          <div className="command-centre-kpi" style={{ marginTop: "0.35rem" }}>
            {threat.activeCritical.length}
          </div>
          {threat.activeCritical.length === 0 ? (
            <p style={{ color: "#94a3b8", marginTop: "0.5rem" }}>No active CRITICAL incidents.</p>
          ) : (
            <ul className="timeline-list">
              {threat.activeCritical.map((inc) => (
                <li key={inc.id} style={{ borderLeft: "3px solid #ef4444", paddingLeft: "0.75rem" }}>
                  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
                    <PriorityBadge priority={inc.priority} />
                    <Link
                      href={`/responder/incidents/${inc.id}`}
                      style={{ color: "#93c5fd", fontWeight: 700 }}
                    >
                      {inc.reference}
                    </Link>
                    <StatusChip status={inc.status} />
                  </div>
                  <div style={{ fontSize: "0.9rem", color: "#cbd5e1", marginTop: "0.25rem" }}>
                    {inc.incident_type} · {inc.location_text}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Panel 3: Resource Posture */}
        <div className="command-centre-panel" role="region" aria-label="Resource Posture">
          <div style={{ fontSize: "0.8rem", color: "#94a3b8", fontWeight: 700 }}>
            RESOURCE POSTURE
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", marginTop: "0.75rem" }}>
            {threat.postureByType.map((p) => (
              <div key={p.resourceType}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.9rem" }}>
                  <strong>{p.label}</strong>
                  <span>
                    {p.available} avail / {p.assigned} deployed ({p.total} total)
                  </span>
                </div>
                <div
                  style={{
                    height: "8px",
                    backgroundColor: "#1e293b",
                    borderRadius: "4px",
                    overflow: "hidden",
                    marginTop: "0.25rem",
                  }}
                >
                  <div
                    style={{
                      width: `${p.total > 0 ? Math.round((p.available / p.total) * 100) : 0}%`,
                      height: "100%",
                      backgroundColor: p.available === 0 && p.total > 0 ? "#ef4444" : "#22c55e",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Panel 4: Shortage Warnings */}
        <div className="command-centre-panel" role="region" aria-label="Shortage Warnings">
          <div style={{ fontSize: "0.8rem", color: "#94a3b8", fontWeight: 700 }}>
            SHORTAGE WARNINGS
          </div>
          <div className="command-centre-kpi" style={{ marginTop: "0.35rem" }}>
            {threat.shortageWarnings.length}
          </div>
          {threat.shortageWarnings.length === 0 ? (
            <p style={{ color: "#86efac", marginTop: "0.5rem" }}>
              No active resource shortages detected.
            </p>
          ) : (
            <ul style={{ margin: "0.5rem 0 0", paddingLeft: "1.25rem", color: "#fca5a5" }}>
              {threat.shortageWarnings.map((w) => (
                <li key={w.id} style={{ marginBottom: "0.4rem" }}>
                  <Link href={w.href} style={{ color: "#fca5a5" }}>
                    ⚠ {w.message}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

export default function CommandCentrePage() {
  return <ResponderAuthGate>{(token) => <CommandCentreView token={token} />}</ResponderAuthGate>;
}
