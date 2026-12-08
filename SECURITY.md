# Security Policy

## Reporting a vulnerability

**Please do not open a public issue.** Report privately through
[GitHub Security Advisories](https://github.com/vinayakanw/vnw_suttamutta/security/advisories/new).

Include what you found, steps to reproduce, and the impact. Response times
cannot be guaranteed. We are happy to acknowledge reporters who request
attribution.

## Supported versions

Only the latest release on `main` is supported.

## What is in scope

The API (`apps/api`), the mobile app (`apps/mobile`), and the optional
summarizer (`services/summarizer`). Out of scope: vulnerabilities in
third-party news sites and denial-of-service by volume against free-tier
hosting.

## Hardening already in place

- Passwords use scrypt with per-user salt; legacy PBKDF2 hashes are verified
  and upgraded.
- Password hashes and token signatures use constant-time comparisons when
  their lengths match. Login failures return the same generic message for
  unknown accounts and incorrect passwords; unknown-account attempts perform
  a dummy hash to reduce timing differences.
- Signed, expiring bearer tokens; native apps store tokens in the OS
  keychain/keystore. The web app uses AsyncStorage.
- No unauthenticated access to user data (the v0
  `GET /api/user/profile/:email` endpoint was removed).
- Per-IP rate limits (stricter on auth), 32 KB body limit, security headers,
  and JSON-only errors that do not expose stack traces.
- The server fetches URLs from its configured source registry, not
  user-supplied URLs (no user-controlled fetch target).
- Production startup requires `AUTH_SECRET` to be at least 32 characters.
  Generate a cryptographically random value.

## For operators

Never commit `.env`. Rotate `AUTH_SECRET` if it is exposed (all sessions are
invalidated). Keep dependencies current.
