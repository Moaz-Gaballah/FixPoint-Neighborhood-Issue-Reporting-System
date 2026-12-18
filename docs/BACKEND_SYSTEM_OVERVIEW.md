# FixPoint Backend — System Overview

> **Complementary to:** [`docs/BACKEND_ARCHITECTURE.md`](./BACKEND_ARCHITECTURE.md) (module layout, migrations, Docker) and [`docs/API.md`](./API.md) (REST contract).

This document gives a professional, diagram-driven overview of the whole FixPoint backend system: its logical layers, runtime components, data flow, and the key business-process flowcharts.

---

## 1. System Context (C4 — Level 1)

The backend sits between the Angular frontend (residents, employees, admins) and external services (PostgreSQL/PostGIS, Redis, SMTP mail, Google OAuth).

```mermaid
flowchart LR
    subgraph External["External Systems"]
        DB[(PostgreSQL 18<br/>+ PostGIS)]
        REDIS[(Redis 7<br/>Cache & Rate Limit])
        SMTP[SMTP Mail Server]
        GOOGLE[Google OAuth2]
    end

    subgraph Frontend["Frontend (Angular 22.2)"]
        UI[Resident / Employee / Admin UI]
    end

    subgraph Backend["FixPoint Backend<br/>Spring Boot 4.1 (Java 21)"]
        API[REST API Layer<br/>http://localhost:8080]
    end

    UI -->|HTTPS / JSON| API
    API -->|JDBC / JPA| DB
    API -->|Redis / Lettuce| REDIS
    API -->|JavaMailSender| SMTP
    API -->|OIDC / OAuth2| GOOGLE
```

**Actors**
- **Resident** — submits reports, upvotes, views nearby reports, manages own account.
- **Employee / Governor** — works the triage queue, assigns reports, changes status, writes staff notes.
- **Admin** — creates staff, manages users/settings, views analytics, moderates problem types and contact submissions.

---

## 2. Container Diagram (C4 — Level 2)

```mermaid
flowchart TB
    subgraph Client["Client Tier"]
        browser[Web Browser<br/>Angular SPA]
    end

    subgraph API["API Tier — FixPoint Backend"]
        direction TB
        subgraph Web["Web Layer (Spring MVC)"]
            AuthC[AuthController]
            ReportC[ReportController]
            EmpC[EmployeeReportController]
            AdminC[AdminController]
            PTC[ProblemTypeController]
            ContactC[ContactController]
            HealthC[HealthController]
        end

        subgraph Svc["Service Layer (Business Logic)"]
            AuthS[AuthService]
            UserS[UserService]
            ReportS[ReportService]
            EmpS[EmployeeReportService]
            AnalyticsS[ReportAnalyticsService]
            SettingsS[SystemSettingsService]
            PTS[ProblemTypeService]
            ContactS[ContactService]
            EmailS[EmailActionService]
            PhotoS[PhotoStorageService]
            RedisGeoS[RedisGeoService]
            RateLimitS[RateLimitService]
            Sanitizer[InputSanitizer]
        end

        subgraph Sec["Security Layer"]
            Jwt[JwtService]
            JwtF[JwtAuthFilter]
            OAuth2H[OAuth2SuccessHandler]
            SecH[SecurityAuthHelper]
            LoginRM[LoginRoleMatcher]
            SecCfg[SecurityConfig]
        end
    end

    subgraph Data["Data Tier"]
        DB[(PostgreSQL + PostGIS)]
        REDIS[(Redis)]
        FS[(Local Disk<br/>uploads/reports)]
    end

    subgraph Ext["External Services"]
        SMTP[SMTP Mail]
        GOOGLE[Google OAuth2]
    end

    browser -->|REST / JSON| Web
    Web --> Svc
    Svc --> Sec
    Svc --> DB
    Svc --> REDIS
    Svc --> FS
    Svc --> SMTP
    Svc --> GOOGLE
    SecCfg --> JwtF
```

