"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { LeafletMap } from "@/components/LeafletMap";
import { ResponderAuthGate } from "@/components/ResponderAuthGate";
import { PriorityBadge, StatusChip, ThreatLevelBadge } from "@/components/ui/Badges";
import {
  ApiErrorEnvelope,
  getResponderHotspots,
  HotspotsResponse,
  IncidentResponder,
  listResponderIncidents,
  listResources,
  PRIORITY_DISPLAY,
  ResourceItem,
  STATUS_DISPLAY,
} from "@/lib/api";
import { computeThreatAssessment } from "@/lib/threat";

const PRIORITY_WEIGHT: Record<string, number> = {
  CRITICAL: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

function ResponderQueueView({ token }: { token: string }) {
  const [items, setItems] = useState<IncidentResponder[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<"table" | "map" | "hotspots">("table");
  const [hotspots, setHotspots] = useState<HotspotsResponse | null>(null);
  const [includeDemoHotspots, setIncludeDemoHotspots] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, resList, hs] = await Promise.all([
        listResponderIncidents(token, {
          status: statusFilter || undefined,
          priority: priorityFilter || undefined,
          q: search || undefined,
          page,
        }),
        listResources(token).catch(() => []),
        getResponderHotspots(token, 2, includeDemoHotspots).catch(() => null),
      ]);
      setItems(res.items);
      setTotal(res.total);
      setResources(resList);
      setHotspots(hs);
      setLastUpdated(new Date().toLocaleTimeString());
    } catch (err) {
      const apiErr = err as ApiErrorEnvelope;
      setError(apiErr?.message || "Failed to load incident queue.");
    } finally {
      setLoading(false);
    }
  }, [token, statusFilter, priorityFilter, search, page, includeDemoHotspots]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  // Sort critical items to top per UI.md §2.5 & §6.6
  const sortedItems = useMemo(() => {
    return [...items].sort(
      (a, b) => (PRIORITY_WEIGHT[b.priority] ?? 0) - (PRIORITY_WEIGHT[a.priority] ?? 0)
    );
  }, [items]);

  const threat = useMemo(() => computeThreatAssessment(items, resources), [items, resources]);

  const counts = useMemo(
    () => ({
      CRITICAL: items.filter((i) => i.priority === "CRITICAL").length,
      HIGH: items.filter((i) => i.priority === "HIGH").length,
      MEDIUM: items.filter((i) => i.priority === "MEDIUM").length,
      LOW: items.filter((i) => i.priority === "LOW").length,
    }),
    [items]
  );

  return (
    <section aria-labelledby="ops-heading">
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "1rem" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
            <h1 id="ops-heading" style={{ margin: 0 }}>
              Responder Incident Queue
            </h1>
            <Link href="/responder/command-centre" style={{ textDecoration: "none" }}>
              <ThreatLevelBadge level={threat.level} />
            </Link>
          </div>
          <p className="form-hint">
            Showing {items.length} of {total} canonical incident(s)
            {lastUpdated ? ` · Updated ${lastUpdated}` : ""}
          </p>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
          <Link href="/responder/command-centre" className="btn btn-primary">
            S.H.I.E.L.D. Command Centre
          </Link>
          <Link href="/responder/resources" className="btn btn-secondary">
            Resources
          </Link>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setViewMode((m) => (m === "map" ? "table" : "map"))}
          >
            {viewMode === "map" ? "Table View" : "Live Map"}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setViewMode((m) => (m === "hotspots" ? "table" : "hotspots"))}
          >
            {viewMode === "hotspots" ? "Hide Hotspots" : "Hotspots & Heatmap"}
          </button>
          <button type="button" className="btn btn-secondary" onClick={loadQueue}>
            Refresh
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="summary-strip" aria-label="Queue summary counts">
        <div className="stat-tile">
          <div className="stat-tile-value">{counts.CRITICAL}</div>
          <div className="stat-tile-label">Critical</div>
        </div>
        <div className="stat-tile">
          <div className="stat-tile-value">{counts.HIGH}</div>
          <div className="stat-tile-label">High</div>
        </div>
        <div className="stat-tile">
          <div className="stat-tile-value">{counts.MEDIUM}</div>
          <div className="stat-tile-label">Medium</div>
        </div>
        <div className="stat-tile">
          <div className="stat-tile-value">{counts.LOW}</div>
          <div className="stat-tile-label">Low</div>
        </div>
      </div>

      {/* Filter Bar */}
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

        {(statusFilter || priorityFilter || search) && (
          <div style={{ display: "flex", alignItems: "flex-end" }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setStatusFilter("");
                setPriorityFilter("");
                setSearch("");
                setPage(1);
              }}
            >
              Clear All Filters
            </button>
          </div>
        )}
      </div>

      {viewMode === "hotspots" && (
        <div className="card" style={{ marginTop: "1rem" }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "0.75rem", alignItems: "center" }}>
            <h2 style={{ margin: 0 }}>Emergency Hotspots &amp; Heatmap (Report Density)</h2>
            <label style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
              <input
                type="checkbox"
                checked={includeDemoHotspots}
                onChange={(e) => setIncludeDemoHotspots(e.target.checked)}
              />
              Include sample demo incidents
            </label>
          </div>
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
            center={[18.5204, 73.8567]}
            markers={sortedItems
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
      ) : sortedItems.length === 0 ? (
        <div className="card" style={{ marginTop: "1rem" }}>
          <p>No incidents match the current filters.</p>
        </div>
      ) : (
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Priority</th>
                <th>Reference</th>
                <th>Type</th>
                <th>Location</th>
                <th>Status</th>
                <th>Reported</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {sortedItems.map((inc) => (
                <tr key={inc.id}>
                  <td>
                    <PriorityBadge priority={inc.priority} />
                  </td>
                  <td>
                    <strong>{inc.reference}</strong>
                  </td>
                  <td>{inc.incident_type}</td>
                  <td>{inc.location_text}</td>
                  <td>
                    <StatusChip status={inc.status} />
                  </td>
                  <td>{new Date(inc.created_at).toLocaleString()}</td>
                  <td>
                    <Link href={`/responder/incidents/${inc.id}`} className="btn btn-secondary">
                      Review →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function ResponderPage() {
  return <ResponderAuthGate>{(token) => <ResponderQueueView token={token} />}</ResponderAuthGate>;
}
