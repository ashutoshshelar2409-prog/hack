import type { Metadata } from "next";
import Link from "next/link";
import { AuthNavControls, ClerkShell } from "@/components/ClerkShell";
import { APP_CONFIG } from "@/lib/api";
import "./globals.css";

export const metadata: Metadata = {
  title: "CrisisSafe — Crisis Management & Public Safety",
  description:
    "Connected emergency incident reporting, resource coordination, and public shelter & safety information.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const emergencyNumber = APP_CONFIG.emergencyNumber;

  return (
    <html lang="en">
      <body>
        <ClerkShell>
          <a href="#main-content" className="skip-link">
            Skip to main content
          </a>

          <div className="emergency-banner" role="region" aria-label="Emergency contact">
            <div className="emergency-banner-inner">
              <span>
                <strong>Immediate danger?</strong> Contact your local emergency services.
              </span>
              <a
                href={`tel:${emergencyNumber}`}
                className="emergency-call-btn"
                aria-label={`Call emergency number ${emergencyNumber}`}
              >
                Call Emergency ({emergencyNumber})
              </a>
            </div>
          </div>

          <header className="site-header">
            <div className="site-header-inner">
              <Link href="/" className="brand">
                CrisisSafe
              </Link>
              <nav aria-label="Primary navigation">
                <ul className="nav-links">
                  <li>
                    <Link href="/" className="nav-link">
                      Home
                    </Link>
                  </li>
                  <li>
                    <Link href="/report" className="nav-link">
                      Report Emergency
                    </Link>
                  </li>
                  <li>
                    <Link href="/track" className="nav-link">
                      Track Incident
                    </Link>
                  </li>
                  <li>
                    <Link href="/responder" className="nav-link">
                      Responder Ops
                    </Link>
                  </li>
                  <li>
                    <Link href="/safety" className="nav-link">
                      Safety &amp; Shelters
                    </Link>
                  </li>
                  <li>
                    <Link href="/notifications" className="nav-link">
                      Alerts
                    </Link>
                  </li>
                  <li>
                    <Link href="/admin" className="nav-link">
                      Admin
                    </Link>
                  </li>
                  <li>
                    <AuthNavControls />
                  </li>
                </ul>
              </nav>
            </div>
          </header>

          <main id="main-content" className="main-container">
            {children}
          </main>

          <footer className="site-footer">
            <div className="site-footer-inner">
              CrisisSafe — Coordination &amp; Public Safety Information Platform. Not a replacement
              for official emergency dispatch services.
            </div>
          </footer>
        </ClerkShell>
      </body>
    </html>
  );
}
