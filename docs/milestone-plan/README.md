# Final Milestone — Task Distribution & Team Guidelines

**Target:** Finish FixPoint for final submission (Dec 19, 2026) — complete Employee/Governor & Admin dashboards, system control, rate limiting, Docker release, tests, and documentation.  
**Reference:** Figma frames from the previous milestone are the source of truth for layout and UI.

---

## 1. Team Roles

| Person | Area | Branch Prefix | Scope |
|---|---|---|---|
| **P1** | **Backend + DevOps + Docs** | `feat/backend-admin-ops` | Admin/Employee APIs, DB migrations, `RateLimitService` wiring, Dockerization (`docker compose`), project docs |
| **P2** | **Frontend — Governor / Employee** | `feat/frontend-governor` | Employee/Governor dashboard, triage queue, status & note updates, map overview, role-based routing |
| **P3** | **Frontend — Admin + Accessibility** | `feat/frontend-admin` | Admin dashboard, analytics, issue types CRUD, user/staff management, contact inbox, WCAG 2.1 AA audit |

---

## 2. What Is Already Done on `main` (Do Not Rebuild)

- **Auth & Roles:** Register, login, email verification, password reset, Google OAuth2, JWT (`RESIDENT`, `EMPLOYEE`, `ADMIN`).
- **Resident Flow:** Landing page, `/reports/new` (map pin, photo upload, duplicate detection, upvoting), `/dashboard/reports` (status timeline, upvoted reports).
- **Existing Backend APIs:**
  - `POST/GET /api/reports`, `GET /api/reports/nearby`, `POST /api/reports/{id}/upvote`, `GET /api/reports/photos/{key}`
  - `GET /api/problem-types`, `GET/POST /api/admin/problem-types`, `PUT/DELETE /api/admin/problem-types/{id}`, `PATCH /api/admin/problem-types/{id}/deactivate`
  - `POST /api/contact`, `GET /api/admin/contact`, `PATCH /api/admin/contact/{id}/handled`
  - `POST /admin/users` (create staff)
  - `RateLimitService` (already exists in `service/RateLimitService.java`, wired on reports/contact).

---

## 3. Git & Workflow Rules

### Do
- Branch from `main` (or this plan branch) using your assigned prefix.
- Keep PRs/commits focused on your owned directories.
- Match backend DTOs and frontend TypeScript interfaces **verbatim** (camelCase JSON).
- Run tests before pushing:
  - Backend: `cd backend && ./mvnw test`
  - Frontend: `cd frontend && npm test -- --watch=false && npm run build`

### Do Not
- **Do not** edit another person's feature directory without coordinating first.
- **Do not** rename existing endpoints or DTO fields that Resident flow (`/reports/new`, `/dashboard/reports`) already depends on.
- **Do not** hardcode `localhost:8080` or secrets — use `environment.apiUrl` (frontend) and `.env` / `application.yaml` (backend).
- **Do not** bypass Spring Security or hardcode mock data in production services (only use fallback/mocks in unit tests).
- **Do not** commit `.env`, `uploads/`, `node_modules/`, or `target/`.

---

## 4. Integration Order

1. **P1** finalizes and merges the new/updated backend APIs + DTOs first (or shares the exact JSON contract in `docs/API.md` so **P2** and **P3** can build in parallel against `HttpClient` + typed interfaces).
2. **P2** and **P3** merge their feature modules and routes into `app.routes.ts` and `auth.guard.ts`.
3. **P1** verifies the full stack end-to-end inside `docker compose up --build` (Postgres/PostGIS + Redis + Spring Boot + Angular/Nginx) and updates docs.

---

## 5. Guides

- [P1 — Backend, Rate Limiting, Docker & Docs](./P1-BACKEND.md)
- [P2 — Frontend: Governor / Employee Dashboard](./P2-FRONTEND-GOVERNOR.md)
- [P3 — Frontend: Admin Dashboard, System Control & WCAG](./P3-FRONTEND-ADMIN.md)
