# RESQNET — Environment & Launch Checklist

> **Security Note:** Never commit `.env` or `.env.local` files to Git. They are already ignored in `.gitignore`.

---

## 1. Environment Files

### A. Backend (`backend/.env`)
- [ ] `DATABASE_URL` — Neon PostgreSQL connection string (`postgresql+psycopg://...` or `postgresql+asyncpg://...`)
- [ ] `CLERK_JWKS_URL` — Clerk JWKS endpoint (`https://<your-clerk-domain>/.well-known/jwks.json`)
- [ ] `CLERK_SECRET_KEY` — Clerk secret key (`sk_test_...`)
- [ ] `ADMIN_ACCESS_KEY` — Secret key required for `/admin` endpoints (`X-Admin-Key`)
- [ ] `SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY` — Required if image uploads are stored in Supabase Storage
- [ ] `SUPABASE_STORAGE_BUCKET` — Defaults to `incident-attachments` (private bucket)
- [ ] `NOMINATIM_USER_AGENT` — Optional (defaults to `RESQNET/1.0`)
- [ ] `EMERGENCY_NUMBER` — Defaults to `112`

### B. Frontend (`frontend/.env.local`)
- [ ] `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` — Clerk publishable key (`pk_test_...`)
- [ ] `CLERK_SECRET_KEY` — Clerk secret key (`sk_test_...`)
- [ ] `NEXT_PUBLIC_API_URL` — FastAPI backend URL (e.g. `http://localhost:8001`)
- [ ] `NEXT_PUBLIC_EMERGENCY_NUMBER` — Defaults to `112`

---

## 2. Database Setup & Demo Seed

Run from `backend/`:
```powershell
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\python.exe -m app.seed
```
- [ ] Verify `/health` returns `{"status": "ok", "database": "connected"}`.
- [ ] Confirm Pune demo resources, shelters, guidance, contacts, and clustered incidents are seeded (`is_demo=True`).

---

## 3. Start Locally

- [ ] **Backend** (from `backend/`):
  ```powershell
  .\.venv\Scripts\uvicorn.exe app.main:app --reload --host 127.0.0.1 --port 8001
  ```
- [ ] **Frontend** (from `frontend/`):
  ```powershell
  npm run dev
  ```
- [ ] Open `http://localhost:3000` and verify:
  - [ ] `/` — public RESQNET introduction page with hero video, About, Features, How It Works, and Clerk Login/Sign Up.
  - [ ] `/dashboard` — authenticated RESQNET home & readiness checklist.
  - [ ] `/report` — submit a test incident and receive an `INC-...` reference.
  - [ ] `/track` — track an incident reference.
  - [ ] `/responder` & `/responder/command-centre` — review queue, set priority/status, assign a demo resource, check Pune `Leaflet.heat` hotspots & AI suggestions.
  - [ ] `/safety` — browse Pune demo shelters, map view, smart recommendations, disaster guidance, and emergency contacts.
  - [ ] `/notifications` & `/admin` — check alerts, analytics summary, and CSV export.
