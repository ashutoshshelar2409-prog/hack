"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AccessibilityBar } from "@/components/AccessibilityBar";
import { AuthNavControls } from "@/components/ClerkShell";
import { APP_CONFIG } from "@/lib/api";

const NAV_GROUPS = [
  {
    title: "Citizen & Public",
    items: [
      { href: "/dashboard", label: "Command Home", icon: "⛨" },
      { href: "/report", label: "Report Emergency", icon: "⚠" },
      { href: "/track", label: "Track Incident", icon: "◎" },
      { href: "/safety", label: "Safety & Shelters", icon: "⌂" },
      { href: "/notifications", label: "Alerts & Briefs", icon: "🔔" },
    ],
  },
  {
    title: "Responder Ops",
    items: [
      { href: "/responder", label: "Incident Queue", icon: "▤" },
      { href: "/responder/command-centre", label: "S.H.I.E.L.D. Centre", icon: "◈" },
      { href: "/responder/resources", label: "Resource Directory", icon: "🚑" },
    ],
  },
  {
    title: "Administration",
    items: [{ href: "/admin", label: "Admin & Analytics", icon: "⚙" }],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [telemetryOpen, setTelemetryOpen] = useState(false);
  const [protocolMode, setProtocolMode] = useState<"DOOMSDAY" | "TACTICAL">("DOOMSDAY");
  const emergencyNumber = APP_CONFIG.emergencyNumber;

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
        setTelemetryOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Render public introduction page at "/" standalone without the authenticated AppShell sidebars
  if (pathname === "/") {
    return <>{children}</>;
  }

  return (
    <div className={`app-doom-root ${protocolMode === "TACTICAL" ? "mode-tactical" : ""}`}>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Mobile Header Bar with Three Dots (⋮) Side-Window Trigger */}
      <header className="mobile-topbar">
        <div className="mobile-topbar-left">
          <Link href="/dashboard" className="brand-doom">
            <img
              src="/images/resqnet-logo.jpg"
              alt="RESQNET logo"
              className="brand-logo-img"
            />
            <span>RESQNET</span>
          </Link>
          <span className="doom-sector-pill">READY</span>
        </div>
        <div className="mobile-topbar-actions">
          <a
            href={`tel:${emergencyNumber}`}
            className="btn-emergency-mini"
            aria-label={`Call emergency number ${emergencyNumber}`}
          >
            Call {emergencyNumber}
          </a>
          <button
            type="button"
            className="three-dots-btn"
            aria-label="Open side navigation window"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((v) => !v)}
          >
            ⋮
          </button>
        </div>
      </header>

      <div className="doom-workspace">
        {/* Left Side Window (Navigation) */}
        <aside
          className={`side-window side-window-left ${mobileMenuOpen ? "open" : ""}`}
          aria-label="Primary side navigation"
        >
          <div className="side-window-header">
            <Link href="/dashboard" className="brand-doom">
              <img
                src="/images/resqnet-logo.jpg"
                alt="RESQNET logo"
                className="brand-logo-img"
              />
              <div>
                <div>RESQNET</div>
                <div className="brand-sub">EMERGENCY NETWORK</div>
              </div>
            </Link>
            <button
              type="button"
              className="side-close-btn"
              aria-label="Close side window"
              onClick={() => setMobileMenuOpen(false)}
            >
              ✕
            </button>
          </div>

          <div className="side-window-scroll">
            {NAV_GROUPS.map((group) => (
              <div key={group.title} className="side-nav-group">
                <div className="side-nav-title">{group.title}</div>
                <ul className="side-nav-list">
                  {group.items.map((item) => {
                    const active =
                      item.href === "/"
                        ? pathname === "/"
                        : pathname === item.href || pathname.startsWith(`${item.href}/`);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          className={`side-nav-link ${active ? "active" : ""}`}
                        >
                          <span aria-hidden="true">{item.icon}</span>
                          <span>{item.label}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}

            <div className="side-nav-group">
              <div className="side-nav-title">Account &amp; Role</div>
              <div style={{ padding: "0.25rem 0" }}>
                <AuthNavControls />
              </div>
            </div>
          </div>
        </aside>

        {/* Backdrop for mobile side window */}
        {(mobileMenuOpen || telemetryOpen) && (
          <div
            className="side-backdrop"
            aria-hidden="true"
            onClick={() => {
              setMobileMenuOpen(false);
              setTelemetryOpen(false);
            }}
          />
        )}

        {/* Main Scrollable Stage */}
        <div className="doom-main-stage">
          <AccessibilityBar targetId="main-content" />
          <div className="emergency-banner-doom" role="region" aria-label="Emergency contact">
            <span>
              <strong>Immediate danger?</strong> Tap to dial local emergency services.
            </span>
            <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}>
              <a
                href={`tel:${emergencyNumber}`}
                className="emergency-call-btn"
                aria-label={`Call emergency number ${emergencyNumber}`}
              >
                Call Emergency ({emergencyNumber})
              </a>
              <button
                type="button"
                className="btn-telemetry-toggle"
                onClick={() => setTelemetryOpen((v) => !v)}
              >
                ⋮ Side Panel
              </button>
            </div>
          </div>

          <main id="main-content" className="doom-content-scroll">
            {children}
          </main>

          <footer className="site-footer-doom">
            <span>
              RESQNET — Pune Sector Demo &amp; Public Safety Coordination. Not a replacement for
              official emergency dispatch ({emergencyNumber}).
            </span>
          </footer>
        </div>

        {/* Right Side Window (Doomsday Telemetry & Quick Actions) */}
        <aside
          className={`side-window side-window-right ${telemetryOpen ? "open" : ""}`}
          aria-label="Doomsday readiness side window"
        >
          <div className="side-window-header">
            <span className="side-nav-title" style={{ margin: 0 }}>
              SECTOR TELEMETRY
            </span>
            <button
              type="button"
              className="side-close-btn"
              aria-label="Close telemetry window"
              onClick={() => setTelemetryOpen(false)}
            >
              ✕
            </button>
          </div>

          <div className="side-window-scroll">
            <div className="telemetry-card">
              <div className="telemetry-label">Active Demo Sector</div>
              <div className="telemetry-value">PUNE · 18.52°N 73.85°E</div>
              <div className="telemetry-sub">Sample data active for hackathon demo</div>
            </div>

            <div className="telemetry-card">
              <div className="telemetry-label">Visual Protocol</div>
              <div style={{ display: "flex", gap: "0.4rem", marginTop: "0.4rem" }}>
                <button
                  type="button"
                  className={`btn-protocol ${protocolMode === "DOOMSDAY" ? "active" : ""}`}
                  onClick={() => setProtocolMode("DOOMSDAY")}
                >
                  Doomsday Emerald
                </button>
                <button
                  type="button"
                  className={`btn-protocol ${protocolMode === "TACTICAL" ? "active" : ""}`}
                  onClick={() => setProtocolMode("TACTICAL")}
                >
                  High Contrast
                </button>
              </div>
            </div>

            <div className="telemetry-card">
              <div className="telemetry-label">Quick Dispatch Links</div>
              <ul className="side-nav-list" style={{ marginTop: "0.4rem" }}>
                <li>
                  <Link href="/report" className="side-nav-link">
                    <span>⚡</span>
                    <span>New Incident Report</span>
                  </Link>
                </li>
                <li>
                  <Link href="/safety" className="side-nav-link">
                    <span>🛡</span>
                    <span>Pune Shelters &amp; Map</span>
                  </Link>
                </li>
                <li>
                  <Link href="/responder/command-centre" className="side-nav-link">
                    <span>◈</span>
                    <span>S.H.I.E.L.D. Command</span>
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
