# Feature Spec — Additional Features

> **Feature group 9** · Cross-cutting · Tier: **Extended**
> Read first: [`../README.md`](../README.md) §9 (Non-functional requirements), [`../Agent.md`](../Agent.md) §9.

## 1. Purpose

Features that make CrisisSafe usable under stress, poor connectivity, and diverse user needs.

## 2. Scope

| Capability | Summary |
|---|---|
| Real-time incident activity feed | Recent events stream for responders |
| Emergency call shortcut (112) | One-tap call button |
| Offline incident report drafts | Save a draft when offline |
| Mobile responsive interface | Mobile-first layouts |
| Multilingual interface | Translated UI and safety content |
| Accessibility support | WCAG-aligned |
| Low-bandwidth mode | Text-first, lighter assets |
| Incident export | CSV/JSON for authorized users |
| Analytics export | CSV for reports |

## 3. Feature details

### 3.1 Real-time incident activity feed
- Shows latest events: new incident, status/priority change, assignment, resolution.
- Initial implementation: **polling/refresh** (e.g. every N seconds); WebSocket/SSE optional later.
- Responder-only (full detail). A public variant, if any, shows only privacy-safe, delayed/aggregated entries.
- Entries come from `IncidentEvent`; the feed is a view, not a second copy of data.
- Requirements: **ACT-01** order by time; **ACT-02** pause/resume; **ACT-03** "new items" indicator; **ACT-04** no PII in public variant.

### 3.2 Emergency call 112 shortcut
- Persistent button/link `tel:` on public pages, report form, and tracking views.
- The number is **configurable** (`SystemConfig.emergency_number`, default `112`) and verified by the project owner for the deployment region.
- Label with text ("Call emergency number 112"), not just an icon; large touch target.
- Never implies the app dispatches help; the report form and confirmation repeat: "For immediate danger, call your local emergency number."
- Desktop: show the number as copyable text.

### 3.3 Offline incident report drafts
- If the network is unavailable (or submission fails), save the draft **on the device** (type, description, location text/coords, image reference if feasible).
- Clearly label status: **"Draft — NOT submitted"**; never show a success state until the server confirms.
- On reconnect: prompt "Submit now?" (explicit user action) using an **idempotency key** to avoid duplicates; optionally auto-retry only if the user opted in.
- Drafts expire/are deletable; warn on shared devices; no sensitive data kept longer than needed.
- Requirements: **OFF-01** draft autosave; **OFF-02** list/delete drafts; **OFF-03** idempotent submit; **OFF-04** image size limits apply on resubmit.
- Always show the 112 shortcut offline (works without internet on phones).

### 3.4 Mobile responsive interface
Mobile-first layouts, large touch targets (≥ 44 px), single-column forms, sticky primary actions, tested at small widths and with text zoom.

### 3.5 Multilingual interface
- All UI strings externalized (i18n keys); language switcher persists in profile/local setting.
- Languages: chosen by project owner (e.g. English plus regional languages).
- **Safety guidance and emergency text must be reviewed by a human** before publication in each language; machine translation may be used only as a labelled draft/aid.
- Right-to-left support if an RTL language is added; fallback to default language per missing key.

### 3.6 Accessibility support
Target WCAG 2.1 AA: semantic HTML, labelled form fields, keyboard operation, visible focus, contrast, status never by color alone, `aria-live` for status changes, alt text, reduced-motion respect, accessible map alternative (list).

### 3.7 Low-bandwidth mode
- Toggle (and auto-suggest on slow connection): no map tiles, no auto-loading images, compressed uploads (client-side resize), minimal JS-heavy widgets, text-only dashboards.
- Core flows (report, track, shelters, guidance, contacts) must remain fully usable.

### 3.8 Incident export & analytics export
- Responder/Admin only; formats CSV (and JSON for incidents).
- Respect filters; include `exported_by`, time, and filter description in the file header or metadata.
- **Redact** reporter contact details and attachment keys by default; including personal fields requires admin permission and is audited.
- Large exports: asynchronous job with download link; row cap or pagination.
- Guard against spreadsheet formula injection (prefix cells starting with `=`, `+`, `-`, `@`).

## 4. Data additions

`SystemConfig` keys (`emergency_number`, `feed_poll_seconds`, `low_bandwidth_default`) · `UserPreference` (`language`, `low_bandwidth`) · `ExportJob` (`type`, `filters`, `requested_by`, `status`, `file_key`, `created_at`) · client-side `Draft` store (device-only, not a server table).

## 5. Acceptance criteria

- [ ] Activity feed updates (via polling) when an incident or status changes.
- [ ] 112 shortcut is visible on report, tracking, and safety pages and dials on mobile.
- [ ] Offline draft is saved, shown as not submitted, and submits once on explicit confirmation.
- [ ] UI works at small viewport widths and with keyboard only.
- [ ] Language switch changes UI strings; safety content shows reviewed translations or a clear fallback.
- [ ] Low-bandwidth mode loads core flows without map tiles.
- [ ] Exports respect role, filters, and redaction defaults and are audit-logged.

## 6. Open decisions

- [ ] Language list and who reviews translations.
- [ ] Polling interval vs real-time transport.
- [ ] Draft storage approach and whether images are stored offline.
