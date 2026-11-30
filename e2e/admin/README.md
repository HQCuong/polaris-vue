# Admin E2E harness for `polaris-vue-elements/app-bridge`

A local-only test setup that checks the App Bridge wrappers (`Modal`, `SaveBar`,
`TitleBar`, `NavMenu`, `AppWindow`, `useAppBridge`) inside a real Shopify admin.

- `src/`: a minimal embedded app (Vite + Vue 3 + Vue Router, no backend, no Admin API
  calls). It imports the wrappers from this repository's source
  (`../../src/lib`), not from npm. Each scenario is one route, and each route shows its
  state in the DOM (`data-testid` counters) for the tests to read.
- `tests/`: a Playwright suite that opens the app inside `admin.shopify.com` with a saved,
  logged-in session.
- `shopify.app.toml`, `shopify.web.toml`: the app configuration for Shopify CLI.

Contributors don't need this to open a pull request: a change to how `src/lib/app-bridge/`
behaves is checked here by the maintainer before it merges
([CONTRIBUTING, ground rule 6](../../CONTRIBUTING.md#ground-rules)). If you do have a
development store, the output of `npm run e2e` is one way to attach proof yourself.

Maintainer: after a passing run on a pull request's latest commit, add the `admin-e2e-passed`
label to it; new commits remove that label again.

Nothing here is part of the npm package (the root `package.json` `files` lists only
`dist`, the tokens, `CHANGELOG.md` and `AGENTS.md`), and no CI workflow runs it: it needs a
human-logged-in admin session and a running `shopify app dev`.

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
  With the CLI you can also create a dev store with `shopify store create dev`.
- Shopify CLI:

  ```sh
  npm install -g @shopify/cli@latest
  shopify version
  ```

- Node as required by the root `package.json`.
- Playwright's Chromium. `@playwright/test` is pinned to `1.65.1`, which uses Chromium
  build 1255; if that is not in `~/Library/Caches/ms-playwright`, run
  `npx playwright install chromium`.

## One-time setup

All commands run in `e2e/admin/`.

1. Install the harness's own dependencies (separate from the root package):

   ```sh
   cd e2e/admin
   npm install
   ```

2. Create the app and link this directory to it:

   ```sh
   shopify app config link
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
   shopify app dev            # or: shopify app dev --config local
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

   A Chromium window opens on `admin.shopify.com/store/<store>`. Log in by hand (the
   test waits up to 15 minutes). When the store admin has loaded, the browser session is
   saved to `.auth/state.json` (gitignored). The harness never reads, types or stores
   credentials. If Shopify's login rejects the automation browser, set
   `E2E_BROWSER_CHANNEL=chrome` to use your installed Google Chrome instead.

## Daily run

Terminal 1:

```sh
cd e2e/admin
shopify app dev                # keeps the tunnel and the Vite server running
```

Terminal 2:

```sh
cd e2e/admin
npm run e2e                    # all specs, headed, one worker
npx playwright test modal      # one spec
npm run e2e:report             # the HTML report, with traces of failed tests
```

Set `E2E_HEADLESS=1` to run without a window (the admin may treat a headless browser
differently).

To check the production build instead of the Vite dev server (CSS is then a `<link>`
stylesheet instead of injected `<style>` tags, which matters for the CSS scenario),
temporarily set `dev = "npm run preview"` in `shopify.web.toml`.

`shopify app dev --use-localhost` avoids the tunnel
([Networking options](https://shopify.dev/docs/apps/build/cli-for-apps/networking-options));
the browser then needs to trust the CLI's local certificate.

## Re-login

When the saved session expires, `Admin.open()` fails with "The saved admin session has
expired". Run `npm run e2e:login` again. Delete `.auth/` to forget the session.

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
| nav-menu.md: NavMenu with Vue Router | `nav-menu.spec.ts` › checklist: a NavMenu link navigates with Vue Router without reloading the app, plus the sidebar, RouterLink and back-button tests |
| app-window.md: `v-model:open`, `@show` / `@hide` | `app-window.spec.ts` (all three tests) |
| use-app-bridge.md: `toast`, `loading`, `config` | `use-app-bridge.spec.ts` (all four tests) |
| modal.md: CSS inside the modal iframe | `css.spec.ts` › checklist: app CSS (global, scoped SFC, tokens.css) applies inside Modal content |

Every test also fails if the app recorded a Vue error or an uncaught error (the
`app-errors` footer).

### Assumptions to confirm on the first run

These depend on how the admin renders App Bridge UI, which Shopify does not document as
DOM. If a test fails on one of them rather than on the wrapper, adjust the locator, not the
library:

- The app iframe is `iframe[name="app-iframe"]` (override with `E2E_APP_IFRAME_SELECTOR`).
- Admin-rendered buttons are reachable by role and label: title bar and modal buttons by
  their text, the save bar's as "Save" and "Discard", the discard confirmation as a
  `dialog` with a "discard" button.
- Escape closes a modal and an app window.
- The loading bar is not asserted; the test records whether a `role="progressbar"` was
  seen as an annotation.

## Results

Record each run here. Only remove an "unverified" note from the docs for behaviour a run
actually observed.

| Behaviour | Passed on (date) | Runtime versions (app-bridge.js, polaris-2.js, Chrome, `@playwright/test`) | Notes |
| --- | --- | --- | --- |
| Modal: v-model:open, @show / @hide | | | |
| Modal: Vue @click and s-* elements in content | | | |
| Modal: reactive content while open | | | |
| Modal: textarea v-model | | | |
| Modal: TitleBar heading and button @click | | | |
| Modal: title change while open | | | |
| Modal: content identity across show(), reopen twice | | | |
| Modal: src variant | | | |
| SaveBar: v-model:open, Save / Discard @click | | | |
| SaveBar: discardConfirmation | | | |
| TitleBar (page): title, buttons, reactive title | | | |
| NavMenu: sidebar links, Vue Router without reload, back | | | |
| AppWindow: open / close, @show / @hide | | | |
| useAppBridge: config, toast, loading | | | |
| CSS in Modal content | | | |

`app-bridge.js` and `polaris-2.js` load from Shopify's CDN and change independently of
this package, so always record the run date with the result.
