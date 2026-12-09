"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LeafletMap } from "@/components/LeafletMap";
import {
  APP_CONFIG,
  ApiErrorEnvelope,
  GeocodeResult,
  IncidentPublic,
  IncidentType,
  reverseGeoLocation,
  searchGeoAddress,
  submitIncident,
} from "@/lib/api";

const INCIDENT_TYPES: Array<{ value: IncidentType; label: string; icon: string }> = [
  { value: "ACCIDENT", label: "Accident", icon: "🚗" },
  { value: "FIRE", label: "Fire / Smoke", icon: "🔥" },
  { value: "FLOOD", label: "Flood", icon: "🌊" },
  { value: "MEDICAL", label: "Medical", icon: "🩺" },
  { value: "OTHER", label: "Other", icon: "⚠" },
];

const DRAFT_STORAGE_KEY = "crisissafe_offline_draft_v1";

interface OfflineDraft {
  incidentType: IncidentType;
  description: string;
  locationText: string;
  latitude: number | null;
  longitude: number | null;
  idempotencyKey: string;
  savedAt: string;
}

export default function ReportIncidentPage() {
  const [incidentType, setIncidentType] = useState<IncidentType>("ACCIDENT");
  const [description, setDescription] = useState("");
  const [locationText, setLocationText] = useState("");
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [accuracyM, setAccuracyM] = useState<number | null>(null);
  const [locationSource, setLocationSource] = useState<"TEXT" | "GPS" | "MAP_PIN" | "ADDRESS">(
    "TEXT"
  );
  const [gpsStatus, setGpsStatus] = useState<string>("");
  const [showMap, setShowMap] = useState(false);
  const [addressQuery, setAddressQuery] = useState("");
  const [searchResults, setSearchResults] = useState<GeocodeResult[]>([]);
  const [searching, setSearching] = useState(false);

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `req-${Date.now()}`
  );

  const [reviewing, setReviewing] = useState(false);
  const [savedDraft, setSavedDraft] = useState<OfflineDraft | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [created, setCreated] = useState<IncidentPublic | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        setSavedDraft(JSON.parse(raw) as OfflineDraft);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    const clean = addressQuery.trim();
    if (clean.length < 3) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await searchGeoAddress(clean);
        setSearchResults(res);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [addressQuery]);

  function saveDraftLocally() {
    const draft: OfflineDraft = {
      incidentType,
      description,
      locationText,
      latitude,
      longitude,
      idempotencyKey,
      savedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
      setSavedDraft(draft);
    } catch {
      // Ignore storage quota errors
    }
  }

  function loadDraftIntoForm() {
    if (!savedDraft) return;
    setIncidentType(savedDraft.incidentType);
    setDescription(savedDraft.description);
    setLocationText(savedDraft.locationText);
    setLatitude(savedDraft.latitude);
    setLongitude(savedDraft.longitude);
    setIdempotencyKey(savedDraft.idempotencyKey);
  }

  function clearSavedDraft() {
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore
    }
    setSavedDraft(null);
  }

  function handleDetectGps() {
    if (!navigator.geolocation) {
      setGpsStatus("Geolocation is not supported by your browser. Please type the location.");
      return;
    }
    setGpsStatus("Requesting device location...");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setLatitude(pos.coords.latitude);
        setLongitude(pos.coords.longitude);
        setAccuracyM(pos.coords.accuracy);
        setLocationSource("GPS");
        setGpsStatus(
          `GPS captured (${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(
            5
          )}, ±${Math.round(pos.coords.accuracy)} m).`
        );
        if (!locationText.trim()) {
          try {
            const rev = await reverseGeoLocation(pos.coords.latitude, pos.coords.longitude);
            if (rev?.display_name) setLocationText(rev.display_name);
          } catch {
            // Optional reverse geocode failure never blocks form
          }
        }
      },
      () => {
        setGpsStatus("Location permission denied or unavailable. Please enter the location manually.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function handlePinMove(lat: number, lng: number) {
    setLatitude(lat);
    setLongitude(lng);
    setLocationSource("MAP_PIN");
    setGpsStatus(`Map pin selected (${lat.toFixed(5)}, ${lng.toFixed(5)}).`);
    try {
      const rev = await reverseGeoLocation(lat, lng);
      if (rev?.display_name) setLocationText(rev.display_name);
    } catch {
      // Optional
    }
  }

  function validateBeforeReview(): boolean {
    setErrorMessage(null);
    if (description.trim().length < 5) {
      setErrorMessage("Please enter a clear description (at least 5 characters).");
      return false;
    }
    if (locationText.trim().length < 3) {
      setErrorMessage("Please enter a readable address or landmark.");
      return false;
    }
    if (imageFile && imageFile.size > 5 * 1024 * 1024) {
      setErrorMessage("Image file must be 5 MB or smaller.");
      return false;
    }
    return true;
  }

  async function handleConfirmedSubmit() {
    if (!validateBeforeReview()) return;

    const formData = new FormData();
    formData.append("incident_type", incidentType);
    formData.append("description", description.trim());
    formData.append("location_text", locationText.trim());
    formData.append("location_source", locationSource);
    formData.append("idempotency_key", idempotencyKey);
    if (latitude !== null && longitude !== null) {
      formData.append("latitude", String(latitude));
      formData.append("longitude", String(longitude));
    }
    if (accuracyM !== null) {
      formData.append("location_accuracy_m", String(accuracyM));
    }
    if (imageFile) {
      formData.append("image", imageFile);
    }

    setSubmitting(true);
    try {
      const result = await submitIncident(formData);
      clearSavedDraft();
      setReviewing(false);
      setCreated(result);
    } catch (err) {
      const apiErr = err as ApiErrorEnvelope;
      saveDraftLocally();
      setReviewing(false);
      setErrorMessage(
        (apiErr?.message || "Network or server error.") +
          " Your report was saved locally as a Draft (NOT submitted)."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (created) {
    return (
      <section aria-labelledby="confirm-heading" className="card">
        <div className="alert alert-success" role="status">
          <h1 id="confirm-heading">Incident Report Received</h1>
          <p>
            Your report has been saved. Use reference{" "}
            <strong>{created.reference}</strong> to follow its progress.
          </p>
        </div>
        <p style={{ marginTop: "1rem" }}>
          <strong>Important:</strong> Submitting this report does not replace emergency dispatch. If
          anyone is in immediate danger, call{" "}
          <a href={`tel:${APP_CONFIG.emergencyNumber}`}>{APP_CONFIG.emergencyNumber}</a>.
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", marginTop: "1.25rem" }}>
          <Link href={`/track/${created.reference}`} className="btn btn-primary">
            Track This Report ({created.reference})
          </Link>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setCreated(null);
              setDescription("");
              setLocationText("");
              setImageFile(null);
            }}
          >
            Submit Another Report
          </button>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="report-heading">
      <h1 id="report-heading">Report an Emergency</h1>
      <p className="form-hint">
        Provide the incident type, what happened, and where it is located. If someone is in
        immediate danger, call{" "}
        <a href={`tel:${APP_CONFIG.emergencyNumber}`}>{APP_CONFIG.emergencyNumber}</a> first.
      </p>

      {savedDraft && (
        <div className="alert alert-warn" style={{ marginBottom: "1rem" }}>
          <span className="badge badge-warn">Draft — NOT submitted</span>
          <p style={{ margin: "0.5rem 0" }}>
            Saved offline at {new Date(savedDraft.savedAt).toLocaleString()}:{" "}
            <strong>{savedDraft.incidentType}</strong> — {savedDraft.locationText || "No location"}
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
            <button type="button" className="btn btn-secondary" onClick={loadDraftIntoForm}>
              Load Draft into Form
            </button>
            <button type="button" className="btn btn-secondary" onClick={clearSavedDraft}>
              Delete Draft
            </button>
          </div>
        </div>
      )}

      {errorMessage && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: "1rem" }}>
          {errorMessage}
        </div>
      )}

      {reviewing ? (
        <div className="card form-stack" aria-labelledby="review-heading">
          <h2 id="review-heading">Review Your Report</h2>
          <dl>
            <dt>
              <strong>Incident Type</strong>
            </dt>
            <dd style={{ marginLeft: 0, marginBottom: "0.5rem" }}>{incidentType}</dd>
            <dt>
              <strong>Description</strong>
            </dt>
            <dd style={{ marginLeft: 0, marginBottom: "0.5rem" }}>{description}</dd>
            <dt>
              <strong>Location</strong>
            </dt>
            <dd style={{ marginLeft: 0, marginBottom: "0.5rem" }}>{locationText}</dd>
            <dt>
              <strong>Photo Attachment</strong>
            </dt>
            <dd style={{ marginLeft: 0, marginBottom: "0.5rem" }}>
              {imageFile ? imageFile.name : "None"}
            </dd>
          </dl>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={submitting}
              onClick={handleConfirmedSubmit}
            >
              {submitting ? "Submitting Report..." : "Confirm & Submit Report"}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={submitting}
              onClick={() => setReviewing(false)}
            >
              Back to Edit
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (validateBeforeReview()) setReviewing(true);
          }}
          className="form-stack"
          noValidate
        >
          <div className="form-field">
            <span className="form-label" id="type-group-label">
              What happened? (required)
            </span>
            <div className="type-card-grid" role="radiogroup" aria-labelledby="type-group-label">
              {INCIDENT_TYPES.map((item) => {
                const selected = incidentType === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`type-card-btn ${selected ? "selected" : ""}`}
                    onClick={() => setIncidentType(item.value)}
                  >
                    <span aria-hidden="true">{item.icon}</span>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="incident-description" className="form-label">
              Describe what you see (required)
            </label>
            <span className="form-hint">
              Include hazards, people affected, or injuries ({2000 - description.length} characters
              remaining).
            </span>
            <textarea
              id="incident-description"
              className="form-textarea"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={2000}
              required
              placeholder="Example: Water entering ground floor near Central Bus Stand, 3 people stranded."
            />
          </div>

          <div className="form-field">
            <label htmlFor="incident-location" className="form-label">
              Where? Address or landmark (required)
            </label>
            <span className="form-hint">
              Enter a street address, intersection, or recognizable landmark.
            </span>
            <input
              id="incident-location"
              type="text"
              className="form-input"
              value={locationText}
              onChange={(e) => setLocationText(e.target.value)}
              maxLength={500}
              required
              placeholder="Example: Central Bus Stand, Sector 4"
            />

            <div style={{ marginTop: "0.5rem" }}>
              <label htmlFor="address-search" className="form-hint">
                Or search address via OpenStreetMap (debounced):
              </label>
              <input
                id="address-search"
                type="text"
                className="form-input"
                value={addressQuery}
                onChange={(e) => setAddressQuery(e.target.value)}
                placeholder="Type 3+ characters to search..."
              />
              {searching && <span className="form-hint">Searching addresses...</span>}
              {searchResults.length > 0 && (
                <ul className="timeline-list" style={{ marginTop: "0.4rem" }}>
                  {searchResults.map((res, idx) => (
                    <li key={`${res.lat}-${res.lng}-${idx}`}>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ width: "100%", justifyContent: "flex-start", textAlign: "left" }}
                        onClick={() => {
                          setLocationText(res.display_name);
                          setLatitude(res.lat);
                          setLongitude(res.lng);
                          setLocationSource("ADDRESS");
                          setSearchResults([]);
                          setAddressQuery("");
                        }}
                      >
                        {res.display_name}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginTop: "0.5rem" }}>
              <button type="button" className="btn btn-secondary" onClick={handleDetectGps}>
                Use my location
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowMap((prev) => !prev)}
              >
                {showMap ? "Hide Map Pin Picker" : "Pick Pin on Map (Optional)"}
              </button>
            </div>
            {gpsStatus && (
              <p className="form-hint" aria-live="polite">
                {gpsStatus}
              </p>
            )}
            {showMap && (
              <div style={{ marginTop: "0.5rem" }}>
                <LeafletMap
                  center={[latitude ?? 18.5204, longitude ?? 73.8567]}
                  draggablePin={
                    latitude !== null && longitude !== null ? [latitude, longitude] : null
                  }
                  onPinMove={handlePinMove}
                  height="280px"
                />
              </div>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="incident-image" className="form-label">
              Photo (optional)
            </label>
            <span className="form-hint">JPG, PNG, or WEBP up to 5 MB.</span>
            <input
              id="incident-image"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="form-input"
              onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
            />
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
            <button type="submit" className="btn btn-primary">
              Review &amp; Submit
            </button>
            <button type="button" className="btn btn-secondary" onClick={saveDraftLocally}>
              Save Draft Offline
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
