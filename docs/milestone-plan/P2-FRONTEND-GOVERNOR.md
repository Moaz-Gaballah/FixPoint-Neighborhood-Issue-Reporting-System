# Frontend Guide — Person 2 (Governor / Employee Dashboard)

> **Role:** Build the Governor / Employee dashboard and triage workflow from the Figma frames, plus role-based routing.  
> **Goal:** Employees and Governors can log in, see prioritized neighborhood reports on a queue + map, update statuses, and add resolution notes.

---

## 1. Files & Directories You Own

```text
frontend/src/app/
├── core/
│   ├── guards/role.guard.ts                  # Route guard for EMPLOYEE / ADMIN roles
│   └── services/employee-reports.service.ts  # HTTP client for employee/governor queue APIs
└── features/employee/                        # (or features/governor/)
    ├── employee-dashboard.ts
    ├── employee-dashboard.html
    ├── employee-dashboard.spec.ts
    └── components/                           # Queue list, report detail drawer, map panel, status form
```

Shared files you may update (coordinate with P3):
- `frontend/src/app/app.routes.ts` (register `/employee` or `/governor` lazy-loaded routes)
- `frontend/src/app/core/guards/auth.guard.ts` / login redirect logic (route `EMPLOYEE` → `/employee`, `ADMIN` → `/admin`, `RESIDENT` → `/landing`)

---

## 2. Tasks & Requirements

### A. Role-Based Navigation & Guards
- Create `roleGuard(allowedRoles)` using `AuthService` / stored user role.
- Redirect authenticated users after login based on role:
  - `RESIDENT` → `/landing`
  - `EMPLOYEE` → `/employee`
  - `ADMIN` → `/admin` (with link to `/employee` queue as well)
- Ensure unauthorized roles trying to visit `/employee` are redirected cleanly (never stuck on a blank page).

### B. Triage Queue & Filters (per Figma frames)
- Fetch active reports via `GET /api/employee/reports` (paginated, filterable).
- Display:
  - Summary KPI strip (Open/Received, Assigned, In Progress, Resolved).
  - Filter controls: status, category, search (title/address/ID), and sort by **Priority / Upvotes** or **Newest**.
  - Report cards/rows showing ID, category badge, status badge, title, address, upvote count, and photo thumbnail.

### C. Report Detail, Status Workflow & Staff Notes
- Clicking a report opens the detail panel/drawer showing:
  - Full description, address, coordinates/pin on Leaflet map, and all uploaded photos (with zoom preview).
  - Current status + 4-stage timeline (`Received` → `Assigned` → `In Progress` → `Resolved`).
  - **Action controls:**
    - Status selector + optional **staff note** textarea → calls `PATCH /api/employee/reports/{id}/status`.
    - **Claim / Assign to me** button → calls `PATCH /api/employee/reports/{id}/assign`.
  - Optimistic or immediate UI refresh after update, with clear loading and error banners.

### D. Map Overview
- Reuse `LeafletMapComponent` (`shared/components/leaflet-map/leaflet-map.component.ts`) or extend it to display markers for queued reports, colored by status, and sync selection between the map pin and the queue list.

### E. Tests
- Unit tests (`employee-dashboard.spec.ts`, `employee-reports.service.spec.ts`) using `HttpTestingController` covering queue loading, filtering, status update, and role guard behavior.

---

## 3. Do & Don't

- **Do** match the Figma frames and existing Tailwind CSS design tokens (`bg-canvas`, `bg-surface`, `text-ink`, `bg-primary`, etc. from `styles.css`).
- **Do** use `environment.apiUrl` via `ReportsService.resolveImageUrl` / `API_BASE` — never hardcode URLs.
- **Do** keep components standalone (`standalone: true`) with Angular signals (`signal`, `computed`), matching `track-reports` and `report-issue`.
- **Don't** duplicate `AuthService` or `ReportsService` resident logic — keep resident `/reports/new` and `/dashboard/reports` untouched.
- **Don't** leave `console.log` or mock-only arrays in production code; always call the real API with proper loading/empty/error states.
