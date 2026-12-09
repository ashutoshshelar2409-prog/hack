"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

type Resource = { id: string; type: string; label: string; zone: string; status: "Available" | "Assigned" | "Offline"; incident?: string };
const initialResources: Resource[] = [
  { id: "DEMO-AMB-01", type: "Ambulance", label: "Medical Unit 01", zone: "Central demo zone", status: "Available" },
  { id: "DEMO-AMB-02", type: "Ambulance", label: "Medical Unit 02", zone: "East demo zone", status: "Assigned", incident: "DEMO-INC-104" },
  { id: "DEMO-FIR-01", type: "Fire response", label: "Fire Unit 01", zone: "West demo zone", status: "Available" },
  { id: "DEMO-RSC-01", type: "Rescue team", label: "Rescue Team 01", zone: "Central demo zone", status: "Available" },
];

export default function ResourceDemoPage() {
  const [resources, setResources] = useState(initialResources);
  const [incident, setIncident] = useState("DEMO-INC-105");
  const [selected, setSelected] = useState("DEMO-AMB-01");
  const available = useMemo(() => resources.filter(r => r.status === "Available").length, [resources]);
  function assign() {
    if (!incident.trim()) return;
    setResources(current => current.map(r => r.id === selected && r.status === "Available" ? { ...r, status: "Assigned", incident: incident.trim() } : r));
  }
  function release(id: string) {
    setResources(current => current.map(r => r.id === id ? { ...r, status: "Available", incident: undefined } : r));
  }
  return <section aria-labelledby="resource-heading">
    <div className="page-heading"><div><span className="badge badge-info">Responder workspace</span><h1 id="resource-heading">Resource Allocation</h1><p className="muted">Interactive demonstration of assigning sample response resources to an incident reference.</p></div><Link href="/responder" className="btn btn-secondary">Incident queue</Link></div>
    <div className="alert alert-warning"><strong>Prototype mode:</strong> These are fictional resources. Changes stay in this browser session and are not dispatches or live availability updates.</div>
    <div className="stats-grid">
      <div className="stat-card"><span className="muted">Total sample resources</span><strong>{resources.length}</strong></div>
      <div className="stat-card"><span className="muted">Available in demo</span><strong>{available}</strong></div>
      <div className="stat-card"><span className="muted">Assigned in demo</span><strong>{resources.length - available - resources.filter(r => r.status === "Offline").length}</strong></div>
    </div>
    <div className="card allocation-panel">
      <h2>Assign a sample resource</h2>
      <div className="form-field"><label className="form-label" htmlFor="incident-ref">Incident reference</label><input id="incident-ref" className="form-input" value={incident} onChange={e => setIncident(e.target.value)} /></div>
      <div className="form-field"><label className="form-label" htmlFor="resource-select">Available resource</label><select id="resource-select" className="form-select" value={selected} onChange={e => setSelected(e.target.value)}>{resources.filter(r => r.status === "Available").map(r => <option key={r.id} value={r.id}>{r.label} · {r.type}</option>)}</select></div>
      <button className="btn btn-primary" type="button" onClick={assign} disabled={!incident.trim() || !resources.some(r => r.id === selected && r.status === "Available")}>Assign sample resource</button>
    </div>
    <h2 className="section-title">Resource inventory</h2>
    <div className="card table-wrap"><table className="data-table"><thead><tr><th>Resource</th><th>Type</th><th>Demo zone</th><th>Status</th><th>Incident</th><th>Action</th></tr></thead><tbody>{resources.map(r => <tr key={r.id}><td><strong>{r.label}</strong><small>{r.id}</small></td><td>{r.type}</td><td>{r.zone}</td><td><span className={r.status === "Available" ? "badge badge-success" : "badge badge-warn"}>{r.status}</span></td><td>{r.incident || "—"}</td><td>{r.status === "Assigned" ? <button type="button" className="btn btn-secondary btn-small" onClick={() => release(r.id)}>Release demo</button> : "—"}</td></tr>)}</tbody></table></div>
  </section>;
}
