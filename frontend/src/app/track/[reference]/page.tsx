"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ApiErrorEnvelope, IncidentPublic, STATUS_DISPLAY, trackIncident } from "@/lib/api";

export default function TrackDetailPage() {
  const params = useParams<{ reference: string }>();
  const reference = params?.reference ?? "";

  const [incident, setIncident] = useState<IncidentPublic | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      setNotFound(false);
      try {
        const data = await trackIncident(reference);
        if (active) setIncident(data);
      } catch (err) {
        const apiErr = err as ApiErrorEnvelope;
        if (active) {
          setNotFound(apiErr?.code === "HTTP_404");
          setError(apiErr?.code ? apiErr.message : "Could not reach the tracking service. Try again shortly.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    if (reference) {
      load();
    }
    return () => {
      active = false;
    };
  }, [reference]);

  if (loading) {
    return <p role="status">Loading incident status...</p>;
  }

  if (error || !incident) {
    return (
      <section className="card">
        <h1>{notFound ? "Incident Not Found" : "Tracking Unavailable"}</h1>
        <p className="alert alert-error" role="alert">
          {error || "No incident matched that reference."}
        </p>
        <p style={{ marginTop: "1rem" }}>
          <Link href="/track" className="btn btn-secondary">
            Try Another Reference
          </Link>
        </p>
      </section>
    );
  }

  const statusMeta = STATUS_DISPLAY[incident.status] ?? {
    label: incident.status,
    icon: "●",
    tone: "neutral",
  };

  return (
    <section aria-labelledby="detail-heading" className="card">
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "0.75rem" }}>
        <div>
          <span className="badge">{incident.reference}</span>
          <h1 id="detail-heading" style={{ marginTop: "0.5rem" }}>
            {incident.incident_type} Incident
          </h1>
        </div>
        <div>
          <span className={`badge badge-${statusMeta.tone}`}>
            <span aria-hidden="true">{statusMeta.icon}</span>
            <span>Status: {statusMeta.label}</span>
          </span>
        </div>
      </div>

      <dl style={{ marginTop: "1rem" }}>
        <dt>
          <strong>Location</strong>
        </dt>
        <dd style={{ marginLeft: 0, marginBottom: "0.75rem" }}>{incident.location_text}</dd>

        <dt>
          <strong>Description</strong>
        </dt>
        <dd style={{ marginLeft: 0, marginBottom: "0.75rem" }}>{incident.description}</dd>

        <dt>
          <strong>Priority</strong>
        </dt>
        <dd style={{ marginLeft: 0, marginBottom: "0.75rem" }}>{incident.priority}</dd>

        <dt>
          <strong>Attachment</strong>
        </dt>
        <dd style={{ marginLeft: 0, marginBottom: "0.75rem" }}>
          {incident.has_attachment ? "Image attached (stored privately)" : "None"}
        </dd>
      </dl>

      <h2>Progress Timeline</h2>
      {incident.events.length === 0 ? (
        <p className="form-hint">No timeline events recorded yet.</p>
      ) : (
        <ul className="timeline-list">
          {incident.events.map((ev, idx) => (
            <li key={`${ev.event_type}-${idx}`} className="timeline-item">
              <strong>{ev.event_type}</strong>
              {ev.to_value ? ` → ${ev.to_value}` : ""}
              <div className="form-hint">{new Date(ev.created_at).toLocaleString()}</div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
