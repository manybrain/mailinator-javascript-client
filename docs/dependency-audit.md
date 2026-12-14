# Dependency audit

Reviewed on 2026-12-08 with npm 11.20.0 against `package-lock.json`.

The dependency refresh resolves the four open Dependabot updates and removes the
obsolete `qs` override. `npm audit --omit=dev` reports no production findings.
The full audit reports 18 moderate affected-package entries, including parent
packages that inherit findings from `glob` and `minimatch`. No high or critical
findings remain.

## Deferred development findings

Jest and its coverage tooling use the affected packages for file discovery and
exclusion patterns. The inspected callers use project configuration and repository
paths; SDK request and message data do not reach these dependencies.

| Package | Advisory | Effect |
| --- | --- | --- |
| `glob` | [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4) | Cancellation can leave filesystem traversal running; the nested 10.x copy remains affected. |
| `glob` | [GHSA-qxr8-q827-836c](https://github.com/advisories/GHSA-qxr8-q827-836c) | Crafted ignore patterns can cause excessive brace expansion. |
| `glob` | [GHSA-c6wh-w8c3-cv3g](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g) | Absolute ignore patterns can be bypassed when project paths contain braces. |
| `minimatch` | [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) | Crafted patterns can cause excessive glob-part expansion. |
| `minimatch` | [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) | Escaped patterns can match unintended paths. |

Fully patched versions require `glob` 14.0.6 or later and `minimatch` 11.0.8 or
later. Jest 30.5.2 depends on `glob` 13.x, and coverage tooling also retains
`glob` 10.x. Replacing these with transitive major-version overrides would bypass
the parent packages' supported dependency ranges, so remediation is deferred
pending compatible upstream releases.

Recheck on the next Jest or coverage-tooling release, or by 2027-01-08,
whichever comes first.

## Compiler compatibility

TypeScript remains on 6.0.3 because `ts-jest` 29.4.15 declares TypeScript
`>=4.3 <7`. A TypeScript 7 upgrade requires a separate compiler compatibility
migration.

## Maintenance checks

`npm run deps:update` uses `npm update --ignore-scripts` to preserve declared
dependency ranges. TypeScript remains on 6.x and `@types/node` on 20.x unless a
maintainer explicitly changes those ranges. Node typings remain a production
dependency because public attachment response types expose Node's `IncomingMessage`.

The dependency checks workflow uses npm 11.20.0 with Node 20 and Node 26. It
installs the lockfile with dependency scripts disabled, builds the SDK, checks
types, runs the existing tests, and fails on high or critical audit findings.
Integration tests still require local Mailinator environment configuration; the
workflow supplies no credentials.
