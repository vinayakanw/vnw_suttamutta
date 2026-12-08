# Contributing to Suttamutta

Thank you for helping people understand what is happening around them. Everyone is welcome to contribute
through pull requests, issues and discussions. This project has a single maintainer ([`@vinayakanw`](https://github.com/vinayakanw)),
who reviews and merges every change (see [GOVERNANCE.md](GOVERNANCE.md)).

## Ways to help (no code required)

| You can… | How |
|---|---|
| Correct a district, taluk, town or Kannada name | Open a **District / town data correction** issue, or edit `data/regions/karnataka.json` |
| Improve Kannada text | Edit `apps/mobile/src/i18n/index.ts` (the `kn` block). Native-speaker review is especially valuable |
| Report a story in the wrong district or category | Open a **Bug report** with the headline and publisher |
| Suggest a news source | Open an **Add a news source** issue |
| Test offline behaviour on a real phone | Follow [docs/development.md](docs/development.md) and report what you see |

## Ground rules (these protect readers)

1. **Never invent content.** No placeholder articles, made-up timestamps, fake engagement counts or generated summaries
   presented as news. See [docs/accuracy-policy.md](docs/accuracy-policy.md). PRs that violate this are closed.
2. **Always attribute.** Every story shows its publisher, the publisher's own time, and links to the original.
3. **Respect publishers.** We read official public feeds and show headlines/short snippets with a link back. No scraping of full article text.
4. **Both languages.** New UI strings must exist in English and Kannada (TypeScript enforces this).
5. **No hard-coded content.** Stories, outlets, dates and counts must come from feeds/data files; `npm run check:data` enforces it.
6. **Offline-first.** Anything touching the feed must keep working with no network. Add a test in `apps/mobile/__tests__`.

## Workflow

```bash
# 1. Fork on GitHub, then:
git clone https://github.com/vinayakanw/vnw_suttamutta.git
cd vnw_suttamutta
git checkout -b feat/short-description

# 2. Set up (see docs/development.md)
npm run install:all

# 3. Make your change, then run everything CI runs
npm test && npm run check:data && npm run typecheck   # check:data includes the hard-coded-content audit

# 4. Push and open a pull request against main
```

- Keep PRs focused: one topic per PR. Small PRs are reviewed faster.
- Use [Conventional Commits](https://www.conventionalcommits.org/): `feat(api): …`, `fix(mobile): …`, `docs: …`, `data: …`.
- Fill in the PR template. For UI changes include screenshots (light and dark, English and Kannada where relevant).
- CI must be green. The maintainer reviews; please respond to feedback within a couple of weeks or the PR may be closed (you can always reopen).

## Where things live

| Task | File(s) |
|---|---|
| Add or fix a **news source** | `apps/api/src/news/sources.js` (one entry), then `npm run verify:sources` |
| Fix a **category** mis-classification | `apps/api/src/news/classify.js` (keyword lists) + a test in `apps/api/test/units.test.js` |
| Fix **district matching** | `data/regions/karnataka.json` (aliases/towns), then `npm run sync:data` |
| Add a **state/region** | New file in `data/regions/` following [docs/regions.md](docs/regions.md) |
| New **screen / component** | `apps/mobile/app/` and `apps/mobile/src/components/` |
| **API** behaviour | `apps/api/src/` and update [docs/api.md](docs/api.md) |

## Testing

- API: `npm run test:api` (Node's built-in runner, no install needed). Tests start real local HTTP servers that mimic news feeds.
- Mobile: `npm run test:mobile` (Jest) and `npm run typecheck`.
- Data: `npm run check:data`.
- Live sources (needs internet): `npm run verify:sources`.

## Code style

Small, readable modules; comments explain *why*, not *what*. Match the surrounding code. `.editorconfig` and `.prettierrc.json` describe formatting.

## Licensing of contributions

By contributing you agree that your contribution is licensed under the project's [MIT License](LICENSE).
