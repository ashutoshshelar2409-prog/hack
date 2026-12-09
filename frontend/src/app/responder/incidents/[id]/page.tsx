"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ResponderAuthGate } from "@/components/ResponderAuthGate";
import { AvailabilityChip, PriorityBadge, StatusChip } from "@/components/ui/Badges";
import {
  AiSuggestionItem,
  ALLOWED_NEXT_STATUSES,
  ApiErrorEnvelope,
  assignResourceToIncident,
  AssignmentItem,
  decideAiSuggestion,
  getIncidentAiSuggestions,
  getResourceRecommendations,
  getResponderIncident,
  IncidentResponder,
  listIncidentAssignments,
  listResources,
  PRIORITY_DISPLAY,
  ResourceItem,
  ResourceRecommendationsResponse,
  STATUS_DISPLAY,
  updateAssignmentStatus,
  updateResponderIncident,
} from "@/lib/api";

function ResponderIncidentDetailView({
  token,
  incidentId,
}: {
  token: string;
  incidentId: string;
}) {
  const [incident, setIncident] = useState<IncidentResponder | null>(null);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [availableResources, setAvailableResources] = useState<ResourceItem[]>([]);
  const [aiSuggestions, setAiSuggestions] = useState<AiSuggestionItem[]>([]);
  const [resourceRecs, setResourceRecs] = useState<ResourceRecommendationsResponse | null>(null);
  const [selectedResourceId, setSelectedResourceId] = useState("");
  const [assignNotes, setAssignNotes] = useState("");
  const [priority, setPriority] = useState("");
  const [nextStatus, setNextStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadIncident = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [data, incAssignments, avail, suggs, recs] = await Promise.all([
        getResponderIncident(token, incidentId),
        listIncidentAssignments(token, incidentId),
        listResources(token, { availability: "AVAILABLE" }),
        getIncidentAiSuggestions(token, incidentId).catch(() => []),
        getResourceRecommendations(token, incidentId).catch(() => null),
      ]);
      setIncident(data);
      setAssignments(incAssignments);
      setAvailableResources(avail);
      setAiSuggestions(suggs);
      setResourceRecs(recs);
      setSelectedResourceId(avail[0]?.id ?? "");
      setPriority(data.priority);
      setNextStatus("");
    } catch (err) {
      const apiErr = err as ApiErrorEnvelope;
      setError(apiErr?.message || "Failed to load incident.");
    } finally {
      setLoading(false);
    }
  }, [token, incidentId]);

  useEffect(() => {
    loadIncident();
  }, [loadIncident]);

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!incident) return;
    setError(null);
    setSuccessMsg(null);

    const payload: { priority?: string; status?: string; version: number } = {
      version: incident.version,
    };
    if (priority !== incident.priority) payload.priority = priority;
    if (nextStatus && nextStatus !== incident.status) payload.status = nextStatus;

    if (!payload.priority && !payload.status) {
      setError("No changes selected.");
      return;
    }

    setSaving(true);
    try {
      const updated = await updateResponderIncident(token, incident.id, payload);
      setIncident(updated);
      setPriority(updated.priority);
      setNextStatus("");
      setSuccessMsg("Incident updated and recorded in the audit timeline.");
    } catch (err) {
      const apiErr = err as ApiErrorEnvelope;
      setError(apiErr?.message || "Failed to save update.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAssignResource(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!incident || !selectedResourceId) return;
    setError(null);
    setSuccessMsg(null);
    setAssigning(true);
    try {
      await assignResourceToIncident(token, incident.id, {
        resource_id: selectedResourceId,
        notes: assignNotes.trim() || undefined,
      });
      setAssignNotes("");
      setSuccessMsg("Resource assigned atomically and availability updated.");
      await loadIncident();
    } catch (err) {
      const apiErr = err as ApiErrorEnvelope;
      setError(apiErr?.message || "Failed to assign resource.");
    } finally {
      setAssigning(false);
    }
  }

  async function handleAssignmentProgress(assignmentId: string, newStatus: string) {
    setError(null);
    setSuccessMsg(null);
    try {
      await updateAssignmentStatus(token, assignmentId, newStatus);
      setSuccessMsg(`Assignment updated to ${newStatus}.`);
      await loadIncident();
    } catch (err) {
      const apiErr = err as ApiErrorEnvelope;
      setError(apiErr?.message || "Failed to update assignment.");
    }
  }

  async function handleAiDecision(suggestionId: string, decision: "ACCEPTED" | "DISMISSED") {
    setError(null);
    try {
      await decideAiSuggestion(token, suggestionId, decision);
      setSuccessMsg(`AI suggestion marked ${decision}.`);
      await loadIncident();
    } catch {
      setError("Could not record AI decision.");
    }
  }

  if (loading) {
    return <p role="status">Loading incident details...</p>;
  }

  if (!incident) {
    return (
      <section className="card">
        <p className="alert alert-error" role="alert">
          {error || "Incident not found."}
        </p>
        <Link href="/responder" className="btn btn-secondary">
          Back to Queue
        </Link>
      </section>
    );
  }

  const st = STATUS_DISPLAY[incident.status] ?? {
    label: incident.status,
    icon: "●",
    tone: "neutral",
  };
  const pr = PRIORITY_DISPLAY[incident.priority] ?? {
    label: incident.priority,
    icon: "◆",
    tone: "neutral",
  };
  const allowedTransitions = ALLOWED_NEXT_STATUSES[incident.status] ?? [];

  const activeAssignments = assignments.filter(
    (a) =>
      a.assignment_status === "ASSIGNED" ||
      a.assignment_status === "EN_ROUTE" ||
      a.assignment_status === "ON_SCENE"
  );
  const showShortageBanner =
    (incident.priority === "CRITICAL" || incident.priority === "HIGH") &&
    activeAssignments.length === 0;
  const selectedResource = availableResources.find((r) => r.id === selectedResourceId);

  return (
    <section aria-labelledby="resp-detail-heading" className="card">
      <p>
        <Link href="/responder">← Back to Responder Queue</Link>
      </p>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginTop: "0.5rem" }}>
        <span className="badge">{incident.reference}</span>
        <PriorityBadge priority={incident.priority} />
        <StatusChip status={incident.status} />
      </div>

      {showShortageBanner && (
        <div className="alert alert-error" role="alert" style={{ marginTop: "1rem" }}>
          <strong>⚠ No resource assigned:</strong> This {incident.priority} incident currently has
          0 active resources assigned.
        </div>
      )}

      <h1 id="resp-detail-heading" style={{ marginTop: "0.75rem" }}>
        {incident.incident_type} Incident
      </h1>
      <p>
        <strong>Location:</strong> {incident.location_text}
      </p>
      <p>
        <strong>Description:</strong> {incident.description}
      </p>

      {error && (
        <div className="alert alert-error" role="alert" style={{ marginTop: "1rem" }}>
          {error}
        </div>
      )}
      {successMsg && (
        <div className="alert alert-success" role="status" style={{ marginTop: "1rem" }}>
          {successMsg}
        </div>
      )}

      <form onSubmit={handleSave} className="form-stack" style={{ marginTop: "1.25rem" }}>
        <div className="form-field">
          <label htmlFor="resp-priority" className="form-label">
            Priority
          </label>
          <select
            id="resp-priority"
            className="form-select"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
          >
            {Object.entries(PRIORITY_DISPLAY).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.label}
              </option>
            ))}
          </select>
        </div>

        <div className="form-field">
          <label htmlFor="resp-status" className="form-label">
            Update Status (Current: {st.label})
          </label>
          <select
            id="resp-status"
            className="form-select"
            value={nextStatus}
            onChange={(e) => setNextStatus(e.target.value)}
            disabled={allowedTransitions.length === 0}
          >
            <option value="">Keep current status ({st.label})</option>
            {allowedTransitions.map((target) => (
              <option key={target} value={target}>
                {STATUS_DISPLAY[target]?.label ?? target}
              </option>
            ))}
          </select>
        </div>

        <div>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving Update..." : "Save Priority / Status"}
          </button>
        </div>
      </form>

      <h2 style={{ marginTop: "1.75rem" }}>AI Advisory Suggestions (Unverified)</h2>
      <p className="form-hint">
        Advisory only. AI suggestions never overwrite official priority, type, or status.
      </p>
      {aiSuggestions.length === 0 ? (
        <p className="form-hint">No AI suggestions generated for this incident.</p>
      ) : (
        <div className="card-grid" style={{ marginTop: "0.75rem" }}>
          {aiSuggestions.map((s) => (
            <div key={s.id} className="card">
              <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                <span className="badge badge-info">AI Suggestion · {s.feature}</span>
                <span className="badge">{s.status}</span>
                {s.confidence !== null && (
                  <span className="badge">{Math.round(s.confidence * 100)}%</span>
                )}
              </div>
              <pre style={{ whiteSpace: "pre-wrap", fontSize: "0.85rem", marginTop: "0.5rem" }}>
                {JSON.stringify(s.output, null, 2)}
              </pre>
              {s.status === "PENDING" && (
                <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.5rem" }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleAiDecision(s.id, "ACCEPTED")}
                  >
                    Accept Suggestion
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => handleAiDecision(s.id, "DISMISSED")}
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <h2 style={{ marginTop: "1.75rem" }}>Assigned Resources</h2>
      {assignments.length === 0 ? (
        <p className="form-hint">No resources assigned to this incident yet.</p>
      ) : (
        <div className="card-grid" style={{ marginTop: "0.75rem" }}>
          {assignments.map((a) => {
            const isActive =
              a.assignment_status === "ASSIGNED" ||
              a.assignment_status === "EN_ROUTE" ||
              a.assignment_status === "ON_SCENE";
            return (
              <div key={a.id} className="card">
                <AvailabilityChip status={a.assignment_status === "COMPLETED" || a.assignment_status === "CANCELLED" ? "AVAILABLE" : "ASSIGNED"} />
                <span className="badge" style={{ marginLeft: "0.35rem" }}>{a.assignment_status}</span>
                <h3 style={{ margin: "0.35rem 0" }}>{a.resource_name ?? a.resource_id}</h3>
                <p className="form-hint">{a.resource_type}</p>
                {a.notes && <p>{a.notes}</p>}
                {isActive && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", marginTop: "0.5rem" }}>
                    {a.assignment_status === "ASSIGNED" && (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => handleAssignmentProgress(a.id, "EN_ROUTE")}
                      >
                        Mark En Route
                      </button>
                    )}
                    {(a.assignment_status === "ASSIGNED" ||
                      a.assignment_status === "EN_ROUTE") && (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => handleAssignmentProgress(a.id, "ON_SCENE")}
                      >
                        Mark On Scene
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => handleAssignmentProgress(a.id, "COMPLETED")}
                    >
                      Complete
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => handleAssignmentProgress(a.id, "CANCELLED")}
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <form onSubmit={handleAssignResource} className="form-stack" style={{ marginTop: "1.25rem" }}>
        <h3>Assign Available Resource</h3>
        {resourceRecs?.coverage_warning && (
          <div className="alert alert-error" role="status">
            {resourceRecs.coverage_warning}
          </div>
        )}
        {resourceRecs && resourceRecs.recommendations.length > 0 && (
          <div className="alert" style={{ backgroundColor: "#eff6ff" }}>
            <strong>AI Recommended Available Resources:</strong>
            <ul>
              {resourceRecs.recommendations.slice(0, 3).map((rec) => (
                <li key={rec.resource_id}>
                  <strong>{rec.name}</strong> (score {rec.score}) — {rec.reasons.join(", ")}
                </li>
              ))}
            </ul>
          </div>
        )}
        {availableResources.length === 0 ? (
          <p className="form-hint">
            No resources are currently AVAILABLE.{" "}
            <Link href="/responder/resources">View Resource Directory →</Link>
          </p>
        ) : (
          <>
            <div className="form-field">
              <label htmlFor="assign-resource" className="form-label">
                Select Available Resource
              </label>
              <select
                id="assign-resource"
                className="form-select"
                value={selectedResourceId}
                onChange={(e) => setSelectedResourceId(e.target.value)}
              >
                {availableResources.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.resource_type})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="assign-notes" className="form-label">
                Assignment Notes (optional)
              </label>
              <input
                id="assign-notes"
                type="text"
                className="form-input"
                value={assignNotes}
                onChange={(e) => setAssignNotes(e.target.value)}
                placeholder="Dispatch instructions or staging note"
              />
            </div>
            {selectedResource && (
              <div className="alert alert-warn" role="status">
                <strong>Assignment Preview:</strong> Assigning{" "}
                <strong>{selectedResource.name}</strong> ({selectedResource.resource_type}) to{" "}
                <strong>{incident.reference}</strong> will mark the resource as{" "}
                <strong>ASSIGNED</strong>.
              </div>
            )}
            <div>
              <button type="submit" className="btn btn-primary" disabled={assigning}>
                {assigning ? "Assigning..." : "Confirm & Assign Resource"}
              </button>
            </div>
          </>
        )}
      </form>

      <h2 style={{ marginTop: "1.5rem" }}>Operational Timeline</h2>
      <ul className="timeline-list">
        {incident.events.map((ev) => (
          <li key={ev.id} className="timeline-item">
            <strong>{ev.event_type}</strong>
            {ev.from_value ? ` (${ev.from_value} → ${ev.to_value})` : ` → ${ev.to_value}`}
            <div className="form-hint">
              {new Date(ev.created_at).toLocaleString()} ·{" "}
              {ev.public_visible ? "Publicly visible" : "Responder-only"}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function ResponderIncidentPage() {
  const params = useParams<{ id: string }>();
  const incidentId = params?.id ?? "";
  return (
    <ResponderAuthGate>
      {(token) => <ResponderIncidentDetailView token={token} incidentId={incidentId} />}
    </ResponderAuthGate>
  );
}
