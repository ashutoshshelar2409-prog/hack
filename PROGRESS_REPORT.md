# RESQNET — Project Progress & Change Report

> **Purpose:** Living report of everything added or modified in the RESQNET repository, updated whenever changes are implemented.

---

## Summary of Current State
- **Current Phase:** Phase 7 Complete (All Phases 0–7 Implemented & Verified)
- **Confirmed Stack:** Next.js (TypeScript) · FastAPI (Python) · Neon PostgreSQL · Clerk · Supabase Storage · Leaflet + OpenStreetMap + Nominatim + `Leaflet.heat`
- **Documentation:** Complete blueprint and consolidated implementation guide in `crisissafe-feature-specs/crisis-public-safety-project/docs/IMPLEMENTATION.md` and `TECH_STACK.md`.

---

## Change Log

### [2026-12-09] Community Incident Voting (Real vs. Fake) on Home Screen
- **Backend (`backend/`):**
  - Added `IncidentVote` ORM model in `backend/app/models/incident.py` (`uq_incident_voter` unique constraint on `(incident_id, voter_key)`) and Alembic migration `0006_incident_votes` (applied to Neon).
  - Added `GET /api/v1/incidents/public-feed` (privacy-safe incident feed with `real_votes` and `fake_votes`) and `POST /api/v1/incidents/{reference}/vote` (`REAL` / `FAKE` upsert) in `services/incidents.py` & `api/incidents.py`.
  - Added `backend/tests/test_phase8_votes.py` verifying feed privacy, vote counting, and vote switching.
- **Frontend (`frontend/`):**
  - Added `listPublicIncidentFeed()` and `voteOnIncident()` in `frontend/src/lib/api.ts`.
  - Added **Live Incident Reports — Community Check** (`Is this real? 👍 Yes (N) / 👎 No (N)`) to `frontend/src/app/dashboard/page.tsx`.

### [2026-12-09] Accessibility Toolbar, Voice Assist & Live Visual Captions
- **Accessibility Utility Bar (`frontend/src/components/AccessibilityBar.tsx`, `globals.css`):**
  - Added `Skip to Main Content`, `A+ / A / A-` text resizing, 4 high-contrast color swatches (Amber, Blue, Default Green, High-Contrast Black/Yellow), Language switcher (`English`, `हिन्दी`, `मराठी`), and `♿ Accessibility` info panel.
  - Added **Voice Assist** (Web Speech API `speechSynthesis` read-aloud in English/Hindi/Marathi) paired with **Live Visual Captions** (`aria-live="polite"`) so both visually impaired and deaf/hard-of-hearing users can understand system guidance.
  - Integrated `<AccessibilityBar />` into both the public landing page (`LandingPage.tsx`) and authenticated application shell (`AppShell.tsx`).

### [2026-12-09] Rebrand to RESQNET, Green Theme, Simple Copy & Logo Integration
- **Branding & Logo:**
  - Copied the uploaded shield logo to `frontend/public/images/resqnet-logo.jpg` and integrated it into `LandingPage.tsx` and `AppShell.tsx`.
  - Renamed `CrisisSafe` → `RESQNET` across frontend (`layout.tsx`, `LandingPage.tsx`, `AppShell.tsx`, `dashboard/page.tsx`) and backend (`config.py`, `main.py`).
- **Theme, Typography & Copy:**
  - Replaced all blue/cyan accents on the public landing page (`globals.css` `.cin-*` and `LandingPage.tsx` icons) with **green/emerald** accents (`#16a34a`, `#22c55e`, `#4ade80`).
  - Switched typography to clean, easy-to-read `Arial, Helvetica, "Segoe UI", sans-serif` and rewrote landing/dashboard copy in plain, everyday language.
- **Documentation:**
  - Created root `README.md` explaining the full RESQNET project and updated `SETUP_CHECKLIST.md`.

### [2026-12-09] Cinematic Public Landing Page + Clerk Authentication Gateway
- **Media Assets (`frontend/public/`):**
  - Added `frontend/public/videos/hero-background.mp4` and `frontend/public/images/hero-poster.jpg` for the full-width hero video and reduced-motion poster fallback.
