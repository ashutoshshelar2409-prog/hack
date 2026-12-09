# CrisisSafe — Environment & Launch Checklist

> **Security Note:** Never commit `.env` or `.env.local` files to Git. They are already ignored in `.gitignore`.

---

## 1. Current Configuration Status (Audited)

### A. Root [`.env.local`](.env.local)
- [x] `DATABASE_URL` — Set (Neon connection string)
- [x] `DATABASE_URL_UNPOOLED` — Set
- [x] `NEON_BRANCH` / `NEON_BRANCH_ID` / `NEON_FUNCTION_HOST_SUFFIX` — Set
> **Note:** The FastAPI backend reads `backend/.env`, not the root `.env.local`. Copy your Neon `DATABASE_URL` into `backend/.env` with the `postgresql+asyncpg://` driver prefix (see below).

### B. Backend [`backend/.env`](backend/.env)
- [x] `CLERK_JWKS_URL` — Set
- [ ] `DATABASE_URL` — **Missing in `backend/.env`** (copy from root `.env.local` and ensure it starts with `postgresql+asyncpg://` instead of `postgresql://`)
- [ ] `CLERK_SECRET_KEY` — **Missing** (get from Clerk Dashboard → API Keys)
- [ ] `SUPABASE_URL` — **Missing** (required for optional incident image uploads)
- [ ] `SUPABASE_SERVICE_ROLE_KEY` — **Missing** (required for private bucket uploads)
- [ ] `SUPABASE_STORAGE_BUCKET` — Optional (defaults to `incident-attachments`; create this private bucket in Supabase Storage)
- [ ] `NOMINATIM_USER_AGENT` — Optional (defaults to `CrisisSafe/1.0`; set e.g. `CrisisSafe/1.0 (your-email@example.com)`)
- [ ] `EMERGENCY_NUMBER` — Optional (defaults to `112`; verify for your deployment region)
- [ ] `CORS_ORIGINS` — Optional (defaults to `http://localhost:3000`)

### C. Frontend [`frontend/.env.local`](frontend/.env.local)
- [x] `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` — Set
- [x] `CLERK_SECRET_KEY` — Set
- [ ] `NEXT_PUBLIC_API_URL` — Optional (defaults to `http://localhost:8000`)
- [ ] `NEXT_PUBLIC_EMERGENCY_NUMBER` — Optional (defaults to `112`)

---

## 2. Step-by-Step Launch Checklist

### Step 1 — Configure `backend/.env`
- [ ] Add `DATABASE_URL=postgresql+asyncpg://...` (from your Neon connection string; if it uses `sslmode=require`, note `asyncpg` uses `ssl=require` in query params or standard Neon URL).
- [ ] Add `CLERK_SECRET_KEY=sk_test_...` from Clerk.
- [ ] Add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` if you want image uploads stored in Supabase Storage.
- [ ] Create a **private** bucket named `incident-attachments` in Supabase Storage.

### Step 2 — Run Database Migrations & Seed Demo Data
Run from `backend/`:
```powershell
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\python.exe -m app.seed
```
- [ ] Verify `/health` returns `{"status": "ok", "database": "connected"}`.
- [ ] Confirm demo resources, shelters, guidance, and contacts are seeded (`is_demo=True`).

### Step 3 — Assign Responder / Admin Role in Clerk
- [ ] Sign in once via the frontend (`/`) so your Clerk user is synced, OR in **Clerk Dashboard → Users → Public Metadata**, add:
  ```json
  { "role": "ADMIN" }
  ```
  (or `"RESPONDER"`).
- [ ] Refresh your session so the JWT includes `public_metadata.role` (or update the user's `role` via `PATCH /api/v1/admin/users/{user_id}/role`).

### Step 4 — Start Backend & Frontend Locally
- [ ] **Backend** (from `backend/`):
  ```powershell
  .\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
  ```
- [ ] **Frontend** (from `frontend/`):
  ```powershell
  npm run dev
  ```
- [ ] Open `http://localhost:3000` and verify:
  - [ ] `/report` — submit a test incident (with/without image & map pin) and get an `INC-...` reference.
  - [ ] `/track` — track the incident reference.
  - [ ] `/responder` — view queue, set priority/status, assign a demo resource, check Hotspots & AI suggestions.
  - [ ] `/safety` — browse demo shelters, map view, smart recommendations, disaster guidance, and emergency contacts.
  - [ ] `/notifications` & `/admin` — check alerts, analytics summary, and CSV export.
