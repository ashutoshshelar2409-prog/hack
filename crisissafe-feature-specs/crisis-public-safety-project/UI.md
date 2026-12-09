# CrisisSafe — UI Specification

> Source: SESA Webthon technical requirements, problem **01 | Crisis Management & Public Safety**.
> Companion docs: [`../README.md`](../README.md), [`../Agent.md`](../Agent.md), [`PROJECT_FLOWS.md`](PROJECT_FLOWS.md), [`DATA_MODEL.md`](DATA_MODEL.md), [`../features/`](../features/README.md).
> Status: **proposal** — nothing here claims a screen is implemented. Where this file conflicts with `Agent.md` safety rules, `Agent.md` wins.

## 1. Brief → UI traceability

| Brief item | Where in this document |
|---|---|
| **P1** Emergency reporting & incident tracking: submit type/description/location; review, prioritize, update | §6.2, §6.3, §6.6, §6.7 |
| **P1** Resource & team allocation: display resources, assign, update availability | §6.8, §6.9 |
| **P1** Evacuation & public safety: shelters, facilities, contacts, safety instructions | §6.4, §6.5 |
| **P1 UI** Incident priority & status indicators | §4.1, §4.2 |
| **P1 UI** Resource availability | §4.3, §6.8 |
| **P1 UI** Incident filters | §6.6 |
| **P1 UI** Shelter cards or lists | §6.4 |
| **P1 UI** Citizen and responder views | §3, §5 |
| **P2** Resource shortage & emergency reallocation | §7 |
| **P2 Doomsday UI** S.H.I.E.L.D. Emergency Command Centre | §8 |
| **Minimum demonstration** | §9 |
| Evaluates: prioritization, limited resources, consequences of decisions | §7.5, §8.4, §10 |

The brief states that **sample data and simulated actions are enough; no external service or advanced integration is required.** The UI must therefore work fully against seeded data and an in-app (or simple backend) simulation, and must label that data as sample data.

## 2. Design principles

1. **Clarity under stress.** One primary action per screen; plain language; large touch targets (≥ 44 px).
2. **Status is never color alone.** Priority, status, availability, and threat level always show **text + icon + color** (and optionally a pattern).
3. **Consequences before commitment.** Any action that changes allocation (assign, reallocate) shows what will change *before* confirmation and the result *after* (§7.5).
4. **One source of truth.** Every view reads the same shared state. Assigning a resource updates the incident panel, the resource list, the incident list, and the command centre without manual refresh logic per page.
5. **Responder speed.** Dense, scannable tables; keyboard-friendly; filters persist; critical items sort to the top.
6. **Citizen simplicity.** Report in under a minute; no jargon; always-visible emergency call shortcut.
7. **Honest data.** Sample data is badged; no invented emergency numbers; "Not available" instead of guesses; never imply a resource is "on its way" unless an assignment says so.
8. **Map optional, list always.** Everything reachable without a map.
9. **Accessible and responsive** (§11).

## 3. Roles and views

| View | Audience | Purpose | Auth |
|---|---|---|---|
| **Public / Citizen view** | Visitors, citizens | Report, track, find shelters, read safety info | Public + citizen login for "my reports" |
| **Responder view** | Responders | Incident queue, details, resources, assignment, reallocation | Responder |
| **Command Centre (S.H.I.E.L.D.)** | Responders / Admin (and big-screen display) | Global threat level, critical incidents, resource posture, shortage warnings | Responder/Admin |
| **Admin view** (optional) | Admin | Users, config, analytics | Admin |

A citizen opening a responder route sees a clear "Not authorized" page, not a broken screen. In the hackathon demo a **role switcher** (clearly marked "Demo mode") may let judges move between Citizen and Responder quickly.

## 4. Indicator system (design tokens)

Colors below are *suggestions*; verify contrast (text ≥ 4.5:1, UI components ≥ 3:1) on both light backgrounds and the dark command-centre theme.

### 4.1 Incident priority

| Priority | Label | Icon | Suggested color | Sort weight |
|---|---|---|---|---|
| CRITICAL | `CRITICAL` | ⛔ / filled octagon-alert | Red | 4 |
| HIGH | `HIGH` | ▲ triangle-alert | Orange | 3 |
| MEDIUM | `MEDIUM` | ◆ diamond | Amber | 2 |
| LOW | `LOW` | ● circle | Blue/Teal | 1 |

