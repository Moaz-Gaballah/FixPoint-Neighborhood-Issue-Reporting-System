# Email (SMTP) Setup

FixPoint sends verification, password-reset, and contact-form emails over SMTP.
Configure these variables in `backend/.env` (or the root `.env` used by Docker Compose):

```env
MAIL_HOST=smtp.example.com
MAIL_PORT=587
MAIL_USERNAME=your-smtp-username
MAIL_PASSWORD=your-smtp-password
MAIL_FROM=noreply@example.com
```

Related optional settings:

| Variable | Default | Purpose |
|----------|---------|---------|
| `MAIL_SMTP_AUTH` | `true` | Authenticate with SMTP server |
| `MAIL_SMTP_STARTTLS` | `true` | Upgrade connection with STARTTLS |

## Provider notes

**Development / testing** — use a sandbox such as Mailtrap:

```env
MAIL_HOST=sandbox.smtp.mailtrap.io
MAIL_PORT=2525
```

**Production** — most providers require the sending domain to be verified and the
server's public IP to be authorized (SPF/DKIM records, or an allow-list in the
provider dashboard). If mail fails with an "Unauthorized IP" or authentication
error, check both of those in the provider console.

## Verification

1. Restart the backend after changing `.env`.
2. Trigger a "Forgot Password" request and confirm the email arrives.
3. If it fails, check the backend logs for the SMTP error code returned by the provider.
