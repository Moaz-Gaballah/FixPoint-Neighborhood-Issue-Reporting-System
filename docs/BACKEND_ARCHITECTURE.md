# FixPoint Backend Architecture

Spring Boot 4.1 (Java 21) REST API backed by PostgreSQL + PostGIS, Redis, and Flyway migrations.

---

## 1. Feature-Based Module Layout (`com.example.backend`)

Every feature owns its own directory with `controller/`, `service/`, `model/`, `repository/`, and `dto/` subpackages:

```text
com.example.backend/
├── BackendApplication.java
├── admin/          # Admin dashboard, system settings, and admin seeding
│   ├── config/     (AdminSeeder)
│   ├── controller/ (AdminController)
│   ├── dto/        (AdminAnalyticsResponse, SystemSettingsDto)
│   ├── model/      (SystemSettings)
│   ├── repository/ (SystemSettingsRepository)
│   └── service/    (SystemSettingsService)
├── auth/           # Registration, login, verification, password reset, OAuth2
│   ├── controller/ (AuthController)
│   ├── dto/        (AuthResponse, EmailRequest, LoginRequest, RegisterRequest, ResetPasswordRequest, TokenRequest)
│   ├── security/   (LoginRoleMatcher, OAuth2SuccessHandler)
│   └── service/    (AuthActionTokenStore, AuthService, EmailActionService)
├── common/         # Shared security, rate limiting, sanitization, exceptions, health
│   ├── config/     (PasswordConfig, SecurityConfig)
│   ├── controller/ (HealthController)
│   ├── dto/        (MessageResponse)
│   ├── exception/  (ApiException, ApiExceptionHandler, RateLimitExceededException)
│   ├── security/   (JwtAuthFilter, JwtService, SecurityAuthHelper)
│   └── service/    (InputSanitizer, RateLimitService)
├── contact/        # Resident contact form & admin inbox
│   ├── controller/ (ContactController)
│   ├── dto/        (ContactRequest, ContactSubmissionResponse)
│   ├── model/      (ContactSubmission)
│   ├── repository/ (ContactSubmissionRepository)
│   └── service/    (ContactService)
├── problemtype/    # Issue categories CRUD
│   ├── controller/ (ProblemTypeController)
│   ├── dto/        (ProblemTypeRequest, ProblemTypeResponse)
│   ├── model/      (ProblemType)
│   ├── repository/ (ProblemTypeRepository)
│   └── service/    (ProblemTypeService)
├── report/         # Resident reporting, duplicate detection, employee triage, analytics
│   ├── controller/ (ReportController, EmployeeReportController)
│   ├── dto/        (AssignReportRequest, CreateReportRequest, NearbyReportResponse, ReportNoteResponse, ReportResponse, UpdateReportStatusRequest)
│   ├── exception/  (DuplicateReportException)
│   ├── model/      (Report, ReportNote, ReportPhoto, ReportStatus, ReportUpvote, ReportVisibility)
│   ├── repository/ (ReportNoteRepository, ReportPhotoRepository, ReportRepository, ReportUpvoteRepository)
│   └── service/    (EmployeeReportService, PhotoStorageService, RedisGeoService, ReportAnalyticsService, ReportService)
└── user/           # User entity, roles, and staff/user management
    ├── dto/        (CreateStaffRequest, UpdateUserStatusRequest, UserResponse)
    ├── model/      (Role, User)
    ├── repository/ (UserRepository)
    └── service/    (UserService)
```

---

## 2. Doxygen Documentation

All backend controllers, services, security filters, and exception handlers are documented with Doxygen/Javadoc comments (`@param`, `@return`). To generate HTML documentation:

```bash
cd backend && doxygen Doxyfile
# Output → backend/target/doxygen/html/index.html
```

---

## 3. Database & Migrations (`src/main/resources/db/migration`)

Managed by **Flyway** (`ddl-auto: validate` in Hibernate):
- `V1__init.sql` — `users` table and roles (`RESIDENT`, `EMPLOYEE`, `ADMIN`)
- `V2__add_governorate_filed_to_users_table.sql` — `governorate` column on `users`
- `V4__create_problem_types_and_reports.sql` — `problem_types`, `reports` (with PostGIS `geography(Point, 4326)` + `GIST` index + sync trigger), `report_photos`, `report_upvotes`, `contact_submissions`
- `V5__seed_problem_types.sql` — default categories (`pothole`, `streetlight`, `garbage`, `water_leak`, `graffiti`, `other`)
- `V6__report_notes_assignment_and_settings.sql` — `assigned_to` & `resolved_at` on `reports`, `report_notes`, and `system_settings`

---

## 4. Running via Docker (`db`, `redis`, `backend`)

```bash
docker compose up --build
```

- Starts `db` (`postgis/postgis:16-3.4-alpine`), `redis` (`redis:7-alpine`), and `backend` (`http://localhost:8080`).
- To also build and serve the Angular frontend container via Nginx, run: `docker compose --profile full up --build`.
