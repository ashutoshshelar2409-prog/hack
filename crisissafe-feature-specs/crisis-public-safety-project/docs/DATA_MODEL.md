# Proposed Data Model — Crisis Management & Public Safety

> This is a conceptual starting point derived from the project brief. It is not an existing schema. Confirm field names, enums, privacy rules, and relationships before creating migrations.

## 1. Entity relationship diagram

```mermaid
erDiagram
    USER ||--o{ INCIDENT : reports
    USER ||--o{ INCIDENT : reviews
    INCIDENT ||--o{ RESOURCE_ASSIGNMENT : receives
    RESOURCE ||--o{ RESOURCE_ASSIGNMENT : allocated_through
    USER ||--o{ RESOURCE_ASSIGNMENT : creates
    USER ||--o{ AUDIT_EVENT : performs
    INCIDENT ||--o{ AUDIT_EVENT : has_history
    RESOURCE ||--o{ AUDIT_EVENT : has_history
    SHELTER }o--o{ SAFETY_GUIDANCE : may_reference

    USER {
      string id PK
      string display_name
      string email
      string role
      datetime created_at
    }
    INCIDENT {
      string id PK
      string reporter_id FK
      string incident_type
      text description
      string location_text
      decimal latitude
      decimal longitude
      string attachment_key
      string priority
      string status
      string reviewed_by FK
      datetime created_at
      datetime updated_at
    }
    RESOURCE {
      string id PK
      string name
      string resource_type
      string availability_status
      string location_text
      datetime updated_at
    }
    RESOURCE_ASSIGNMENT {
      string id PK
      string incident_id FK
      string resource_id FK
      string assigned_by FK
      string assignment_status
      datetime assigned_at
      datetime completed_at
    }
    SHELTER {
      string id PK
      string name
      string address
      int capacity
      text facilities
      string contact_name
      string contact_phone
      decimal latitude
      decimal longitude
      boolean is_active
    }
    SAFETY_GUIDANCE {
      string id PK
      string disaster_type
      string title
      text evacuation_instructions
      text safety_guidelines
      text emergency_contacts
      string source_reference
      datetime reviewed_at
    }
    AUDIT_EVENT {
      string id PK
      string actor_id FK
      string entity_type
      string entity_id
      string action
      text change_summary
      datetime created_at
    }
```

The many-to-many shelter/guidance relationship is optional. A simpler design can store a `disaster_type` on each guidance record and filter it without a join table.

## 2. Suggested fields and rules

### User

- `id`: stable primary key.
- `display_name`: display-only name.
- `email`: unique login/contact identifier if email login is selected.
- `role`: permission role or reference to a role/permissions model.
- Avoid storing personal fields that the application does not need.

### Incident

- `id`: stable, non-sequential public reference or internal identifier as appropriate.
- `reporter_id`: nullable if anonymous reports are supported; otherwise required and linked to an authenticated user.
- `incident_type`: controlled value, for example accident, fire, flood, or other; the final list is a product decision.
- `description`: required text with a sensible maximum length.
- `location_text`: required human-readable location.
- `latitude`, `longitude`: optional coordinates if map selection is implemented.
- `attachment_key`: optional private storage key; do not expose raw storage paths publicly.
- `priority`: separate from `status`.
- `status`: controlled lifecycle value.
- `reviewed_by`: nullable responder/user ID.
- `created_at`, `updated_at`: server-generated timestamps.

### Resource

- `id`: stable resource identifier.
- `name`: display name or call sign.
- `resource_type`: controlled resource category, such as ambulance, fire truck, rescue team, or other.
- `availability_status`: controlled state.
- `location_text`: optional operational location; avoid claiming live location unless genuinely tracked.

### ResourceAssignment

- `id`: stable assignment identifier.
- `incident_id`: required foreign key.
- `resource_id`: required foreign key.
- `assigned_by`: responder who made the allocation.
- `assignment_status`: lifecycle of this particular allocation.
- `assigned_at`, `completed_at`: timestamps.
- Consider a uniqueness/constraint strategy that prevents a resource from having multiple incompatible active assignments.

### Shelter

The brief requires name/identity, address, capacity, facilities, and contact details. Coordinates are optional if a map is implemented. `is_active` can control whether a shelter appears in the public directory; it must not be confused with live occupancy or available capacity.

### SafetyGuidance

Store guidance by disaster type. Include a source/reference and review timestamp when possible. The source brief requires evacuation instructions, safety guidelines, and emergency contact information but does not supply the actual content.

### AuditEvent

Recommended for important responder actions. Keep it minimal and avoid copying unnecessary personal data into the log.

## 3. Proposed status vocabularies

These are suggested starting values only. Confirm the workflow before coding enums or migrations.

### Incident status

| State | Meaning |
|---|---|
| `SUBMITTED` | Citizen report has been received and stored. |
| `UNDER_REVIEW` | An authorized responder is reviewing it. |
| `ACKNOWLEDGED` | The report has been acknowledged by operations. |
| `IN_PROGRESS` | Response activity is recorded as in progress. |
| `RESOLVED` | The incident has been marked resolved. |
| `CLOSED` | Operational record is closed. |

A `REJECTED` state may be added only if the team defines when and why reports can be rejected and what the citizen sees.

### Incident priority

| Value | Suggested use |
|---|---|
| `LOW` | Lower urgency under the agreed triage policy. |
| `MEDIUM` | Normal operational attention. |
| `HIGH` | Elevated urgency. |
| `CRITICAL` | Highest urgency under the agreed triage policy. |

Do not infer priority automatically from free-text descriptions without a validated triage policy.

### Resource availability

Suggested values: `AVAILABLE`, `ASSIGNED`, `UNAVAILABLE`, `MAINTENANCE`.

### Assignment status

Suggested values: `ASSIGNED`, `EN_ROUTE`, `ON_SCENE`, `COMPLETED`, `CANCELLED`.

Keep these independent: for example, an assignment can be `EN_ROUTE` while its resource remains `ASSIGNED` (not available for another incident).

## 4. Relationship and integrity rules

1. An incident may have zero or more resource assignments over its lifetime.
2. A resource may have many historical assignments but, by default, no more than one incompatible active assignment at a time.
3. Every assignment references exactly one incident and one resource.
4. An assignment write and its resource availability update must happen in one database transaction or equivalent atomic operation.
5. On completion/cancellation, apply one explicitly documented resource-release rule.
6. Priority updates must not implicitly change incident status.
7. Incident status updates must not silently change resource assignment status.
8. Public APIs must return a privacy-safe incident projection rather than the full internal record.
9. Coordinates are optional; a readable location description remains required by the brief.
10. Shelter capacity is the stated capacity, not proof of currently available beds/spaces.

## 5. Public and private data projections

### Public/citizen-safe incident view

Potentially expose: incident reference, incident type, a privacy-reviewed description, location at an approved precision, status, priority only if policy allows it, and relevant public instructions.

Do not expose by default: reporter email/phone, internal responder notes, private attachment keys, security/audit metadata, or other incidents belonging to the reporter.

### Responder view

May include operational report details and attachments according to role/permission. Access should be audited where appropriate.

## 6. Example seed data policy

Use clearly labelled fictional sample records for demonstrations. Never make sample shelter data or fake emergency numbers look official. Store a `is_demo` flag or use a distinct seed dataset/environment to avoid accidental publication as real emergency information.
