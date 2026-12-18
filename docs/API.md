# FixPoint REST API Reference

Base URL: `http://localhost:8080` (or via Nginx proxy on `http://localhost:4200`).  
Protected endpoints require `Authorization: Bearer <jwt>`.  
Rate-limited endpoints return `429 Too Many Requests` with a `Retry-After` header (seconds).

---

## 1. Authentication (`/auth`)

| Method | Path | Auth | Rate Limit | Description |
|---|---|---|---|---|
| `POST` | `/auth/register` | Public | 10 / min | Register resident account |
| `POST` | `/auth/login` | Public | 15 / min | Login → `{ accessToken, tokenType, expiresInSeconds, refreshToken, refreshExpiresInSeconds, userResponse }` |
| `POST` | `/auth/refresh` | Public | 30 / min | Exchange `{ refreshToken }` for a new access token and rotated refresh token |
| `POST` | `/auth/logout` | Public | — | Revoke the active refresh token (`{ refreshToken }`) |
| `POST` | `/auth/verify-email` | Public | — | Verify email token |
| `POST` | `/auth/resend-verification` | Public | 5 / 5 min | Resend verification email |
| `POST` | `/auth/forgot-password` | Public | 5 / 5 min | Request password reset email |
| `POST` | `/auth/reset-password` | Public | — | Reset password with token and revoke active refresh tokens |
| `GET` | `/auth/me` | Authenticated | — | Current user profile (`UserResponse`) |

Access JWTs default to 15 minutes (`JWT_TTL_MINUTES`). Refresh tokens default to 30 days (`REFRESH_TOKEN_TTL_DAYS`), are stored hashed in Redis, and rotate on every `/auth/refresh` call; only the latest token is current, while a superseded token remains usable for a 60-second grace window so concurrent tabs do not sign each other out. Password reset and admin deactivation revoke all refresh tokens. Google sign-in redirects to `/auth/callback?token=<jwt>&refreshToken=<refresh-token>`.

---

## 2. Resident Reports (`/api/reports`)

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/reports` | Optional/Resident | Create report (`application/json` or `multipart/form-data` with `photos`). Returns `409` with `duplicates[]` if similar open report exists within radius unless `force=true`. |
| `GET` | `/api/reports` | Authenticated | Resident's own reports + upvoted reports (`status`, `category`, `bbox`, `mine`, `page`, `size`). |
| `GET` | `/api/reports/nearby` | Public | Nearby open/in-progress public reports (`latitude`, `longitude`, `radius`, `category`). |
| `GET` | `/api/reports/{id}` | Public/Owner | Single report details. |
| `POST` | `/api/reports/{id}/upvote` | Public/Resident | Upvote a public report (forbidden on own report). |
| `GET` | `/api/reports/photos/{storageKey}` | Public/Owner | Fetch uploaded photo bytes. |

---

## 3. Employee / Governor Queue (`/api/employee/reports`)

Requires `ROLE_EMPLOYEE` or `ROLE_ADMIN`.

| Method | Path | Params / Body | Description |
|---|---|---|---|
| `GET` | `/api/employee/reports` | `category`, `status`, `governorate`, `search`, `assignedToMe`, `sort` (`priority` \| `newest`), `page`, `size` | Paginated triage queue (`X-Total-Count`, `X-Page`, `X-Page-Size` headers). |
| `GET` | `/api/employee/reports/{id}` | — | Full report detail including `notes[]` and `assignedToId`/`assignedToName`. |
| `PATCH` | `/api/employee/reports/{id}/status` | `{ status, note? }` | Update status (`received` \| `assigned` \| `in_progress` \| `resolved` \| `rejected`) and optionally append a staff note. |
| `PATCH` | `/api/employee/reports/{id}/assign` | `{ assigneeId? }` | Claim report for self (if `assigneeId` omitted) or assign to a staff user (Admin). |

---

## 4. Admin System Control (`/api/admin/*`, `/admin/users`)

Requires `ROLE_ADMIN`.

| Method | Path | Body / Params | Description |
|---|---|---|---|
| `GET` | `/api/admin/analytics` | — | `{ totalReports, countsByStatus, countsByCategory, averageResolutionHours, topUpvotedOpen }` |
| `GET` | `/api/admin/users` | `role?`, `active?` | List users (`UserResponse[]` including `isActive`). |
| `POST` | `/api/admin/users` (and `/admin/users`) | `{ fullName, email, password, phone?, governorate?, role }` | Create `EMPLOYEE` or `ADMIN` staff account. |
| `PATCH` | `/api/admin/users/{id}/status` | `{ active: boolean }` | Activate or deactivate a user account. |
| `GET` | `/api/admin/settings` | — | `{ duplicateRadiusMeters, slaHoursDefault, slaHoursByCategory }` |
| `PUT` | `/api/admin/settings` | `{ duplicateRadiusMeters, slaHoursDefault, slaHoursByCategory }` | Update duplicate detection radius and SLA targets. |
| `PATCH` | `/api/admin/reports/{id}/status` | `{ status, note? }` | Update report status and optionally append a note. |
| `GET` | `/api/admin/problem-types` | — | List all problem types (active & inactive). |
| `POST` | `/api/admin/problem-types` | `{ slug, name, description?, icon?, active? }` | Create problem type. |
| `PUT` | `/api/admin/problem-types/{id}` | `{ slug, name, description?, icon?, active? }` | Update problem type. |
| `PATCH` | `/api/admin/problem-types/{id}/deactivate` | — | Deactivate problem type. |
| `DELETE` | `/api/admin/problem-types/{id}` | — | Delete unused problem type. |
| `GET` | `/api/admin/contact` | — | List contact form submissions. |
| `PATCH` | `/api/admin/contact/{id}/handled` | — | Mark contact submission as handled. |
