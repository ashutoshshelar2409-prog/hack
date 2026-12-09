"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function TrackLookupPage() {
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  function handleLookup(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const clean = reference.trim().toUpperCase();
    if (!clean) {
      setError("Please enter your incident reference (for example, INC-A1B2C3D4).");
      return;
    }
    setError(null);
    router.push(`/track/${encodeURIComponent(clean)}`);
  }

  return (
    <section aria-labelledby="track-heading" className="card" style={{ maxWidth: "36rem" }}>
      <h1 id="track-heading">Track an Incident</h1>
      <p className="form-hint">
        Enter the incident reference you received after submitting a report.
      </p>

      {error && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: "1rem" }}>
          {error}
        </div>
      )}

      <form onSubmit={handleLookup} className="form-stack">
        <div className="form-field">
          <label htmlFor="ref-input" className="form-label">
            Incident Reference
          </label>
          <input
            id="ref-input"
            type="text"
            className="form-input"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="INC-A1B2C3D4"
            required
          />
        </div>
        <div>
          <button type="submit" className="btn btn-primary">
            View Status
          </button>
        </div>
      </form>
    </section>
  );
}
