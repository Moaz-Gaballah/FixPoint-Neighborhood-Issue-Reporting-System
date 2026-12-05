# Frontend Guide — Person 3 (Admin Dashboard, System Control & WCAG)

> **Role:** Build the Admin dashboard and full system control UI from the Figma frames, and lead the WCAG 2.1 Level AA accessibility pass.  
> **Goal:** Admins can monitor system metrics, manage issue types, manage users/staff, configure rules/SLA targets, review contact messages, and every screen passes accessibility checks.

---

## 1. Files & Directories You Own

```text
frontend/src/app/
├── core/services/admin.service.ts     # HTTP client for /api/admin/* and /admin/users
└── features/admin/
    ├── admin-dashboard.ts
    ├── admin-dashboard.html
    ├── admin-dashboard.spec.ts
    └── components/                    # Overview analytics, Issue Types CRUD, Users/Staff, Settings, Contact Inbox
```

Shared files you may update (coordinate with P2):
- `frontend/src/app/app.routes.ts` (register `/admin` lazy-loaded routes protected by `roleGuard(['ADMIN'])`)

---

## 2. Tasks & Requirements

### A. Admin Overview & Analytics (per Figma frames)
- Connect to `GET /api/admin/analytics`.
- Display key metrics: total reports, open vs. resolved counts, breakdown by category, average resolution time, and top-upvoted active issues.
- Provide quick navigation tabs/sidebar between **Overview**, **Issue Types**, **Users & Staff**, **System Rules**, and **Contact Inbox**.

### B. Issue Types Management (CRUD)
- Connect to `GET /api/admin/problem-types` (and `GET /api/problem-types`), `POST /api/admin/problem-types`, `PUT /api/admin/problem-types/{id}`, `PATCH /api/admin/problem-types/{id}/deactivate`, `DELETE /api/admin/problem-types/{id}`.
- Allow admin to create new categories (name, slug, description, icon), edit existing ones, and toggle active/inactive state.

### C. User & Staff Management
- Connect to `GET /api/admin/users`, `POST /admin/users` (create Employee/Governor or Admin staff account), and `PATCH /api/admin/users/{id}/status` (activate/deactivate).
- Include role filter (`RESIDENT`, `EMPLOYEE`, `ADMIN`) and inline form validation matching `CreateStaffRequest`.

### D. System Rules & Contact Inbox
- **System Rules / SLA:** Connect to `GET /api/admin/settings` and `PUT /api/admin/settings` to configure response-time targets and duplicate radius.
- **Contact Inbox:** Connect to `GET /api/admin/contact` and `PATCH /api/admin/contact/{id}/handled` so admins can view and mark resident inquiries as handled.

### E. WCAG 2.1 Level AA Accessibility & UI Polish
- Audit all new and existing pages (including P2's Employee dashboard):
  - Proper heading hierarchy (`h1` → `h2` → `h3`), landmark roles (`main`, `nav`, `aside`), and skip-to-content link.
  - All buttons/inputs have visible focus rings (`focus-visible:ring-2`), accessible names (`aria-label` / `<label for>`), and `>= 44px` touch targets on mobile.
  - Status badges and text meet 4.5:1 contrast ratio.
  - Full keyboard navigation (Tab, Enter, Escape to close modals/drawers).
- Document the accessibility check results for the final presentation/report.

### F. Tests
- Unit tests (`admin-dashboard.spec.ts`, `admin.service.spec.ts`) using `HttpTestingController` covering analytics load, problem type CRUD, user creation/status toggle, and contact resolution.

---

## 3. Do & Don't

- **Do** reuse the project's existing design tokens (`styles.css`) and standalone Angular signals pattern.
- **Do** handle `400`/`403`/`409` API errors cleanly with inline `role="alert"` messages.
- **Do** test mobile (375px) and desktop (1280px) layouts — no horizontal overflow.
- **Don't** edit P1's backend files or P2's `features/employee/` files directly — report API or UI issues via PR comments.
- **Don't** ship placeholder buttons or non-functional tabs; every control in the Figma frame must wire to a real endpoint or clearly reflect backend state.
