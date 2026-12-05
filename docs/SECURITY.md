# Security & Privacy Model — UEF Intelligent Course Planner

## 1. Threat Model & Key Assets
- **User credentials & sessions:** Multi-user email/password authentication.
- **Personal `.ics` subscription URLs:** Lukkarikone and Moodle iCal URLs contain unauthenticated bearer tokens. Leaking a feed URL exposes a student's personal schedule.
- **Outbound HTTP fetching (SSRF):** The worker fetches user-supplied `.ics` URLs; without strict validation, an attacker could probe internal Docker/host networks or cloud metadata endpoints.
- **Tenant isolation:** Users must never read, modify, or trigger syncs on another user's semesters, courses, scenarios, or feeds.

## 2. Security Controls

### Authentication & Session Management
- Passwords hashed with **Argon2id** (`memoryCost >= 19456`, `timeCost >= 2`, `parallelism = 1`).
- Sessions stored server-side in `auth_sessions` with a cryptographically random 32-byte token; only its SHA-256 hash is persisted in PostgreSQL.
- Session cookie flags: `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` (enabled in production).
- Rate limiting on `/api/auth/login` and `/api/auth/register`.
- Demo login/reset routes and demo data seeding are disabled in production. Demo seeding never creates or changes administrator accounts; the separate local-only admin seeder refuses to promote an existing account by email.

### Protecting Personal ICS Feed URLs
- Feed URLs are encrypted at rest in `calendar_feeds.url_encrypted` using **AES-256-GCM** with an application-level `FEED_ENCRYPTION_KEY` loaded from environment variables (never committed to git).
- API responses return only a masked URL preview (e.g., `https://lukkarit.uef.fi/ical/••••a9f2`), never the raw secret token after creation.

### SSRF Prevention on Feed Fetching
- Only `https://` URLs are permitted (no `http://`, `file://`, `ftp://`, `gopher://`).
- Every DNS result is checked against private/reserved ranges before connecting, and the HTTPS connection is pinned to one of those validated addresses while retaining the original hostname for TLS verification. DNS is resolved and pinned again for each redirect. Private/loopback/link-local IP ranges (`127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `::1`, `fc00::/7`, `fe80::/10`) are blocked.
- Strict fetch timeouts (10s), redirect limit (max 3, re-validated), and response size cap (max 5 MB per `.ics` feed).

### Authorization & Input Validation
- Every API route validates params, query, and body with **Zod** schemas.
- Every database query scopes by `user_id = req.user.id` at the repository/query layer.
- Zero raw SQL string interpolation (Drizzle parameterised queries only).

### Compliance with UEF Policies
- Never request or store UEF Haka / Microsoft Entra ID student passwords.
- Never scrape authenticated Peppi or Moodle web pages.
- Clearly distinguish verified UEF data from manual inputs and demonstration data.
