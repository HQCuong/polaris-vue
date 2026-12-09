# Changelog

All notable changes to `polaris-vue-elements` are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html). While the version is `0.x`,
minor releases may include breaking changes, which are always called out below.

Wrapper and type changes follow `@shopify/polaris-types`, whose major version matches the
[Polaris CDN](https://polaris-vue-elements.dev/guide/quirks)
major your app loads (`polaris-1.js`, `polaris-2.js`, …).

## [Unreleased]

## [0.10.3] - 2026-12-09

### Fixed

- A raw `<s-link rel="home">` inside `<s-app-nav>`, which Shopify documents to set the
  app's home page, type-checks under `strictTemplates` with the opt-in
  `polaris-vue-elements/app-bridge/elements` types. Before, `rel` was a type error. Only
  the raw tag takes it: `rel` is App Bridge's, not a Polaris prop, so `SLink` and
  `LinkElement` are unchanged; in a file that imports `SLink`, a raw `<s-link>` is checked
  as `SLink`. `PolarisElementTag` takes the tag name as an optional fourth type argument
  for this.
- The App Bridge docs example "Ask before leaving with Vue Router" no longer leaves the
  navigation waiting forever. On the web, `shopify.saveBar.leaveConfirmation()` shakes the
  save bar and its promise stays pending, as Shopify documents; the guard now cancels the
  navigation instead of awaiting it. Every App Bridge docs example now runs in a live
  admin (`e2e/admin`), and each page says what could not be checked there.

## [0.10.2] - 2026-12-09

No change to the public API or behaviour. This release ships internal restructuring,
checked by the unit tests and, for `polaris-vue-elements/app-bridge`, by the live-admin
E2E suite (32/32).

### Changed

- `polaris-vue-elements/app-bridge`: `Modal`, `SaveBar` and `AppWindow` are built from one
  shared overlay definition, and `TitleBar` and `NavMenu` from one pass-through
  definition. Rendered markup, events, `v-model:open` timing and types are unchanged;
  the subpath bundle is slightly smaller (4.51 kB, was 4.56 kB).
- The wrapper runtime is split into focused modules (property delivery, `v-model`), and
  the build scripts follow one pattern. A packaging check now fails if a published
  declaration points at a `.ts` source file.

## [0.10.1] - 2026-12-08

### Fixed

- `<button variant="primary">` (and `tone`, `loading`, and `variant` on `<a>`) inside
  `SaveBar` and `TitleBar` type-checks under `strictTemplates` with only
  `polaris-vue-elements/app-bridge` imported. Before, it needed the opt-in
  `polaris-vue-elements/app-bridge/elements` types, so the documented usage was a type
  error. As with `@shopify/app-bridge-types` for React, this applies to every `<button>`
  and `<a>` in an app that imports `polaris-vue-elements/app-bridge`.
- After an IME composition, Safari and Firefox fire one more `input` with the same text;
  `v-model` no longer updates the model a second time for it.

## [0.10.0] - 2026-12-08

### Added

- Named slots are typed from the manifest: a misspelled `<template #primry-action>` is a
  type error under vue-tsc. The default slot is accepted on every wrapper. `SPage` also
  takes the App Bridge title-bar slot `accessory`, which Shopify documents but the Polaris
  manifest leaves out.
- `v-model` takes a ref that starts as `null` (`ref<string | null>(null)`), which was a
  type error. `null` resets the element like `undefined`.

### Changed

- **Breaking (types):** a named slot that the component's reference does not list is a
  type error, with or without `strictTemplates`, and so is one passed to Vue Test Utils'
  `mount(..., { slots })`. The wrappers still forward any slot at runtime: for a slot the
  types lack, use a dynamic name (`<template #[name]>`) or put `slot="name"` on a child in
  the default content, and please open an issue if Shopify documents it.
- A bare `data` attribute is no longer accepted as a data attribute (`data-*` still is).
- `null` on a property prop (`:value`, `:checked`, `:values`) now means "not set", as for
  Vue's own DOM props: the element is reset to its default. A plain `:checked="null"`
  used to set `false`.

### Fixed

- `v-model` on a text field waits for an IME composition to finish, like `v-model` on an
  `<input>`: typing "việt" with a Vietnamese, Chinese or Japanese input method updates
  the model once with the finished word, not with "v", "vi", "việ". A re-render during
  the composition (a character counter, a validation message) leaves the text being
  composed alone.

## [0.9.1] - 2026-12-07

### Fixed

- Setting a bound value back to `undefined` (`v-model`, `:value`, `:checked`, `:values`)
  now resets the element. Before, the element kept the last value: `SSelect` still showed
  the old option and `SChoiceList` the old selection (text fields and checkboxes happened
  to clear through their attribute). The element gets `undefined`, which restores its
  default: empty, or `defaultValue` / `defaultChecked` when you set one. `SChoiceList`'s
  `values` gets `[]`, because the element rejects `undefined` there. While the field has
  focus, the text being typed is still left alone (`.trim`, `.number`, `.lazy`), also when
  your model maps an empty field to `undefined`.
- Changing a `SChoiceList` array in place (`selected.value.push('b')`) now updates the
  element, with `v-model` and with `:values` plus `@change`. Before, the element's `values`
  read back the new item but the choice stayed unticked on screen. The wrapper now hands
  the element a copy of the array and compares it with the last one it handed over.

## [0.9.0] - 2026-12-07

### Added

- An element type for every Polaris tag (`TextFieldElement`, `CheckboxElement`,
  `ChoiceListElement`, …), with the element's properties, readonly members (`files` on
  `DropZoneElement`) and methods. It types the wrapper's `$el` (before: `HTMLElement` for
  all but `ModalElement`) and `currentTarget` in its listeners. Once the Polaris runtime has
  defined the element, every property is present: the runtime returns a property's default
  (`''`, `false`, `[]`) when it is unset. A prop that `HTMLElement` also declares takes the
  Polaris type, as in Shopify's element classes (`prefix` on `TextFieldElement` is the
  field's prefix, not the DOM's namespace prefix).
