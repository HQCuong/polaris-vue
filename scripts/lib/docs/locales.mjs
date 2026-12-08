// Loads the locales the docs are generated in.
//
// English is the source of truth and renders to docs/components/. Every other locale
// renders the same pages under docs/<code>/components/ from its folder in
// docs/locales/<code>/: generator.mjs (the generated prose), summaries.json,
// manifest.json (Shopify's prop/slot descriptions keyed by their English text) and
// best-practices/ / examples/ overrides. A description with no translation yet (Shopify
// added or reworded one) falls back to English, so a polaris-types sync never breaks the
// build; `untranslated` collects them.
//
// English differs only in where its content lives: docs/locales/en/ has generator.mjs
// like the others, but its summaries are scripts/data/summaries.mjs, its best practices
// and examples are docs/best-practices/ and docs/examples/, and it needs no manifest.json.

import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import { assert } from '../cli.mjs'
import { manifestDescription } from './model.mjs'

/**
 * @typedef {{
 *   code: string,
 *   linkPrefix: string,
 *   componentsDir: string,
 *   sidebarPath: string,
 *   examplesPath: string,
 *   summaries: Record<string, string>,
 *   bestPractices: Map<string, string>,
 *   examples: Map<string, string>,
 *   untranslated?: Set<string>,
 *   translate: (item: { description: string, source: string }) => string,
 *   t: Record<string, any>,
 * }} Locale `examplesPath` is docs/examples/ relative to a page in `componentsDir`;
 *   `t` is the default export of the locale's generator.mjs
 */

const SOURCE_LOCALE = 'en'

/**
 * @param {object} options
 * @param {string} options.repoRoot
 * @param {Array<{ tagName: string }>} options.components to check the per-tag files against
 * @param {Record<string, string>} options.summaries the English one-sentence summaries
 * @returns {Promise<Locale[]>} English first, then the other locales sorted by code
 */
export async function loadLocales({ repoRoot, components, summaries }) {
  const docsDir = path.join(repoRoot, 'docs')
  const localesDir = path.join(docsDir, 'locales')
  const knownTags = new Set(components.map((c) => c.tagName))

  // `<dir>/<tag>.md` files as tag -> content.
  const readTagFiles = (dir) => {
    const map = new Map()
    if (!existsSync(dir)) return map
    const label = path.relative(repoRoot, dir)
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.md'))) {
      const tag = file.slice(0, -'.md'.length)
      assert(
        knownTags.has(tag),
        `${label}/${file} is for unknown tag "${tag}" (not found in the manifest). Has Shopify removed it?`,
      )
      map.set(tag, readFileSync(path.join(dir, file), 'utf8').trimEnd())
    }
    return map
  }
  const strings = async (code) =>
    (await import(pathToFileURL(path.join(localesDir, code, 'generator.mjs')).href)).default

  // Hand-written example overrides (docs/examples/<tag>.md): when present, the content is
  // inlined into that component's "Example" section instead of a generated one.
  const examples = readTagFiles(path.join(docsDir, 'examples'))
  // Hand-written best practices (docs/best-practices/<tag>.md): our own wording of
  // Shopify's guidance, ending with a link to the matching section on shopify.dev. Not
  // every component has one: Shopify doesn't publish best practices for all of them, and
  // we don't invent any.
  const bestPractices = readTagFiles(path.join(docsDir, 'best-practices'))

  /** @type {Locale} */
  const en = {
    code: SOURCE_LOCALE,
    linkPrefix: '',
    componentsDir: path.join(docsDir, 'components'),
    sidebarPath: path.join(docsDir, '.vitepress', 'components-sidebar.json'),
    examplesPath: '../examples',
    summaries,
    bestPractices,
    examples,
    translate: (item) => item.description,
    t: await strings(SOURCE_LOCALE),
  }

  /** @returns {Promise<Locale>} */
  const loadTranslation = async (code) => {
    const dir = path.join(localesDir, code)
    const rel = path.relative(repoRoot, dir)
    const translatedSummaries = JSON.parse(readFileSync(path.join(dir, 'summaries.json'), 'utf8'))
    for (const tag of Object.keys(summaries)) {
      assert(
        typeof translatedSummaries[tag] === 'string',
        `${rel}/summaries.json is missing "${tag}"`,
      )
    }
    const catalogPath = path.join(dir, 'manifest.json')
    const catalog = existsSync(catalogPath) ? JSON.parse(readFileSync(catalogPath, 'utf8')) : {}
    const untranslated = new Set()
    return {
      code,
      linkPrefix: `/${code}`,
      componentsDir: path.join(docsDir, code, 'components'),
      sidebarPath: path.join(docsDir, '.vitepress', `components-sidebar.${code}.json`),
      examplesPath: '../../examples',
      summaries: translatedSummaries,
      // Untranslated best practices fall back to English rather than vanishing.
      bestPractices: new Map([...bestPractices, ...readTagFiles(path.join(dir, 'best-practices'))]),
      examples: new Map([...examples, ...readTagFiles(path.join(dir, 'examples'))]),
      untranslated,
      translate(item) {
        if (!item.source) return item.description
        const translated = catalog[item.source]
        if (typeof translated === 'string' && translated.trim() !== '')
          return manifestDescription(translated)
        untranslated.add(item.source)
        return item.description
      },
      t: await strings(code),
    }
  }

  const codes = readdirSync(localesDir)
    .toSorted()
    .filter(
      (code) => code !== SOURCE_LOCALE && existsSync(path.join(localesDir, code, 'generator.mjs')),
    )
  return [en, ...(await Promise.all(codes.map(loadTranslation)))]
}