Rendered as a badge: `[icon] CRITICAL`. Different **shape per level**, not just color.

### 4.2 Incident status

`SUBMITTED` · `UNDER_REVIEW` · `ACKNOWLEDGED` · `IN_PROGRESS` · `RESOLVED` · `CLOSED` — neutral-toned chips with a distinct icon each, plus a small progress stepper on the detail page. Status and priority use **visually different components** (priority = bold badge with shape; status = outlined chip) so they are never confused.

### 4.3 Resource availability and assignment

| State | Label | Icon | Notes |
|---|---|---|---|
| `AVAILABLE` | Available | ✓ | Green |
| `ASSIGNED` | Assigned to INC-… | ➜ | Blue; shows incident link |
| `UNAVAILABLE` | Unavailable | ⊘ | Grey |
| `MAINTENANCE` | Maintenance | 🔧 | Hatched/grey |

Assignment sub-status chip (where relevant): `ASSIGNED`, `EN_ROUTE`, `ON_SCENE`, `COMPLETED`, `CANCELLED`.

Resource type icons: ambulance, fire truck, rescue team (+ text label).

### 4.4 Threat level (Command Centre)

| Level | Label | Icon | Pattern/color |
|---|---|---|---|
| Normal | `NORMAL` | shield-check | Green |
| Elevated | `ELEVATED` | shield-alert | Amber |
| Critical | `CRITICAL` | shield-x / flashing-free alarm | Red |

No flashing faster than 3 times per second (prefer none); use a subtle pulse only if `prefers-reduced-motion` is not set.

### 4.5 Banners and warnings

| Type | Use |
|---|---|
| **Sample data banner** | Persistent, subtle: "Sample data — demonstration only" |
| **Shortage warning** | Amber/red banner: "No available ambulance — 1 critical incident waiting" |
| **Left-without-resource warning** | Red inline alert on the affected incident (§7.4) |
| **Conflict notice** | "This resource was just assigned elsewhere" with refreshed state |
| **Offline/error** | "Not saved — try again" (never a fake success) |

## 5. Navigation / sitemap

```
Public
├─ Home (Report CTA, 112 call, shelters, safety info)
├─ Report an emergency            /report
├─ Track a report                 /track/:ref      (also "My reports" when logged in)
├─ Shelters                       /shelters, /shelters/:id
├─ Safety information             /safety (guidance, evacuation, contacts)
└─ Login / Register

Responder (role-protected)
├─ Dashboard / Incident queue     /responder/incidents
├─ Incident detail                /responder/incidents/:id
├─ Resources                      /responder/resources
├─ Command Centre (S.H.I.E.L.D.)  /responder/command-centre
└─ (optional) Map                 /responder/map

Admin (optional)
└─ Users, configuration, analytics
```

Header (all pages): logo, primary nav, language switch (optional), **Call emergency number** link (configurable), login/logout. Responder nav shows a small **threat-level chip** linking to the Command Centre.

## 6. Screen specifications

### 6.1 Home (public)
- Hero: **Report an emergency** (primary), **Find a shelter**, **Safety instructions**, **Track a report**.
- Persistent banner: "In immediate danger? Call your local emergency number" with tap-to-call.
- Optional active public announcement strip.
- States: loading skeleton, no announcements (hidden).

### 6.2 Report an emergency (citizen)
**Fields:** incident type (cards/segmented control), description (textarea with remaining-characters), location (see below), optional image.
**Location block:** "Use my location" · address/landmark text input · optional map with draggable pin · always a plain text location field.
**Flow:** form → review summary → submit → confirmation with **reference** and "Track this report".
**States:** validation errors per field (specific, near field, announced to screen readers); submitting (button disabled, spinner, no double submit); success only after server/store confirms; failure keeps entered data.
**Rules:** Required: type, description, location. Image optional with type/size feedback. Never show success before persistence. Repeat 112 reminder on the confirmation.
```
┌ Report an emergency ─────────────────────┐
│ ☎ In danger now? Call 112 (sample no.)   │
│ What happened? [Accident][Fire][Flood]… │
│ Describe what you see  [..............] │
│ Where?  [ Use my location ]              │
│         [ Address or landmark_________ ] │
│         [ map w/ draggable pin (opt.) ]  │
│ Photo (optional) [ Choose file ]         │
│                      [ Review & submit ] │
└──────────────────────────────────────────┘
```

