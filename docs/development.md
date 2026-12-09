# Development guide

## Prerequisites

Node 22.13+ in an Expo-supported release line (see `.nvmrc`), npm, and for the
app: Expo Go SDK 58 or an emulator. Python 3.12 is required only for the
summarizer test suite.

## Run the API

From the repository root:

```powershell
npm run install:all
npm run dev:api
```

The API listens at `http://localhost:5000`. Check
`http://localhost:5000/healthz`. For optional local configuration, copy
`apps\api\.env.example` to `apps\api\.env`:

```powershell
Copy-Item apps\api\.env.example apps\api\.env
```

The API loads `apps/api/.env` when present. The news feed does not require a
database. Without `MONGODB_URI`, development accounts and push registrations
are held in memory and reset when the API restarts. Set `MONGODB_URI` (e.g. a
MongoDB Atlas `mongodb+srv://.../<db_name>` string) and a 32+ character
`AUTH_SECRET` in `apps/api/.env` to persist accounts and device tokens.

*(On Windows PowerShell, use `npm.cmd` instead of `npm` if execution policy
blocks `npm.ps1`.)*

## Run the app

Keep the API running. In a second PowerShell terminal:

```powershell
Set-Location apps\mobile
$env:EXPO_PUBLIC_API_URL = "http://<COMPUTER-LAN-IP>:5000"
npx expo start --lan
```

You can also store `EXPO_PUBLIC_API_URL=http://<COMPUTER-LAN-IP>:5000` in
`apps/mobile/.env` (copy from `apps/mobile/.env.example`) instead of exporting it
on every terminal session. Replace `<COMPUTER-LAN-IP>` with the computer's LAN IPv4 address. Connect the
phone and computer to the same Wi-Fi network and scan the QR code with Expo
Go. `localhost` will not work from a physical phone; use the computer's LAN
address or your deployed API URL. Allow Node.js through the Windows firewall
on the private network if the phone cannot connect.

## Quality checks

Run these commands from the repository root:

```powershell
npm run typecheck
npm run test:api
npm run test:mobile
npm run check:data
```

`npm test` also runs the summarizer tests and requires Python 3.12.
`npm run verify:sources` checks live feeds and requires an internet connection.

## Try offline mode

1. Open the app and let the feed load.
2. Turn on airplane mode. The app should show its offline state and retain
   locally cached stories.
3. Restore connectivity. The app checks for updates automatically; timing
   depends on network and publisher availability.

## Testing philosophy

- API tests use local mock news feeds, including upstream failures.
- Mobile logic such as merging, filtering, briefings, and alerts has unit
  tests.
- Region-data validation checks the source data and generated mobile copy.

## Visual preview (optional)

The screenshots in `docs/images` were produced with mock API data in a
headless browser. They are a design aid, not a substitute for testing on a
device.
