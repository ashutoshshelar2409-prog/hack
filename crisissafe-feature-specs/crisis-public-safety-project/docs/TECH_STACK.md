# Technology Stack & Engineering Decisions

> The supplied project brief does not specify a technology stack. This file is the living register of actual decisions. Update it when the team selects or changes a technology. Do not let an AI agent silently turn a suggested option into an approved decision.

## 1. Current confirmed status

| Layer | Confirmed technology | Status / notes |
|---|---|---|
| Frontend framework | Not specified | Decide before scaffolding |
| Language | Not specified | Prefer consistency across the repository |
| UI/styling | Not specified | Must support responsive and accessible forms/dashboards |
| Backend framework | Not specified | Must support server-side validation and authorization |
| API style | Not specified | REST is a simple candidate, not a requirement |
| Database | Not specified | Relational storage is a strong fit for incident/resource/assignment relationships |
| ORM / query layer | Not specified | Select with backend |
| Authentication | Not specified | Define responder identity and permissions |
| File storage | Not specified | Optional image upload requires safe storage |
| Maps | Not specified | Map is optional; a list satisfies the brief |
| Testing | Not specified | Add unit and end-to-end coverage for critical flows |
| Deployment | Not specified | Choose after local architecture is stable |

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
| `DATABASE_URL` | Database connection | If database is used | `<database-connection-string>` |
| `AUTH_SECRET` | Session/token signing secret, if applicable | If auth design requires it | `<set-locally>` |
| `UPLOAD_STORAGE_*` | Attachment storage settings | If image upload is enabled | `<provider-specific>` |
| `MAP_*` | Map provider configuration | Only if map integration is selected | `<provider-specific>` |

Document every actual variable, whether it is required, and where it is used. Never commit secret values.

## 5. Local development commands

Fill in the real commands when the repository and stack are known.

```bash
# Install dependencies
<install-command>

# Configure environment
# Copy the example environment file and fill in local values.

# Run database migrations
<migration-command>

# Seed clearly labelled demo data
<seed-command>

# Start local development
<dev-command>

# Run tests
<test-command>

# Run lint / type checks
<quality-check-command>
```

Do not leave angle-bracket placeholders in the final developer setup guide once the real stack is chosen.

## 6. Decision log

| Decision | Choice | Reason | Date | Owner |
|---|---|---|---|---|
| Initial architecture | Modular monolith proposed | Simplifies delivery while keeping domain boundaries clear | Pending | Pending |
| Data storage | Relational database recommended | Supports incident, resource, and assignment relationships/transactions | Pending | Pending |
| Shelter display | List-first; map optional | The brief explicitly accepts map or list | Pending | Pending |
| Live updates | Refresh/polling acceptable initially | No realtime integration is required by the brief | Pending | Pending |

## 7. Update protocol

Whenever a technology is selected or changed:

1. Update the confirmed status table.
2. Add a decision-log entry with rationale and date.
3. Update setup commands and environment variables.
4. Update `README.md` architecture and setup sections.
5. Update agent instruction files only if the development rules materially change.
6. Verify that the written stack matches dependency manifests and actual code.
