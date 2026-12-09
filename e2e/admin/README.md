# Admin E2E harness for `polaris-vue-elements/app-bridge`

A local-only test setup that checks the App Bridge wrappers (`Modal`, `SaveBar`,
`TitleBar`, `NavMenu`, `AppWindow`, `useAppBridge`) inside a real Shopify admin.

- `src/`: a minimal embedded app (Vite + Vue 3 + Vue Router, no backend, no Admin API
  calls). It imports the wrappers from this repository's source
  (`../../src/lib`), not from npm. Each scenario is one route, and each route shows its
  state in the DOM (`data-testid` counters) for the tests to read.
- `tests/`: a Playwright suite that opens the app inside `admin.shopify.com`, with a saved,
  logged-in session (or in your own logged-in Chrome, if you prefer).
- `shopify.app.toml`, `shopify.web.toml`: the app configuration for Shopify CLI.

Contributors don't need this to open a pull request: a change to how `src/lib/app-bridge/`
behaves is checked here by the maintainer before it merges
([CONTRIBUTING, ground rule 6](../../CONTRIBUTING.md#ground-rules)). If you do have a
development store, the output of `npm run e2e` is one way to attach proof yourself.

Maintainer: after a passing run on a pull request's latest commit, add the `admin-e2e-passed`
label to it; new commits remove that label again.

Nothing here is part of the npm package (the root `package.json` `files` lists only
`dist`, the tokens, `CHANGELOG.md` and `AGENTS.md`), and no CI workflow runs it: it needs a
logged-in admin session and a running `shopify app dev`.

## Why it runs in the admin

`app-bridge.js` only works inside the admin's iframe. Opened on its own, it throws
"missing required configuration fields: shop"; with `?shop=&host=` it redirects the whole
page to accounts.shopify.com. The admin renders modals, the save bar, the title bar,
toasts and the app nav itself, outside the app's iframe, so the tests look at both:

| What | Where it renders | How the tests reach it |
| --- | --- | --- |
| The app (each scenario page) | the admin's app iframe | `page.frameLocator('iframe[name="app-iframe"]')` (`admin.app`) |
| Title bar, save bar, toasts, app nav, modal header and footer buttons | the admin page | `page.getByRole(...)` / `page.getByText(...)` (top frame only) |
| Modal HTML content, `src` modal routes, app window routes | further iframes of the admin page | `admin.frameWith(selector)` |

## Prerequisites

- A free Shopify developer account (Partner account) and a dev store. Shopify now manages
  both from the Dev Dashboard at <https://dev.shopify.com/dashboard>
  ([Build More, Manage Less](https://shopify.dev/changelog/blog/improved-building-for-partners)).
  With the CLI you can also create a dev store with `npx shopify store create dev`.
- Shopify CLI comes with the harness: `@shopify/cli` is a devDependency, installed by the
  `npm install` below, so this version is pinned with the repository. Run it as
  `npx shopify` from `e2e/admin/` (a global install works too).

- Node as required by the root `package.json`.
- Google Chrome. The suite launches your installed Chrome by default
  (`E2E_BROWSER_CHANNEL=chromium` switches to Playwright's bundled Chromium; install it with
  `npx playwright install chromium`).

## One-time setup

All commands run in `e2e/admin/`.

1. Install the harness's own dependencies, Shopify CLI included (separate from the root
   package):

   ```sh
   cd e2e/admin
   npm install
   ```

2. Create the app and link this directory to it:

   ```sh
   npx shopify app config link
   ```

   Choose "create a new app" (or pick an app you created in the Dev Dashboard). The command
   "pulls app configuration from the Developer Dashboard and creates or overwrites a
   configuration file"
   ([app config link](https://shopify.dev/docs/api/shopify-cli/app/app-config-link)).
   If it asks for a configuration name, enter `local`: it then writes
   `shopify.app.local.toml` (gitignored) and leaves the placeholder `shopify.app.toml`
   alone; pass `--config local` to the commands below. If it overwrites
   `shopify.app.toml` instead, do not commit that change.

   Then check the linked file against the placeholder `shopify.app.toml` and keep:

   - `embedded = true`
   - `handle = "polaris-vue-elements-e2e"` (or note the handle it has: it is the URL slug,
     `admin.shopify.com/store/<store>/apps/<handle>`)
   - `[access_scopes] scopes = ""`, with no `use_legacy_install_flow`: Shopify managed
     installation, no OAuth code, and no scopes since the app calls no Admin API
   - `[build] automatically_update_urls_on_dev = true`, so `shopify app dev` writes the
     tunnel URL into `application_url` and `redirect_urls`

   Key reference: [App configuration](https://shopify.dev/docs/apps/build/cli-for-apps/app-configuration).

3. Start the app on your dev store and install it:

   ```sh
   npx shopify app dev            # or: npx shopify app dev --config local
   ```

   Pick the dev store when asked (or set `[build] dev_store_url`). The CLI runs the
   command from `shopify.web.toml` (`npm run dev`, the Vite server), passing it `PORT`,
   `SHOPIFY_API_KEY` and the public URL as environment variables
   ([App structure](https://shopify.dev/docs/apps/build/cli-for-apps/app-structure)),
   and serves it through a tunnel ([app dev](https://shopify.dev/docs/api/shopify-cli/app/app-dev)).
   `vite.config.ts` copies `SHOPIFY_API_KEY` to `VITE_SHOPIFY_API_KEY` for the
   `<meta name="shopify-api-key">` tag and allows the tunnel host. Open the preview link
   the CLI prints and accept the install.

4. Tell the suite where the app is. Copy `.env.example` to `.env` (gitignored) and set:

   ```sh
   E2E_STORE=<store>            # admin.shopify.com/store/<store>
   E2E_APP_HANDLE=polaris-vue-elements-e2e
   ```

   The suite stops with a message naming the missing variable if either is unset.

5. Save a logged-in admin session:

   ```sh
   npm run e2e:login
   ```

   A Chrome window opens on `admin.shopify.com/store/<store>`. Log in by hand (the test
   waits up to 15 minutes). When the store admin has loaded, the session (cookies and
   storage) is saved to `.auth/state.json` (gitignored). The harness never reads, types or
   stores credentials. Run it again when the session expires. (Logging in this way worked
   on 2026-12-01.)

   To skip this step and use the Chrome you are already logged in with, see
   [Option: use your own Chrome](#option-use-your-own-chrome).

## Daily run

Terminal 1:

```sh
cd e2e/admin
npx shopify app dev            # keeps the tunnel and the Vite server running
```

Terminal 2:

```sh
cd e2e/admin
npm run e2e                                 # all specs, one worker
npx playwright test --project=admin modal   # one spec
npx playwright test --project=admin -g Save # tests whose name matches
npm run e2e:report                          # the HTML report
```

To check the production build instead of the Vite dev server (CSS is then a `<link>`
stylesheet instead of injected `<style>` tags, which matters for the CSS scenario),
temporarily set `dev = "npm run preview"` in `shopify.web.toml`.

`npx shopify app dev --use-localhost` avoids the tunnel
([Networking options](https://shopify.dev/docs/apps/build/cli-for-apps/networking-options));
the browser then needs to trust the CLI's local certificate.

## How a run works

- **One window, one tab.** All tests run in one tab (`tests/fixtures.ts`). The first test
  loads the admin; each later test moves to its route with the app's own router (through
  `/`, so the page component mounts afresh), as a NavMenu click would, instead of reloading
  the admin. After a failed test Playwright starts a new worker, which opens a new window
  and loads the admin again.
- **Clean hand-over between tests.** Moving to `/` unmounts the previous scenario's page.
  Before the next test starts, the suite waits until the admin shows no dialog, save bar,
  modal or app window frame (up to 15 seconds), and checks that unmounting recorded no app
  error. If either fails, that test stops with "the previous scenario left an overlay open"
  or "Unmounting the previous scenario recorded app errors", so the cause points at the
  previous scenario's cleanup rather than at the test that happened to run next. Each test
  then only counts app errors recorded after its own `open()`.
- **Failures.** A failed test keeps a screenshot of the suite's tab in `test-results/`.
  Traces and videos are off: the tab is shared by all tests.
- **Logged out?** When the saved session has expired, the run stops with "The saved admin
  session has expired". Run `npm run e2e:login` again; delete `.auth/` to forget it.

## Option: use your own Chrome

Set `E2E_CHROME=attach` (in `.env` or the shell) to run the suite in the Google Chrome you
are already logged in with, instead of a launched browser with a saved session. There is no
`npm run e2e:login` step then. This is optional and has trade-offs; the default works for
everyone. The main one: a launched browser keeps running in a covered window, while your
own Chrome stops painting it, so in this mode the suite's window must stay on screen.

1. Use Google Chrome 144 or later, logged in to `admin.shopify.com/store/<store>`.
2. Open `chrome://inspect/#remote-debugging` and allow remote debugging. Chrome writes its
   debugging endpoint to `DevToolsActivePort` in its user data directory, which the suite
   reads (`tests/browser.ts`). `E2E_CHROME` can also be a `ws://`, `wss://`, `http://` or
   `https://` endpoint, or the path to another `DevToolsActivePort` file (for example Chrome
   Beta's). It is read only when a run attaches, so `--list` and `e2e:login` never need it.
3. Run `npm run e2e` and click **Allow** when Chrome asks.

What to expect:

- The suite opens a new 1440×900 window in your Chrome and runs every test in one tab
  there. It attaches with Playwright's `noDefaults` option, so it does not change your
  other tabs (no focus emulation, no download redirection); focus emulation is turned on for
  the suite's tab only. That window closes at the end and Chrome keeps running.
- Keep the suite's window on screen, not minimised or fully covered, including by other
  apps. A Chrome that Playwright launches has background throttling turned off; yours does
  not, and it stops painting a covered window. Playwright then never sees a button as
  stable, and clicks time out with "waiting for element to be visible, enabled and
  stable". The suite raises its window once when it opens it. When a test fails, the run
  prints a `[paint]` line that says whether the window was still painting.
- Chrome asks you to allow each new debugging connection. A run without failures connects
  once; each failed test adds one prompt, because Playwright restarts its worker.
- Remote debugging gives the connected tool your whole profile (every site you are logged in
  to), so allow it only for tools you trust, and turn it off when you don't need it.
- Screenshots, videos, traces and the page snapshot in `error-context.md` are off in this
  mode, since they would capture your other tabs. A failure reports the assertion only. If
  traces or screenshots are turned on anyway (`--trace on`, UI mode, an editor
  integration), the suite refuses to attach.

## Docs examples

The `tests/examples-*.spec.ts` specs run the code of the "## Examples" sections of
`docs/app-bridge/*.md` (one spec per page), as the docs show it.

- **Extractor.** `npm run examples` (`scripts/extract-examples.mjs`) copies every `vue` and
  `ts` code block under "## Examples" into `src/examples/<page>/<anchor>/`. Don't edit
  those files: change the docs, then run it again. `src/examples/manifest.json` lists the
  files it writes.
- **Staleness check.** `npm run examples:check`, and the root test
  `scripts/__tests__/admin-e2e-examples.spec.mjs` (part of `npm test`), fail when the copies
  differ from the docs.
- **Type checks.** `npm run type-check` checks the harness, then the examples again under
  `strictTemplates` (`tsconfig.examples.json`, also `npm run type-check:strict-examples`).
- **Mock API.** The examples call `fetch('/api/...')`. The harness has no backend, so the
  Vite server answers those from memory (`mock-api.ts`), with `/api/__e2e/*` endpoints for
  the suite to reset the data, make a request fail, and read the request log. A passing
  test shows what the example does in the admin around its request, nothing about a real
  backend.
- **Hand-written files.** `src/examples-host/hosts.ts` puts each example on screen: its
  route and props, or, for an example that is a whole app, `?e2e-example=<id>`. These are
  stand-ins, not docs code: `src/examples-host/StubPage.vue` (routes an example links to or
  loads but the docs don't show), `ModalByIdHost.vue` and `ReviewRequestHost.vue` (the
  surroundings the docs describe), and the files in `src/examples/` that `manifest.json`
  doesn't list (the pages of `nav-menu/example-app-nav-routes`, and
  `nav-menu/example-nav-menu-routes/router.ts`).
- **Run.** As in [Daily run](#daily-run), for example
  `npx playwright test --project=admin examples-save-bar`. The home page of the app lists
  the example pages.

## What each spec checks

The names of tests that cover the "not yet verified" notes in `docs/app-bridge/` start
with `checklist:`.

| Doc note (docs/app-bridge) | Test |
| --- | --- |
| modal.md: Vue event handling and `s-*` elements inside the moved content | `modal.spec.ts` › checklist: Vue @click and s-* elements work inside teleported Modal content |
| modal.md: Vue updates inside the moved content | `modal.spec.ts` › a reactive counter inside the modal updates while it is open |
| modal.md: `v-model` on the `<textarea>` | `modal.spec.ts` › v-model on a textarea inside the modal sees typing |
| Modal.ts: whether App Bridge replaces `content` across `show()` | `modal.spec.ts` › checklist: modal.content identity across show(), content stays reactive after reopening twice |
| TitleBar button `@click` (in a modal) | `modal.spec.ts` › checklist: TitleBar child sets the modal heading and its buttons run @click |
| title-bar.md: a title that changes while the modal is open | `modal.spec.ts` › checklist: a TitleBar title changed while the modal is open updates the heading |
| modal.md: `src` modal | `modal.spec.ts` › src modal loads an app route and closes from its TitleBar button |
| Modal `v-model:open` when the admin closes it | `modal.spec.ts` › closing the modal from the admin (Escape) updates v-model:open and fires @hide |
| save-bar.md: `v-model:open`, Save / Discard `@click` | `save-bar.spec.ts` › v-model:open shows…, setting open to false…, Save button…, Discard button… |
| save-bar.md: `discardConfirmation` | `save-bar.spec.ts` › checklist: discardConfirmation asks before Discard runs |
| title-bar.md: page title bar, button `@click` | `title-bar.spec.ts` › title shows…, checklist: TitleBar primary and secondary buttons run @click |
| title-bar.md: reactive `title` | `title-bar.spec.ts` › checklist: a reactive title change updates the admin title bar |
| nav-menu.md: `<s-app-nav>` with Vue Router | `app-nav.spec.ts` (all three tests; the app renders `<s-app-nav>` when loaded with `?e2e-nav=s-app-nav`) |
| nav-menu.md: NavMenu with Vue Router | `nav-menu.spec.ts` › checklist: a NavMenu link navigates with Vue Router without reloading the app, plus the sidebar, RouterLink and back-button tests |
| app-window.md: `v-model:open`, `@show` / `@hide` | `app-window.spec.ts` (all three tests) |
| use-app-bridge.md: `toast`, `loading`, `config` | `use-app-bridge.spec.ts` (all four tests) |
| modal.md: CSS inside the modal iframe | `css.spec.ts` › checklist: app CSS (global, scoped SFC, tokens.css) applies inside Modal content |

Every test also fails if the app recorded a Vue error or an uncaught error after its own
`open()` (read through `window.e2eDiagnostics`; the page footer shows the same list as
`app-errors`).

### How the admin renders App Bridge UI

Shopify does not document this as DOM. The suite relies on the following, all seen in the
admin on 2026-11-30. If a test starts failing on one of them rather than on the wrapper,
adjust the locator, not the library:

- The app iframe is `iframe[name="app-iframe"]` (override with `E2E_APP_IFRAME_SELECTOR`).
- Admin-rendered buttons are reachable by role and label: title bar and modal buttons by
  their text, the save bar's as "Save" and "Discard", the discard confirmation as a
  `dialog` with a "discard" button. The page title shows as a heading (and again in a
  breadcrumb link).
- Escape closes a modal. It does not close an app window; the window's header has an
  enabled "Close" button (the admin also shows a disabled one).
- The admin animates modal and app window frames in, and the app iframe back after they
  close. `frameWith()` and `open()` wait until the frame stops moving, since Playwright only
  checks that an element is still inside its own frame.
- NavMenu links follow the link the app rendered: a `RouterLink` navigates with Vue Router,
  a plain `<a>` reloads the app. The test app uses `RouterLink`, like the router `Link` in
  Shopify's React Router app template. An `<s-app-nav>` item reloads the app at its route (2026-12-01, 2026-12-09). Shopify's
  app nav reference says the admin does that when the app's client-side router doesn't
  handle the click.
- The admin passes a query string on the admin URL to the app iframe. The app iframe can't
  use `sessionStorage`.
- Between tests, "no overlay" means no visible `dialog`, no visible "Save" or "Discard"
  button and no visible admin frame besides the app's. If the admin keeps one of these on
  screen when nothing is open, every test after the first fails in `open()` with "the
  previous scenario left an overlay open"; adjust `expectNoOverlay()` in
  `tests/fixtures.ts`.
- The loading bar is not asserted; the test records whether a `role="progressbar"` was
  seen as an annotation.

## Results

Record each run here. Only remove an "unverified" note from the docs for behaviour a run
actually observed.

| Behaviour | Passed on (date) | Runtime versions (app-bridge.js, polaris-2.js, Chrome, `@playwright/test`) | Notes |
| --- | --- | --- | --- |
| Modal: v-model:open, @show / @hide | 2026-11-30 | CDN channel on that date; Chrome 158.0.8127.88; 1.65.1 | Admin close: Escape |
| Modal: Vue @click and s-* elements in content | 2026-11-30 | CDN channel on that date; Chrome 158.0.8127.88; 1.65.1 |  |
| Modal: reactive content while open | 2026-11-30 | CDN channel on that date; Chrome 158.0.8127.88; 1.65.1 |  |
| Modal: textarea v-model | 2026-11-30 | CDN channel on that date; Chrome 158.0.8127.88; 1.65.1 |  |
| Modal: TitleBar heading and button @click | 2026-11-30 | CDN channel on that date; Chrome 158.0.8127.88; 1.65.1 |  |
| Modal: title change while open | 2026-11-30 | CDN channel on that date; Chrome 158.0.8127.88; 1.65.1 |  |
| Modal: content identity across show(), reopen twice | 2026-11-30 | CDN channel on that date; Chrome 158.0.8127.88; 1.65.1 | Same `content` element on every show() |
| Modal: src variant | 2026-11-30 | CDN channel on that date; Chrome 158.0.8127.88; 1.65.1 |  |
| SaveBar: v-model:open, Save / Discard @click | 2026-11-30 | CDN channel on that date; Chrome 158.0.8127.88; 1.65.1 |  |
| SaveBar: discardConfirmation | 2026-11-30 | CDN channel on that date; Chrome 158.0.8127.88; 1.65.1 |  |
| TitleBar (page): title, buttons, reactive title | 2026-11-30 | CDN channel on that date; Chrome 158.0.8127.88; 1.65.1 |  |
| s-app-nav: sidebar links, route via reload, back | 2026-12-01 | CDN channel on that date; Chrome 158.0.8127.88; 1.65.1 | The admin reloads the app at the item's route; Shopify's reference: "Otherwise, the Shopify admin reloads your app at the route" |
| NavMenu: sidebar links, Vue Router without reload, back | 2026-11-30 | CDN channel on that date; Chrome 158.0.8127.88; 1.65.1 | Needs `RouterLink` children; a plain `<a>` reloads the app |
| AppWindow: open / close, @show / @hide | 2026-11-30 | CDN channel on that date; Chrome 158.0.8127.88; 1.65.1 | Admin close: the window's Close button (Escape doesn't close it) |
| useAppBridge: config, toast, loading | 2026-11-30 | CDN channel on that date; Chrome 158.0.8127.88; 1.65.1 | Loading bar not asserted |
| CSS in Modal content | 2026-11-30 | CDN channel on that date; Chrome 158.0.8127.88; 1.65.1 |  |

`app-bridge.js` and `polaris-2.js` load from Shopify's CDN and change independently of
this package, so always record the run date with the result.