---

## 3. Layered Architecture

| Layer | Responsibility | Key Components |
|-------|---------------|----------------|
| **Presentation** | HTTP request/response, validation, rate limiting | `@RestController` classes, `@RestControllerAdvice` |
| **Security** | Authentication (JWT + OAuth2), authorization, IP extraction | `SecurityConfig`, `JwtAuthFilter`, `JwtService`, `SecurityAuthHelper` |
| **Service** | Business rules, transactions, orchestrates repositories | `ReportService`, `AuthService`, `EmployeeReportService`, … |
| **Integration** | External systems: DB, Redis, SMTP, disk, Google OAuth | JPA repositories, `StringRedisTemplate`, `JavaMailSender` |
| **Domain** | JPA entities + immutable record DTOs | `model/`, `dto/` |

---

## 4. Security Model

Authentication supports two paths:

```mermaid
flowchart TD
    Start([Client Request]) --> HasHeader{"Authorization:\nBearer <jwt>?"}
    HasHeader -- Yes --> JwtF[JwtAuthFilter]
    HasHeader -- No --> Permit[PermitAll endpoints<br/>register/login/health/...]
    JwtF --> Validate{JWT valid?}
    Validate -- No --> Clear[Clear SecurityContext<br/>stay logged out]
    Validate -- Yes --> SetAuth[Set Authentication in<br/>SecurityContextHolder]
    Clear --> Chain[chain.doFilter]
    SetAuth --> Chain
    Permit --> Chain
    Chain --> Controller[Controller Method]
    Controller --> SecExpr{@PreAuthorize /\nrole matcher?}
    SecExpr -- Denied --> Forbidden[403 Forbidden]
    SecExpr -- Allowed --> Resp[200 / 201 / 204 Response]
```

- **Stateless sessions** (`SessionCreationPolicy.STATELESS`) — no HTTP sessions.
- **Roles:** `RESIDENT`, `EMPLOYEE`, `ADMIN`.
- **Role matching:** `LoginRoleMatcher` normalizes client-supplied role strings (`USER`/`RESIDENT`, `OPERATOR`/`EMPLOYEE`, `SYSTEM_ADMIN`/`ADMIN`).

---

## 5. Key Business-Process Flowcharts

### 5.1 Resident Report Submission

```mermaid
flowchart TD
    Start([Resident submits report]) --> RateLimit[RateLimitService: checkRateLimit<br/>"report-submit" per IP]
    RateLimit -->|429| Reject[429 Too Many Requests<br/>+ Retry-After header]
    RateLimit -->|OK>OK| Sanitize[InputSanitizer: extract IP + sanitize text]
    Sanitize --> ValidateCoords[ReportService: validateCoordinates<br/>lat ∈ [-90,90], lng ∈ [-180,180]]
    ValidateCoords --> ResolvePT[Resolve active ProblemType by slug]
    ResolvePT --> CellLock[Acquire local ReentrantLock +<br/>Redis distributed cell lock (15 retries)]
    CellLock --> DupRedis{Redis GEOSEARCH<br/>within radius?}
    DupRedis -->|Found| DupPg[PostGIS ST_DWithin check<br/>(inside insert transaction)]
    DupRedis -->|Not found / empty| DupPg
    DupPg -->|Duplicate found| DupErr[409 Conflict<br/>returns duplicates[]]
    DupPg -->|No duplicate| Create[Create Report entity<br/>status=open, upvotes=1]
    Create --> StorePhotos[PhotoStorageService: validate + store photos<br/>strip EXIF/GPS metadata]
    StorePhotos --> Save[reportRepository.saveAndFlush + report_photos]
    Save --> GeoAdd{visibility == public?}
    GeoAdd -- Yes --> RedisAdd[RedisGeoService: addActiveReport]
    GeoAdd -- No --> Resp[Return ReportResponse 201 Created]
    RedisAdd --> Resp
    Reject --> End([End])
    DupErr --> End
    Resp --> End
```

