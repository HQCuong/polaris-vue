// English strings for scripts/generate-docs.mjs, the source the other locales translate
// (docs/locales/<code>/generator.mjs). English is the source of truth, so the rest of what
// a locale folder holds lives elsewhere for it: the one-sentence summaries in
// scripts/data/summaries.mjs, best practices in docs/best-practices/, examples in
// docs/examples/, and Shopify's prop and slot descriptions come straight from the manifest.

export default {
  categories: {},
  headings: {
    bestPractices: 'Best practices',
    example: 'Example',
    vModel: 'v-model',
    props: 'Props',
    events: 'Events',
    methods: 'Methods',
    slots: 'Slots',
  },
  table: { prop: 'Prop', type: 'Type', description: 'Description', event: 'Event', slot: 'Slot' },
  defaultSlot: 'default',
  exampleContent: (name) => `Example ${name} content`,
  cssVariablesTip: (name, link) =>
    `Writing your own CSS around \`<${name}>\`? Use the Polaris [CSS variables](${link}) (\`--p-space-*\`, \`--p-color-*\`, …) so your layout matches the components.`,
  intro: (summary, name, tag) =>
    `${summary} \`${name}\` is the typed Vue 3 wrapper for Shopify's Polaris \`<${tag}>\` web component.`,
  // `<title>` per component page. The H1 stays `SButton <s-button>`; the title adds the
  // words people search for (Shopify, Polaris, Vue) and the component's plain name.
  title: (name, tag, plain) => `${name} (${tag}) – Shopify Polaris ${plain} for Vue 3`,
  // One-line `<meta name="description">`: the hand-written summary, which makes each
  // page's snippet distinct, followed by what the reference documents.
  description: (name, summary, tag, vModel) =>
    `${name}: ${summary} Typed Vue 3 wrapper for Shopify Polaris <${tag}> — props, events${vModel ? ', v-model' : ''} and slots.`,
  vModel: (name, prop, event) =>
    `\`v-model\` on \`<${name}>\` binds to the \`${prop}\` property and listens for the \`${event}\` DOM event.`,
  vModelEquivalent: 'is equivalent to:',
  truncatedTypes:
    "> Some type columns above are truncated for readability; the full union is available in the library's generated TypeScript types (`src/lib/generated/types.ts`).",
  eventsHint: (event, name) => `Listen for these with \`@${event}\`-style listeners on \`<${name}>\`.`,
  methodsIntro: (name) =>
    `\`<${name}>\` exposes the following methods on its underlying DOM element (accessible via a typed template ref):`,
  index: {
    title: 'Shopify Polaris web components for Vue 3',
    description: (count) =>
      `Browse all ${count} typed Vue 3 wrappers for Shopify Polaris web components, grouped by category — actions, forms, layout, feedback, tables and more.`,
    heading: 'Components',
    lead: (count) =>
      `${count} typed Vue wrappers, one per Polaris web component, grouped the way [Shopify's own reference](https://shopify.dev/docs/api/app-home/polaris-web-components) groups them.`,
  },
  // docs/app-bridge/types/ (scripts/generate-app-bridge-types.mjs). Only this chrome is
  // translated; the descriptions on those pages are Shopify's JSDoc, in English everywhere.
  // The top-level title, description, heading and intro are the overview's (index.md).
  appBridgeTypes: {
    title: 'App Bridge types for Vue 3 – ShopifyGlobal',
    description:
      'Reference for the @shopify/app-bridge-types types used by the App Bridge components for Vue 3: ShopifyGlobal, its APIs by category, element attributes and an A–Z index.',
    heading: 'App Bridge types',
    intro: (pkg, version, subpath) =>
      `The types used on the App Bridge pages, and every type they reference, from ${pkg} ${version}. ${subpath} re-exports the ones the package exports. The descriptions are Shopify's own JSDoc, in English.`,
    pagesHeading: 'Pages',
    azIndex: 'A–Z index',
    otherApis: 'Other APIs',
    sharedTypes: 'Used across categories',
    listSeparator: ', ',
    onThisPage: (list) => `On this page: ${list}.`,
    pages: {
      'authentication-and-data': {
        title: 'App Bridge types: authentication and data',
        description:
          'Types of the App Bridge authentication and data APIs in @shopify/app-bridge-types, for Vue 3: their members and the types only they use.',
        lead:
          'The APIs Shopify lists under authentication and data, and the types only they use.',
      },
      'user-interface-and-interactions': {
        title: 'App Bridge types: user interface APIs',
        description:
          'Types of the App Bridge user interface and interactions APIs in @shopify/app-bridge-types, for Vue 3: their members and the types only they use.',
        lead:
          'The APIs Shopify lists under user interface and interactions, and the types only they use.',
      },
      'device-and-platform-integration': {
        title: 'App Bridge types: device and platform APIs',
        description:
          'Types of the App Bridge device and platform integration APIs in @shopify/app-bridge-types, for Vue 3: their members and the types only they use.',
        lead:
          'The APIs Shopify lists under device and platform integration, and the types only they use.',
      },
      elements: {
        title: 'App Bridge types: elements and attributes',
        description:
          'Types of the App Bridge element interfaces and attributes in @shopify/app-bridge-types, for Vue 3: their members and the types only they use.',
        lead:
          'The App Bridge element interfaces and attribute types, and the types only they use.',
      },
      other: {
        title: 'App Bridge types: other APIs and types',
        description:
          'App Bridge APIs that shopify.dev lists under no category, and types used across categories, from @shopify/app-bridge-types for Vue 3.',
        lead:
          'APIs that shopify.dev does not list under a category, and the types used by more than one category.',
      },
    },
    table: { member: 'Member', type: 'Type', description: 'Description' },
    notDescribed: 'Not described in the types.',
    exported: 'Import:',
    global: 'Declared in `declare global`, so it is available without an import.',
    typeParameters: 'Type parameters:',
    extends: 'Extends:',
    references: 'References:',
    usedIn: 'Used in:',
    deprecated: 'Deprecated.',
    default: 'Default:',
    see: 'See:',
  },
}
