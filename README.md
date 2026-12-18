# FixPoint — Neighborhood Issue Reporting System

A platform for residents to report neighborhood issues (potholes, broken streetlights, etc.) and track their resolution.

**Stack:** Angular 22.2 · Spring Boot 4.1 · PostgreSQL 18 · Redis · JWT + Google OAuth

## Prerequisites

| Tool | Version |
|------|---------|
| Node.js | LTS (22+) |
| Angular CLI | `npm i -g @angular/cli@22.2` |
| JDK | 21+ |
| PostgreSQL | 18 |
| Redis | 7+ |

## Quick Start

### Docker

```bash
cp .env.example .env
docker compose up --build
```

- App → http://localhost:4200
- API → http://localhost:8080
- Swagger → http://localhost:8080/swagger-ui.html

### Local Development

**1. Database**

```bash
psql -U postgres -c "CREATE USER admin WITH PASSWORD '12345';"
psql -U postgres -c "CREATE DATABASE fixpoint_db OWNER admin;"
```

**2. Backend**

```bash
cd backend
cp .env.example .env
./mvnw spring-boot:run
```

- API → http://localhost:8080
- Swagger → http://localhost:8080/swagger-ui.html

**3. Frontend**

```bash
cd frontend
npm ci
ng serve -o
```

- App → http://localhost:4200

**4. Redis** (must be running before the backend starts)

```bash
redis-server
# or: sudo systemctl start redis
redis-cli ping  # → PONG
```

## Environment Variables

Copy `backend/.env.example` to `backend/.env` and set:

| Variable | Required | Default |
|----------|----------|---------|
| `DB_URL` | Yes | `jdbc:postgresql://localhost:5432/fixpoint_db` |
| `DB_USER` | Yes | `admin` |
| `DB_PASSWORD` | Yes | `12345` |
| `REDIS_HOST` | No | `localhost` |
| `REDIS_PORT` | No | `6379` |
| `JWT_SECRET` | Prod only | dev default |
| `JWT_TTL_MINUTES` | No | `15` |
| `REFRESH_TOKEN_TTL_DAYS` | No | `30` |
| `MAIL_HOST` | For email | — |
| `GOOGLE_CLIENT_ID` | For OAuth | — |
| `FRONTEND_URL` | Prod only | `http://localhost:4200` |

See [docs/CONFIGURATION.md](docs/CONFIGURATION.md) for full details.

## Admin Account

Set `FIXPOINT_ADMIN_EMAIL` and `FIXPOINT_ADMIN_PASSWORD` in `.env` before first run. The seeder creates the admin account on startup.

## Docs

- [docs/API.md](docs/API.md) — REST API contract (Auth, Reports, Employee/Governor, Admin)
- [docs/BACKEND_ARCHITECTURE.md](docs/BACKEND_ARCHITECTURE.md) — backend module layout, migrations, caching, Docker setup
- [docs/AUTHENTICATION.md](docs/AUTHENTICATION.md) — token refresh, email verification & password reset flow
- [docs/CONFIGURATION.md](docs/CONFIGURATION.md) — environment variables, email providers, OAuth, production setup
- [docs/EMAIL_SETUP.md](docs/EMAIL_SETUP.md) — SMTP configuration guide
