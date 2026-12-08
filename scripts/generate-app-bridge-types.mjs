#!/usr/bin/env node
// Generates the App Bridge types reference from @shopify/app-bridge-types: the pages in
// docs/app-bridge/types/ and docs/<code>/app-bridge/types/, plus
// docs/.vitepress/app-bridge-types.json (type name -> page and anchor). How the pages are
// built is described in scripts/lib/docs/app-bridge-types.mjs.
//
// Usage: node scripts/generate-app-bridge-types.mjs
//
// `npm run docs:generate` (scripts/generate-docs.mjs) runs the same step with the rest of
// the docs; run this script when only the App Bridge types changed. Deterministic:
// running it twice gives no diff.

import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { SUMMARIES } from './data/summaries.mjs'
import { createLog, parseOptions, repoRoot, runIfMain } from './lib/cli.mjs'
import { buildAppBridgeTypes } from './lib/docs/app-bridge-types.mjs'
import { loadLocales } from './lib/docs/locales.mjs'
import { loadComponentModel } from './lib/manifest.mjs'

const log = createLog(import.meta.url)

/**
 * Writes the App Bridge types pages of every locale and the type map, and removes pages
 * that no longer exist.
 *
 * @param {object} options
 * @param {string} options.packageName the published name of this library
 * @param {import('./lib/docs/locales.mjs').Locale[]} options.locales
 */
export function writeAppBridgeTypes({ packageName, locales }) {
  const result = buildAppBridgeTypes({ repoRoot, packageName, locales })
  for (const warning of result.warnings) log.warn(warning)

  const written = new Set(result.files.map(({ file }) => file))
  for (const dir of result.dirs) {
    mkdirSync(dir, { recursive: true })
    for (const name of readdirSync(dir)) {
      const file = path.join(dir, name)
      if (name.endsWith('.md') && !written.has(file)) rmSync(file)
    }
  }
  for (const { file, text } of result.files) writeFileSync(file, text)

  const pages = Object.entries(result.pages)
    .map(([page, stats]) => `${page} ${stats.types}`)
    .join(', ')
  log.info(
    `docs/app-bridge/types/: ${result.count} types from @shopify/app-bridge-types@${result.version} on ${Object.keys(result.pages).length} pages in ${locales.length} locales (${pages}), plus ${path.relative(repoRoot, result.jsonPath)}`,
  )
}

/** @param {string[]} argv */
export async function main(argv) {
  parseOptions(argv)
  const { components } = loadComponentModel()
  const locales = await loadLocales({ repoRoot, components, summaries: SUMMARIES })
  const { name } = JSON.parse(readFileSync(path.join(repoRoot, 'package.json'), 'utf8'))
  writeAppBridgeTypes({ packageName: name, locales })
}

await runIfMain(import.meta.url, main)
