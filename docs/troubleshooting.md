# Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| App shows "Can't reach the news servers" on first launch | `EXPO_PUBLIC_API_URL` points to `localhost` while testing on a phone, or the API is unavailable | Use your LAN IP or deployed HTTPS URL; check `/healthz` and tap **Try again** |
| Expo Go reports an SDK mismatch | Expo Go and the project use different SDK versions | Use the SDK 58-compatible Expo Go app; run `npx expo install --check` from `apps/mobile` |
| Phone cannot reach the local API | The phone and computer are on different networks or Windows Firewall blocks access | Use the same Wi-Fi and allow Node.js on the private network |
| Feed is empty for a small district | "Local" shows stories tagged to that district or its towns | Switch to **Region** or **Karnataka** |
| A story is under the wrong district or topic | Matching is text-based and keyword-based | Open the story, tap **Report a problem**, or file an issue with the headline and publisher |
| `GET /api/v1/sources` shows a source failing | The publisher changed or retired its feed, or blocks the server | Run `npm run verify:sources`; update or remove the entry in `apps/api/src/news/sources.js` |
| No new-story alerts | Alerts are off, a topic is not selected, important-only is on, quiet hours apply, or the story is older than 90 minutes | Check **You → Notifications** |
| No phone notifications when the app is closed | The optional native push module is not installed or configured | Follow [notifications.md](notifications.md); test on a real device |
| `npm run typecheck` fails after editing districts | The app's bundled copy is out of date | Run `npm run sync:data`, then `npm run check:data` |
| CI "Data checks" fails | A region file is invalid, topic lists differ, or the hard-coded-content audit finds a match | Read the failure and run `npm run check:data` locally |
| `npm ci` fails in `apps/mobile` | Lockfile is out of sync after changing dependencies | Run `npm install` and commit the updated `package-lock.json` |
| Login says accounts are not enabled | Production server has no configured MongoDB account store | Set `MONGODB_URI`, or use the app as a guest |
| API fails to connect to MongoDB Atlas | Wrong DB credentials, missing `mongoose` install, IP not allowlisted, or ISP blocks DNS SRV | Run `npm --prefix apps/api install`, allow your IP (`0.0.0.0/0` for Render) in Atlas Network Access, or set `DNS_SERVERS=8.8.8.8` |