- `currentTarget` in event listeners is typed as the element, for the Polaris events, the
  native listeners and the App Bridge components' `show` / `hide`, the way
  `@shopify/polaris-types` types its own listeners: `@input="name =
  $event.currentTarget.value"` type-checks with no cast. `target` keeps its DOM type, since
  the event may come from an element inside. The `ElementEvent` type is exported.

### Fixed

- The documented controlled-input pattern (`@input="name = $event.target.value"`, in
  AGENTS.md and the v-model section of every form component page) failed type-checking:
  `target` is `EventTarget | null`. The docs now read `$event.currentTarget`.
- `v-model.number` on the string models could not be type-checked: a `number | string` ref,
  as the 0.8.0 notes advised, was rejected (`string | number` is not assignable to
  `string`). Every string model now also takes a number in (vue-tsc does not tell the
  types which modifiers are set), and the wrapper writes it to the element as a string (the
  Polaris runtime would otherwise keep the number until the user types). A `.number` ref is
  still typed `number | string`, not `number`: an empty field gives `''`.
- With `.number`, `.trim` or `.lazy`, the wrapper wrote the model back over the text being
  typed: "-0.5" could not be entered in an `SNumberField` (it became "0.5"), "1." lost its
  ".", and a `.trim` field or a `.lazy` field that re-rendered could lose what was typed.
  The wrapper now leaves the field alone when its text already matches the model, as
  Vue's own `v-model` does on an `<input>`.
- Projects with `moduleResolution` `node16` or `nodenext` saw no exports from
  `polaris-vue-elements` (`Module has no exported member 'SButton'`) or its subpaths: the
  published `.d.ts` files used extensionless relative imports. They now use `.js`
  extensions, and the declaration build runs under NodeNext so an extensionless import fails
  the build.
