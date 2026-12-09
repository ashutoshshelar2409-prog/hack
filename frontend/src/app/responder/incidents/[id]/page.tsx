"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ResponderAuthGate } from "@/components/ResponderAuthGate";
import {
  ALLOWED_NEXT_STATUSES,
  ApiErrorEnvelope,
  getResponderIncident,
  IncidentResponder,
  PRIORITY_DISPLAY,
  STATUS_DISPLAY,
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
  const [priority, setPriority] = useState("");
  const [nextStatus, setNextStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadIncident = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getResponderIncident(token, incidentId);
      setIncident(data);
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

  return (
    <section aria-labelledby="resp-detail-heading" className="card">
      <p>
        <Link href="/responder">← Back to Responder Queue</Link>
      </p>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginTop: "0.5rem" }}>
        <span className="badge">{incident.reference}</span>
        <span className={`badge badge-${pr.tone}`}>
          <span aria-hidden="true">{pr.icon}</span>
          <span>Priority: {pr.label}</span>
        </span>
        <span className={`badge badge-${st.tone}`}>
          <span aria-hidden="true">{st.icon}</span>
          <span>Status: {st.label}</span>
        </span>
      </div>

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
