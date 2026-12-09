# Feature Spec — Notifications & Communication

> **Feature group 6** · Supports Modules 1–3 · Tier: **Extended** (in-app first; email/SMS are optional integrations)
> Note: README §6 lists SMS/government integrations as **out of initial scope** unless explicitly added.

## 1. Purpose

Keep citizens and responders informed about incident progress and critical events, and let authorized staff publish public safety announcements — without overclaiming (never say help is on the way unless an assignment actually records it).

## 2. Scope

| Capability | Tier |
|---|---|
| In-app notifications | Extended (recommended first) |
| Incident submission confirmation | Core-adjacent (on-screen confirmation is required; stored notification optional) |
| Incident status notifications | Extended |
| Resource assignment alerts | Extended (to responders/assignee) |
| Critical incident alerts | Extended (to responders) |
| Emergency broadcast notifications | Extended (restricted) |
| Notification history | Extended |
| Email notifications | Optional integration |
| SMS notifications | Optional integration |
| Public safety announcements | Extended |

## 3. Actors

System (event-driven) · Citizen (recipient, preferences) · Responder (alerts) · Admin / authorized responder (broadcasts, announcements).

## 4. Event → notification map

| Event | Recipient | Channel(s) | Content rule |
|---|---|---|---|
| Incident submitted | Reporter | In-app (+email if opted in) | Reference + tracking info; no promise of arrival |
| Status changed | Reporter | In-app (+email/SMS opt-in) | New status text only |
| Priority set to CRITICAL | On-duty responders | In-app (+optional push/SMS) | Type, location text, reference |
| Resource assigned | Assigned team + incident owner responder | In-app | Incident ref, resource name |
| Assignment status changed | Responders on incident | In-app | New state |
| Broadcast | Defined audience | In-app banner (+SMS/email) | Admin-authored, audited |
| Public announcement | Public | Banner on public pages | Source and time shown |

## 5. Functional requirements

- **NOT-01** Notifications are created by domain events through one notification service; pages never hand-build them.
- **NOT-02** `Notification` records are stored per recipient with read/unread state and history.
- **NOT-03** Channel abstraction: `IN_APP` (required), `EMAIL`, `SMS` (pluggable providers, disabled by default).
- **NOT-04** Email/SMS only to users who **opted in**; SMS text excludes sensitive detail (no description/photo content).
- **NOT-05** Broadcasts require role permission, a confirmation step ("send to N recipients?"), and an audit record.
- **NOT-06** Throttling and de-duplication prevent notification storms (e.g. rapid status flapping).
- **NOT-07** Critical alerts are persistent until acknowledged by a responder.
- **NOT-08** Delivery failure of external channels is logged and never blocks the underlying operation.
- **NOT-09** Public announcements carry `source`, `published_by`, `published_at`, optional `expires_at`.
- **NOT-10** Notification text is templated and translatable; safety wording reviewed by the project owner.
- **NOT-11** Unsubscribe/preference control per channel and per event type (except mandatory safety broadcasts, if policy defines any).

## 6. Data additions

| Entity | Fields |
|---|---|
| `Notification` | `id`, `recipient_id`, `type`, `title`, `body`, `entity_type`, `entity_id`, `channel`, `status`, `read_at`, `created_at` |
| `NotificationPreference` | `user_id`, `event_type`, `channel`, `enabled` |
| `Announcement` | `id`, `title`, `body`, `severity`, `audience`, `published_by`, `published_at`, `expires_at`, `is_demo` |
| `Broadcast` | `id`, `message`, `audience_filter`, `sent_by`, `sent_at`, `recipient_count` |

## 7. API sketch

| Method | Route | Access |
|---|---|---|
| GET | `/api/notifications?unread=` | Authenticated |
| PATCH | `/api/notifications/{id}/read` | Owner |
| GET/PUT | `/api/me/notification-preferences` | Authenticated |
| POST | `/api/admin/broadcasts` | Admin/authorized |
| GET | `/api/announcements` | Public |
| POST/PATCH | `/api/admin/announcements` | Admin/authorized |

## 8. UI requirements

Bell icon with unread count (also announced via text for screen readers); notification list with timestamps; critical alert banner with explicit acknowledge; announcements banner on public pages dismissible but retrievable.

## 9. Edge cases

User has no email/phone → in-app only. Provider outage → queued retry with cap. Broadcast to zero recipients → blocked with message. Duplicate events → idempotent notification key.

## 10. Acceptance criteria

- [ ] Reporter sees status change notifications matching the saved status.
- [ ] Responders see a critical alert for `CRITICAL` incidents and can acknowledge it.
- [ ] History lists past notifications with read state.
- [ ] Broadcast requires authorization, confirmation, and is audit-logged.
- [ ] Email/SMS are off unless configured and opted in; failure does not break incident updates.
- [ ] No notification claims arrival or availability that data does not support.

## 11. Open decisions

- [ ] Whether email/SMS are in scope; provider and cost.
- [ ] Mandatory vs optional broadcast categories.
- [ ] On-duty responder concept (who receives critical alerts).
