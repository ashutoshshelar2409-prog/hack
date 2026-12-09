"use client";

import { useState } from "react";
import Link from "next/link";
import { APP_CONFIG, ApiErrorEnvelope, IncidentPublic, IncidentType, submitIncident } from "@/lib/api";

const INCIDENT_TYPES: Array<{ value: IncidentType; label: string }> = [
  { value: "ACCIDENT", label: "Road / Vehicle Accident" },
  { value: "FIRE", label: "Fire / Smoke" },
  { value: "FLOOD", label: "Flood / Waterlogging" },
  { value: "MEDICAL", label: "Medical Emergency" },
  { value: "OTHER", label: "Other Emergency" },
];

export default function ReportIncidentPage() {
  const [incidentType, setIncidentType] = useState<IncidentType>("ACCIDENT");
  const [description, setDescription] = useState("");
  const [locationText, setLocationText] = useState("");
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [accuracyM, setAccuracyM] = useState<number | null>(null);
  const [locationSource, setLocationSource] = useState<"TEXT" | "GPS">("TEXT");
  const [gpsStatus, setGpsStatus] = useState<string>("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [idempotencyKey] = useState<string>(() =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `req-${Date.now()}`
  );

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [created, setCreated] = useState<IncidentPublic | null>(null);

  function handleDetectGps() {
    if (!navigator.geolocation) {
      setGpsStatus("Geolocation is not supported by your browser. Please type the location.");
      return;
    }
    setGpsStatus("Requesting device location...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude);
        setLongitude(pos.coords.longitude);
        setAccuracyM(pos.coords.accuracy);
        setLocationSource("GPS");
        setGpsStatus(
          `GPS captured (${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(
            5
          )}, ±${Math.round(pos.coords.accuracy)} m). Please also confirm a readable landmark or address.`
        );
      },
      () => {
        setGpsStatus("Location permission denied or unavailable. Please enter the location manually.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);

    if (description.trim().length < 5) {
      setErrorMessage("Please enter a clear description (at least 5 characters).");
      return;
    }
    if (locationText.trim().length < 3) {
      setErrorMessage("Please enter a readable address or landmark.");
      return;
    }
    if (imageFile && imageFile.size > 5 * 1024 * 1024) {
      setErrorMessage("Image file must be 5 MB or smaller.");
      return;
    }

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
      setCreated(result);
    } catch (err) {
      const apiErr = err as ApiErrorEnvelope;
      setErrorMessage(
        apiErr?.message || "Submission failed. Your entered details have been preserved."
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
            Track Incident ({created.reference})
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

      {errorMessage && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: "1rem" }}>
          {errorMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} className="form-stack" noValidate>
        <div className="form-field">
          <label htmlFor="incident-type" className="form-label">
            Incident Type (required)
          </label>
          <span className="form-hint">Helps responders route the report to the right team.</span>
          <select
            id="incident-type"
            className="form-select"
            value={incidentType}
            onChange={(e) => setIncidentType(e.target.value as IncidentType)}
            required
          >
            {INCIDENT_TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="form-field">
          <label htmlFor="incident-description" className="form-label">
            Description (required)
          </label>
          <span className="form-hint">
            Briefly describe what happened, hazards, or injuries (5–2000 characters).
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
            Location / Landmark (required)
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
          <div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleDetectGps}
              style={{ marginTop: "0.5rem" }}
            >
              Use My Current GPS Location (Optional)
            </button>
          </div>
          {gpsStatus && (
            <p className="form-hint" aria-live="polite">
              {gpsStatus}
            </p>
          )}
        </div>

        <div className="form-field">
          <label htmlFor="incident-image" className="form-label">
            Photo Attachment (optional)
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

        <div>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? "Submitting Report..." : "Submit Emergency Report"}
          </button>
        </div>
      </form>
    </section>
  );
}
