# Release process

Versioning follows [SemVer](https://semver.org/): breaking API or
data-format changes bump the major version; new features the minor; fixes
the patch.

## Checklist

1. **Green main:** CI passes (API tests, mobile typecheck and tests, data
   checks, summarizer tests).
2. **Verify live sources:** run `npm run verify:sources` from a machine with
   internet and review failing feeds.
3. **Changelog:** move "Unreleased" entries under the new version heading in
   `CHANGELOG.md` with the date.
4. **Bump versions:** update `apps/api/package.json`,
   `apps/mobile/package.json`, and `apps/mobile/app.json`.
5. **Tag and publish:** create a `vX.Y.Z` tag, push it, and create a GitHub
   release.
6. **Deploy the API:** use the configured hosting provider. Check `/healthz`,
   `/api/v1/sources`, and a district feed.
7. **Build the app:** build with the configured EAS project and test on a real
   device (offline behavior and Kannada display). Test notifications only if
   a native push provider has been integrated; it is not included by default.
8. **Store listings:** link a completed privacy policy and provide a monitored
   privacy contact and account-deletion process before public distribution.

## Hotfixes

Branch from the latest supported release, add a test, open a PR to `main`,
then publish a patch release after the required checks pass.