- **Routing & Clerk Server-Side Protection (`frontend/src/middleware.ts`, `dashboard/`, `AppShell.tsx`, `ClerkShell.tsx`):**
  - Relocated the authenticated application home from `/` to `/dashboard` (`frontend/src/app/dashboard/page.tsx`) without altering existing application features or workflows.
  - Updated `frontend/src/middleware.ts` (`clerkMiddleware` + `createRouteMatcher`) to redirect authenticated users from `/` → `/dashboard` and protect all application routes (`/dashboard`, `/report`, `/track(.*)`, `/responder(.*)`, `/safety(.*)`, `/notifications(.*)`, `/admin(.*)`) on the server with `auth.protect()`.
  - Updated `ClerkShell.tsx` (`forceRedirectUrl="/dashboard"`) and `AppShell.tsx` (renders standalone `/` landing page without app sidebars; links Home to `/dashboard`).
- **Cinematic Public Landing Page (`frontend/src/components/LandingPage.tsx`, `page.tsx`, `globals.css`):**
  - Built dark cinematic public introduction page at `/` with transparent-to-solid sticky navbar, autoplay/muted/loop/playsInline hero video with gradient overlay & `prefers-reduced-motion` fallback, About section, 6 glassmorphic Feature cards matching implemented capabilities, 4-step How It Works flow, and Final CTA + Footer.

### [2026-12-09] Avengers: Doomsday Tactical Side-Window Theme & Scrollbar
- **Visual Background & Theme (`frontend/public/images/doomsday-bg.svg`, `globals.css`):**
  - Added `doomsday-bg.svg` (emerald & obsidian citadel arches, volumetric light beams, and stained-glass lattice inspired by the *Avengers: Doomsday* palette) as a fixed full-viewport backdrop with translucent glassmorphic panels.
  - Added custom Doom-emerald & obsidian scrollbars across the app (`scrollbar-color` + `::-webkit-scrollbar`).
- **Side-Window Navigation & Mobile Three-Dots Drawer (`frontend/src/components/AppShell.tsx`, `layout.tsx`):**
  - Replaced the single top navbar with a left **Navigation Side Window** (scrollable, grouped by Citizen & Public, Responder Ops, Administration, and Clerk Auth) and a right **Sector Telemetry Side Window** (Pune sector coordinates, Visual Protocol switcher, Quick Dispatch links).
  - Added a mobile top bar with a **three-dots (`⋮`)** button that slides open the side window drawer on mobile viewports, with `Esc` and backdrop close support.
- **Interactive Readiness Checklist (`frontend/src/app/page.tsx`):**
  - Added an interactive Doomsday Readiness Checklist with live readiness percentage bar alongside the 3 core module cards.

### [2026-12-09] Pune Demo Dataset & Map Centering
- **Backend (`backend/app/seed.py`):**
  - Expanded `seed.py` with a clearly labelled (`is_demo=True`) Pune demo scenario: 7 emergency resources (3 Ambulances, 2 Fire Trucks, 2 Rescue Teams), 4 Pune shelters (Shivajinagar, Kothrud, Swargate, Hadapsar), 3 disaster safety guidance entries (`FLOOD`, `FIRE`, `ACCIDENT`), 2 emergency contacts, and 9 clustered sample incidents across Swargate, Shivajinagar/FC Road, and Kothrud with active demo assignments and AI advisory suggestions.
  - Seeded into Neon PostgreSQL (`python -m app.seed`).
- **Frontend (`frontend/`):**
  - Centered default Leaflet maps on Pune (`18.5204, 73.8567`) in `report/page.tsx`, `safety/page.tsx`, and `responder/page.tsx`.
  - Added `includeDemoHotspots` toggle on `/responder` Hotspots & Heatmap (`Leaflet.heat`) so demo clusters can be inspected directly.

### [2026-12-09] UI Specification Implementation (`UI.md`)
- **Design System & Components (`frontend/`):**
  - Added `frontend/src/components/ui/Badges.tsx` — distinct `PriorityBadge` (`CRITICAL`/`HIGH`/`MEDIUM`/`LOW` with unique shapes), `StatusChip`, `AvailabilityChip` (including hatched `MAINTENANCE`), `ThreatLevelBadge`, and `StatusStepper`.
  - Updated `frontend/src/app/globals.css` — operational light theme, scannable `.data-table`, `.summary-strip`, `.type-card-grid`, `prefers-reduced-motion` support, and dark `.command-centre-shell` theme.
  - Added `frontend/src/lib/threat.ts` — `computeThreatAssessment()` implementing `UI.md` §8.3 predefined threat-level rules (`NORMAL`, `ELEVATED`, `CRITICAL`) and per-type resource posture.
