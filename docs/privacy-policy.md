# Privacy policy

*Last updated: 2026-12-09.*

Suttamutta is built to need as little personal data as possible.

## What we collect
| Data | When | Why | Where |
|---|---|---|---|
| Your district, language, theme, notification and display preferences | Always | Personalise the feed | **On your device only** (guests) |
| Stories you liked or saved, and cached stories | Always | Offline reading | **On your device only** |
| Name, email, password hash | Only if you create an account | Sync district/language across devices | Our database; passwords are hashed with scrypt, never stored in plain text |
| Push token, district, language, notification preferences, timezone offset | Only if you turn on phone notifications | Send the notifications you asked for | Our database when `MONGODB_URI` is set (or server memory otherwise); removed when you turn it off or the token expires |
| Problem report message, optional contact, and optional app/district metadata | Only if you submit **Report a problem** | Investigate and fix bugs or wrong story tags | Our database when `MONGODB_URI` is set |
| Standard server logs (IP address, time, URL) | Always | Security, rate limiting, debugging | Hosting provider logs |

## What we do not do
No advertising, no analytics SDKs, no tracking across apps, no selling or sharing of data. We do not access your contacts, location or photos. Your district is chosen by you; we never read GPS.

## Third parties
Stories come from public news feeds. When you tap "Read at …" you leave Suttamutta for the publisher's website, which has its own policy. Phone notifications are delivered through Expo's push service and Apple/Google.

## Your choices
Turn off notifications, clear stored stories (You → Offline data), sign out, or permanently delete your account in the app (**You → Delete account**, backed by `DELETE /api/v1/me`) or by opening an issue on [GitHub](https://github.com/vinayakanw/vnw_suttamutta/issues). Deleting the app removes all on-device data.

## Children
Suttamutta is a general-audience news app and is not directed at children under 13.

## Changes
We will update this file in the repository; the date above changes when we do.
