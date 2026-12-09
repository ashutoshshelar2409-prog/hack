# Technology Stack & Engineering Decisions

> The supplied project brief does not specify a technology stack. This file is the living register of actual decisions. Update it when the team selects or changes a technology. Do not let an AI agent silently turn a suggested option into an approved decision.

## 1. Current confirmed status

| Layer | Confirmed technology | Status / notes |
|---|---|---|
| Frontend framework | Next.js (TypeScript / React) | Confirmed |
| Language | TypeScript (Frontend) / Python (Backend) | Confirmed |
| UI/styling | Tailwind CSS / React components (TBD) | Responsive & accessible forms/dashboards |
| Backend framework | FastAPI (Python) | Confirmed; handles validation, RBAC, domain logic |
| API style | REST (FastAPI JSON API + OpenAPI) | Confirmed |
| Database | Neon (Serverless PostgreSQL) | Confirmed; relational integrity & transactions |
| ORM / query layer | SQLAlchemy 2.0 (async) + Alembic | Confirmed; `0001_phase1_2_core` migration created |
| Authentication | Clerk | Confirmed; verify Clerk JWTs server-side in FastAPI |
| File storage | Supabase Storage | Confirmed; private bucket with signed URLs for optional images |
| Maps | Leaflet + OpenStreetMap tiles | Confirmed; no API key required; list alternative always available |
| Address search / Geocoding | Public Nominatim (OSM) | Confirmed; debounce UI + backend `GeocodeCache` (1 req/sec limit) |
| Heatmaps (Star Feature) | `Leaflet.heat` plugin | Confirmed for Hotspot Detection phase |
| Testing | Pytest (Backend) + Vitest/Playwright (Frontend) | Proposed with confirmed stack |
| Deployment | TBD (e.g., Vercel for Next.js + Render/Railway/Fly for FastAPI) | Choose after local architecture is stable |

## 2. Selection criteria

Select technologies based on these needs, not novelty:

- Rapid implementation by the available team.
- Familiarity and maintainability.
- Reliable form handling and server-side validation.
- Clear authentication and role-based authorization.
- Relational integrity and transaction support for resource allocation.
- Straightforward image upload/storage.
- Accessible responsive UI.
- Low setup and operational complexity for a hackathon/demo.
- Easy local development and reproducible setup.

## 3. Logical stack components

Regardless of vendor/framework, the implementation needs these capabilities:

| Component | Responsibility |
|---|---|
| Web client | Citizen pages, responder dashboard, forms, status indicators, shelter/safety screens |
| Backend/API | Trusted entry point for reads and mutations |
| Authorization | Determines whether a user can perform a protected action |
| Validation | Validates and normalizes input at the server boundary |
| Incident domain module | Creates, reads, prioritizes, and updates incidents |
| Resource domain module | Lists resources and handles allocation/availability |
| Public safety module | Serves shelter and disaster guidance records |
| Database | Stores canonical records and relationships |
| Attachment storage | Stores optional images safely, if upload is enabled |
| Tests | Verify behavior, permissions, and cross-module consistency |

## 4. Environment variable register

Populate this section after selecting the stack. Keep actual secret values in a local ignored environment file or deployment secret manager, never in Git.

| Variable | Purpose | Required? | Example placeholder |
|---|---|---:|---|
| `APP_ENV` | Runtime environment | Yes | `development` |
| `DATABASE_URL` | Pooled Neon connection for FastAPI | Yes | Set by `neon deploy` |
| `DATABASE_URL_UNPOOLED` | Direct Neon connection for Alembic | For Neon migrations | Set by `neon deploy` |
| `NEXT_PUBLIC_API_URL` | FastAPI backend base URL for Next.js | Yes | `http://localhost:8000` |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk frontend publishable key | Yes | `pk_test_...` |
| `CLERK_SECRET_KEY` | Server-only key for the Next.js Clerk middleware | For sign-in | Set through Clerk CLI |
| `ADMIN_ACCESS_KEY` | Separate secret for privileged admin APIs | For admin access | Generate 32 random bytes with Python's `secrets.token_urlsafe(32)` and store in the backend secret environment |
| `CLERK_JWKS_URL` | Clerk JWKS endpoint for FastAPI JWT verification | Yes | `https://<your-clerk-domain>/.well-known/jwks.json` |
| `SUPABASE_URL` | Supabase project URL for Storage | If image upload is enabled | `https://xxx.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase server-side key for private bucket uploads | If image upload is enabled | `<set-locally>` |
| `SUPABASE_STORAGE_BUCKET` | Private bucket name for incident attachments | If image upload is enabled | `incident-attachments` |
| `NOMINATIM_USER_AGENT` | Required User-Agent header for public Nominatim API | If geocoding is enabled | `CrisisSafe/1.0 (contact@example.com)` |

Document every actual variable, whether it is required, and where it is used. Never commit secret values.

## 5. Local development commands

From the linked repository root, run `npm ci` and `neon deploy`. FastAPI reads the resulting root `.env.local` or `.env`. Process environment variables take precedence. SQLAlchemy uses async psycopg 3 for standard PostgreSQL URLs to preserve Neon's TLS and channel-binding settings. Existing explicit asyncpg URLs remain supported.

```bash
# 1. Backend (FastAPI)
cd backend
python -m venv .venv
# Activate venv, then install dependencies:
pip install -r requirements.txt
# Run database migrations (Alembic):
alembic upgrade head
# Start FastAPI dev server:
uvicorn app.main:app --reload --port 8000
# On Windows use a selector loop for psycopg:
# uvicorn app.main:app --loop asyncio:SelectorEventLoop --port 8000
# Run backend tests & lint:
pytest
ruff check .

# 2. Frontend (Next.js)
cd frontend
npm install
npm run dev
# Run frontend lint / typecheck / build:
npm run lint
npm run typecheck
npm run build
```

## 6. Decision log

| Decision | Choice | Reason | Date | Owner |
|---|---|---|---|---|
| Initial architecture | Modular monolith (Next.js + FastAPI) | Clear separation of UI and Python API/domain services while keeping delivery fast | 2026-12-09 | Team |
| Frontend | Next.js | Rapid React/SSR development, strong routing and mobile-first UI support | 2026-12-09 | Team |
| Backend | Python + FastAPI | Fast API development, Pydantic validation, clean async/ML ecosystem compatibility | 2026-12-09 | Team |
| Database | Neon (PostgreSQL) | Serverless PostgreSQL with full relational integrity and atomic transactions | 2026-12-09 | Team |
| Authentication | Clerk | Managed auth with fast setup; FastAPI verifies JWTs and enforces server-side RBAC | 2026-12-09 | Team |
| File storage | Supabase Storage | Straightforward private bucket storage for optional incident images | 2026-12-09 | Team |
| Maps & geocoding | Leaflet + OpenStreetMap + Nominatim + `Leaflet.heat` | No API key/credit card required; supports markers, draggable pins, priority colors, debounced/cached address search (1 req/s limit), and heatmaps; list view always retained | 2026-12-09 | Team |
| Shelter display | List-first; map optional | The brief explicitly accepts map or list | 2026-12-09 | Team |
| Live updates | Refresh/polling acceptable initially | No realtime integration is required by the brief | 2026-12-09 | Team |

## 7. Update protocol

Whenever a technology is selected or changed:

1. Update the confirmed status table.
2. Add a decision-log entry with rationale and date.
3. Update setup commands and environment variables.
4. Update `README.md` architecture and setup sections.
5. Update agent instruction files only if the development rules materially change.
6. Verify that the written stack matches dependency manifests and actual code.