- **Screen Upgrades (preserving all existing API functionality):**
  - `frontend/src/app/page.tsx` — Hero CTAs (*Report an Emergency*, *Find a Shelter*, *Safety Instructions*, *Track a Report*) + live public announcement banner.
  - `frontend/src/app/report/page.tsx` — Segmented incident type cards, remaining-character counter, and **Review & Submit** confirmation step.
  - `frontend/src/app/track/[reference]/page.tsx` — Visual `StatusStepper` and `StatusChip`.
  - `frontend/src/app/safety/page.tsx` — Cards / Table / Map view toggles for shelters.
  - `frontend/src/app/responder/page.tsx` — Priority-sorted operational table, summary strip, Clear All filters, and `ThreatLevelBadge` link.
  - `frontend/src/app/responder/incidents/[id]/page.tsx` — Shortage warning banner for unassigned HIGH/CRITICAL incidents and pre-confirmation Assignment Preview.
  - `frontend/src/app/responder/resources/page.tsx` — Per-type availability summary strip, `AvailabilityChip` table, and quick availability toggles.
  - Added `frontend/src/app/responder/command-centre/page.tsx` — S.H.I.E.L.D. Emergency Command Centre with 5s auto-sync, Global Threat Level + "Why this level", Active Critical Incidents, Resource Posture bars, and Shortage Warnings.

### [2026-12-09] Setup & Environment Checklist
- Audited `.env`, `.env.local`, and `.env.example` files across root, `backend/`, and `frontend/` (without exposing secrets).
- Added `SETUP_CHECKLIST.md` with per-file key status and step-by-step launch instructions (Neon `DATABASE_URL` in `backend/.env`, Clerk, Supabase Storage, Alembic migrations, seeding, and local dev commands).

### [2026-12-09] Phase 7 — AI/ML Star Features (Advisory Layer & `Leaflet.heat`)
- **Backend (`backend/`):**
  - Added `SystemConfig`, `AiSuggestion`, and `AiFeedback` ORM models in `backend/app/models/ai.py`, `Incident.duplicate_of` in `incident.py`, and Alembic migration `backend/alembic/versions/0005_phase7_ai.py`.
  - Added `backend/app/services/ai_advisory.py` & `backend/app/api/ai.py` — feature-flagged advisory services for Incident Classification + NLP entity extraction, Severity Prediction with hard-coded life-threat floor rules, Duplicate Incident Detection + human-confirmed link/unlink, Grid Hotspot Detection (`k`-threshold privacy guard), Intelligent Resource Recommendation (available-only + coverage warnings), and Smart Shelter Recommendation (excludes `CLOSED`, adds hazard proximity warnings).
  - Hooked `run_incident_ai_advisory()` safely into `create_incident()` so AI failures never block submission.
  - Added `backend/tests/test_phase7.py` — tests classification/severity floor, human accept/dismiss feedback, feature flag toggling, duplicate detection & link/unlink, hotspots, resource recommendations, and smart shelter recommendations.
- **Frontend (`frontend/`):**
  - Installed `leaflet.heat` and integrated `heatPoints` into `LeafletMapInner.tsx` & `LeafletMap.tsx`.
  - Updated `frontend/src/app/responder/incidents/[id]/page.tsx` with AI Advisory Suggestions panel (Accept/Dismiss) and AI Recommended Available Resources.
  - Updated `frontend/src/app/responder/page.tsx` with Hotspots & Heatmap (`Leaflet.heat`) toggle + accessible ranked cluster list.
  - Updated `frontend/src/app/safety/page.tsx` with Smart Shelter Recommendations (advisory, with reasons and warnings).
- **Verification (Phase 7):**
  - Backend: `ruff check .` passed (`0` errors); `pytest -v` passed (`20/20` tests).
  - Frontend: `npm run typecheck`, `npm run lint`, and `npm run build` verified.

