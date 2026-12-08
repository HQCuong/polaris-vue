<sub>**English** | [Tiếng Việt](./i18n/vi/CONTRIBUTING.md) | [한국어](./i18n/ko/CONTRIBUTING.md) | [简体中文](./i18n/zh/CONTRIBUTING.md) | [日本語](./i18n/ja/CONTRIBUTING.md) | [Deutsch](./i18n/de/CONTRIBUTING.md) | [Français](./i18n/fr/CONTRIBUTING.md) | [Español](./i18n/es/CONTRIBUTING.md) | [हिन्दी](./i18n/hi/CONTRIBUTING.md) | [Português (Brasil)](./i18n/pt/CONTRIBUTING.md) | [Русский](./i18n/ru/CONTRIBUTING.md)</sub>

# Contributing

Thanks for helping out. Bug reports, docs fixes and pull requests are all welcome.

Everyone taking part is expected to follow the [Code of Conduct](./CODE_OF_CONDUCT.md).

## Before you start

- **Bug or small fix?** Open a pull request directly, or an issue if you're not sure it's a bug.
- **New feature or a change to the public API?** Open an issue first so we can agree on the shape
  before you write the code.

## Setup

Use the Node version in [`.nvmrc`](./.nvmrc) (`nvm use`), then:

```sh
npm install            # also installs a pre-push hook that runs `npm run check`
npm run dev            # playground (src/App.vue) with live Polaris components
npm run docs:dev       # documentation site
```

## Ground rules

1. **Never edit `src/lib/generated/` or `docs/components/` by hand.** They are overwritten by the
   generators. Change `scripts/generate.mjs` / `scripts/generate-docs.mjs` (and the code they
   run, in `scripts/lib/`) instead, then run `npm run generate && npm run docs:generate` and
   commit the output.
2. **New form component needs v-model?** Add one line to `src/lib/overrides.ts` (the
   `overrides.spec.ts` drift guard points at exactly what's missing).
3. **Curated docs example?** Add `docs/examples/<tag>.md` (complex live demos go in
   `docs/examples/demos/*.vue`, since SFCs are immune to markdown-it mangling); the docs generator
   inlines it automatically. Hand-written best practices go in `docs/best-practices/<tag>.md`.
4. **Verify Polaris behavior in a real browser.** Claims about Polaris components (slot rules,
   rendering quirks) must be checked against the real CDN runtime (`polaris-2.js`), not just
   jsdom. See [`docs/guide/quirks.md`](./docs/guide/quirks.md) for previously verified findings.
5. **Add a test** for any behavior change in `src/lib/runtime/` or the generators.
6. **App Bridge changes are tested in a live Shopify admin before they merge.** App Bridge only
   runs inside the admin (`app-bridge.js` refuses to start on a standalone page), so jsdom tests
   and a local browser cannot show that a change to `src/lib/app-bridge/` works. You don't need a
   Shopify store to contribute:
   - **Required from you:** tests that run anywhere (`npx vitest run`), using stand-in `ui-*`
     elements where the change needs them.
   - **Optional, if you have a development store:** proof from the admin, which speeds up review.
     Attach a short screen recording or GIF (best for events and navigation), a screenshot, or
     the output of the admin E2E suite (`npm run e2e` in
     [`e2e/admin/`](./e2e/admin/README.md), which also explains the setup), with the date, browser
     and Vue version (`app-bridge.js` updates on its own from Shopify's CDN, so the date matters).
     Use a development store only, and keep customer data, access tokens and client secrets out
     of screenshots and recordings.
   - **No store?** Tick that box in the **App Bridge** section of the pull request template. The
     maintainer runs the E2E suite on their store before merging.

   Pull requests that change how these components behave get the `needs-admin-proof` label until
   proof is attached or the maintainer has run the suite (`admin-e2e-passed`). Changes that only
   touch types or docs, and the automated `@shopify/app-bridge-types` sync pull requests, are
   exempt.

## Scripts

The build and docs scripts in `scripts/` all follow one pattern:

- **Entry scripts** are the `scripts/*.mjs` files, the ones `package.json` and the workflows
  run. Each starts with a comment saying what it does and its `Usage:`, exports `main(argv)`
  and ends with `runIfMain(import.meta.url, main)`, so it can be imported without running.
- **Library code** lives in `scripts/lib/` (docs rendering in `scripts/lib/docs/`) and does
  nothing on import. **Hand-written data** lives in `scripts/data/`.
- `scripts/lib/cli.mjs` has the shared plumbing: `repoRoot`, `parseOptions` for
  command-line options, `fail(message)` / `assert` for errors (never `process.exit`), and
  `createLog` for output: progress on stdout, warnings on stderr, both as
  `[script-name] message`.
- `scripts/lib/manifest.mjs` is the only reader of the Polaris manifest: both generators
  render from the component model it returns. No script parses another script's output:
  `scripts/api-diff.mjs` compares `src/lib/generated/api.json`, which `npm run generate` writes.
- Tests are in `scripts/__tests__/` (`npx vitest run scripts/`), and `scripts/` is formatted
  with `npm run format`.

## Before opening a pull request

Run the same checks CI runs:

```sh
npm run verify       # regenerates, then the CI checks for the package (not the app or docs builds)
npm run docs:build   # if you touched docs or the docs generator
```

`npm run verify` runs `generate` and `docs:generate` (commit what they change), then the npm
scripts the workflows call one by one:

| Script | Checks |
| --- | --- |
| `npm run check` | `check:lint` (oxlint, eslint, oxfmt on `src/` and `scripts/`) and vue-tsc; also the pre-push hook |
| `npm test` | the unit tests (`vitest run`) |
| `npm run check:dist` | builds the library; the main entry carries no App Bridge code and tree-shakes |
| `npm run check:packed` | the packed package type-checks in a consumer app |
| `npm run check:generated` | CI only: `generate` and `docs:generate` leave no diff against the commit |

Then:

- **Add a line to `CHANGELOG.md`** under `## [Unreleased]` (in `Added`, `Changed`, `Fixed` or
  `Removed`) for anything a user of the package would notice. Docs-only and internal changes
  don't need one.
- **Title the PR in [Conventional Commits](https://www.conventionalcommits.org/) style**:
  `fix: ...`, `feat: ...`, `docs: ...`, `chore: ...`, `test: ...`. Mark breaking changes with `!`
  (`feat!: ...`).
- Keep one change per pull request.

## What happens after you open a pull request

- If this is your first contribution, GitHub Actions waits for a maintainer to approve the CI run.
  That's a GitHub safeguard for pull requests from forks, not a judgment on your change.
- The maintainer reviews, merges, and ships the change in the next release. Releases are cut by
  the maintainer (see [Releasing](./README.md#releasing)).

## Security

Found a vulnerability? Don't open an issue; see [SECURITY.md](./SECURITY.md).

## License

By contributing, you agree that your contributions are licensed under the [MIT License](./LICENSE).
