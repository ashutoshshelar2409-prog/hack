# CrisisSafe Track 01 — Hackathon MVP

## Goal
Deliver a coherent responsive web prototype covering the three required capabilities: incident reporting/tracking, responder resource coordination, and shelter/public-safety information.

## Existing working foundation
- Next.js 15 + React 19 + TypeScript frontend.
- FastAPI backend with SQLAlchemy async persistence.
- PostgreSQL via configured DATABASE_URL and Alembic migrations.
- Clerk JWT authentication for responder-only operations.
- Citizen incident submission and privacy-safe public tracking.
- Responder incident queue and incident priority/status updates.

## MVP additions
- `/safety`: shelter directory and general disaster-preparedness guidance. All shelter records are clearly marked fictional sample data; capacities are not real-time.
- `/responder/resources`: interactive resource allocation walkthrough using fictional in-browser data. It is explicitly a UI prototype and does not dispatch or persist real resources.

## Run locally
1. Copy `backend/.env.example` to `backend/.env` and configure the database and Clerk settings.
2. Install backend dependencies: `cd backend && python -m venv .venv && pip install -r requirements.txt`.
3. Run migrations: `alembic upgrade head`.
4. Start API: `uvicorn app.main:app --reload --port 8000`.
5. In another terminal, copy `frontend/.env.example` to `frontend/.env.local`, configure the public API URL and Clerk publishable key.
6. Install and run frontend: `cd frontend && npm ci && npm run dev`.
7. Open `http://localhost:3000`.

## Hackathon demo path
1. Submit an incident at `/report`.
2. Track it using the returned reference at `/track`.
3. Sign in as an authorized responder and review it at `/responder`.
4. Show the resource-allocation prototype at `/responder/resources`.
5. Show shelter sample cards and safety guidance at `/safety`.

## Important limitations
- Resource assignment UI is currently client-side demonstration state only; it is not backed by a database or responder API.
- Shelter records are fictional static demo data; no official shelter integration or live occupancy exists.
- Do not claim a sample resource has been dispatched or that a shelter has verified vacancies.
- Confirm local emergency contact numbers and official safety guidance before any public deployment.
