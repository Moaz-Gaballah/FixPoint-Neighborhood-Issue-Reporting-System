# Authentication: email verification and password reset

This branch finishes local signup and password recovery for Fixpoint. A new resident confirms their email before they can log in, and an existing resident can replace a forgotten password from a link in their inbox. Both links are one-time Redis tokens. The Angular screens and the Spring API share the same flow.

## What a resident does

1. **Sign up** at `/signup`. The API creates the account with `emailVerified = false` and sends a verification email. The page stays on signup and shows “Check your inbox to verify your email,” with a button to resend the link. Signup does not log the user in.
2. **Open the verification link.** It lands on `/verify-email?token=...`. The page posts the token to the API. On success, the account is marked verified and the user can continue to login.
3. **Log in** at `/login`. An unverified account is rejected with “Verify your email before logging in.” A verified account receives the usual JWT.
4. **Forgot password** at `/forgot-password`. The page asks for an email and always shows the same confirmation, whether or not that address exists.
5. **Choose a new password** at `/reset-password?token=...`. The page posts the token and the new password. The old password stops working, and the link cannot be used again.

Google sign-in still creates or updates the account, and it only succeeds when Google reports the email as verified. The seeded administrator is marked verified so that account can log in without an email link.

## API

These routes are public:

| Method | Path | Body | Result |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | name, email, password, phone, governorate | `201` and a message to check email |
| `POST` | `/auth/verify-email` | `{ "token" }` | marks the account verified |
| `POST` | `/auth/resend-verification` | `{ "email" }` | sends a new link only for an active, unverified account |
| `POST` | `/auth/forgot-password` | `{ "email" }` | sends a reset link only for an active account |
| `POST` | `/auth/reset-password` | `{ "token", "password" }` | replaces the password hash |
| `POST` | `/auth/login` | email, password, optional role | JWT when the email is verified |

Unknown emails get the same success message as known ones, so the API does not reveal which addresses are registered. A bad, reused, or expired token returns `400` with “This link is invalid or has expired.”

## How the links are stored

`EmailActionService` builds a random token, emails a link built from `FRONTEND_URL`, and stores only the SHA-256 hash. `AuthActionTokenStore` keeps both kinds of token in Redis:

- Email verification: `auth:{email-verification}:...`, default lifetime 24 hours (`VERIFICATION_TOKEN_TTL_HOURS`).
- Password reset: `auth:{password-reset}:...`, default lifetime 60 minutes (`PASSWORD_RESET_TOKEN_TTL_MINUTES`).

Each purpose has its own keys. Saving a new token for the same user and purpose deletes the previous one. Consuming a token deletes it, so each link works once. Redis expiry removes unused links. The raw token never sits in Redis or Postgres.

Redis is required at startup. `REDIS_HOST` and `REDIS_PORT` default to `localhost:6379`. Mail is sent through the SMTP settings in `.env` (`MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM`).

## Tests

Backend unit tests cover registration, login blocking, token consume, and the mail service. `AuthenticationFlowE2ETest` starts a local Redis and walks signup, resend, verify, login, and password reset. Frontend specs cover the signup confirmation, resend, verify page, reset page, and the Google callback error when the email is not verified.

## Summary

Residents verify their email after signup and can reset a forgotten password from an emailed link. Login stays closed until the address is verified. Both links are single-use hashes in Redis, with separate namespaces and expirations, and the Angular routes `/verify-email` and `/reset-password` complete each flow.
