# CrisisSafe — Project Progress & Change Report

> **Purpose:** Living report of everything added or modified in the CrisisSafe repository, updated whenever changes are implemented.

---

## Summary of Current State
- **Current Phase:** Phase 3 Complete (Incident Operations — Responder Queue, Priority & Status Updates)
- **Confirmed Stack:** Next.js (TypeScript) · FastAPI (Python) · Neon PostgreSQL · Clerk · Supabase Storage · Leaflet + OpenStreetMap + Nominatim + `Leaflet.heat`
- **Documentation:** Complete blueprint and consolidated implementation guide in `crisissafe-feature-specs/crisis-public-safety-project/docs/IMPLEMENTATION.md` and `TECH_STACK.md`.

---

## Change Log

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