### 6.3 Track a report / My reports (citizen)
- List of own reports: reference, type, **status chip**, last update, location text.
- Detail: status stepper, public timeline (submitted, reviewed, acknowledged, in progress, resolved), safe public instructions.
- Shows **status** only; internal notes, other reporters, and exact resource details are hidden. Does not say help is coming unless the status truthfully indicates acknowledgement.
- Empty state: "No reports yet" with Report button. Not-found state for bad reference.

### 6.4 Shelters (cards or list)
- **Cards** (default mobile) or **table list** (toggle); optional map.
- Card: name, address, **stated capacity** ("Capacity: N (stated)"), facilities as labelled chips (medical, food, water, power, wheelchair, pets…), contact (tap-to-call), status text (Open/Closed/Unknown), distance if location shared ("approx.").
- Filters: facility, status, disaster type, (optional) distance sort.
- Detail page: full info, copy address, directions link (optional), last-updated.
- States: loading, empty ("No shelters match—clear filters"), error.
- Never display free space/occupancy unless verified and timestamped. Sample shelters show a "Sample data" tag.

### 6.5 Safety information
- Tabs/accordion: **Evacuation instructions**, **Disaster guidance** (filter by flood/fire/earthquake/accident…), **Emergency contacts**.
- Numbered short steps; printable; contacts with tap-to-call and copy.
- "No guidance entered yet" empty state plus general emergency contact.

### 6.6 Responder dashboard — incident queue
**Layout:** summary strip (counts by priority; unassigned count) → filter bar → incident table/list.
**Columns:** priority badge · reference · type · location text · status chip · reported time/age · assigned resources (icons+count) · flag icons (e.g. "no resource").
**Filters (brief: "incident filters"):** status, priority, type, assigned/unassigned, text search, date range; chips show active filters; "Clear all"; filters sync to the URL.
**Sorting:** default priority desc then age desc; sortable columns.
**Actions:** row click → detail; quick priority/status change (menu) with confirmation for downgrade of CRITICAL.
**States:** loading skeleton, empty, error with retry; live update indicator ("updated 3 s ago").
```
┌ Incidents ───────────── Threat: ELEVATED ┐
│ CRIT 2 │ HIGH 3 │ MED 5 │ LOW 4 │ Unassigned 2 │
│ [Status▾][Priority▾][Type▾][Assigned▾][Search…]  │
│ ⛔CRITICAL INC-A12 Fire  Sector 4   IN_PROGRESS 🚒1 │
│ ▲HIGH     INC-B07 Accident Rd 9     ACKNOWLEDGED ⚠ none │
└───────────────────────────────────────────────────┘
```

### 6.7 Incident detail (responder)
Sections: header (reference, type, **priority control**, **status control**), description + image, location (text, optional mini-map), reporter info (responder-only), **Assigned resources** panel, timeline/audit, notes.
- Priority and status selectors only allow valid values/transitions; show who last changed what.
- **Assigned resources** panel lists each assigned resource with its assignment status and actions: update status, release, **Reallocate…** (Phase 2), **Assign resource** button.
- Warning banner when the incident has **no assigned resource** and priority ≥ HIGH.

### 6.8 Resources view (responder)
- Table/cards by type (ambulance, fire truck, rescue team): name/call sign, type icon, **availability chip**, current assignment ("→ INC-A12 · ON_SCENE"), base location, last updated.
- Filters: type, availability, assigned/unassigned; summary counts per type ("Ambulances: 2/5 available").
- Quick actions: set availability (Available/Unavailable/Maintenance), open assigned incident.
- Shortage badge on a type with zero available.

### 6.9 Assign resource (dialog from incident detail)
1. Lists **eligible** (available) resources, filterable by type; shows type, name, base location, (optional) approximate distance.
2. Select → **Confirm assignment** (summary: resource ↔ incident).
3. On confirm: single atomic update → incident panel, resource list, and command centre update.
4. If a resource became unavailable meanwhile → conflict message, refreshed list, no partial state.
5. If **no eligible resource** → empty state: "No available [type]" and, for responders, a prominent **Reallocate from another incident** path (§7).

## 7. Phase 2 — Resource shortage & emergency reallocation

> *"A critical incident arrives when all relevant resources are already assigned."*

### 7.1 Trigger and detection
- When a CRITICAL (or HIGH, configurable) incident has **no available relevant resource** → mark it `shortage = true`.
- Show a **shortage banner** on the incident, in the queue (⚠ "No resource available"), on the Resources view for that type, and in the Command Centre.

