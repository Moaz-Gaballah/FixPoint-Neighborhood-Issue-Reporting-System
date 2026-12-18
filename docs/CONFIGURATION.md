# FixPoint Configuration Guide

This guide explains how to configure FixPoint for different environments.

## Table of Contents
1. [Quick Start (Development)](#quick-start-development)
2. [Email Configuration](#email-configuration)
3. [JWT Secret](#jwt-secret)
4. [Google OAuth Setup](#google-oauth-setup)
5. [Production Deployment](#production-deployment)
6. [Environment Variables Reference](#environment-variables-reference)

---

## Quick Start (Development)

### 1. Backend Setup

Copy the environment template:
```bash
cd backend
cp .env.example .env
```

Edit `.env` and configure:
- Database credentials (already set for local development)
- Email service (see [Email Configuration](#email-configuration))
- JWT secret (dev default is okay for local testing)

### 2. Frontend Setup

The frontend environment files are already created:
- `src/environments/environment.ts` - Development (localhost:8080)
- `src/environments/environment.staging.ts` - Staging
- `src/environments/environment.prod.ts` - Production

For development, no changes needed! The app will use `localhost:8080` automatically.

---

## Email Configuration

Email is used for:
- Account verification emails
- Password reset emails
- Admin notifications

### Option 1: Mailtrap (Recommended for Development)

[Mailtrap](https://mailtrap.io) is a fake SMTP server perfect for testing.

1. Sign up at https://mailtrap.io (free tier available)
2. Get your credentials from the inbox settings
3. Update `.env`:
```env
MAIL_HOST=sandbox.smtp.mailtrap.io
MAIL_PORT=2525
MAIL_USERNAME=your-mailtrap-username
MAIL_PASSWORD=your-mailtrap-password
MAIL_FROM=noreply@fixpoint.local
```

### Option 2: Gmail (For Testing or Small Scale)

1. Enable 2-Factor Authentication on your Google account
2. Generate an App Password:
   - Go to: https://myaccount.google.com/apppasswords
   - Select "Mail" and your device
   - Copy the 16-character password

3. Update `.env`:
```env
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_USERNAME=your-email@gmail.com
MAIL_PASSWORD=your-16-char-app-password
MAIL_FROM=your-email@gmail.com
```

### Option 3: SendGrid (Recommended for Production)

1. Sign up at https://sendgrid.com
2. Create an API key
3. Update `.env`:
```env
MAIL_HOST=smtp.sendgrid.net
MAIL_PORT=587
MAIL_USERNAME=apikey
MAIL_PASSWORD=your-sendgrid-api-key
MAIL_FROM=noreply@yourdomain.com
```

### Option 4: AWS SES (Production - Most Reliable)

1. Set up AWS SES in your region
2. Verify your domain
3. Create SMTP credentials
4. Update `.env`:
```env
MAIL_HOST=email-smtp.us-east-1.amazonaws.com
MAIL_PORT=587
MAIL_USERNAME=your-aws-smtp-username
MAIL_PASSWORD=your-aws-smtp-password
MAIL_FROM=noreply@yourdomain.com
```

---

## JWT Secret

The JWT secret is used to sign authentication tokens.

### Development
The default in `.env` is fine for local testing:
```env
JWT_SECRET=dev-only-secret-change-me-in-production-at-least-32-characters
```

### Production
**CRITICAL:** Generate a secure random string:

```bash
# Generate a secure secret (Linux/Mac)
openssl rand -base64 32

# Or use this Python one-liner
python3 -c "import secrets; print(secrets.token_urlsafe(32))"

# Or use Node.js
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Update `.env`:
```env
JWT_SECRET=your-generated-secure-random-string-here
```

---

## Google OAuth Setup

Google Sign-In is optional. If you don't need it, leave the credentials empty.

### Setup Steps

1. **Create a Google Cloud Project**
   - Go to: https://console.cloud.google.com
   - Create a new project or select existing

2. **Enable Google+ API**
   - Navigate to "APIs & Services" → "Library"
   - Search for "Google+ API" and enable it

3. **Create OAuth Credentials**
   - Go to "APIs & Services" → "Credentials"
   - Click "Create Credentials" → "OAuth client ID"
   - Application type: "Web application"
   - Name: "FixPoint"

4. **Configure Authorized URLs**
   
   **Authorized JavaScript origins:**
   ```
   http://localhost:4200
   https://yourdomain.com
   ```
   
   **Authorized redirect URIs:**
   ```
   http://localhost:8080/login/oauth2/code/google
   http://localhost:4200/login/oauth2/code/google
   https://yourdomain.com/login/oauth2/code/google
   ```
   The backend derives `{baseUrl}` from the incoming request, so the exact
   scheme, host, and port the browser uses must be registered here. Port 4200
   applies when the app is reached through the Docker/Nginx frontend proxy.

5. **Copy Credentials**
   - Copy the Client ID and Client Secret
   - Update `.env`:
   ```env
   GOOGLE_CLIENT_ID=123456789-abcdefghijk.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=GOCSPX-your-secret-here
   ```

---

## Production Deployment

### Backend

1. **Set Environment Variables**
   On your production server, set these variables:
   ```bash
   export DB_URL=jdbc:postgresql://your-db-host:5432/fixpoint_db
   export DB_USER=your-db-user
   export DB_PASSWORD=your-secure-password
   export REDIS_HOST=your-redis-host
   export REDIS_PORT=6379
   export MAIL_HOST=your-mail-host
   export MAIL_USERNAME=your-mail-username
   export MAIL_PASSWORD=your-mail-password
   export JWT_SECRET=your-secure-jwt-secret
   export FRONTEND_URL=https://yourdomain.com
   export CORS_ORIGINS=https://yourdomain.com
   ```

2. **Build and Run**
   ```bash
   cd backend
   ./mvnw clean package -DskipTests
   java -jar target/backend-0.0.1-SNAPSHOT.jar --spring.profiles.active=prod
   ```

### Frontend

1. **API URL**
   `environment.prod.ts` sets `apiUrl: ''`, so the browser calls `/api`, `/auth`,
   `/admin`, and `/oauth2` on the same origin. The bundled `nginx.conf` proxies
   those paths to `backend:8080`. If the API lives on another origin, set
   `apiUrl: 'https://api.yourdomain.com'` instead.

2. **Build for Production**
   ```bash
   cd frontend
   npm ci
   npx ng build --configuration production
   ```

3. **Deploy**
   The built files in `dist/frontend/browser/` can be served by Nginx (see
   `frontend/nginx.conf`), or deployed to any static host if `apiUrl` points at the API.

---

## Environment Variables Reference

### Required for Production

| Variable | Description | Example |
|----------|-------------|---------|
| `DB_URL` | PostgreSQL database URL | `jdbc:postgresql://localhost:5432/fixpoint_db` |
| `DB_USER` | Database username | `admin` |
| `DB_PASSWORD` | Database password | `securePassword123` |
| `REDIS_HOST` | Redis host | `localhost` |
| `REDIS_PORT` | Redis port | `6379` |
| `MAIL_HOST` | SMTP server host | `smtp.gmail.com` |
| `MAIL_PORT` | SMTP server port | `587` |
| `MAIL_USERNAME` | SMTP username | `user@example.com` |
| `MAIL_PASSWORD` | SMTP password | `appPassword` |
| `JWT_SECRET` | JWT signing secret (32+ chars) | `generated-secure-random-string` |
| `JWT_TTL_MINUTES` | Access token (JWT) lifetime in minutes | `15` |
| `FRONTEND_URL` | Frontend URL for CORS | `http://localhost:4200` |
| `CORS_ORIGINS` | Allowed CORS origins | `http://localhost:4200` |

### Optional

| Variable | Description | Default |
|----------|-------------|---------|
| `MAIL_FROM` | From email address | `${MAIL_USERNAME}` |
| `MAIL_SMTP_AUTH` | Enable SMTP auth | `true` |
| `MAIL_SMTP_STARTTLS` | Enable STARTTLS | `true` |
| `JWT_TTL_MINUTES` | Access token (JWT) lifetime in minutes | `15` |
| `REFRESH_TOKEN_TTL_DAYS` | Refresh token lifetime in days | `30` |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID | _(empty)_ |
| `GOOGLE_CLIENT_SECRET` | Google OAuth secret | _(empty)_ |
| `FIXPOINT_ADMIN_EMAIL` | Auto-create admin email | _(empty)_ |
| `FIXPOINT_ADMIN_PASSWORD` | Auto-create admin password | _(empty)_ |
| `VERIFICATION_TOKEN_TTL_HOURS` | Email verification expiry | `24` |
| `PASSWORD_RESET_TOKEN_TTL_MINUTES` | Password reset expiry | `60` |

---

## Troubleshooting

### Email not sending
1. Check SMTP credentials are correct
2. Verify SMTP host and port
3. Check if your email provider requires app-specific passwords
4. Review backend logs for detailed error messages

### JWT tokens not working
1. Ensure JWT_SECRET is set and at least 32 characters
2. Check that the same secret is used across all backend instances
3. Clear browser cookies and localStorage

### OAuth not working
1. Verify redirect URIs match exactly in Google Console
2. Check that GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set
3. Ensure Google+ API is enabled

### CORS errors
1. Verify CORS_ORIGINS includes your frontend URL
2. Check FRONTEND_URL matches your actual frontend URL
3. Ensure no trailing slashes in URLs

---

## Security Checklist

Before going to production:

- [ ] Change JWT_SECRET from default value
- [ ] Use strong database passwords
- [ ] Set up HTTPS for both frontend and backend
- [ ] Configure firewall rules
- [ ] Enable rate limiting
- [ ] Set up monitoring and logging
- [ ] Regular security updates
- [ ] Backup strategy in place
- [ ] Review and minimize CORS_ORIGINS
- [ ] Use environment variables, never hardcode secrets

---

## Need Help?

- Check the logs: Backend logs are in the console output
- Review application.yaml for configuration structure
- Ensure all required environment variables are set
- Test email with Mailtrap first before using production SMTP

