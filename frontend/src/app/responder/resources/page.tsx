"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ResponderAuthGate } from "@/components/ResponderAuthGate";
import { AvailabilityChip } from "@/components/ui/Badges";
import {
  ApiErrorEnvelope,
  AVAILABILITY_DISPLAY,
  fetchApi,
  listResources,
  RESOURCE_TYPE_DISPLAY,
  ResourceItem,
} from "@/lib/api";

async function setResourceAvailability(
  token: string,
  resourceId: string,
  availabilityStatus: string
): Promise<ResourceItem> {
  return fetchApi<ResourceItem>(`/api/v1/resources/${encodeURIComponent(resourceId)}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ availability_status: availabilityStatus }),
  });
}

function ResourceDirectoryView({ token }: { token: string }) {
  const [items, setItems] = useState<ResourceItem[]>([]);
  const [typeFilter, setTypeFilter] = useState("");
  const [availFilter, setAvailFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listResources(token, {
        resource_type: typeFilter || undefined,
        availability: availFilter || undefined,
      });
      setItems(data);
    } catch (err) {
      const apiErr = err as ApiErrorEnvelope;
      setError(apiErr?.message || "Failed to load resources.");
    } finally {
      setLoading(false);
    }
  }, [token, typeFilter, availFilter]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleAvailabilityChange(id: string, nextState: string) {
    setError(null);
    try {
      await setResourceAvailability(token, id, nextState);
      await load();
    } catch (err) {
      const apiErr = err as ApiErrorEnvelope;
      setError(apiErr?.message || "Could not update resource availability.");
    }
  }

  const summaryByType = useMemo(() => {
    return Object.entries(RESOURCE_TYPE_DISPLAY).map(([rt, meta]) => {
      const matching = items.filter((r) => r.resource_type === rt);
      const available = matching.filter((r) => r.availability_status === "AVAILABLE").length;
      return { rt, ...meta, available, total: matching.length };
    });
  }, [items]);

  return (
    <section aria-labelledby="res-dir-heading">
      <p>
        <Link href="/responder">← Back to Responder Queue</Link>
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "1rem" }}>
        <div>
          <h1 id="res-dir-heading">Emergency Resource Directory</h1>
          <p className="form-hint">
            Live availability synchronized atomically with active incident assignments.
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={load}>
          Refresh Directory
        </button>
      </div>

      {/* Per-type availability summary strip */}
      <div className="summary-strip" aria-label="Resource availability summary">
        {summaryByType.map((s) => (
          <div key={s.rt} className="stat-tile">
            <div className="stat-tile-value">
              {s.available}/{s.total}
            </div>
            <div className="stat-tile-label">
              {s.icon} {s.label}
            </div>
            {s.total > 0 && s.available === 0 && (
              <span className="badge badge-danger" style={{ marginTop: "0.35rem" }}>
                0 Available
              </span>
            )}
          </div>
        ))}
      </div>

      <div
        className="card"
        style={{
          marginTop: "1rem",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "0.75rem",
        }}
      >
        <div className="form-field">
          <label htmlFor="res-type-filter" className="form-label">
            Resource Type
          </label>
          <select
            id="res-type-filter"
            className="form-select"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="">All Types</option>
            {Object.entries(RESOURCE_TYPE_DISPLAY).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.label}
              </option>
            ))}
          </select>
        </div>

        <div className="form-field">
          <label htmlFor="res-avail-filter" className="form-label">
            Availability
          </label>
          <select
            id="res-avail-filter"
            className="form-select"
            value={availFilter}
            onChange={(e) => setAvailFilter(e.target.value)}
          >
            <option value="">All States</option>
            {Object.entries(AVAILABILITY_DISPLAY).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert" style={{ marginTop: "1rem" }}>
          {error}
        </div>
      )}

      {loading ? (
        <p role="status" style={{ marginTop: "1rem" }}>
          Loading resources...
        </p>
      ) : items.length === 0 ? (
        <div className="card" style={{ marginTop: "1rem" }}>
          <p>No resources found matching the current filters.</p>
        </div>
      ) : (
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Resource</th>
                <th>Type</th>
                <th>Availability</th>
                <th>Base Location</th>
                <th>Last Updated</th>
                <th>Quick Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((res) => {
                const typeMeta = RESOURCE_TYPE_DISPLAY[res.resource_type] ?? {
                  label: res.resource_type,
                  icon: "🧰",
                };
                return (
                  <tr key={res.id}>
                    <td>
                      <strong>{res.name}</strong>{" "}
                      {res.is_demo && <span className="badge">Sample Data</span>}
                    </td>
                    <td>
                      <span aria-hidden="true">{typeMeta.icon}</span> {typeMeta.label}
                    </td>
                    <td>
                      <AvailabilityChip status={res.availability_status} />
                    </td>
                    <td>{res.location_text || "Not specified"}</td>
                    <td>{new Date(res.updated_at).toLocaleString()}</td>
                    <td>
                      <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                        {res.availability_status !== "AVAILABLE" && (
                          <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => handleAvailabilityChange(res.id, "AVAILABLE")}
                          >
                            Set Available
                          </button>
                        )}
                        {res.availability_status !== "MAINTENANCE" && (
                          <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => handleAvailabilityChange(res.id, "MAINTENANCE")}
                          >
                            Maintenance
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function ResponderResourcesPage() {
  return <ResponderAuthGate>{(token) => <ResourceDirectoryView token={token} />}</ResponderAuthGate>;
}
