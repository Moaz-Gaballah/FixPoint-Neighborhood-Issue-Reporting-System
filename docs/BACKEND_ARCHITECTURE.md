# FixPoint Backend Architecture

Spring Boot 4.1 (Java 21) REST API backed by PostgreSQL + PostGIS, Redis, and Flyway migrations.

---

## 1. Module & Package Layout (`com.example.backend`)

| Package / Class | Responsibility |
|---|---|
| `config/` | `SecurityConfig` (JWT + OAuth2 + CORS + role rules), `AdminSeeder`, `PasswordConfig` |
| `security/` | `JwtService`, `JwtAuthFilter`, `OAuth2SuccessHandler`, `LoginRoleMatcher`, `SecurityAuthHelper` |
| `controller/` | Thin HTTP controllers (`AuthController`, `ReportController`, `EmployeeReportController`, `AdminController`, `ProblemTypeController`, `ContactController`, `HealthController`) |
| `service/` | Focused business services: |
| ↳ `AuthService`, `UserService`, `EmailActionService`, `AuthActionTokenStore` | Registration, login, email verification, password reset, user/staff management |
| ↳ `ReportService` | Resident report submission, PostGIS/Redis duplicate detection, upvoting, resident listing |
| ↳ `EmployeeReportService` | Governor/Employee triage queue, assignment, status transitions, staff notes |
| ↳ `ReportAnalyticsService` | Admin dashboard metrics (counts by status/category, average resolution time, top open issues) |
| ↳ `SystemSettingsService` | Singleton system rules (`duplicateRadiusMeters`, SLA hours per category) |
| ↳ `ProblemTypeService`, `ContactService` | Issue category CRUD and resident contact inbox |
| ↳ `PhotoStorageService` | Magic-byte validation, EXIF/GPS stripping, disk storage |
| ↳ `RedisGeoService`, `RateLimitService`, `InputSanitizer` | Redis GEO fast-path, Redis + fallback rate limiting (`429` + `Retry-After`), input/IP sanitization |
| `model/` & `repository/` | JPA entities and Spring Data JPA repositories |
| `dto/` | Immutable Java `record` DTOs with `@JsonIgnoreProperties(ignoreUnknown = false)` |
| `exception/` | `ApiException`, `DuplicateReportException`, `RateLimitExceededException`, `ApiExceptionHandler` |

---

## 2. Database & Migrations (`src/main/resources/db/migration`)

Managed by **Flyway** (`ddl-auto: validate` in Hibernate):
- `V1__init.sql` — `users` table and roles (`RESIDENT`, `EMPLOYEE`, `ADMIN`)
- `V2__add_governorate_filed_to_users_table.sql` — `governorate` column on `users`
- `V4__create_problem_types_and_reports.sql` — `problem_types`, `reports` (with PostGIS `geography(Point, 4326)` + `GIST` index + sync trigger), `report_photos`, `report_upvotes`, `contact_submissions`
- `V5__seed_problem_types.sql` — default categories (`pothole`, `streetlight`, `garbage`, `water_leak`, `graffiti`, `other`)
- `V6__report_notes_assignment_and_settings.sql` — `assigned_to` & `resolved_at` on `reports`, `report_notes`, and `system_settings`

---

## 3. Duplicate Detection & Caching

1. **Cell Locking:** Local `ReentrantLock` + Redis distributed cell lock prevents concurrent duplicate inserts.
2. **Redis GEO (`RedisGeoService`):** Fast-path candidate lookup for active public reports within radius.
3. **PostGIS (`ReportRepository`):** Authoritative `ST_DWithin` check inside the insert transaction (falls back to Haversine in H2 tests).
4. **Rate Limiting (`RateLimitService`):** Redis-backed fixed window with automatic in-memory fallback when Redis is unavailable; returns `429 Too Many Requests` with `Retry-After`.

---

## 4. Running via Docker (`db`, `redis`, `backend`)

```bash
docker compose up --build
```

- Starts `db` (`postgis/postgis:16-3.4-alpine`), `redis` (`redis:7-alpine`), and `backend` (`http://localhost:8080`).
- To also build and serve the Angular frontend container via Nginx, run: `docker compose --profile full up --build`.