- With `strictTemplates`, vue-tsc rejected `ref`, `key`, `class`, `style`, `slot`, HTML,
  `aria-*` and `data-*` attributes and native listeners such as `@keydown` on the wrappers,
  the App Bridge components and the raw tags typed by `polaris-vue-elements/elements` and
  `polaris-vue-elements/app-bridge/elements`, although all of them reach the element at
  runtime. Their types now accept these; unknown props and wrongly typed values are still
  errors. This also types the event in an inline native listener on the 31 tags that
  declare no events of their own (`<SBox @click="(e) => e.clientX">` failed with
  "`clientX` does not exist on type `never`", in every mode).

### Changed

- **Breaking (types):** HTML attributes and native listeners on the wrappers, the App Bridge
  components and the typed raw tags are now type-checked against Vue's HTML attribute types, with or without
  `strictTemplates`: `<SButton :role="1">` or `@keydown="(e: MouseEvent) => …"`, accepted
  before, is now a type error.
- **Breaking (types):** `ModalElement` now lists the element's properties (`heading`, `size`, `padding`,
  `accessibilityLabel`) as well as its methods, so an object built by hand as a
  `ModalElement` (a test double with only the three methods) no longer type-checks.

## [0.8.1] - 2026-12-01

### Added

- `AppBridgeModalProps` in `polaris-vue-elements/app-bridge`: the same type as its
  `ModalProps`, under a name that doesn't clash with the main entry's `ModalProps` (for
  `SModal`) when a file imports both.
- Behaviour tests for the App Bridge wrappers, with stand-in `ui-modal`, `ui-save-bar` and
  `s-app-window` elements.

### Fixed

- The development warning when an App Bridge element is still undefined 3 s after mount
  never showed in Vite or webpack apps: a `typeof process` guard was always false in the
  browser. It now shows in development builds and is skipped in production.

### Changed

- Docs: the App Bridge overview, Getting started, the README and `AGENTS.md` say the
  App Bridge components are optional, and apps that don't import them ship none of their
  code.

- Docs: the App Bridge pages record what a run of the admin E2E suite showed in a live
  Shopify admin on 2026-11-30, in place of the "not verified" notes: Vue handlers,
  reactivity, `v-model` and `s-*` elements work inside `Modal` content, and a `TitleBar`
  title that changes while the modal is open updates its header. The beta notice no longer
  says the components are untested.
- Docs: `NavMenu` with Vue Router takes `RouterLink` children; a plain `<a>` makes the admin
  reload the app. Escape doesn't close an `AppWindow`; its header's Close button does, and
  updates `v-model:open`.
- Docs: with Vue Router, an `<s-app-nav>` item makes the admin reload the app (seen
  2026-12-01), although Shopify's reference says it doesn't.
- Docs: the App Bridge pages are updated in every docs language.

## [0.8.0] - 2026-11-30

### Added

- `v-model` modifiers on the form wrappers: `.lazy` updates the model on `change` instead of
  `input`, and `.trim` and `.number` work on the string models (`STextField`, `SSelect`, …).
  `modelModifiers` is no longer passed through to the element as an attribute.

### Changed

- **Breaking (types):** `v-model` is typed per wrapper, with the type of the prop it binds:
  `string` for the text-like fields and `SSelect`, `boolean` for `SCheckbox` and `SSwitch`,
  `string[]` for `SChoiceList`. Before, any value was accepted. `v-model` on a wrapper
  without a binding (`<SButton v-model="x">`) is now a type error. With `.number`, type the
  bound ref as `string | number`.
- **Breaking (types):** `WrapperComponent` takes the v-model type as a fourth type parameter
  (`WrapperComponent<Props, Events, Element, Model>`); without it, the wrapper has no
  `modelValue`.
