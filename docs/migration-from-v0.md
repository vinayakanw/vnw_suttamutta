# Migrating from v0 (`vnw_News_app`)

| v0 | v1 |
|---|---|
| `NewsApp/` (Expo) | `apps/mobile/` |
| `NewsAppBackend/server.js` | `apps/api/` |
| `summarizer.py` | `services/summarizer/` (optional) |
| Fallback demo articles when feeds fail | Removed; cached data or an error |
| `GET /api/user/profile/:email`, `PUT /api/user/location` (unauthenticated) | Removed. Use `GET/PATCH /api/v1/me` with a token |
| `POST /api/auth/*` | `POST /api/v1/auth/*` |

## Existing users

Accounts in MongoDB can continue to work when v0 and v1 use the same
database. Legacy PBKDF2 password hashes are verified and upgraded to scrypt
after a successful login. Legacy district strings are mapped when possible.
Back up and test the database before migrating a production service.

## Old app builds

`/api/news`, `/api/districts`, and `/api/health` remain available for
compatibility. `/api/news` is marked with a `Deprecation` header. No removal
release is currently specified.

## Environment variables

`MONGODB_URI` and `PORT` remain supported. New settings include
`AUTH_SECRET`, `TRUST_PROXY`, `CORS_ORIGINS`, and `USER_AGENT`. See
`apps/api/.env.example`.
