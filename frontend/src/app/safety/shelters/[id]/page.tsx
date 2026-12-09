"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ApiErrorEnvelope, getShelter, ShelterItem } from "@/lib/api";

export default function ShelterDetailPage() {
  const params = useParams<{ id: string }>();
  const shelterId = params?.id ?? "";

  const [shelter, setShelter] = useState<ShelterItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await getShelter(shelterId);
        if (active) setShelter(data);
      } catch (err) {
        const apiErr = err as ApiErrorEnvelope;
        if (active) setError(apiErr?.message || "Shelter not found.");
      } finally {
        if (active) setLoading(false);
      }
    }
    if (shelterId) load();
    return () => {
      active = false;
    };
  }, [shelterId]);

  if (loading) return <p role="status">Loading shelter details...</p>;

  if (error || !shelter) {
    return (
      <section className="card">
        <p className="alert alert-error" role="alert">
          {error || "Shelter not found."}
        </p>
        <Link href="/safety" className="btn btn-secondary">
          Back to Safety &amp; Shelters
        </Link>
      </section>
    );
  }

  return (
    <section aria-labelledby="shelter-detail-heading" className="card">
      <p>
        <Link href="/safety">← Back to Safety &amp; Shelters</Link>
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", marginTop: "0.5rem" }}>
        <span className="badge badge-info">Status: {shelter.status}</span>
        {shelter.is_demo && <span className="badge">Sample Data</span>}
      </div>
      <h1 id="shelter-detail-heading" style={{ marginTop: "0.5rem" }}>
        {shelter.name}
      </h1>

      <dl style={{ marginTop: "1rem" }}>
        <dt>
          <strong>Address</strong>
        </dt>
        <dd style={{ marginLeft: 0, marginBottom: "0.75rem" }}>{shelter.address}</dd>

        <dt>
          <strong>Capacity</strong>
        </dt>
        <dd style={{ marginLeft: 0, marginBottom: "0.75rem" }}>
          {shelter.capacity !== null
            ? `${shelter.capacity} (stated capacity — live availability not verified)`
            : "Not available"}
        </dd>

        <dt>
          <strong>Facilities</strong>
        </dt>
        <dd style={{ marginLeft: 0, marginBottom: "0.75rem" }}>
          {shelter.facilities || "Not available"}
        </dd>

        <dt>
          <strong>Contact</strong>
        </dt>
        <dd style={{ marginLeft: 0, marginBottom: "0.75rem" }}>
          {shelter.contact_name || "Coordinator"} —{" "}
          {shelter.contact_phone ? (
            <a href={`tel:${shelter.contact_phone}`}>{shelter.contact_phone}</a>
          ) : (
            "Phone not available"
          )}
        </dd>

        <dt>
          <strong>Accessibility Notes</strong>
        </dt>
        <dd style={{ marginLeft: 0, marginBottom: "0.75rem" }}>
          {shelter.accessibility_notes || "Not specified"}
        </dd>

        <dt>
          <strong>Opening Hours</strong>
        </dt>
        <dd style={{ marginLeft: 0, marginBottom: "0.75rem" }}>
          {shelter.opening_hours_text || "Not specified"}
        </dd>
      </dl>
    </section>
  );
}
