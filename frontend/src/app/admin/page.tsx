"use client";

import { useCallback, useEffect, useState } from "react";
import { SignInButton, useAuth } from "@clerk/nextjs";
import {
  AnalyticsSummary,
  ApiErrorEnvelope,
  APP_CONFIG,
  getAdminAnalyticsSummary,
} from "@/lib/api";

function AdminAnalyticsView({ adminKey }: { adminKey: string }) {
  const { getToken } = useAuth();
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [includeDemo, setIncludeDemo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Sign in again to continue.");
      setSummary(await getAdminAnalyticsSummary(token, adminKey, includeDemo));
    } catch (err) {
      const apiErr = err as ApiErrorEnvelope;
      setSummary(null);
      setError(apiErr?.message || "Admin access required.");
    } finally {
      setLoading(false);
    }
  }, [getToken, adminKey, includeDemo]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleDownloadCsv() {
    try {
      const token = await getToken();
      if (!token) throw new Error("Sign in again to continue.");
      const resp = await fetch(
        `${APP_CONFIG.apiBaseUrl}/api/v1/admin/exports/incidents.csv?include_demo=${includeDemo}`,
        { headers: { Authorization: `Bearer ${token}`, "X-Admin-Key": adminKey } }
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

function AdminKeyForm() {
  const { getToken } = useAuth();
  const [adminKey, setAdminKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function unlock(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const key = String(new FormData(form).get("adminKey") ?? "");
    setBusy(true);
    setError("");
    try {
      const token = await getToken();
      if (!token) throw new Error("Sign in again to continue.");
      const response = await fetch(`${APP_CONFIG.apiBaseUrl}/api/v1/admin/unlock`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "X-Admin-Key": key },
        cache: "no-store",
      });
      if (!response.ok) {
        const body = await response.json();
        throw new Error(body.message || "Admin login failed.");
      }
      form.reset();
      setAdminKey(key);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not unlock the dashboard.");
    } finally {
      setBusy(false);
    }
  }

  if (adminKey) return (
    <>
      <button className="btn btn-secondary" onClick={() => setAdminKey("")}>Lock dashboard</button>
      <AdminAnalyticsView adminKey={adminKey} />
    </>
  );
  return (
    <section className="card" style={{ maxWidth: "36rem" }}>
      <h1 style={{ marginTop: 0 }}>Admin login</h1>
      <p className="form-hint">
        Enter the <code>ADMIN_ACCESS_KEY</code> configured in <code>backend/.env</code> to unlock
        analytics and CSV exports.
      </p>
      <form onSubmit={unlock} className="form-stack" style={{ marginTop: "1rem" }}>
        <div className="form-field">
          <label className="form-label" htmlFor="admin-key">
            Admin secret key
          </label>
          <input
            id="admin-key"
            name="adminKey"
            type="password"
            className="form-input"
            placeholder="Paste ADMIN_ACCESS_KEY..."
            required
            autoComplete="off"
          />
        </div>
        <div>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? "Checking…" : "Unlock dashboard"}
          </button>
        </div>
      </form>
      {error && (
        <p role="alert" className="alert alert-error" style={{ marginTop: "1rem" }}>
          {error}
        </p>
      )}
    </section>
  );
}

function AdminLogin() {
  const { isLoaded, isSignedIn, sessionId } = useAuth();
  if (!isLoaded) return <p role="status">Checking your session…</p>;
  if (isSignedIn) return <AdminKeyForm key={sessionId} />;
  return (
    <section className="card">
      <h1>Admin login</h1>
      <p>Sign in with your admin account, then enter your admin secret key.</p>
      <SignInButton mode="modal"><button className="btn btn-primary">Sign in as admin</button></SignInButton>
    </section>
  );
}

export default function AdminPage() {
  return APP_CONFIG.clerkConfigured ? <AdminLogin /> : <p role="alert">Admin sign-in is unavailable.</p>;
}
