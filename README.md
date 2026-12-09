# RESQNET — Crisis Management & Public Safety Platform

**RESQNET** is a connected web application that helps citizens report emergencies, enables authorized responders to prioritize incidents and allocate ambulances/fire trucks/rescue teams atomically, and gives the public immediate access to emergency shelters, evacuation instructions, and verified contacts.

---

## 1. Core Modules

1. **Emergency Reporting & Incident Tracking**
   - Citizens submit incidents with type (`ACCIDENT`, `FIRE`, `FLOOD`, `MEDICAL`, `OTHER`), description, location (text, Nominatim address search, browser GPS, or Leaflet map pin), and optional image upload (JPG/PNG/WEBP ≤ 5 MB).
   - Every submission creates one canonical record with a unique tracking reference (`INC-...`) and supports offline local drafts + idempotency deduplication.
   - Public tracking (`/track/[reference]`) shows privacy-safe status progress and timeline events without exposing reporter details.

2. **Emergency Resource & Team Allocation**
   - Responders review the operational incident queue (`/responder`), update priority (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`) and status (`SUBMITTED` → `UNDER_REVIEW` → `ACKNOWLEDGED` → `IN_PROGRESS` → `RESOLVED` → `CLOSED`), and view the **S.H.I.E.L.D. Command Centre** (`/responder/command-centre`).
   - Atomic resource allocation (`/responder/resources` & incident detail) links `AVAILABLE` ambulances, fire trucks, and rescue teams to incidents in one database transaction with a partial unique index preventing double-booking.

3. **Evacuation & Public Safety Information**
   - Public shelter directory (`/safety`) with card, table, and OpenStreetMap views, facility filtering, approximate nearest-shelter sorting, stated capacities, and tap-to-call emergency contacts (`112`).
   - Disaster-specific evacuation instructions and safety guidelines.

4. **Extended & AI Advisory Features**
   - **Maps & Geocoding:** Leaflet + OpenStreetMap tiles, cached public Nominatim address search, and `Leaflet.heat` density heatmaps.
   - **In-App Notifications & Admin Analytics:** Critical incident alerts, public announcements, operational KPIs, and redacted formula-safe CSV exports (`/admin`).
   - **AI Advisory Layer (Feature-Flagged):** Advisory incident classification, life-threat severity floor rules, duplicate detection, smart shelter recommendations, and available resource ranking (human-in-the-loop only; never overwrites official fields).

---

## 2. Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | Next.js 15 (App Router, TypeScript, React) |
| **Backend** | Python 3.12 + FastAPI + SQLAlchemy 2.0 (async) + Alembic |
| **Database** | Neon Serverless PostgreSQL |
| **Authentication** | Clerk (JWT verified server-side in FastAPI + Next.js `middleware.ts`) |
| **Storage** | Supabase Storage (private bucket for optional incident images) |
| **Maps & Heatmaps** | Leaflet + OpenStreetMap + Nominatim (`GeocodeCache`) + `Leaflet.heat` |

---

## 3. Repository Structure

```text
├── backend/                  # FastAPI API, SQLAlchemy models, Alembic migrations, Pytest suite
│   ├── alembic/              # Database migrations (0001 through 0005)
│   ├── app/
│   │   ├── api/              # Route handlers (auth, incidents, responder, resources, safety, geo, notifications, analytics, ai)
│   │   ├── core/             # Config, Neon DB engine, Clerk JWT + RBAC, error envelope
│   │   ├── models/           # ORM models & enums
│   │   ├── services/         # Domain business logic
│   │   └── seed.py           # Pune demo dataset seeder (is_demo=True)
│   └── tests/                # Automated pytest suite (21 tests)
├── frontend/                 # Next.js 15 App Router web application
│   ├── public/               # Hero video, poster, and RESQNET logo
│   └── src/
│       ├── app/              # Public landing (/), /dashboard, /report, /track, /safety, /responder, /admin
│       ├── components/       # LandingPage, AppShell, ClerkShell, LeafletMap, Badges
│       ├── lib/              # Typed API client & threat-level calculation
│       └── middleware.ts     # Clerk server-side route protection & "/" -> "/dashboard" redirect
├── SETUP_CHECKLIST.md        # Step-by-step environment & launch checklist
└── PROGRESS_REPORT.md        # Living changelog of all implemented features
```

---

## 4. Quick Start

See [SETUP_CHECKLIST.md](SETUP_CHECKLIST.md) for environment variable setup, database migrations (`alembic upgrade head`), seeding Pune demo data (`python -m app.seed`), and starting both servers locally.

```powershell
# Backend (from backend/)
.\.venv\Scripts\uvicorn.exe app.main:app --reload --host 127.0.0.1 --port 8001

# Frontend (from frontend/)
npm run dev
```

> **Important:** RESQNET is an emergency coordination and public safety information platform. It does not replace official emergency dispatch services—always call **112** (or your local emergency number) in immediate danger.
