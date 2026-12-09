import Link from "next/link";

const shelters = [
  { id: "DEMO-S01", name: "Community Relief Centre A", area: "Central zone (demo location)", capacity: 120, occupied: 74, facilities: ["First aid point", "Drinking water", "Accessible entrance"], note: "Fictional demonstration record — verify all details before real-world use." },
  { id: "DEMO-S02", name: "Temporary Relief Hall B", area: "East zone (demo location)", capacity: 80, occupied: 31, facilities: ["Food distribution", "Drinking water", "Family area"], note: "Fictional demonstration record — verify all details before real-world use." },
  { id: "DEMO-S03", name: "Public Support Centre C", area: "West zone (demo location)", capacity: 60, occupied: 60, facilities: ["First aid point", "Accessible entrance"], note: "Fictional demonstration record — verify all details before real-world use." },
];

const guides = [
  { title: "Flooding and waterlogging", points: ["Move away from rising water; never walk or drive through floodwater.", "Follow evacuation instructions issued by local authorities.", "Keep drinking water, essential medicines, and important documents ready."] },
  { title: "Fire and smoke", points: ["Raise the alarm and leave the building using a safe exit.", "Stay low if smoke is present and do not use lifts.", "Do not re-enter until the responsible authorities say it is safe."] },
  { title: "Earthquake", points: ["Drop, cover, and hold on during shaking.", "Stay away from windows and objects that may fall.", "After shaking stops, move carefully to an open area if the building is unsafe."] },
];

export default function SafetyPage() {
  return <section aria-labelledby="safety-heading">
    <div className="page-heading">
      <div><span className="badge badge-info">Public safety information</span><h1 id="safety-heading">Shelters &amp; Safety Guidance</h1>
      <p className="muted">Browse demonstration shelter records and general preparedness guidance. Confirm locations and availability with official local authorities before travelling.</p></div>
      <Link href="/report" className="btn btn-primary">Report an emergency</Link>
    </div>
    <div className="alert alert-warning" role="note"><strong>Demo data notice:</strong> Shelter names, zones, capacities and occupancy below are fictional sample data for the hackathon. They are not verified operating shelters.</div>
    <h2 className="section-title">Shelter directory <span className="badge">Sample records</span></h2>
    <div className="card-grid">
      {shelters.map((s) => {
        const available = Math.max(0, s.capacity - s.occupied);
        const percent = Math.round((s.occupied / s.capacity) * 100);
        return <article className="card shelter-card" key={s.id}>
          <div className="card-topline"><span className="badge">{s.id}</span><span className={available > 0 ? "badge badge-success" : "badge badge-danger"}>{available > 0 ? "Sample space available" : "Sample full"}</span></div>
          <h3>{s.name}</h3><p className="muted">{s.area}</p>
          <div className="capacity-row"><strong>{available}</strong><span className="muted">sample spaces remaining</span><span className="muted">{s.occupied}/{s.capacity}</span></div>
          <div className="capacity-track"><span style={{ width: percent + "%" }} /></div>
          <div className="chip-list">{s.facilities.map(f => <span className="chip" key={f}>{f}</span>)}</div>
          <p className="fine-print">{s.note}</p>
        </article>;
      })}
    </div>
    <h2 className="section-title">Preparedness guidance</h2>
    <div className="card-grid">
      {guides.map(g => <article className="card" key={g.title}><h3>{g.title}</h3><ul className="guidance-list">{g.points.map(p => <li key={p}>{p}</li>)}</ul></article>)}
    </div>
    <p className="muted fine-print">Guidance is general preparedness information, not a substitute for instructions from local emergency management authorities.</p>
  </section>;
}
