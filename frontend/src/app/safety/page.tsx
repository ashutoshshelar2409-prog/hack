"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { LeafletMap } from "@/components/LeafletMap";
import {
  ApiErrorEnvelope,
  EmergencyContactItem,
  getSmartShelterRecommendations,
  listEmergencyContacts,
  listSafetyGuidance,
  listShelters,
  SafetyGuidanceItem,
  ShelterItem,
  ShelterRecommendationsResponse,
} from "@/lib/api";

const FACILITY_FILTERS = [
  { value: "", label: "All Facilities" },
  { value: "water", label: "Drinking Water" },
  { value: "food", label: "Food" },
  { value: "medical", label: "Medical / First Aid" },
  { value: "power", label: "Backup Power" },
  { value: "wheelchair", label: "Wheelchair Access" },
  { value: "toilets", label: "Toilets" },
];

const DISASTER_TYPES = [
  { value: "", label: "All Disaster Types" },
  { value: "FLOOD", label: "Flood" },
  { value: "FIRE", label: "Fire" },
  { value: "ACCIDENT", label: "Accident" },
  { value: "MEDICAL", label: "Medical" },
  { value: "EARTHQUAKE", label: "Earthquake" },
];

export default function SafetyAndSheltersPage() {
  const [shelters, setShelters] = useState<ShelterItem[]>([]);
  const [guidance, setGuidance] = useState<SafetyGuidanceItem[]>([]);
  const [contacts, setContacts] = useState<EmergencyContactItem[]>([]);

  const [facilityFilter, setFacilityFilter] = useState("");
  const [disasterFilter, setDisasterFilter] = useState("");
  const [viewMode, setViewMode] = useState<"cards" | "table" | "map">("cards");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [smartRecs, setSmartRecs] = useState<ShelterRecommendationsResponse | null>(null);
  const [gpsNote, setGpsNote] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sh, gu, co] = await Promise.all([
        listShelters({
          facility: facilityFilter || undefined,
          near_lat: coords?.lat,
          near_lng: coords?.lng,
        }),
        listSafetyGuidance(disasterFilter || undefined),
        listEmergencyContacts(),
      ]);
      setShelters(sh);
      setGuidance(gu);
      setContacts(co);
    } catch (err) {
      const apiErr = err as ApiErrorEnvelope;
      setError(apiErr?.message || "Could not load public safety information.");
    } finally {
      setLoading(false);
    }
  }, [facilityFilter, disasterFilter, coords]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function handleFindNearest() {
    if (!navigator.geolocation) {
      setGpsNote("Geolocation is not supported in this browser.");
      return;
    }
    setGpsNote("Detecting location for approximate straight-line sorting...");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setCoords({ lat, lng });
        setGpsNote("Sorted by approximate straight-line distance from your device.");
        try {
          const recs = await getSmartShelterRecommendations(lat, lng, facilityFilter || undefined);
          setSmartRecs(recs);
        } catch {
          setSmartRecs(null);
        }
      },
      () => {
        setGpsNote("Location permission denied. Showing all shelters alphabetically.");
      },
      { timeout: 10000 }
    );
  }

  async function handleCopyAddress(id: string, address: string) {
    try {
      await navigator.clipboard.writeText(address);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <section aria-labelledby="safety-heading">
      <h1 id="safety-heading">Evacuation, Shelters &amp; Public Safety</h1>
      <p className="form-hint">
        Publicly accessible without sign-in. Verify shelter availability with the listed contact
        before travelling.
      </p>

      {error && (
        <div className="alert alert-error" role="alert" style={{ marginTop: "1rem" }}>
          {error}
        </div>
      )}

      {/* Emergency Contacts */}
      <section aria-labelledby="contacts-heading" style={{ marginTop: "1.5rem" }}>
        <h2 id="contacts-heading">Emergency Contacts</h2>
        {loading ? (
          <p role="status">Loading contacts...</p>
        ) : contacts.length === 0 ? (
          <p className="form-hint">No emergency contacts entered yet.</p>
        ) : (
          <div className="card-grid">
            {contacts.map((c) => (
              <article key={c.id} className="card">
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", marginBottom: "0.4rem" }}>
                  <span className="badge">{c.category}</span>
                  {c.is_demo && <span className="badge">Sample Data</span>}
                </div>
                <h3 style={{ margin: "0.25rem 0" }}>{c.label}</h3>
                <p className="form-hint">Region: {c.region}</p>
                <a
                  href={`tel:${c.phone}`}
                  className="btn btn-primary"
                  style={{ marginTop: "0.5rem" }}
                >
                  Call {c.phone}
                </a>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Emergency Shelters */}
      <section aria-labelledby="shelters-heading" style={{ marginTop: "2rem" }}>
        <h2 id="shelters-heading">Emergency Shelters</h2>
        <div
          className="card"
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "1rem",
            alignItems: "flex-end",
            marginTop: "0.75rem",
          }}
        >
          <div className="form-field" style={{ minWidth: "220px" }}>
            <label htmlFor="facility-filter" className="form-label">
              Filter by Facility
            </label>
            <select
              id="facility-filter"
              className="form-select"
              value={facilityFilter}
              onChange={(e) => setFacilityFilter(e.target.value)}
            >
              {FACILITY_FILTERS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
          <button type="button" className="btn btn-secondary" onClick={handleFindNearest}>
            Sort by Nearest (Approx.)
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setViewMode((m) => (m === "cards" ? "table" : "cards"))}
          >
            {viewMode === "table" ? "Card View" : "Table View"}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setViewMode((m) => (m === "map" ? "cards" : "map"))}
          >
            {viewMode === "map" ? "Hide Shelter Map" : "Show Shelter Map"}
          </button>
          {gpsNote && <span className="form-hint">{gpsNote}</span>}
        </div>

        {viewMode === "map" && (
          <div style={{ marginTop: "1rem" }}>
            <LeafletMap
              center={[coords?.lat ?? 18.5204, coords?.lng ?? 73.8567]}
              markers={shelters
                .filter((s) => s.latitude !== null && s.longitude !== null)
                .map((s) => ({
                  id: s.id,
                  label: s.name,
                  subtitle: s.address,
                  lat: s.latitude as number,
                  lng: s.longitude as number,
                }))}
            />
          </div>
        )}

        {smartRecs && smartRecs.recommendations.length > 0 && (
          <div className="card" style={{ marginTop: "1rem", backgroundColor: "#eff6ff" }}>
            <h3>Smart Shelter Recommendations (Advisory)</h3>
            <p className="form-hint">
              Ranked by approximate distance, facility match, and proximity to active reports.
              Confirm availability with the shelter contact before travelling.
            </p>
            <ul>
              {smartRecs.recommendations.map((r) => (
                <li key={r.shelter_id}>
                  <strong>{r.name}</strong> ({r.distance_km ?? "?"} km approx.) —{" "}
                  {r.reasons.join("; ")} · <em>{r.warnings.join("; ")}</em>
                </li>
              ))}
            </ul>
          </div>
        )}

        {loading ? (
          <p role="status" style={{ marginTop: "1rem" }}>
            Loading shelters...
          </p>
        ) : shelters.length === 0 ? (
          <div className="card" style={{ marginTop: "1rem" }}>
            <p>No active shelters match the selected filter.</p>
          </div>
        ) : viewMode === "table" ? (
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Status</th>
                  <th>Address</th>
                  <th>Capacity (Stated)</th>
                  <th>Facilities</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {shelters.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <strong>{s.name}</strong> {s.is_demo && <span className="badge">Sample</span>}
                    </td>
                    <td>{s.status}</td>
                    <td>{s.address}</td>
                    <td>{s.capacity !== null ? `${s.capacity} (stated)` : "Not available"}</td>
                    <td>{s.facilities || "Not specified"}</td>
                    <td>
                      <Link href={`/safety/shelters/${s.id}`}>Details →</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="card-grid">
            {shelters.map((s) => (
              <article key={s.id} className="card">
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", marginBottom: "0.4rem" }}>
                  <span className="badge badge-info">Status: {s.status}</span>
                  {s.approx_distance_km !== null && (
                    <span className="badge">~{s.approx_distance_km} km (straight-line)</span>
                  )}
                  {s.is_demo && <span className="badge">Sample Data</span>}
                </div>
                <h3 style={{ margin: "0.25rem 0" }}>{s.name}</h3>
                <p>{s.address}</p>
                <p className="form-hint">
                  <strong>Stated Capacity:</strong>{" "}
                  {s.capacity !== null
                    ? `${s.capacity} (stated — availability not verified)`
                    : "Not available"}
                </p>
                <p className="form-hint">
                  <strong>Facilities:</strong> {s.facilities || "Not specified"}
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginTop: "0.75rem" }}>
                  <Link href={`/safety/shelters/${s.id}`} className="btn btn-primary">
                    View Details
                  </Link>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => handleCopyAddress(s.id, s.address)}
                  >
                    {copiedId === s.id ? "Address Copied" : "Copy Address"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Disaster-Specific Guidance */}
      <section aria-labelledby="guidance-heading" style={{ marginTop: "2rem" }}>
        <h2 id="guidance-heading">Evacuation &amp; Safety Guidance</h2>
        <div className="form-field" style={{ maxWidth: "20rem", marginTop: "0.5rem" }}>
          <label htmlFor="disaster-filter" className="form-label">
            Disaster Type
          </label>
          <select
            id="disaster-filter"
            className="form-select"
            value={disasterFilter}
            onChange={(e) => setDisasterFilter(e.target.value)}
          >
            {DISASTER_TYPES.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <p role="status" style={{ marginTop: "1rem" }}>
            Loading guidance...
          </p>
        ) : guidance.length === 0 ? (
          <div className="card" style={{ marginTop: "1rem" }}>
            <p>No guidance entered yet for this disaster type.</p>
          </div>
        ) : (
          <div className="card-grid">
            {guidance.map((g) => (
              <article key={g.id} className="card">
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", marginBottom: "0.4rem" }}>
                  <span className="badge badge-warn">{g.disaster_type}</span>
                  {g.is_demo && <span className="badge">Sample Data</span>}
                </div>
                <h3 style={{ margin: "0.25rem 0" }}>{g.title}</h3>
                <h4>Evacuation Instructions</h4>
                <p style={{ whiteSpace: "pre-line" }}>{g.evacuation_instructions}</p>
                <h4>Safety Guidelines</h4>
                <p style={{ whiteSpace: "pre-line" }}>{g.safety_guidelines}</p>
                {g.source_reference && (
                  <p className="form-hint" style={{ marginTop: "0.5rem" }}>
                    Source: {g.source_reference}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}
