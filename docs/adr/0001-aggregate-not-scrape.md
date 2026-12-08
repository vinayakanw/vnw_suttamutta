# ADR 0001: Aggregate official feeds; do not scrape article pages
**Status:** accepted
**Context:** Users want news "from the channels" in real time. Scraping HTML is fragile, may breach publishers' terms, and tempts us to republish content.
**Decision:** Read official RSS/Atom feeds (and Google News RSS for district/town queries). Show headline, publisher, publisher timestamp, feed-supplied snippet/image, and link out.
**Consequences:** + legal/ethical footing, stable parsing, low load on publishers. − No full-text; Google items carry no snippet; latency equals feed latency. Optional polite `og:image` enrichment is on the roadmap.