### 5.2 Duplicate Detection (inside `createReport`)

```mermaid
flowchart TD
    Start([Duplicate check triggered]) --> PG{Is PostgreSQL?}
    PG -- Yes --> Advisory[pg_advisory_xact_lock<br/>(problemTypeId, cellHash)]
    PG -- No --> Haversine[Haversine in-memory fallback<br/>H2 test DB]
    Advisory --> RedisFast[Redis GEOSEARCH fast-path<br/>candidate duplicates]
    RedisFast --> PostGISAuth[PostGIS ST_DWithin authoritative check]
    PostGISAuth -->|Duplicates found| Throw[DuplicateReportException<br/>409 Conflict + duplicates[]]
    PostGISAuth -->|No duplicates| OK[Proceed to insert]
    Haversine -->|Duplicates found| Throw
    Haversine -->|No duplicates| OK
```

### 5.3 Authentication — Login & JWT Issue

```mermaid
flowchart TD
    Start([POST /auth/login]) --> RateLimit[RateLimitService: "auth-login" per IP]
    RateLimit --> FindUser[UserService.findByEmail(email)]
    FindUser -->|Not found| UseFake[Use fakeHash to prevent timing leak]
    FindUser -->|Found| CheckPwd[passwordEncoder.matches(password, hash)]
    CheckPwd -->|Wrong| Reject[401 Unauthorized]
    CheckPwd -->|Right| Active{user.isActive()?}
    Active -- No --> Reject
    Active --> Verified{emailVerified?}
    Verified -- No --> Reject[403 Forbidden: verify email first]
    Verified --> RoleCheck{requested role matches?}
    RoleCheck -- No --> Reject[403 Forbidden]
    RoleCheck -- Yes|N/A| RecordLogin[userService.recordLogin(user)]
    RecordLogin --> JwtCreate[JwtService.createToken(user)<br/>subject=userId, claim=role, TTL]
    JwtCreate --> RefreshCreate[RefreshTokenService.issue(userId)<br/>hashed token in Redis with TTL]
    RefreshCreate --> Resp[200 AuthResponse: access + refresh tokens + UserResponse]
    Reject --> End([End])
    Resp --> End
```

### 5.4 Email Verification / Password Reset (token-based)

```mermaid
flowchart TD
    Start([Request action: verify-email / reset-password]) --> Store[EmailActionService.storeToken<br/>SHA-256 hash of raw token in Redis<br/>AuthActionTokenStore with TTL]
    Store --> SendLink[Send email with link containing raw token]
    SendLink --> End1([End — email sent])

    subgraph Consume["Consumer flow (user clicks link)"]
        direction TB
        C1[POST /auth/verify-email or /auth/reset-password<br/>with raw token]
        C2[tokenStore.consume(purpose, hash(rawToken))<br/>atomic GET+DEL in Redis]
        C3{userId found?}
        C3 -- No --> C4[400 Invalid or expired token]
        C3 -- Yes --> C5[userService.getById(userId)]
        C5 --> C6[Update user: emailVerified=true OR set new password]
        C6 --> C7[200 MessageResponse]
    end
```

### 5.5 Employee Triage Queue — Status Update & Assignment

