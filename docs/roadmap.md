# Roadmap

Ideas, roughly in priority order. Open a discussion before starting large items.

- [ ] Ship the opt-in `expo-notifications` provider in the default build once verified on devices (see docs/notifications.md)
- [ ] Persist push devices (MongoDB) so a server restart never needs re-registration
- [ ] More regions (Tamil Nadu, Kerala, Maharashtra…) via multi-file region loading
- [ ] Taluk-level (not just district) following
- [ ] Image enrichment: fetch `og:image` for direct-feed items lacking one (polite, cached)
- [ ] Read-aloud (text-to-speech) for headlines and briefings, Kannada included
- [ ] Share a story as an image card
- [ ] Community corrections: report a wrong district/category from inside the app
- [ ] Server-Sent Events for true push of new stories
- [ ] Redis-backed rate limiting and cache for multi-instance deployments
- [ ] ESLint + Prettier in CI; end-to-end tests on a device farm
