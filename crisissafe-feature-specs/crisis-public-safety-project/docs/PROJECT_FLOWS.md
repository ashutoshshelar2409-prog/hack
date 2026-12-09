# Project Flows — Crisis Management & Public Safety

This document describes the connected user journeys and logical system flows. Technology names are intentionally omitted until confirmed in `TECH_STACK.md`.

## 1. System overview

```mermaid
flowchart TD
    Citizen[Citizen / public visitor]
    Responder[Authorized responder]
    Citizen --> Report[Submit incident]
    Report --> IncidentDB[(Shared incident records)]
    IncidentDB --> Queue[Responder incident dashboard]
    Responder --> Review[Review incident]
    Review --> Priority[Set priority / update status]
    Priority --> IncidentDB
    Responder --> ResourceList[View available resources]
    ResourceList --> Allocate[Assign resource to incident]
    Allocate --> AssignmentDB[(Assignment records)]
    Allocate --> ResourceDB[(Resource availability)]
    IncidentDB --> Tracking[Citizen incident tracking]
    AssignmentDB --> Ops[Responder allocation view]
    ResourceDB --> Ops
    Citizen --> Shelter[Browse shelters]
    Citizen --> Guidance[Read evacuation and safety guidance]
    Shelter --> PublicInfo[(Shelter information)]
    Guidance --> PublicInfo
```

## 2. Citizen incident submission flow

```mermaid
flowchart TD
    A[Open report form] --> B[Select incident type]
    B --> C[Enter description]
    C --> D[Enter/select location]
    D --> E{Attach image?}
    E -- Yes --> F[Validate optional image]
    E -- No --> G[Validate required fields]
    F --> G
    G --> H{Valid?}
    H -- No --> I[Show field-specific errors]
    I --> B
    H -- Yes --> J[Send report to backend]
    J --> K[Server validates and applies abuse controls]
    K --> L{Accepted?}
    L -- No --> M[Show actionable error; preserve safe form data]
    L -- Yes --> N[Persist incident and generate reference]
    N --> O[Show confirmation and tracking instructions]
    N --> P[Incident becomes visible in responder queue]
```

**Data created:** One `Incident` record, optional attachment metadata/file, and an audit event if the implementation records report creation. A duplicate retry should not accidentally create multiple reports where idempotency is supported.

## 3. Responder review and incident status flow

```mermaid
flowchart TD
    A[Responder signs in] --> B[Backend verifies responder permission]
    B --> C[Load operational incident queue]
    C --> D[Select incident]
    D --> E[Review type, description, location, attachment]
    E --> F[Choose priority]
    F --> G[Choose permitted next status]
    G --> H[Submit update]
    H --> I[Backend rechecks permission and transition]
    I --> J{Update valid?}
    J -- No --> K[Return validation / authorization error]
    J -- Yes --> L[Persist incident update]
    L --> M[Record actor and timestamp]
    L --> N[Refresh responder dashboard]
    L --> O[Refresh permitted citizen tracking view]
```

Priority and status are separate. The initial priority vocabulary and status transition policy are proposals in `DATA_MODEL.md`; the team must confirm them before implementation.

## 4. Resource allocation flow

```mermaid
flowchart TD
    A[Responder opens incident] --> B[Load resources]
    B --> C[Filter eligible and available resources]
    C --> D[Select resource/team]
    D --> E[Request assignment]
    E --> F[Backend verifies responder permission]
    F --> G[Check resource availability and active assignments]
    G --> H{Can assign?}
    H -- No --> I[Reject with current availability explanation]
    H -- Yes --> J[Begin database transaction]
    J --> K[Create assignment linked to incident and resource]
    K --> L[Update resource availability]
    L --> M[Commit transaction]
    M --> N[Return authoritative assignment and resource state]
    N --> O[Refresh incident and resource dashboards]
    O --> P[Update assignment status as work progresses]
    P --> Q{Assignment complete or cancelled?}
    Q -- Yes --> R[Apply release rule and recalculate availability]
    Q -- No --> S[Keep resource allocated]
```

**Integrity requirement:** Assignment and availability changes must be atomic. If any step fails, the system must not leave an assignment without the matching resource state, or vice versa.

## 5. Shelter and safety information flow

```mermaid
flowchart TD
    A[Citizen opens Safety & Shelters] --> B[Load predefined shelter records]
    B --> C[Show map or list]
    C --> D[Citizen selects shelter]
    D --> E[Show address, capacity, facilities, contacts]
    A --> F[Choose disaster type / topic]
    F --> G[Load relevant evacuation instructions]
    G --> H[Show safety guidelines and emergency contacts]
```

A list view is sufficient for the first release. If a map is added, all key shelter details must remain available without interacting with the map.

## 6. Data synchronization map

| Change | Canonical data changed | Views that should reflect it |
|---|---|---|
| Citizen submits report | Incident | Submission confirmation, responder queue, permitted tracking view |
| Responder changes priority | Incident | Responder incident detail/dashboard; priority display wherever permitted |
| Responder changes status | Incident | Responder dashboard and permitted citizen tracking view |
| Responder assigns resource | ResourceAssignment and Resource | Incident detail, assignment view, resource availability view |
| Assignment progresses | ResourceAssignment | Incident allocation view and resource operations view |
| Assignment ends | ResourceAssignment and Resource | Incident allocation view and resource availability view |
| Shelter or guidance is updated | Shelter / SafetyGuidance | Public shelter and safety pages |

## 7. Logical backend request pipeline

```text
HTTP request
  -> route/controller
  -> authentication (when required)
  -> authorization / policy check
  -> request validation and normalization
  -> domain service / business rules
  -> transaction where multiple records must change together
  -> persistence
  -> audit event (where applicable)
  -> response DTO / safe projection
  -> frontend loading/success/error state
```

Use the framework's existing equivalent of these layers. Do not add unnecessary abstractions merely to match the labels.

## 8. Error and edge-case paths

- Missing incident type, description, or location: reject with field-level feedback.
- Image too large or unsupported: reject the attachment clearly; whether the rest of the form can still be submitted should be a deliberate UX decision.
- Duplicate submit/retry: prevent accidental duplicate incidents where practical.
- Responder session expired: require re-authentication; do not apply the update.
- Citizen attempts responder operation: backend returns an authorization error.
- Resource became unavailable between list and assignment: recheck on the server and reject safely.
- Two responders attempt the same resource simultaneously: concurrency protection allows only valid allocation.
- Shelter details missing or unverified: show the missing state or omit the unverified claim; never fabricate a value.
- Map service unavailable: fall back to the shelter list.
- Backend unavailable: clearly show that the report/update was not confirmed; do not claim success.