### [2026-12-09] Phase 6 — Extended Features (Maps, Notifications, Offline Drafts & Admin Analytics)
- **Backend (`backend/`):**
  - Added `GeocodeCache`, `Notification`, and `Announcement` ORM models in `backend/app/models/extended.py` and Alembic migration `backend/alembic/versions/0004_phase6_extended.py`.
  - Added `backend/app/services/geo.py` & `backend/app/api/geo.py` — cached public Nominatim forward/reverse geocoding with 1 req/sec throttling (`/api/v1/geo/search`, `/api/v1/geo/reverse`) plus shelter and responder incident map marker feeds.
  - Added `backend/app/services/notifications.py` & `backend/app/api/notifications.py` — `CRITICAL` incident alerts for responders/admins, `GET /api/v1/notifications`, ownership-enforced `PATCH /api/v1/notifications/{id}/read`, and public/admin announcements.
  - Added `backend/app/services/analytics.py` & `backend/app/api/analytics.py` — Admin-only operational summary (`GET /api/v1/admin/analytics/summary`) and redacted, formula-injection-safe CSV export (`GET /api/v1/admin/exports/incidents.csv`, audited).
  - Added `backend/tests/test_phase6.py` — tests Nominatim caching, `CRITICAL` incident notifications, notification ownership, Admin analytics RBAC, and CSV formula sanitization.
- **Frontend (`frontend/`):**
  - Installed `leaflet` and `@types/leaflet`; created `LeafletMapInner.tsx` and SSR-safe dynamic `LeafletMap.tsx` using OpenStreetMap tiles.
  - Updated `frontend/src/app/report/page.tsx` with debounced Nominatim address search, interactive map pin picker, and `localStorage` offline drafts ("Draft — NOT submitted").
  - Added list/map toggles to `frontend/src/app/safety/page.tsx` and `frontend/src/app/responder/page.tsx`.
  - Added `frontend/src/app/notifications/page.tsx` (public announcements + personal notifications) and `frontend/src/app/admin/page.tsx` (analytics KPIs + breakdown tables + CSV export).
- **Verification (Phase 6):**
  - Backend: `ruff check .` passed (`0` errors); `pytest -v` passed (`17/17` tests).
  - Frontend: `npm run typecheck`, `npm run lint`, and `npm run build` verified.

### [2026-12-09] Phase 5 — Evacuation & Public Safety (Module 3)
- **Backend (`backend/`):**
  - Added `Shelter`, `SafetyGuidance`, and `EmergencyContact` ORM models in `backend/app/models/safety.py` and Alembic migration `backend/alembic/versions/0003_phase5_public_safety.py`.
  - Added `backend/app/services/safety.py` & `backend/app/api/safety.py` — public read routes (`GET /api/v1/shelters`, `/shelters/{id}`, `/safety-guidance`, `/emergency-contacts`) with facility filtering and approximate straight-line haversine distance sorting, plus Admin-only audited write routes.
  - Updated `backend/app/seed.py` with clearly labelled `is_demo=True` sample shelters, flood/fire guidance, and emergency contacts.
  - Added `backend/tests/test_phase5.py` — tests public read access, nearest-shelter sorting, facility filtering, and Admin-only write RBAC (`403` for citizens/responders).
- **Frontend (`frontend/`):**
  - Extended `frontend/src/lib/api.ts` with shelter, safety guidance, and emergency contact types & API helpers.
  - Added `frontend/src/app/safety/page.tsx` — public Safety & Shelters hub (tap-to-call emergency contacts, shelter list with facility filter + optional GPS nearest sort + copy address, and disaster-specific guidance).
  - Added `frontend/src/app/safety/shelters/[id]/page.tsx` — shelter detail page showing address, stated capacity (explicitly marked availability not verified), facilities, contact, accessibility notes, and opening hours.
  - Updated `layout.tsx` and `page.tsx` to link directly to `/safety`.
- **Verification (Phase 5):**
  - Backend: `ruff check .` passed (`0` errors); `pytest -v` passed (`14/14` tests).
  - Frontend: `npm run typecheck`, `npm run lint`, and `npm run build` verified.

### [2026-12-09] Phase 4 — Resource & Team Allocation
- **Backend (`backend/`):**
  - Added `ResourceType`, `ResourceAvailability`, and `AssignmentStatus` enums in `backend/app/models/enums.py`.
  - Added `Resource` and `ResourceAssignment` ORM models in `backend/app/models/resource.py` with partial unique index `uq_active_resource_assignment` on `(resource_id)` for active assignments (`ASSIGNED`, `EN_ROUTE`, `ON_SCENE`).
  - Added Alembic migration `backend/alembic/versions/0002_phase4_resources.py`.
  - Added `backend/app/services/resources.py` & `backend/app/api/resources.py` — resource directory (`GET /api/v1/resources`), Admin creation (`POST /api/v1/admin/resources`), availability updates (`PATCH /api/v1/resources/{id}`), atomic assignment (`POST /api/v1/responder/incidents/{id}/assignments`), assignment progression & release rule (`PATCH /api/v1/assignments/{id}`), and assignment history.
  - Added `backend/app/seed.py` for clearly labelled `is_demo=True` sample ambulance, fire truck, and rescue team.
  - Added `backend/tests/test_phase4.py` — tests RBAC (`401`/`403`), atomic allocation, double-allocation rejection (`409`), release rule, and `MAINTENANCE` preservation on cancel/complete.
