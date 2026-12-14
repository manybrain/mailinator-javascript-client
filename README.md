# Mailinator JavaScript SDK

The official Mailinator JavaScript SDK. This REST API client is implemented as a thin wrapper around the [Mailinator API](https://www.mailinator.com/documentation/docs/api/index.html). The OpenAPI specification is the source of truth for this client.

Uses [Microsoft's typed-rest-client](https://github.com/microsoft/typed-rest-client). All requests are async functions.

Requires Node.js 20 or later.

## API Reference

See [Mailinator's API Reference](https://www.mailinator.com/documentation/docs/api/index.html) for all of the currently available API endpoints.

## Request Classes and Deprecations

For the list of available Request classes in this SDK, see [REFERENCE.md](REFERENCE.md).

Note that some of the Request classes are deprecated and will be removed in a future version. See [ROADMAP.md](ROADMAP.md) for more information.

## Usage examples

See [EXAMPLES.md](EXAMPLES.md) for more code examples on how to use the client.

## Development

See [OpenAPI alignment](docs/openapi-alignment.md) for the SDK architecture, specification gap-analysis workflow, and implementation checklist.

#### Build tests

* `npm test`

#### Environment Configuration

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

By default, most of the tests are skipped. 

#### Build with tests

Most of the tests require env variables with valid values. Visit tests source code and review `EnabledIfEnvironmentVariable` wrapped parts. The more env variables you set, the more tests are run.

#### Create index

Run the in-repo barrel generator:

```bash
npm run generate:index
```

This command is also run automatically by `npm run build`.

#### Update dependencies

Update dependencies within the ranges declared in `package.json`, then build and
verify the result:

```bash
npm run deps:update
npm run build
npx tsc --noEmit
npm test
npm audit --package-lock-only --audit-level=high
```

The update command skips install scripts. Review changed dependencies before
running any additional scripts they require. Major upgrades need a separate
compatibility review; TypeScript stays below 7 until `ts-jest` supports it, and
Node typings stay on 20 to match the SDK's minimum runtime.

The dependency checks workflow runs clean installs, builds, type checks, tests,
and audits on Node 20 and Node 26 using npm 11.20.0. Node 20 is the SDK's minimum
compatibility target; Node 26 is the current LTS target. CI supplies no Mailinator
credentials, so environment-gated integration tests remain skipped. High and
critical audit findings fail CI; deferred moderate findings are tracked in
[the dependency audit](docs/dependency-audit.md).

## Publishing Changes

1. Merge to main
2. Update version + tag (npm version patch|minor|major)
3. Push tags (git push --follow-tags)
4. Publish (npm publish)
