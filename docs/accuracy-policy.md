# Accuracy policy

Suttamutta is an **aggregator**: it finds, organises and links to reporting by
news organisations. It does not report news itself. We cannot promise that
every story is *true*. Readers can check the original publisher.

## What we guarantee (and test)

1. **No fabricated content.** No placeholder articles, invented summaries, or
   fake engagement counts. If upstream feeds fail, the API returns available
   real data labelled `status: "stale"` or an error.
2. **No invented timestamps.** Time shown is the publisher's own timestamp.
   Items with a missing, invalid, or future date are dropped, never replaced
   with "now".
3. **Always attributed.** Each story carries the available publisher name
   and a link to the original.
4. **Related coverage.** Near-duplicate headlines are clustered; the card
   shows how many outlets reported it and lists them. A source count is not
   proof that a story is true or independently verified.
5. **Honest location.** District tags come from matching story text against
   district names, towns/taluks, and aliases (English + Kannada), with
   guards for ambiguous names. Matching mistakes are possible.
6. **Honest freshness.** Feed responses include status and fetch time. The app
   may show cached data offline, which can be out of date.
7. **Images.** We show the publisher's own image when the feed provides one;
   otherwise generated cover art. We do not attach unrelated stock photos.
8. **Summaries.** The default summary is *extractive*. AI summaries are
   optional, labelled `aiGenerated`, and the API falls back to extractive on
   service failure.
9. **Alerts.** The notifier excludes stories older than 90 minutes and applies
   the reader's preferences. Device registrations and notification history
   are held in memory.
10. **Explainable importance.** "Must-know" and "Trending" use documented
    signals such as outlet agreement, locality, freshness, and weather/safety
    warnings (see `apps/api/src/news/importance.js` and
    `GET /api/v1/trending`). These signals are not editorial verification.

## What we do **not** guarantee

- That a publisher's report is correct. Read the original and consult other
  sources.
- Instant delivery. Freshness depends on publisher feed latency, server cache
  settings, app polling, network availability, and app state. There is no
  fixed end-to-end delivery guarantee.
- Perfect categories and district matches. Classification is keyword-based
  (`apps/api/src/news/classify.js`, `data/regions/`); mistakes are possible.

## Contributor rules

- Never add code that generates news-like text. Optional AI summaries must
  be labelled `aiGenerated` in the UI.
- Never replace a missing date, image, or summary with a guess.
- Changes to ranking must remain explainable and documented.

## Corrections

If you find a story in the wrong district or category, open an issue through
this repository with the story link and correction. Do not include private or
sensitive information in a public issue.