- **Frontend (`frontend/`):**
  - Extended `frontend/src/lib/api.ts` with resource & assignment types, `AVAILABILITY_DISPLAY`, and API helpers.
  - Added `frontend/src/app/responder/resources/page.tsx` — filterable Resource Directory with text + icon + color availability badges.
  - Updated `frontend/src/app/responder/incidents/[id]/page.tsx` with Assigned Resources panel, status progression buttons, and Assign Available Resource form.
- **Verification (Phase 4):**
  - Backend: `ruff check .` passed (`0` errors); `pytest -v` passed (`13/13` tests).
  - Frontend: `npm run typecheck`, `npm run lint`, and `npm run build` verified.

### [2026-12-09] Phase 3 — Incident Operations (Responder Queue, Priority & Status Updates)
- **Backend (`backend/`):**
  - Added `backend/app/services/responder_incidents.py` — paginated & filterable operational queue (`status`, `priority`, `incident_type`, `q`), independent priority/status updates, `ALLOWED_STATUS_TRANSITIONS` state machine, optimistic concurrency (`version` check → `409 Conflict`), `IncidentEvent`, and `AuditEvent` logging.
  - Added `backend/app/api/responder.py` — `GET /api/v1/responder/incidents`, `GET /api/v1/responder/incidents/{incident_id}`, and `PATCH /api/v1/responder/incidents/{incident_id}` protected server-side by `require_roles(UserRole.RESPONDER, UserRole.ADMIN)`.
  - Added `backend/tests/test_phase3.py` — tests for RBAC (`401`/`403`), queue filtering, independent priority/status updates, optimistic lock conflicts (`409`), invalid transitions (`422`), and citizen tracking sync.
- **Frontend (`frontend/`):**
  - Extended `frontend/src/lib/api.ts` with responder queue/detail/update clients, `PRIORITY_DISPLAY` (text + icon + color), and `ALLOWED_NEXT_STATUSES`.
  - Added `frontend/src/components/ResponderAuthGate.tsx` — Clerk session bridge for responder routes.
  - Added `frontend/src/app/responder/page.tsx` (filterable operational queue) and `frontend/src/app/responder/incidents/[id]/page.tsx` (detail review, priority/status update form, operational timeline).
  - Updated `layout.tsx` and `page.tsx` with navigation to `/responder`.
- **Verification (Phase 3):**
  - Backend: `ruff check .` passed (`0` errors); `pytest -v` passed (`9/9` tests).
  - Frontend: `npm run typecheck`, `npm run lint`, and `npm run build` verified.

### [2026-12-09] Phase 1 & 2 — Auth/RBAC, Database Migrations & Incident Reporting
- **Backend (`backend/`):**
  - Added `alembic.ini`, `alembic/env.py`, `alembic/script.py.mako`, and initial migration `alembic/versions/0001_phase1_2_core.py` for `users`, `incidents`, `incident_attachments`, `incident_events`, and `audit_events`.
  - Added SQLAlchemy 2.0 ORM models & controlled enums in `backend/app/models/` (`base.py`, `enums.py`, `user.py`, `incident.py`, `audit.py`).
  - Added `backend/app/core/auth.py` — Clerk RS256 JWKS verification, user sync to `users` table, `is_active` checks, and server-side `require_roles()` RBAC guard.
  - Added `backend/app/api/auth.py` — `GET /api/v1/me` and audited `PATCH /api/v1/admin/users/{user_id}/role` (protects last remaining active admin).
  - Added `backend/app/services/storage.py` — optional image validation (JPG/PNG/WEBP, max 5 MB, UUID storage keys) and Supabase Storage upload integration.
  - Added `backend/app/services/incidents.py` & `backend/app/api/incidents.py` — `POST /api/v1/incidents` (anonymous + authenticated, idempotency deduplication, optional image), `GET /api/v1/incidents/{reference}` (privacy-safe tracking projection), and `GET /api/v1/me/incidents`.
  - Added `backend/tests/test_phase1_2.py` — automated tests for anonymous & authenticated submission, validation, image upload, idempotency, privacy projection, RBAC, and audit logging.