### 7.2 Show unavailable resources and their assignments (brief requirement)
The shortage panel lists every *relevant* resource that is unavailable and **its current assignment**:

| Resource | Type | State | Currently assigned to | Incident priority | Incident status |
|---|---|---|---|---|---|
| Ambulance A-01 | Ambulance | Assigned | INC-B07 | MEDIUM | IN_PROGRESS |
| Ambulance A-02 | Ambulance | Assigned | INC-C03 | LOW | ON_SCENE |
| Ambulance A-03 | Ambulance | Maintenance | — | — | — |

Reallocation candidates are those assigned to a **strictly lower-priority** incident. Resources in maintenance/unavailable cannot be reallocated. Higher/equal-priority assignments are shown but **disabled** with the reason ("Incident has equal/higher priority").

### 7.3 Reallocate workflow (simulated)
1. Responder opens the critical incident → **Reallocate resource** (or the CTA from the empty assign dialog).
2. Candidate list (7.2) with a **recommended** option (lowest-priority, least-critical stage) and the **impact preview**.
3. Responder selects a candidate → **Impact dialog** (7.5).
4. Confirm → one atomic operation moves the resource: closes/cancels the old assignment on the source incident, creates the new assignment on the critical incident, writes an audit entry on **both** incidents (actor, time, reason).
5. **Both incidents update immediately**; resource list and Command Centre update.

### 7.4 Warn when an incident is left without a resource (brief requirement)
- In the impact dialog: if the source incident would have **zero remaining resources**, show a prominent warning: "**INC-B07 will have no assigned resource.**" with its priority and status; require an explicit confirmation checkbox/button label such as **"Reallocate and leave INC-B07 uncovered"**.
- After confirmation: the source incident shows an inline red/amber **"No resource assigned"** alert, a flag in the queue, and appears in the Command Centre "Incidents without resources" list.
- If the source still has other resources, show an informational note ("INC-B07 keeps 1 resource").
- Optionally prompt: "Try to find another resource for INC-B07?" linking to its assign dialog.

### 7.5 Impact dialog (consequences of decisions)
```
┌ Reallocate Ambulance A-01 ─────────────────────────┐
│ FROM  INC-B07  MEDIUM · IN_PROGRESS                 │
│       after move: ⚠ NO RESOURCE ASSIGNED            │
│ TO    INC-A12  ⛔ CRITICAL · ACKNOWLEDGED            │
│       after move: 1 ambulance assigned              │
│ Reason (optional) [ critical life threat ]          │
│ [ Cancel ]   [ Reallocate and leave INC-B07 uncovered ] │
└─────────────────────────────────────────────────────┘
```
Shows before/after for **both** incidents, the priority gap, and any new shortage the move creates elsewhere (e.g. "Ambulances available: 0 → 0").

### 7.6 Rules (must hold in the UI and the underlying simulation)
- A resource is **never** assigned to two incidents at once; the UI never shows an in-between state.
- Reallocation only from lower-priority incidents (configurable override requires explicit confirm — optional).
- Priority, incident status, assignment status, and resource availability remain **separate** fields.
- Failure → both incidents remain unchanged and an error appears.
- Undo is optional; if offered, it creates a new audited reallocation rather than editing history.

## 8. Phase 2 — S.H.I.E.L.D. Emergency Command Centre

> Display: **global threat level**, **active critical incidents**, **available/deployed resources**, **shortage warnings**; threat level updates by **simple predefined conditions**.

### 8.1 Layout
```
┌ S.H.I.E.L.D. EMERGENCY COMMAND CENTRE ─────────────── 14:32:07 ┐
│ ┌ THREAT LEVEL ─┐ ┌ ACTIVE CRITICAL INCIDENTS ───────────────┐ │
│ │  ⛨ ELEVATED   │ │ ⛔ INC-A12 Fire · Sector 4  ACKNOWLEDGED  │ │
│ │ why: 1 critical│ │    resources: 🚒 1  ⚠ no ambulance        │ │
│ │ unassigned     │ │ ⛔ INC-D02 Flood · Zone 2   IN_PROGRESS   │ │
│ └───────────────┘ └───────────────────────────────────────────┘ │
│ ┌ RESOURCES ────────────────────────┐ ┌ SHORTAGE WARNINGS ────┐ │
│ │ Ambulance   2 avail / 3 deployed   │ │ ⚠ No ambulances avail │ │
│ │ Fire truck  1 avail / 2 deployed   │ │ ⚠ INC-B07 no resource │ │
│ │ Rescue team 0 avail / 2 deployed   │ │ ⚠ 1 critical waiting  │ │
│ └────────────────────────────────────┘ └───────────────────────┘ │
│ Last updated 2 s ago · SAMPLE DATA                               │
└──────────────────────────────────────────────────────────────────┘
```
Dark, high-contrast theme suited to wall displays; large type (≥ 24 px key numbers); readable at a distance; a "Back to dashboard" link.

