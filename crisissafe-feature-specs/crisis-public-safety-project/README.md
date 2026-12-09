# Crisis Management & Public Safety

Open `/admin` directly, sign in with an active Clerk-backed admin account, and enter the installation's `ADMIN_ACCESS_KEY`. FastAPI checks both credentials on every admin-only request. Locking the dashboard, refreshing, or leaving the page clears the key from the page's memory.

For local debugging, `next dev` uses `frontend/.next-dev` and production builds use `frontend/.next`. Restart `next start` after each production build. From `backend`, run `alembic upgrade head` when new migrations land so the API and database schema stay in sync.

Next.js embeds `NEXT_PUBLIC_API_URL` at build time. Set it to the running FastAPI address before building, and include the frontend origin in FastAPI's `CORS_ORIGINS`. For the default local API in PowerShell, use `$env:NEXT_PUBLIC_API_URL = 'http://localhost:8000'` before `npm run build`.

Clerk sign-in and sign-up open from the navigation when development keys are configured. From `frontend`, link the existing Clerk application and pull its development keys with the Clerk CLI. Configure FastAPI's `CLERK_JWKS_URL` for the same instance. Restart FastAPI and rebuild Next.js after changing keys. Public incident reporting also works anonymously.

The implemented FastAPI backend uses Neon Postgres for incident submission and tracking. Run `npm ci --prefix frontend` and `npm run build` from the repository root to build the Next.js app. Database setup, migrations and API startup are documented in [the technology stack](docs/TECH_STACK.md#5-local-development-commands).

> **Track 01 — Crisis Management & Public Safety**  
> A connected web application for citizens to report emergencies, authorized responders to coordinate resources, and the public to find shelter and safety information.

**Project status:** Planning / implementation blueprint  
**Requirement source:** The supplied Track 01 problem statement  
**Implementation status:** Not yet verified against a source-code repository

---

## 1. Project overview

Emergencies such as accidents, fires, floods, and other disasters require accurate information to be shared quickly. This application provides one connected place where:

1. **Citizens** submit an incident with its type, description, location, and an optional image; they can follow the incident's progress and find relevant safety information.
2. **Authorized responders** review submitted incidents, set priorities, update incident statuses, view available emergency resources, and assign resources to incidents.
3. **Citizens and responders** can find predefined emergency shelters and disaster-specific evacuation and safety guidance.

The application should be simple, accessible, and understandable under stressful conditions. It should prioritize clear forms, readable status indicators, location details, maps or lists, and organized dashboards. Sample data and predefined locations are acceptable; complex third-party integrations are not required by the brief.

### The core connected journey

```mermaid
flowchart LR
    A[Citizen reports an incident] --> B[Incident is stored and appears in dashboard]
    B --> C[Authorized responder reviews report]
    C --> D[Responder sets priority and updates status]
    D --> E[Responder assigns an available resource]
    E --> F[Resource and assignment availability are updated]
    D --> G[Citizen follows incident progress]
    G --> H[Citizen finds relevant shelter and safety information]
    E --> H
```

**Important:** This is a coordination and information application. Unless separately designed, integrated, tested, and approved, it is not an emergency dispatch system and does not replace local emergency services. The interface should clearly tell users to contact their local emergency number when immediate assistance is needed.

---

## 2. Mandatory scope

All three modules below are compulsory. A submission that omits any one of them does not satisfy the supplied brief.

### Module 1 — Emergency Reporting & Incident Tracking

| Requirement | Expected behavior |
|---|---|
| Citizen incident submission | Accept incident type, description, and location. Image attachment is optional. |
| Incident dashboard | Display submitted incidents in an organized view. |
| Responder review | Authorized users can open and review reports. |
| Priority management | Authorized users can set or change an incident's priority. |
| Status management | Authorized users can update an incident's status. |
| Progress visibility | Citizens can follow the progress of an incident, subject to the application's privacy rules. |

### Module 2 — Emergency Resource & Team Allocation

| Requirement | Expected behavior |
|---|---|
| Resource directory | Display resources such as ambulances, fire trucks, and rescue teams. |
| Availability | Show whether a resource is available or otherwise occupied/unavailable. |
| Incident assignment | Authorized users can assign a resource to an incident. |
| Assignment status | Authorized users can update the assignment status. |
| Availability synchronization | Assignment changes must be reflected in the resource's availability and relevant dashboards. |

### Module 3 — Evacuation & Public Safety Information

| Requirement | Expected behavior |
|---|---|
| Shelter directory | Show predefined emergency shelters. |
| Shelter details | Include address, capacity, facilities, and contact details. |
| Discovery UI | Show shelters using a map or a list. |
| Evacuation guidance | Provide disaster-specific evacuation instructions. |
| Safety guidance | Provide practical safety guidelines. |
| Emergency contacts | Display relevant emergency contact information. |

---

## 3. Users and permissions

The brief refers to citizens and authorized users/responders. The table below is a proposed minimum permission model; confirm the exact roles with the project team before implementation.

| Capability | Citizen / public visitor | Authorized responder | Administrator (optional) |
|---|---:|---:|---:|
| Read public safety guidance | Yes | Yes | Yes |
| Browse public shelter information | Yes | Yes | Yes |
| Submit an incident | Yes | Optional | Yes |
| View own incident progress | Yes | Yes | Yes |
| Browse operational incident queue | No, unless explicitly made public | Yes | Yes |
| Set incident priority/status | No | Yes | Yes |
| View resource availability | Public-safe summary only, if desired | Yes | Yes |
| Assign resources | No | Yes | Yes |
| Update resource and assignment state | No | Yes | Yes |
| Manage users, reference data, and permissions | No | No, unless granted | Yes |

**Access-control rule:** Hiding a button is not authorization. Every privileged API operation must verify the authenticated user's permission on the server.

---

## 4. End-to-end user flows

### 4.1 Citizen: report and follow an incident

1. Open the public application.
2. Select **Report an emergency**.
3. Choose an incident type.
4. Enter a clear description.
5. Provide a location (address, landmark, or supported map selection).
6. Optionally attach an image.
7. Review and submit the report.
8. Receive a confirmation and an incident reference.
9. Open the incident tracking view using the permitted access method.
10. View the latest status and relevant public instructions.

### 4.2 Responder: review and coordinate

1. Sign in through the authorized responder access flow.
2. Open the incident dashboard.
3. Filter or select a newly submitted incident.
4. Review its type, description, location, attachment (if any), and current status.
5. Set a priority using the agreed priority scale.
6. Update the incident status.
7. Open the available resource directory.
8. Select a suitable available resource/team.
9. Assign it to the incident and record the assignment status.
10. Confirm that the assignment and resource availability have both updated.
11. Continue updating the incident and assignment as work progresses.

### 4.3 Citizen: find evacuation and shelter information

1. Open **Safety & Shelters**.
2. Select or identify the relevant disaster type, if filtering is implemented.
3. Browse shelters in a map or list.
4. Open a shelter to see address, capacity, facilities, and contact details.
5. Read the applicable evacuation instructions and safety guidelines.
6. Use the displayed emergency contact information when necessary.

---

## 5. Functional requirements and acceptance criteria

These criteria turn the brief into testable behavior. The exact labels and visual design can change, but the underlying behavior must remain.

### Incident reporting and tracking

- [ ] A citizen can submit an incident with a required type, description, and location.
- [ ] An image can be attached but is not required.
- [ ] Invalid or incomplete submissions show clear, accessible validation messages.
- [ ] A successful submission creates one persistent incident record and returns a stable reference.
- [ ] The incident appears in the responder dashboard without manually duplicating its data.
- [ ] An authorized responder can view the incident and update priority and status.
- [ ] Unauthorized users cannot perform responder-only updates through direct API requests.
- [ ] The permitted citizen tracking view reflects saved status changes.

### Resource and team allocation

- [ ] The resource directory displays resource type, identifier/name, and current availability.
- [ ] An authorized responder can assign an eligible resource to an incident.
- [ ] A resource cannot be assigned to two active assignments at the same time unless the domain rules explicitly permit it.
- [ ] Assignment creation updates the assignment record and resource availability consistently.
- [ ] Assignment status changes are visible in the relevant responder views.
- [ ] Completing or cancelling an assignment follows an explicit rule for releasing the resource.

### Evacuation and public safety

- [ ] A visitor can browse predefined shelters without needing responder privileges.
- [ ] Each shelter detail view shows address, capacity, facilities, and contact details.
- [ ] Shelter discovery works as a map or list; a list is an acceptable first implementation.
- [ ] Safety instructions can be organized by disaster type.
- [ ] Emergency contacts are visible and easy to use on mobile.
- [ ] Empty, unavailable, or incomplete shelter data is communicated honestly rather than fabricated.

### Connected-data acceptance

- [ ] A newly submitted incident appears in the responder incident queue.
- [ ] A responder's priority/status update is reflected in the permitted tracking view.
- [ ] Assigning a resource links the resource to the correct incident.
- [ ] Assignment changes update the resource's availability consistently.
- [ ] The app uses one shared data source for each record; separate pages must not maintain conflicting copies.

---

## 6. Proposed technical architecture

The supplied brief does **not** prescribe a programming language, framework, database, hosting provider, authentication product, or map vendor. The architecture below is therefore technology-neutral. Record actual technology choices in [`docs/TECH_STACK.md`](docs/TECH_STACK.md) before implementation and update it whenever the stack changes.

```mermaid
flowchart TB
    subgraph Clients[Client applications]
      PUB[Public / citizen web UI]
      RESP[Responder dashboard]
    end

    subgraph App[Application layer]
      UI[Frontend routes, forms, dashboards]
      API[Backend API]
      AUTH[Authentication and authorization]
      VALID[Validation and request handling]
    end

    subgraph Domain[Domain services]
      INC[Incident service]
      RES[Resource and assignment service]
      SAFE[Shelter and safety-information service]
    end

    subgraph Data[Persistence layer]
      DB[(Relational / application database)]
      FILES[(Optional attachment storage)]
      AUDIT[(Audit log / activity history)]
    end

    PUB --> UI
    RESP --> UI
    UI <--> API
    API --> AUTH
    API --> VALID
    VALID --> INC
    VALID --> RES
    VALID --> SAFE
    INC <--> DB
    RES <--> DB
    SAFE <--> DB
    INC --> AUDIT
    RES --> AUDIT
    INC --> FILES
```

### Architecture principles

1. **One source of truth:** incidents, resources, assignments, shelters, and safety content are stored once and read by all relevant screens.
2. **Server-side authorization:** all responder-only actions are checked by the backend.
3. **Domain separation:** incident operations, resource allocation, and public safety content have clear service boundaries while sharing related identifiers.
4. **Simple first release:** a modular monolith and a single database are sufficient unless the implementation team identifies a concrete reason to split services.
5. **No complex integrations required:** seed data and predefined locations can satisfy the brief. Real dispatch, emergency-service, SMS, or government integrations are out of the initial scope unless explicitly added.
6. **Graceful failure:** users must see whether a submission succeeded. Do not display a success state until the server confirms persistence.
7. **Traceability:** privileged changes should record who changed what and when.

### Suggested request/data flow

```mermaid
sequenceDiagram
    actor Citizen
    participant Web as Web UI
    participant API as Backend API
    participant Auth as Authorization
    participant Inc as Incident Service
    participant DB as Database
    participant Dash as Responder Dashboard

    Citizen->>Web: Submit incident form
    Web->>API: POST incident data
    API->>Auth: Check submission rules
    Auth-->>API: Allowed
    API->>Inc: Validate and create incident
    Inc->>DB: Persist incident
    DB-->>Inc: Saved incident + reference
    Inc-->>API: Created incident
    API-->>Web: Success + reference
    Web-->>Citizen: Confirmation / tracking entry
    Dash->>API: Request incident queue
    API->>Inc: Read incidents
    Inc->>DB: Query shared records
    DB-->>Inc: Incident list
    Inc-->>API: Incident list
    API-->>Dash: Current incident data
```

---

## 7. Proposed domain model

See [`docs/DATA_MODEL.md`](docs/DATA_MODEL.md) for entities, suggested fields, relationships, and state rules. The minimum conceptual records are:

- **User** — identity and role/permissions for protected operations.
- **Incident** — report details, location, priority, status, timestamps, and optional attachment metadata.
- **Resource** — an ambulance, fire truck, rescue team, or other supported resource.
- **ResourceAssignment** — the relationship and operational status between one incident and one allocated resource.
- **Shelter** — predefined shelter location, capacity, facilities, and contact information.
- **SafetyGuidance** — disaster-specific evacuation instructions and safety guidelines.
- **AuditEvent** — who performed an important protected change and when.

The exact schema is a proposal, not a claim about an existing database.

---

## 8. Proposed API surface

These are example REST-style routes, not existing endpoints. Adapt naming to the chosen backend and document the final contracts in the repository.

| Method | Example route | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/incidents` | Public / authenticated according to abuse controls | Submit an incident |
| `GET` | `/api/incidents/{incidentId}` | Owner/permitted public view or responder | Read permitted incident details |
| `GET` | `/api/responder/incidents` | Responder | List operational incident queue |
| `PATCH` | `/api/responder/incidents/{incidentId}` | Responder | Update priority/status |
| `GET` | `/api/resources` | Public-safe summary or responder | List resources |
| `POST` | `/api/incidents/{incidentId}/assignments` | Responder | Assign a resource to an incident |
| `PATCH` | `/api/assignments/{assignmentId}` | Responder | Update assignment state |
| `GET` | `/api/shelters` | Public | List or filter shelters |
| `GET` | `/api/shelters/{shelterId}` | Public | Read shelter details |
| `GET` | `/api/safety-guidance` | Public | List disaster-specific guidance |
| `GET` | `/api/safety-guidance/{guidanceId}` | Public | Read one guidance item |

API conventions:

- Validate all input on the server, even when the frontend also validates it.
- Use stable IDs rather than display names as foreign keys.
- Return consistent error objects and appropriate HTTP status codes.
- Use pagination for potentially large incident and resource lists.
- Avoid exposing private reporter information in public endpoints.
- Make assignment operations transactional so assignment and availability cannot drift apart.

---

## 9. Non-functional requirements

### Usability and accessibility

- Mobile-first responsive layouts; citizens may be using a phone in a stressful situation.
- Clear labels, large touch targets, readable contrast, and keyboard-accessible controls.
- Do not rely on color alone for priority or status; pair color with text and/or icons.
- Keep incident submission short and explain why each required field is needed.
- Preserve entered form data when safe to do so after recoverable errors.
- Provide a list alternative if a map is unavailable or inaccessible.

### Security and privacy

- Enforce role/permission checks on the backend.
- Validate and safely store optional uploaded images; restrict type and size, generate safe storage names, and never trust a client-supplied filename.
- Avoid publishing reporter names, phone numbers, or sensitive attachments in public views.
- Protect credentials and secrets using environment variables or the deployment platform's secret manager.
- Use HTTPS in deployed environments.
- Log security-relevant and operational changes without logging passwords, tokens, or unnecessary personal data.
- Add rate limiting or another abuse-control measure to public incident submission before public deployment.

### Reliability and integrity

- Show pending, success, empty, and failure states clearly.
- Prevent duplicate submissions where practical (for example, request idempotency or submission locking).
- Use database transactions for resource assignment and availability changes.
- Record timestamps consistently; define the timezone used for display.
- Provide seed/sample data for demos, clearly labelled as sample data.

### Emergency-information safety

- Do not invent emergency phone numbers, shelter addresses, capacities, or official guidance.
- Clearly label sample/demo content.
- Keep guidance reviewed and attributable to a responsible source before any real-world public use.
- Never imply that a shelter has capacity or a resource is physically on its way unless the system has verified, current data supporting that claim.

---

## 10. Build plan

A practical implementation order is:

| Phase | Deliverable | Completion gate |
|---|---|---|
| 0. Foundation | Repo setup, environment configuration, database connection, shared layout, error handling | App starts locally and configuration is documented |
| 1. Data/auth | Core entities, migrations, user permissions, seed data | Protected responder routes reject unauthorized access |
| 2. Incident reporting | Citizen form, validation, optional image handling, incident persistence | A submitted report is stored and has a stable reference |
| 3. Incident operations | Responder queue, detail view, priority/status updates, tracking view | One update appears consistently across relevant screens |
| 4. Resource allocation | Resource directory, assignment creation, assignment status, availability synchronization | Allocation updates both assignment and resource state atomically |
| 5. Public safety | Shelter directory/detail, map or list, disaster guidance, contacts | Required shelter fields and guidance are accessible publicly |
| 6. Integration & QA | End-to-end flows, accessibility, responsive behavior, security checks | All three mandatory modules pass the acceptance checklist |
| 7. Demo/deployment | Sample data, setup instructions, deployment configuration | A reviewer can run the app and complete the connected journey |

### Recommended demo scenario

1. Seed one sample ambulance, one fire truck, one rescue team, and a few clearly labelled sample shelters.
2. Submit a sample flood or fire incident as a citizen.
3. Sign in as an authorized responder and locate that same incident.
4. Set its priority and update its status.
5. Assign one available resource.
6. Show that the resource changes to the appropriate assigned/unavailable state.
7. Return to the citizen tracking view and show the updated incident progress.
8. Open the safety section and show the relevant sample shelter and guidance.

---

## 11. Repository documentation map

| File | Purpose |
|---|---|
| [`Agent.md`](Agent.md) | General instructions and guardrails for AI coding agents |
| [`skill.md`](skill.md) | Reusable workflow for an agent implementing or changing this project |
| [`Claude.md`](Claude.md) | Claude-focused project context and working rules |
| [`docs/PROJECT_FLOWS.md`](docs/PROJECT_FLOWS.md) | User, domain, and technical flow diagrams |
| [`docs/DATA_MODEL.md`](docs/DATA_MODEL.md) | Proposed entities, relationships, and state transitions |
| [`docs/TECH_STACK.md`](docs/TECH_STACK.md) | Technology decision register and update instructions |
| [`features/README.md`](features/README.md) | Index of per-feature specifications (core, extended, and AI star features) |

If a tooling ecosystem expects a conventional filename such as `AGENTS.md` or `CLAUDE.md`, create a small pointer file that refers to the corresponding project instruction file. Do not maintain two conflicting copies of the same rules.

---

## 12. Current assumptions and open decisions

The core stack is now confirmed in [`docs/TECH_STACK.md`](docs/TECH_STACK.md) (Next.js, Python/FastAPI, Neon PostgreSQL, Clerk, Supabase Storage, Leaflet/OpenStreetMap/Nominatim). The following remaining decisions must be confirmed as implementation begins:

- [x] Frontend framework (`Next.js`).
- [x] Backend framework and API style (`Python + FastAPI`, REST).
- [x] Database (`Neon PostgreSQL`; migration tool TBD).
- [x] Authentication provider (`Clerk`; exact responder roles/permissions TBD).
- [x] Image storage provider (`Supabase Storage`; upload limits TBD).
- [x] Map library/provider (`Leaflet + OpenStreetMap` + `Nominatim` + `Leaflet.heat`).
- [ ] Incident priority values and status transitions.
- [ ] Resource categories and rules for simultaneous assignments.
- [ ] How citizens securely access incident tracking.
- [ ] Which safety guidance and emergency contacts are authoritative for the deployment region.
- [ ] Hosting, monitoring, backups, and deployment pipeline.

**Do not silently convert these assumptions into requirements.** Update this README and the relevant docs when decisions are made.

---

## 13. Definition of done

The project is ready for a feature-complete demonstration when all of the following are true:

- All three compulsory modules are implemented.
- A citizen can report an incident and obtain a reference.
- An authorized responder can review, prioritize, and update the same incident.
- An authorized responder can allocate a resource and the resource's availability stays consistent with its assignment.
- Citizens can follow permitted incident progress.
- Citizens can find shelters with the required details and access disaster-specific safety information and emergency contacts.
- The connected journey works end to end using shared persisted data.
- Authorization, input validation, error states, and responsive/accessibility basics are covered.
- Setup instructions and all technology decisions match the actual codebase.