```mermaid
flowchart TD
    Start([Employee opens /api/employee/reports]) --> List[EmployeeReportService.listQueue<br/>JPA Specification filters: category, status, governorate, search, assignedToMe]
    List --> Page[Paginated Page<ReportResponse><br/>headers X-Total-Count, X-Page, X-Page-Size]
    Page --> Action{Employee action}
    Action -->|Change status| StatusUpd[PATCH /{id}/status<br/>updateStatus(id, status, note, actorId)]
    Action -->|Assign report| Assign[PATCH /{id}/assign<br/>assignReport(id, assigneeId, actorId, isAdmin)]
    StatusUpd --> SaveStatus[reportRepository.save<br/>+ create ReportNote if note present]
    SaveStatus --> GeoSync{status active for duplicates?}
    GeoSync -- Yes --> RedisAdd[RedisGeoService.addActiveReport]
    GeoSync -- No --> RedisRem[RedisGeoService.removeReport]
    RedisAdd --> RespS[200 ReportResponse]
    RedisRem --> RespS
    Assign --> CheckRole{assignee is EMPLOYEE/ADMIN?}
    CheckRole -- No --> Reject[400 Bad Request]
    CheckRole -- Yes --> SaveAssign[reportRepository.save<br/>set status open → in_progress]
    SaveAssign --> RespA[200 ReportResponse]
    Reject --> End([End])
    RespS --> End
    RespA --> End
```

### 5.6 Admin Operations

```mermaid
flowchart TD
    subgraph UserMgmt["User Management"]
        U1[POST /api/admin/users — createStaff<br/>Role ∈ {ADMIN, EMPLOYEE}, emailVerified=true]
        U2[GET /api/admin/users — listUsers filtered by role/active]
        U3[PATCH /api/admin/users/{id}/status — activate/deactivate]
    end

    subgraph Settings["System Settings"]
        S1[GET /api/admin/settings — getSettings (singleton id=1)]
        S2[PUT /api/admin/settings — updateSettings<br/>duplicateRadiusMeters, SLA hours]
    end

    subgraph Analytics["Analytics"]
        A1[GET /api/admin/analytics — getAnalytics<br/>countsByStatus, countsByCategory,<br/>averageResolutionHours, topUpvotedOpen]
    end

    subgraph ProblemTypes["Problem Types"]
        P1[GET /api/admin/problem-types — listAll]
        P2[POST /api/admin/problem-types — create]
        P3[PUT /api/admin/problem-types/{id} — update]
        P4[PATCH/DELETE /api/admin/problem-types/{id}/deactivate — deactivate]
    end

    subgraph Contact["Contact Submissions"]
        C1[GET /api/admin/contact — listSubmissions (handled filter)]
        C2[PATCH /api/admin/contact/{id}/handled — markHandled]
    end

    UserMgmt --> AdminResp[200 / 201 / 204]
    Settings --> AdminResp
    Analytics --> AdminResp
    ProblemTypes --> AdminResp
    Contact --> AdminResp
```

### 5.7 Photo Upload & Storage

```mermaid
flowchart TD
    Start([Multipart file upload]) --> Count{<= MAX_PHOTOS (5)?}
    Count -- No --> Err1[400 Too many photos]
    Count -- Yes --> Size{<= MAX_PHOTO_BYTES (5MB)?}
    Size -- No --> Err2[400 Photo too large]
    Size -- Yes --> Detect[detectMagicBytes: JPG/PNG/WebP?]
    Detect -- Unknown --> Err3[400 Invalid image type]
    Detect -- Known --> Strip[stripExifMetadata: strip EXIF/GPS/XMP]
    Strip --> Store[Files.write to uploads/reports/<uuid>.<ext>]
    Store --> PathCheck{path stays within<br/>uploadRoot?}
    PathCheck -- No --> Err4[400 Invalid storage path]
    PathCheck -- Yes --> StoredPhoto[StoredPhoto record: key, mimeType, size]
    StoredPhoto --> Resp[Return photo URLs to controller]
```

---

## 6. Data Flow — Report Lifecycle

