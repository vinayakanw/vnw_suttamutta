# Governance

Suttamutta uses a **single-maintainer model**.

## Roles

- **Maintainer (`@vinayakanw`):** owns the repository, reviews pull requests,
  decides what merges, cuts releases, and enforces the
  [Code of Conduct](CODE_OF_CONDUCT.md). The repository includes a branch
  ruleset definition at `.github/rulesets/main-protection.json`; actual
  enforcement depends on the active GitHub settings.
- **Contributors:** anyone who opens issues, discussions, or pull requests.

## Decisions

- Day-to-day decisions are made by the maintainer in issues and pull requests.
- Larger changes (new data sources, architecture, data model) start as an
  **Architecture Decision Record** in [`docs/adr/`](docs/adr/).
- The [accuracy policy](docs/accuracy-policy.md) is a project principle.

## Becoming a maintainer

The project may add maintainers in future. Sustained contributions and good
judgment on accuracy are relevant criteria; the current maintainer decides.
