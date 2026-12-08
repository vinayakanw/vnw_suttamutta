# @suttamutta/mobile

Expo SDK 58, React Native, Expo Router, and TypeScript. Use Node.js 22.13 or
later in an Expo-supported release line.

From the repository root, install workspace dependencies with
`npm run install:all`, then start the API with `npm run dev:api`.

Run the app on a physical phone from this directory:

```powershell
$env:EXPO_PUBLIC_API_URL = "http://<LAN-IP>:5000"
npx expo start --lan
```

Use the computer's LAN address, not `localhost`; the phone and computer must
share a network.

```powershell
npm run typecheck
npm test
```

```
app/                  routes: (tabs)/ index · reels · explore · saved · you, story/[id], onboarding, auth/
src/
  state/              settings · library · connectivity · auth · feed (offline-first store)
  components/         StoryCard · ReelCard · StoriesRail · LiveBar · FilterSheet · DistrictPicker · SourcesSheet · Briefing …
  lib/                api · storage · merge (pure logic) · insights (briefing/alerts) · time · native
  i18n/               English + Kannada (type-checked for completeness)
  theme/tokens.ts     palette, spacing, cover-art gradients
  data/               karnataka.json (synced from /data/regions, do not edit here)
__tests__/            Jest tests for the on-device logic
```

Read [offline-first.md](../../docs/offline-first.md) before changing
`state/feed.tsx`.
