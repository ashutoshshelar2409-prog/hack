"use client";

import { useEffect, useState } from "react";
import { SignInButton, SignUpButton } from "@clerk/nextjs";
import { AccessibilityBar } from "@/components/AccessibilityBar";
import { APP_CONFIG } from "@/lib/api";

const FEATURES = [
  {
    id: "reporting",
    title: "Report & Track Emergencies",
    description:
      "Send an emergency report with what happened, where it is, and an optional photo. You get a tracking code to check updates anytime.",
    icon: (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M12 3L2 20H22L12 3Z"
          stroke="#4ade80"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M12 9V14M12 17.5H12.01" stroke="#4ade80" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: "triage",
    title: "Fast Responder Review",
    description:
      "Trained responders see new reports right away, set how urgent each one is, and update the status so everyone stays informed.",
    icon: (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="2" stroke="#4ade80" strokeWidth="1.8" />
        <path d="M7 9H17M7 13H14M7 17H11" stroke="#22c55e" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: "allocation",
    title: "Ambulance & Team Dispatch",
    description:
      "See which ambulances, fire trucks, and rescue teams are free, and assign them to an emergency without double-booking.",
    icon: (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="9" stroke="#4ade80" strokeWidth="1.8" />
        <path d="M12 7V12L15.5 14" stroke="#22c55e" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: "shelters",
    title: "Shelters & Safety Guides",
    description:
      "Find nearby emergency shelters, check what facilities they have (water, food, medical, wheelchair access), and read clear safety steps.",
    icon: (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M3 11L12 4L21 11V20H3V11Z"
          stroke="#4ade80"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M9 20V14H15V20" stroke="#22c55e" strokeWidth="1.8" />
      </svg>
    ),
  },
  {
    id: "command",
    title: "Command Centre Overview",
    description:
      "A clear live board showing current threat levels, urgent incidents, available vehicles, and any resource shortages.",
    icon: (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M12 2L4 5.5V11.5C4 16.8 7.4 21.6 12 23C16.6 21.6 20 16.8 20 11.5V5.5L12 2Z"
          stroke="#4ade80"
          strokeWidth="1.8"
        />
        <path d="M9 12L11 14L15 10" stroke="#22c55e" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: "ai-maps",
    title: "Smart Maps & Helpful AI",
    description:
      "Interactive maps show incident hotspots, while optional AI tools help responders spot urgent reports and duplicate alerts faster.",
    icon: (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="3" stroke="#22c55e" strokeWidth="1.8" />
        <circle cx="12" cy="12" r="8" stroke="#4ade80" strokeWidth="1.8" strokeDasharray="4 3" />
      </svg>
    ),
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Send a Report",
    detail:
      "Pick what happened, write a short description, add your location or map pin, and attach a photo if you have one.",
  },
  {
    step: "02",
    title: "Responders Review",
    detail:
      "Responders see your report in their queue, set the priority level, and update the status as they review it.",
  },
  {
    step: "03",
    title: "Help Is Assigned",
    detail:
      "An available ambulance, fire truck, or rescue team is assigned to the incident and its availability updates right away.",
  },
  {
    step: "04",
    title: "Track & Stay Safe",
    detail:
      "Follow your incident status using your reference code, and check nearby shelters and safety tips at any time.",
  },
];

function AuthActionButtons({ variant }: { variant: "nav" | "hero" | "final" }) {
  if (!APP_CONFIG.clerkConfigured) {
    return (
      <a href="/dashboard" className="cin-btn cin-btn-primary">
        Open Application
      </a>
    );
  }

  if (variant === "nav") {
    return (
      <div className="cin-nav-auth">
        <SignInButton mode="modal" forceRedirectUrl="/dashboard">
          <button type="button" className="cin-btn cin-btn-ghost">
            Login
          </button>
        </SignInButton>
        <SignUpButton mode="modal" forceRedirectUrl="/dashboard">
          <button type="button" className="cin-btn cin-btn-primary">
            Sign Up
          </button>
        </SignUpButton>
      </div>
    );
  }

  return (
    <SignInButton mode="modal" forceRedirectUrl="/dashboard">
      <button type="button" className="cin-btn cin-btn-primary cin-btn-lg">
        Get Started / Login
      </button>
    </SignInButton>
  );
}

export function LandingPage() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const emergencyNumber = APP_CONFIG.emergencyNumber;

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 36);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="cin-root">
      <AccessibilityBar targetId="about" />

      {/* 1. Navigation Bar */}
      <header className={`cin-header cin-header-with-a11y ${scrolled ? "cin-header-scrolled" : ""}`}>
        <div className="cin-container cin-header-inner">
          <a href="#top" className="cin-brand">
            <img
              src="/images/resqnet-logo.jpg"
              alt="RESQNET logo"
              className="cin-brand-logo"
            />
            <span>RESQNET</span>
          </a>

          <button
            type="button"
            className="cin-mobile-toggle"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileNavOpen}
            onClick={() => setMobileNavOpen((prev) => !prev)}
          >
            {mobileNavOpen ? "✕" : "☰"}
          </button>

          <nav
            aria-label="Landing navigation"
            className={`cin-nav ${mobileNavOpen ? "open" : ""}`}
          >
            <a href="#about" className="cin-nav-link" onClick={() => setMobileNavOpen(false)}>
              About
            </a>
            <a href="#features" className="cin-nav-link" onClick={() => setMobileNavOpen(false)}>
              Features
            </a>
            <a
              href="#how-it-works"
              className="cin-nav-link"
              onClick={() => setMobileNavOpen(false)}
            >
              How It Works
            </a>
            <a href="#contact" className="cin-nav-link" onClick={() => setMobileNavOpen(false)}>
              Contact
            </a>
            <AuthActionButtons variant="nav" />
          </nav>
        </div>
      </header>

      {/* 2. Hero Section */}
      <section id="top" className="cin-hero" aria-labelledby="cin-hero-title">
        <video
          className="cin-hero-video"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster="/images/hero-poster.jpg"
          aria-hidden="true"
        >
          <source src="/videos/hero-background.mp4" type="video/mp4" />
        </video>
        <div className="cin-hero-poster-fallback" aria-hidden="true" />
        <div className="cin-hero-overlay" aria-hidden="true" />

        <div className="cin-container cin-hero-content">
          <span className="cin-pill">RESQNET · Emergency Help &amp; Public Safety</span>
          <h1 id="cin-hero-title" className="cin-hero-title">
            Fast Help &amp; Clear Safety Info During Emergencies.
          </h1>
          <p className="cin-hero-subtitle">
            RESQNET lets people report emergencies quickly, helps responders send ambulances and
            rescue teams, and shows nearby shelters and safety steps in one simple place.
          </p>
          <div className="cin-hero-actions">
            <AuthActionButtons variant="hero" />
            <a href="#features" className="cin-btn cin-btn-outline cin-btn-lg">
              Explore Features
            </a>
          </div>
          <p className="cin-hero-note">
            In immediate danger? Call{" "}
            <a href={`tel:${emergencyNumber}`} className="cin-inline-link">
              {emergencyNumber}
            </a>{" "}
            right away. RESQNET does not replace official emergency services.
          </p>
        </div>
      </section>

      {/* 3. About Section */}
      <section id="about" className="cin-section" aria-labelledby="about-heading">
        <div className="cin-container">
          <div className="cin-section-head">
            <span className="cin-eyebrow">About RESQNET</span>
            <h2 id="about-heading" className="cin-section-title">
              One Simple Place for Citizens and Responders
            </h2>
            <p className="cin-section-desc">
              During floods, fires, accidents, or medical emergencies, information often gets lost.
              RESQNET keeps every report, rescue vehicle, and shelter detail in one shared system
              so everyone sees accurate updates.
            </p>
          </div>

          <div className="cin-about-grid">
            <div className="cin-glass-card">
              <h3>For Citizens</h3>
              <p>
                Report an emergency in under a minute, follow your report status with a simple code,
                and find nearby shelters and safety guides.
              </p>
            </div>
            <div className="cin-glass-card">
              <h3>For Responders</h3>
              <p>
                View all incoming reports in one place, mark urgent cases, assign available
                ambulances or fire trucks, and track busy areas on the map.
              </p>
            </div>
            <div className="cin-glass-card">
              <h3>For Administrators</h3>
              <p>
                Manage responder accounts, view simple summary numbers, and download safe reports
                without sharing private personal details.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Features Section */}
      <section id="features" className="cin-section cin-section-alt" aria-labelledby="features-heading">
        <div className="cin-container">
          <div className="cin-section-head">
            <span className="cin-eyebrow">What RESQNET Includes</span>
            <h2 id="features-heading" className="cin-section-title">
              Easy to Use Under Pressure
            </h2>
            <p className="cin-section-desc">
              Every tool is built to work smoothly on both mobile phones and desktop computers.
            </p>
          </div>

          <div className="cin-features-grid">
            {FEATURES.map((feat) => (
              <article key={feat.id} className="cin-glass-card cin-feature-card">
                <div className="cin-feature-icon">{feat.icon}</div>
                <h3>{feat.title}</h3>
                <p>{feat.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 5. How It Works */}
      <section id="how-it-works" className="cin-section" aria-labelledby="how-heading">
        <div className="cin-container">
          <div className="cin-section-head">
            <span className="cin-eyebrow">Step by Step</span>
            <h2 id="how-heading" className="cin-section-title">
              How RESQNET Works
            </h2>
          </div>

          <div className="cin-steps-grid">
            {WORKFLOW_STEPS.map((item) => (
              <div key={item.step} className="cin-glass-card cin-step-card">
                <span className="cin-step-num">{item.step}</span>
                <h3>{item.title}</h3>
                <p>{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Final CTA & Footer */}
      <section id="contact" className="cin-cta-band" aria-labelledby="cta-heading">
        <div className="cin-container cin-cta-inner">
          <div>
            <h2 id="cta-heading" className="cin-section-title" style={{ marginBottom: "0.4rem" }}>
              Ready to Use RESQNET?
            </h2>
            <p className="cin-section-desc" style={{ margin: 0 }}>
              Sign in with your account to open the dashboard, report an emergency, or manage
              response teams.
            </p>
          </div>
          <div className="cin-hero-actions">
            <AuthActionButtons variant="final" />
            <a href={`tel:${emergencyNumber}`} className="cin-btn cin-btn-outline">
              Emergency Call ({emergencyNumber})
            </a>
          </div>
        </div>
      </section>

      <footer className="cin-footer">
        <div className="cin-container cin-footer-inner">
          <span>
            RESQNET — Emergency Coordination &amp; Public Safety Platform. Not a replacement for
            official emergency services ({emergencyNumber}).
          </span>
          <div className="cin-footer-links">
            <a href="#about">About</a>
            <a href="#features">Features</a>
            <a href="#how-it-works">How It Works</a>
            <a href="#contact">Contact</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