### 8.2 Panels
1. **Global threat level** — big label + icon + color; "Why this level" list showing which conditions fired (transparency).
2. **Active critical incidents** — list of non-resolved `CRITICAL` incidents: reference, type, location text, status, resources assigned (icons), per-incident shortage flag; click → incident detail.
3. **Resources** — per type: available count, deployed (assigned) count, total, unavailable/maintenance; availability bar with numbers.
4. **Shortage warnings** — types with zero available while demand exists; critical incidents lacking resources; incidents left without a resource after reallocation; sorted by severity; each links to the relevant incident or resource view.

### 8.3 Threat-level rules (simple, predefined, visible)
Proposed defaults (thresholds configurable constants, shown in an info popover):

| Level | Condition (evaluate top-down; first match wins) |
|---|---|
| **CRITICAL** | ≥ 3 active CRITICAL incidents **or** ≥ 1 active CRITICAL incident with **no available relevant resource** (shortage) |
| **ELEVATED** | ≥ 1 active CRITICAL incident **or** ≥ 3 active HIGH incidents **or** overall available resources ≤ 25% |
| **NORMAL** | Otherwise |

Rules: evaluated on every relevant state change (new incident, priority change, assignment, release, reallocation, availability change); the level only reads current state; no hidden or random logic. Optional anti-flicker: de-escalate only after the condition has been false for N seconds, but the demo may skip this. **Team must confirm the final rules with the organizers' wording** ("simple predefined conditions").

### 8.4 Behavior
- Updates **without a manual refresh** (shared store/event updates or short polling, e.g. 2–5 s).
- A change in threat level shows a small non-intrusive transition and logs an event ("Threat level ELEVATED → CRITICAL: INC-A12 has no ambulance").
- Shortage warnings appear and disappear **in the same moment** a reallocation or release changes the facts.
- Fully usable with keyboard; level changes are announced via `aria-live="polite"` (assertive only for CRITICAL escalation).
- Reduced-motion users get no animation.

## 9. Minimum demonstration (acceptance for Phase 2)

> *Demonstrate one resource moving between two incidents without double assignment, and the command centre updating its shortage warning.*

**Seed data (sample, badged):**
- Resources: Ambulance A-01…A-03, Fire Truck F-01…F-02, Rescue Team R-01…R-02.
- Incidents: `INC-B07` Road accident (MEDIUM) with A-01 assigned; `INC-C03` Minor fire (LOW) with F-01; `INC-A12` (arrives live) Multi-casualty accident (CRITICAL) with **all ambulances already assigned/unavailable**.

**Script:**
1. Open Command Centre → threat `NORMAL/ELEVATED` per seed; no shortage.
2. Simulate **"New critical incident"** (button in demo tools) → `INC-A12` appears; Command Centre shows **shortage warning** "No ambulance available" and threat rises per §8.3.
3. Open `INC-A12` → Assign dialog shows no eligible ambulance → **Reallocate resource**.
4. Candidate list shows A-01 on `INC-B07` (MEDIUM) as lower priority; higher/equal priority disabled.
5. Impact dialog shows `INC-B07` will have no resource; confirm.
6. Result: A-01 now on `INC-A12`; `INC-B07` shows "No resource assigned" warning; resource list shows A-01 assigned to `INC-A12` **only**; attempting to assign A-01 again is rejected.
7. Command Centre: shortage warning for `INC-A12` clears; new warning "INC-B07 has no resource" appears; threat level recalculates; audit shows the move on both incidents.

**Demo tools** (clearly labelled "Simulation controls", hidden outside demo mode): *Create critical incident*, *Reset sample data*, *Mark resource unavailable/available*.

## 10. What judges can see (maps to "what it evaluates")