- **Frontend (`frontend/`):**
  - Installed `@clerk/nextjs` and added `frontend/src/components/ClerkShell.tsx` (gracefully falls back to Anonymous Mode when Clerk keys are not yet configured).
  - Updated `frontend/src/lib/api.ts`, `frontend/src/app/globals.css`, `frontend/src/app/layout.tsx`, and `frontend/src/app/page.tsx`.
  - Added `frontend/src/app/report/page.tsx` — mobile-first accessible emergency report form with optional browser GPS, optional image upload, idempotency key, error-preserving state, and post-persistence reference confirmation.
  - Added `frontend/src/app/track/page.tsx` & `frontend/src/app/track/[reference]/page.tsx` — reference lookup and privacy-safe status/timeline view with text+icon+color badges.
- **Verification (Phase 1 & 2):**
  - Backend: `ruff check .` passed (`0` errors); `pytest -v` passed (`7/7` tests).
  - Frontend: `npm run typecheck`, `npm run lint` (`eslint.config.mjs` updated to ignore `.next/**`), and `npm run build` all **Passed** (Next.js 15.5.29; routes `/`, `/report`, `/track`, `/track/[reference]`).

### [2026-12-09] Phase 0 — Foundation Scaffolding
- **Repository Hygiene:**
  - Added `.gitignore` (excludes `.env`, `.env.local`, `.venv`, `node_modules`, `.next`, caches).
- **Backend (`backend/` — Python + FastAPI):**
  - Added `backend/pyproject.toml` (`pytest` pythonpath & `ruff` configuration).
  - Added `backend/requirements.txt` (FastAPI, Uvicorn, Pydantic Settings, SQLAlchemy async, asyncpg, Alembic, httpx, pytest, ruff).
  - Added `backend/.env.example` with Neon `DATABASE_URL`, Clerk, Supabase Storage, Nominatim, and `EMERGENCY_NUMBER=112` placeholders.
  - Added `backend/app/core/config.py` — environment-based `Settings` loader with CORS origin parsing.
  - Added `backend/app/core/errors.py` — standardized `ErrorResponse` envelope (`code`, `message`, `field_errors`) and global exception handlers.
  - Added `backend/app/core/database.py` — async SQLAlchemy engine/session setup for Neon PostgreSQL and safe `check_database_health()`.
  - Added `backend/app/main.py` — FastAPI app with CORS, `/health`, and `/api/v1/meta/config` endpoints.
  - Added `backend/tests/test_health.py` — automated tests for healthcheck, runtime config, and error envelope.
- **Frontend (`frontend/` — Next.js + TypeScript):**
  - Added `frontend/package.json`, `frontend/tsconfig.json`, `frontend/next.config.ts`, `frontend/eslint.config.mjs`, and `frontend/.env.example`.
  - Added `frontend/src/lib/api.ts` — typed API client helper and `APP_CONFIG`.
  - Added `frontend/src/app/globals.css` — mobile-first, accessible contrast, keyboard focus rings, ≥44px touch targets, and skip-link styling.
  - Added `frontend/src/app/layout.tsx` — shared shell with persistent `tel:112` emergency call banner, accessible navigation, and footer disclaimer.
  - Added `frontend/src/app/page.tsx` — Phase 0 landing page outlining the three compulsory modules.
- **Documentation:**
  - Created `crisissafe-feature-specs/crisis-public-safety-project/docs/IMPLEMENTATION.md`.
  - Updated `crisissafe-feature-specs/crisis-public-safety-project/docs/TECH_STACK.md` and `README.md` with confirmed stack decisions.
  - Created this `PROGRESS_REPORT.md` to track all additions and future changes.

### Verification Results (Phase 0)
- **Backend:**
  - `.\.venv\Scripts\ruff.exe check .` — Passed (`0` errors).
  - `.\.venv\Scripts\pytest.exe -v` — Passed (`3/3` tests: `/health`, `/api/v1/meta/config`, and `404` standard error envelope).
- **Frontend:**
  - `npm run typecheck` (`tsc --noEmit`) — Passed.
  - `npm run lint` (`eslint .`) — Passed.
  - `npm run build` (`next build`) — Passed (Next.js 15.5.29 production build).
