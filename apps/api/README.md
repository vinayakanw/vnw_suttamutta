# @suttamutta/api

The news API fetches configured publisher RSS/Atom, official YouTube Atom,
and Google News RSS feeds, then parses, classifies, geo-tags, clusters, and
ranks stories. It provides caching, ETags, source health, and a feed-update
endpoint. See the [API reference](../../docs/api.md).

From the repository root, run `npm run install:all`, then:

```powershell
npm run dev:api
```

The API listens at `http://localhost:5000`. It loads `apps/api/.env` when
present. The news feed does not require a database; account storage is
in-memory in development without `MONGODB_URI` and disabled in production
without a database.

Run tests from the repository root with `npm run test:api`.

```
src/
  index.js            startup, configuration, region data, and shutdown
  app.js              routes and request pipeline
  config.js           environment configuration
  news/               engine.js · sources.js · classify.js · regions.js · importance.js · notifier.js · summarize.js
  lib/                xml.js · text.js · http.js · cache.js · cluster.js · server.js · password.js · token.js · rateLimit.js
  store/              memory.js · mongo.js (user accounts and push devices)
test/                 API tests against local mock upstreams
```
