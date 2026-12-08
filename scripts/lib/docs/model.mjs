// What the docs add on top of the normalized component model (scripts/lib/manifest.mjs):
// Shopify's descriptions made linkable from this site, and the checks that keep the
// hand-written docs data (scripts/data/categories.mjs, summaries.mjs) in step with the
// manifest. No I/O.

import { assert } from '../cli.mjs'

/**
 * @typedef {{ description: string, source: string }} Described `source` is Shopify's
 *   English text (the key of a locale's manifest.json), `description` the same text with
 *   its links fixed
 * @typedef {import('../manifest.mjs').Component} Component
 * @typedef {Omit<Component, 'props' | 'methods' | 'slots'> & {
 *   props: Array<Component['props'][number] & Described>,
 *   methods: Array<Component['methods'][number] & Described>,
 *   slots: Array<Component['slots'][number] & Described>,
 * }} DocsComponent
 * @typedef {{ text: string, tags: string[] }} Category
 */

/**
 * Manifest descriptions link to Shopify's own docs with root-relative markdown links
 * (e.g. `[responsive values](/docs/api/polaris/using-polaris-web-components)`). On this
 * site those resolve to nonexistent pages and fail the VitePress dead-link check, so
 * point them back at shopify.dev.
 *
 * @param {unknown} value
 */
export function manifestDescription(value) {
  if (typeof value !== 'string') return ''
  return value.trim().replace(/\]\(\/(?!\/)/g, '](https://shopify.dev/')
}

const described = (item) => ({
  ...item,
  description: manifestDescription(item.description),
  source: item.description,
})

/**
 * The component model with every prop, method and slot description prepared for a page.
 *
 * @param {Component[]} components
 * @returns {DocsComponent[]}
 */
export function toDocsComponents(components) {
  return components.map((c) => ({
    ...c,
    props: c.props.map(described),
    methods: c.methods.map(described),
    slots: c.slots.map(described),
  }))
}

/**
 * Fails unless every manifest tag is in exactly one category and has a summary, and
 * neither names a tag the manifest lacks.
 *
 * @param {Array<{ tagName: string }>} components
 * @param {{ categories: Category[], summaries: Record<string, string> }} data
 */
export function validateDocsData(components, { categories, summaries }) {
  const known = new Set(components.map((c) => c.tagName))

  const categoryByTag = new Map()
  for (const category of categories) {
    for (const tag of category.tags) {
      assert(
        !categoryByTag.has(tag),
        `tag "${tag}" is listed in more than one category ("${categoryByTag.get(tag)}" and "${category.text}")`,
      )
      assert(
        known.has(tag),
        `category "${category.text}" references unknown tag "${tag}" (not found in the manifest). Has Shopify removed it?`,
      )
      categoryByTag.set(tag, category.text)
    }
  }
  const uncategorized = [...known].filter((tag) => !categoryByTag.has(tag))
  assert(
    uncategorized.length === 0,
    `these manifest tags are not assigned to a category in CATEGORIES: ${uncategorized.join(', ')}. Add them (see https://shopify.dev/docs/api/app-home/polaris-web-components for where Shopify files them).`,
  )

  for (const tag of Object.keys(summaries)) {
    assert(
      known.has(tag),
      `SUMMARIES has an entry for unknown tag "${tag}" (not found in the manifest). Has Shopify removed it?`,
    )
  }
  const unsummarized = [...known].filter((tag) => !summaries[tag])
  assert(
    unsummarized.length === 0,
    `these manifest tags have no one-sentence entry in SUMMARIES: ${unsummarized.join(', ')}.`,
  )
}