- The main entry is tree-shakeable: importing one wrapper bundles only that wrapper and the
  shared runtime (about 5 kB minified for `SButton` alone, was about 143 kB). The package
  declares `"sideEffects": ["**/*.css"]`, so `import 'polaris-vue-elements/tokens.css'` still
  works.
- `package.json` `exports` now has a `"default"` condition next to every `"import"`, for
  tools that resolve without the `import` condition.

### Fixed

- `v-model` and `:value` (`:checked`, `:values`) are set as properties on the element once
  the Polaris runtime has defined it, so they are correct when `polaris-2.js` loads after
  your app mounts. Before, `SChoiceList v-model` ended up empty and `SSelect v-model`
  showed its first option. A string, number or boolean model is also rendered as an
  attribute, so server-rendered HTML and the first paint show it.
- `defaultValue` (and `defaultChecked`, `defaultSelected`, `defaultPressed`,
  `defaultIndeterminate`, `defaultView`) always set the element's attribute, that is its
  default. Before, `<STextField default-value="initial">` set the `value` property when the
  runtime was already loaded, and `defaultValue` stayed empty. When both are set, the
  controlled value (`v-model` or `value`) wins.

### Removed

- **Breaking:** `createWrapper`, `ComponentMeta` and `ComponentPropMeta` are no longer
  exported from `polaris-vue-elements`; they are internal. The types `WrapperComponent`,
  `PolarisElementTag`, `EventListenerProps`, `ModelProps` and `ModelModifiers` are still
  exported, as types only. If you built your own wrappers with `createWrapper`, use a raw
  `<s-*>` tag or one of the exported wrappers instead.
