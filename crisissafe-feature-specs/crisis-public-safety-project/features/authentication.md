# Feature Spec — Authentication & User Management

> **Feature group 1** · Supports all three mandatory modules · Tier: **Core (access control)** + Extended (profile, reset)
> Read first: [`../README.md`](../README.md) §3 (Users and permissions), [`../Agent.md`](../Agent.md) §6 (Security), [`../docs/DATA_MODEL.md`](../docs/DATA_MODEL.md) (User).

## 1. Purpose

Identify who is using CrisisSafe and enforce what each role may do. The brief requires that only **authorized responders** can set priority/status and assign resources, so role-based access control (RBAC) is the foundation for every other feature.

## 2. Scope

| Capability | Tier | Notes |
|---|---|---|
| User registration | Extended | Citizens self-register. Reporting may also be allowed without an account (see open decisions). |
| Login / Logout | Core | Session or token based; stack TBD in `TECH_STACK.md`. |
| Role-based access control | Core | Roles: `CITIZEN`, `RESPONDER`, `ADMIN`. Enforced **server-side**. |
| Citizen dashboard | Core | My reports, tracking, notifications, safety info. |
| Responder dashboard | Core | Incident queue, resources, assignments. |
| Admin dashboard | Extended | Users, configuration, analytics. |
| User profile management | Extended | Display name, language, notification preferences. |
| Responder account management | Extended | Admin creates/invites/deactivates responders. |
| Password reset | Extended | Token-based, single use, expiring. |

## 3. Actors and permissions

| Action | Public visitor | Citizen | Responder | Admin |
|---|:-:|:-:|:-:|:-:|
| Read shelters & safety guidance | ✔ | ✔ | ✔ | ✔ |
| Submit incident | per policy | ✔ | optional | ✔ |
| View own incidents | – | ✔ | ✔ | ✔ |
| View operational incident queue | – | – | ✔ | ✔ |
| Set priority/status, assign resources | – | – | ✔ | ✔ |
| Create/deactivate responder accounts | – | – | – | ✔ |
| Change roles, system configuration | – | – | – | ✔ |

A hidden button is **not** authorization. Every privileged endpoint verifies role/permission on the server.

## 4. User flows

**Registration (citizen):** open Register → enter name, email (or phone, per decision), password → server validates, creates `CITIZEN` user → sign-in → citizen dashboard.

**Login:** enter credentials → server verifies → session/token issued → redirect by role (citizen / responder / admin dashboard). Failed logins show a generic error (no hint whether the account exists).

**Logout:** invalidate the session/token server-side; clear client state; return to public home.

**Responder onboarding:** Admin creates or invites a responder (name, email, agency/unit) → responder sets password via a one-time link → account is `RESPONDER` and active. Responders **cannot** self-register into the role.

**Password reset:** request reset with email → always show "if an account exists, we sent instructions" → one-time token (hashed in DB, short expiry) → set new password → all existing sessions revoked.

## 5. Functional requirements

- **AUTH-01** Registration validates email format, password policy, and uniqueness; default role is `CITIZEN`.
- **AUTH-02** Passwords are stored only as salted, slow hashes (algorithm per stack); never logged.
- **AUTH-03** Login is rate limited per account and per IP; repeated failures trigger a temporary lockout or back-off.
- **AUTH-04** Role checks run in a shared authorization layer/policy used by every protected route.
- **AUTH-05** Dashboards are role-specific; a citizen opening a responder route receives `403`.
- **AUTH-06** Profile edit allows display name, preferred language, notification preferences; email change requires re-verification.
- **AUTH-07** Admin can create, deactivate, and reactivate responder accounts; deactivation immediately invalidates sessions.
- **AUTH-08** Role changes and account activation changes write an `AuditEvent` (actor, target, action, time).
- **AUTH-09** Password reset tokens are random, single use, hashed at rest, and expire (proposed: 30 minutes).
- **AUTH-10** Session expiry requires re-authentication; a pending responder update after expiry must **not** be silently applied.

## 6. Data additions (proposal — extends `User`)

| Field / entity | Purpose |
|---|---|
| `User.role` | `CITIZEN` / `RESPONDER` / `ADMIN` (controlled enum) |
| `User.is_active` | Soft deactivation |
| `User.preferred_language`, `User.notification_prefs` | Profile settings |
| `ResponderProfile` (`user_id`, `agency`, `unit`, `verified_by`, `verified_at`) | Responder account management |
| `PasswordResetToken` (`user_id`, `token_hash`, `expires_at`, `used_at`) | Reset flow |
| `AuditEvent` | Existing entity; records privileged account changes |

Store only personal fields the app needs.

## 7. API sketch (adapt to chosen backend)

| Method | Route | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Create citizen account |
| POST | `/api/auth/login` | Public | Sign in |
| POST | `/api/auth/logout` | Authenticated | Sign out |
| POST | `/api/auth/password-reset/request` | Public | Start reset |
| POST | `/api/auth/password-reset/confirm` | Public (token) | Finish reset |
| GET/PATCH | `/api/me` | Authenticated | View/update profile |
| POST | `/api/admin/responders` | Admin | Create/invite responder |
| PATCH | `/api/admin/users/{id}` | Admin | Activate/deactivate, change role |

## 8. UI requirements

- Plain-language forms, visible labels, specific errors, keyboard accessible, mobile first.
- Password field has show/hide control and shows the policy before submission.
- Dashboards show role and a clear logout control; session-expired state offers a safe re-login.
- Always keep the **emergency contact shortcut** visible, even on login pages (see `additional-features.md`).

## 9. Security and privacy

- HTTPS only; secrets in environment variables; no tokens or passwords in logs.
- Generic errors for login/reset to prevent account enumeration.
- Cookies (if used): `HttpOnly`, `Secure`, appropriate `SameSite`; CSRF protection for cookie sessions.
- Responder privileges are never inferable from client-editable fields.

## 10. Edge cases

- Deactivated responder with an open session → next request rejected.
- Last remaining admin cannot be deactivated or demoted.
- Duplicate email registration → generic message; do not reveal existing accounts.
- Reset token reuse or expiry → clear "link invalid or expired" with a way to restart.

## 11. Acceptance criteria

- [ ] A citizen can register, log in, and log out.
- [ ] Citizen requests to responder-only endpoints return `403` (tested via direct API calls, not just UI).
- [ ] Responder accounts can only be created by an admin.
- [ ] Deactivating a responder blocks further privileged actions immediately.
- [ ] Password reset works once and only once; expired tokens are rejected.
- [ ] Role changes appear in the audit log.
- [ ] Each role lands on the correct dashboard.

## 12. Tests

Unit: password policy, token expiry, role policy matrix. Integration: each protected route × each role. E2E: register → login → report; admin creates responder → responder logs in → updates status.

## 13. Open decisions

- [ ] Auth provider / session strategy (stack-dependent).
- [ ] Are anonymous incident reports allowed? If yes, how does the reporter track progress (reference + secret token)?
- [ ] Email vs phone as the login identifier.
- [ ] Multi-factor authentication for responders/admins (recommended before real deployment).
- [ ] Exact permissions for an "Administrator" versus "Responder".
