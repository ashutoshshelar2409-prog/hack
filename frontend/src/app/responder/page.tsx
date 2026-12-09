"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { LeafletMap } from "@/components/LeafletMap";
import { ResponderAuthGate } from "@/components/ResponderAuthGate";
import {
  ApiErrorEnvelope,
  getResponderHotspots,
  HotspotsResponse,
  IncidentResponder,
  listResponderIncidents,
  PRIORITY_DISPLAY,
  STATUS_DISPLAY,
} from "@/lib/api";

function ResponderQueueView({ token }: { token: string }) {
  const [items, setItems] = useState<IncidentResponder[]>([]);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<"list" | "map" | "hotspots">("list");
  const [hotspots, setHotspots] = useState<HotspotsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listResponderIncidents(token, {
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
        q: search || undefined,
        page,
      });
      setItems(res.items);
      setTotal(res.total);
      const hs = await getResponderHotspots(token, 2).catch(() => null);
      setHotspots(hs);
    } catch (err) {
      const apiErr = err as ApiErrorEnvelope;
      setError(apiErr?.message || "Failed to load incident queue.");
    } finally {
      setLoading(false);
    }
  }, [token, statusFilter, priorityFilter, search, page]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  return (
    <section aria-labelledby="ops-heading">
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "1rem" }}>
        <div>
          <h1 id="ops-heading">Responder Incident Queue</h1>
          <p className="form-hint">
            Showing {items.length} of {total} canonical incident record(s).
          </p>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
          <Link href="/responder/resources" className="btn btn-secondary">
            Resource Directory
          </Link>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setViewMode((m) => (m === "map" ? "list" : "map"))}
          >
            {viewMode === "map" ? "Incident List View" : "Live Incident Map"}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setViewMode((m) => (m === "hotspots" ? "list" : "hotspots"))}
          >
            {viewMode === "hotspots" ? "Hide Hotspots" : "Hotspots & Heatmap"}
          </button>
          <button type="button" className="btn btn-secondary" onClick={loadQueue}>
            Refresh Queue
          </button>
        </div>
      </div>

      <div
        className="card"
        style={{
          marginTop: "1rem",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "0.75rem",
        }}
      >
        <div className="form-field">
          <label htmlFor="filter-status" className="form-label">
            Status
          </label>
          <select
            id="filter-status"
            className="form-select"
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
          >
            <option value="">All Statuses</option>
            {Object.entries(STATUS_DISPLAY).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.label}
              </option>
            ))}
          </select>
        </div>

        <div className="form-field">
          <label htmlFor="filter-priority" className="form-label">
            Priority
          </label>
          <select
            id="filter-priority"
            className="form-select"
            value={priorityFilter}
            onChange={(e) => {
              setPage(1);
              setPriorityFilter(e.target.value);
            }}
          >
            <option value="">All Priorities</option>
            {Object.entries(PRIORITY_DISPLAY).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.label}
              </option>
            ))}
          </select>
        </div>

        <div className="form-field">
          <label htmlFor="filter-search" className="form-label">
            Search
          </label>
          <input
            id="filter-search"
            type="text"
            className="form-input"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Reference, location, keyword..."
          />
        </div>
      </div>

      {viewMode === "hotspots" && (
        <div className="card" style={{ marginTop: "1rem" }}>
          <h2>Emergency Hotspots &amp; Heatmap (Report Density)</h2>
          <p className="form-hint">
            Aggregated cells with k ≥ {hotspots?.k_threshold ?? 2} reports. Displays report density,
            not verified danger level.
          </p>
          {hotspots && hotspots.heat_points.length > 0 ? (
            <>
              <LeafletMap
                center={[hotspots.heat_points[0][0], hotspots.heat_points[0][1]]}
                heatPoints={hotspots.heat_points}
              />
              <ul className="timeline-list">
                {hotspots.clusters.map((c) => (
                  <li key={c.cell_id} className="timeline-item">
                    <strong>{c.dominant_type}</strong> — {c.incident_count} incident(s) near (
                    {c.center_lat}, {c.center_lng}) [{c.incident_references.join(", ")}]
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="form-hint">Not enough located incidents to form a hotspot cluster yet.</p>
          )}
        </div>
      )}

      {viewMode === "map" && (
        <div style={{ marginTop: "1rem" }}>
          <LeafletMap
            center={[28.6139, 77.209]}
            markers={items
              .filter((inc) => inc.latitude !== null && inc.longitude !== null)
              .map((inc) => ({
                id: inc.id,
                label: `${inc.reference} (${inc.incident_type})`,
                subtitle: inc.location_text,
                lat: inc.latitude as number,
                lng: inc.longitude as number,
                priority: inc.priority,
              }))}
          />
        </div>
      )}

      {error && (
        <div className="alert alert-error" role="alert" style={{ marginTop: "1rem" }}>
          {error}
        </div>
      )}

      {loading ? (
        <p role="status" style={{ marginTop: "1rem" }}>
          Loading operational queue...
        </p>
      ) : items.length === 0 ? (
        <div className="card" style={{ marginTop: "1rem" }}>
          <p>No incidents match the current filters.</p>
        </div>
      ) : (
        <div className="card-grid">
          {items.map((inc) => {
            const st = STATUS_DISPLAY[inc.status] ?? {
              label: inc.status,
              icon: "●",
              tone: "neutral",
            };
            const pr = PRIORITY_DISPLAY[inc.priority] ?? {
              label: inc.priority,
              icon: "◆",
              tone: "neutral",
            };
            return (
              <article key={inc.id} className="card">
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", marginBottom: "0.5rem" }}>
                  <span className="badge">{inc.reference}</span>
                  <span className={`badge badge-${pr.tone}`}>
                    <span aria-hidden="true">{pr.icon}</span>
                    <span>Priority: {pr.label}</span>
                  </span>
                  <span className={`badge badge-${st.tone}`}>
                    <span aria-hidden="true">{st.icon}</span>
                    <span>{st.label}</span>
                  </span>
                </div>
                <h2 style={{ margin: "0.25rem 0" }}>{inc.incident_type}</h2>
                <p className="form-hint" style={{ margin: "0.25rem 0" }}>
                  {inc.location_text}
                </p>
                <p style={{ margin: "0.5rem 0" }}>{inc.description}</p>
                <Link href={`/responder/incidents/${inc.id}`} className="btn btn-primary">
                  Review &amp; Update
                </Link>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default function ResponderPage() {
  return <ResponderAuthGate>{(token) => <ResponderQueueView token={token} />}</ResponderAuthGate>;
}
