# Notifications

Two layers, both controlled by the reader in **You → Notifications**.

| Layer | When it works | Needs |
|---|---|---|
| **In-app alerts**: a banner slides down when a new story arrives | App open | Built into the app |
| **Phone notifications** (OS-level) | App closed or in background | Push server + optional native app module |

## Reader controls

New-story alerts on/off · topics (empty = all) · **important news only**
(3+ outlets, or a weather warning) · quiet hours (10 pm–7 am, device time) ·
phone notifications on/off.

Stories older than 90 minutes do not trigger an alert.

## Tapping a notification opens *that* story

- **In-app banner:** the story is remembered first (it may still be parked
  behind the "N new stories" pill), then opened.
- **Phone notification:** the payload carries a small story object, so the
  story can open when launched from the notification. If only an ID arrives,
  the app fetches `GET /api/v1/stories/:id`.
- **Deep link:** `suttamutta://story/<id>` resolves the same way.

Code: `src/lib/routing.ts`, `src/lib/storyCache.ts`, `src/hooks/useStory.ts`,
`src/hooks/usePushRouting.ts`.

## Server pipeline (`apps/api/src/news/notifier.js`)

1. The app registers its Expo push token and preferences:
   `PUT /api/v1/devices`.
2. Every `PUSH_INTERVAL_SEC` (60) the notifier fetches fresh stories per
   district.
3. The first look at a district only *seeds* what already exists. After that,
   each new story is matched per device: topic, important-only, quiet hours in
   the device's timezone, and age ≤ 90 min.
4. One notification per device per tick, maximum 4 per hour; dead tokens
   reported by Expo are removed.

When `MONGODB_URI` is configured, registered devices and their preferences persist in MongoDB and are restored on server startup; without `MONGODB_URI`, registrations stay in memory. Per-tick deduplication and hourly send-cap logs are kept in memory.

## Enabling phone notifications (optional)

`expo-notifications` is a native module, so it is intentionally not in the
default build. Install a version compatible with the project's Expo SDK:

```bash
cd apps/mobile
npx expo install expo-notifications expo-device
```

Add the module to `app.json` → `plugins` and set up the EAS project ID. Create
`src/lib/push-expo.ts` and import it once at the top of `app/_layout.tsx`:

```ts
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { setPushProvider } from './push';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }),
});

setPushProvider({
  async register() {
    if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('news', { name: 'New stories', importance: Notifications.AndroidImportance.HIGH });
    const cur = await Notifications.getPermissionsAsync();
    const { status } = cur.status === 'granted' ? cur : await Notifications.requestPermissionsAsync();
    if (status !== 'granted') return null;
    return (await Notifications.getExpoPushTokenAsync({ projectId: Constants.expoConfig?.extra?.eas?.projectId })).data;
  },
  subscribeOpen(handler) {
    const sub = Notifications.addNotificationResponseReceivedListener((r) => handler(r.notification.request.content.data));
    return () => sub.remove();
  },
  async getInitialOpen() { return (await Notifications.getLastNotificationResponseAsync())?.notification.request.content.data ?? null; },
});
```

Check the integration against the current Expo notifications documentation
and test on a physical device; push-token behavior varies by platform.