- **Breaking (types):** props that cannot be set from a template are no longer on the
  wrappers: `files` on `SDropZone` (read-only; read it from the element, for example in a
  `change` handler: `$event.target.files`), and `children` on `SListItem`,
  `SOrderedList`, `SUnorderedList`, `STableBody`, `STableRow`, `STableHeaderRow` and
  `STableCell` (an artifact of Shopify's typings; use the default slot).

## [0.7.1] - 2026-11-30

### Added

- Docs: a [Using Pug templates](https://polaris-vue-elements.dev/guide/pug) guide in every
  docs language: the wrappers in `<template lang="pug">`, and linting those templates with
  `eslint-plugin-pug-vue`.

### Changed

- App Bridge wrappers checked against `@shopify/app-bridge-types` 0.7.5 (was 0.7.4).

### Fixed

- Named slots now keep their slot when the content is a `v-for`, a multi-root
  `<template v-if>`, or plain text. Before, `<template #secondary-actions>` with a `v-for`
  of buttons dropped the slot and the buttons landed in the default slot. `v-if` placeholders
  are dropped, and plain text is wrapped in a `<span slot="...">` so it reaches the slot
  instead of merging into the default content (for example `<SChoice>`'s `details`).
- `v-model` on a form wrapper no longer throws `TypeError: ... is not a function` when the
  event listener is merged (for example `v-model` with `@input` plus `v-bind="$attrs"`
  that also carries `onInput`). The model updates first, then every listener runs in order.
- `v-model` reads the value from the wrapped element, so an `input` or `change` event that
  bubbles up from a nested element no longer emits that element's value.

## [0.7.0] - 2026-11-17

### Added

- `AGENTS.md` in the npm package (`node_modules/polaris-vue-elements/AGENTS.md`): a compact
  guide for AI coding agents writing a Vue 3 app with the library, with setup, imports,
  `v-model`, SSR and App Bridge notes, the known quirks and a generated list of every
  component with its tag.
- Docs: [`/llms.txt`](https://polaris-vue-elements.dev/llms.txt),
  [`/llms-full.txt`](https://polaris-vue-elements.dev/llms-full.txt) and a Markdown copy of
  every English page (`/components/s-button.md`), linked from each page with
  `<link rel="alternate" type="text/markdown">`.
- Docs: a [Using AI coding agents](https://polaris-vue-elements.dev/guide/ai-agents) guide,
  in all eleven languages.
- Russian docs ([`/ru/`](https://polaris-vue-elements.dev/ru/)): every page of the site, and
  Russian copies of the README, CONTRIBUTING, SECURITY and CODE_OF_CONDUCT in `i18n/ru/`.

## [0.6.1] - 2026-11-16

### Changed

- Docs: the App Bridge pages carry a beta notice, and the sidebar marks the section as
  beta, until the components have been tested in a live Shopify admin.
- Docs: clearer page titles and descriptions on the App Bridge pages, an App Bridge
  section on the homepage, and a link from Getting started.
- `package.json`: the description and keywords mention App Bridge and Shopify embedded apps.
- Docs: generated [App Bridge types](https://polaris-vue-elements.dev/app-bridge/types/)
  pages with the 128 types the App Bridge docs reach in `@shopify/app-bridge-types`, split
  by Shopify's API categories, with an A–Z index. Type names on the App Bridge pages link
  to them, and the sync job regenerates them.
- Docs: the App Bridge types pages show each type as one card, with members listed by
  name and type instead of three-column tables.
- Docs: an Examples section on every App Bridge page, with 36 Vue use cases based on
  Shopify's documentation (confirm dialogs, `src` modals, save bars with dirty tracking and
  leave confirmation, app nav from vue-router, resource picker, toast, loading, and more).
  They have not yet been tested in a live admin.
- `docs:build` runs VitePress with a larger Node heap, so the docs build no longer runs out
  of memory on Cloudflare.

## [0.6.0] - 2026-11-13

Still generated from `@shopify/polaris-types` 2.0.0. No changes to the components.

The App Bridge wrappers follow Shopify's own React wrapper, but have not been tested in a
live Shopify admin yet; the docs mark the behavior that is still unverified. Please open an
issue if something doesn't work.

### Added

- `polaris-vue-elements/app-bridge`: Vue 3 counterparts of Shopify's
  `@shopify/app-bridge-react` 4.3.0. It has the components `Modal`, `SaveBar`, `AppWindow`,
  `TitleBar` and `NavMenu`, and the composable `useAppBridge()`.
  - `Modal`, `SaveBar` and `AppWindow` support `v-model:open` and emit `@show` and `@hide`.
  - `Modal` renders its content inside the App Bridge modal, as the React version does.
  - Types come from `@shopify/app-bridge-types`, a new optional peer dependency. Install it
    only if you use App Bridge.
  - The main `polaris-vue-elements` entry is unchanged and loads no App Bridge code.

  See [App Bridge components](https://polaris-vue-elements.dev/app-bridge/).
- `polaris-vue-elements/app-bridge/elements`: types for the raw `<ui-modal>`,
  `<ui-save-bar>`, `<ui-title-bar>`, `<ui-nav-menu>`, `<s-app-window>` and `<s-app-nav>`
  tags in Vue templates.

### Changed

- Docs: App Bridge and CSS variables are now sections of their own, next to Guide and
  Components in the nav and the sidebar. The CSS variables page is split into an
  [overview](https://polaris-vue-elements.dev/css-variables/), the
  [full list](https://polaris-vue-elements.dev/css-variables/reference) and
  [migrating from `@shopify/polaris-tokens`](https://polaris-vue-elements.dev/css-variables/migration).
  Old `/guide/css-variables` links redirect.

## [0.5.0] - 2026-11-09

Still generated from `@shopify/polaris-types` 2.0.0. No changes to the components.

### Added

- `polaris-vue-elements/tokens.css` and `polaris-vue-elements/tokens.json`: the Polaris
  CSS variables (`--p-color-*`, `--p-space-*`, `--p-border-radius-*`, …) for your app's
  own layout CSS, extracted from the Polaris runtime with the build hash removed from
  the names. Unofficial: values follow the CDN, and a daily job opens a pull request
  when they change. Includes the `admin-next` theme, which applies under the class the
  runtime puts on `<html>`.
  See [CSS variables](https://polaris-vue-elements.dev/css-variables/).
- Docs: a "Best practices" section on 50 component pages, before the example. Each is
  our own summary of Shopify's guidance for that component, with Vue snippets, and links
  to the full section on shopify.dev. Components Shopify publishes no guidance for have
  none.
- Docs: the whole site in Vietnamese, Korean, Simplified Chinese, Japanese, German, French,
  Spanish, Hindi and Brazilian Portuguese (`/vi/`, `/ko/`, `/zh/`, `/ja/`, `/de/`, `/fr/`,
  `/es/`, `/hi/`, `/pt/`), including every component page and Shopify's prop and slot
  descriptions, with hreflang links between the languages.
- Docs: a redesigned homepage, a frosted-glass nav bar, a back-to-top button and thin,
  rounded scrollbars.

### Changed

- `sideEffects` in `package.json` is now `["*.css"]` instead of `false`, so bundlers keep
  `import 'polaris-vue-elements/tokens.css'`. JavaScript still tree-shakes as before.

## [0.4.2] - 2026-10-30

Still generated from `@shopify/polaris-types` 2.0.0. No changes to the components.

### Changed

- The docs moved to [polaris-vue-elements.dev](https://polaris-vue-elements.dev). The old
  `polaris-vue.vict0r.net` links redirect there. The package `homepage` now points to the new
  domain, and the npm description and keywords mention Shopify apps.
- New guide: [Build a Shopify embedded app with Vue 3](https://polaris-vue-elements.dev/guide/shopify-embedded-app).

## [0.4.1] - 2026-10-29

Still generated from `@shopify/polaris-types` 2.0.0.

### Fixed

- A boolean prop written as a bare attribute (`<SChip removable />`, `<SButton disabled />`) is
  now on. Vue passes such an attribute to a prop declared without a Boolean type as `''`, which
  the wrapper treated as falsy, so the attribute never reached the element and only
  `:removable="true"` worked.

## [0.4.0] - 2026-10-27

Still generated from `@shopify/polaris-types` 2.0.0.

### Added

- Opt-in types for raw `<s-*>` tags: add `"types": ["polaris-vue-elements/elements"]` to
  `tsconfig.json` and Volar / vue-tsc type-check `<s-button variant="…">` in templates the
  same way they check the `SButton` wrapper, by augmenting Vue's `GlobalComponents` for
  every Polaris tag. Types only; `v-model` remains wrapper-only.

### Fixed

- `click`, `focus`, `blur`, `input` and `change` listeners are typed with the events the
  Polaris runtime actually fires (`MouseEvent`, `FocusEvent`, `Event`) instead of the
  manifest's blanket `CustomEvent`. An ordinary `@click="(e: MouseEvent) => …"` handler
  previously failed vue-tsc. **Breaking (types):** handlers annotated with `CustomEvent`,
  or reading `event.detail` (always `undefined` at runtime for these events), no longer
  type-check.

## [0.3.0] - 2026-10-27

Generated from `@shopify/polaris-types` 2.0.0 (was 1.1.0). No props, slots or icons were
removed.

### Added

- `SThumbnail` `loading` prop (`"eager" | "lazy"`).
- `STextField` `icon` accepts 41 more icon names, mostly `*-filled` variants (such as
  `globe-filled` and `file-filled`) plus `magic`, `text-magic`, `rank-top` and others.

### Changed

- **Docs and examples now load the stable Polaris 2 runtime**
  (`https://cdn.shopify.com/shopifycloud/polaris-2.js`) instead of `polaris-1.js`. Apps
  that stay on `polaris-1.js` keep working with these wrappers; only the additions above
  need the 2.x runtime.

## [0.2.0] - 2026-09-28

Generated from `@shopify/polaris-types` 1.1.0 (was 1.0.7).

### Added

- `SEmptyState`, `SNumber` and `SProgress` wrappers for the new `<s-empty-state>`,
  `<s-number>` and `<s-progress>` components.
- `SDatePicker`: `visibleMonths` prop.
- `SHeading`: `fontSize` prop.
- `SText` and `SParagraph`: `fontSize` and `fontWeight` props.
- `SSection`: `subheading` prop, and `accessory`, `graphic`, `primary-action`,
  `secondary-actions` and `supplemental` slots.
- `SPage`: `supplemental-start` slot.
- `SAvatar`: `small-100` and `large-100` sizes.
- New icon names for the `icon` / `type` props of `SBadge`, `SButton`, `SIcon`,
  `SPressButton`, `SSelect` and `STextField` (mostly `*-filled` variants).

### Changed

- Docs and README load the Polaris runtime from the stable, semver'd
  `https://cdn.shopify.com/shopifycloud/polaris-1.js` channel instead of the legacy
  `polaris.js` URL (which serves the same build today but never moves to a new major).
  Polaris 2.0 (`polaris-2.0-rc.js`) is a visual update with the same component API, so these
  wrappers work with it unchanged.

### Removed

- **Breaking (types):** `SModal` no longer accepts `alignSelf` — Shopify removed it from
  `<s-modal>`.
- **Breaking (types):** the `channels-filled` icon name was removed upstream.

## [0.1.0] - 2026-08-22

Initial release: typed Vue 3 wrappers for the 59 Shopify Polaris web components in
`@shopify/polaris-types` 1.0.7, generated from its Custom Elements Manifest.

### Added

- One wrapper component per `<s-*>` element, with typed props, typed event listeners and
  forwarded named slots.
- `v-model` support for form components (text, number, money, date, color and URL fields,
  checkbox, switch, select, choice list, date picker, drop zone, …).
- Typed element refs for components with imperative methods (e.g. `SModal`'s
  `showOverlay()` / `hideOverlay()` / `toggleOverlay()`).
- ESM build with bundled type declarations; `vue` ^3.5 as a peer dependency.

[Unreleased]: https://github.com/HQCuong/polaris-vue/compare/v0.10.3...HEAD
[0.10.3]: https://github.com/HQCuong/polaris-vue/compare/v0.10.2...v0.10.3
[0.10.2]: https://github.com/HQCuong/polaris-vue/compare/v0.10.1...v0.10.2
[0.10.1]: https://github.com/HQCuong/polaris-vue/compare/v0.10.0...v0.10.1
[0.10.0]: https://github.com/HQCuong/polaris-vue/compare/v0.9.1...v0.10.0
[0.9.1]: https://github.com/HQCuong/polaris-vue/compare/v0.9.0...v0.9.1
[0.9.0]: https://github.com/HQCuong/polaris-vue/compare/v0.8.1...v0.9.0
[0.8.1]: https://github.com/HQCuong/polaris-vue/compare/v0.8.0...v0.8.1
[0.8.0]: https://github.com/HQCuong/polaris-vue/compare/v0.7.1...v0.8.0
[0.7.1]: https://github.com/HQCuong/polaris-vue/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/HQCuong/polaris-vue/compare/v0.6.1...v0.7.0
[0.6.1]: https://github.com/HQCuong/polaris-vue/compare/v0.6.0...v0.6.1
[0.6.0]: https://github.com/HQCuong/polaris-vue/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/HQCuong/polaris-vue/compare/v0.4.2...v0.5.0
[0.4.2]: https://github.com/HQCuong/polaris-vue/compare/v0.4.1...v0.4.2
[0.4.1]: https://github.com/HQCuong/polaris-vue/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/HQCuong/polaris-vue/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/HQCuong/polaris-vue/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/HQCuong/polaris-vue/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/HQCuong/polaris-vue/releases/tag/v0.1.0
