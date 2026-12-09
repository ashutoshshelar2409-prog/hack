"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ResponderAuthGate } from "@/components/ResponderAuthGate";
import {
  ApiErrorEnvelope,
  AVAILABILITY_DISPLAY,
  listResources,
  RESOURCE_TYPE_DISPLAY,
  ResourceItem,
} from "@/lib/api";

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
        <div className="card-grid">
          {items.map((res) => {
            const typeMeta = RESOURCE_TYPE_DISPLAY[res.resource_type] ?? {
              label: res.resource_type,
              icon: "🧰",
            };
            const availMeta = AVAILABILITY_DISPLAY[res.availability_status] ?? {
              label: res.availability_status,
              icon: "●",
              tone: "neutral",
            };
            return (
              <article key={res.id} className="card">
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", marginBottom: "0.5rem" }}>
                  <span className="badge">
                    <span aria-hidden="true">{typeMeta.icon}</span>
                    <span>{typeMeta.label}</span>
                  </span>
                  <span className={`badge badge-${availMeta.tone}`}>
                    <span aria-hidden="true">{availMeta.icon}</span>
                    <span>{availMeta.label}</span>
                  </span>
                  {res.is_demo && <span className="badge">Sample Data</span>}
                </div>
                <h2 style={{ margin: "0.25rem 0" }}>{res.name}</h2>
                <p className="form-hint">
                  Base: {res.location_text || "Not specified"}
                  {res.crew_size ? ` · Crew: ${res.crew_size}` : ""}
                </p>
                <p className="form-hint">
                  Updated: {new Date(res.updated_at).toLocaleString()}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default function ResponderResourcesPage() {
  return <ResponderAuthGate>{(token) => <ResourceDirectoryView token={token} />}</ResponderAuthGate>;
}
