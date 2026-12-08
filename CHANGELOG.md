# Changelog

All notable changes are documented here. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versioning: [SemVer](https://semver.org/).

## [Unreleased]

### Added
- **Video reels:** when a publisher's feed includes a video (direct https file or YouTube link), Reels plays it for the story on screen only, muted by default with a sound toggle; never auto-plays in data-saver mode. Links are validated and escaped (`lib/video.ts`); the API extracts them safely (`story.video`).
- **Animated launch screen:** the Karnataka flag drifts behind the "S" emblem over a newsprint backdrop, the wordmark reveals letter by letter, then fades into the app; honours the OS "reduce motion" setting.
- **Sign-in and sign-up on torn-newspaper artwork:** the form sits inside the artwork's white window (geometry computed per screen; plain-page fallback), strictly black and white.
- **Karnataka flag branding:** flag-backed "S" app icon and splash, a two-band flag mark beside the wordmark, paper texture on empty states.

### Changed
- **Reels type is smaller and more compact** (headline 20, summary 13.5, smaller labels and buttons); story viewer text reduced to match.

### Fixed
- **Clustering no longer merges the same template headline about different districts** ("Heavy rain lashes X, schools shut"): headlines that each name a place are never merged unless a district is shared. Regression-tested.

### Changed
- **Faster real-time defaults:** district cache 60 s (was 90), Karnataka 90 s (was 120), app update poll 30 s (was 60). Worst-case delay is now about 90 s plus the publisher's own delay. Tunable with `FEED_TTL_SEC`.
- Interface headings and empty states use the sans typeface (serif is reserved for news headlines); onboarding and account screens match the Home top bar; consistent typographic apostrophes.

### Added
- Full-stack **real-time test** (real clock and HTTP), **performance budgets** (`docs/performance.md`), release process and troubleshooting guides, `apps/mobile/.env.example`, release-notes config.

### Added
- **Notifications:** in-app new-story banner and optional phone notifications, with reader controls (topics, important-only, vibrate, quiet hours). Tapping always opens that exact story (warm start, cold start, deep link). Server push pipeline with per-device matching, device-timezone quiet hours, dedupe, hourly cap and dead-token cleanup.
- **Must-know today** and **Trending now** with visible ranking reasons; `GET /api/v1/trending`, `GET /api/v1/stories/:id`.
- **Sharing:** share a story, or share today's must-know list; report a problem with a story (pre-filled GitHub issue).
- Text size setting, privacy policy, EAS build profiles.
- **Never-fail summaries:** AI service with timeout/retry/circuit breaker and a verbatim **extractive** fallback.
- Process-level safety nets in the API; fuzz tests for the parser and endpoints.

### Changed
- **Story rings show real photos** (publisher monogram when no photo), and open an **Instagram-style story viewer** (progress bars, auto-advance, arrows, tap zones, next ring).
- **Must-know today** redesigned: a lead story with its photo plus compact rows showing only headline, source and time. Ranking jargon tags ("4 outlets / Your district / Alert / New") removed from Must-know, Trending and the story page; no gradient or decorative icons.
- Scope tabs renamed **Local / Region / Karnataka / India**, each explained with real district/division names.
- Small, purposeful corner radii; repository URL and topic list no longer hard-coded in components (CI parity + hard-coded-content audit).
- **Design refresh:** clean black-and-white base with serif headlines, rounded cards, rounded-rectangle buttons, story rings, red heads-up card, dark Must-know card, lead story and a responsive centred column.
- **Scopes renamed and explained:** *Local / Region / Karnataka / India*, each stating what it shows with real district and division names.

## [1.0.0]: first release of Suttamutta
A ground-up rebuild of the original `vnw_News_app` (v0).

### Added
- **Reels** (full-screen vertical news), **Instagram-style feed**, **story rings** per topic, **Explore** with search and all 31 districts by revenue division.
- **Real-time updates**: cheap `/feed/updates` polling every minute; new stories wait behind a "N new stories" pill.
- **Offline-first**: stories are stored on the device; the app shows them with an honest "Offline · 14 min ago" banner, and
  auto-detects when the connection returns and fetches what it missed. Saved stories are readable offline.
- **Cross-check**: the same story clustered across outlets, so readers can compare coverage.
- **District-accurate matching** (district, taluk/town, English + Kannada, former names, ambiguity guards) with Local / Region / Karnataka / India scopes.
- Filters: time window, topic, language, sort (latest / most reported), source. Instant and fully offline.
- Daily briefing, weather heads-up, data-saver mode, hide-a-source, NEW badges, dark mode, full Kannada UI.
- Source transparency screen showing live health of every feed; `/api/v1/sources`.
- Professional repository: CI, CodeQL, Dependabot, issue/PR templates, CODEOWNERS, branch-protection ruleset, docs, ADRs.

### Changed
- **Accuracy:** the app and API no longer fabricate fallback articles or timestamps when feeds fail. They serve the last real data, labelled with its age, or an honest error.
- Karnataka's **Ramanagara** district is now **Bengaluru South** (2025 rename); both names are matched.
- Hubballi-Dharwad / Mangaluru style labels replaced by real district ids with city and town aliases.
- API restructured as a dependency-free core (`/api/v1/…`) with an optional MongoDB user store.
- The summarizer is optional, lazy-loaded, bounded, and always labelled "AI-generated".

### Security
- Removed unauthenticated `GET /api/user/profile/:email` and `PUT /api/user/location`.
- Passwords: PBKDF2 (1,000 iterations) → scrypt, with transparent migration on next login.
- Added rate limiting, token auth, security headers; production requires `AUTH_SECRET`.

### Deprecated
- `/api/news`, `/api/districts`, `/api/health` (v0 shapes) remain read-only for already-installed builds and will be removed in 2.0.

### Migrating from v0
See [docs/migration-from-v0.md](docs/migration-from-v0.md).
