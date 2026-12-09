"use client";

import { useCallback, useEffect, useState } from "react";
import { ResponderAuthGate } from "@/components/ResponderAuthGate";
import {
  AnalyticsSummary,
  ApiErrorEnvelope,
  APP_CONFIG,
  getAdminAnalyticsSummary,
} from "@/lib/api";

function AdminAnalyticsView({ token }: { token: string }) {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [includeDemo, setIncludeDemo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSummary(await getAdminAnalyticsSummary(token, includeDemo));
    } catch (err) {
      const apiErr = err as ApiErrorEnvelope;
      setError(apiErr?.message || "Admin access required.");
    } finally {
      setLoading(false);
    }
  }, [token, includeDemo]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleDownloadCsv() {
    try {
      const resp = await fetch(
        `${APP_CONFIG.apiBaseUrl}/api/v1/admin/exports/incidents.csv?include_demo=${includeDemo}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!resp.ok) throw new Error("Export failed");
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "crisissafe-incidents.csv";
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("Could not export CSV. Verify Admin permissions.");
    }
  }

  return (
    <section aria-labelledby="admin-heading">
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "1rem" }}>
        <div>
          <h1 id="admin-heading">Admin Analytics &amp; Exports</h1>
          <p className="form-hint">
            Aggregated from canonical records. Active = status not RESOLVED or CLOSED.
          </p>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", alignItems: "center" }}>
          <label style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
            <input
              type="checkbox"
              checked={includeDemo}
              onChange={(e) => setIncludeDemo(e.target.checked)}
            />
            Include demo records
          </label>
          <button type="button" className="btn btn-primary" onClick={handleDownloadCsv}>
            Export Redacted CSV
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert" style={{ marginTop: "1rem" }}>
          {error}
        </div>
      )}

      {loading ? (
        <p role="status" style={{ marginTop: "1rem" }}>
          Loading analytics...
        </p>
      ) : summary ? (
        <>
          <div className="card-grid">
            <div className="card">
              <span className="badge">Total Incidents</span>
              <h2>{summary.total_incidents}</h2>
            </div>
            <div className="card">
              <span className="badge badge-warn">Active Incidents</span>
              <h2>{summary.active_incidents}</h2>
            </div>
            <div className="card">
              <span className="badge badge-success">Resolved / Closed</span>
              <h2>{summary.resolved_or_closed_incidents}</h2>
            </div>
          </div>

          <div className="card-grid">
            <div className="card">
              <h3>Incidents by Type</h3>
              <ul>
                {Object.entries(summary.by_type).map(([k, v]) => (
                  <li key={k}>
                    {k}: <strong>{v}</strong>
                  </li>
                ))}
              </ul>
            </div>
            <div className="card">
              <h3>Incidents by Priority</h3>
              <ul>
                {Object.entries(summary.by_priority).map(([k, v]) => (
                  <li key={k}>
                    {k}: <strong>{v}</strong>
                  </li>
                ))}
              </ul>
            </div>
            <div className="card">
              <h3>Resources by Availability</h3>
              <ul>
                {Object.entries(summary.resources_by_availability).map(([k, v]) => (
                  <li key={k}>
                    {k}: <strong>{v}</strong>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </>
      ) : null}
    </section>
  );
}

export default function AdminPage() {
  return <ResponderAuthGate>{(token) => <AdminAnalyticsView token={token} />}</ResponderAuthGate>;
}
