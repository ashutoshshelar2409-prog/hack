"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnnouncementItem, listPublicAnnouncements } from "@/lib/api";

export default function HomePage() {
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);

  useEffect(() => {
    listPublicAnnouncements()
      .then((items) => setAnnouncements(items.slice(0, 2)))
      .catch(() => setAnnouncements([]));
  }, []);

  return (
    <section aria-labelledby="home-heading">
      {announcements.length > 0 && (
        <div
          className="alert alert-warn"
          role="region"
          aria-label="Public announcements"
          style={{ marginBottom: "1rem" }}
        >
          <strong>Announcement:</strong> {announcements[0].title} — {announcements[0].body}{" "}
          <Link href="/notifications">View all →</Link>
        </div>
      )}

      <div className="card">
        <span className="badge badge-info">CrisisSafe · Connected Public Safety</span>
        <h1 id="home-heading" style={{ marginTop: "0.5rem" }}>
          Crisis Management &amp; Public Safety
        </h1>
        <p className="form-hint">
          One connected platform for citizens to report emergencies, authorized responders to
          coordinate resources, and the public to find shelter and safety guidance.
        </p>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", marginTop: "1.25rem" }}>
          <Link href="/report" className="btn btn-primary">
            Report an Emergency
          </Link>
          <Link href="/safety" className="btn btn-secondary">
            Find a Shelter
          </Link>
          <Link href="/safety#guidance-heading" className="btn btn-secondary">
            Safety Instructions
          </Link>
          <Link href="/track" className="btn btn-secondary">
            Track a Report
          </Link>
        </div>
      </div>

      <div className="card-grid">
        <article id="reporting" className="card">
          <span className="badge badge-success">Module 1 · Citizen &amp; Tracking</span>
          <h2>Emergency Reporting &amp; Tracking</h2>
          <p>
            Submit an incident with type, description, location, and optional image, and follow its
            verified progress.
          </p>
          <p style={{ marginTop: "0.75rem" }}>
            <Link href="/report">Open Report Form →</Link>
          </p>
        </article>

        <article id="resources" className="card">
          <span className="badge badge-info">Module 2 · Responder Ops</span>
          <h2>Incident Operations &amp; Allocation</h2>
          <p>
            Authorized responders review incidents, set priority and status, allocate resources, and
            monitor the S.H.I.E.L.D. Command Centre.
          </p>
          <p style={{ marginTop: "0.75rem", display: "flex", gap: "1rem", flexWrap: "wrap" }}>
            <Link href="/responder">Responder Queue →</Link>
            <Link href="/responder/command-centre">Command Centre →</Link>
          </p>
        </article>

        <article id="safety" className="card">
          <span className="badge badge-success">Module 3 · Public Safety</span>
          <h2>Evacuation &amp; Public Safety</h2>
          <p>
            Browse emergency shelters with address, stated capacity, facilities, contacts, and
            disaster-specific safety instructions.
          </p>
          <p style={{ marginTop: "0.75rem" }}>
            <Link href="/safety">Open Safety &amp; Shelters →</Link>
          </p>
        </article>
      </div>
    </section>
  );
}
