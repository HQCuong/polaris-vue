## Summary

<!-- What does this change, and why? Link the issue if there is one (Fixes #123). -->

## How I verified it

<!-- Tests added or run, and for Polaris behavior: what you checked in a browser against polaris-2.js. -->

## App Bridge

<!-- Only if this PR changes how src/lib/app-bridge/ behaves (see CONTRIBUTING, ground rule 6).
     Otherwise delete this section. Use a development store; no customer data or secrets. -->

- [ ] Tested in a live Shopify admin on a development store
- Tested with (date, browser, Vue version):
- Evidence (screen recording, screenshot or `npm run e2e` output):

## Checklist

- [ ] PR title follows Conventional Commits (`fix: ...`, `feat: ...`, `docs: ...`)
- [ ] `npm run check` and `npx vitest run` pass
- [ ] Generated files are regenerated, not hand-edited (`npm run generate && npm run docs:generate`)
- [ ] `CHANGELOG.md` has an entry under `[Unreleased]` (if users would notice the change)