```
Resident submits report
        │
        ▼
┌───────────────┐
│ ReportService │──── createReport()
└───────┬───────┘
        │ validates coordinates
        ▼
┌───────────────┐     ┌──────────────────┐
│ ProblemType   │────►│ Redis GEO fast   │◄──┐
│ Service       │     │ path (candidate) │   │
└───────┬───────┘     └──────────┬───────┘
        │ authoritative check   │
        ▼                         │
┌───────────────┐     ┌──────────▼───────┐
│ PostGIS       │────►│ ST_DWithin within│
│ (DB)          │     │ radiusMeters     │
└───────┬───────┘     └──────────┬───────┘
        │ no duplicate?          │ duplicate?
        ▼                        ▼
┌───────────────┐     ┌──────────────────┐
│ Save Report   │     │ 409 Conflict     │
│ + photos      │     │ duplicates[]     │
└───────┬───────┘     └──────────────────┘
        │
        ▼
┌───────────────┐
│ visibility==public? │
└───────┬───────┘
        │ yes
        ▼
┌───────────────┐
│ RedisGeoService │──── addActiveReport
└───────────────┘
        │
        ▼
   201 Created + ReportResponse
```

---

## 7. Technology Stack

| Concern | Technology | Version |
|---------|-----------|---------|
| Language | Java | 21 |
| Framework | Spring Boot | 4.1 |
| Web | Spring MVC (webmvc) | — |
| Security | Spring Security + JWT (jjwt) + OAuth2 | — |
| Data Access | Spring Data JPA + Hibernate | — |
| Database | PostgreSQL 18 + PostGIS | — |
| Migrations | Flyway | — |
| Cache / Rate Limit / Geo | Redis 7 | — |
| Mail | Spring Mail (JavaMailSender) | — |
| Build | Maven (mvnw) | — |
| Container | Docker / Docker Compose | — |

---

## 8. Configuration Entry Points

All backend behaviour is driven by `backend/.env` (see `docs/CONFIGURATION.md` for the full list). Key categories:

| Category | Example properties |
|----------|-------------------|
| Database | `DB_URL`, `DB_USER`, `DB_PASSWORD` |
| Redis | `REDIS_HOST`, `REDIS_PORT` |
| JWT | `fixpoint.jwt.secret`, `fixpoint.jwt.ttl-minutes` |
| Mail | `fixpoint.mail-from`, `MAIL_HOST`, … |
| OAuth | `fixpoint.frontend-url`, `GOOGLE_CLIENT_ID`, … |
| Admin seed | `FIXPOINT_ADMIN_EMAIL`, `FIXPOINT_ADMIN_PASSWORD` |
| Reports | `fixpoint.reports.upload-dir`, `fixpoint.reports.duplicate-radius-meters` |
| CORS | `fixpoint.cors.allowed-origins` |
| Auth TTL | `fixpoint.auth.verification-token-ttl-hours`, `fixpoint.auth.password-reset-token-ttl-minutes`, `fixpoint.auth.refresh-token-ttl-days` |

---

## 9. Deployment

Local (Docker Compose — recommended):

```bash
docker compose up --build
# Backend API  → http://localhost:8080
# Swagger UI   → http://localhost:8080/swagger-ui.html
# Frontend     → http://localhost:4200
```

Services started:
- `db` — `postgis/postgis:16-3.4-alpine` (PostgreSQL + PostGIS)
- `redis` — `redis:7-alpine`
- `backend` — Spring Boot app (`./Dockerfile`)
- `frontend` — Angular build served by Nginx (`./Dockerfile`, proxies `/api`, `/auth`, `/admin`, `/oauth2`, `/login` to `backend`)

---

## 10. Related Documents

| Document | Purpose |
|----------|---------|
| [`docs/BACKEND_ARCHITECTURE.md`](./BACKEND_ARCHITECTURE.md) | Module layout, Flyway migrations, duplicate detection, Docker |
| [`docs/API.md`](./API.md) | Full REST API contract (Auth, Reports, Employee, Admin) |
| [`docs/AUTHENTICATION.md`](./AUTHENTICATION.md) | Email verification & password reset flow |
| [`docs/CONFIGURATION.md`](./CONFIGURATION.md) | All environment variables, email providers, OAuth, production checklist |
| [`docs/EMAIL_SETUP.md`](./EMAIL_SETUP.md) | SMTP configuration guide |

---
