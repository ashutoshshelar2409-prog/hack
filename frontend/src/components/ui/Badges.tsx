"use client";

export function PriorityBadge({ priority }: { priority: string }) {
  const key = priority.toUpperCase();
  const map: Record<string, { icon: string; cls: string }> = {
    CRITICAL: { icon: "⛔", cls: "prio-critical" },
    HIGH: { icon: "▲", cls: "prio-high" },
    MEDIUM: { icon: "◆", cls: "prio-medium" },
    LOW: { icon: "●", cls: "prio-low" },
  };
  const meta = map[key] ?? { icon: "●", cls: "prio-low" };
  return (
    <span className={`prio-badge ${meta.cls}`}>
      <span aria-hidden="true">{meta.icon}</span>
      <span>{key}</span>
    </span>
  );
}

export function StatusChip({ status }: { status: string }) {
  const key = status.toUpperCase();
  const map: Record<string, { icon: string; label: string; cls: string }> = {
    SUBMITTED: { icon: "○", label: "Submitted", cls: "status-neutral" },
    UNDER_REVIEW: { icon: "◐", label: "Under Review", cls: "status-info" },
    ACKNOWLEDGED: { icon: "✓", label: "Acknowledged", cls: "status-info" },
    IN_PROGRESS: { icon: "▶", label: "In Progress", cls: "status-warn" },
    RESOLVED: { icon: "✔", label: "Resolved", cls: "status-success" },
    CLOSED: { icon: "■", label: "Closed", cls: "status-neutral" },
  };
  const meta = map[key] ?? { icon: "○", label: key, cls: "status-neutral" };
  return (
    <span className={`status-chip ${meta.cls}`}>
      <span aria-hidden="true">{meta.icon}</span>
      <span>{meta.label}</span>
    </span>
  );
}

export function AvailabilityChip({ status }: { status: string }) {
  const key = status.toUpperCase();
  const map: Record<string, { icon: string; label: string; cls: string }> = {
    AVAILABLE: { icon: "✓", label: "Available", cls: "avail-available" },
    ASSIGNED: { icon: "➜", label: "Assigned", cls: "avail-assigned" },
    UNAVAILABLE: { icon: "⊘", label: "Unavailable", cls: "avail-unavailable" },
    MAINTENANCE: { icon: "🔧", label: "Maintenance", cls: "avail-maintenance" },
  };
  const meta = map[key] ?? { icon: "●", label: key, cls: "avail-unavailable" };
  return (
    <span className={`status-chip ${meta.cls}`}>
      <span aria-hidden="true">{meta.icon}</span>
      <span>{meta.label}</span>
    </span>
  );
}

export function ThreatLevelBadge({ level }: { level: "NORMAL" | "ELEVATED" | "CRITICAL" }) {
  const map: Record<string, { icon: string; cls: string }> = {
    NORMAL: { icon: "🛡", cls: "threat-normal" },
    ELEVATED: { icon: "⚠", cls: "threat-elevated" },
    CRITICAL: { icon: "⛔", cls: "threat-critical" },
  };
  const meta = map[level] ?? map.NORMAL;
  return (
    <span className={`prio-badge ${meta.cls}`}>
      <span aria-hidden="true">{meta.icon}</span>
      <span>THREAT: {level}</span>
    </span>
  );
}

const STEPPER_ORDER = ["SUBMITTED", "UNDER_REVIEW", "ACKNOWLEDGED", "IN_PROGRESS", "RESOLVED"];

export function StatusStepper({ currentStatus }: { currentStatus: string }) {
  const normalized = currentStatus.toUpperCase();
  const currentIdx =
    normalized === "CLOSED" ? STEPPER_ORDER.length - 1 : STEPPER_ORDER.indexOf(normalized);

  return (
    <ol className="status-stepper" aria-label="Incident progress">
      {STEPPER_ORDER.map((step, idx) => {
        const done = currentIdx >= idx;
        const active = currentIdx === idx;
        return (
          <li
            key={step}
            className={`stepper-step ${done ? "stepper-done" : ""} ${
              active ? "stepper-active" : ""
            }`}
          >
            <span className="stepper-dot" aria-hidden="true">
              {done ? "✓" : idx + 1}
            </span>
            <span className="stepper-label">{step.replace("_", " ")}</span>
          </li>
        );
      })}
    </ol>
  );
}
