# Backend Guide — Person 1 (API, Rate Limiting, Docker & Docs)

> **Role:** Own all Spring Boot APIs, Flyway migrations, `RateLimitService`, Dockerization, and project documentation.  
> **Goal:** Give P2 and P3 stable, documented endpoints for Governor/Employee and Admin control, then package the whole app to run with one command.

---

## 1. Files & Packages You Own

```text
backend/
├── Dockerfile
├── src/main/java/com/example/backend/
│   ├── controller/
│   │   ├── AdminController.java          # Users, staff, analytics, settings
│   │   ├── EmployeeReportController.java # Employee/Governor queue, notes, assignment (or in ReportController)
│   │   └── AuthController.java           # Wire RateLimitService
│   ├── service/
│   │   ├── RateLimitService.java         # Complete rate-limit coverage + 429 headers
│   │   ├── ReportService.java            # Queue filters, staff notes, assignment, SLA/analytics
│   │   └── UserService.java              # List users, toggle active status, role management
│   ├── dto/                              # Request/Response records (camelCase JSON)
│   ├── config/SecurityConfig.java        # Verify ROLE_EMPLOYEE & ROLE_ADMIN route rules
│   └── resources/db/migration/           # Flyway V6+ migrations (notes, assignee, settings)
docker-compose.yml                        # Repo root: db (PostGIS) + redis + backend + frontend
frontend/Dockerfile                       # Multi-stage Angular build + Nginx reverse proxy
README.md & docs/                         # Final project & API documentation
```

---

## 2. Tasks & Requirements

### A. Employee / Governor Report Control
- **Queue listing (`GET /api/employee/reports` or `GET /api/reports?mine=false`):**
  - Accessible to `EMPLOYEE` and `ADMIN`.
  - Filter by `status`, `category`, `governorate` / `zone`, `search` (title/address/id), and sort by `upvotes` (priority) or `createdAt`.
  - Include pagination (`page`, `size`, `X-Total-Count`).
- **Status update + staff notes (`PATCH /api/employee/reports/{id}/status` & keep `PATCH /api/admin/reports/{id}/status`):**
  - Body: `{ status: "received" | "assigned" | "in_progress" | "resolved", note?: string }`.
  - Persist status history / staff notes (new Flyway migration `V6__report_notes_and_assignment.sql`) and return updated `ReportResponse` (including `notes` and `assignedTo`).
  - Keep Redis GEO index in sync when status changes to/from `resolved`.
- **Claim / Assign (`PATCH /api/employee/reports/{id}/assign`):**
  - Allow employee to claim a report or admin to assign it to a staff user ID.

### B. Admin System Control
- **User & Staff Management (`AdminController`):**
  - `GET /api/admin/users?role=...&active=...` — list users (without password hashes).
  - `POST /admin/users` (already exists — verify/align path under `/api/admin/users` if needed, or keep both).
  - `PATCH /api/admin/users/{id}/status` — activate/deactivate a user (`{ active: boolean }`).
- **System Rules & Settings:**
  - `GET /api/admin/settings` & `PUT /api/admin/settings` — response-time SLA targets per category/priority, duplicate detection radius, and zone settings (stored in DB table via Flyway).
- **Analytics Summary (`GET /api/admin/analytics`):**
  - Total reports, counts by status (`received`, `assigned`, `in_progress`, `resolved`), counts by category, average resolution time, and top upvoted open issues.
- **Problem Types & Contact:**
  - Already implemented in `ProblemTypeController` and `ContactController` — verify `ADMIN` permissions and test coverage.

### C. `RateLimitService` Completion
`RateLimitService` already exists and is wired to report submit, report upvote, and contact. Finish it by:
1. Wiring `RateLimitService.checkRateLimit(...)` on **AuthController** endpoints:
   - `POST /auth/login` (e.g. 10 req / min per IP)
   - `POST /auth/register` (e.g. 5 req / min per IP)
   - `POST /auth/forgot-password` & `POST /auth/resend-verification` (e.g. 5 req / 5 min per IP)
2. Returning consistent `429 Too Many Requests` JSON error payload (`{ error, message }`) via `ApiExceptionHandler` + `Retry-After` header.
3. Adding unit/integration tests verifying Redis + in-memory fallback rate limiting returns `429` when exceeded.

### D. Dockerization (Single-Command Release)
Create:
1. `backend/Dockerfile`: multi-stage Maven (`eclipse-temurin:21-jdk` build → `eclipse-temurin:21-jre` run), non-root user, upload volume `/app/uploads`.
2. `frontend/Dockerfile` + `frontend/nginx.conf`: multi-stage Node 24 build → `nginx:alpine` serving Angular SPA (`try_files $uri /index.html`) and proxying `/api/`, `/auth/`, `/oauth2/`, `/login/` to `backend:8080`.
3. `docker-compose.yml` at repo root:
   - `db`: `postgis/postgis:16-3.4-alpine` with healthcheck.
   - `redis`: `redis:7-alpine` with healthcheck.
   - `backend`: depends on healthy `db` & `redis`, reads `.env`.
   - `frontend`: depends on `backend`, exposes port `80` (or `4200:80`).
4. Verify `docker compose up --build` starts cleanly from a fresh DB with Flyway running automatically.

### E. Documentation (`docs` Task)
- Update root `README.md`: project overview, 1-command Docker quickstart, local dev setup, roles & default admin seeding.
- Create `docs/API.md`: concise reference of all endpoints, auth headers, and JSON shapes used by P2 and P3.
- Verify Swagger/OpenAPI (`/swagger-ui.html`) loads cleanly.

---

## 3. Do & Don't

- **Do** keep `ReportResponse` backwards-compatible for existing resident endpoints (`/api/reports`, `/api/reports/nearby`).
- **Do** validate every input with Jakarta Validation (`@Valid`) and `InputSanitizer`.
- **Do** write Flyway migrations (`V6__...`) — never change `ddl-auto: validate` to `update`.
- **Don't** return `User` entities directly from controllers — always use DTOs.
- **Don't** break existing tests (`./mvnw test` must stay green).