| Evaluated | UI evidence |
|---|---|
| **Prioritization** | Priority badges, sort order, "lower-priority" candidate rule, threat conditions |
| **Limited resources** | Per-type available/deployed counts, shortage banners, disabled candidates |
| **Consequences of decisions** | Impact dialog before/after, left-without-resource warning, audit entries, Command Centre re-evaluation |

## 11. Responsive, accessibility, performance

- **Breakpoints (suggested):** ≤ 480 px single column; 481–1024 px two-column; ≥ 1025 px dashboard grid; Command Centre optimized for ≥ 1280 px and also stacks on small screens.
- **Accessibility:** WCAG 2.1 AA target; semantic landmarks, labelled fields, visible focus, keyboard operation for dialogs (focus trap, Esc to close), `aria-live` for updates, table headers, accessible names for icons, contrast ≥ 4.5:1, no color-only meaning, reduced-motion respect, text alternatives for charts/bars.
- **Dialogs:** destructive/consequential confirmations have clear primary/secondary actions and describe the outcome in the button label.
- **Performance:** list virtualization/pagination for large queues; optimistic UI only where the server/store can still reject (revert on failure).
- **Low bandwidth:** core citizen flows work without map tiles/images.

## 12. Component inventory

`AppHeader` · `EmergencyCallLink` · `SampleDataBanner` · `PriorityBadge` · `StatusChip` · `AvailabilityChip` · `ResourceTypeIcon` · `ThreatLevelBadge` · `IncidentCard/Row` · `IncidentFilters` · `IncidentTimeline` · `ResourceCard/Row` · `AssignResourceDialog` · `ReallocateDialog` (with `ImpactPreview`) · `ShortageBanner` · `ShelterCard` · `FacilityChips` · `ContactList` · `GuidanceAccordion` · `LocationPicker` (text + GPS + optional pin) · `ConfirmDialog` · `EmptyState` · `ErrorState` · `Skeleton` · `Toast/LiveRegion` · `CommandCentrePanel` · `StatTile`.

## 13. State and data notes for implementers

- Use a **single client store or API-backed state** so priority/status/assignment changes propagate to every view (queue, detail, resources, command centre). Derived values (shortage, threat level, counts) are **computed from state**, not stored separately by hand.
- Reallocation is one transaction/action: update source assignment, create target assignment, set resource, append audit events, recompute derived state. No intermediate state may render.
- Required fields for the UI from `DATA_MODEL.md`: incident (type, description, location text, priority, status, timestamps, reference), resource (type, name, availability), assignment (incident, resource, status, assigned_at), shelter (name, address, capacity, facilities, contact), safety guidance, emergency contact, audit event.
- Phase-2 derived fields: `incident.has_resource`, `incident.shortage`, `type.available_count`, `threat_level`, `threat_reasons[]`.
- Because only **sample data and simulated actions** are required, the app may run on seed data in a lightweight backend or in-memory store; keep the same service interface so a real database can replace it.

## 14. Acceptance checklist

**Phase 1**
- [ ] Citizen can submit type, description, location; sees a reference; can track status.
- [ ] Responder can filter, review, set priority and status.
- [ ] Priority and status indicators use text + icon + color and look distinct.
- [ ] Resource list shows availability; assignment updates availability everywhere.
- [ ] Shelter cards/list show facilities, capacity (stated), contacts; safety instructions and emergency contacts are visible.
- [ ] Citizen and responder views are clearly separated and role-protected.
- [ ] Sample data is labelled.

**Phase 2**
- [ ] A critical incident with no available relevant resource shows a shortage warning.
- [ ] Unavailable resources are listed with their current assignments.
- [ ] Reallocation from a lower-priority incident works in the simulated workflow.
- [ ] Both incidents update; a source incident left without a resource shows a warning.
- [ ] No resource is ever assigned to two incidents at once.
- [ ] Command Centre shows threat level, active critical incidents, available/deployed resources, shortage warnings.
- [ ] Threat level updates from simple predefined conditions and shows why.
- [ ] The minimum demonstration (§9) runs end to end without a page reload.

## 15. Open decisions

- [ ] Final threat-level thresholds (§8.3) and whether HIGH incidents also trigger shortage.
- [ ] Which resource types count as "relevant" to which incident types.
- [ ] Is equal-priority reallocation ever allowed (with override)?
- [ ] Visual identity/theme names (light operational theme + dark Command Centre theme).
- [ ] Frontend framework and component library (see `TECH_STACK.md`).
- [ ] Whether a role switcher/demo toolbar ships in the final build.
