# Authentication: access tokens, email verification, and password reset

Fixpoint signs users in with a short-lived JWT access token and a long-lived rotating refresh token. A new resident also confirms their email before they can log in, and an existing resident can replace a forgotten password from a link in their inbox. Verification and reset links are one-time Redis tokens; refresh tokens are hashed and stored in Redis as well. The Angular screens and the Spring API share the same flow.

## What a resident does

1. **Sign up** at `/signup`. The API creates the account with `emailVerified = false` and sends a verification email. The page stays on signup and shows “Check your inbox to verify your email,” with a button to resend the link. Signup does not log the user in.
2. **Open the verification link.** It lands on `/verify-email?token=...`. The page posts the token to the API. On success, the account is marked verified and the user can continue to login.
3. **Log in** at `/login`. An unverified account is rejected with “Verify your email before logging in.” A verified account receives a 15-minute access JWT and a 30-day refresh token, both stored in browser storage with the session.
4. **Forgot password** at `/forgot-password`. The page asks for an email and always shows the same confirmation, whether or not that address exists.
5. **Choose a new password** at `/reset-password?token=...`. The page posts the token and the new password. The old password stops working, active refresh tokens are revoked, and the link cannot be used again.

Google sign-in still creates or updates the account, and it only succeeds when Google reports the email as verified. The seeded administrator is marked verified so that account can log in without an email link.

## API

These routes are public:

| Method | Path | Body | Result |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | name, email, password, phone, governorate | `201` and a message to check email |
| `POST` | `/auth/verify-email` | `{ "token" }` | marks the account verified |
| `POST` | `/auth/resend-verification` | `{ "email" }` | sends a new link only for an active, unverified account |
| `POST` | `/auth/forgot-password` | `{ "email" }` | sends a reset link only for an active account |
| `POST` | `/auth/reset-password` | `{ "token", "password" }` | replaces the password hash and revokes the user's refresh token |
| `POST` | `/auth/login` | email, password, optional role | access JWT and refresh token when the email is verified |
| `POST` | `/auth/refresh` | `{ "refreshToken" }` | new access JWT and rotated refresh token; a superseded token stays usable for a 60-second grace window |
| `POST` | `/auth/logout` | `{ "refreshToken" }` | revokes the presented refresh token |

Unknown emails get the same success message as known ones, so the API does not reveal which addresses are registered. A bad, reused, or expired token returns `400` with “This link is invalid or has expired.”

## Access and refresh tokens

`AuthService.buildResponse` issues an access JWT valid for 15 minutes by default (`JWT_TTL_MINUTES`) plus a refresh token from `RefreshTokenService`. `RefreshTokenService` generates 256-bit random tokens, stores only their SHA-256 hashes in Redis, and keeps one active refresh token per user:

- `auth:refresh:token:<hash>` maps a token hash to its user ID, with a TTL.
- `auth:refresh:user:<userId>` maps the user to their current token hash, with the same TTL.

Issuing, rotating, and revoking use atomic Lua scripts. `POST /auth/refresh` consumes the presented token and stores a new one in the same step. A superseded refresh token stays usable for a short 60-second grace window so concurrent tabs or late `401` responses can finish refreshing instead of signing the user out; after the grace window it returns `401`. `POST /auth/logout` with a stale token only revokes that stale token and does not end a newer session. Logging out with the current token, password reset, and deleting the user-session mapping (logout or admin deactivation) make all outstanding tokens invalid. The default refresh lifetime is 30 days (`REFRESH_TOKEN_TTL_DAYS`).

In the Angular client, `AuthService` stores the token pair alongside the session (`fixpoint_token`, `fixpoint_refresh_token`, `fixpoint_user`) in `localStorage` when “Remember me” is checked and `sessionStorage` otherwise. On a protected API request that returns `401`, `errorInterceptor` calls `AuthService.refreshSession()` (single-flight for concurrent failures), retries the original request once with the new access token, and logs the user out to `/error?code=401` if no refresh token exists, refreshing fails, or the retried request still returns `401`. If another tab rotated or replaced the stored refresh token while a refresh was failing, the interceptor retries once with the newer token before logging out. Logout clears local storage and sends the refresh token to `/auth/logout` on a best-effort basis. The Google OAuth callback passes both `token` and `refreshToken` query parameters.

## How the links are stored

`EmailActionService` builds a random token, emails a link built from `FRONTEND_URL`, and stores only the SHA-256 hash. `AuthActionTokenStore` keeps both kinds of token in Redis:

- Email verification: `auth:{email-verification}:...`, default lifetime 24 hours (`VERIFICATION_TOKEN_TTL_HOURS`).
- Password reset: `auth:{password-reset}:...`, default lifetime 60 minutes (`PASSWORD_RESET_TOKEN_TTL_MINUTES`).

Each purpose has its own keys. Saving a new token for the same user and purpose deletes the previous one. Consuming a token deletes it, so each link works once. Redis expiry removes unused links. The raw token never sits in Redis or Postgres.

Redis is required at startup. `REDIS_HOST` and `REDIS_PORT` default to `localhost:6379`. Mail is sent through the SMTP settings in `.env` (`MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM`).

## Tests

Backend unit tests cover registration, login blocking, token rotation/revocation, token consume, and the mail service. `AuthenticationFlowE2ETest` starts a local Redis and walks signup, resend, verify, login, refresh rotation, logout, and password reset. Frontend specs cover the signup confirmation, resend, verify page, reset page, token refresh and retry interception, logout revocation, and the Google callback error when the email is not verified.

## Summary

Residents verify their email after signup and can reset a forgotten password from an emailed link. Login stays closed until the address is verified. Access JWTs are short-lived, while rotating refresh tokens live as hashes in Redis for 30 days by default and are revoked on logout, password reset, or account deactivation. The Angular interceptor refreshes on `401` once before ending the session, and the routes `/verify-email` and `/reset-password` complete the email flows.
