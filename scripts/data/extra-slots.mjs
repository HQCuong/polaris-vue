// Slots Shopify documents that the Polaris manifest leaves out. scripts/lib/manifest.mjs adds
// them to the component model, for the wrappers' slot types (scripts/generate.mjs) and the
// slot tables of the docs (scripts/generate-docs.mjs). Without them a documented slot would
// be a type error. The description is Shopify's own text.
//
// `s-page`'s title-bar slots come from App Bridge: `SPageChildren` in
// @shopify/app-bridge-types (src/lib/__tests__/app-bridge-drift.spec.ts checks that every
// one of them is a slot of SPage). The manifest already has the other three.
export const EXTRA_SLOTS = {
  's-page': [
    {
      name: 'accessory',
      description:
        'A status badge displayed next to the page heading. Use to indicate page state such as "Draft", "Published", or "Archived". Use `slot="accessory"` on an `s-badge` element with `tone` and optional `icon` attributes to convey status.',
    },
  ],
}
