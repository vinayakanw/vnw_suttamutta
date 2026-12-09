# Deployment

## API on Render (blueprint included)

1. Push the repo to GitHub. In Render: **New → Blueprint**, select the repo
   and `render.yaml`.
2. `AUTH_SECRET` is generated for you. Optionally add your MongoDB Atlas
   `MONGODB_URI` (`mongodb+srv://...`) in Render's **Environment** settings to
   enable persistent accounts and persisted push-device registrations (ensure
   `0.0.0.0/0` is allowed in Atlas **Network Access**).
3. After deploy, check `/healthz` and `/api/v1/feed?district=belagavi` on the
   service URL.
4. Free instances may sleep when idle; startup time varies. The app can show
   locally saved stories while the server is unavailable.

### Docker

```bash
docker build -f apps/api/Dockerfile -t suttamutta-api .
docker run -p 5000:5000 -e NODE_ENV=production -e AUTH_SECRET=$(openssl rand -hex 32) suttamutta-api
```

`docker compose up --build` runs the API with a local MongoDB.

## Mobile app

Set `EXPO_PUBLIC_API_URL` to the API URL at build time. For local testing,
from `apps/mobile` in PowerShell:

```powershell
$env:EXPO_PUBLIC_API_URL = "http://<COMPUTER-LAN-IP>:5000"
npx expo start --lan
```

Change `bundleIdentifier` / `package` in `app.json` to your own
reverse-domain id before publishing to the stores.

## Production checklist

- [ ] `AUTH_SECRET` set (≥ 32 chars)
- [ ] `TRUST_PROXY=true` behind a trusted proxy
- [ ] `CORS_ORIGINS` limited if you ship a web build
- [ ] `USER_AGENT` identifies the project and a monitored contact
- [ ] `npm run verify:sources` run from the server's region
- [ ] Privacy policy and contact details completed before public distribution
      (self-service account deletion is available via **You → Delete account**
      and `DELETE /api/v1/me`)
