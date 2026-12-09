"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PriorityBadge, StatusChip } from "@/components/ui/Badges";
import {
  AnnouncementItem,
  listPublicAnnouncements,
  listPublicIncidentFeed,
  PublicFeedIncidentItem,
  voteOnIncident,
} from "@/lib/api";

const READINESS_CHECKS = [
  { id: "water", label: "72-hour drinking water & dry rations stored" },
  { id: "power", label: "Backup power bank & torch charged" },
  { id: "contacts", label: "Offline emergency contacts (112) & family check-in saved" },
  { id: "shelter", label: "Nearest Pune shelter route & accessibility verified" },
];

export default function DashboardPage() {
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [feed, setFeed] = useState<PublicFeedIncidentItem[]>([]);
  const [userVotes, setUserVotes] = useState<Record<string, "REAL" | "FAKE">>({});
  const [votingRef, setVotingRef] = useState<string | null>(null);
  const [voterKey] = useState<string>(() => {
    if (typeof window === "undefined") return "guest";
    try {
      const existing = localStorage.getItem("resqnet_voter_key");
      if (existing) return existing;
      const created =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `guest-${Date.now()}`;
      localStorage.setItem("resqnet_voter_key", created);
      return created;
    } catch {
      return "guest";
    }
  });

  useEffect(() => {
    listPublicAnnouncements()
      .then((items) => setAnnouncements(items.slice(0, 2)))
      .catch(() => setAnnouncements([]));
    listPublicIncidentFeed()
      .then(setFeed)
      .catch(() => setFeed([]));
  }, []);

  async function handleVote(reference: string, vote: "REAL" | "FAKE") {
    setVotingRef(reference);
    try {
      const res = await voteOnIncident(reference, vote, voterKey);
      setFeed((prev) =>
        prev.map((item) =>
          item.reference === reference
            ? { ...item, real_votes: res.real_votes, fake_votes: res.fake_votes }
            : item
        )
      );
      setUserVotes((prev) => ({ ...prev, [reference]: res.user_vote }));
    } catch {
      // Keep UI state unchanged on error
    } finally {
      setVotingRef(null);
    }
  }

  const completedCount = READINESS_CHECKS.filter((c) => checked[c.id]).length;
  const readinessPct = Math.round((completedCount / READINESS_CHECKS.length) * 100);

  return (
    <section aria-labelledby="home-heading">
      {announcements.length > 0 && (
        <div
          className="alert alert-warn"
          role="region"
          aria-label="Public announcements"
          style={{ marginBottom: "1rem" }}
        >
          <strong>Public Broadcast:</strong> {announcements[0].title} — {announcements[0].body}{" "}
          <Link href="/notifications">View all →</Link>
        </div>
      )}

      <div className="card" style={{ borderColor: "#22c55e" }}>
        <span className="badge badge-success">
          RESQNET · Pune Sector
        </span>
        <h1
          id="home-heading"
          style={{ marginTop: "0.75rem", fontSize: "clamp(1.6rem, 3vw, 2.35rem)" }}
        >
          RESQNET — Emergency Reporting &amp; Response
        </h1>
        <p className="form-hint" style={{ maxWidth: "46rem" }}>
          One simple place to report emergencies, send ambulances, fire trucks, and rescue teams,
          and find nearby shelters and safety steps.
        </p>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", marginTop: "1.25rem" }}>
          <Link href="/report" className="btn btn-primary">
            Report an Emergency
          </Link>
          <Link href="/safety" className="btn btn-secondary">
            Find Pune Shelters
          </Link>
          <Link href="/track" className="btn btn-secondary">
            Track Incident
          </Link>
          <Link href="/responder/command-centre" className="btn btn-secondary">
            S.H.I.E.L.D. Command Centre
          </Link>
        </div>
      </div>

      {/* Live Community Incident Verification (Real vs Fake Voting) */}
      <div className="card" style={{ marginTop: "1.25rem" }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "0.5rem" }}>
          <div>
            <h2 style={{ margin: 0 }}>Live Incident Reports — Community Check</h2>
            <p className="form-hint" style={{ margin: "0.2rem 0 0" }}>
              Help responders spot false alarms. Vote whether each reported event is really
              happening.
            </p>
          </div>
          <Link href="/report" className="btn btn-secondary">
            + Report Incident
          </Link>
        </div>

        {feed.length === 0 ? (
          <p className="form-hint" style={{ marginTop: "0.75rem" }}>
            No public incidents reported yet.
          </p>
        ) : (
          <div className="card-grid" style={{ marginTop: "1rem" }}>
            {feed.map((inc) => {
              const myVote = userVotes[inc.reference];
              return (
                <article key={inc.reference} className="telemetry-card">
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "0.4rem",
                      alignItems: "center",
                      marginBottom: "0.4rem",
                    }}
                  >
                    <span className="badge">{inc.reference}</span>
                    <PriorityBadge priority={inc.priority} />
                    <StatusChip status={inc.status} />
                    {inc.is_demo && <span className="badge">Sample Data</span>}
                  </div>
                  <h3 style={{ margin: "0.25rem 0", fontSize: "1rem" }}>
                    {inc.incident_type} · {inc.location_text}
                  </h3>
                  <p className="form-hint" style={{ margin: "0.25rem 0 0.75rem" }}>
                    {inc.description}
                  </p>

                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      gap: "0.5rem",
                      paddingTop: "0.5rem",
                      borderTop: "1px solid rgba(51, 65, 85, 0.7)",
                    }}
                  >
                    <span className="form-hint" style={{ marginRight: "0.25rem" }}>
                      Is this real?
                    </span>
                    <button
                      type="button"
                      className={`btn ${myVote === "REAL" ? "btn-primary" : "btn-secondary"}`}
                      style={{ minHeight: "36px", padding: "0.3rem 0.75rem", fontSize: "0.85rem" }}
                      disabled={votingRef === inc.reference}
                      onClick={() => handleVote(inc.reference, "REAL")}
                      aria-pressed={myVote === "REAL"}
                    >
                      👍 Yes ({inc.real_votes})
                    </button>
                    <button
                      type="button"
                      className={`btn ${myVote === "FAKE" ? "btn-danger" : "btn-secondary"}`}
                      style={{ minHeight: "36px", padding: "0.3rem 0.75rem", fontSize: "0.85rem" }}
                      disabled={votingRef === inc.reference}
                      onClick={() => handleVote(inc.reference, "FAKE")}
                      aria-pressed={myVote === "FAKE"}
                    >
                      👎 No ({inc.fake_votes})
                    </button>
                    <Link
                      href={`/track/${inc.reference}`}
                      style={{ marginLeft: "auto", fontSize: "0.85rem" }}
                    >
                      Track →
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Interactive Household Readiness Tracker */}
      <div className="card" style={{ marginTop: "1.25rem" }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            gap: "0.5rem",
            alignItems: "center",
          }}
        >
          <div>
            <h2 style={{ margin: 0 }}>Household Readiness Checklist</h2>
            <p className="form-hint" style={{ margin: "0.2rem 0 0" }}>
              Check the items below to track your readiness ({completedCount}/
              {READINESS_CHECKS.length}).
            </p>
          </div>
          <span className="badge badge-success">{readinessPct}% Ready</span>
        </div>

        <div
          style={{
            height: "8px",
            background: "#0f172a",
            borderRadius: "9999px",
            overflow: "hidden",
            marginTop: "0.75rem",
            border: "1px solid #334155",
          }}
        >
          <div
            style={{
              width: `${readinessPct}%`,
              height: "100%",
              background: "linear-gradient(90deg, #16a34a, #4ade80)",
              transition: "width 0.2s ease",
            }}
          />
        </div>

        <div className="card-grid" style={{ marginTop: "1rem" }}>
          {READINESS_CHECKS.map((item) => (
            <label
              key={item.id}
              className="telemetry-card"
              style={{ display: "flex", alignItems: "center", gap: "0.6rem", cursor: "pointer" }}
            >
              <input
                type="checkbox"
                checked={Boolean(checked[item.id])}
                onChange={() =>
                  setChecked((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                }
              />
              <span>{item.label}</span>
            </label>
          ))}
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
            Browse Pune shelters with address, stated capacity, facilities, contacts, and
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
