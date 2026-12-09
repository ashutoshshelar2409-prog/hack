import Link from "next/link";

export default function HomePage() {
  return (
    <section aria-labelledby="home-heading">
      <span className="badge badge-info">Track 01 · Crisis Management &amp; Public Safety</span>
      <h1 id="home-heading">Crisis Management &amp; Public Safety</h1>
      <p>
        One connected platform for citizens to report emergencies, authorized responders to
        coordinate resources, and the public to find shelter and safety guidance.
      </p>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", marginTop: "1rem" }}>
        <Link href="/report" className="btn btn-primary">
          Report an Emergency
        </Link>
        <Link href="/track" className="btn btn-secondary">
          Track Incident by Reference
        </Link>
      </div>

      <div className="card-grid">
        <article id="reporting" className="card">
          <span className="badge badge-success">Module 1 · Reporting Live</span>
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
          <span className="badge badge-info">Module 2 · Responder Ops Live</span>
          <h2>Incident Operations &amp; Allocation</h2>
          <p>
            Authorized responders review incidents, set priority and status, and coordinate
            emergency resources.
          </p>
          <p style={{ marginTop: "0.75rem" }}>
            <Link href="/responder">Open Responder Queue →</Link>
          </p>
        </article>

        <article id="safety" className="card">
          <span className="badge badge-success">Module 3 · Safety directory</span>
          <h2>Evacuation &amp; Public Safety</h2>
          <p>
            Browse emergency shelters with address, stated capacity, facilities, contacts, and
            disaster-specific safety instructions.
          </p>
          <p style={{ marginTop: "0.75rem" }}><Link href="/safety">Open Shelters &amp; Safety →</Link></p>
        </article>
      </div>
      <div className="card" style={{ marginTop: "1rem" }}><h2>Responder resource allocation</h2><p>Explore the interactive sample resource allocation workflow. Sample records are not live dispatch data.</p><Link href="/responder/resources" className="btn btn-secondary">Open Resource Demo</Link></div>
    </section>
  );
}
