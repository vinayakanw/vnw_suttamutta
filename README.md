<div align="center">

# Suttamutta (ಸುತ್ತಮುತ್ತ)

**Real-time, hyperlocal, offline-first news for all 31 districts of Karnataka — in English and Kannada.**

[![CI](https://github.com/vinayakanw/vnw_suttamutta/actions/workflows/ci.yml/badge.svg)](https://github.com/vinayakanw/vnw_suttamutta/actions/workflows/ci.yml)
[![CodeQL](https://github.com/vinayakanw/vnw_suttamutta/actions/workflows/codeql.yml/badge.svg)](https://github.com/vinayakanw/vnw_suttamutta/actions/workflows/codeql.yml)
[![Release](https://img.shields.io/github/v/release/vinayakanw/vnw_suttamutta?label=Android%20APK&color=d62839)](https://github.com/vinayakanw/vnw_suttamutta/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-111111.svg)](LICENSE)

[Download APK](https://github.com/vinayakanw/vnw_suttamutta/releases/latest) · [Architecture](docs/architecture.md) · [API Docs](docs/api.md) · [Contributing](CONTRIBUTING.md) · [Privacy Policy](docs/privacy-policy.md)

</div>

---

## Overview

**Suttamutta** aggregates live headlines, regional coverage, and video feeds from verified publishers and official YouTube news channels across **all 31 districts and 4 revenue divisions of Karnataka** (including Bengaluru South). Stories covering the same event from multiple outlets are grouped together so readers can compare coverage instead of seeing duplicate cards.

Every headline keeps the publisher’s original timestamp, attribution, and a direct link back to the original article. Suttamutta never fabricates stories, timestamps, or summaries.

---

## Key Features

- **Hyperlocal District Scopes:** Switch seamlessly between **Local** (district), **Region** (division), **Karnataka**, and **India** feeds.
- **Multi-Outlet Cross-Check & Must-Know Today:** Clusters matching reports across outlets and highlights major breaking or weather alerts.
- **Full-Screen News Reels & Story Rings:** Vertical swipeable video reels powered by publisher feeds and official YouTube channels alongside section story viewers.
- **Bilingual Experience (English & ಕನ್ನಡ):** Instant in-app language switching, adjustable text sizes, Light / Dark / System themes, and Data Saver mode.
- **Offline-First Reading:** Cached feeds and saved bookmarks remain accessible without an internet connection, with automatic catch-up when back online.
- **Privacy by Design:** Works fully in Guest mode with zero ads, zero third-party analytics SDKs, no GPS tracking, and optional encrypted accounts for syncing preferences across devices.

---

## Screenshots

> Add updated app screenshots to `docs/images/` and embed them here.

---

## Install on Android

Download the latest signed APK directly from [**GitHub Releases**](https://github.com/vinayakanw/vnw_suttamutta/releases/latest) and open it on your Android device *(Android 8.0+ / no Expo Go required)*.

---

## Architecture

```text
suttamutta/
├── apps/
│   ├── mobile/              # Expo (SDK 58) · React Native · Expo Router · TypeScript
│   └── api/                 # Node.js · Express · MongoDB Atlas · Live RSS/Atom & clustering
├── services/
│   └── summarizer/          # Optional Python/Flask key-points summarization service
├── data/
│   └── regions/             # Canonical Karnataka divisions & 31 districts (karnataka.json)
├── docs/                    # Architecture, API reference, privacy policy, offline-first specs
└── scripts/                 # Data validation, parity checks, and hardcoded-content audits
```

| Layer | Stack & Responsibilities |
|---|---|
| **Mobile App** | React Native, Expo Router, TypeScript, AsyncStorage + SecureStore, bilingual i18n |
| **API Server** | Node.js, Express, MongoDB Atlas (`mongoose`), live RSS/Atom aggregation, district matching, ETag/gzip caching |
| **Summarizer** | Optional Python Flask microservice with automatic extractive fallback |
| **Verification** | Jest (`apps/mobile`), `node --test` (`apps/api`), Python `unittest`, GitHub Actions CI & CodeQL |

---

## Local Development

### Prerequisites
- **Node.js** `22.13+` (supported release line)
- **Expo Go** on Android/iOS (or an emulator) on the same Wi-Fi network

### 1. Install dependencies & start the API
```powershell
npm run install:all
npm run dev:api
```

### 2. Start the mobile app
In a second terminal:
```powershell
Set-Location apps\mobile
$env:EXPO_PUBLIC_API_URL = "http://<YOUR-LAN-IP>:5000"
npx expo start --lan
```
Replace `<YOUR-LAN-IP>` with your computer’s IPv4 address from `ipconfig` (do not use `localhost` when testing on a physical phone).

---

## Quality Checks & Tests

Run the workspace verification suite from the repository root:

```powershell
npm run check:data     # Validate regions, mobile/server topic parity, and zero hardcoded stories/URLs
npm run typecheck      # TypeScript check across the mobile app
npm run test:api       # Run API integration, auth, feed, caching, and performance tests
npm run test:mobile    # Run mobile unit tests
```

---

## Documentation

| Document | Description |
|---|---|
| [Architecture](docs/architecture.md) | System overview, data flow, and design decisions |
| [API Reference](docs/api.md) | REST endpoints, query parameters, auth, and error shapes |
| [Data Sources](docs/data-sources.md) | Publisher RSS/Atom feeds, YouTube channels, and health tracking |
| [Accuracy Policy](docs/accuracy-policy.md) | Attribution, timestamp integrity, and zero-fabrication rules |
| [Offline-First Behavior](docs/offline-first.md) | Local caching, sync behavior, and saved bookmarks |
| [Privacy Policy](docs/privacy-policy.md) | Minimal data practices, guest mode, and account deletion |
| [Development Setup](docs/development.md) | Environment variables, local MongoDB, and build setup |
| [Deployment](docs/deployment.md) | Hosting the API on Render and building APKs with Expo EAS |

---

## Contributing

Contributions from developers, designers, and Kannada language reviewers are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) and our [Code of Conduct](CODE_OF_CONDUCT.md) before opening a pull request. Security reports can be submitted per [SECURITY.md](SECURITY.md).

## License

Released under the [MIT License](LICENSE).
