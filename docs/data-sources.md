# Data sources

The API reads configured public RSS/Atom feeds, official YouTube channel Atom
feeds, and Google News RSS searches in English and Kannada. It shows the
headline, publisher, publisher timestamp, optional short description, image, or
video supplied by a feed, and a link back. The news feed does not scrape
publisher article pages. Set `USER_AGENT` to identify the project to publishers;
conditional requests are used when supported.

## Adding a source

1. Add one entry to `DIRECT_FEEDS` in `apps/api/src/news/sources.js`:
   ```js
   { id: 'example-kn', name: 'Example Kannada', lang: 'kn', url: 'https://example.com/feed.xml',
     pool: 'state',            // 'state' = Karnataka-focused, 'india' = national
     category: null,           // optional default topic for the whole feed
     homepage: 'https://example.com', provenance: 'unverified' }
   ```
2. Run `npm run verify:sources` (requires internet).
3. Mention the publisher's feed terms in the pull request where applicable.

## Health & resilience

`GET /api/v1/sources` shows source health observed by the running API. A source
that fails repeatedly is skipped temporarily with backoff.
`provenance` is `'verified'`, `'legacy-working'`, or `'unverified'` (for a newly
added feed whose URL still needs confirmation).

## Removal requests

Publishers can open an issue through this repository with the feed URL and
publisher information. Requests are reviewed by the project maintainers.

## No hard-coded content

Stories are intended to come from feeds, and place names from
`data/regions/`. CI checks for known hard-coded content patterns and verifies
that mobile and server topic lists match; these checks do not prove all
production content is dynamic or accurate.
